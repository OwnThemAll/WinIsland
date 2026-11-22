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
fn get_media_session() -> media::MediaSession {
    media::get_current()
}

#[tauri::command]
fn control_media(action: String) -> Result<bool, String> {
    media::control(&action)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_battery_status,
            get_media_session,
            control_media
        ])
        .run(tauri::generate_context!())
        .expect("error while running WinIsland");
}
