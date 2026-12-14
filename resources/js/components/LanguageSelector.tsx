import React from "react";
import { useLocale } from "../i18n/LocaleContext";

const LANGUAGES = [
  { code: "en", label: "lang.en", flag: "🇺🇸" },
  { code: "ru", label: "lang.ru", flag: "🇷🇺" },
  { code: "ky", label: "lang.ky", flag: "🇰🇬" },
];

export default function LanguageSelector() {
  const { locale, setLocale, t } = useLocale();
  const [open, setOpen] = React.useState(false);

  return (
    <div id="lang-selector">
      <button
        id="lang-btn"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span id="lang-btn-flag">
          {LANGUAGES.find((l) => l.code === locale)?.flag}
        </span>
        <span id="lang-btn-label">
          {t(LANGUAGES.find((l) => l.code === locale)?.label || "")}
        </span>
        <span id="lang-btn-arrow">▼</span>
      </button>
      {open && (
        <ul id="lang-dropdown" role="listbox">
          {LANGUAGES.map((lang) => (
            <li
              key={lang.code}
              id={`lang-option-${lang.code}`}
              role="option"
              aria-selected={locale === lang.code}
              onClick={() => {
                setLocale(lang.code);
                setOpen(false);
              }}
            >
              <span>{lang.flag}</span>
              <span>{t(lang.label)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
