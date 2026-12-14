use std::collections::HashMap;

use laravel::db;
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{NomineeType, Person, PersonStatus};
use crate::support::names;
use crate::support::tally::Standing;

pub async fn set_status(ids: Vec<u64>, status: PersonStatus) -> laravel::Result<()> {
    update!(Person::query().filter(Person::id.is_in(ids)) { status }).await?;

    Ok(())
}

pub async fn edit_person(
    mut person: Person,
    first_name: &str,
    last_name: &str,
    year: Option<i32>,
) -> laravel::Result<Person> {
    let first_name = names::tidy(first_name);
    let last_name = names::tidy(last_name);

    if first_name.is_empty() {
        return Err(laravel::abort_with(422, "A first name is required."));
    }

    let year = if person.role == NomineeType::Teacher { None } else { year };
    let key = names::person_key(&first_name, &last_name, year);

    update!(person { first_name, last_name, year, key }).await?;

    Ok(person)
}

/// Merges duplicates into one surviving person; their votes follow in every tally.
pub async fn merge_people(source_ids: Vec<u64>, target_id: u64) -> laravel::Result<()> {
    let target = Person::find(target_id).await?.or_abort(404)?;
    let sources: Vec<u64> = source_ids.into_iter().filter(|id| *id != target.id).collect();

    if sources.is_empty() {
        return Err(laravel::abort_with(422, "Choose at least one other entry to merge."));
    }

    let standings: HashMap<u64, Standing> = Person::all()
        .await?
        .iter()
        .map(|person| (person.id, Standing { merged_into: person.merged_into, status: person.status }))
        .collect();

    if sources.iter().any(|source| leads_to(target.id, *source, &standings)) {
        return Err(laravel::abort_with(422, "That merge would make two entries point at each other."));
    }

    db::transaction(async |_tx| {
        update!(Person::query().filter(Person::id.is_in(sources.clone())) {
            merged_into: target.id,
            status: PersonStatus::Approved,
        })
        .await?;

        update!(Person::query().filter(Person::id.eq(target.id)) {
            status: PersonStatus::Approved,
            merged_into: None::<u64>,
        })
        .await?;

        Ok(())
    })
    .await
}

fn leads_to(from: u64, wanted: u64, standings: &HashMap<u64, Standing>) -> bool {
    let mut seen = vec![from];
    let mut current = from;

    while let Some(next) = standings.get(&current).and_then(|standing| standing.merged_into) {
        if next == wanted {
            return true;
        }

        if seen.contains(&next) {
            return false;
        }

        seen.push(next);
        current = next;
    }

    false
}

pub async fn unmerge_person(mut person: Person) -> laravel::Result<Person> {
    update!(person { merged_into: None::<u64>, status: PersonStatus::Pending }).await?;

    Ok(person)
}
