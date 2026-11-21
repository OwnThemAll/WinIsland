use std::{fs, path::Path};

fn make_icon() -> Vec<u8> {
    const W: usize = 64;
    const H: usize = 64;
    let mut pixels = Vec::with_capacity(W * H * 4);

    let point_segment_distance = |px: f32, py: f32, ax: f32, ay: f32, bx: f32, by: f32| {
        let dx = bx - ax;
        let dy = by - ay;
        let len = dx * dx + dy * dy;
        let t = if len == 0.0 { 0.0 } else { (((px - ax) * dx + (py - ay) * dy) / len).clamp(0.0, 1.0) };
        let qx = ax + t * dx;
        let qy = ay + t * dy;
        ((px - qx).powi(2) + (py - qy).powi(2)).sqrt()
    };

    for y in (0..H).rev() {
        for x in 0..W {
            let px = x as f32 + 0.5;
            let py = y as f32 + 0.5;
            let cx = px.clamp(11.0, 53.0);
            let cy = py.clamp(11.0, 53.0);
            let rounded = (px - cx).hypot(py - cy) <= 10.0;
            let mut color = if rounded { [20u8, 19, 16, 255] } else { [0, 0, 0, 0] };

            let radius = (px - 32.0).hypot(py - 32.0);
            if rounded && (radius - 18.0).abs() < 3.0 {
                color = [230, 151, 91, 255];
            }
            let w_segments = [
                (22.0, 25.0, 26.0, 42.0),
                (26.0, 42.0, 32.0, 31.0),
                (32.0, 31.0, 38.0, 42.0),
                (38.0, 42.0, 42.0, 25.0),
            ];
            if rounded && w_segments.iter().any(|(ax, ay, bx, by)| {
                point_segment_distance(px, py, *ax, *ay, *bx, *by) < 2.2
            }) {
                color = [248, 250, 255, 255];
            }
            pixels.extend_from_slice(&color);
        }
    }

    let mask_stride = ((W + 31) / 32) * 4;
    let mask = vec![0u8; mask_stride * H];
    let image_size = 40 + pixels.len() + mask.len();
    let mut ico = Vec::with_capacity(22 + image_size);
    ico.extend_from_slice(&[0, 0, 1, 0, 1, 0]);
    ico.extend_from_slice(&[64, 64, 0, 0, 1, 0, 32, 0]);
    ico.extend_from_slice(&(image_size as u32).to_le_bytes());
    ico.extend_from_slice(&22u32.to_le_bytes());

    ico.extend_from_slice(&40u32.to_le_bytes());
    ico.extend_from_slice(&(W as i32).to_le_bytes());
    ico.extend_from_slice(&((H * 2) as i32).to_le_bytes());
    ico.extend_from_slice(&1u16.to_le_bytes());
    ico.extend_from_slice(&32u16.to_le_bytes());
    ico.extend_from_slice(&0u32.to_le_bytes());
    ico.extend_from_slice(&((pixels.len() + mask.len()) as u32).to_le_bytes());
    ico.extend_from_slice(&[0u8; 16]);
    ico.extend_from_slice(&pixels);
    ico.extend_from_slice(&mask);
    ico
}

fn main() {
    let icon_dir = Path::new("icons");
    fs::create_dir_all(icon_dir).expect("failed to create icon directory");
    fs::write(icon_dir.join("icon.ico"), make_icon()).expect("failed to generate WinIsland icon");
    println!("cargo:rerun-if-changed=build.rs");
    tauri_build::build();
}
