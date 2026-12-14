use laravel::model::{create, update};
use laravel::time::Timestamp;

use crate::models::EventConfig;
use crate::support::phase::{Phase, phase_at, schedule_problems};

pub struct Schedule {
    pub nominate_opens_at: Timestamp,
    pub nominate_closes_at: Timestamp,
    pub vote_opens_at: Timestamp,
    pub vote_closes_at: Timestamp,
    pub reveal_at: Timestamp,
}

pub async fn config() -> laravel::Result<Option<EventConfig>> {
    EventConfig::query().order_by(EventConfig::id.asc()).first().await
}

pub async fn current_phase() -> laravel::Result<Option<Phase>> {
    Ok(config().await?.map(|config| phase_at(&config, laravel::now().timestamp())))
}

/// Aborts with 409 unless the event is in the given phase.
pub async fn require_phase(expected: Phase, message: &'static str) -> laravel::Result<()> {
    if current_phase().await? != Some(expected) {
        return Err(laravel::abort_with(409, message));
    }

    Ok(())
}

/// Saves the schedule; the dates must follow each other in order.
pub async fn save_config(schedule: Schedule) -> laravel::Result<EventConfig> {
    let problems = schedule_problems([
        ("Nominations open", schedule.nominate_opens_at),
        ("Nominations close", schedule.nominate_closes_at),
        ("Final voting opens", schedule.vote_opens_at),
        ("Final voting closes", schedule.vote_closes_at),
        ("Winners revealed", schedule.reveal_at),
    ]);

    if !problems.is_empty() {
        return Err(laravel::abort_with(422, problems.join(" ")));
    }

    match config().await? {
        Some(mut config) => {
            update!(config {
                nominate_opens_at: schedule.nominate_opens_at,
                nominate_closes_at: schedule.nominate_closes_at,
                vote_opens_at: schedule.vote_opens_at,
                vote_closes_at: schedule.vote_closes_at,
                reveal_at: schedule.reveal_at,
            })
            .await?;

            Ok(config)
        }
        None => Ok(create!(EventConfig {
            nominate_opens_at: schedule.nominate_opens_at,
            nominate_closes_at: schedule.nominate_closes_at,
            vote_opens_at: schedule.vote_opens_at,
            vote_closes_at: schedule.vote_closes_at,
            reveal_at: schedule.reveal_at,
        })
        .await?),
    }
}
