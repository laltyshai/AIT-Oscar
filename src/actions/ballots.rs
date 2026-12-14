use std::collections::HashMap;

use laravel::db;
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::actions::event::require_phase;
use crate::models::{Category, Nomination, NomineeType, Person, PersonStatus, Vote};
use crate::support::names;
use crate::support::phase::Phase;

const MAX_OWN_NAMES: u64 = 9;

pub struct NewPerson {
    pub first_name: String,
    pub last_name: String,
    pub year: Option<i32>,
    pub role: NomineeType,
}

pub enum Pick {
    Existing(u64),
    New(NewPerson),
}

/// Each category's pick of this voter in round 1 (`nominations`) or round 2 (`votes`).
pub async fn my_picks(voter: &str, round: Phase) -> laravel::Result<HashMap<u64, u64>> {
    let picks = match round {
        Phase::Vote => Vote::query()
            .filter(Vote::voter_id.eq(voter))
            .get()
            .await?
            .into_iter()
            .map(|vote| (vote.category_id, vote.person_id))
            .collect(),
        _ => Nomination::query()
            .filter(Nomination::voter_id.eq(voter))
            .get()
            .await?
            .into_iter()
            .map(|nomination| (nomination.category_id, nomination.person_id))
            .collect(),
    };

    Ok(picks)
}

/// Saves a round 1 write-in and returns the id of the person it names.
pub async fn save_nomination(voter: &str, category: &Category, pick: Pick) -> laravel::Result<u64> {
    require_phase(Phase::Nominate, "Nominations are not open.").await?;
    laravel::abort_if(category.archived, 404)?;

    db::transaction(async |_tx| {
        let person_id = match pick {
            Pick::Existing(id) => existing_person(voter, category, id).await?,
            Pick::New(new) => new_person(voter, category, new).await?,
        };

        match Nomination::first_where(Nomination::category_id.eq(category.id) & Nomination::voter_id.eq(voter)).await? {
            Some(mut nomination) => update!(nomination { person_id }).await?,
            None => {
                create!(Nomination { category_id: category.id, voter_id: voter, person_id }).await?;
            }
        }

        Ok(person_id)
    })
    .await
}

async fn existing_person(voter: &str, category: &Category, id: u64) -> laravel::Result<u64> {
    let person = Person::find(id).await?.or_abort(404)?;
    let public = person.status == PersonStatus::Approved && person.merged_into.is_none();
    let own = person.created_by == voter;

    if person.role != category.nominee_type || !(public || own) {
        return Err(laravel::abort_with(422, "That name isn't available for this nomination."));
    }

    Ok(person.id)
}

/// A name the voter wrote in. Replacing a pending name of their own edits it in place
/// instead of leaving an orphan in the organisers' approval queue.
async fn new_person(voter: &str, category: &Category, new: NewPerson) -> laravel::Result<u64> {
    if new.role != category.nominee_type {
        return Err(laravel::abort_with(422, "This nomination is for a different kind of nominee."));
    }

    let first_name = names::tidy(&new.first_name);
    let last_name = names::tidy(&new.last_name);

    if first_name.is_empty() || first_name.chars().count() > 60 || last_name.chars().count() > 60 {
        return Err(laravel::abort_with(422, "Enter a first name of up to 60 letters."));
    }

    let year = match new.role {
        NomineeType::Teacher => None,
        NomineeType::Student if matches!(new.year, Some(1..=4)) => new.year,
        NomineeType::Student => return Err(laravel::abort_with(422, "Choose a year from 1 to 4.")),
    };

    let key = names::person_key(&first_name, &last_name, year);

    if let Some(mut own) = own_pending(voter, category).await? {
        update!(own { first_name, last_name, year, role: new.role, key }).await?;

        return Ok(own.id);
    }

    let used = Person::query()
        .filter(Person::created_by.eq(voter) & Person::origin_category_id.eq(category.id))
        .count()
        .await?;

    if used >= MAX_OWN_NAMES {
        return Err(laravel::abort_with(
            422,
            "You've added the maximum number of new names in this nomination. Pick one from the suggestions instead.",
        ));
    }

    let person = create!(Person {
        first_name,
        last_name,
        year,
        role: new.role,
        key,
        status: PersonStatus::Pending,
        created_by: voter,
        origin_category_id: category.id,
        merged_into: None::<u64>,
    })
    .await?;

    Ok(person.id)
}

async fn own_pending(voter: &str, category: &Category) -> laravel::Result<Option<Person>> {
    let Some(nomination) =
        Nomination::first_where(Nomination::category_id.eq(category.id) & Nomination::voter_id.eq(voter)).await?
    else {
        return Ok(None);
    };

    let person = Person::find(nomination.person_id).await?;

    Ok(person.filter(|person| {
        person.created_by == voter
            && person.status == PersonStatus::Pending
            && person.origin_category_id == Some(category.id)
    }))
}

/// Saves a round 2 vote; the person must be on the category's shortlist.
pub async fn save_vote(voter: &str, category: &Category, person_id: u64) -> laravel::Result<()> {
    require_phase(Phase::Vote, "Voting is not open.").await?;

    if !category.shortlist.contains(&person_id) {
        return Err(laravel::abort_with(422, "That person is not on the shortlist."));
    }

    match Vote::first_where(Vote::category_id.eq(category.id) & Vote::voter_id.eq(voter)).await? {
        Some(mut vote) => update!(vote { person_id }).await?,
        None => {
            create!(Vote { category_id: category.id, voter_id: voter, person_id }).await?;
        }
    }

    Ok(())
}

pub async fn clear_pick(voter: &str, category_id: u64, round: Phase) -> laravel::Result<()> {
    match round {
        Phase::Vote => {
            require_phase(Phase::Vote, "Voting is not open.").await?;
            Vote::query()
                .filter(Vote::category_id.eq(category_id) & Vote::voter_id.eq(voter))
                .delete()
                .await?;
        }
        _ => {
            require_phase(Phase::Nominate, "Nominations are not open.").await?;
            Nomination::query()
                .filter(Nomination::category_id.eq(category_id) & Nomination::voter_id.eq(voter))
                .delete()
                .await?;
        }
    }

    Ok(())
}
