use laravel::prelude::*;
use serde_json::{Value, json};

use crate::actions;
use crate::http::resources;
use crate::models::Category;

/// The schedule, the nominations and the public suggestions, in one read.
pub async fn show() -> laravel::Result<Json<Value>> {
    let config = actions::config().await?;
    let directory = actions::directory().await?;

    let categories = Category::query()
        .filter(Category::archived.eq(false))
        .order_by(Category::position.asc())
        .order_by(Category::id.asc())
        .get()
        .await?;

    Ok(Json(json!({
        "config": config.as_ref().map(resources::config),
        "categories": categories.iter().map(resources::category).collect::<Vec<_>>(),
        "directory": directory.people.iter().map(|person| person.entry()).collect::<Vec<_>>(),
        "aliases": directory
            .aliases
            .iter()
            .map(|(from, to)| (from.to_string(), to.to_string()))
            .collect::<std::collections::HashMap<_, _>>(),
    })))
}
