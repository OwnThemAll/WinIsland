fn main() {
    // The committed ICO is the single source of truth for the application,
    // tray and installer branding. Do not generate a fallback icon here:
    // that previously overwrote the supplied silver star with the old W mark.
    println!("cargo:rerun-if-changed=icons/icon.ico");
    tauri_build::build();
}
