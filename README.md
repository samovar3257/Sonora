# Sonora

<p align="center">
  <strong>A fast, offline music player built with Rust, Tauri v2, and React.</strong><br/>
  Local library · Extended customization · Online URL · System tray · Discord Rich Presence · RU / EN · v1.1.0
</p>

<p align="center">
  <a href="README.ru.md">Русский</a> · <strong>English</strong>
</p>

---

## About

**Sonora** is a lightweight, offline-first audio player for Windows. It scans your local music folders, reads track metadata, and keeps everything in a fast SQLite library — local playback needs no accounts and no internet connection. An optional **Online URL** mode adds streaming and saving tracks and playlists by link.

Its signature feature is a dynamic backdrop that extracts the dominant color from the current album or playlist cover and blends it into a smooth, Spotify-inspired gradient across the whole interface.

Built with:

- **Rust** — scanner, SQLite library, metadata and playback state helpers
- **Tauri v2** — native desktop shell, system tray, filesystem and Discord integration
- **React + TypeScript + Tailwind CSS** — responsive desktop and mobile layouts

## Features

- **Local library with SQLite** — recursively scan folders, read tags, edit track metadata, organize playlists, like tracks, and avoid duplicates on rescan.
- **Extended interface customization** — pick an accent color (a custom shade or auto-picked from the current cover art), choose one of four background modes (adaptive gradient, blurred cover, pure dark OLED, or your own background image), switch to a compact list layout, and hide covers.
- **Music by link (Online URL)** — stream and save individual tracks or whole playlists by link (YouTube, SoundCloud, direct audio links, and search by Spotify link), with one-click `yt-dlp` installation on Windows.
- **System tray** — minimize to tray on close, restore from the tray icon, and control playback or quit from the tray menu.
- **Discord Rich Presence** — show the currently playing track in your Discord profile, with automatic profanity censorship and a per-track / per-playlist blacklist.
- **Lyrics-free, distraction-free player** — shuffle, repeat modes, seek, volume, media keys, and a compact mobile-friendly layout.
- **Russian / English interface** — switch languages in Settings → System; the system tray menu follows automatically. The first launch picks `ru` for Russian-language systems and `en` otherwise.
- **Supported formats** — MP3, FLAC, WAV, OGG, M4A, AAC.

## Download

Grab the latest portable `.exe` from **[GitHub Releases](../../releases/latest)** — no installation required, just run it.

> On first launch, open **Settings → Library** and choose a folder with your music.

## Windows: launch quirks

- **SmartScreen warning on first launch** — the portable `sonora.exe` distributed from GitHub is not signed with a paid commercial EV Code Signing certificate. On first launch, Windows SmartScreen shows a warning («Система Windows защитила ваш компьютер» / “Windows protected your PC”). Click **«Подробнее» → «Выполнить в любом случае»** (“More info” → “Run anyway”).
- **Closing the window minimizes to the system tray** — clicking the close button does not quit the app; it minimizes it to the tray so playback continues in the background. To quit completely, right-click the tray icon → **«Выход»** (“Quit”).
- **Discord Rich Presence** only works while the desktop Discord client is running with the same administrator privilege level as Sonora.

## Android build (.apk)

The Android build targets Android 10+ and ships as a signed portable `.apk` — no store release. Highlights of the mobile build:

- **Swipe-out side menu** — swipe from the left screen edge to open the side menu.
- **Background media notification** — a full-featured system media notification in the notification shade (track, album, playback controls) keeps playback going in the background.
- **Automatic rescan on return** — the library refreshes itself when you return to the app.
- **Short-sound filtering** — short tones/ringtones (< 30 s) are filtered out automatically (mobile default).

### First launch on Android 10+

- Allow storage / file access when prompted (or in **Settings → Apps → Sonora → Permissions → Storage**).
- In the player settings, choose the `/storage/emulated/0/Music` or `/storage/emulated/0/Download` folder.

## Development

Requirements: [Node.js](https://nodejs.org/) 20+, [Rust](https://rustup.rs/) (stable), and the Tauri v2 prerequisites for your platform.

```bash
# Install frontend dependencies
npm install

# Run in development mode
npm run tauri dev

# Build a release bundle
npm run tauri build
```

The release build artifacts are placed in `src-tauri/target/release/`.

## Disclaimer

> Sonora is an independent offline local music player built for personal use and is not affiliated with, endorsed, or sponsored by Spotify AB.

## License

Personal project. All rights reserved by the author unless stated otherwise.
