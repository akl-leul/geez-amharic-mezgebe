import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { Stack } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Code2, ExternalLink, Mail, MessageCircle, Phone, ShieldCheck } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Anbessie } from "../src/components/Anbessie";
import { Body, Card, Label, Screen, Title } from "../src/components/ui";
import { getMeta, getSources, type SourceRow } from "../src/db/content";
import { useT } from "../src/i18n";
import { useTheme } from "../src/theme/tokens";

/** Licences that require a visible credit, in a readable form. */
const LICENCE: Record<string, string> = {
  "CC-BY-NC-SA-4.0": "CC BY-NC-SA 4.0", "CC-BY-SA-4.0": "CC BY-SA 4.0", "public-domain": "Public domain",
  "noncommercial-with-notice": "Non-commercial, with notice", "owner-accepted-unlicensed": "No licence stated", "rule-engine": "Habil",
};
/** Open-source software the app is built with (licences as published by each project). */
const SOFTWARE: [string, string][] = [
  ["Tesseract OCR / tesseract.js", "Apache-2.0"], ["Abyssinica SIL font", "SIL Open Font License 1.1"],
  ["Noto Sans Ethiopic font", "SIL Open Font License 1.1"], ["Lucide icons", "ISC"], ["Expo, React Native, React", "MIT"],
];

/**
 * About: purpose, credits for every data source (read from the dictionary itself, so it always matches what ships),
 * the collection licence notice, software credits, and the privacy statement the app stores require.
 */
export default function About() {
  const db = useSQLiteContext();
  const t = useT();
  const { c, fonts, size } = useTheme();
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [built, setBuilt] = useState("");
  useEffect(() => {
    void getSources(db).then(setSources);
    void getMeta(db).then((m) => {
      setBuilt(m.find((x) => x.key === "built_at")?.value?.slice(0, 10) ?? "");
    });
  }, [db]);
  return (
    <Screen>
      <Stack.Screen options={{ title: t("about.title") }} />
      <Anbessie size={120} mood="wave" />
      <Card>
        <Title>ሐብል Habil</Title>
        <Body>{t("about.purpose")}</Body>
        <Body muted>{`${t("about.version")} ${Constants.expoConfig?.version ?? ""} · ${t("about.data")} ${built}`}</Body>
      </Card>

      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Code2 size={20} color={c.accent} />
          <Title>{t("about.developerTitle")}</Title>
        </View>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: size.body + 1, color: c.ink, marginTop: 4 }}>
          {t("about.developerName")}
        </Text>
        <Text style={{ fontFamily: fonts.ui, fontSize: size.caption + 1, color: c.ink, lineHeight: (size.caption + 1) * 1.55 }}>
          {t("about.developerBio")}
        </Text>

        <View style={{ gap: 8, paddingTop: 10, marginTop: 6, borderTopWidth: 1, borderTopColor: c.line }}>
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL("tel:+251963889227")}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
            <Phone size={16} color={c.accent} />
            <Text style={{ fontFamily: fonts.uiBold, fontSize: size.caption + 1, color: c.accent }}>
              +251 963 889 227
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL("https://t.me/Leul_et")}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
            <MessageCircle size={16} color={c.accent} />
            <Text style={{ fontFamily: fonts.uiBold, fontSize: size.caption + 1, color: c.accent }}>
              @Leul_et
            </Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>
              (Telegram)
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL("mailto:leul.a.kassahun@gmail.com")}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
            <Mail size={16} color={c.accent} />
            <Text style={{ fontFamily: fonts.uiBold, fontSize: size.caption + 1, color: c.accent }}>
              leul.a.kassahun@gmail.com
            </Text>
          </Pressable>
        </View>
      </Card>

      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ShieldCheck size={20} color={c.ok} />
          <Title>{t("about.privacyTitle")}</Title>
        </View>
        <Body>{t("about.privacy")}</Body>
      </Card>

      <Card>
        <Title>{t("about.sources")}</Title>
        <Body muted>{t("about.collection")}</Body>
        {sources.map((s) => (
          <View key={s.id} style={{ gap: 2, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.line }}>
            <Text style={{ fontFamily: fonts.uiBold, fontSize: size.body, color: c.ink }}>{s.name}</Text>
            <Label>{LICENCE[s.license] ?? s.license}</Label>
            {s.attribution ? <Body muted>{s.attribution}</Body> : null}
            {s.url ? (
              <Pressable accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync(s.url!)}
                style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40 }}>
                <ExternalLink size={14} color={c.accent} />
                <Text numberOfLines={1} style={{ flex: 1, color: c.accent, fontFamily: fonts.ui, fontSize: size.caption }}>{s.url}</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </Card>

      <Card>
        <Title>{t("about.software")}</Title>
        {SOFTWARE.map(([name, lic]) => <Body key={name}>{`${name} · ${lic}`}</Body>)}
        <Body muted>{t("about.mascot")}</Body>
      </Card>

      <Card>
        <Title>{t("about.nonCommercialTitle")}</Title>
        <Body>{t("about.nonCommercial")}</Body>
      </Card>
    </Screen>
  );
}
