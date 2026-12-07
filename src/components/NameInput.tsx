import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { displayName, normalizeName, suggest, yearLabel } from "../lib/names";
import type { DirectoryEntry, NomineeType } from "../lib/types";
import type { NewPerson } from "../lib/data";

interface Props {
  role: NomineeType;
  people: DirectoryEntry[];
  disabled?: boolean;
  onPickExisting: (p: DirectoryEntry) => void;
  onAddNew: (p: NewPerson) => void;
  onCancel?: () => void;
}

const YEARS = [1, 2, 3, 4];

function splitName(raw: string): { firstName: string; lastName: string } {
  const parts = raw.trim().replace(/\s+/g, " ").split(" ");
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

/** Google-Form-style write-in with "already on the list" suggestions. */
export default function NameInput({
  role,
  people,
  disabled,
  onPickExisting,
  onAddNew,
  onCancel,
}: Props) {
  const id = useId();
  const [text, setText] = useState("");
  const [year, setYear] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(
    () =>
      text.trim().length >= 2
        ? suggest(text, people, {
            role,
            year: role === "student" ? year : null,
          })
        : [],
    [text, people, role, year],
  );
  const { firstName, lastName } = splitName(text);
  const exact = matches.find(
    (m) =>
      normalizeName(displayName(m)) === normalizeName(text) &&
      (role === "teacher" || year == null || m.year === year),
  );
  const canAdd = firstName.length >= 2 && !exact;
  const options = [
    ...matches.map((m) => ({ kind: "match" as const, m })),
    ...(canAdd ? [{ kind: "new" as const }] : []),
  ];

  function addNew() {
    const fail = (msg: string) => {
      setError(msg);
      setOpen(false); // so the message isn't hidden under the list
    };
    if (firstName.length < 2) return fail("Type at least a first name.");
    if (firstName.length > 40 || lastName.length > 40)
      return fail("That name is too long.");
    if (!/^[\p{L}' -]+$/u.test(text.trim()))
      return fail("Use letters only, without numbers or symbols.");
    if (role === "student" && year == null)
      return fail(
        "Choose their year above so we can tell people with the same name apart.",
      );
    setError(null);
    onAddNew({
      firstName,
      lastName,
      year: role === "student" ? year : null,
      role,
    });
  }

  function choose(i: number) {
    const o = options[i];
    if (!o) return;
    if (o.kind === "match") onPickExisting(o.m);
    else addNew();
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && options.length) choose(active);
      else addNew();
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const listId = `${id}-list`;
  const showList = open && options.length > 0;

  return (
    <div className="name-input">
      {role === "student" && (
        <fieldset className="year-picker">
          <legend>Their year</legend>
          <div className="segmented">
            {YEARS.map((y) => (
              <label key={y} className={year === y ? "is-on" : ""}>
                <input
                  type="radio"
                  name={`${id}-year`}
                  value={y}
                  checked={year === y}
                  disabled={disabled}
                  onChange={() => {
                    setYear(y);
                    setError(null);
                    inputRef.current?.focus();
                  }}
                />
                {y}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="combo">
        <label htmlFor={`${id}-name`} className="field-label">
          {role === "teacher" ? "Teacher's name" : "Name"}{" "}
          <span className="muted">(last name optional)</span>
        </label>
        <input
          ref={inputRef}
          id={`${id}-name`}
          className="input"
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder={
            role === "teacher" ? "e.g. Gulnara Akhmetova" : "e.g. Aidana"
          }
          value={text}
          disabled={disabled}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList ? `${id}-opt-${active}` : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setActive(0);
            setError(null);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKey}
        />
        {showList && (
          <ul className="combo-list" id={listId} role="listbox">
            {matches.length > 0 && (
              <li className="combo-heading" role="presentation">
                Already on the list. Choose them so your vote counts together.
              </li>
            )}
            {options.map((o, i) => (
              <li
                key={o.kind === "match" ? o.m.id : "new"}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                className={`combo-option ${i === active ? "is-active" : ""} ${o.kind === "new" ? "is-new" : ""}`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(i)}
              >
                {o.kind === "match" ? (
                  <>
                    <span className="opt-name">{displayName(o.m)}</span>
                    <span className="opt-meta">{yearLabel(o.m.year)}</span>
                  </>
                ) : (
                  <>
                    <span className="opt-name">
                      Add "{text.trim()}" as a new name
                    </span>
                    <span className="opt-meta">
                      {role === "teacher"
                        ? "Teacher"
                        : year
                          ? yearLabel(year)
                          : "choose a year first"}
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && (
        <p className="field-error" id={`${id}-err`} role="alert">
          {error}
        </p>
      )}

      <div className="name-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={disabled || !text.trim()}
          onClick={() => (exact ? onPickExisting(exact) : addNew())}
        >
          {exact ? `Nominate ${displayName(exact)}` : "Nominate"}
        </button>
        {onCancel && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onCancel}
            disabled={disabled}
          >
            Keep my current pick
          </button>
        )}
      </div>
    </div>
  );
}
