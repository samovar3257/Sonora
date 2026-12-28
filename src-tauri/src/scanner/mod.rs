pub mod metadata;

use std::path::{Path, PathBuf};

use walkdir::WalkDir;

use crate::error::{AppError, AppResult};
use crate::models::TrackMetadata;

const SUPPORTED_EXTENSIONS: [&str; 5] = ["mp3", "flac", "ogg", "wav", "m4a"];

/// Recursively collects supported audio files under `root`.
pub fn collect_audio_files(root: &Path) -> AppResult<Vec<PathBuf>> {
    if !root.exists() {
        return Err(AppError::NotFound(format!(
            "directory not found: {}",
            root.display()
        )));
    }
    if !root.is_dir() {
        return Err(AppError::Other(format!(
            "path is not a directory: {}",
            root.display()
        )));
    }

    let mut files = Vec::new();
    for entry in WalkDir::new(root).into_iter().filter_map(|e| e.ok()) {
        if !entry.file_type().is_file() {
            continue;
        }
        let ext = entry.path().extension().and_then(|e| e.to_str());
        if let Some(ext) = ext {
            let ext = ext.to_ascii_lowercase();
            if SUPPORTED_EXTENSIONS.contains(&ext.as_str()) {
                files.push(entry.into_path());
            }
        }
    }
    files.sort();
    Ok(files)
}

/// Parses a single file; errors are converted into `Err` for per-file collection.
pub fn parse_path(path: &Path, covers_dir: &Path) -> AppResult<TrackMetadata> {
    metadata::parse_file(path, covers_dir)
}

/// Canonicalizes a path, strips the Windows `\\?\` prefix and normalizes
/// slashes to forward slashes. On Windows callers should compare paths
/// case-insensitively (e.g. via `LOWER(path)`).
pub fn normalize_path(path: &Path) -> PathBuf {
    let canonical = std::fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let mut s = canonical.to_string_lossy().to_string();
    #[cfg(windows)]
    {
        if let Some(rest) = s.strip_prefix("\\\\?\\") {
            s = rest.to_string();
        }
    }
    s = s.replace('\\', "/");
    PathBuf::from(s)
}
