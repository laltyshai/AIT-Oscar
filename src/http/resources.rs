use serde_json::{Value, json};

use crate::models::{Category, EventConfig, Person};
use crate::support::phase::{Phase, phase_at};

pub fn config(config: &EventConfig) -> Value {
    json!({
        "nominateOpensAt": config.nominate_opens_at,
        "nominateClosesAt": config.nominate_closes_at,
        "voteOpensAt": config.vote_opens_at,
        "voteClosesAt": config.vote_closes_at,
        "revealAt": config.reveal_at,
    })
}

pub fn category(category: &Category) -> Value {
    json!({
        "id": category.id.to_string(),
        "title": category.title,
        "description": category.description,
        "order": category.position,
        "nomineeType": category.nominee_type,
        "shortlist": category.shortlist.iter().map(u64::to_string).collect::<Vec<_>>(),
        "archived": category.archived,
    })
}

/// A person with everything the organisers see.
pub fn person(person: &Person) -> Value {
    json!({
        "id": person.id.to_string(),
        "firstName": person.first_name,
        "lastName": person.last_name,
        "year": person.year,
        "role": person.role,
        "key": person.key,
        "status": person.status,
        "mergedInto": person.merged_into.map(|id| id.to_string()),
        "createdBy": person.created_by,
    })
}

pub fn phase(config: &EventConfig) -> Phase {
    phase_at(config, laravel::now().timestamp())
}
