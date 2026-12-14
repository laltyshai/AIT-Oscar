import { useLocale } from "./LocaleContext";

const INTL_LOCALE: Record<string, string> = {
  en: "en-GB",
  ru: "ru-RU",
  ky: "ky-KG",
};

const ORDINALS = ["st", "nd", "rd", "th"];

/** Locale-aware formatting for dates, school years and vote counts. */
export function useFormat() {
  const { locale, t } = useLocale();
  const intl = INTL_LOCALE[locale] ?? "en-GB";
  const date = new Intl.DateTimeFormat(intl, {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  const plural = new Intl.PluralRules(intl);

  return {
    formatWhen: (d: Date) => date.format(d),
    yearLabel: (year: number | null) =>
      year == null
        ? t("common.teacher")
        : t("common.year", {
            year: String(year),
            suffix: locale === "en" ? ORDINALS[Math.min(year, 4) - 1] : "",
          }),
    /** "1 vote", "3 votes"; Russian has a separate form for 2–4. */
    voteWord: (n: number) => {
      const form = plural.select(n);
      if (form === "one") return t("results.voteOne");
      if (form === "few") return t("results.voteFew");
      return t("results.voteMany");
    },
  };
}

/** Russian plural form for a count: `ruPlural(2, "имя", "имени", "имён")` → "имени". */
export function ruPlural(n: number, one: string, few: string, many: string) {
  const form = new Intl.PluralRules("ru-RU").select(n);
  return form === "one" ? one : form === "few" ? few : many;
}
