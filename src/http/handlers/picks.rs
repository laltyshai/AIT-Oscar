use std::collections::HashMap;

use laravel::prelude::*;
use serde_json::{Value, json};

use crate::actions;
use crate::models::{Person, PersonStatus};
use crate::support::phase::Phase;

/// This browser's own picks, by category, for round 1 (`nominations`) or round 2 (`votes`).
/// For round 1 it also describes the names the voter wrote in themselves, which the public list lacks yet.
pub async fn show(Params(round): Params<String>, session: Session) -> laravel::Result<Json<Value>> {
    let voter = actions::voter_id(&session);
    let round = if round == "votes" { Phase::Vote } else { Phase::Nominate };
    let picks = actions::my_picks(&voter, round).await?;

    let own = Person::query()
        .filter(Person::id.is_in(picks.values().copied().collect::<Vec<u64>>()) & Person::created_by.eq(voter.as_str()))
        .get()
        .await?;

    let own: HashMap<String, Value> = own
        .iter()
        .map(|person| {
            let mut entry = person.entry();
            entry["status"] = json!(person.status);

            (person.id.to_string(), entry)
        })
        .collect();

    let hidden: Vec<String> = Person::query()
        .filter(Person::id.is_in(picks.values().copied().collect::<Vec<u64>>()) & Person::status.eq(PersonStatus::Hidden))
        .pluck(Person::id)
        .await?
        .iter()
        .map(u64::to_string)
        .collect();

    Ok(Json(json!({
        "picks": picks.iter().map(|(category, person)| (category.to_string(), person.to_string())).collect::<HashMap<_, _>>(),
        "own": own,
        "hidden": hidden,
    })))
}
