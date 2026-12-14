use laravel::prelude::*;
use serde_json::{Value, json};
use std::collections::BTreeMap;

use crate::models::{Nomination, Vote};

/// Every ballot of a round, by category: `{ uid, personId, updatedAt }`.
pub async fn show(Params(round): Params<String>) -> laravel::Result<Json<Value>> {
    let mut picks: BTreeMap<String, Vec<Value>> = BTreeMap::new();

    let rows: Vec<(u64, String, u64, laravel::time::Timestamp)> = match round.as_str() {
        "nominations" => Nomination::query()
            .get()
            .await?
            .into_iter()
            .map(|pick| (pick.category_id, pick.voter_id, pick.person_id, pick.updated_at))
            .collect(),
        "votes" => Vote::query()
            .get()
            .await?
            .into_iter()
            .map(|pick| (pick.category_id, pick.voter_id, pick.person_id, pick.updated_at))
            .collect(),
        _ => return Err(laravel::abort(404)),
    };

    for (category, voter, person, updated_at) in rows {
        picks
            .entry(category.to_string())
            .or_default()
            .push(json!({ "uid": voter, "personId": person.to_string(), "updatedAt": updated_at }));
    }

    Ok(Json(json!({ "picks": picks })))
}
