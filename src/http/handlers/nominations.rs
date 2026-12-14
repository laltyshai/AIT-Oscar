use laravel::prelude::*;
use serde_json::{Value, json};

use crate::actions::{self, NewPerson, Pick};
use crate::models::{Category, NomineeType};
use crate::support::phase::Phase;

#[laravel::input]
#[validate(anyone)]
#[serde(rename_all = "camelCase")]
pub struct SaveNomination {
    pub existing_id: Option<String>,
    pub new_person: Option<WrittenIn>,
}

#[laravel::input]
#[validate(anyone)]
#[serde(rename_all = "camelCase")]
pub struct WrittenIn {
    pub first_name: String,
    pub last_name: Option<String>,
    pub year: Option<i32>,
    pub role: NomineeType,
}

/// Saves the voter's write-in for a nomination: an existing name or a new one.
pub async fn update(
    category: Category,
    session: Session,
    Valid(input): Valid<SaveNomination>,
) -> laravel::Result<Json<Value>> {
    let voter = actions::voter_id(&session);

    let pick = match (input.existing_id, input.new_person) {
        (Some(id), None) => Pick::Existing(id.parse().map_err(|_| laravel::abort(422))?),
        (None, Some(person)) => Pick::New(NewPerson {
            first_name: person.first_name,
            last_name: person.last_name.unwrap_or_default(),
            year: person.year,
            role: person.role,
        }),
        _ => return Err(laravel::abort_with(422, "Send either an existing name or a new one.")),
    };

    let person_id = actions::save_nomination(&voter, &category, pick).await?;

    Ok(Json(json!({ "personId": person_id.to_string() })))
}

pub async fn destroy(category: Category, session: Session) -> laravel::Result<Json<Value>> {
    actions::clear_pick(&actions::voter_id(&session), category.id, Phase::Nominate).await?;

    Ok(Json(json!({ "ok": true })))
}
