use serde::Serialize;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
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
        .setup(|app| {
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
        .invoke_handler(tauri::generate_handler![get_battery_status, get_media_session, control_media, get_system_volume, set_system_volume, quit_app, restart_app])
        .run(tauri::generate_context!())
        .expect("error while running WinIsland");
}
