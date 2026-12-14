use std::collections::HashMap;

use laravel::db::Json;
use laravel::model::create;
use serde_json::{Value, json};

use crate::actions::event::current_phase;
use crate::models::{Category, Person, PublishedResults, Vote};
use crate::support::phase::Phase;
use crate::support::tally::{Standing, tally, winners};

/// Counts the final votes of every shortlisted category and stores them for the reveal.
pub async fn publish() -> laravel::Result<Value> {
    let people = Person::all().await?;
    let standings: HashMap<u64, Standing> = people
        .iter()
        .map(|person| (person.id, Standing { merged_into: person.merged_into, status: person.status }))
        .collect();
    let by_id: HashMap<u64, &Person> = people.iter().map(|person| (person.id, person)).collect();

    let categories = Category::query()
        .filter(Category::archived.eq(false))
        .order_by(Category::position.asc())
        .order_by(Category::id.asc())
        .get()
        .await?;

    let mut mentioned = serde_json::Map::new();
    let mut results = Vec::new();

    for category in categories.iter().filter(|category| !category.shortlist.is_empty()) {
        let picks: Vec<u64> = Vote::query()
            .filter(Vote::category_id.eq(category.id))
            .get()
            .await?
            .into_iter()
            .map(|vote| vote.person_id)
            .filter(|id| category.shortlist.contains(id))
            .collect();

        let counted = tally(&picks, &standings);

        let counts: HashMap<u64, u32> = category
            .shortlist
            .iter()
            .map(|id| (*id, counted.counts.get(id).copied().unwrap_or(0)))
            .collect();

        for id in category.shortlist.iter() {
            if let Some(person) = by_id.get(id) {
                mentioned.insert(id.to_string(), person.entry());
            }
        }

        results.push(json!({
            "catId": category.id.to_string(),
            "title": category.title,
            "winnerIds": winners(&counts).iter().map(u64::to_string).collect::<Vec<_>>(),
            "counts": counts.iter().map(|(id, count)| (id.to_string(), *count)).collect::<HashMap<_, _>>(),
            "total": counted.total,
        }));
    }

    let payload = json!({ "categories": results, "people": mentioned });

    PublishedResults::query().delete().await?;
    create!(PublishedResults { payload: Json(payload.clone()) }).await?;

    Ok(payload)
}

pub async fn published() -> laravel::Result<Option<PublishedResults>> {
    PublishedResults::query().order_by(PublishedResults::id.desc()).first().await
}

pub async fn unpublish() -> laravel::Result<()> {
    PublishedResults::query().delete().await?;

    Ok(())
}

/// What everybody may read: the published results, but only once the reveal time has passed.
pub async fn results_if_revealed() -> laravel::Result<Option<Value>> {
    if current_phase().await? != Some(Phase::Reveal) {
        return Ok(None);
    }

    Ok(published().await?.map(|results| results.payload.0))
}
