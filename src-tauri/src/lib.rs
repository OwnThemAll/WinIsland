use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::Serialize;
use serde_json::Value;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, LogicalSize, PhysicalPosition, PhysicalSize, WebviewUrl,
    webview::WebviewWindowBuilder,
};

mod media;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BatteryStatus { percentage: Option<u8>, state: String }

fn read_battery_status() -> BatteryStatus {
    let unavailable = || BatteryStatus { percentage: None, state: "Unavailable".to_string() };
    let manager = match battery::Manager::new() { Ok(v) => v, Err(_) => return unavailable() };
    let mut batteries = match manager.batteries() { Ok(v) => v, Err(_) => return unavailable() };
    match batteries.next() {
        Some(Ok(b)) => BatteryStatus {
            percentage: Some(b.state_of_charge().get::<battery::units::ratio::percent>().round().clamp(0.0, 100.0) as u8),
            state: format!("{:?}", b.state()),
        },
        _ => unavailable(),
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SongRecognitionResult {
    found: bool,
    title: Option<String>,
    artist: Option<String>,
    album: Option<String>,
    song_link: Option<String>,
    spotify_url: Option<String>,
    apple_music_url: Option<String>,
}

const MAX_RECOGNITION_AUDIO_BYTES: usize = 2 * 1024 * 1024;
const MAX_RECOGNITION_AUDIO_BASE64_LEN: usize = ((MAX_RECOGNITION_AUDIO_BYTES + 2) / 3) * 4;

fn decode_wav_audio(audio_base64: &str) -> Result<Vec<u8>, String> {
    let trimmed_audio = audio_base64.trim();
    let encoded = trimmed_audio.strip_prefix("data:audio/wav;base64,").unwrap_or(trimmed_audio);

    // Check the encoded size before decoding so a malformed or oversized invoke
    // argument cannot force a large temporary allocation.
    if encoded.len() > MAX_RECOGNITION_AUDIO_BASE64_LEN {
        return Err("Размер аудиофрагмента вне допустимых пределов.".to_string());
    }

    let audio = BASE64.decode(encoded)
        .map_err(|_| "Не удалось прочитать аудиофрагмент.".to_string())?;
    if audio.len() < 44 || audio.len() > MAX_RECOGNITION_AUDIO_BYTES {
        return Err("Размер аудиофрагмента вне допустимых пределов.".to_string());
    }
    if &audio[0..4] != b"RIFF" || &audio[8..12] != b"WAVE" {
        return Err("Ожидался WAV-аудиофрагмент.".to_string());
    }
    Ok(audio)
}

#[tauri::command]
async fn recognize_song(api_token: String, audio_base64: String) -> Result<SongRecognitionResult, String> {
    let token = api_token.trim();
    if token.is_empty() || token.len() > 512 {
        return Err("Введи действительный токен AudD.".to_string());
    }

    let audio = decode_wav_audio(&audio_base64)?;
    let part = reqwest::multipart::Part::bytes(audio)
        .file_name("winisland-capture.wav")
        .mime_str("audio/wav")
        .map_err(|error| error.to_string())?;
    let form = reqwest::multipart::Form::new()
        .text("api_token", token.to_string())
        .part("file", part)
        .text("return", "spotify,apple_music");

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(25))
        .build()
        .map_err(|error| format!("Не удалось подготовить запрос AudD: {error}"))?;
    let response = client.post("https://api.audd.io/").multipart(form).send().await
        .map_err(|_| "Не удалось связаться с AudD. Проверь подключение к интернету.".to_string())?;
    let status = response.status();
    let body = response.text().await
        .map_err(|_| "AudD вернул некорректный ответ.".to_string())?;
    let payload: Value = serde_json::from_str(&body)
        .map_err(|_| "Не удалось прочитать ответ AudD.".to_string())?;

    if !status.is_success() || payload.get("status").and_then(Value::as_str) != Some("success") {
        let message = payload.pointer("/error/error_message").and_then(Value::as_str)
            .or_else(|| payload.get("error").and_then(Value::as_str))
            .unwrap_or("AudD не принял запрос. Проверь токен и попробуй снова.");
        return Err(message.to_string());
    }

    let Some(track) = payload.get("result").filter(|value| !value.is_null()) else {
        return Ok(SongRecognitionResult {
            found: false, title: None, artist: None, album: None,
            song_link: None, spotify_url: None, apple_music_url: None,
        });
    };

    Ok(SongRecognitionResult {
        found: true,
        title: track.get("title").and_then(Value::as_str).map(str::to_owned),
        artist: track.get("artist").and_then(Value::as_str).map(str::to_owned),
        album: track.get("album").and_then(Value::as_str).map(str::to_owned),
        song_link: track.get("song_link").and_then(Value::as_str).map(str::to_owned),
        spotify_url: track.pointer("/spotify/external_urls/spotify").and_then(Value::as_str).map(str::to_owned),
        apple_music_url: track.pointer("/apple_music/url").and_then(Value::as_str).map(str::to_owned),
    })
}

#[tauri::command]
async fn get_battery_status() -> BatteryStatus {
    match tokio::time::timeout(
        std::time::Duration::from_secs(5),
        tauri::async_runtime::spawn_blocking(read_battery_status),
    ).await {
        Ok(Ok(status)) => status,
        _ => BatteryStatus { percentage: None, state: "Unavailable".to_string() },
    }
}

#[tauri::command]
async fn get_media_session() -> media::MediaSession {
    match tokio::time::timeout(
        std::time::Duration::from_secs(8),
        tauri::async_runtime::spawn_blocking(media::get_current),
    ).await {
        Ok(Ok(session)) => session,
        // A timeout is transient: keep the last known track artwork and metadata.
        // A successful read with no current session still returns unavailable().
        _ => media::get_cached(),
    }
}

#[tauri::command]
async fn control_media(action: String) -> Result<bool, String> {
    match tokio::time::timeout(std::time::Duration::from_secs(8), tauri::async_runtime::spawn_blocking(move || media::control(&action))).await {
        Ok(Ok(v)) => v, Ok(Err(e)) => Err(e.to_string()), Err(_) => Err("Media command timed out".to_string()),
    }
}


#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct EffectsOverlayConfig {
    effect: String,
    density: u16,
    speed: f64,
    wind: f64,
}

fn align_effects_overlay_to_main_monitor(
    app: &tauri::AppHandle,
    overlay: &tauri::WebviewWindow,
) -> Result<(), String> {
    let main = app.get_webview_window("main")
        .ok_or_else(|| "Не найдено главное окно WinIsland.".to_string())?;
    let monitor = main.current_monitor()
        .map_err(|error| format!("Не удалось определить монитор WinIsland: {error}"))?
        .or(main.primary_monitor()
            .map_err(|error| format!("Не удалось определить основной монитор: {error}"))?)
        .ok_or_else(|| "Не найден монитор для слоя погодных эффектов.".to_string())?;

    let position = monitor.position();
    let size = monitor.size();
    overlay.set_fullscreen(false)
        .map_err(|error| format!("Не удалось отключить системный fullscreen слоя эффектов: {error}"))?;
    overlay.set_position(PhysicalPosition::new(position.x, position.y))
        .map_err(|error| format!("Не удалось переместить слой эффектов на монитор WinIsland: {error}"))?;
    overlay.set_size(PhysicalSize::new(size.width, size.height))
        .map_err(|error| format!("Не удалось растянуть слой эффектов на монитор WinIsland: {error}"))?;
    Ok(())
}

#[tauri::command]
fn reposition_effects_overlay(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(overlay) = app.get_webview_window("effects-overlay") {
        align_effects_overlay_to_main_monitor(&app, &overlay)?;
        if let Some(main) = app.get_webview_window("main") {
            let _ = main.set_always_on_top(true);
        }
    }
    Ok(())
}

#[tauri::command]
async fn set_effects_overlay(
    app: tauri::AppHandle,
    enabled: bool,
    effect: String,
    density: u16,
    speed: f64,
    wind: f64,
) -> Result<(), String> {
    if !enabled {
        if let Some(window) = app.get_webview_window("effects-overlay") {
            window.close().map_err(|error| format!("Не удалось закрыть слой эффектов: {error}"))?;
        }
        return Ok(());
    }

    let effect = match effect.as_str() {
        "rain" | "autumn" | "snow" | "sakura" => effect,
        _ => return Err("Неизвестный тип природного эффекта".to_string()),
    };
    let config = EffectsOverlayConfig {
        effect: effect.clone(),
        density: density.clamp(12, 240),
        speed: if speed.is_finite() { speed.clamp(0.4, 2.5) } else { 1.0 },
        wind: if wind.is_finite() { wind.clamp(0.0, 100.0) } else { 35.0 },
    };

    if let Some(window) = app.get_webview_window("effects-overlay") {
        window.emit("winisland-effects-update", &config)
            .map_err(|error| format!("Не удалось обновить эффект: {error}"))?;
        align_effects_overlay_to_main_monitor(&app, &window)?;
        window.show().map_err(|error| format!("Не удалось показать эффект: {error}"))?;
        window.set_ignore_cursor_events(true)
            .map_err(|error| format!("Не удалось включить сквозные клики: {error}"))?;
    } else {
        let url = format!(
            "index.html?overlay=1&effect={}&density={}&speed={}&wind={}",
            config.effect, config.density, config.speed, config.wind
        );
        let window = WebviewWindowBuilder::new(
            &app,
            "effects-overlay",
            WebviewUrl::App(url.into()),
        )
        .title("")
        .decorations(false)
        .transparent(true)
        .no_redirection_bitmap(true)
        .shadow(false)
        .fullscreen(false)
        .always_on_top(true)
        .resizable(false)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build()
        .map_err(|error| format!("Не удалось создать полноэкранный слой: {error}"))?;

        window.set_decorations(false)
            .map_err(|error| format!("Не удалось скрыть рамку слоя эффектов: {error}"))?;
        window.set_shadow(false)
            .map_err(|error| format!("Не удалось отключить тень слоя эффектов: {error}"))?;
        window.set_ignore_cursor_events(true)
            .map_err(|error| format!("Не удалось включить сквозные клики: {error}"))?;
        align_effects_overlay_to_main_monitor(&app, &window)?;

        // Keep the control island above the transparent particle window.
        if let Some(main) = app.get_webview_window("main") {
            let _ = main.set_always_on_top(true);
        }
    }

    Ok(())
}



#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CompanionOverlayConfig {
    size: u16,
    color: String,
}

#[tauri::command]
fn set_companion_overlay(
    app: tauri::AppHandle,
    enabled: bool,
    size: u16,
    color: String,
) -> Result<(), String> {
    if !enabled {
        if let Some(overlay) = app.get_webview_window("companion-overlay") {
            overlay.close().map_err(|error| format!("Не удалось закрыть окно котика: {error}"))?;
        }
        return Ok(());
    }

    let size = size.clamp(130, 250);
    let color = if color.len() == 7
        && color.starts_with('#')
        && color[1..].bytes().all(|byte| byte.is_ascii_hexdigit())
    {
        color
    } else {
        "#d88b4f".to_string()
    };
    let config = CompanionOverlayConfig { size, color: color.clone() };

    let main = app.get_webview_window("main")
        .ok_or_else(|| "Не найдено главное окно WinIsland.".to_string())?;
    let monitor = main.current_monitor()
        .map_err(|error| format!("Не удалось определить монитор WinIsland: {error}"))?
        .or(main.primary_monitor()
            .map_err(|error| format!("Не удалось определить основной монитор: {error}"))?)
        .ok_or_else(|| "Не найден монитор для котика.".to_string())?;
    let monitor_position = monitor.position();
    let monitor_size = monitor.size();
    let scale = monitor.scale_factor().max(0.5);
    let cat_width = f64::from(size);
    let cat_height = cat_width * (140.0 / 180.0);
    let cat_width_px = (cat_width * scale).ceil() as i64;
    let cat_height_px = (cat_height * scale).ceil() as i64;
    let margin = (30.0 * scale).ceil() as i64;
    let initial_x = (i64::from(monitor_position.x) + i64::from(monitor_size.width) - cat_width_px - margin)
        .max(i64::from(monitor_position.x)) as i32;
    let initial_y = (i64::from(monitor_position.y) + i64::from(monitor_size.height) - cat_height_px - margin)
        .max(i64::from(monitor_position.y)) as i32;

    let overlay_url = format!(
        "index.html?companion=1&size={}&color=%23{}",
        size,
        color.trim_start_matches('#')
    );
    let (overlay, is_new) = if let Some(existing) = app.get_webview_window("companion-overlay") {
        (existing, false)
    } else {
        let created = WebviewWindowBuilder::new(
            &app,
            "companion-overlay",
            WebviewUrl::App(overlay_url.into()),
        )
        .title("WinIsland desktop cat")
        .inner_size(cat_width, cat_height)
        .decorations(false)
        .transparent(true)
        .no_redirection_bitmap(true)
        .shadow(false)
        .always_on_top(true)
        .resizable(false)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build()
        .map_err(|error| format!("Не удалось создать окно котика: {error}"))?;
        (created, true)
    };

    overlay.set_decorations(false)
        .map_err(|error| format!("Не удалось скрыть рамку окна котика: {error}"))?;
    overlay.set_shadow(false)
        .map_err(|error| format!("Не удалось отключить тень окна котика: {error}"))?;
    overlay.set_always_on_top(true)
        .map_err(|error| format!("Не удалось закрепить котика поверх окон: {error}"))?;
    overlay.set_size(LogicalSize::new(cat_width, cat_height))
        .map_err(|error| format!("Не удалось изменить размер окна котика: {error}"))?;
    // The cat is drawn in this same small transparent window. It receives
    // pointer input directly, so no second transparent drag window can cover it.
    overlay.set_ignore_cursor_events(false)
        .map_err(|error| format!("Не удалось включить перетаскивание котика: {error}"))?;
    if is_new || !overlay.is_visible().unwrap_or(false) {
        overlay.set_position(PhysicalPosition::new(initial_x, initial_y))
            .map_err(|error| format!("Не удалось разместить окно котика: {error}"))?;
    }
    overlay.emit("winisland-companion-update", &config)
        .map_err(|error| format!("Не удалось передать настройки котику: {error}"))?;
    overlay.show().map_err(|error| format!("Не удалось показать котика: {error}"))?;

    // Keep the interactive island above the transparent pet when they overlap.
    let _ = main.set_always_on_top(true);
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CompanionMonitorBounds {
    left: i64,
    top: i64,
    right: i64,
    bottom: i64,
    scale_factor: f64,
}

#[cfg(target_os = "windows")]
#[tauri::command]
fn is_cursor_over_main_window(app: tauri::AppHandle) -> Result<bool, String> {
    use windows::Win32::Foundation::{POINT, RECT};
    use windows::Win32::UI::WindowsAndMessaging::{GetCursorPos, GetWindowRect};

    let main = app.get_webview_window("main")
        .ok_or_else(|| "Не найдено главное окно WinIsland.".to_string())?;
    let hwnd = main.hwnd()
        .map_err(|error| format!("Не удалось получить дескриптор WinIsland: {error}"))?;
    let mut cursor = POINT::default();
    let mut rect = RECT::default();

    // Read both values on this command thread via Win32. Windows may virtualize
    // coordinates per DPI-awareness context; using the same API/context for
    // GetCursorPos and GetWindowRect keeps their coordinate spaces identical.
    unsafe {
        GetCursorPos(&mut cursor)
            .map_err(|error| format!("Не удалось получить положение курсора: {error}"))?;
        GetWindowRect(hwnd, &mut rect)
            .map_err(|error| format!("Не удалось определить границы WinIsland: {error}"))?;
    }

    Ok(
        cursor.x >= rect.left
            && cursor.x < rect.right
            && cursor.y >= rect.top
            && cursor.y < rect.bottom
    )
}

#[cfg(not(target_os = "windows"))]
#[tauri::command]
fn is_cursor_over_main_window(app: tauri::AppHandle) -> Result<bool, String> {
    let main = app.get_webview_window("main")
        .ok_or_else(|| "Не найдено главное окно WinIsland.".to_string())?;
    let position = main.outer_position()
        .map_err(|error| format!("Не удалось определить положение WinIsland: {error}"))?;
    let size = main.outer_size()
        .map_err(|error| format!("Не удалось определить размер WinIsland: {error}"))?;
    let cursor = main.cursor_position()
        .map_err(|error| format!("Не удалось получить положение курсора: {error}"))?;
    let left = f64::from(position.x);
    let top = f64::from(position.y);
    let right = left + f64::from(size.width);
    let bottom = top + f64::from(size.height);
    Ok(cursor.x >= left && cursor.x < right && cursor.y >= top && cursor.y < bottom)
}

#[tauri::command]
fn get_companion_monitor_bounds(app: tauri::AppHandle) -> Result<CompanionMonitorBounds, String> {
    // Use the always-present main window rather than the cat window itself.
    // The cat may request its bounds while its own WebView is still starting.
    let window = app.get_webview_window("main")
        .ok_or_else(|| "Не найдено главное окно WinIsland.".to_string())?;
    let monitor = window.current_monitor()
        .map_err(|error| format!("Не удалось определить монитор WinIsland: {error}"))?
        .or(window.primary_monitor()
            .map_err(|error| format!("Не удалось определить основной монитор: {error}"))?)
        .ok_or_else(|| "Не найден монитор для котика.".to_string())?;
    let position = monitor.position();
    let monitor_size = monitor.size();
    Ok(CompanionMonitorBounds {
        left: i64::from(position.x),
        top: i64::from(position.y),
        right: i64::from(position.x) + i64::from(monitor_size.width),
        bottom: i64::from(position.y) + i64::from(monitor_size.height),
        scale_factor: monitor.scale_factor(),
    })
}

#[tauri::command]
fn open_ai_provider_view(app: tauri::AppHandle, provider: String) -> Result<(), String> {
    // Only services whose terms permit supervised teen use are opened here.
    // The embedded window never changes account age, region, or parental controls.
    let (provider_name, target_url) = match provider.as_str() {
        "deepseek" => ("DeepSeek", "https://chat.deepseek.com/"),
        "chatgpt" => ("ChatGPT", "https://chatgpt.com/"),
        "gemini" => ("Gemini", "https://gemini.google.com/app"),
        _ => return Err("Этот сервис нельзя открыть из текущего выбора.".to_string()),
    };

    let main = app.get_webview_window("main")
        .ok_or_else(|| "Не найдено главное окно WinIsland.".to_string())?;
    let monitor = main.current_monitor()
        .map_err(|error| format!("Не удалось определить монитор WinIsland: {error}"))?
        .or(main.primary_monitor()
            .map_err(|error| format!("Не удалось определить основной монитор: {error}"))?)
        .ok_or_else(|| "Не найден монитор для окна ИИ.".to_string())?;
    let monitor_position = monitor.position();
    let monitor_size = monitor.size();
    let scale = monitor.scale_factor().max(0.5);
    let logical_monitor_width = f64::from(monitor_size.width) / scale;
    let logical_monitor_height = f64::from(monitor_size.height) / scale;
    let toolbar_height = 48.0;
    let total_height = (logical_monitor_height * 0.86)
        .min(900.0)
        .max(520.0)
        .min((logical_monitor_height - 24.0).max(320.0));
    let browser_width = (logical_monitor_width * 0.86)
        .min(1180.0)
        .max(620.0)
        .min((logical_monitor_width - 24.0).max(360.0));
    let browser_height = (total_height - toolbar_height).max(260.0);
    let width_px = (browser_width * scale).round().max(1.0) as u32;
    let total_height_px = (total_height * scale).round().max(1.0) as u32;
    let toolbar_height_px = (toolbar_height * scale).round().max(1.0) as i32;
    let left = monitor_position.x + (monitor_size.width.saturating_sub(width_px) / 2) as i32;
    let top = monitor_position.y + (monitor_size.height.saturating_sub(total_height_px) / 2) as i32;

    if let Some(existing) = app.get_webview_window("ai-provider") {
        existing.close().map_err(|error| format!("Не удалось закрыть предыдущую страницу ИИ: {error}"))?;
    }
    if let Some(existing) = app.get_webview_window("ai-browser-toolbar") {
        existing.close().map_err(|error| format!("Не удалось закрыть панель навигации ИИ: {error}"))?;
    }

    let url = target_url.parse()
        .map_err(|error| format!("Некорректный адрес сервиса ИИ: {error}"))?;
    let browser = WebviewWindowBuilder::new(
        &app,
        "ai-provider",
        WebviewUrl::External(url),
    )
    .title(format!("WinIsland · {provider_name}"))
    .inner_size(browser_width, browser_height)
    .decorations(false)
    .transparent(false)
    .shadow(false)
    .always_on_top(true)
    .resizable(false)
    .skip_taskbar(true)
    .focused(false)
    .visible(false)
    .build()
    .map_err(|error| format!("Не удалось открыть страницу {provider_name}: {error}"))?;
    browser.set_position(PhysicalPosition::new(left, top + toolbar_height_px))
        .map_err(|error| format!("Не удалось расположить страницу {provider_name}: {error}"))?;

    let toolbar = WebviewWindowBuilder::new(
        &app,
        "ai-browser-toolbar",
        WebviewUrl::App(format!("index.html?aiBrowserToolbar=1&provider={provider}").into()),
    )
    .title("WinIsland · Навигация ИИ")
    .inner_size(browser_width, toolbar_height)
    .decorations(false)
    .transparent(false)
    .shadow(false)
    .always_on_top(true)
    .resizable(false)
    .skip_taskbar(true)
    .focused(false)
    .visible(false)
    .build()
    .map_err(|error| format!("Не удалось создать панель возврата к выбору ИИ: {error}"))?;
    toolbar.set_position(PhysicalPosition::new(left, top))
        .map_err(|error| format!("Не удалось расположить панель навигации ИИ: {error}"))?;

    browser.show().map_err(|error| format!("Не удалось показать страницу {provider_name}: {error}"))?;
    toolbar.show().map_err(|error| format!("Не удалось показать панель навигации ИИ: {error}"))?;
    main.hide().map_err(|error| format!("Не удалось временно скрыть островок: {error}"))?;
    Ok(())
}
#[tauri::command]
fn close_ai_provider_view(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(toolbar) = app.get_webview_window("ai-browser-toolbar") {
        toolbar.close().map_err(|error| format!("Не удалось закрыть панель навигации ИИ: {error}"))?;
    }
    if let Some(browser) = app.get_webview_window("ai-provider") {
        browser.close().map_err(|error| format!("Не удалось закрыть страницу ИИ: {error}"))?;
    }
    let main = app.get_webview_window("main")
        .ok_or_else(|| "Не найдено главное окно WinIsland.".to_string())?;
    main.show().map_err(|error| format!("Не удалось вернуть WinIsland: {error}"))?;
    main.set_always_on_top(true)
        .map_err(|error| format!("Не удалось вернуть островок поверх окон: {error}"))?;
    main.set_focus().map_err(|error| format!("Не удалось активировать WinIsland: {error}"))?;
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ScreenCapture {
    data_url: String,
    width: u32,
    height: u32,
}

fn monitor_contains_point(
    point_x: i32,
    point_y: i32,
    monitor_x: i32,
    monitor_y: i32,
    monitor_width: u32,
    monitor_height: u32,
) -> bool {
    let point_x = i64::from(point_x);
    let point_y = i64::from(point_y);
    let left = i64::from(monitor_x);
    let top = i64::from(monitor_y);
    point_x >= left
        && point_y >= top
        && point_x < left + i64::from(monitor_width)
        && point_y < top + i64::from(monitor_height)
}

fn capture_monitor_at(target_position: Option<(i32, i32)>) -> Result<ScreenCapture, String> {
    let monitors = xcap::Monitor::all()
        .map_err(|error| format!("Не удалось получить список мониторов: {error}"))?;
    if monitors.is_empty() {
        return Err("Не найден монитор для создания скриншота.".to_string());
    }

    let monitor = if let Some((target_x, target_y)) = target_position {
        monitors.iter()
            .find(|monitor| {
                match (monitor.x(), monitor.y(), monitor.width(), monitor.height()) {
                    (Ok(x), Ok(y), Ok(width), Ok(height)) =>
                        monitor_contains_point(target_x, target_y, x, y, width, height),
                    _ => false,
                }
            })
            .ok_or_else(|| "Не удалось найти монитор, на котором находится WinIsland.".to_string())?
    } else {
        let primary_index = monitors.iter()
            .position(|monitor| monitor.is_primary().unwrap_or(false))
            .unwrap_or(0);
        &monitors[primary_index]
    };
    let image = monitor.capture_image()
        .map_err(|error| format!("Не удалось захватить экран: {error}"))?;
    let width = image.width();
    let height = image.height();

    let mut output = std::io::Cursor::new(Vec::new());
    image::DynamicImage::ImageRgba8(image)
        .write_to(&mut output, image::ImageFormat::Png)
        .map_err(|error| format!("Не удалось подготовить PNG: {error}"))?;

    Ok(ScreenCapture {
        data_url: format!("data:image/png;base64,{}", BASE64.encode(output.into_inner())),
        width,
        height,
    })
}

#[tauri::command]
fn set_capture_overlay(window: tauri::WebviewWindow, enabled: bool) -> Result<(), String> {
    if enabled {
        window.set_ignore_cursor_events(false)
            .map_err(|error| format!("Не удалось включить выбор области: {error}"))?;
        window.set_always_on_top(true)
            .map_err(|error| format!("Не удалось вывести выделение поверх окон: {error}"))?;
        window.set_fullscreen(true)
            .map_err(|error| format!("Не удалось открыть полноэкранное выделение: {error}"))?;
        window.set_focus()
            .map_err(|error| format!("Не удалось активировать выделение: {error}"))?;
    } else {
        window.set_fullscreen(false)
            .map_err(|error| format!("Не удалось закрыть полноэкранное выделение: {error}"))?;
    }
    Ok(())
}

#[tauri::command]
async fn capture_screen(app: tauri::AppHandle) -> Result<ScreenCapture, String> {
    let main = app.get_webview_window("main");
    let overlay = app.get_webview_window("effects-overlay");
    // Resolve the display before hiding the island; the capture must target
    // the same monitor that hosts the window, not always the primary display.
    let target_position = match main.as_ref() {
        Some(window) => window.current_monitor()
            .map_err(|error| format!("Не удалось определить монитор WinIsland: {error}"))?
            .map(|monitor| {
                let position = monitor.position();
                (position.x, position.y)
            }),
        None => None,
    };
    let main_was_visible = match main.as_ref() {
        Some(window) => window.is_visible()
            .map_err(|error| format!("Не удалось проверить состояние окна WinIsland: {error}"))?,
        None => false,
    };
    let overlay_was_visible = match overlay.as_ref() {
        Some(window) => window.is_visible()
            .map_err(|error| format!("Не удалось проверить состояние слоя эффектов: {error}"))?,
        None => false,
    };

    // Temporarily hide WinIsland and its transparent weather layer so they do
    // not appear in the screenshot. Restore only windows that were visible.
    // Do not silently capture the island itself if either hide operation fails.
    let mut main_hidden = false;
    let mut overlay_hidden = false;
    if main_was_visible {
        if let Some(window) = &main {
            window.hide()
                .map_err(|error| format!("Не удалось скрыть WinIsland перед скриншотом: {error}"))?;
            main_hidden = true;
        }
    }
    if overlay_was_visible {
        if let Some(window) = &overlay {
            if let Err(error) = window.hide() {
                if main_hidden {
                    if let Some(main_window) = &main {
                        if let Err(restore_error) = main_window.show() {
                            return Err(format!(
                                "Не удалось скрыть слой эффектов перед скриншотом: {error}. Также не удалось восстановить окно WinIsland: {restore_error}"
                            ));
                        }
                    }
                }
                return Err(format!("Не удалось скрыть слой эффектов перед скриншотом: {error}"));
            }
            overlay_hidden = true;
        }
    }
    tokio::time::sleep(std::time::Duration::from_millis(140)).await;

    let capture_result = match tokio::time::timeout(
        std::time::Duration::from_secs(20),
        tauri::async_runtime::spawn_blocking(move || capture_monitor_at(target_position)),
    ).await {
        Ok(Ok(result)) => result,
        Ok(Err(error)) => Err(format!("Задача создания скриншота завершилась с ошибкой: {error}")),
        Err(_) => Err("Создание скриншота превысило лимит времени.".to_string()),
    };

    // Attempt both restores even if the first one fails; otherwise a failed
    // weather-layer restore could leave the main island hidden indefinitely.
    let mut restore_error: Option<String> = None;
    if overlay_hidden {
        if let Some(window) = &overlay {
            if let Err(error) = window.show() {
                restore_error = Some(format!("Не удалось восстановить слой эффектов после скриншота: {error}"));
            }
        }
    }
    if main_hidden {
        if let Some(window) = &main {
            if let Err(error) = window.show() {
                if restore_error.is_none() {
                    restore_error = Some(format!("Не удалось восстановить окно WinIsland после скриншота: {error}"));
                }
            }
        }
    }

    match (capture_result, restore_error) {
        (Ok(_), Some(error)) => Err(error),
        (Err(capture_error), Some(restore_error)) => Err(format!("{capture_error} {restore_error}")),
        (result, None) => result,
    }
}

const MAX_QR_IMAGE_PIXELS: u64 = 20_000_000;

fn validate_qr_image_dimensions(width: u32, height: u32) -> Result<(), String> {
    if width == 0 || height == 0 || u64::from(width) * u64::from(height) > MAX_QR_IMAGE_PIXELS {
        return Err("Размер изображения превышает допустимые пределы.".to_string());
    }
    Ok(())
}

#[tauri::command]
async fn scan_qr_codes(image_data_url: String) -> Result<Vec<String>, String> {
    if image_data_url.len() > 40 * 1024 * 1024 {
        return Err("Изображение слишком большое для QR-сканирования.".to_string());
    }
    let encoded = image_data_url
        .split_once(',')
        .map(|(_, data)| data)
        .unwrap_or(image_data_url.as_str())
        .to_string();
    let bytes = BASE64.decode(encoded)
        .map_err(|_| "Не удалось прочитать данные изображения.".to_string())?;

    match tokio::time::timeout(
        std::time::Duration::from_secs(15),
        tauri::async_runtime::spawn_blocking(move || {
            let reader = image::ImageReader::new(std::io::Cursor::new(&bytes))
                .with_guessed_format()
                .map_err(|error| format!("Формат изображения не распознан: {error}"))?;
            let (width, height) = reader.into_dimensions()
                .map_err(|error| format!("Не удалось прочитать размеры изображения: {error}"))?;
            validate_qr_image_dimensions(width, height)?;

            let decoded_image = image::load_from_memory(&bytes)
                .map_err(|error| format!("Не удалось открыть изображение: {error}"))?;
            let grayscale = decoded_image.to_luma8();
            let mut decoder = quircs::Quirc::default();
            let mut results = Vec::<String>::new();

            for candidate in decoder.identify(
                grayscale.width() as usize,
                grayscale.height() as usize,
                grayscale.as_raw(),
            ) {
                let Ok(code) = candidate else { continue };
                let Ok(decoded) = code.decode() else { continue };
                let value = String::from_utf8_lossy(&decoded.payload).trim().to_string();
                if !value.is_empty() && !results.iter().any(|existing| existing == &value) {
                    results.push(value);
                }
            }
            Ok(results)
        }),
    ).await {
        Ok(Ok(result)) => result,
        Ok(Err(error)) => Err(format!("QR-сканер завершился с ошибкой: {error}")),
        Err(_) => Err("QR-сканирование заняло слишком много времени.".to_string()),
    }
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) { app.exit(0); }

#[tauri::command]
fn restart_app(app: tauri::AppHandle) -> Result<(), String> {
    let executable = std::env::current_exe().map_err(|error| error.to_string())?;
    std::process::Command::new(executable)
        .spawn()
        .map_err(|error| error.to_string())?;
    app.exit(0);
    Ok(())
}


#[cfg(target_os = "windows")]
fn audio_endpoint() -> Result<windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume, String> {
    use windows::Win32::Media::Audio::{
        eMultimedia, eRender, Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator, MMDeviceEnumerator,
    };
    use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};
    let enumerator: IMMDeviceEnumerator = unsafe {
        CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
    }.map_err(|error| error.to_string())?;
    let device = unsafe { enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia) }
        .map_err(|error| error.to_string())?;
    let endpoint: IAudioEndpointVolume = unsafe { device.Activate(CLSCTX_ALL, None) }
        .map_err(|error| error.to_string())?;
    Ok(endpoint)
}

#[tauri::command]
async fn get_system_volume() -> Result<f32, String> {
    #[cfg(target_os = "windows")]
    {
        match tokio::time::timeout(
            std::time::Duration::from_secs(5),
            tauri::async_runtime::spawn_blocking(|| {
                // Core Audio COM objects must be created and used on the same
                // worker thread, not on Tauri's UI thread.
                let _com = windows_core::init_mta().map_err(|error| error.to_string())?;
                unsafe { audio_endpoint()?.GetMasterVolumeLevelScalar() }
                    .map_err(|error| error.to_string())
            }),
        ).await {
            Ok(Ok(result)) => result,
            Ok(Err(error)) => Err(error.to_string()),
            Err(_) => Err("Reading system volume timed out".to_string()),
        }
    }
    #[cfg(not(target_os = "windows"))]
    { Err("System volume is available on Windows only".to_string()) }
}

#[tauri::command]
async fn set_system_volume(level: f32) -> Result<f32, String> {
    if !level.is_finite() { return Err("Volume must be a finite number".to_string()); }
    let level = level.clamp(0.0, 1.0);
    #[cfg(target_os = "windows")]
    {
        match tokio::time::timeout(
            std::time::Duration::from_secs(5),
            tauri::async_runtime::spawn_blocking(move || {
                // Keep COM initialization, endpoint lookup and the write on
                // one blocking worker so the WebView remains responsive.
                let _com = windows_core::init_mta().map_err(|error| error.to_string())?;
                unsafe { audio_endpoint()?.SetMasterVolumeLevelScalar(level, std::ptr::null()) }
                    .map_err(|error| error.to_string())?;
                Ok(level)
            }),
        ).await {
            Ok(Ok(result)) => result,
            Ok(Err(error)) => Err(error.to_string()),
            Err(_) => Err("Changing system volume timed out".to_string()),
        }
    }
    #[cfg(not(target_os = "windows"))]
    { let _ = level; Err("System volume is available on Windows only".to_string()) }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // WebView2 raises a separate permission request for getUserMedia.
        // Grant only microphone access to the main application webview; the
        // Windows desktop-app microphone privacy switch remains authoritative.
        .on_permission_request(|webview, kind| {
            if webview.label() == "main"
                && matches!(kind, tauri::webview::PermissionKind::Microphone)
            {
                tauri::webview::PermissionResponse::Allow
            } else {
                tauri::webview::PermissionResponse::Default
            }
        })
        .setup(|app| {
            use tauri_plugin_global_shortcut::ShortcutState;

            // This window is a transparent, borderless capsule; force native
            // shadow off as well as disabling CSS shadows around the island.
            if let Some(main) = app.get_webview_window("main") {
                let _ = main.set_shadow(false);
            }

            // Register F8 in the plugin builder so the system-wide shortcut
            // is installed as part of plugin setup, before the UI is shown.
            let shortcut_plugin = match tauri_plugin_global_shortcut::Builder::new()
                .with_shortcuts(["F8"])
            {
                Ok(builder) => builder
                    .with_handler(|handle, _shortcut, event| {
                        if event.state != ShortcutState::Pressed {
                            return;
                        }
                        // Activate the island on the UI thread first. Start
                        // the short WebView2 wake-up delay only after show/focus
                        // have actually run, then emit the recognition event.
                        let app_for_ui = handle.clone();
                        let _ = handle.run_on_main_thread(move || {
                            if let Some(window) = app_for_ui.get_webview_window("main") {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                            let app_for_event = app_for_ui.clone();
                            std::thread::spawn(move || {
                                std::thread::sleep(std::time::Duration::from_millis(180));
                                if let Some(window) = app_for_event.get_webview_window("main") {
                                    let _ = window.emit("winisland-recognize-shortcut", ());
                                }
                            });
                        });
                    })
                    .build(),
                Err(error) => {
                    eprintln!("WinIsland: unable to configure global F8 shortcut: {error}");
                    tauri_plugin_global_shortcut::Builder::new().build()
                }
            };
            app.handle().plugin(shortcut_plugin)?;

            let show = MenuItem::with_id(app, "show", "Show WinIsland", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit WinIsland", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;
            if let Some(icon) = app.default_window_icon() {
                TrayIconBuilder::new().icon(icon.clone()).menu(&menu).show_menu_on_left_click(false)
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                            let app = tray.app_handle();
                            if let Some(window) = app.get_webview_window("main") {
                                if window.is_visible().unwrap_or(false) { let _ = window.hide(); }
                                else { let _ = window.show(); let _ = window.set_focus(); }
                            }
                        }
                    })
                    .on_menu_event(|app, event| match event.id().as_ref() {
                        "show" => if let Some(window) = app.get_webview_window("main") { let _ = window.show(); let _ = window.set_focus(); },
                        "quit" => app.exit(0),
                        _ => {}
                    }).build(app)?;
            }
            Ok(())
        })
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![get_battery_status, get_media_session, control_media, recognize_song, get_system_volume, set_system_volume, set_effects_overlay, reposition_effects_overlay, set_companion_overlay, is_cursor_over_main_window, get_companion_monitor_bounds, open_ai_provider_view, close_ai_provider_view, set_capture_overlay, capture_screen, scan_qr_codes, quit_app, restart_app])
        .run(tauri::generate_context!())
        .expect("error while running WinIsland");
}

#[cfg(test)]
mod input_validation_tests {
    use super::{decode_wav_audio, monitor_contains_point, BASE64, MAX_RECOGNITION_AUDIO_BASE64_LEN};
    use base64::Engine as _;

    #[test]
    fn monitor_hit_testing_supports_negative_coordinates() {
        assert!(monitor_contains_point(-1280, 0, -1280, 0, 1280, 1024));
        assert!(monitor_contains_point(-1, 100, -1280, 0, 1280, 1024));
        assert!(!monitor_contains_point(0, 100, -1280, 0, 1280, 1024));
        assert!(!monitor_contains_point(-1281, 100, -1280, 0, 1280, 1024));
    }

    #[test]
    fn monitor_hit_testing_excludes_right_and_bottom_edges() {
        assert!(monitor_contains_point(1919, 1079, 0, 0, 1920, 1080));
        assert!(!monitor_contains_point(1920, 1079, 0, 0, 1920, 1080));
        assert!(!monitor_contains_point(1919, 1080, 0, 0, 1920, 1080));
    }

    #[test]
    fn rejects_oversized_audio_before_base64_decode() {
        let encoded = "A".repeat(MAX_RECOGNITION_AUDIO_BASE64_LEN + 1);
        assert_eq!(
            decode_wav_audio(&encoded).unwrap_err(),
            "Размер аудиофрагмента вне допустимых пределов."
        );
    }

    #[test]
    fn rejects_audio_without_wav_signature() {
        let encoded = BASE64.encode(vec![0_u8; 44]);
        assert_eq!(
            decode_wav_audio(&encoded).unwrap_err(),
            "Ожидался WAV-аудиофрагмент."
        );
    }

    #[test]
    fn accepts_qr_images_within_the_pixel_budget() {
        assert!(super::validate_qr_image_dimensions(5_000, 4_000).is_ok());
        assert!(super::validate_qr_image_dimensions(1, 1).is_ok());
    }

    #[test]
    fn rejects_qr_images_over_the_pixel_budget() {
        assert_eq!(
            super::validate_qr_image_dimensions(5_001, 4_000).unwrap_err(),
            "Размер изображения превышает допустимые пределы."
        );
    }

    #[test]
    fn rejects_zero_sized_qr_images() {
        assert!(super::validate_qr_image_dimensions(0, 100).is_err());
        assert!(super::validate_qr_image_dimensions(100, 0).is_err());
    }

    #[test]
    fn accepts_bounded_wav_payload() {
        let mut audio = vec![0_u8; 44];
        audio[0..4].copy_from_slice(b"RIFF");
        audio[8..12].copy_from_slice(b"WAVE");
        let encoded = BASE64.encode(&audio);
        assert_eq!(decode_wav_audio(&encoded).unwrap(), audio);
    }
}
