use laravel::prelude::*;
use serde_json::{Value, json};

use crate::actions;

pub async fn show() -> laravel::Result<Json<Value>> {
    let published = actions::published().await?;

    Ok(Json(json!({
        "results": published.as_ref().map(|published| &published.payload.0),
        "publishedAt": published.as_ref().map(|published| published.updated_at),
    })))
}

pub async fn store() -> laravel::Result<Json<Value>> {
    Ok(Json(json!({ "results": actions::publish().await? })))
}

pub async fn destroy() -> laravel::Result<Json<Value>> {
    actions::unpublish().await?;

    Ok(Json(json!({ "ok": true })))
}
