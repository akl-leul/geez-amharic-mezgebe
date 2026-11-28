/**
 * Interlinear view: every Ge'ez word with transliteration, dictionary form, grammar and meaning stacked under it.
 * The core "help me read this book" feature. Tapping a word opens its dictionary entry.
 */
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { analyze, tokenize, transliterate, type Analysis, type Lexicon } from "../engine";
import { useT } from "../i18n";
import { useTheme } from "../theme/tokens";

export function grammarTag(a: Analysis, t: (k: string) => string): string {
  const parts: string[] = [];
  for (const p of a.proclitics) parts.push(`${p}- ${t(`clitic.${p}`)}`);
  if (a.verb) {
    const stem = a.verb.label.split(",")[0];
    parts.push([t(`stem.${stem}`), t(`mood.${a.verb.mood}`), a.verb.person ? t(`person.${a.verb.person}`) : null].filter(Boolean).join(" · "));
    if (a.objectSuffix) parts.push(`+${a.objectSuffix}`);
  } else if (a.noun) {
    parts.push(t(`nounForm.${a.noun}`));
  } else {
    parts.push(t(`pos.${a.lemma.pos ?? "unknown"}`));
  }
  for (const e of a.enclitics) parts.push(`-${e} ${t(`clitic.${e}`)}`);
  return parts.join("  ");
}

export function Interlinear({ text, lex }: { text: string; lex: Lexicon }) {
  const { c, fonts, size, radius } = useTheme();
  const t = useT();
  const words = tokenize(text);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {words.map((w, i) => {
        const a = analyze(w, lex)[0];
        return (
          <Pressable key={`${i}-${w}`} disabled={!a} onPress={() => a && router.push(`/word/${a.lemma.id}`)}
            accessibilityRole={a ? "button" : undefined}
            accessibilityLabel={`${w}${a ? ", " + a.lemma.headword : ", " + t("translate.unknownWord")}`}
            style={({ pressed }) => ({
              minWidth: 72, maxWidth: 180, padding: 8, borderRadius: radius.md, gap: 2,
              backgroundColor: pressed ? c.accentSoft : a ? c.surface : c.badSoft, borderWidth: 1, borderColor: c.line,
            })}>
            <Text style={{ fontFamily: fonts.geez, fontSize: size.geez, color: c.ink }}>{w}</Text>
            <Text style={{ fontSize: size.caption, color: c.muted, fontStyle: "italic" }}>{transliterate(w)}</Text>
            {a ? (
              <>
                <Text style={{ fontFamily: fonts.geez, fontSize: size.body, color: c.accent }}>{a.lemma.headword}</Text>
                <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>{grammarTag(a, t)}</Text>
                {a.lemma.gloss ? (
                  <Text numberOfLines={2} style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.ink }}>
                    {a.lemma.glossLang === "la" ? `${t("common.latin")}: ` : ""}{a.lemma.gloss}
                  </Text>
                ) : null}
              </>
            ) : (
              <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.bad }}>{t("translate.unknownWord")}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
