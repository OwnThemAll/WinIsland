use serde::Serialize;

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
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
        .invoke_handler(tauri::generate_handler![
            get_battery_status,
            get_media_session,
            control_media
        ])
        .run(tauri::generate_context!())
        .expect("error while running WinIsland");
}
