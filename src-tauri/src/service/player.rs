use crate::error::AppResult;
use crate::state::AppState;

/// Registers a play of the track (increments the listen counter).
pub fn record_listen(state: &AppState, track_id: i64) -> AppResult<()> {
    crate::service::scanner::record_listen(state, track_id)
}
