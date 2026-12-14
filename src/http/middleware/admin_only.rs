use laravel::auth::Auth;
use laravel::http::{Next, middleware};
use laravel::prelude::*;

use crate::models::User;

/// Lets organisers through; any other signed-in user is turned away.
#[middleware]
pub async fn require_admin(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    let is_admin = auth.user().await?.is_some_and(|user| user.is_admin);

    if !is_admin {
        return Err(laravel::abort_with(403, "Organisers only."));
    }

    Ok(next.run(request).await)
}
