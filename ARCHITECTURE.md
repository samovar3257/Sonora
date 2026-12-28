# Sonora вЂ” РђСЂС…РёС‚РµРєС‚СѓСЂР° РїСЂРѕРµРєС‚Р°

Р›РѕРєР°Р»СЊРЅС‹Р№ РѕС„Р»Р°Р№РЅ-Р°СѓРґРёРѕРїР»РµРµСЂ РЅР° **Tauri v2 + Rust + React + TypeScript + Tailwind CSS**, РїСЂРёС†РµР» РЅР° Windows, Linux Рё Android.

РџСЂРёРЅС†РёРї: РІСЃС‘ РѕС„Р»Р°Р№РЅ, Р±РµР· РІРЅРµС€РЅРёС… СЃРµСЂРІРёСЃРѕРІ. РђСѓРґРёРѕС„Р°Р№Р»С‹ С‡РёС‚Р°СЋС‚СЃСЏ СЃ Р»РѕРєР°Р»СЊРЅРѕРіРѕ РґРёСЃРєР°, С‚РµРіРё вЂ” С‡РёСЃС‚С‹РјРё Rust-РєСЂРµР№С‚Р°РјРё, С…СЂР°РЅРµРЅРёРµ вЂ” SQLite.

---

## 1. РЎС‚РµРє Рё РєСЂР°Р№РЅРёРµ СЂРµС€РµРЅРёСЏ

| РЎР»РѕР№ | РўРµС…РЅРѕР»РѕРіРёСЏ | РџРѕС‡РµРјСѓ |
|---|---|---|
| РћР±РѕР»РѕС‡РєР° | Tauri v2 | РњР°Р»С‹Р№ Р±Р°РЅРґР», РѕР±С‰РёР№ Rust-Р±СЌРєРµРЅРґ, Android/Desktop |
| Р‘СЌРєРµРЅРґ | Rust | Р‘РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ, РїСЂРѕРёР·РІРѕРґРёС‚РµР»СЊРЅРѕСЃС‚СЊ |
| РўРµРіРё Рё РѕР±Р»РѕР¶РєРё | `lofty` | Р§РёСЃС‚С‹Р№ Rust, РїРѕРґРґРµСЂР¶РёРІР°РµС‚ MP3/FLAC/OGG/WAV/M4A |
| РЎРєР°РЅРёСЂРѕРІР°РЅРёРµ РїР°РїРѕРє | `walkdir` | Р РµРєСѓСЂСЃРёРІРЅС‹Р№ РѕР±С…РѕРґ Р±РµР· Р±Р»РѕРєРёСЂРѕРІРѕРє |
| Р‘Р°Р·Р° РґР°РЅРЅС‹С… | `rusqlite` (С„РёС‡Р° `bundled`) | SQLite РІ РѕРґРЅРѕРј Р±РёРЅР°СЂРЅРёРєРµ, Р±РµР· РІРЅРµС€РЅРµРіРѕ РґСЂР°Р№РІРµСЂР° |
| Р”РёР°Р»РѕРіРё | `tauri-plugin-dialog` | Р’С‹Р±РѕСЂ С„Р°Р№Р»РѕРІ/РїР°РїРѕРє |
| Р¤Р°Р№Р»С‹ | `tauri-plugin-fs` | Р”РѕСЃС‚СѓРї Рє С„Р°Р№Р»РѕРІРѕР№ СЃРёСЃС‚РµРјРµ РёР· С„СЂРѕРЅС‚Р° |
| РђСѓРґРёРѕ РІ WebView | `protocol-asset` | Р›РѕРєР°Р»СЊРЅРѕРµ РІРѕСЃРїСЂРѕРёР·РІРµРґРµРЅРёРµ С‡РµСЂРµР· `asset://localhost/` |
| Р¤СЂРѕРЅС‚РµРЅРґ | React + TypeScript | РР·РІРµСЃС‚РЅС‹Р№ СЃС‚РµРє, СЃС‚СЂРѕРіР°СЏ С‚РёРїРёР·Р°С†РёСЏ |
| РЎС‚РёР»Рё | Tailwind CSS v4 (`@tailwindcss/vite`) | РЈС‚РёР»РёС‚Р°СЂРЅС‹Рµ РєР»Р°СЃСЃС‹, С‚С‘РјРЅР°СЏ РїР°Р»РёС‚СЂР° Spotify |
| РџР»РµРµСЂ | HTML5 `<audio>` + `navigator.mediaSession` | РЎРёСЃС‚РµРјРЅС‹Рµ РєРЅРѕРїРєРё СѓРїСЂР°РІР»РµРЅРёСЏ РЅР° РџРљ Рё РЅР° СЌРєСЂР°РЅРµ Р±Р»РѕРєРёСЂРѕРІРєРё Android |

**РљР»СЋС‡РµРІРѕРµ РѕРіСЂР°РЅРёС‡РµРЅРёРµ:** С‚РѕР»СЊРєРѕ С‡РёСЃС‚С‹Рµ Rust-РєСЂРµР№С‚С‹ Р±РµР· С‚СЏР¶С‘Р»С‹С… C/C++ Р·Р°РІРёСЃРёРјРѕСЃС‚РµР№ вЂ” РёРЅР°С‡Рµ Р»РѕРјР°С‚СЊ СЃР±РѕСЂРєСѓ РїРѕРґ Android NDK (`lofty`, `walkdir`, `rusqlite/bundled`, РїР»Р°РіРёРЅС‹ Tauri вЂ” РІСЃРµ РїРѕРґС…РѕРґСЏС‚; РЅРёРєР°РєРѕРіРѕ `ffmpeg`, `alsa`, `libmp3lame`).

---

## 2. Р”РµСЂРµРІРѕ РґРёСЂРµРєС‚РѕСЂРёР№

```
E:\Projects\Sonora
в”њв”Ђв”Ђ ARCHITECTURE.md          # Р­С‚РѕС‚ С„Р°Р№Р» вЂ” Р°СЂС…РёС‚РµРєС‚СѓСЂР° Рё С‡РµРєР»РёСЃС‚
в”њв”Ђв”Ђ package.json             # Р—Р°РІРёСЃРёРјРѕСЃС‚Рё С„СЂРѕРЅС‚Р°, СЃРєСЂРёРїС‚С‹
в”њв”Ђв”Ђ vite.config.ts           # Vite + @tailwindcss/vite
в”њв”Ђв”Ђ tsconfig.json            # TypeScript (СЃС‚СЂРѕРіР°СЏ С‚РёРїРѕРІР°СЏ РїСЂРѕРІРµСЂРєР°)
в”њв”Ђв”Ђ index.html               # РўРѕС‡РєР° РІС…РѕРґР° WebView
в”њв”Ђв”Ђ src/
в”‚   в”њв”Ђв”Ђ main.tsx             # РњРѕРЅС‚РёСЂРѕРІР°РЅРёРµ React, РёРјРїРѕСЂС‚ index.css
в”‚   в”њв”Ђв”Ђ App.tsx              # РљРѕСЂРЅРµРІРѕР№ РєРѕРјРїРѕРЅРµРЅС‚, РјР°СЂС€СЂСѓС‚РёР·Р°С†РёСЏ
в”‚   в”њв”Ђв”Ђ index.css            # Tailwind + С‚С‘РјРЅР°СЏ РїР°Р»РёС‚СЂР° Spotify
в”‚   в”њв”Ђв”Ђ components/
в”‚   в”‚   в”њв”Ђв”Ђ Sidebar.tsx      # Р›РµРІС‹Р№ СЃР°Р№РґР±Р°СЂ: РїР»РµР№Р»РёСЃС‚С‹, РЅР°РІРёРіР°С†РёСЏ
в”‚   в”‚   в”њв”Ђв”Ђ TrackList.tsx    # Р¦РµРЅС‚СЂР°Р»СЊРЅС‹Р№ СЃРїРёСЃРѕРє С‚СЂРµРєРѕРІ
в”‚   в”‚   в”њв”Ђв”Ђ PlayerBar.tsx    # РќРёР¶РЅСЏСЏ РїР°РЅРµР»СЊ РїР»РµРµСЂР° (РґРµСЃРєС‚РѕРї)
в”‚   в”‚   в”њв”Ђв”Ђ NowPlaying.tsx   # РљР°СЂС‚РѕС‡РєР° С‚РµРєСѓС‰РµРіРѕ С‚СЂРµРєР° (РѕР±Р»РѕР¶РєР° + РЅР°Р·РІР°РЅРёРµ + Р°РІС‚РѕСЂ)
в”‚   в”‚   в””в”Ђв”Ђ MobileHeader.tsx # Р›РёРїРєР°СЏ РїР°РЅРµР»СЊ С‚РµРєСѓС‰РµРіРѕ С‚СЂРµРєР° + Play/Pause (mobile)
в”‚   в”њв”Ђв”Ђ hooks/
в”‚   в”‚   в”њв”Ђв”Ђ usePlayer.ts     # РЎРѕСЃС‚РѕСЏРЅРёРµ РїР»РµРµСЂР°, СѓРїСЂР°РІР»РµРЅРёРµ <audio>
в”‚   в”‚   в”њв”Ђв”Ђ useMediaSession.ts # navigator.mediaSession (СЃРёСЃС‚РµРјРЅС‹Рµ РєРЅРѕРїРєРё)
в”‚   в”‚   в””в”Ђв”Ђ useLibrary.ts    # Р—Р°РїСЂРѕСЃС‹ Рє SQLite / commands
в”‚   в”њв”Ђв”Ђ services/
в”‚   в”‚   в”њв”Ђв”Ђ tauri.ts         # РћР±С‘СЂС‚РєРё РЅР°Рґ invoke/listen (С‚РёРїРёР·РёСЂРѕРІР°РЅРЅС‹Рµ)
в”‚   в”‚   в”њв”Ђв”Ђ audio.ts         # URL asset:// РґР»СЏ С‚РµРєСѓС‰РµРіРѕ С‚СЂРµРєР°
в”‚   в”‚   в””в”Ђв”Ђ database.ts      # РўРёРїС‹ DTO (Track, Playlist, ...)
в”‚   в”њв”Ђв”Ђ state/
в”‚   в”‚   в””в”Ђв”Ђ playerStore.ts   # Zustand/СЃС‚oСЃ: С‚РµРєСѓС‰РёР№ С‚СЂРµРє, РїРѕР·РёС†РёСЏ, РѕС‡РµСЂРµРґСЊ
в”‚   в”њв”Ђв”Ђ types/
в”‚   в”‚   в””в”Ђв”Ђ models.ts        # TypeScript-РјРѕРґРµР»Рё: Track, Playlist, PlaylistTrack
в”‚   в””в”Ђв”Ђ assets/
в”‚       в””в”Ђв”Ђ *                 # РЎС‚Р°С‚РёС‡РЅС‹Рµ Р°СЃСЃРµС‚С‹ (Р»РѕРіРѕС‚РёРїС‹ Рё С‚.Рґ.)
в”њв”Ђв”Ђ src-tauri/
в”‚   в”њв”Ђв”Ђ Cargo.toml           # Rust-РїР°РєРµС‚С‹: lofty, walkdir, rusqlite/bundled, РїР»Р°РіРёРЅС‹
в”‚   в”њв”Ђв”Ђ tauri.conf.json      # tauri.conf.json (productName=Sonora, identifier=com.kesha.sonora)
в”‚   в”њв”Ђв”Ђ build.rs             # tauri-build
в”‚   в”њв”Ђв”Ђ capabilities/
в”‚   в”‚   в””в”Ђв”Ђ default.json     # РџСЂР°РІР°: core:default, dialog, fs, asset
в”‚   в”њв”Ђв”Ђ icons/               # РРєРѕРЅРєРё РїСЂРёР»РѕР¶РµРЅРёСЏ (32/128/icon.ico/.icns)
в”‚   в””в”Ђв”Ђ src/
в”‚       в”њв”Ђв”Ђ main.rs          # РўРѕС‡РєР° РІС…РѕРґР° (windows_subsystem)
в”‚       в”њв”Ђв”Ђ lib.rs           # Builder, СЂРµРіРёСЃС‚СЂР°С†РёСЏ РїР»Р°РіРёРЅРѕРІ Рё commands
в”‚       в”њв”Ђв”Ђ commands.rs      # #[tauri::command] С„СѓРЅРєС†РёРё (РєРѕРЅС‚СЂР°РєС‚Р°Рј РЅРёР¶Рµ)
в”‚       в”њв”Ђв”Ђ db.rs            # SQLite: РѕС‚РєСЂС‹С‚РёРµ/РјРёРіСЂР°С†РёРё, СЃС…РµРјС‹, CRUD
в”‚       в”њв”Ђв”Ђ scanner.rs       # walkdir + lofty: СЃРєР°РЅРёСЂРѕРІР°РЅРёРµ РїР°РїРѕРє Рё С‡С‚РµРЅРёРµ С‚РµРіРѕРІ
в”‚       в””в”Ђв”Ђ models.rs        # Rust-СЃС‚СЂСѓРєС‚СѓСЂС‹: Track, Playlist, ...
в””в”Ђв”Ђ (android/ вЂ” РіРµРЅРµСЂРёСЂСѓРµС‚СЃСЏ `npm run tauri android init`)
```

**Р¦РµР»СЊ вЂ” С„Р°Р№Р»С‹ в‰¤ 150вЂ“200 СЃС‚СЂРѕРє.** РљР°Р¶РґС‹Р№ С„Р°Р№Р» РґРѕР»Р¶РµРЅ Р±С‹С‚СЊ СѓРґРѕР±РµРЅ РґР»СЏ С‚РѕС‡РµС‡РЅРѕР№ РїСЂР°РІРєРё.

---

## 3. РўР°Р±Р»РёС†Р° РєСЂРµР№С‚РѕРІ Рё РїР»Р°РіРёРЅРѕРІ

### Р‘СЌРєРµРЅРґ (src-tauri/Cargo.toml)

| РљСЂРµР№С‚ / РїР»Р°РіРёРЅ | РќР°Р·РЅР°С‡РµРЅРёРµ |
|---|---|
| `tauri` v2 | РЇРґСЂРѕ РїСЂРёР»РѕР¶РµРЅРёСЏ |
| `tauri-plugin-dialog` | Р’С‹Р±РѕСЂ РїР°РїРѕРє/С„Р°Р№Р»РѕРІ |
| `tauri-plugin-fs` | Р”РѕСЃС‚СѓРї Рє С„Р°Р№Р»РѕРІРѕР№ СЃРёСЃС‚РµРјРµ РёР· WebView |
| `tauri-plugin-opener` | РћС‚РєСЂС‹С‚РёРµ СЃСЃС‹Р»РѕРє/С„Р°Р№Р»РѕРІ (СѓР¶Рµ РІРєР»СЋС‡С‘РЅ) |
| `lofty` | Р§С‚РµРЅРёРµ РјРµС‚Р°РґР°РЅРЅС‹С… (MP3/FLAC/OGG/WAV/M4A) Рё РѕР±Р»РѕР¶РµРє |
| `walkdir` | Р РµРєСѓСЂСЃРёРІРЅС‹Р№ РѕР±С…РѕРґ РєР°С‚Р°Р»РѕРіРѕРІ |
| `rusqlite` (feature `bundled`) | SQLite Р±РµР· РІРЅРµС€РЅРµР№ Р±РёР±Р»РёРѕС‚РµРєРё |
| `serde` / `serde_json` | РЎРµСЂРёР°Р»РёР·Р°С†РёСЏ РјРѕРґРµР»РµР№ |
| `asset` (РІ tauri: `protocol-asset`) | РћС‚РґР°С‡Р° Р»РѕРєР°Р»СЊРЅС‹С… С„Р°Р№Р»РѕРІ РїРѕ `asset://localhost/` |

### Р¤СЂРѕРЅС‚РµРЅРґ (package.json)

| Р—Р°РІРёСЃРёРјРѕСЃС‚СЊ | РќР°Р·РЅР°С‡РµРЅРёРµ |
|---|---|
| `react` / `react-dom` | UI |
| `@tauri-apps/api` | `invoke`, `event`, `asset` |
| `@tailwindcss/vite` + `tailwindcss` | РЎС‚РёР»Рё (vite-РїР»Р°РіРёРЅ) |
| `typescript` | РўРёРїС‹ |
| (РѕРїС†.) `zustand` | РЎРѕСЃС‚РѕСЏРЅРёРµ РїР»РµРµСЂР° |

---

## 4. РЎС…РµРјР° SQLite

Р¤Р°Р№Р»: `<data-dir>/sonora.db` (С‡РµСЂРµР· `tauri::path` / platform dir).

### tracks
```sql
CREATE TABLE IF NOT EXISTS tracks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  path TEXT NOT NULL UNIQUE,       -- Р°Р±СЃРѕР»СЋС‚РЅС‹Р№ РїСѓС‚СЊ Рє С„Р°Р№Р»Сѓ
  title TEXT NOT NULL,
  artist TEXT,
  album TEXT,
  duration_ms INTEGER,
  cover_path TEXT,                  -- РїСѓС‚СЊ Рє РІСЃС‚СЂРѕРµРЅРЅРѕР№/РІРЅРµС€РЅРµР№ РѕР±Р»РѕР¶РєРµ
  added_at INTEGER NOT NULL          -- unix ms
);
CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist);
CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album);
```

### playlists
```sql
CREATE TABLE IF NOT EXISTS playlists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
```

### playlist_tracks
```sql
CREATE TABLE IF NOT EXISTS playlist_tracks (
  playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY (playlist_id, track_id)
);
```

### liked_tracks
```sql
CREATE TABLE IF NOT EXISTS liked_tracks (
  track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
```

---

## 5. РљРѕРЅС‚СЂР°РєС‚ `#[tauri::command]` С„СѓРЅРєС†РёР№

| РљРѕРјР°РЅРґР° | РџР°СЂР°РјРµС‚СЂС‹ | Р’РѕР·РІСЂР°С‚ |
|---|---|---|
| `scan_folder` | `path: String` | `Vec<Track>` вЂ” СЃРєР°РЅРёСЂРѕРІР°РЅРёРµ + upsert РІ Р‘Р” |
| `get_tracks` | вЂ” | `Vec<Track>` |
| `get_track` | `id: i64` | `Track` |
| `get_playlists` | вЂ” | `Vec<Playlist>` |
| `get_playlist_tracks` | `playlist_id: i64` | `Vec<Track>` |
| `create_playlist` | `name: String` | `i64` |
| `add_track_to_playlist` | `playlist_id: i64, track_id: i64` | `()` |
| `remove_track_from_playlist` | `playlist_id: i64, track_id: i64` | `()` |
| `toggle_like` | `track_id: i64` | `bool` (liked) |
| `get_liked_tracks` | вЂ” | `Vec<Track>` |
| `get_asset_url` | `path: String` | `String` (asset:// URL) |

РћР±СЂР°Р±РѕС‚РєР° РѕС€РёР±РѕРє: РІСЃРµ РєРѕРјР°РЅРґС‹ РІРѕР·РІСЂР°С‰Р°СЋС‚ `Result<T, String>`; С„СЂРѕРЅС‚РµРЅРґ РѕР±СЂР°Р±Р°С‚С‹РІР°РµС‚ С‡РµСЂРµР· `invoke` Рё toast/console.

---

## 6. UI-РјР°РєРµС‚ (Р°РґР°РїС‚РёРІ)

### Р”РµСЃРєС‚РѕРї (>= 768px)
- Р›РµРІС‹Р№ СЃР°Р№РґР±Р°СЂ (~240px): Р»РѕРіРѕС‚РёРї, РїР»РµР№Р»РёСЃС‚С‹, В«РР·Р±СЂР°РЅРЅРѕРµВ», РЅР°РІРёРіР°С†РёСЏ (Р‘РёР±Р»РёРѕС‚РµРєР°/РџР»РµР№Р»РёСЃС‚С‹).
- Р¦РµРЅС‚СЂ: СЃРїРёСЃРѕРє С‚СЂРµРєРѕРІ СЃ РѕР±Р»РѕР¶РєРѕР№, РЅР°Р·РІР°РЅРёРµРј, Р°СЂС‚РёСЃС‚РѕРј, РґР»РёС‚РµР»СЊРЅРѕСЃС‚СЊСЋ.
- РќРёР¶РЅСЏСЏ РїР°РЅРµР»СЊ: Play/Pause, Prev/Next, РѕСЃСЊ РїСЂРѕРіСЂРµСЃСЃР°, РіСЂРѕРјРєРѕСЃС‚СЊ, РѕР±Р»РѕР¶РєР° + РјРµС‚Р°.

### РњРѕР±РёР»СЊРЅС‹Р№ (< 768px, Android)
- Р¤РёРєСЃРёСЂРѕРІР°РЅРЅР°СЏ РІРµСЂС…РЅСЏСЏ РїР°РЅРµР»СЊ: РѕР±Р»РѕР¶РєР° + В«РќР°Р·РІР°РЅРёРµ С‚СЂРµРєР°В» + В«РђРІС‚РѕСЂВ» + Play/Pause.
- РќРёР¶Рµ: СѓР·РєРёР№ Р»РµРІС‹Р№ СЃР°Р№РґР±Р°СЂ СЃ РєРЅРѕРїРєР°РјРё Р±С‹СЃС‚СЂРѕРіРѕ РїРµСЂРµРєР»СЋС‡РµРЅРёСЏ `1`, `2`, `3` (РїСЂРѕРєСЂСѓС‚РєР° СЃРїРёСЃРєР°/РїР»РµР№Р»РёСЃС‚РѕРІ).
- РћСЃРЅРѕРІРЅР°СЏ РѕР±Р»Р°СЃС‚СЊ: Р·Р°РіРѕР»РѕРІРѕРє РїР»РµР№Р»РёСЃС‚Р° + СЃРїРёСЃРѕРє С‚СЂРµРєРѕРІ (В«РќР°Р·РІР°РЅРёРµ С‚СЂРµРєР°В» + В«РђРІС‚РѕСЂВ»).

### РџР»РµРµСЂ
- HTML5 `<audio>` СЌР»РµРјРµРЅС‚; `audio.src = asset://localhost/<path>`.
- `navigator.mediaSession.metadata` (title, artist, album, artwork) + РґРµР№СЃС‚РІРёСЏ `play/pause/next/previous`.

---

## 7. РџРѕС€Р°РіРѕРІС‹Р№ С‡РµРєР»РёСЃС‚ СЂР°Р·СЂР°Р±РѕС‚РєРё (РїРѕ 1 С„Р°Р№Р»Сѓ)

1. `src-tauri/Cargo.toml` вЂ” РґРѕР±Р°РІРёС‚СЊ РєСЂРµР№С‚С‹: `lofty`, `walkdir`, `rusqlite` (feature = ["bundled"]); `serde`, `serde_json`.
2. `src-tauri/src/models.rs` вЂ” Rust-СЃС‚СЂСѓРєС‚СѓСЂС‹: `Track`, `Playlist`, `PlaylistTrack`, `LikedTrack`.
3. `src-tauri/src/db.rs` вЂ” РѕС‚РєСЂС‹С‚РёРµ Р‘Р”, РїСЂРёРјРµРЅСЏС‚СЊ РјРёРіСЂР°С†РёРё (4 С‚Р°Р±Р»РёС†С‹), CRUD-С„СѓРЅРєС†РёРё.
4. `src-tauri/src/scanner.rs` вЂ” walkdir РѕР±С…РѕРґ, lofty С‡С‚РµРЅРёРµ С‚РµРіРѕРІ/РѕР±Р»РѕР¶РєРё, upsert РІ Р‘Р”.
5. `src-tauri/src/commands.rs` вЂ” `#[tauri::command]` РѕР±С‘СЂС‚РєРё (РєРѕРЅС‚СЂР°РєС‚ РёР· В§5).
6. `src-tauri/src/lib.rs` вЂ” Р·Р°СЂРµРіРёСЃС‚СЂРёСЂРѕРІР°С‚СЊ РїР»Р°РіРёРЅС‹ (`opener`, `dialog`, `fs`), РєРѕРјР°РЅРґС‹, `asset`.
7. `src-tauri/tauri.conf.json` вЂ” СѓСЃРёР»РёС‚СЊ РєРѕРЅС„РёРі (asset protocol, capabilities).
8. `src/types/models.ts` вЂ” TS-РјРѕРґРµР»Рё (РїР°СЂРёС‚РµС‚ СЃ Rust).
9. `src/services/tauri.ts` вЂ” С‚РёРїРёР·РёСЂРѕРІР°РЅРЅС‹Рµ РѕР±С‘СЂС‚РєРё РЅР°Рґ `invoke`.
10. `src/services/audio.ts` вЂ” РіРµРЅРµСЂР°С†РёСЏ asset URL, `useAudio` С…СѓРє (play/pause/seek).
11. `src/state/playerStore.ts` вЂ” Zustand-СЃС‚РѕСЂ: С‚РµРєСѓС‰РёР№ С‚СЂРµРє, РїРѕР·РёС†РёСЏ, РѕС‡РµСЂРµРґСЊ, liked set.
12. `src/hooks/usePlayer.ts` вЂ” РёРЅС‚РµРіСЂР°С†РёСЏ `<audio>` + РјРµРґРёР°-СЃРµСЃСЃРёСЏ + РѕС‡РµСЂРµРґСЊ.
13. `src/hooks/useMediaSession.ts` вЂ” metadata Рё РґРµР№СЃС‚РІРёСЏ СЃРёСЃС‚РµРјРЅС‹С… РєРЅРѕРїРѕРє.
14. `src/hooks/useLibrary.ts` вЂ” Р·Р°РіСЂСѓР·РєР° С‚СЂРµРєРѕРІ, РїР»РµР№Р»РёСЃС‚РѕРІ, РёР·Р±СЂР°РЅРЅРѕРіРѕ.
15. `src/components/Sidebar.tsx`, `TrackList.tsx`, `PlayerBar.tsx`, `NowPlaying.tsx`.
16. `src/components/MobileHeader.tsx` вЂ” mobile-РєРЅРѕРїРєРё 1/2/3, РїР°РЅРµР»СЊ С‚СЂРµРєР°.
17. `src/App.tsx` вЂ” СЃР±РѕСЂРєР° РјР°РєРµС‚Р° РїРѕ breakpoint (`md:` РІ Tailwind).
18. `src/index.css` вЂ” РїР°Р»РёС‚СЂР° Spotify (С„РѕРЅ `#121212`, РєР°СЂС‚. `#181818`, Р°РєС†РµРЅС‚ `#1DB954`, С‚РµРєСЃС‚ `#FFFFFF`/`#B3B3B3`).
19. `index.html` вЂ” title В«SonoraВ», meta viewport РґР»СЏ РјРѕР±РёР»СЊРЅС‹С….
20. РџСЂРѕРІРµСЂРєР°: `npm run build`, `cargo check`, `tauri android init` (Android), СЂСѓС‡РЅРѕР№ РїСЂРѕРіРѕРЅ РЅР° РџРљ/Android.

---

## 8. Android-Р·Р°РјРµС‚РєРё

- `npm run tauri android init` вЂ” РіРµРЅРµСЂРёСЂСѓРµС‚ `android/`.
- `src-tauri/capabilities/default.json` вЂ” РґРѕР±Р°РІРёС‚СЊ `core:default`, `dialog:default`, `fs:default`, `asset:default`.
- `protocol-asset` РґРѕР»Р¶РµРЅ Р±С‹С‚СЊ РІРєР»СЋС‡С‘РЅ РІ `tauri.conf.json в†’ app.security.assetProtocol`.
- РџСЂРѕРІРµСЂРёС‚СЊ СЃР±РѕСЂРєСѓ: `npm run tauri android build`.

---

*Р”РѕРєСѓРјРµРЅС‚ СЏРІР»СЏРµС‚СЃСЏ Р¶РёРІС‹Рј вЂ” РѕР±РЅРѕРІР»СЏР№С‚Рµ РїСЂРё РёР·РјРµРЅРµРЅРёРё Р°СЂС…РёС‚РµРєС‚СѓСЂС‹.*
