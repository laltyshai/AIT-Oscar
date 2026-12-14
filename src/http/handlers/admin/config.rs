use laravel::prelude::*;
use laravel::time::Timestamp;
use serde_json::{Value, json};

use crate::actions::{self, Schedule};
use crate::http::resources;

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct SaveSchedule {
    pub nominate_opens_at: Timestamp,
    pub nominate_closes_at: Timestamp,
    pub vote_opens_at: Timestamp,
    pub vote_closes_at: Timestamp,
    pub reveal_at: Timestamp,
}

pub async fn show() -> laravel::Result<Json<Value>> {
    let config = actions::config().await?;

    Ok(Json(json!({ "config": config.as_ref().map(resources::config) })))
}

pub async fn update(Valid(input): Valid<SaveSchedule>) -> laravel::Result<Json<Value>> {
    let config = actions::save_config(Schedule {
        nominate_opens_at: input.nominate_opens_at,
        nominate_closes_at: input.nominate_closes_at,
        vote_opens_at: input.vote_opens_at,
        vote_closes_at: input.vote_closes_at,
        reveal_at: input.reveal_at,
    })
    .await?;

    Ok(Json(json!({ "config": resources::config(&config) })))
}
