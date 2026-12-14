mod common;

use common::{NOMINATING, REVEALED, VOTING, approved, category, schedule};
use laravel::db::Json;
use laravel::model::update;
use laravel::testing::prelude::*;
use app::models::{Nomination, Person, PersonStatus, Vote};

#[laravel::test]
async fn the_event_payload_lists_categories_and_approved_names(app: Application) -> laravel::Result<()> {
    schedule(NOMINATING).await?;
    let debugger = category("Best Debugger").await?;
    approved("Aidana", 2).await?;
    laravel::model::create!(Person { first_name: "Pending", key: "pending", created_by: "x" }).await?;

    app.get("/data/event")
        .await
        .assert_ok()
        .assert_json_path("categories.0.title", "Best Debugger")
        .assert_json_path("categories.0.id", debugger.id.to_string())
        .assert_json_count_at("directory", 1);

    Ok(())
}

#[laravel::test]
async fn a_voter_can_nominate_an_existing_name(app: Application) -> laravel::Result<()> {
    schedule(NOMINATING).await?;
    let debugger = category("Best Debugger").await?;
    let aidana = approved("Aidana", 2).await?;

    let first = app.get("/data/picks/nominations").await;
    first.assert_ok();
    app.put(format!("/data/nominations/{}", debugger.id))
        .with_cookies_from(&first)
        .json(json!({ "existingId": aidana.id.to_string() }))
        .await
        .assert_ok()
        .assert_json_path("personId", aidana.id.to_string());

    assert_eq!(Nomination::query().count().await?, 1);

    app.get("/data/picks/nominations")
        .with_cookies_from(&first)
        .await
        .assert_json_path(&format!("picks.{}", debugger.id), aidana.id.to_string());

    Ok(())
}

#[laravel::test]
async fn a_written_in_name_waits_for_approval_and_replaces_the_voters_previous_one(app: Application) -> laravel::Result<()> {
    schedule(NOMINATING).await?;
    let debugger = category("Best Debugger").await?;
    let first = app.get("/data/picks/nominations").await;

    for name in ["Timur", "Dias"] {
        app.put(format!("/data/nominations/{}", debugger.id))
            .with_cookies_from(&first)
            .json(json!({ "newPerson": { "firstName": name, "year": 2, "role": "student" } }))
            .await
            .assert_ok();
    }

    let people = Person::all().await?;
    assert_eq!(people.len(), 1);
    assert_eq!(people[0].first_name, "Dias");
    assert_eq!(people[0].status, PersonStatus::Pending);
    assert_eq!(Nomination::query().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn nominations_are_refused_outside_the_nomination_window(app: Application) -> laravel::Result<()> {
    schedule(VOTING).await?;
    let debugger = category("Best Debugger").await?;
    let aidana = approved("Aidana", 2).await?;

    app.put(format!("/data/nominations/{}", debugger.id))
        .json(json!({ "existingId": aidana.id.to_string() }))
        .await
        .assert_status(409);

    Ok(())
}

#[laravel::test]
async fn a_nomination_needs_exactly_one_of_an_existing_or_a_new_name(app: Application) -> laravel::Result<()> {
    schedule(NOMINATING).await?;
    let debugger = category("Best Debugger").await?;

    app.put(format!("/data/nominations/{}", debugger.id)).json(json!({})).await.assert_status(422);
    app.put(format!("/data/nominations/{}", debugger.id))
        .json(json!({ "newPerson": { "firstName": "", "role": "student" } }))
        .await
        .assert_status(422);

    Ok(())
}

#[laravel::test]
async fn a_voter_may_write_in_at_most_nine_new_names_per_category(app: Application) -> laravel::Result<()> {
    schedule(NOMINATING).await?;
    let debugger = category("Best Debugger").await?;
    let session = app.get("/data/picks/nominations").await;

    // Each write-in replaces the last one while it is pending, so make every one approved first.
    for index in 0..9 {
        app.put(format!("/data/nominations/{}", debugger.id))
            .with_cookies_from(&session)
            .json(json!({ "newPerson": { "firstName": format!("Name{index}"), "year": 1, "role": "student" } }))
            .await
            .assert_ok();

        let mut people = Person::query().filter(Person::status.eq(PersonStatus::Pending)).get().await?;
        for person in &mut people {
            update!(person { status: PersonStatus::Approved }).await?;
        }
    }

    app.put(format!("/data/nominations/{}", debugger.id))
        .with_cookies_from(&session)
        .json(json!({ "newPerson": { "firstName": "Tenth", "year": 1, "role": "student" } }))
        .await
        .assert_status(422);

    Ok(())
}

#[laravel::test]
async fn a_blank_last_name_is_allowed(app: Application) -> laravel::Result<()> {
    schedule(NOMINATING).await?;
    let debugger = category("Best Debugger").await?;

    app.put(format!("/data/nominations/{}", debugger.id))
        .json(json!({ "newPerson": { "firstName": "Zhanna", "lastName": "", "year": 2, "role": "student" } }))
        .await
        .assert_ok();

    Ok(())
}

#[laravel::test]
async fn a_voter_can_withdraw_a_nomination(app: Application) -> laravel::Result<()> {
    schedule(NOMINATING).await?;
    let debugger = category("Best Debugger").await?;
    let aidana = approved("Aidana", 2).await?;
    let session = app.get("/data/picks/nominations").await;

    app.put(format!("/data/nominations/{}", debugger.id))
        .with_cookies_from(&session)
        .json(json!({ "existingId": aidana.id.to_string() }))
        .await
        .assert_ok();
    app.delete(format!("/data/nominations/{}", debugger.id)).with_cookies_from(&session).await.assert_ok();

    assert_eq!(Nomination::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn votes_must_go_to_someone_on_the_shortlist(app: Application) -> laravel::Result<()> {
    schedule(VOTING).await?;
    let mut debugger = category("Best Debugger").await?;
    let aidana = approved("Aidana", 2).await?;
    let timur = approved("Timur", 2).await?;
    update!(debugger { shortlist: Json(vec![aidana.id]) }).await?;

    let session = app.get("/data/picks/votes").await;

    app.put(format!("/data/votes/{}", debugger.id))
        .with_cookies_from(&session)
        .json(json!({ "personId": timur.id.to_string() }))
        .await
        .assert_status(422);
    app.put(format!("/data/votes/{}", debugger.id))
        .with_cookies_from(&session)
        .json(json!({ "personId": aidana.id.to_string() }))
        .await
        .assert_ok();
    app.put(format!("/data/votes/{}", debugger.id))
        .with_cookies_from(&session)
        .json(json!({ "personId": aidana.id.to_string() }))
        .await
        .assert_ok();

    assert_eq!(Vote::query().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn votes_are_refused_before_voting_opens(app: Application) -> laravel::Result<()> {
    schedule(NOMINATING).await?;
    let debugger = category("Best Debugger").await?;
    let aidana = approved("Aidana", 2).await?;

    app.put(format!("/data/votes/{}", debugger.id))
        .json(json!({ "personId": aidana.id.to_string() }))
        .await
        .assert_status(409);

    Ok(())
}

#[laravel::test]
async fn results_stay_hidden_until_the_reveal(app: Application) -> laravel::Result<()> {
    schedule(VOTING).await?;
    category("Best Debugger").await?;

    app.get("/data/results").await.assert_ok().assert_json(json!(null));

    Ok(())
}

#[laravel::test]
async fn published_results_become_public_after_the_reveal(app: Application) -> laravel::Result<()> {
    schedule(VOTING).await?;
    let mut debugger = category("Best Debugger").await?;
    let aidana = approved("Aidana", 2).await?;
    update!(debugger { shortlist: Json(vec![aidana.id]) }).await?;
    laravel::model::create!(Vote { category_id: debugger.id, voter_id: "someone", person_id: aidana.id }).await?;

    app::actions::publish().await?;
    app.get("/data/results").await.assert_json(json!(null));

    schedule(REVEALED).await?;
    app.get("/data/results")
        .await
        .assert_ok()
        .assert_json_path("categories.0.title", "Best Debugger")
        .assert_json_path("categories.0.total", 1)
        .assert_json_path("categories.0.winnerIds.0", aidana.id.to_string());

    Ok(())
}

#[laravel::test]
async fn the_public_pages_render(app: Application) -> laravel::Result<()> {
    for path in ["/", "/nominate", "/vote", "/results"] {
        app.get(path).await.assert_ok();
    }

    Ok(())
}
