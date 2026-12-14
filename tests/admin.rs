mod common;

use app::models::{Category, Nomination, Person, PersonStatus, PublishedResults, User};
use common::{NOMINATING, VOTING, approved, category, schedule};
use laravel::testing::prelude::*;

async fn organiser() -> laravel::Result<User> {
    User::factory().admin().create().await
}

#[laravel::test]
async fn guests_are_sent_to_the_login_page_and_json_clients_get_401(app: Application) {
    app.get("/admin").await.assert_redirect_to("/admin/login");
    app.get("/admin/data/people").json(json!({})).await.assert_status(401);
    app.put("/admin/data/config").json(json!({})).await.assert_status(401);
}

#[laravel::test]
async fn signed_in_users_who_are_not_organisers_see_no_access(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/admin").acting_as(&user).await.assert_inertia().component("admin/NoAccess");

    for (method, path) in [("get", "/admin/data/people"), ("get", "/admin/data/config"), ("get", "/admin/data/results")] {
        assert_eq!(method, "get");
        app.get(path).acting_as(&user).json(json!({})).await.assert_forbidden();
    }

    app.post("/admin/data/results").acting_as(&user).json(json!({})).await.assert_forbidden();
    assert_eq!(PublishedResults::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn organisers_get_the_dashboard(app: Application) -> laravel::Result<()> {
    let admin = organiser().await?;

    app.get("/admin").acting_as(&admin).await.assert_inertia().component("admin/Dashboard");

    Ok(())
}

#[laravel::test]
async fn an_organiser_can_sign_in_and_out(app: Application) -> laravel::Result<()> {
    let admin = User::factory().admin().create().await?;

    app.get("/admin/login").await.assert_inertia().component("admin/Login");

    app.post("/admin/login")
        .form([("email", admin.email.as_str()), ("password", "password")])
        .await
        .assert_redirect_to("/admin");

    app.post("/admin/login")
        .form([("email", admin.email.as_str()), ("password", "wrong")])
        .await
        .assert_invalid(&["email"]);

    app.post("/admin/logout").acting_as(&admin).await.assert_redirect_to("/");

    Ok(())
}

#[laravel::test]
async fn the_schedule_can_be_saved_when_dates_are_in_order(app: Application) -> laravel::Result<()> {
    let admin = organiser().await?;

    app.put("/admin/data/config")
        .acting_as(&admin)
        .json(json!({
            "nominateOpensAt": "2026-12-01T00:00:00Z",
            "nominateClosesAt": "2026-12-05T00:00:00Z",
            "voteOpensAt": "2026-12-06T00:00:00Z",
            "voteClosesAt": "2026-12-10T00:00:00Z",
            "revealAt": "2026-12-12T00:00:00Z",
        }))
        .await
        .assert_ok();

    app.get("/admin/data/config").acting_as(&admin).await.assert_ok().assert_json_path("config.nominateOpensAt", "2026-12-01T00:00:00Z");

    Ok(())
}

#[laravel::test]
async fn a_schedule_out_of_order_is_rejected(app: Application) -> laravel::Result<()> {
    let admin = organiser().await?;

    app.put("/admin/data/config")
        .acting_as(&admin)
        .json(json!({
            "nominateOpensAt": "2026-12-09T00:00:00Z",
            "nominateClosesAt": "2026-12-05T00:00:00Z",
            "voteOpensAt": "2026-12-06T00:00:00Z",
            "voteClosesAt": "2026-12-10T00:00:00Z",
            "revealAt": "2026-12-12T00:00:00Z",
        }))
        .await
        .assert_status(422);

    app.put("/admin/data/config").acting_as(&admin).json(json!({ "revealAt": "nonsense" })).await.assert_status(422);

    Ok(())
}

#[laravel::test]
async fn categories_can_be_created_edited_shortlisted_and_deleted(app: Application) -> laravel::Result<()> {
    let admin = organiser().await?;
    let aidana = approved("Aidana", 2).await?;

    app.post("/admin/data/categories").acting_as(&admin).json(json!({ "title": "", "nomineeType": "student" })).await.assert_status(422);

    let created = app
        .post("/admin/data/categories")
        .acting_as(&admin)
        .json(json!({ "title": "Best Debugger", "description": "Finds bugs", "nomineeType": "student", "order": 3 }))
        .await;
    created.assert_ok().assert_json_path("category.title", "Best Debugger");
    let id = created.json()["category"]["id"].as_str().unwrap().to_string();

    app.put(format!("/admin/data/categories/{id}"))
        .acting_as(&admin)
        .json(json!({ "title": "Best Bug Hunter", "shortlist": [aidana.id.to_string()] }))
        .await
        .assert_ok()
        .assert_json_path("category.title", "Best Bug Hunter")
        .assert_json_path("category.shortlist.0", aidana.id.to_string());

    app.put(format!("/admin/data/categories/{id}"))
        .acting_as(&admin)
        .json(json!({ "shortlist": ["999999999"] }))
        .await
        .assert_status(422);

    app.get("/admin/data/categories").acting_as(&admin).await.assert_json_count_at("categories", 1);

    app.delete(format!("/admin/data/categories/{id}")).acting_as(&admin).await.assert_ok();
    assert_eq!(Category::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_category_may_have_an_empty_description(app: Application) -> laravel::Result<()> {
    let admin = organiser().await?;

    app.post("/admin/data/categories")
        .acting_as(&admin)
        .json(json!({ "title": "Quiet One", "description": "", "nomineeType": "teacher", "order": 1 }))
        .await
        .assert_ok();

    Ok(())
}

#[laravel::test]
async fn archived_categories_leave_the_public_list(app: Application) -> laravel::Result<()> {
    let admin = organiser().await?;
    schedule(NOMINATING).await?;
    let debugger = category("Best Debugger").await?;

    app.put(format!("/admin/data/categories/{}", debugger.id)).acting_as(&admin).json(json!({ "archived": true })).await.assert_ok();

    app.get("/data/event").await.assert_json_count_at("categories", 0);

    Ok(())
}

#[laravel::test]
async fn people_can_be_approved_hidden_and_edited(app: Application) -> laravel::Result<()> {
    let admin = organiser().await?;
    let person = laravel::model::create!(Person { first_name: "aidana", key: "x", created_by: "voter" }).await?;

    app.post("/admin/data/people/status")
        .acting_as(&admin)
        .json(json!({ "ids": [person.id.to_string()], "status": "approved" }))
        .await
        .assert_ok();
    assert_eq!(Person::find_or_fail(person.id).await?.status, PersonStatus::Approved);

    app.post("/admin/data/people/status").acting_as(&admin).json(json!({ "ids": [], "status": "approved" })).await.assert_status(422);

    app.put(format!("/admin/data/people/{}", person.id))
        .acting_as(&admin)
        .json(json!({ "firstName": "  айдана ", "lastName": "", "year": 3 }))
        .await
        .assert_ok()
        .assert_json_path("person.firstName", "Айдана")
        .assert_json_path("person.year", 3);

    app.put(format!("/admin/data/people/{}", person.id)).acting_as(&admin).json(json!({ "firstName": "" })).await.assert_status(422);

    app.get("/admin/data/people").acting_as(&admin).await.assert_json_count_at("people", 1);

    Ok(())
}

#[laravel::test]
async fn duplicates_can_be_merged_and_unmerged(app: Application) -> laravel::Result<()> {
    let admin = organiser().await?;
    let aidana = approved("Aidana", 2).await?;
    let duplicate = approved("Aydana", 2).await?;

    app.post("/admin/data/merges")
        .acting_as(&admin)
        .json(json!({ "sourceIds": [duplicate.id.to_string()], "targetId": aidana.id.to_string() }))
        .await
        .assert_ok();
    assert_eq!(Person::find_or_fail(duplicate.id).await?.merged_into, Some(aidana.id));

    app.get("/data/event").await.assert_json_count_at("directory", 1).assert_json_path(&format!("aliases.{}", duplicate.id), aidana.id.to_string());

    app.post("/admin/data/merges")
        .acting_as(&admin)
        .json(json!({ "sourceIds": [aidana.id.to_string()], "targetId": duplicate.id.to_string() }))
        .await
        .assert_status(422);

    app.delete(format!("/admin/data/merges/{}", duplicate.id)).acting_as(&admin).await.assert_ok();
    let restored = Person::find_or_fail(duplicate.id).await?;
    assert_eq!(restored.merged_into, None);
    assert_eq!(restored.status, PersonStatus::Pending);

    Ok(())
}

#[laravel::test]
async fn organisers_see_every_ballot_of_a_round(app: Application) -> laravel::Result<()> {
    let admin = organiser().await?;
    let debugger = category("Best Debugger").await?;
    let aidana = approved("Aidana", 2).await?;
    laravel::model::create!(Nomination { category_id: debugger.id, voter_id: "a", person_id: aidana.id }).await?;

    app.get("/admin/data/picks/nominations")
        .acting_as(&admin)
        .await
        .assert_ok()
        .assert_json_count_at(&format!("picks.{}", debugger.id), 1);
    app.get("/admin/data/picks/votes").acting_as(&admin).await.assert_ok();
    app.get("/admin/data/picks/other").acting_as(&admin).await.assert_not_found();

    Ok(())
}

#[laravel::test]
async fn results_can_be_published_read_and_withdrawn(app: Application) -> laravel::Result<()> {
    let admin = organiser().await?;
    schedule(VOTING).await?;
    category("Best Debugger").await?;

    app.get("/admin/data/results").acting_as(&admin).await.assert_ok().assert_json_path("results", serde_json::Value::Null);

    app.post("/admin/data/results").acting_as(&admin).await.assert_ok();
    assert_eq!(PublishedResults::query().count().await?, 1);

    app.delete("/admin/data/results").acting_as(&admin).await.assert_ok();
    assert_eq!(PublishedResults::query().count().await?, 0);

    Ok(())
}
