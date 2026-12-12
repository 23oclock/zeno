#[tauri::command]
fn save_json_file(filename: String, content: String) -> Result<Option<String>, String> {
    let file_path = rfd::FileDialog::new()
        .set_file_name(&filename)
        .add_filter("JSON 文件", &["json"])
        .save_file();

    match file_path {
        Some(path) => {
            std::fs::write(&path, content.as_bytes())
                .map_err(|e| format!("写入文件失败: {}", e))?;
            Ok(Some(path.to_string_lossy().to_string()))
        }
        None => Ok(None),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![save_json_file])
        .run(tauri::generate_context!())
        .expect("error while running Zeno");
}
