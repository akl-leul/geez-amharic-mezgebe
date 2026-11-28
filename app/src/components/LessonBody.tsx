/**
 * Renders a lesson's Markdown. Ge'ez is never glossed by hand in a lesson:
 *   [[ብእሲ]]                → tappable word with its Amharic meaning from the dictionary
 *   {{fidel:ሀ}}             → the letter row in all orders
 *   {{conj:ቀተለ:perfect}}   → conjugation column from the grammar engine
 *   {{nouns:ንጉሥ}}          → noun with its pronoun suffixes (engine)
 *   {{analyze:ወበቤቱ}}       → the analyzer splits a word
 *   {{verse:PSA 45:5}} / {{interlinear:PSA 1:1}} → a real verse
 *   {{forms:ቆመ}}            → Kidane Wold Kifle's attested ቀዳማይ / ካልዓይ / ሣልሳይ of a verb
 *   {{words:ቤት,ማይ}}        → vocabulary table: word, reading, meaning from the dictionary
 */
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { attestedForms, getVerse, getWordByText, shortMeaning, verseLabel } from "../db/content";
import {
  analyze, compose, conjugate, nounForms, parse, parseStemLabels, IMPERATIVE_PERSONS, PERSONS, radicalsForEntry, transliterate,
  type Lexicon, type NounForm,
} from "../engine";
import { useT } from "../i18n";
import { useTheme } from "../theme/tokens";
import { grammarTag, Interlinear } from "./Interlinear";
import { Pill } from "./ui";

type Block =
  | { k: "h"; level: number; text: string }
  | { k: "p"; text: string }
  | { k: "li"; text: string; ordered: boolean; n: number }
  | { k: "table"; rows: string[][] }
  | { k: "dir"; name: string; arg: string };

export function parseMarkdown(md: string): Block[] {
  // A directive written after text on the same line ("ሰምዐ፦ {{verse:PSA 29:11}}") is moved onto its own line, so it
  // renders as a box after the text instead of as raw text. Table rows are left alone.
  const DIR = /\{\{\w+:[^}]*\}\}/gu;
  const lines = md.replace(/\r\n/g, "\n").split("\n").flatMap((raw) => {
    const t = raw.trim();
    if (t.startsWith("|") || !t.match(DIR) || /^\{\{\w+:[^}]*\}\}$/u.test(t)) return [raw];
    const dirs = t.match(DIR) ?? [];
    const text = t.replace(DIR, "").trim();
    return [...(text ? [text] : []), ...dirs.flatMap((d) => ["", d]), ""];
  });
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => { if (para.length) { out.push({ k: "p", text: para.join(" ") }); para = []; } };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    const dir = l.match(/^\{\{(\w+):([^}]*)\}\}$/u);
    if (!l) { flush(); continue; }
    if (dir) { flush(); out.push({ k: "dir", name: dir[1], arg: dir[2].trim() }); continue; }
    const h = l.match(/^(#{1,4})\s+(.*)$/u);
    if (h) { flush(); out.push({ k: "h", level: h[1].length, text: h[2] }); continue; }
    const li = l.match(/^(?:[-*]|(\d+)\.)\s+(.*)$/u);
    if (li) { flush(); out.push({ k: "li", text: li[2], ordered: !!li[1], n: Number(li[1] ?? 0) }); continue; }
    if (l.startsWith("|")) {
      flush();
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (!cells.every((c) => /^:?-+:?$/u.test(c))) rows.push(cells);
        i++;
      }
      i--;
      out.push({ k: "table", rows });
      continue;
    }
    para.push(l);
  }
  flush();
  return out;
}

/** Inline: **bold**, *italic*, [[word]]. */
function Inline({ text, size: fs, color, bold }: { text: string; size: number; color: string; bold?: boolean }) {
  const { fonts } = useTheme();
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[\[[^\]]+\]\])/u).filter(Boolean);
  return (
    <Text style={{ fontSize: fs, color, fontFamily: bold ? fonts.uiBold : fonts.ui, lineHeight: fs * 1.6 }}>
      {parts.map((p, i) => {
        if (p.startsWith("**")) return <Text key={i} style={{ fontFamily: fonts.uiBold }}>{p.slice(2, -2)}</Text>;
        if (p.startsWith("[[")) return <WordRef key={i} word={p.slice(2, -2).split("|")[0]} />;
        if (p.startsWith("*")) return <Text key={i} style={{ fontStyle: "italic" }}>{p.slice(1, -1)}</Text>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </Text>
  );
}

/** In-memory cache for WordRef lookups across lesson renders */
const WORD_CACHE = new Map<string, Promise<Awaited<ReturnType<typeof getWordByText>>>>();

/** A dictionary word inside lesson text: Ge'ez + its short Amharic meaning; tap → word page. */
function WordRef({ word }: { word: string }) {
  const db = useSQLiteContext();
  const { c, fonts, size } = useTheme();
  const [w, setW] = useState<Awaited<ReturnType<typeof getWordByText>>>(null);
  useEffect(() => {
    let p = WORD_CACHE.get(word);
    if (!p) {
      p = getWordByText(db, word);
      WORD_CACHE.set(word, p);
    }
    void p.then(setW);
  }, [db, word]);
  return (
    <Text onPress={() => w && router.push(`/word/${w.id}`)} accessibilityRole="link" style={{ color: c.accent }}>
      <Text style={{ fontFamily: fonts.geez, fontSize: size.geez, textDecorationLine: "underline" }}>{word}</Text>
      {w?.meaning_am ? <Text style={{ color: c.muted, fontSize: size.body }}>{` (${shortMeaning(w.meaning_am, 4)})`}</Text> : null}
    </Text>
  );
}

function Box({ children }: { children: ReactNode }) {
  const { c, radius } = useTheme();
  return <View style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 10, gap: 6 }}>{children}</View>;
}

/** Attested forms (Kidane Wold Kifle) of one or more verbs: {{forms:ቆመ,ወለደ}}. */
function FormsBox({ verbs }: { verbs: string[] }) {
  const db = useSQLiteContext();
  const t = useT();
  const { c, fonts, size } = useTheme();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof attestedForms>>[]>([]);
  useEffect(() => { void Promise.all(verbs.map((v) => attestedForms(db, v))).then(setRows); }, [db, verbs.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const cell = (x: string | null | undefined, w: number) => (
    <View style={{ width: w }}>
      <Text style={{ fontFamily: fonts.geez, fontSize: size.geez, color: c.ink }}>{x ?? "–"}</Text>
      <Text style={{ fontSize: size.caption, color: c.muted }}>{x ? transliterate(x) : ""}</Text>
    </View>
  );
  return (
    <Box>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {["mood.perfect", "mood.imperfect", "mood.jussive"].map((k) => (
          <Text key={k} style={{ width: 104, fontFamily: fonts.uiBold, fontSize: size.caption, color: c.muted }}>{t(k)}</Text>
        ))}
      </View>
      {rows.map((r, i) => r ? (
        <View key={i} style={{ flexDirection: "row", gap: 8 }}>{cell(r.headword_gez, 104)}{cell(r.imperfect, 104)}{cell(r.jussive, 104)}</View>
      ) : null)}
      <Text style={{ fontSize: size.caption, color: c.muted, fontFamily: fonts.ui }}>{t("learn.attestedBy")}</Text>
    </Box>
  );
}

/** Vocabulary table: {{words:ቤት,ማይ}}. Meanings come from the dictionary, never from the lesson. */
function WordsBox({ words }: { words: string[] }) {
  const db = useSQLiteContext();
  const { c, fonts, size } = useTheme();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof getWordByText>>[]>([]);
  useEffect(() => { void Promise.all(words.map((w) => getWordByText(db, w))).then(setRows); }, [db, words.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Box>
      {rows.map((r, i) => r ? (
        <Text key={i} onPress={() => router.push(`/word/${r.id}`)} accessibilityRole="link"
          style={{ fontFamily: fonts.ui, fontSize: size.body, color: c.ink }}>
          <Text style={{ fontFamily: fonts.geez, fontSize: size.geez, color: c.accent }}>{r.headword_gez}</Text>
          {`  ${transliterate(r.headword_gez)}  ·  ${r.meaning_am ? shortMeaning(r.meaning_am, 5) : "…"}`}
        </Text>
      ) : null)}
    </Box>
  );
}

function Directive({ name, arg, lex }: { name: string; arg: string; lex: Lexicon | null }) {
  const db = useSQLiteContext();
  const t = useT();
  const { c, fonts, size } = useTheme();
  const [verse, setVerse] = useState<Awaited<ReturnType<typeof getVerse>>>(null);
  const ref = arg.match(/^(\w+)\s+(\d+):(\d+)$/u);
  useEffect(() => {
    if ((name === "verse" || name === "interlinear") && ref) void getVerse(db, ref[1], Number(ref[2]), Number(ref[3])).then(setVerse);
  }, [db, name, arg]); // eslint-disable-line react-hooks/exhaustive-deps

  if (name === "forms") return <FormsBox verbs={arg.split(",").map((x) => x.trim()).filter(Boolean)} />;
  if (name === "words") return <WordsBox words={arg.split(",").map((x) => x.trim()).filter(Boolean)} />;
  if (name === "fidel") {
    const row = parse(arg)?.row;
    if (row === undefined) return null;
    const letters = Array.from({ length: 8 }, (_, o) => compose(row, o)).filter((x): x is string => !!x);
    return (
      <Box>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {letters.map((l, o) => (
            <View key={l} style={{ alignItems: "center", minWidth: 40 }}>
              <Text style={{ fontFamily: fonts.geez, fontSize: size.geezLarge, color: c.ink }}>{l}</Text>
              <Text style={{ fontSize: size.caption, color: c.muted }}>{transliterate(l)}</Text>
              <Text style={{ fontSize: 10, color: c.muted, fontFamily: fonts.ui }}>{t(`learn.order.${o}`)}</Text>
            </View>
          ))}
        </View>
      </Box>
    );
  }
  if (name === "conj") {
    const [verb, mood = "perfect"] = arg.split(":");
    const entry = lex?.lookup(verb).find((e) => e.verbType) ?? null;
    const lab = entry ? parseStemLabels(entry.verbType)[0] : null;
    const rad = entry && lab ? radicalsForEntry(entry, lab.stem) : null;
    const own = entry && lab ? radicalsForEntry({ ...entry, rootHeadword: null }, lab.stem) !== null : false;
    const p = entry && lab && rad ? conjugate({ headword: own ? entry.headword : undefined, radicals: rad, stem: lab.stem, type: lab.type }) : null;
    if (p && mood === "infinitive") {
      return (
        <Box>
          <Text style={{ fontFamily: fonts.uiBold, color: c.muted, fontSize: size.caption }}>{`${verb} · ${t("mood.infinitive")}`}</Text>
          {(p.infinitive ?? []).map((f) => (
            <View key={f} style={{ flexDirection: "row", gap: 12, alignItems: "baseline" }}>
              <Text style={{ fontFamily: fonts.geez, fontSize: size.geez, color: c.ink }}>{f}</Text>
              <Text style={{ fontSize: size.caption, color: c.muted }}>{transliterate(f)}</Text>
            </View>
          ))}
        </Box>
      );
    }
    const tab = p ? (p as unknown as Record<string, Record<string, string | null> | undefined>)[mood] : undefined;
    if (!tab) return lex ? <Box><Text style={{ color: c.muted }}>{t("word.conjugationNone")}</Text></Box> : null;
    const persons = mood === "imperative" ? IMPERATIVE_PERSONS : PERSONS;
    return (
      <Box>
        <Text style={{ fontFamily: fonts.uiBold, color: c.muted, fontSize: size.caption }}>{`${verb} · ${t(`mood.${mood}`)}`}</Text>
        {persons.map((per) => (
          <View key={per} style={{ flexDirection: "row", gap: 12, alignItems: "baseline" }}>
            <Text style={{ width: 96, fontFamily: fonts.ui, color: c.muted, fontSize: size.body }}>{t(`person.${per}`)}</Text>
            <Text style={{ fontFamily: fonts.geez, fontSize: size.geez, color: c.ink }}>{tab[per] ?? "–"}</Text>
            <Text style={{ fontSize: size.caption, color: c.muted }}>{tab[per] ? transliterate(tab[per]!) : ""}</Text>
          </View>
        ))}
      </Box>
    );
  }
  if (name === "nouns") {
    const forms = nounForms(arg);
    return (
      <Box>
        <Text style={{ fontFamily: fonts.geez, fontSize: size.geezLarge, color: c.ink }}>{arg}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {(Object.entries(forms) as [NounForm, string][]).map(([k, v]) => (
            <View key={k} style={{ minWidth: 96 }}>
              <Text style={{ fontFamily: fonts.geez, fontSize: size.geez, color: c.ink }}>{v}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>{t(`nounForm.${k}`)}</Text>
            </View>
          ))}
        </View>
      </Box>
    );
  }
  if (name === "analyze") {
    const a = lex ? analyze(arg, lex)[0] : null;
    return (
      <Box>
        <Text style={{ fontFamily: fonts.geez, fontSize: size.geezLarge, color: c.ink }}>{arg}</Text>
        {a ? (
          <>
            <Text style={{ fontFamily: fonts.ui, fontSize: size.body, color: c.ink }}>
              {[...a.proclitics.map((p) => `${p}‑`), a.lemma.headword, ...a.enclitics.map((e) => `‑${e}`)].join(" + ")}
            </Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>{grammarTag(a, t)}</Text>
          </>
        ) : <Text style={{ color: c.muted }}>{t("translate.unknownWord")}</Text>}
      </Box>
    );
  }
  if ((name === "verse" || name === "interlinear") && verse) {
    return (
      <Box>
        <Pill tone="accent" text={verseLabel(t, verse)} />
        {name === "interlinear" && lex ? <Interlinear text={verse.text_gez} lex={lex} /> : (
          <Text style={{ fontFamily: fonts.geez, fontSize: size.geez, color: c.ink, lineHeight: size.geez * 1.5 }}>{verse.text_gez}</Text>
        )}
        {verse.am ? <Text style={{ fontFamily: fonts.ui, fontSize: size.body, color: c.ink }}>{verse.am}</Text> : null}
        {verse.am && !verse.reviewed ? <Pill text={t("common.ocrUnreviewed")} /> : null}
      </Box>
    );
  }
  return null;
}

export function LessonBody({ md, lex }: { md: string; lex: Lexicon | null }) {
  const { c, size, fonts, radius } = useTheme();
  const blocks = parseMarkdown(md);
  return (
    <View style={{ gap: 12 }}>
      {blocks.map((b, i) => {
        switch (b.k) {
          case "h":
            return <Text key={i} accessibilityRole="header" style={{ fontFamily: fonts.uiBold, color: c.ink, fontSize: b.level <= 2 ? size.title : size.body + 2 }}>{b.text}</Text>;
          case "p":
            return <Inline key={i} text={b.text} size={size.body + 1} color={c.ink} />;
          case "li":
            return (
              <View key={i} style={{ flexDirection: "row", gap: 8, paddingLeft: 4 }}>
                <Text style={{ color: c.accent, fontSize: size.body + 1, fontFamily: fonts.uiBold }}>{b.ordered ? `${b.n}.` : "•"}</Text>
                <View style={{ flex: 1 }}><Inline text={b.text} size={size.body + 1} color={c.ink} /></View>
              </View>
            );
          case "table":
            return (
              <View key={i} style={{ borderWidth: 1, borderColor: c.line, borderRadius: radius.md, overflow: "hidden" }}>
                {b.rows.map((r, ri) => (
                  <View key={ri} style={{ flexDirection: "row", backgroundColor: ri === 0 ? c.surfaceAlt : "transparent",
                    borderTopWidth: ri ? 1 : 0, borderTopColor: c.line }}>
                    {r.map((cell, ci) => (
                      <View key={ci} style={{ flex: 1, padding: 8 }}>
                        <Inline text={cell} size={/[ሀ-፿]/u.test(cell) && ci === 0 ? size.geez - 2 : size.body} color={c.ink} bold={ri === 0} />
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            );
          case "dir":
            return <Directive key={i} name={b.name} arg={b.arg} lex={lex} />;
        }
        return null;
      })}
    </View>
  );
}
