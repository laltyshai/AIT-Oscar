#![allow(dead_code)]

use laravel::time::{Dates, ToSpan};
use app::actions::{self, Schedule};
use app::models::{Category, NomineeType, Person, PersonStatus};

/// Hours from now at which nominations open, close, voting opens, closes and results are revealed.
pub const NOMINATING: [i64; 5] = [-24, 48, 72, 120, 144];
pub const VOTING: [i64; 5] = [-96, -48, -24, 48, 72];
pub const REVEALED: [i64; 5] = [-144, -120, -96, -48, -1];

pub async fn schedule(hours: [i64; 5]) -> laravel::Result<()> {
    let now = laravel::now();
    let at = |index: usize| now.plus(hours[index].hours()).timestamp();

    actions::save_config(Schedule {
        nominate_opens_at: at(0),
        nominate_closes_at: at(1),
        vote_opens_at: at(2),
        vote_closes_at: at(3),
        reveal_at: at(4),
    })
    .await?;

    Ok(())
}

pub async fn category(title: &str) -> laravel::Result<Category> {
    laravel::model::create!(Category { title, nominee_type: NomineeType::Student }).await
}

pub async fn approved(first_name: &str, year: i32) -> laravel::Result<Person> {
    laravel::model::create!(Person {
        first_name,
        year: Some(year),
        role: NomineeType::Student,
        key: app::support::names::person_key(first_name, "", Some(year)),
        status: PersonStatus::Approved,
        created_by: "seed",
    })
    .await
}
