#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use base64::Engine;
use std::{fs::File, io::Write, sync::Mutex};
use tauri::{Manager, State, WebviewWindow};
#[derive(Default)]
struct Export(Mutex<Option<File>>);
#[derive(serde::Serialize, serde::Deserialize)]
struct Preferences {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    decorated: bool,
    topmost: bool,
    focusable: bool,
}
#[derive(Default)]
struct Focusable(Mutex<bool>);
fn preferences(window: &WebviewWindow) -> Result<Preferences, String> {
    let position = window.outer_position().map_err(|e| e.to_string())?;
    let size = window.inner_size().map_err(|e| e.to_string())?;
    Ok(Preferences {
        x: position.x,
        y: position.y,
        width: size.width,
        height: size.height,
        decorated: window.is_decorated().unwrap_or(true),
        topmost: window.is_always_on_top().unwrap_or(false),
        focusable: *window.state::<Focusable>().0.lock().unwrap(),
    })
}
fn save_window(window: &WebviewWindow) {
    if let (Ok(p), Ok(dir)) = (
        preferences(window),
        window.app_handle().path().app_config_dir(),
    ) {
        let _ = std::fs::create_dir_all(&dir);
        if let Ok(json) = serde_json::to_vec(&p) {
            let _ = std::fs::write(dir.join("window.json"), json);
        }
    }
}
#[tauri::command]
fn window_preferences(window: WebviewWindow) -> Result<Preferences, String> {
    preferences(&window)
}
#[tauri::command]
fn window_action(window: WebviewWindow, action: String, value: Option<bool>) -> Result<(), String> {
    let result = match action.as_str() {
        "normal" => {
            window.set_fullscreen(false).map_err(|e| e.to_string())?;
            window.set_decorations(true).map_err(|e| e.to_string())?;
            *window.state::<Focusable>().0.lock().unwrap() = true;
            window.set_focusable(true)
        }
        "borderless" => {
            window.set_fullscreen(false).map_err(|e| e.to_string())?;
            window.set_decorations(false)
        }
        "fullscreen" => window.set_fullscreen(!window.is_fullscreen().unwrap_or(false)),
        "topmost" => window.set_always_on_top(value.unwrap_or(false)),
        "focusable" => {
            let focus = value.unwrap_or(true);
            *window.state::<Focusable>().0.lock().unwrap() = focus;
            window.set_focusable(focus)
        }
        "minimize" => window.minimize(),
        "drag" => window.start_dragging(),
        "quit" => {
            save_window(&window);
            window.app_handle().exit(0);
            Ok(())
        }
        _ => return Err("Unknown window action".into()),
    };
    result.map_err(|e| e.to_string())?;
    if action != "drag" && action != "minimize" {
        save_window(&window);
    }
    Ok(())
}
#[tauri::command]
fn begin_backup(name: String, state: State<Export>) -> Result<(), String> {
    let path = rfd::FileDialog::new()
        .set_file_name(name)
        .add_filter("EVA backup", &["evabackup"])
        .save_file()
        .ok_or("已取消导出")?;
    let file = File::create(path).map_err(|e| e.to_string())?;
    *state.0.lock().unwrap() = Some(file);
    Ok(())
}
#[tauri::command]
fn write_backup(data: String, state: State<Export>) -> Result<(), String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data)
        .map_err(|e| e.to_string())?;
    if bytes.len() > 1024 * 1024 {
        return Err("Chunk too large".into());
    }
    state
        .0
        .lock()
        .unwrap()
        .as_mut()
        .ok_or("No export session")?
        .write_all(&bytes)
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn finish_backup(state: State<Export>) -> Result<(), String> {
    if let Some(mut f) = state.0.lock().unwrap().take() {
        f.flush().map_err(|e| e.to_string())?;
    }
    Ok(())
}
#[tauri::command]
async fn smoke_ready(window: WebviewWindow) -> Result<(), String> {
    let args: Vec<String> = std::env::args().collect();
    if let Some(i) = args.iter().position(|a| a == "--window-smoke-test") {
        if let Some(path) = args.get(i + 1) {
            let mut results = serde_json::Map::new();
            window.set_decorations(false).map_err(|e| e.to_string())?;
            results.insert(
                "borderless".into(),
                serde_json::json!(!window.is_decorated().unwrap_or(true)),
            );
            window.set_always_on_top(true).map_err(|e| e.to_string())?;
            results.insert(
                "topmost".into(),
                serde_json::json!(window.is_always_on_top().unwrap_or(false)),
            );
            window.set_fullscreen(true).map_err(|e| e.to_string())?;
            std::thread::sleep(std::time::Duration::from_millis(600));
            results.insert(
                "fullscreen".into(),
                serde_json::json!(window.is_fullscreen().unwrap_or(false)),
            );
            window.set_fullscreen(false).map_err(|e| e.to_string())?;
            window.set_decorations(true).map_err(|e| e.to_string())?;
            window.set_always_on_top(false).map_err(|e| e.to_string())?;
            results.insert(
                "normal_restored".into(),
                serde_json::json!(window.is_decorated().unwrap_or(false)),
            );
            results.insert("frontend_ready".into(), serde_json::json!(true));
            results.insert("version".into(), serde_json::json!(env!("CARGO_PKG_VERSION")));
            std::fs::write(path, serde_json::to_vec_pretty(&results).unwrap())
                .map_err(|e| e.to_string())?;
            window.app_handle().exit(0);
        }
    }
    Ok(())
}
fn main() {
    tauri::Builder::default()
        .manage(Export::default())
        .manage(Focusable(Mutex::new(true)))
        .setup(|app| {
            let window = app.get_webview_window("main").unwrap();
            if let Ok(dir) = app.path().app_config_dir() {
                if let Ok(bytes) = std::fs::read(dir.join("window.json")) {
                    if let Ok(p) = serde_json::from_slice::<Preferences>(&bytes) {
                        // Keep restored windows within an existing monitor, including disconnected displays.
                        if let Ok(monitors) = window.available_monitors() {
                            if monitors.iter().any(|m| {
                                let o = m.position();
                                let s = m.size();
                                p.x >= o.x
                                    && p.y >= o.y
                                    && p.x + 100 < o.x + s.width as i32
                                    && p.y + 100 < o.y + s.height as i32
                            }) {
                                let _ = window.set_position(tauri::PhysicalPosition::new(p.x, p.y));
                            }
                        }
                        let _ = window.set_size(tauri::PhysicalSize::new(
                            p.width.clamp(320, 3840),
                            p.height.clamp(260, 2160),
                        ));
                        let _ = window.set_decorations(p.decorated);
                        let _ = window.set_always_on_top(p.topmost);
                        let _ = window.set_focusable(p.focusable);
                        *app.state::<Focusable>().0.lock().unwrap() = p.focusable;
                    }
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
                if let Some(webview) = window.app_handle().get_webview_window(window.label()) {
                    save_window(&webview);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            window_action,
            window_preferences,
            begin_backup,
            write_backup,
            finish_backup,
            smoke_ready
        ])
        .run(tauri::generate_context!())
        .expect("EVA Chrono native startup failed");
}
