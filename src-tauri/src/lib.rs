use serde::Serialize;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

mod media;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BatteryStatus {
    percentage: Option<u8>,
    state: String,
}

#[tauri::command]
fn get_battery_status() -> BatteryStatus {
    let unavailable = || BatteryStatus { percentage: None, state: "Unavailable".to_string() };
    let manager = match battery::Manager::new() { Ok(manager) => manager, Err(_) => return unavailable() };
    let mut batteries = match manager.batteries() { Ok(batteries) => batteries, Err(_) => return unavailable() };
    match batteries.next() {
        Some(Ok(battery)) => BatteryStatus {
            percentage: Some(battery.state_of_charge().get::<battery::units::ratio::percent>().round().clamp(0.0, 100.0) as u8),
            state: format!("{:?}", battery.state()),
        },
        _ => unavailable(),
    }
}

#[tauri::command]
async fn get_media_session() -> media::MediaSession {
    match tokio::time::timeout(
        std::time::Duration::from_secs(8),
        tauri::async_runtime::spawn_blocking(media::get_current),
    )
    .await
    {
        Ok(Ok(session)) => session,
        Ok(Err(_)) | Err(_) => media::MediaSession::unavailable(),
    }
}

#[tauri::command]
async fn control_media(action: String) -> Result<bool, String> {
    match tokio::time::timeout(
        std::time::Duration::from_secs(8),
        tauri::async_runtime::spawn_blocking(move || media::control(&action)),
    )
    .await
    {
        Ok(Ok(result)) => result,
        Ok(Err(error)) => Err(error.to_string()),
        Err(_) => Err("Media command timed out".to_string()),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let show = MenuItem::with_id(app, "show", "Show WinIsland", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit WinIsland", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;

            if let Some(icon) = app.default_window_icon() {
                TrayIconBuilder::new()
                    .icon(icon.clone())
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            let app = tray.app_handle();
                            if let Some(window) = app.get_webview_window("main") {
                                if window.is_visible().unwrap_or(false) {
                                    let _ = window.hide();
                                } else {
                                    let _ = window.show();
                                    let _ = window.set_focus();
                                }
                            }
                        }
                    })
                    .on_menu_event(|app, event| match event.id().as_ref() {
                        "show" => {
                            if let Some(window) = app.get_webview_window("main") {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                        "quit" => app.exit(0),
                        _ => {}
                    })
                    .build(app)?;
            }
            Ok(())
        })
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
        .invoke_handler(tauri::generate_handler![
            get_battery_status,
            get_media_session,
            control_media
        ])
        .run(tauri::generate_context!())
        .expect("error while running WinIsland");
}
