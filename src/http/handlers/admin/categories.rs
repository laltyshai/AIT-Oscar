use laravel::model::{create, update};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::http::resources;
use crate::models::{Category, NomineeType, Person};

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct NewCategory {
    #[validate(required, max_length(120))]
    pub title: String,
    #[validate(max_length(500))]
    pub description: Option<String>,
    pub nominee_type: NomineeType,
    #[serde(default)]
    pub order: i32,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct CategoryPatch {
    #[validate(max_length(120))]
    pub title: Option<String>,
    #[validate(max_length(500))]
    pub description: Option<String>,
    pub nominee_type: Option<NomineeType>,
    pub order: Option<i32>,
    pub archived: Option<bool>,
    /// Person ids, as strings.
    pub shortlist: Option<Vec<String>>,
}

pub async fn index() -> laravel::Result<Json<Value>> {
    let categories = Category::query().order_by(Category::position.asc()).order_by(Category::id.asc()).get().await?;

    Ok(Json(json!({ "categories": categories.iter().map(resources::category).collect::<Vec<_>>() })))
}

pub async fn store(Valid(input): Valid<NewCategory>) -> laravel::Result<Json<Value>> {
    let category = create!(Category {
        title: input.title.trim(),
        description: input.description.unwrap_or_default().trim(),
        position: input.order,
        nominee_type: input.nominee_type,
    })
    .await?;

    Ok(Json(json!({ "category": resources::category(&category) })))
}

pub async fn update(mut category: Category, Valid(input): Valid<CategoryPatch>) -> laravel::Result<Json<Value>> {
    if let Some(title) = input.title.filter(|title| !title.trim().is_empty()) {
        update!(category { title: title.trim().to_string() }).await?;
    }
    if let Some(description) = input.description {
        update!(category { description: description.trim().to_string() }).await?;
    }
    if let Some(nominee_type) = input.nominee_type {
        update!(category { nominee_type }).await?;
    }
    if let Some(position) = input.order {
        update!(category { position }).await?;
    }
    if let Some(archived) = input.archived {
        update!(category { archived }).await?;
    }
    if let Some(ids) = input.shortlist {
        let ids = ids.iter().map(|id| id.parse::<u64>().map_err(|_| laravel::abort(422))).collect::<Result<Vec<_>, _>>()?;
        let known = Person::query().filter(Person::id.is_in(ids.clone())).count().await?;

        if known != ids.len() as u64 {
            return Err(laravel::abort_with(422, "The shortlist names someone who does not exist."));
        }

        update!(category { shortlist: laravel::db::Json(ids) }).await?;
    }

    Ok(Json(json!({ "category": resources::category(&category) })))
}

pub async fn destroy(category: Category) -> laravel::Result<Json<Value>> {
    category.delete().await?;

    Ok(Json(json!({ "ok": true })))
}
