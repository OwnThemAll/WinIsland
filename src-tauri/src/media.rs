use serde::Serialize;

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct MediaSession {
    pub available: bool,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub app_id: String,
    pub playback_state: String,
    pub thumbnail: Option<String>,
    pub position_seconds: f64,
    pub duration_seconds: f64,
    pub position_updated_at_unix_ms: f64,
}

impl MediaSession {
    pub fn unavailable() -> Self {
        Self {
            available: false,
            title: String::new(),
            artist: String::new(),
            album: String::new(),
            app_id: String::new(),
            playback_state: "Unavailable".to_string(),
            thumbnail: None,
            position_seconds: 0.0,
            duration_seconds: 0.0,
            position_updated_at_unix_ms: 0.0,
        }
    }
}

fn normalize_timeline_seconds(start: f64, end: f64, position: f64) -> (f64, f64) {
    let duration = (end - start).max(0.0);
    let elapsed = (position - start).clamp(0.0, duration);
    (elapsed, duration)
}

const NEGATIVE_THUMBNAIL_CACHE_TTL: std::time::Duration = std::time::Duration::from_secs(5);

fn should_reuse_thumbnail_cache(
    cached_key_matches: bool,
    has_thumbnail: bool,
    age: std::time::Duration,
) -> bool {
    cached_key_matches && (has_thumbnail || age < NEGATIVE_THUMBNAIL_CACHE_TTL)
}

#[cfg(target_os = "windows")]
mod platform {
    use super::MediaSession;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::{Mutex, OnceLock};
    use std::time::Instant;
    use base64::{engine::general_purpose::STANDARD, Engine as _};
    use windows::{
        Media::Control::{
            GlobalSystemMediaTransportControlsSession,
            GlobalSystemMediaTransportControlsSessionManager,
            GlobalSystemMediaTransportControlsSessionPlaybackStatus,
        },
        Storage::Streams::DataReader,
    };

    static REFRESH_IN_PROGRESS: AtomicBool = AtomicBool::new(false);
    static CONTROL_IN_PROGRESS: AtomicBool = AtomicBool::new(false);
    static LAST_SESSION: OnceLock<Mutex<MediaSession>> = OnceLock::new();
    static THUMBNAIL_CACHE: OnceLock<Mutex<Option<(String, Option<String>, Instant)>>> = OnceLock::new();

    fn last_snapshot() -> MediaSession {
        LAST_SESSION.get_or_init(|| Mutex::new(MediaSession::unavailable()))
            .lock().map(|session| session.clone()).unwrap_or_else(|_| MediaSession::unavailable())
    }

    pub fn get_cached() -> MediaSession {
        last_snapshot()
    }

    fn store_snapshot(session: &MediaSession) {
        if let Ok(mut cached) = LAST_SESSION.get_or_init(|| Mutex::new(MediaSession::unavailable())).lock() {
            *cached = session.clone();
        }
    }

    fn cached_thumbnail(
        properties: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties,
        key: &str,
    ) -> Option<String> {
        let cache = THUMBNAIL_CACHE.get_or_init(|| Mutex::new(None));
        if let Ok(cached) = cache.lock() {
            if let Some((cached_key, thumbnail, cached_at)) = cached.as_ref() {
                if super::should_reuse_thumbnail_cache(
                    cached_key == key,
                    thumbnail.is_some(),
                    cached_at.elapsed(),
                ) {
                    return thumbnail.clone();
                }
            }
        }
        let thumbnail = thumbnail_data_uri(properties);
        if let Ok(mut cached) = cache.lock() {
            *cached = Some((key.to_string(), thumbnail.clone(), Instant::now()));
        }
        thumbnail
    }

    struct RefreshGuard;

    impl Drop for RefreshGuard {
        fn drop(&mut self) {
            REFRESH_IN_PROGRESS.store(false, Ordering::Release);
        }
    }

    fn current_session() -> Result<Option<GlobalSystemMediaTransportControlsSession>, String> {
        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .map_err(|error| error.to_string())?
            .join()
            .map_err(|error| error.to_string())?;

        // Enumerate every SMTC session. The OS-selected session can be
        // stale while another desktop player is actively publishing metadata.
        let sessions = manager.GetSessions().map_err(|error| error.to_string())?;
        let size = sessions.Size().map_err(|error| error.to_string())?;
        if size == 0 {
            return Ok(None);
        }

        let session_score = |session: &GlobalSystemMediaTransportControlsSession| {
            let is_playing = session.GetPlaybackInfo()
                .and_then(|info| info.PlaybackStatus())
                .map(|status| status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing)
                .unwrap_or(false);
            let updated_at = session.GetTimelineProperties().ok()
                .and_then(|timeline| timeline.LastUpdatedTime().ok())
                .map(|timestamp| timestamp.UniversalTime)
                .unwrap_or(0);
            (is_playing, updated_at)
        };

        // Preserve the OS-selected player on equal scores, but let the most
        // recently updated playing session win when multiple providers exist.
        let mut selected = manager.GetCurrentSession().ok()
            .map(|session| {
                let score = session_score(&session);
                (session, score)
            });

        for index in 0..size {
            let Ok(session) = sessions.GetAt(index) else { continue };
            let score = session_score(&session);
            let replace = selected.as_ref()
                .map(|(_, current_score)| score > *current_score)
                .unwrap_or(true);
            if replace {
                selected = Some((session, score));
            }
        }

        Ok(selected.map(|(session, _)| session))
    }

    fn thumbnail_data_uri(
        properties: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties,
    ) -> Option<String> {
        let reference = properties.Thumbnail().ok()?;
        let stream = reference.OpenReadAsync().ok()?.join().ok()?;
        let size = stream.Size().ok()?;
        if size == 0 || size > 2 * 1024 * 1024 {
            return None;
        }

        let content_type = stream.ContentType().ok()?.to_string_lossy();
        if !content_type.starts_with("image/") {
            return None;
        }

        let input = stream.GetInputStreamAt(0).ok()?;
        let reader = DataReader::CreateDataReader(&input).ok()?;
        reader.LoadAsync(size as u32).ok()?.join().ok()?;
        let mut bytes = vec![0u8; size as usize];
        reader.ReadBytes(&mut bytes).ok()?;
        Some(format!("data:{content_type};base64,{}", STANDARD.encode(bytes)))
    }

    pub fn get_current() -> MediaSession {
        // A stalled Windows media provider must not cause a queue of refresh workers.
        if REFRESH_IN_PROGRESS
            .compare_exchange(false, true, Ordering::Acquire, Ordering::Relaxed)
            .is_err()
        {
            return last_snapshot();
        }
        let _refresh_guard = RefreshGuard;

        // Keep the COM apartment initialized until every WinRT object and async
        // operation used by this call has been dropped/completed.
        let _com = match windows_core::init_mta() {
            Ok(apartment) => apartment,
            Err(_) => return last_snapshot(),
        };

        let session = match current_session() {
            Ok(Some(session)) => session,
            Ok(None) => {
                let unavailable = MediaSession::unavailable();
                store_snapshot(&unavailable);
                return unavailable;
            }
            // A manager or current-session lookup failure is transient; do
            // not clear a previously valid track unless the session list
            // was successfully read and confirmed empty.
            Err(_) => return last_snapshot(),
        };

        let properties = match session.TryGetMediaPropertiesAsync().and_then(|operation| {
            operation.join()
        }) {
            Ok(properties) => properties,
            // Keep the previous track metadata if a current session is found
            // but Windows temporarily cannot read its properties.
            Err(_) => return last_snapshot(),
        };

        let playback_state = session
            .GetPlaybackInfo()
            .and_then(|info| info.PlaybackStatus())
            .map(|status| {
                if status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing {
                    "Playing"
                } else if status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Paused {
                    "Paused"
                } else if status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Stopped {
                    "Stopped"
                } else {
                    "Idle"
                }
            })
            .unwrap_or("Unknown")
            .to_string();

        let (position_seconds, duration_seconds, position_updated_at_unix_ms) = session.GetTimelineProperties().ok().map(|timeline| {
            let start = timeline.StartTime().map(|value| value.Duration as f64 / 10_000_000.0).unwrap_or(0.0);
            let end = timeline.EndTime().map(|value| value.Duration as f64 / 10_000_000.0).unwrap_or(0.0);
            let position = timeline.Position().map(|value| value.Duration as f64 / 10_000_000.0).unwrap_or(start);
            // Windows supplies the timestamp that the Position value belongs to.
            // Anchor the client-side progress interpolation to that point.
            let updated_at_unix_ms = timeline.LastUpdatedTime().ok().map(|value| {
                let unix_ticks = value.UniversalTime - 116_444_736_000_000_000i64;
                (unix_ticks.max(0) as f64) / 10_000.0
            }).unwrap_or(0.0);
            let (elapsed, duration) = super::normalize_timeline_seconds(start, end, position);
            (elapsed, duration, updated_at_unix_ms)
        }).unwrap_or((0.0, 0.0, 0.0));

        let title = properties.Title().map(|value| value.to_string_lossy()).unwrap_or_default();
        let artist = properties.Artist().map(|value| value.to_string_lossy()).unwrap_or_default();
        let album = properties.AlbumTitle().map(|value| value.to_string_lossy()).unwrap_or_default();
        let app_id = session.SourceAppUserModelId().map(|value| value.to_string_lossy()).unwrap_or_default();
        let thumbnail_key = format!("{app_id}\u{1f}{title}\u{1f}{artist}\u{1f}{album}");
        let result = MediaSession {
            available: true,
            title,
            artist,
            album,
            app_id,
            playback_state,
            thumbnail: cached_thumbnail(&properties, &thumbnail_key),
            position_seconds,
            duration_seconds,
            position_updated_at_unix_ms,
        };
        store_snapshot(&result);
        result
    }

    pub fn control(action: &str) -> Result<bool, String> {
        if !matches!(action, "toggle" | "next" | "previous" | "play" | "pause") {
            return Err("Unsupported media action".to_string());
        }

        if CONTROL_IN_PROGRESS.compare_exchange(false, true, Ordering::Acquire, Ordering::Relaxed).is_err() {
            return Err("A media command is already in progress".to_string());
        }
        struct ControlGuard;
        impl Drop for ControlGuard {
            fn drop(&mut self) { CONTROL_IN_PROGRESS.store(false, Ordering::Release); }
        }
        let _control_guard = ControlGuard;

        // The apartment must outlive the session and the async transport call.
        let _com = windows_core::init_mta().map_err(|error| error.to_string())?;
        let session = current_session()?
            .ok_or_else(|| "No active media session".to_string())?;
        let operation = match action {
            "toggle" => session.TryTogglePlayPauseAsync(),
            "next" => session.TrySkipNextAsync(),
            "previous" => session.TrySkipPreviousAsync(),
            "play" => session.TryPlayAsync(),
            "pause" => session.TryPauseAsync(),
            _ => return Err("Unsupported media action".to_string()),
        }
        .map_err(|error| error.to_string())?;

        operation.join().map_err(|error| error.to_string())
    }
}

#[cfg(target_os = "windows")]
pub use platform::{control, get_cached, get_current};

#[cfg(not(target_os = "windows"))]
pub fn get_current() -> MediaSession {
    MediaSession::unavailable()
}

#[cfg(not(target_os = "windows"))]
pub fn get_cached() -> MediaSession {
    MediaSession::unavailable()
}

#[cfg(not(target_os = "windows"))]
pub fn control(_action: &str) -> Result<bool, String> {
    Err("Media controls are available on Windows only".to_string())
}

#[cfg(test)]
mod tests {
    use super::MediaSession;

    #[test]
    fn timeline_uses_start_time_as_zero_and_subtracts_it_from_duration() {
        assert_eq!(super::normalize_timeline_seconds(10.0, 70.0, 25.0), (15.0, 60.0));
    }

    #[test]
    fn timeline_position_is_clamped_to_the_segment_bounds() {
        assert_eq!(super::normalize_timeline_seconds(10.0, 70.0, 5.0), (0.0, 60.0));
        assert_eq!(super::normalize_timeline_seconds(10.0, 70.0, 80.0), (60.0, 60.0));
    }

    #[test]
    fn invalid_or_reversed_timeline_has_zero_duration() {
        assert_eq!(super::normalize_timeline_seconds(70.0, 10.0, 50.0), (0.0, 0.0));
    }

    #[test]
    fn positive_thumbnail_cache_entries_can_be_reused() {
        assert!(super::should_reuse_thumbnail_cache(
            true,
            true,
            std::time::Duration::from_secs(60),
        ));
    }

    #[test]
    fn missing_thumbnail_cache_entries_expire() {
        assert!(super::should_reuse_thumbnail_cache(
            true,
            false,
            std::time::Duration::from_secs(4),
        ));
        assert!(!super::should_reuse_thumbnail_cache(
            true,
            false,
            std::time::Duration::from_secs(5),
        ));
    }

    #[test]
    fn thumbnail_cache_never_reuses_a_different_track_key() {
        assert!(!super::should_reuse_thumbnail_cache(
            false,
            true,
            std::time::Duration::ZERO,
        ));
    }

    #[test]
    fn unavailable_session_has_safe_empty_defaults() {
        let session = MediaSession::unavailable();
        assert!(!session.available);
        assert_eq!(session.title, "");
        assert_eq!(session.artist, "");
        assert_eq!(session.album, "");
        assert_eq!(session.app_id, "");
        assert_eq!(session.playback_state, "Unavailable");
        assert!(session.thumbnail.is_none());
        assert_eq!(session.position_seconds, 0.0);
        assert_eq!(session.duration_seconds, 0.0);
        assert_eq!(session.position_updated_at_unix_ms, 0.0);
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn unsupported_media_action_is_rejected_before_session_lookup() {
        let error = super::platform::control("not-a-command").unwrap_err();
        assert_eq!(error, "Unsupported media action");
    }
}
