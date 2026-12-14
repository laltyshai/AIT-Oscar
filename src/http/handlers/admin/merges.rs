use laravel::prelude::*;
use serde_json::{Value, json};

use crate::actions;
use crate::http::resources;
use crate::models::Person;

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct Merge {
    #[validate(required)]
    pub source_ids: Vec<String>,
    pub target_id: String,
}

pub async fn store(Valid(input): Valid<Merge>) -> laravel::Result<Json<Value>> {
    let sources = input.source_ids.iter().map(|id| id.parse::<u64>().map_err(|_| laravel::abort(422))).collect::<Result<Vec<_>, _>>()?;
    let target = input.target_id.parse::<u64>().map_err(|_| laravel::abort(422))?;

    actions::merge_people(sources, target).await?;

    Ok(Json(json!({ "ok": true })))
}

pub async fn destroy(person: Person) -> laravel::Result<Json<Value>> {
    let person = actions::unmerge_person(person).await?;

    Ok(Json(json!({ "person": resources::person(&person) })))
}
