use laravel::prelude::*;
use serde_json::{Value, json};

use crate::actions;
use crate::models::Category;
use crate::support::phase::Phase;

#[laravel::input]
#[validate(anyone)]
#[serde(rename_all = "camelCase")]
pub struct SaveVote {
    pub person_id: String,
}

pub async fn update(category: Category, session: Session, Valid(input): Valid<SaveVote>) -> laravel::Result<Json<Value>> {
    let person_id = input.person_id.parse().map_err(|_| laravel::abort(422))?;

    actions::save_vote(&actions::voter_id(&session), &category, person_id).await?;

    Ok(Json(json!({ "ok": true })))
}

pub async fn destroy(category: Category, session: Session) -> laravel::Result<Json<Value>> {
    actions::clear_pick(&actions::voter_id(&session), category.id, Phase::Vote).await?;

    Ok(Json(json!({ "ok": true })))
}
