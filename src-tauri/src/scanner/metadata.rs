use std::path::{Path, PathBuf};

use lofty::file::{AudioFile, FileType, TaggedFile, TaggedFileExt};
use lofty::picture::PictureType;
use lofty::probe::Probe;
use lofty::tag::Accessor;

use crate::error::{AppError, AppResult};
use crate::models::TrackMetadata;


/// FNV-1a 64-bit hash — deterministic, no external dependency.
fn fnv1a_64(data: &[u8]) -> u64 {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for &byte in data {
        hash ^= byte as u64;
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    hash
}

fn file_format(file_type: FileType) -> Option<&'static str> {
    match file_type {
        FileType::Mpeg => Some("mp3"),
        FileType::Flac => Some("flac"),
        FileType::Vorbis | FileType::Opus => Some("ogg"),
        FileType::Wav => Some("wav"),
        FileType::Mp4 => Some("m4a"),
        _ => None,
    }
}

/// Saves an embedded cover image to `covers_dir/<hash>.<ext>` and returns the path.
fn save_cover(
    covers_dir: &Path,
    pictures: &[lofty::picture::Picture],
    fallback_key: &str,
) -> AppResult<Option<String>> {
    // Prefer a cover-front / cover picture; otherwise fall back to the first picture.
    let picture = pictures
        .iter()
        .find(|p| matches!(p.pic_type(), PictureType::CoverFront | PictureType::CoverBack))
        .or_else(|| pictures.first());

    let Some(picture) = picture else {
        return Ok(None);
    };

    let data = picture.data();
    if data.is_empty() {
        return Ok(None);
    }

    let ext = picture
        .mime_type()
        .and_then(|m| m.ext())
        .unwrap_or("jpg");

    let key = fallback_key.to_string();
    let hash = fnv1a_64(key.as_bytes());
    let dest: PathBuf = covers_dir.join(format!("{:016x}.{}", hash, ext));

    if !dest.exists() {
        std::fs::create_dir_all(covers_dir)?;
        std::fs::write(&dest, data)?;
    }

    Ok(Some(dest.to_string_lossy().to_string()))
}

/// Parses a single audio file and extracts its metadata (title/artist/album/duration/format).
/// Embedded artwork, if present, is saved into `covers_dir` and its path is returned as `cover_path`.
pub fn parse_file(path: &Path, covers_dir: &Path) -> AppResult<TrackMetadata> {
    let tagged_file = Probe::open(path)
        .map_err(|e| AppError::Other(format!("failed to open `{}`: {e}", path.display())))?
        .read()
        .map_err(|e| AppError::Other(format!("failed to read `{}`: {e}", path.display())))?;

    let title = title_from(&tagged_file)
        .or_else(|| {
            path.file_stem()
                .and_then(|s| s.to_str())
                .map(|s| s.to_string())
        });

    let (artist, album, picture_list) = {
        if let Some(tag) = tagged_file
            .primary_tag()
            .or_else(|| tagged_file.first_tag())
        {
            (
                tag.artist().map(|s| s.into_owned()),
                tag.album().map(|s| s.into_owned()),
                tag.pictures().to_vec(),
            )
        } else {
            (None, None, Vec::new())
        }
    };

    // Key for the cover cache: artist+album so identical album covers are shared.
    let cover_key = format!(
        "{}|{}",
        artist.clone().unwrap_or_default(),
        album.clone().unwrap_or_else(|| path.to_string_lossy().to_string()),
    );

    let cover_path = save_cover(covers_dir, &picture_list, &cover_key)?;
    let gain = 1.0;

    Ok(TrackMetadata {
        title,
        artist,
        album,
        duration_ms: Some(tagged_file.properties().duration().as_millis() as i64),
        cover_path,
        format: file_format(tagged_file.file_type()).map(|s| s.to_string()),
        gain,
        track_number: tagged_file.primary_tag().and_then(|t| t.track()).or_else(|| tagged_file.first_tag().and_then(|t| t.track())),
    })
}

fn title_from(tagged_file: &TaggedFile) -> Option<String> {
    tagged_file
        .primary_tag()
        .or_else(|| tagged_file.first_tag())
        .and_then(|tag| tag.title().map(|s| s.into_owned()))
        .filter(|t| !t.trim().is_empty())
}
