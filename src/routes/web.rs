use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::admin::{categories, config, dashboard, merges, people, picks as ballots, results as published};
use crate::http::handlers::{event, nominations, pages, picks, results, session, votes};
use crate::http::middleware::require_admin;

pub fn routes(route: &mut Router) {
    route.get("/", pages::home);
    route.get("/nominate", pages::nominate);
    route.get("/vote", pages::vote);
    route.get("/results", pages::results);

    route.prefix("/data").group(|route| {
        route.get("/event", event::show);
        route.get("/picks/{round}", picks::show);
        route.get("/results", results::show);
        route.put("/nominations/{category}", nominations::update);
        route.delete("/nominations/{category}", nominations::destroy);
        route.put("/votes/{category}", votes::update);
        route.delete("/votes/{category}", votes::destroy);
    });

    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/admin/login", session::create);
        route.post("/admin/login", session::store);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/admin", dashboard::index);
        route.get("/admin/{section}", dashboard::show);
        route.post("/admin/logout", session::destroy);

        route.prefix("/admin/data").middleware(require_admin).group(|route| {
            route.get("/config", config::show);
            route.put("/config", config::update);
            route.get("/categories", categories::index);
            route.post("/categories", categories::store);
            route.put("/categories/{category}", categories::update);
            route.delete("/categories/{category}", categories::destroy);
            route.get("/people", people::index);
            route.put("/people/{person}", people::update);
            route.post("/people/status", people::status);
            route.post("/merges", merges::store);
            route.delete("/merges/{person}", merges::destroy);
            route.get("/picks/{round}", ballots::show);
            route.get("/results", published::show);
            route.post("/results", published::store);
            route.delete("/results", published::destroy);
        });
    });

    route.fallback(async || laravel::abort(404));
}
