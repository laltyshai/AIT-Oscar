use laravel::prelude::*;
use serde_json::Value;

use crate::actions;

/// The published results once the reveal time has passed; `null` before.
pub async fn show() -> laravel::Result<Json<Option<Value>>> {
    Ok(Json(actions::results_if_revealed().await?))
}
