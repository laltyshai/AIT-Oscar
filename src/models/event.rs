use laravel::db::Json;
use laravel::model::model;
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

/// The schedule of the event; a single row, created by the organiser.
#[model(table = "event_config")]
pub struct EventConfig {
    pub id: u64,
    pub nominate_opens_at: Timestamp,
    pub nominate_closes_at: Timestamp,
    pub vote_opens_at: Timestamp,
    pub vote_closes_at: Timestamp,
    pub reveal_at: Timestamp,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum NomineeType {
    Student,
    Teacher,
}

#[model]
pub struct Category {
    pub id: u64,
    pub title: String,
    #[default]
    pub description: String,
    #[default]
    pub position: i32,
    #[default]
    pub nominee_type: NomineeType,
    #[default]
    pub shortlist: Json<Vec<u64>>,
    #[default]
    pub archived: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum PersonStatus {
    Pending,
    Approved,
    Hidden,
}

#[model]
pub struct Person {
    pub id: u64,
    pub first_name: String,
    #[default]
    pub last_name: String,
    pub year: Option<i32>,
    #[default]
    pub role: NomineeType,
    pub key: String,
    #[default]
    pub status: PersonStatus,
    pub merged_into: Option<u64>,
    pub created_by: String,
    pub origin_category_id: Option<u64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Person {
    /// The slim public form used for suggestions and display.
    pub fn entry(&self) -> serde_json::Value {
        serde_json::json!({
            "id": self.id.to_string(),
            "firstName": self.first_name,
            "lastName": self.last_name,
            "year": self.year,
            "role": self.role,
        })
    }
}

/// A round 1 write-in: one person suggested by one voter in one category.
#[model]
pub struct Nomination {
    pub id: u64,
    pub category_id: u64,
    pub voter_id: String,
    pub person_id: u64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

/// A round 2 pick from the shortlist.
#[model]
pub struct Vote {
    pub id: u64,
    pub category_id: u64,
    pub voter_id: String,
    pub person_id: u64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

/// The tallies the organiser published; readable by everyone once the reveal time has passed.
#[model(table = "published_results")]
pub struct PublishedResults {
    pub id: u64,
    pub payload: Json<serde_json::Value>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
