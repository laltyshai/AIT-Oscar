import { Link } from "react-router-dom";
import Countdown from "../components/Countdown";
import Snowfall from "../components/Snowfall";
import HeroLetter from "../components/HeroLetter";
import GiftBow from "../components/GiftBow";
import { SnowDrift } from "../components/SnowEdge";
import { useEvent } from "../hooks/useEvent";
import { nextMilestone, type Phase } from "../lib/phase";

const COPY: Record<
  Phase,
  { lead: string; cta?: { to: string; text: string } }
> = {
  before: {
    lead: "Nominations open soon. Think about who made this year brighter.",
  },
  nominate: {
    lead: "Round one is open. Name the classmates and teachers who deserve a moment on stage.",
    cta: { to: "/nominate", text: "Write your nominations" },
  },
  shortlisting: {
    lead: "Nominations are closed. The organisers are counting and preparing the shortlist.",
  },
  vote: {
    lead: "The shortlist is in. Pick one winner in each nomination.",
    cta: { to: "/vote", text: "Vote for the winners" },
  },
  waiting: {
    lead: "Voting is closed. The envelopes stay sealed until the ceremony.",
  },
  reveal: {
    lead: "The envelopes are open.",
    cta: { to: "/results", text: "See the winners" },
  },
};

// What the card says when it peeks out of the hero letter.
const LETTER: Record<Phase, { kicker: string; line: string }> = {
  before: { kicker: "Coming soon", line: "Sealed for now" },
  nominate: { kicker: "Who deserves it?", line: "Nominate them" },
  shortlisting: { kicker: "Counting nominations", line: "Almost ready" },
  vote: { kicker: "The shortlist is in", line: "Cast your vote" },
  waiting: { kicker: "Sealed until the ceremony", line: "Not yet!" },
  reveal: { kicker: "And the winner is…", line: "Find out" },
};

export default function Home() {
  const { config, categories, phase, now } = useEvent();
  if (!config) return null;
  const next = nextMilestone(config, now);
  const copy = COPY[phase];

  return (
    <>
      <section className="hero">
        <Snowfall />
        <div className="hero-inner">
          <h1 className="hero-title">{config.title}</h1>
          {config.subtitle && (
            <p className="hero-subtitle">{config.subtitle}</p>
          )}
          <p className="hero-lead">{copy.lead}</p>
          {copy.cta && (
            <Link to={copy.cta.to} className="btn btn-festive btn-lg">
              {copy.cta.text}
            </Link>
          )}
          {next && <Countdown to={next.at} now={now} label={next.label} />}
        </div>
        <HeroLetter
          to={copy.cta?.to ?? "/results"}
          kicker={LETTER[phase].kicker}
          line={LETTER[phase].line}
          label={copy.cta?.text ?? "Open the results page"}
        />
        <SnowDrift />
      </section>

      {categories.length > 0 && (
        <section className="section">
          <h2 className="section-title">This year's nominations</h2>
          <ul className="cat-list">
            {categories.map((c, i) => (
              <li key={c.id} className={`cat-item gift gift-${i % 5}`}>
                <span className="gift-lid" aria-hidden="true" />
                <GiftBow />
                {/* white gift tag on the coloured box keeps the text easy to read */}
                <div className="gift-tag">
                  <h3>{c.title}</h3>
                  {c.description && <p>{c.description}</p>}
                  <span className={`tag tag-${c.nomineeType}`}>
                    {c.nomineeType === "teacher"
                      ? "For teachers"
                      : "For students"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section how">
        <h2 className="section-title">How it works</h2>
        <ol className="steps">
          <li>
            <h3>Nominate</h3>
            <p>
              Type the name of anyone you think deserves it. If they're already
              on the list, we'll suggest them.
            </p>
          </li>
          <li>
            <h3>Vote</h3>
            <p>
              The most-nominated people in each category make a shortlist of
              about five. Pick your winner.
            </p>
          </li>
          <li>
            <h3>Reveal</h3>
            <p>
              Nobody can see the results on this site until the ceremony. Then
              the envelopes open here.
            </p>
          </li>
        </ol>
      </section>
    </>
  );
}
