import { useFormat } from "../i18n/format";
import { useLocale } from "../i18n/LocaleContext";

interface Props {
  to: Date;
  now: Date;
  label: string;
}

export default function Countdown({ to, now, label }: Props) {
  const { t } = useLocale();
  const { formatWhen } = useFormat();
  const ms = Math.max(0, to.getTime() - now.getTime());
  const s = Math.floor(ms / 1000);
  const parts: [number, string][] = [
    [Math.floor(s / 86400), "days"],
    [Math.floor((s % 86400) / 3600), "hours"],
    [Math.floor((s % 3600) / 60), "min"],
    [s % 60, "sec"],
  ];
  return (
    <div className="countdown">
      <p className="countdown-label">
        {label} <time dateTime={to.toISOString()}>{formatWhen(to)}</time>
      </p>
      <div className="countdown-digits" role="timer" aria-live="off">
        {parts.map(([n, unit]) => (
          <span key={unit} className="countdown-cell">
            <strong>{String(n).padStart(2, "0")}</strong>
            <small>{t(`countdown.${unit}`)}</small>
          </span>
        ))}
      </div>
    </div>
  );
}
