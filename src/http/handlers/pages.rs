use laravel::inertia::{self, Page, props};

pub async fn home() -> Page {
    inertia::render("Home", props! {})
}

pub async fn nominate() -> Page {
    inertia::render("Nominate", props! {})
}

pub async fn vote() -> Page {
    inertia::render("Vote", props! {})
}

pub async fn results() -> Page {
    inertia::render("Results", props! {})
}
