use laravel::db::seeder;
use laravel::model::create;
use laravel::time::{Dates, ToSpan};

use crate::actions::{self, Schedule};
use crate::models::{Category, NomineeType, Person, PersonStatus, User};
use crate::support::names;

/// An organiser account (from `ADMIN_EMAIL` / `ADMIN_PASSWORD`) and sample content for a first look.
#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    let email = std::env::var("ADMIN_EMAIL").unwrap_or_else(|_| "admin@example.com".into());
    let password = std::env::var("ADMIN_PASSWORD").unwrap_or_else(|_| "password".into());

    if User::first_where(User::email.eq(email.as_str())).await?.is_none() {
        create!(User {
            name: "Organiser",
            email: email.as_str(),
            email_verified_at: laravel::now(),
            password: password.as_str(),
            is_admin: true,
        })
        .await?;
    }

    if actions::config().await?.is_some() {
        return Ok(());
    }

    let now = laravel::now();
    let at = |hours: i64| now.plus(hours.hours()).timestamp();

    actions::save_config(Schedule {
        nominate_opens_at: at(-24),
        nominate_closes_at: at(48),
        vote_opens_at: at(72),
        vote_closes_at: at(120),
        reveal_at: at(144),
    })
    .await?;

    let students = [
        ("Aidana", "Karimova", 2),
        ("Erlan", "Sadykov", 3),
        ("Dias", "", 1),
        ("Madina", "Omarova", 4),
        ("Timur", "Bekov", 2),
        ("Aruzhan", "", 1),
        ("Nursultan", "Abenov", 3),
        ("Kamila", "Ivanova", 4),
    ];
    let teachers = [("Gulnara", "Akhmetova"), ("Askar", "Zhumabayev"), ("Elena", "Petrova")];

    for (first_name, last_name, year) in students {
        create!(Person {
            first_name,
            last_name,
            year: Some(year),
            role: NomineeType::Student,
            key: names::person_key(first_name, last_name, Some(year)),
            status: PersonStatus::Approved,
            created_by: "seed",
        })
        .await?;
    }

    for (first_name, last_name) in teachers {
        create!(Person {
            first_name,
            last_name,
            year: None::<i32>,
            role: NomineeType::Teacher,
            key: names::person_key(first_name, last_name, None),
            status: PersonStatus::Approved,
            created_by: "seed",
        })
        .await?;
    }

    let categories = [
        ("Best Debugger", "Finds the bug while everyone else is still reading the stack trace.", NomineeType::Student),
        ("Fearless Friday Deployer", "Ships to production at 5 pm on a Friday and somehow it works.", NomineeType::Student),
        ("Group Chat Hero", "Answers every 'is there a deadline tomorrow?' at 2 am.", NomineeType::Student),
        ("Best Study Buddy", "The one you want next to you before the algorithms exam.", NomineeType::Student),
        ("Rising Star", "A first- or second-year who already codes like a senior.", NomineeType::Student),
        ("Main Character Energy", "Walks into the lab like it's a movie scene.", NomineeType::Student),
        ("Teacher of the Year", "The teacher who made the hardest subject make sense.", NomineeType::Teacher),
    ];

    for (position, (title, description, nominee_type)) in categories.into_iter().enumerate() {
        create!(Category { title, description, position: position as i32 + 1, nominee_type }).await?;
    }

    Ok(())
}
