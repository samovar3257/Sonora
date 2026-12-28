export type Language = "ru" | "en";

export const LANGUAGE_STORAGE_KEY = "sonora_language";

export const ru = {
  // Navigation / library
  allTracks: "Все треки",
  likedSongs: "Понравившиеся",
  playlists: "Плейлисты",
  playlist: "Плейлист",
  album: "Альбом",
  library: "Медиатека",
  collection: "Коллекция",
  settings: "Настройки",
  close: "Закрыть",
  menu: "Меню",
  closeSettings: "Закрыть настройки",
  reset: "Сбросить",
  cancel: "Отмена",
  save: "Сохранить",
  done: "Готово",
  play: "Слушать",
  pause: "Пауза",
  searchPlaceholder: "Поиск треков или исполнителей…",
  clearSearch: "Сбросить",
  tracks: "Треки",
  tracksNotFound: "Треки не найдены",
  unknownArtist: "Неизвестный исполнитель",
  trackNotSelected: "Трек не выбран",
  blacklisted: "В чёрном списке",
  playlistBlacklisted: "Плейлист в чёрном списке",
  removeFromBlacklist: "Убрать из чёрного списка",
  addToBlacklist: "Добавить в чёрный список",
  addToPlaylist: "Добавить в плейлист",
  noPlaylists: "Нет плейлистов",
  trackActions: "Действия с треком",
  more: "Ещё",
  moveUpAria: "Переместить выше",
  moveDownAria: "Переместить ниже",
  editTags: "Редактировать теги",
  likeAria: "Нравится",
  prevTrack: "Назад",
  nextTrack: "Вперёд",
  shuffle: "Перемешать",
  repeatOff: "Зацикливание выключено",
  repeatOne: "Повтор текущего трека",
  repeatAll: "Повтор списка",
  mute: "Выключить звук",
  unmute: "Включить звук",
  volume: "Громкость",
  playPauseAria: "Играть/Пауза",
  trackFallback: "Трек #{id}",
  playlistFallback: "Плейлист #{id}",
  backHomeAria: "Sonora — на главную",

  // Playlist header
  customizePlaylist: "Настроить плейлист",
  playlistActions: "Действия с плейлистом",
  changeAppearance: "Изменить оформление",
  rename: "Переименовать",
  changeCover: "Изменить обложку",
  coverOf: "Обложка {name}",
  onAir: "В эфире",

  // Track / playlist editors
  errImageOpen: "Не удалось открыть изображение. Попробуйте другой файл.",
  errEmptyName: "Название не может быть пустым.",
  errSaveChanges: "Не удалось сохранить изменения.",
  albumSettings: "Настройка альбома",
  playlistSettings: "Настройка плейлиста",
  playlistSettingsSubtitle: "Название, описание и квадратная обложка",
  coverPreview: "Предпросмотр обложки",
  cover: "Обложка",
  replaceCover: "Заменить обложку",
  choose: "Выбрать",
  removeOwnCover: "Убрать свою обложку",
  fallbackCoverHint:
    "Показана обложка первого трека. Выберите свою, чтобы заменить её.",
  squareImageHint: "Квадратное изображение выглядит лучше всего.",
  nameLabel: "Название",
  namePlaceholder: "Например, Ночная поездка",
  descriptionLabel: "Описание",
  descriptionPlaceholder: "Добавьте пару слов о настроении плейлиста…",
  playlistBlacklistHint: "Плейлист помечается скрытым на этом устройстве",
  playlistCoverStorageHint:
    "Обложка хранится как путь к локальному файлу и не копируется в базу — оригинал остаётся на диске.",
  trackTags: "Теги трека",
  trackTagsSubtitle: "Название, исполнитель, альбом и номер",
  errTrackTitleEmpty: "Название трека не может быть пустым.",
  errTrackNumberPositive: "Номер трека должен быть положительным числом.",
  errSaveTrackTags: "Не удалось сохранить теги трека.",
  titleLabel: "Название",
  titlePlaceholder: "Название трека",
  artistLabel: "Исполнитель",
  artistPlaceholder: "Неизвестный исполнитель",
  albumLabel: "Альбом",
  albumPlaceholder: "Название альбома",
  trackNumberLabel: "Номер трека",
  trackNumberPlaceholder: "Например, 1",
  trackTagsHint:
    "Изменения сохраняются в базе и записываются в теги аудиофайла. Если файл занят плеером, теги обновятся в базе и списке, а запись в файл можно повторить позже.",

  // Settings
  settingsSubtitle: "Медиатека, оформление и система",
  settingsSections: "Разделы настроек",
  tabLibrary: "Медиатека",
  tabAppearance: "Оформление и фон",
  tabSystem: "Система",
  statTracks: "треков в медиатеке",
  statAdded: "добавлено за раз",
  statErrors: "ошибок",
  musicFolderTitle: "Папка с музыкой",
  musicFolderDesc:
    "Sonora рекурсивно просканирует папку, прочитает теги и добавит новые треки в медиатеку.",
  scanningEllipsis: "Сканирование…",
  chooseMusicFolder: "Выбрать папку с музыкой",
  scanAndroidMusic: "Сканировать Music",
  androidMusicQuickHint: "Быстрый доступ: /storage/emulated/0/Music",
  androidPathLabel: "Путь к папке с музыкой",
  scanThisFolder: "Сканировать",
  androidPresetMusic: "Папка Music",
  androidPresetDownload: "Папка Download",
  androidPresetStorage: "Вся память",
  bottomNavLabel: "Навигация",
  foundTracks: "Найдено треков: {n}",
  androidEmptyPath: "Укажите путь к папке.",
  androidPermissionHint:
    "Если файлы не найдены, разрешите Sonora доступ к памяти в настройках Android.",
  minDurationLabel: "Не добавлять треки короче",
  minDurationHint:
    "0 — без ограничения. Короткие звуки и уведомления пропускаются.",
  secondsUnit: "сек",
  ignoredFoldersHint:
    "На Android также пропускаются папки Notifications, Ringtones, Alarms, WhatsApp Audio и Telegram Audio.",
  autoScanHint:
    "Библиотека автоматически обновляется при возвращении в приложение.",
  lastFolder: "Последняя папка:",
  scanningLibrary: "Сканируем медиатеку…",
  secondsShort: "{n} с",
  scanMayTake:
    "Это может занять несколько секунд — всё зависит от размера папки.",
  scannedLabel: "Проверено:",
  addedLabel: "Добавлено:",
  updatedLabel: "Обновлено:",
  moreErrors: "и ещё {n}…",
  scanErrDialog: "Не удалось открыть диалог выбора папки.",
  scanErrScan: "Не удалось просканировать папку.",
  formatsHint:
    "Поддерживаются MP3, FLAC, WAV, OGG, M4A и AAC. Повторное сканирование обновляет существующие треки и не создаёт дубликаты.",
  modeDynamicTitle: "От обложки",
  modeDynamicHint: "Динамический Spotify",
  modeGradientTitle: "Градиент",
  modeGradientHint: "Цветной фон",
  modeImageTitle: "Своя картинка",
  modeImageHint: "Фото или GIF",
  backgroundModeTitle: "Режим фона",
  backgroundModeHint: "Как Sonora рисует атмосферу за списком треков",
  accentColorTitle: "Акцентный цвет",
  accentColorHint: "Кнопки, активные элементы и подсветка",
  accentColorAria: "Акцентный цвет {color}",
  customColor: "Свой цвет",
  customAccentAria: "Выбрать свой акцентный цвет",
  bgImageTitle: "Фоновое изображение",
  bgImageFormats: "PNG, JPG, WEBP или GIF",
  chooseEllipsis: "Выбрать…",
  bgPreviewAlt: "Предпросмотр фона",
  bgPreviewHint:
    "Предпросмотр учитывает затемнение и размытие. Фон применяется сразу после выбора изображения.",
  dimming: "Затемнение",
  blur: "Размытие",
  trayTitle: "Системный трей",
  trayHint: "Поведение Sonora при закрытии окна",
  trayCloseLabel: "Сворачивать в трей при закрытии",
  trayCloseHint: "При закрытии приложение сворачивается в системный трей",
  languageTitle: "Язык / Language",
  languageHint: "Язык интерфейса и меню системного трея",
  languageRu: "Русский",
  languageEn: "English",
  discordTitle: "Discord Rich Presence",
  discordHint: "Статус «Сейчас играет» в профиле Discord",
  discordToggleLabel: "Показывать текущий трек в статусе Discord",
  discordToggleHint: "Название трека и исполнитель в карточке активности",
  blacklistTitle: "Чёрный список для Discord (скрывать в статусе)",
  blacklistHint:
    "Треки и плейлисты, которые не показываются в статусе Discord; на плеер не влияют",
  noHiddenTracks: "Нет скрытых треков",
  noHiddenPlaylists: "Нет скрытых плейлистов",
  removeFromBlacklistAria: "Убрать «{label}» из чёрного списка",
  settingsAutosave: "Настройки сохраняются автоматически",

  // Theme modal
  appearanceTitle: "Оформление",
  themeModeDynamic: "Как в Spotify (от обложки)",
  themeModeGradient: "Цветной градиент",
  themeModeImage: "Своя картинка",
  chooseImageEllipsis: "Выбрать изображение...",

  // Player errors
  errMissingPath: "Не удалось воспроизвести файл: путь отсутствует или некорректен.",
  errPlaybackFailed: "Ошибка воспроизведения: не удалось воспроизвести этот файл.",
  errDecodeFailed: "Ошибка воспроизведения: файл повреждён или отсутствует.",
} as const;

export type TranslationKey = keyof typeof ru;

export const en: Record<TranslationKey, string> = {
  // Navigation / library
  allTracks: "All Tracks",
  likedSongs: "Liked Songs",
  playlists: "Playlists",
  playlist: "Playlist",
  album: "Album",
  library: "Library",
  collection: "Collection",
  settings: "Settings",
  close: "Close",
  menu: "Menu",
  closeSettings: "Close settings",
  reset: "Reset",
  cancel: "Cancel",
  save: "Save",
  done: "Done",
  play: "Play",
  pause: "Pause",
  searchPlaceholder: "Search tracks or artists...",
  clearSearch: "Clear",
  tracks: "Tracks",
  tracksNotFound: "No tracks found",
  unknownArtist: "Unknown artist",
  trackNotSelected: "No track selected",
  blacklisted: "Blacklisted",
  playlistBlacklisted: "Playlist is blacklisted",
  removeFromBlacklist: "Remove from blacklist",
  addToBlacklist: "Add to blacklist",
  addToPlaylist: "Add to playlist",
  noPlaylists: "No playlists",
  trackActions: "Track actions",
  more: "More",
  moveUpAria: "Move up",
  moveDownAria: "Move down",
  editTags: "Edit tags",
  likeAria: "Like",
  prevTrack: "Previous",
  nextTrack: "Next",
  shuffle: "Shuffle",
  repeatOff: "Repeat off",
  repeatOne: "Repeat current track",
  repeatAll: "Repeat queue",
  mute: "Mute",
  unmute: "Unmute",
  volume: "Volume",
  playPauseAria: "Play/Pause",
  trackFallback: "Track #{id}",
  playlistFallback: "Playlist #{id}",
  backHomeAria: "Sonora — back to home",

  // Playlist header
  customizePlaylist: "Customize playlist",
  playlistActions: "Playlist actions",
  changeAppearance: "Change appearance",
  rename: "Rename",
  changeCover: "Change cover",
  coverOf: "Cover of {name}",
  onAir: "Now playing",

  // Track / playlist editors
  errImageOpen: "Failed to open image. Try another file.",
  errEmptyName: "Name cannot be empty.",
  errSaveChanges: "Failed to save changes.",
  albumSettings: "Album settings",
  playlistSettings: "Playlist settings",
  playlistSettingsSubtitle: "Name, description, and square cover",
  coverPreview: "Cover preview",
  cover: "Cover",
  replaceCover: "Replace cover",
  choose: "Choose",
  removeOwnCover: "Remove custom cover",
  fallbackCoverHint:
    "Showing the first track's cover. Choose your own to replace it.",
  squareImageHint: "A square image looks best.",
  nameLabel: "Name",
  namePlaceholder: "e.g. Night Drive",
  descriptionLabel: "Description",
  descriptionPlaceholder: "Add a few words about the playlist's mood...",
  playlistBlacklistHint: "Marks the playlist as hidden on this device",
  playlistCoverStorageHint:
    "The cover is stored as a local file path and is not copied into the database — the original stays on disk.",
  trackTags: "Track tags",
  trackTagsSubtitle: "Title, artist, album, and number",
  errTrackTitleEmpty: "Track title cannot be empty.",
  errTrackNumberPositive: "Track number must be a positive number.",
  errSaveTrackTags: "Failed to save track tags.",
  titleLabel: "Title",
  titlePlaceholder: "Track title",
  artistLabel: "Artist",
  artistPlaceholder: "Unknown artist",
  albumLabel: "Album",
  albumPlaceholder: "Album title",
  trackNumberLabel: "Track number",
  trackNumberPlaceholder: "e.g. 1",
  trackTagsHint:
    "Changes are saved to the database and written to the audio file tags. If the file is busy in the player, tags update in the database and list, and writing to the file can be retried later.",

  // Settings
  settingsSubtitle: "Library, appearance, and system",
  settingsSections: "Settings sections",
  tabLibrary: "Library",
  tabAppearance: "Appearance & Background",
  tabSystem: "System",
  statTracks: "tracks in library",
  statAdded: "added last scan",
  statErrors: "errors",
  musicFolderTitle: "Music folder",
  musicFolderDesc:
    "Sonora will recursively scan the folder, read tags, and add new tracks to your library.",
  scanningEllipsis: "Scanning...",
  chooseMusicFolder: "Choose music folder",
  scanAndroidMusic: "Scan Music folder",
  androidMusicQuickHint: "Quick access: /storage/emulated/0/Music",
  androidPathLabel: "Music folder path",
  scanThisFolder: "Scan",
  androidPresetMusic: "Music folder",
  androidPresetDownload: "Download folder",
  androidPresetStorage: "All storage",
  bottomNavLabel: "Navigation",
  foundTracks: "Tracks found: {n}",
  androidEmptyPath: "Enter a folder path.",
  androidPermissionHint:
    "If no files are found, allow Sonora storage access in Android settings.",
  minDurationLabel: "Skip tracks shorter than",
  minDurationHint:
    "0 — no limit. Short sounds and notifications are skipped.",
  secondsUnit: "sec",
  ignoredFoldersHint:
    "On Android, folders Notifications, Ringtones, Alarms, WhatsApp Audio, and Telegram Audio are also skipped.",
  autoScanHint:
    "The library refreshes automatically when you return to the app.",
  lastFolder: "Last folder:",
  scanningLibrary: "Scanning library...",
  secondsShort: "{n} s",
  scanMayTake:
    "This may take a few seconds depending on the folder size.",
  scannedLabel: "Scanned:",
  addedLabel: "Added:",
  updatedLabel: "Updated:",
  moreErrors: "and {n} more...",
  scanErrDialog: "Failed to open folder picker.",
  scanErrScan: "Failed to scan the folder.",
  formatsHint:
    "MP3, FLAC, WAV, OGG, M4A, and AAC are supported. Rescanning updates existing tracks without creating duplicates.",
  modeDynamicTitle: "From cover",
  modeDynamicHint: "Dynamic Spotify",
  modeGradientTitle: "Gradient",
  modeGradientHint: "Color background",
  modeImageTitle: "Custom image",
  modeImageHint: "Photo or GIF",
  backgroundModeTitle: "Background mode",
  backgroundModeHint: "How Sonora paints the atmosphere behind the track list",
  accentColorTitle: "Accent color",
  accentColorHint: "Buttons, active elements, and highlights",
  accentColorAria: "Accent color {color}",
  customColor: "Custom color",
  customAccentAria: "Choose custom accent color",
  bgImageTitle: "Background image",
  bgImageFormats: "PNG, JPG, WEBP, or GIF",
  chooseEllipsis: "Choose...",
  bgPreviewAlt: "Background preview",
  bgPreviewHint:
    "The preview reflects dimming and blur. The background applies immediately after choosing an image.",
  dimming: "Dimming",
  blur: "Blur",
  trayTitle: "System tray",
  trayHint: "Sonora behavior when closing the window",
  trayCloseLabel: "Minimize to tray on close",
  trayCloseHint: "Closing the window hides the app to the system tray",
  languageTitle: "Language / Язык",
  languageHint: "Interface and system tray menu language",
  languageRu: "Русский",
  languageEn: "English",
  discordTitle: "Discord Rich Presence",
  discordHint: "\"Now Playing\" status in your Discord profile",
  discordToggleLabel: "Show the current track in Discord status",
  discordToggleHint: "Track title and artist in the activity card",
  blacklistTitle: "Discord blacklist (hide from status)",
  blacklistHint:
    "Tracks and playlists hidden from Discord status; they still play normally",
  noHiddenTracks: "No hidden tracks",
  noHiddenPlaylists: "No hidden playlists",
  removeFromBlacklistAria: "Remove \"{label}\" from blacklist",
  settingsAutosave: "Settings are saved automatically",

  // Theme modal
  appearanceTitle: "Appearance",
  themeModeDynamic: "Spotify-style (from cover)",
  themeModeGradient: "Color gradient",
  themeModeImage: "Custom image",
  chooseImageEllipsis: "Choose image...",

  // Player errors
  errMissingPath: "Cannot play this file (missing or invalid path).",
  errPlaybackFailed: "Playback failed: could not play this file.",
  errDecodeFailed: "Playback failed: the file could not be decoded or is missing.",
};

export const translations: Record<Language, Record<TranslationKey, string>> = {
  ru,
  en,
};

export function isLanguage(value: string | null | undefined): value is Language {
  return value === "ru" || value === "en";
}

export function translate(
  language: Language,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const template = translations[language][key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

export function trackWord(language: Language, count: number): string {
  if (language === "en") return count === 1 ? "track" : "tracks";
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "трек";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "трека";
  return "треков";
}

export function formatTrackCount(language: Language, count: number): string {
  return `${count} ${trackWord(language, count)}`;
}

export function formatTracksInList(language: Language, count: number): string {
  return language === "ru"
    ? `${formatTrackCount(language, count)} в этом списке`
    : `${formatTrackCount(language, count)} in this list`;
}

export function formatTotalDuration(language: Language, ms: number): string {
  if (ms <= 0) return language === "ru" ? "0 мин" : "0 min";
  const totalMinutes = Math.round(ms / 60_000);
  if (totalMinutes < 60) {
    return language === "ru" ? `${totalMinutes} мин` : `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (language === "ru") {
    return minutes > 0 ? `${hours} ч ${minutes} мин` : `${hours} ч`;
  }
  return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
}
