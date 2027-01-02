pub mod commands;
pub mod db;
pub mod error;
pub mod models;
pub mod scanner;
pub mod service;
pub mod state;

#[cfg(desktop)]
use std::sync::atomic::{AtomicBool, Ordering};
#[cfg(desktop)]
use std::sync::Mutex;

#[cfg(desktop)]
use commands::DiscordPipe;
use state::AppState;
#[cfg(desktop)]
use tauri::Emitter;
use tauri::Manager;
#[cfg(desktop)]
use tauri::Runtime;
#[cfg(desktop)]
use tauri::tray::{TrayIconBuilder, TrayIconEvent};
#[cfg(desktop)]
use tauri::menu::{Menu, MenuItemBuilder};

/// Настройка «сворачивать в трей при закрытии» (`sonora_tray_close` на фронтенде).
/// По умолчанию включена, как и в UI.
#[cfg(desktop)]
struct MinimizeToTray(AtomicBool);

/// Пункты меню трея, чтобы обновлять их подписи при смене языка.
#[cfg(desktop)]
struct TrayMenuItems<R: Runtime> {
    show: tauri::menu::MenuItem<R>,
    play_pause: tauri::menu::MenuItem<R>,
    next: tauri::menu::MenuItem<R>,
    quit: tauri::menu::MenuItem<R>,
}

#[cfg(desktop)]
#[tauri::command]
fn set_minimize_to_tray(state: tauri::State<'_, MinimizeToTray>, enabled: bool) {
    state.0.store(enabled, Ordering::Relaxed);
}

#[cfg(not(desktop))]
#[tauri::command]
fn set_minimize_to_tray(enabled: bool) {
    let _ = enabled;
}

#[cfg(desktop)]
#[tauri::command]
fn set_tray_language(
    items: tauri::State<'_, TrayMenuItems<tauri::Wry>>,
    language: String,
) -> tauri::Result<()> {
    let (show, play_pause, next, quit) = if language == "en" {
        ("Show Sonora", "Play / Pause", "Next Track", "Quit")
    } else {
        ("Показать Sonora", "Пауза / Продолжить", "Следующий трек", "Выход")
    };
    items.show.set_text(show)?;
    items.play_pause.set_text(play_pause)?;
    items.next.set_text(next)?;
    items.quit.set_text(quit)?;
    Ok(())
}

#[cfg(not(desktop))]
#[tauri::command]
fn set_tray_language(language: String) {
    let _ = language;
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(desktop)]
    let builder = builder
        .manage(MinimizeToTray(AtomicBool::new(true)))
        .manage(Mutex::new(None::<DiscordPipe>));
    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data directory");
            service::profanity::set_app_data_dir(&app_data_dir);
            let state = AppState::new(&app_data_dir)
                .expect("failed to open application database");
            app.manage(state);

            let handle = app.handle().clone();
            tauri::async_runtime::spawn_blocking(move || {
                let state = handle.state::<AppState>();
                if let Err(e) = crate::service::scanner::cleanup_on_start(state.inner()) { eprintln!("[cleanup] app-start cleanup failed: {}", e); }
            });

            #[cfg(desktop)]
            build_tray(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(desktop)]
            {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    if window.label() != "main" {
                        return;
                    }
                    let minimize_to_tray = window
                        .state::<MinimizeToTray>()
                        .0
                        .load(Ordering::Relaxed);
                    if minimize_to_tray {
                        api.prevent_close();
                        let _ = window.hide();
                    } else {
                        window.app_handle().exit(0);
                    }
                }
            }
            #[cfg(not(desktop))]
            {
                let _ = (window, event);
            }
        })
        .invoke_handler(tauri::generate_handler![
            set_minimize_to_tray,
            set_tray_language,
            commands::scan_folder,
            commands::get_default_min_duration,
            commands::get_tracks,
            commands::get_track_by_id,
            commands::list_playlists,
            commands::create_playlist,
            commands::update_playlist,
            commands::delete_playlist,
            commands::add_track_to_playlist,
            commands::remove_track_from_playlist,
            commands::get_playlist_tracks,
            commands::toggle_like_track,
            commands::get_liked_tracks,
            commands::record_listen,
            commands::reorder_playlist_tracks,
            commands::update_track_metadata,
            commands::update_discord_presence,
            commands::clear_discord_presence,
            commands::resolve_online_track,
            commands::resolve_online_source,
            commands::download_ytdlp,
            commands::save_online_track,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(desktop)]
fn build_tray<R: Runtime>(app: &mut tauri::App<R>) -> tauri::Result<()> {
    let show_item = MenuItemBuilder::with_id("show", "Показать Sonora")
        .build(app)?;
    let play_pause_item = MenuItemBuilder::with_id("play-pause", "Пауза / Продолжить")
        .build(app)?;
    let next_item = MenuItemBuilder::with_id("next", "Следующий трек")
        .build(app)?;
    let quit_item = MenuItemBuilder::with_id("quit", "Выход")
        .build(app)?;
    let menu = Menu::with_items(app, &[&show_item, &play_pause_item, &next_item, &quit_item])?;
    app.manage(TrayMenuItems {
        show: show_item,
        play_pause: play_pause_item,
        next: next_item,
        quit: quit_item,
    });

    let icon = app.default_window_icon().cloned().expect("default window icon missing");

    let mut builder = TrayIconBuilder::new()
        .tooltip("Sonora")
        .menu(&menu)
        .on_menu_event(|app, event| match event.id().0.as_ref() {
            "show" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
            "play-pause" => {
                let _ = app.emit("tray:play-pause", ());
            }
            "next" => {
                let _ = app.emit("tray:next", ());
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button, .. } = event {
                if button == tauri::tray::MouseButton::Left {
                    if let Some(window) = tray.app_handle().get_webview_window("main") {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
            }
        });

    builder = builder.icon(icon);
    builder.build(app)?;
    Ok(())
}
