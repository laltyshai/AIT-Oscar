use std::collections::HashMap;

use crate::models::PersonStatus;

/// What the tallies need to know about a person: who they were merged into and whether they are hidden.
#[derive(Clone, Copy, Debug)]
pub struct Standing {
    pub merged_into: Option<u64>,
    pub status: PersonStatus,
}

/// Follows merges to the surviving person; none when the chain ends at a hidden or unknown entry or loops.
pub fn resolve(id: u64, people: &HashMap<u64, Standing>) -> Option<u64> {
    let mut seen = Vec::new();
    let mut current = id;

    while !seen.contains(&current) {
        seen.push(current);
        let person = people.get(&current)?;

        match person.merged_into {
            Some(next) => current = next,
            None if person.status == PersonStatus::Hidden => return None,
            None => return Some(current),
        }
    }

    None
}

pub struct Tally {
    pub counts: HashMap<u64, u32>,
    /// The ballots that counted: picks of hidden or unknown people are left out.
    pub total: u32,
}

pub fn tally(picks: &[u64], people: &HashMap<u64, Standing>) -> Tally {
    let mut counts = HashMap::new();
    let mut total = 0;

    for pick in picks {
        if let Some(id) = resolve(*pick, people) {
            *counts.entry(id).or_insert(0) += 1;
            total += 1;
        }
    }

    Tally { counts, total }
}

/// Everyone with the highest count, if anybody has votes at all.
pub fn winners(counts: &HashMap<u64, u32>) -> Vec<u64> {
    let top = counts.values().copied().max().unwrap_or(0);

    if top == 0 {
        return Vec::new();
    }

    let mut ids: Vec<u64> = counts.iter().filter(|(_, count)| **count == top).map(|(id, _)| *id).collect();
    ids.sort_unstable();
    ids
}

#[cfg(test)]
mod tests {
    use super::*;

    fn standing(merged_into: Option<u64>, status: PersonStatus) -> Standing {
        Standing { merged_into, status }
    }

    fn people() -> HashMap<u64, Standing> {
        HashMap::from([
            (1, standing(None, PersonStatus::Approved)),
            (2, standing(Some(1), PersonStatus::Pending)),
            (3, standing(Some(2), PersonStatus::Approved)),
            (4, standing(None, PersonStatus::Approved)),
            (5, standing(None, PersonStatus::Hidden)),
            (6, standing(Some(7), PersonStatus::Approved)),
            (7, standing(Some(6), PersonStatus::Approved)),
        ])
    }

    #[test]
    fn merge_chains_lead_to_the_survivor() {
        assert_eq!(resolve(3, &people()), Some(1));
    }

    #[test]
    fn hidden_unknown_and_looping_entries_resolve_to_nobody() {
        assert_eq!(resolve(5, &people()), None);
        assert_eq!(resolve(99, &people()), None);
        assert_eq!(resolve(6, &people()), None);
    }

    #[test]
    fn merged_votes_add_up_and_ignored_ones_do_not_count() {
        let tally = tally(&[1, 2, 3, 4, 5, 99], &people());

        assert_eq!(tally.counts, HashMap::from([(1, 3), (4, 1)]));
        assert_eq!(tally.total, 4);
    }

    #[test]
    fn joint_winners_are_all_reported_and_no_votes_means_no_winner() {
        assert_eq!(winners(&HashMap::from([(1, 5), (2, 5), (3, 2)])), vec![1, 2]);
        assert!(winners(&HashMap::from([(1, 0), (2, 0)])).is_empty());
    }
}
