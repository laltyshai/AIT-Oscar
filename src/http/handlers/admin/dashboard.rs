use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::models::User;

const SECTIONS: [&str; 6] = ["overview", "schedule", "nominations", "people", "shortlist", "results"];

/// The organiser app on its overview; other signed-in users see the "no access" screen.
pub async fn index(Authenticated(user): Authenticated<User>) -> Page {
    page(&user, "overview")
}

pub async fn show(Authenticated(user): Authenticated<User>, Params(section): Params<String>) -> laravel::Result<Page> {
    laravel::abort_if(!SECTIONS.contains(&section.as_str()), 404)?;

    Ok(page(&user, &section))
}

fn page(user: &User, section: &str) -> Page {
    if user.is_admin {
        inertia::render("admin/Dashboard", props! { section => section })
    } else {
        inertia::render("admin/NoAccess", props! {})
    }
}
