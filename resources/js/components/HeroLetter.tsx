import { useRef, useState, type MouseEvent } from "react";
import { Link, router } from "@inertiajs/react";
import { EnvFlap, EnvFlapOpen, EnvFront } from "./EnvelopeParts";
import { SEAL } from "../lib/asset";
import { useLocale } from "../i18n/LocaleContext";

interface Props {
  to: string;
  /** Small line on the card that peeks out, e.g. "And the winner is…" */
  kicker: string;
  /** Big line on the card, e.g. "Tap to find out" */
  line: string;
  label: string;
}

/**
 * The hero envelope. Hover or focus lifts the flap and the card peeks out.
 * A tap/click plays the full opening, then goes to `to` (the same place as the hero button).
 */
export default function HeroLetter({ to, kicker, line, label }: Props) {
  const { t } = useLocale();
  const [opening, setOpening] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  function open(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // let "open in new tab" work
    e.preventDefault();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return router.visit(to);
    setOpening(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => router.visit(to), 750);
  }

  return (
    <div className="hero-envelope">
      <Link
        href={to}
        className={`hero-letter ${opening ? "is-opening" : ""}`}
        onClick={open}
        aria-label={label}
      >
        <div className="env">
          <EnvFlapOpen />
          <div className="env-back" />
          <div className="env-card" aria-hidden="true">
            <p className="env-card-kicker">{kicker}</p>
            <p className="env-card-name">{line}</p>
          </div>
          <EnvFront />
          <EnvFlap />
          <img className="env-seal" src={SEAL} alt="" />
        </div>
      </Link>
      <p className="hero-letter-hint" aria-hidden="true">
        {t("hero.hint")}
      </p>
    </div>
  );
}
