use laravel::prelude::*;
use serde_json::{Value, json};

use crate::actions;
use crate::http::resources;
use crate::models::{Person, PersonStatus};

#[laravel::input]
#[validate(authenticated)]
pub struct ChangeStatus {
    #[validate(required)]
    pub ids: Vec<String>,
    pub status: PersonStatus,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct EditPerson {
    #[validate(required, max_length(80))]
    pub first_name: String,
    #[validate(max_length(80))]
    pub last_name: Option<String>,
    pub year: Option<i32>,
}

pub async fn index() -> laravel::Result<Json<Value>> {
    let people = Person::query().order_by(Person::id.asc()).get().await?;

    Ok(Json(json!({ "people": people.iter().map(resources::person).collect::<Vec<_>>() })))
}

pub async fn update(person: Person, Valid(input): Valid<EditPerson>) -> laravel::Result<Json<Value>> {
    let person = actions::edit_person(person, &input.first_name, &input.last_name.unwrap_or_default(), input.year).await?;

    Ok(Json(json!({ "person": resources::person(&person) })))
}

pub async fn status(Valid(input): Valid<ChangeStatus>) -> laravel::Result<Json<Value>> {
    let ids = input.ids.iter().map(|id| id.parse::<u64>().map_err(|_| laravel::abort(422))).collect::<Result<Vec<_>, _>>()?;

    actions::set_status(ids, input.status).await?;

    Ok(Json(json!({ "ok": true })))
}
