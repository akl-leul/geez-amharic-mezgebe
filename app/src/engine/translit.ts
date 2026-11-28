/** Port of pipeline/mezgebe/translit.py: fidel → Latin (Beta maṣāḥǝft / EAE), plus the ASCII search key. */
import { LABIO_VOWELS, VOWELS, isSyllable, parse } from "./fidel.ts";

const PUNCT: Record<string, string> = {
  "፠": "§", "፡": " ", "።": ".", "፣": ",", "፤": ";",
  "፥": ":", "፦": ":", "፧": "?", "፨": "¶",
};

export function syllableToLatin(ch: string): string | null {
  const s = parse(ch);
  if (!s) return null;
  if (s.labio) {
    const v = LABIO_VOWELS[s.order];
    return v ? s.consonant + v : null;
  }
  if (s.order === 7) return s.consonant + "ʷa";
  return s.consonant + VOWELS[s.order];
}

export function transliterate(text: string): string {
  const cs = Array.from(text.normalize("NFC")).filter((c) => !"፝፞፟".includes(c));
  const out: string[] = [];
  cs.forEach((ch, i) => {
    let lat = syllableToLatin(ch);
    if (lat !== null) {
      const nxt = cs[i + 1] ?? "";
      if (parse(ch)!.order === 5 && !(nxt && isSyllable(nxt))) lat = lat.slice(0, -1); // word-final ሳድስ
      out.push(lat);
    } else if (ch in PUNCT) out.push(PUNCT[ch]);
    else out.push(ch);
  });
  return out.join("").split(/\s+/u).filter(Boolean).join(" ");
}

const ASCII_FOLD: Record<string, string> = {
  "ä": "a", "ǝ": "e", "ə": "e", "ʷ": "w", "ʾ": "", "ʿ": "", "'": "", "`": "",
  "š": "sh", "č": "ch", "ž": "zh", "ñ": "ny", "ǧ": "j", "ŋ": "ng",
};

export function searchKeyLatin(text: string): string {
  let t = Array.from(text.toLowerCase().normalize("NFC")).map((c) => ASCII_FOLD[c] ?? c).join("");
  t = t.normalize("NFD").replace(/\p{M}/gu, "");
  t = t.replace(/e/g, "a");
  return t.split(/\s+/u).filter(Boolean).join(" ");
}
