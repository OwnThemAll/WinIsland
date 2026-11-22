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

#[tauri::command]
fn get_battery_status() -> BatteryStatus {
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
async fn get_media_session() -> media::MediaSession {
    match tokio::time::timeout(std::time::Duration::from_secs(8), tauri::async_runtime::spawn_blocking(media::get_current)).await {
        Ok(Ok(v)) => v, _ => media::MediaSession::unavailable(),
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
        .invoke_handler(tauri::generate_handler![get_battery_status, get_media_session, control_media, quit_app, restart_app])
        .run(tauri::generate_context!())
        .expect("error while running WinIsland");
}
