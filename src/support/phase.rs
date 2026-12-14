use laravel::time::Timestamp;
use serde::Serialize;

use crate::models::EventConfig;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Phase {
    /// Nominations have not opened.
    Before,
    /// Round 1 is open.
    Nominate,
    /// Between rounds: the organiser builds the shortlist.
    Shortlisting,
    /// Round 2 is open.
    Vote,
    /// Voting is closed, results are not revealed yet.
    Waiting,
    /// Results are public.
    Reveal,
}

pub fn phase_at(config: &EventConfig, now: Timestamp) -> Phase {
    if now < config.nominate_opens_at {
        Phase::Before
    } else if now < config.nominate_closes_at {
        Phase::Nominate
    } else if now < config.vote_opens_at {
        Phase::Shortlisting
    } else if now < config.vote_closes_at {
        Phase::Vote
    } else if now < config.reveal_at {
        Phase::Waiting
    } else {
        Phase::Reveal
    }
}

/// The organiser's dates in the order they must follow; the names of the ones that go backwards.
pub fn schedule_problems(dates: [(&'static str, Timestamp); 5]) -> Vec<String> {
    dates
        .windows(2)
        .filter(|pair| pair[1].1 < pair[0].1)
        .map(|pair| format!("\"{}\" is earlier than \"{}\".", pair[1].0, pair[0].0))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(second: i64) -> Timestamp {
        Timestamp::from_second(second).unwrap()
    }

    #[test]
    fn dates_that_go_backwards_are_named() {
        let dates = [
            ("A", at(1)),
            ("B", at(2)),
            ("C", at(3)),
            ("D", at(2)),
            ("E", at(5)),
        ];

        assert_eq!(schedule_problems(dates), vec!["\"D\" is earlier than \"C\"."]);
    }

    #[test]
    fn ordered_dates_have_no_problems() {
        assert!(schedule_problems([("A", at(1)), ("B", at(2)), ("C", at(3)), ("D", at(4)), ("E", at(5))]).is_empty());
    }
}
