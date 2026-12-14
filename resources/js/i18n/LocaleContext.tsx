import React, { createContext, useContext, useEffect, useState } from "react";
import translations from "../translations.json";

const SUPPORTED_LOCALES = ["en", "ru", "ky"];

function detectLocale() {
  const navLangs = navigator.languages || [navigator.language];
  for (const lang of navLangs) {
    const base = lang.split("-")[0];
    if (SUPPORTED_LOCALES.includes(base)) return base;
  }
  return "en";
}

const LocaleContext = createContext({
  locale: "en",
  setLocale: (_: string) => {},
  t: (key: string, _vars?: Record<string, string>) => key,
});

/** `forced` pins the language (the organiser pages are Russian only) without touching the voter's saved choice. */
export function LocaleProvider({
  children,
  forced,
}: {
  children: React.ReactNode;
  forced?: string;
}) {
  const [chosen, setLocale] = useState(() => {
    return localStorage.getItem("locale") || detectLocale();
  });
  const locale = forced ?? chosen;

  useEffect(() => {
    if (!forced) localStorage.setItem("locale", chosen);
  }, [chosen, forced]);

  function t(key: string, vars?: Record<string, string>) {
    const dict = (translations as any)[locale] || {};
    let str = dict[key] || key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replace(`{${k}}`, v);
      }
    }
    return str;
  }

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
