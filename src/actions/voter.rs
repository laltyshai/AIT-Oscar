use laravel::prelude::*;
use laravel::str;

const KEY: &str = "voter_id";

/// The anonymous identity of this browser; every ballot belongs to it.
pub fn voter_id(session: &Session) -> String {
    if let Some(id) = session.get::<String>(KEY) {
        return id;
    }

    let id = str::uuid7().to_string();
    session.put(KEY, id.clone());

    id
}
