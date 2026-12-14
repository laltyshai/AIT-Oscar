use std::collections::HashMap;

use crate::models::{Person, PersonStatus};
use crate::support::tally::{Standing, resolve};

/// The public list of names the voters get as suggestions.
pub struct Directory {
    pub people: Vec<Person>,
    /// A merged-away person's id and the id of the person who survived.
    pub aliases: HashMap<u64, u64>,
}

pub async fn directory() -> laravel::Result<Directory> {
    let everyone = Person::all().await?;

    let standings: HashMap<u64, Standing> = everyone
        .iter()
        .map(|person| (person.id, Standing { merged_into: person.merged_into, status: person.status }))
        .collect();

    let mut aliases = HashMap::new();

    for person in everyone.iter().filter(|person| person.merged_into.is_some()) {
        let survivor = resolve(person.id, &standings);

        if let Some(survivor) = survivor
            && standings[&survivor].status == PersonStatus::Approved
        {
            aliases.insert(person.id, survivor);
        }
    }

    let mut people: Vec<Person> = everyone
        .into_iter()
        .filter(|person| person.status == PersonStatus::Approved && person.merged_into.is_none())
        .collect();

    people.sort_by_key(|person| (person.first_name.to_lowercase(), person.id));

    Ok(Directory { people, aliases })
}
