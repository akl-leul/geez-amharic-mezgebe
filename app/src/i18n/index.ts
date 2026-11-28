/** UI strings live in /app/i18n/{am,en}.json only. Amharic is the default language. */
import { useCallback } from "react";
import am from "../../i18n/am.json";
import en from "../../i18n/en.json";
import { useSettings } from "../store/settings";

export type Lang = "am" | "en";
const DICTS: Record<Lang, unknown> = { am, en };

function lookup(dict: unknown, key: string): string | undefined {
  let cur: unknown = dict;
  for (const part of key.split(".")) {
    if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) cur = (cur as Record<string, unknown>)[part];
    else return undefined;
  }
  return typeof cur === "string" ? cur : undefined;
}

export function translate(lang: Lang, key: string, params?: Record<string, string | number>): string {
  let s = lookup(DICTS[lang], key) ?? lookup(DICTS.en, key) ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{{${k}}}`).join(String(v));
  return s;
}

/** const t = useT(); t("tabs.home"). Stable between renders (changes only with the language), so it is
 *  safe in effect / callback dependency lists. */
export function useT() {
  const lang = useSettings((s) => s.lang);
  return useCallback((key: string, params?: Record<string, string | number>) => translate(lang, key, params), [lang]);
}
