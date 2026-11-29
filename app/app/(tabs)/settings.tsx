import {
  BookOpen,
  ChevronRight,
  Code2,
  Flame,
  Globe,
  Heart,
  Info,
  Mail,
  MessageCircle,
  Palette,
  Phone,
  Scroll,
  Settings as SettingsIcon,
  Shirt,
  Sparkles,
  Volume2,
  X,
} from "lucide-react-native";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useEffect, useState } from "react";
import { Image, Linking, Modal, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Anbessie, type Outfit } from "../../src/components/Anbessie";
import { ConjugationTable } from "../../src/components/ConjugationTable";
import { FidelChart } from "../../src/components/FidelChart";
import { Body, Button, Card, Chip, Geez, Pill, Row, Screen, Title } from "../../src/components/ui";
import { getLexicon, getMeta, SCHEMA_VERSION } from "../../src/db/content";
import { getStats, kvGet, XP_PER_LEVEL } from "../../src/db/user";
import { hasAmharicVoice, useFeedback } from "../../src/feedback/feedback";
import { useT } from "../../src/i18n";
import { useSettings } from "../../src/store/settings";
import { useTheme } from "../../src/theme/tokens";
import { isStrongEntry, searchKey, type LexEntry } from "../../src/engine";

type SectionTab = "settings" | "reference";
const EXAMPLES = ["ቀተለ", "ገብረ", "ቀደሰ", "ባረከ"];

export default function SettingsTab() {
  const db = useSQLiteContext();
  const t = useT();
  const { c, fonts, size, radius, space } = useTheme();
  const s = useSettings();
  const feedback = useFeedback();

  const [activeTab, setActiveTab] = useState<SectionTab>("settings");
  const [stats, setStats] = useState({ xp: 0, level: 1, streak: 0, games: 0, learned: 0 });
  const [outfit, setOutfit] = useState<Outfit>("none");
  const [amVoice, setAmVoice] = useState<boolean | null>(null);
  const [meta, setMeta] = useState<Record<string, string>>({});
  const [showDevModal, setShowDevModal] = useState(false);

  // Reference / Grammar state
  const [verbs, setVerbs] = useState<LexEntry[]>([]);
  const [q, setQ] = useState("ቀተለ");
  const [sel, setSel] = useState<LexEntry | null>(null);

  useFocusEffect(
    useCallback(() => {
      void getStats().then(setStats);
      void kvGet("outfit").then((o) => setOutfit((o as Outfit) ?? "none"));
      void hasAmharicVoice().then(setAmVoice);
      void getMeta(db).then((m) => setMeta(Object.fromEntries(m.map((r) => [r.key, r.value]))));
    }, [db])
  );

  useEffect(() => {
    if (activeTab === "reference" && verbs.length === 0) {
      void getLexicon(db).then((lex) => {
        const strong = lex.entries.filter((e) => e.verbType && isStrongEntry(e));
        setVerbs(strong);
        setSel(strong.find((e) => e.headword === "ቀተለ") ?? strong[0] ?? null);
      });
    }
  }, [activeTab, verbs.length, db]);

  const key = searchKey(q);
  const matches = q ? verbs.filter((v) => searchKey(v.headword).startsWith(key)).slice(0, 10) : [];
  const levelProgress = ((stats.xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100;

  const toggleSwitch = (key: "showTranslit" | "highContrast" | "sound" | "voice", val: boolean) => {
    s.set({ [key]: val });
    if ((key === "sound" || key === "voice") && val) {
      feedback("correct");
    }
  };

  const sw = (label: string, value: boolean, key: "showTranslit" | "highContrast" | "sound" | "voice") => (
    <View style={[styles.prefRow, { borderColor: c.line }]}>
      <Body style={{ fontFamily: fonts.uiBold }}>{label}</Body>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={(v) => toggleSwitch(key, v)}
        trackColor={{ true: c.accent, false: c.line }}
        thumbColor={value ? "#FFFFFF" : c.surface}
      />
    </View>
  );

  return (
    <Screen>
      {/* Playful Learner Profile Header Card */}
      <View
        style={[
          styles.profileBanner,
          {
            backgroundColor: c.accentSoft,
            borderColor: c.accent,
            borderRadius: radius.lg,
            padding: space.lg,
          },
        ]}>
        <View style={styles.profileInfo}>
          <View style={styles.badgeLine}>
            <Pill tone="accent" text={`${t("home.level", { n: stats.level })}`} />
            <Pill tone="gold" text={`${t("home.xp", { n: stats.xp })}`} />
            {stats.streak ? <Pill icon={Flame} tone="warn" text={t("home.streak", { n: stats.streak })} /> : null}
          </View>

          <Text style={[styles.profileTitle, { color: c.ink, fontFamily: fonts.uiBold, fontSize: size.title }]}>
            {s.lang === "am" ? "የተማሪ መገለጫ" : "Learner Profile"}
          </Text>

          {/* XP Progress Bar */}
          <View style={{ gap: 4, width: "100%", marginTop: 4 }}>
            <View style={[styles.xpBarTrack, { backgroundColor: c.line, borderRadius: radius.pill }]}>
              <View style={[styles.xpBarFill, { width: `${levelProgress}%`, backgroundColor: c.accent }]} />
            </View>
            <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>
              {`${stats.xp % XP_PER_LEVEL} / ${XP_PER_LEVEL} XP to Level ${stats.level + 1}`}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change Outfit"
          onPress={() => router.push("/mascot")}
          style={styles.avatarButton}>
          <Anbessie size={96} outfit={outfit} mood="happy" />
          <View style={[styles.wardrobeBadge, { backgroundColor: c.accent, borderRadius: radius.pill }]}>
            <Shirt size={14} color="#FFFFFF" />
          </View>
        </Pressable>
      </View>

      {/* Playful Segmented Tab Switcher */}
      <View style={[styles.segmentContainer, { backgroundColor: c.surfaceAlt, borderRadius: radius.pill, padding: 4 }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setActiveTab("settings")}
          style={[
            styles.segmentButton,
            {
              backgroundColor: activeTab === "settings" ? c.surface : "transparent",
              borderRadius: radius.pill,
              shadowColor: activeTab === "settings" ? "#000" : "transparent",
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: activeTab === "settings" ? 2 : 0,
            },
          ]}>
          <SettingsIcon size={18} color={activeTab === "settings" ? c.accent : c.muted} />
          <Text
            numberOfLines={1}
            style={{
              fontFamily: fonts.uiBold,
              fontSize: size.body,
              color: activeTab === "settings" ? c.accent : c.muted,
            }}>
            {s.lang === "am" ? "ማስተካከያ" : "Settings"}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => setActiveTab("reference")}
          style={[
            styles.segmentButton,
            {
              backgroundColor: activeTab === "reference" ? c.surface : "transparent",
              borderRadius: radius.pill,
              shadowColor: activeTab === "reference" ? "#000" : "transparent",
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: activeTab === "reference" ? 2 : 0,
            },
          ]}>
          <BookOpen size={18} color={activeTab === "reference" ? c.accent : c.muted} />
          <Text
            numberOfLines={1}
            style={{
              fontFamily: fonts.uiBold,
              fontSize: size.body,
              color: activeTab === "reference" ? c.accent : c.muted,
            }}>
            {s.lang === "am" ? "ማጣቀሻ" : "Reference"}
          </Text>
        </Pressable>
      </View>

      {/* TAB 1: SETTINGS & PREFERENCES */}
      {activeTab === "settings" ? (
        <View style={{ gap: space.md }}>
          {/* Language & Display */}
          <Card>
            <View style={styles.cardHeaderRow}>
              <Globe size={18} color={c.accent} />
              <Title style={{ fontSize: size.body + 2 }}>{t("settings.uiLanguage")}</Title>
            </View>
            <Row>
              <Chip text="አማርኛ" active={s.lang === "am"} onPress={() => s.set({ lang: "am" })} />
              <Chip text="English" active={s.lang === "en"} onPress={() => s.set({ lang: "en" })} />
            </Row>

            <View style={{ height: 1, backgroundColor: c.line, marginVertical: 4 }} />

            <View style={styles.cardHeaderRow}>
              <Palette size={18} color={c.accent} />
              <Title style={{ fontSize: size.body + 2 }}>{t("settings.fontSize")}</Title>
            </View>
            <Row>
              {[0.9, 1, 1.15, 1.3].map((f) => (
                <Chip
                  key={f}
                  text={`${Math.round(f * 100)}%`}
                  active={s.fontScale === f}
                  onPress={() => s.set({ fontScale: f })}
                />
              ))}
            </Row>

            {sw(t("settings.showTranslit"), s.showTranslit, "showTranslit")}
            {sw(t("settings.highContrast"), s.highContrast, "highContrast")}
          </Card>

          {/* Sound & Voice Encouragement */}
          <Card>
            <View style={styles.cardHeaderRow}>
              <Volume2 size={18} color={c.accent} />
              <Title style={{ fontSize: size.body + 2 }}>
                {s.lang === "am" ? "ድምፅና ንባብ" : "Sound & Speech"}
              </Title>
            </View>
            {sw(t("settings.sound"), s.sound, "sound")}
            {sw(t("settings.voice"), s.voice, "voice")}
            {s.voice && amVoice === false && s.lang === "am" ? (
              <Body muted style={{ fontSize: size.caption }}>{t("settings.noAmharicVoice")}</Body>
            ) : null}
          </Card>

          {/* Kids & Family Hub */}
          <Card>
            <View style={styles.cardHeaderRow}>
              <Image source={require("../../assets/mascot.png")} style={{ width: 18, height: 18 }} resizeMode="contain" />
              <Title style={{ fontSize: size.body + 2 }}>
                {s.lang === "am" ? "አንበሴና ልምምድ" : "Mascot & Family"}
              </Title>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/mascot")}
              style={[styles.menuItem, { borderColor: c.line }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.uiBold, color: c.ink, fontSize: size.body }}>
                  {s.lang === "am" ? "የአንበሴ አልባሳት" : "Anbessie's Wardrobe"}
                </Text>
                <Text style={{ fontFamily: fonts.ui, color: c.muted, fontSize: size.caption }}>
                  {s.lang === "am" ? "አልባሳትን ቀይርና ተመልከት" : "Preview moods, outfits & sound reactions"}
                </Text>
              </View>
              <ChevronRight size={20} color={c.muted} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/welcome")}
              style={[styles.menuItem, { borderColor: c.line }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.uiBold, color: c.ink, fontSize: size.body }}>
                  {t("welcome.replayWelcome")}
                </Text>
                <Text style={{ fontFamily: fonts.ui, color: c.muted, fontSize: size.caption }}>
                  {t("welcome.replayDesc")}
                </Text>
              </View>
              <ChevronRight size={20} color={c.muted} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/parent")}
              style={[styles.menuItem, { borderColor: c.line }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.uiBold, color: c.ink, fontSize: size.body }}>
                  {t("parent.title")}
                </Text>
                <Text style={{ fontFamily: fonts.ui, color: c.muted, fontSize: size.caption }}>
                  {s.lang === "am" ? "የትምህርት ክፍሎች መቆጣጠሪያ" : "Teacher controls & unlock all lessons"}
                </Text>
              </View>
              <ChevronRight size={20} color={c.muted} />
            </Pressable>
          </Card>

          {/* About & Privacy */}
          <Card>
            <View style={styles.cardHeaderRow}>
              <Info size={18} color={c.accent} />
              <Title style={{ fontSize: size.body + 2 }}>{t("about.title")}</Title>
            </View>

            {/* About Developer list item */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("about.developerTitle")}
              onPress={() => setShowDevModal(true)}
              style={[styles.menuItem, { borderColor: c.line }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.uiBold, color: c.ink, fontSize: size.body }}>
                  {t("about.developerTitle")}
                </Text>
                <Text style={{ fontFamily: fonts.ui, color: c.muted, fontSize: size.caption }}>
                  {t("about.developerName")}
                </Text>
              </View>
              <ChevronRight size={20} color={c.muted} />
            </Pressable>

            {/* About Habil & Licences list item */}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/about")}
              style={[styles.menuItem, { borderColor: c.line }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.uiBold, color: c.ink, fontSize: size.body }}>
                  {t("about.open")}
                </Text>
                <Text style={{ fontFamily: fonts.ui, color: c.muted, fontSize: size.caption }}>
                  {s.lang === "am" ? "የመረጃ ምንጮች፣ ፈቃዶችና ግላዊነት" : "Offline guarantee, licences and credits"}
                </Text>
              </View>
              <ChevronRight size={20} color={c.muted} />
            </Pressable>

            <Body muted style={{ fontSize: size.caption }}>
              {t("settings.schemaLine", {
                v: meta.version ?? "1.0.0",
                s: meta.schema_version ?? "?",
                e: SCHEMA_VERSION,
                d: meta.built_at ?? "",
              })}
            </Body>
          </Card>
        </View>
      ) : (
        /* TAB 2: REFERENCE & STUDY TOOLS (ማጣቀሻ) */
        <View style={{ gap: space.md }}>
          {/* Quick Study Navigation */}
          <Row wrap>
            <Button
              kind="ghost"
              icon={Scroll}
              title={t("reference.psalms")}
              onPress={() => router.push("/psalms/1")}
              style={{ flex: 1, minWidth: 140 }}
            />
            <Button
              kind="ghost"
              icon={Heart}
              title={t("reference.lists")}
              onPress={() => router.push("/lists")}
              style={{ flex: 1, minWidth: 140 }}
            />
          </Row>

          {/* Verb Conjugator Tool */}
          <Card>
            <Title>{t("grammar.conjugator")}</Title>
            <Row wrap>
              {EXAMPLES.map((e) => (
                <Chip
                  key={e}
                  geez
                  text={e}
                  active={sel?.headword === e}
                  onPress={() => {
                    setQ(e);
                    setSel(verbs.find((v) => v.headword === e) ?? null);
                  }}
                />
              ))}
            </Row>

            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t("grammar.pickVerb")}
              placeholderTextColor={c.muted}
              accessibilityLabel={t("grammar.pickVerb")}
              style={[
                styles.verbInput,
                {
                  borderColor: c.line,
                  borderRadius: radius.md,
                  fontFamily: fonts.geez,
                  fontSize: size.geez,
                  color: c.ink,
                  backgroundColor: c.surface,
                },
              ]}
            />

            <Row wrap>
              {matches.map((m) => (
                <Chip
                  key={m.id}
                  geez
                  text={m.headword}
                  active={sel?.id === m.id}
                  onPress={() => setSel(m)}
                />
              ))}
            </Row>

            {sel ? (
              <View style={{ gap: 8, marginTop: 8 }}>
                <Geez text={sel.headword} size="geezLarge" />
                <ConjugationTable entry={sel} />
              </View>
            ) : null}
          </Card>

          {/* Full Fidel Alphabet Chart */}
          <Card>
            <Title>{t("grammar.fidel")}</Title>
            <FidelChart />
          </Card>
        </View>
      )}

      {/* Developer Profile Popup Modal */}
      <Modal
        visible={showDevModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDevModal(false)}>
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowDevModal(false)}>
          <Pressable
            style={[
              styles.modalCard,
              {
                backgroundColor: c.surface,
                borderColor: c.line,
                borderRadius: radius.lg,
              },
            ]}
            onPress={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View
                  style={[
                    styles.devIconCircle,
                    { backgroundColor: c.surfaceAlt, borderColor: c.line },
                  ]}>
                  <Code2 size={20} color={c.accent} />
                </View>
                <View>
                  <Title style={{ fontSize: size.body + 3 }}>
                    {t("about.developerTitle")}
                  </Title>
                  <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>
                    ሐብል • Mezgebe Lead Developer
                  </Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() => setShowDevModal(false)}
                style={[styles.closeBtn, { backgroundColor: c.surfaceAlt }]}>
                <X size={18} color={c.ink} />
              </Pressable>
            </View>

            {/* Developer Details */}
            <View style={{ gap: 8, marginVertical: 14 }}>
              <Text
                style={{
                  fontFamily: fonts.uiBold,
                  fontSize: size.body + 2,
                  color: c.ink,
                }}>
                {t("about.developerName")}
              </Text>
              <Text
                style={{
                  fontFamily: fonts.ui,
                  fontSize: size.body - 1,
                  color: c.ink,
                  lineHeight: (size.body - 1) * 1.55,
                }}>
                {t("about.developerBio")}
              </Text>
            </View>

            {/* Direct Contact Links */}
            <View
              style={{
                gap: 10,
                paddingTop: 14,
                borderTopWidth: 1,
                borderTopColor: c.line,
              }}>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Call phone number"
                onPress={() => void Linking.openURL("tel:+251963889227")}
                style={({ pressed }) => [
                  styles.contactRow,
                  {
                    backgroundColor: c.surfaceAlt,
                    borderColor: c.line,
                    borderRadius: radius.pill,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}>
                <View style={[styles.contactIconWrap, { backgroundColor: "#E8F5E9" }]}>
                  <Phone size={16} color="#2E7D32" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.uiBold, fontSize: size.caption + 1, color: c.ink }}>
                    +251 963 889 227
                  </Text>
                  <Text style={{ fontFamily: fonts.ui, fontSize: size.caption - 1, color: c.muted }}>
                    {s.lang === "am" ? "የቀጥታ ስልክ ጥሪ" : "Direct Phone Call"}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Open Telegram profile"
                onPress={() => void Linking.openURL("https://t.me/Leul_et")}
                style={({ pressed }) => [
                  styles.contactRow,
                  {
                    backgroundColor: c.surfaceAlt,
                    borderColor: c.line,
                    borderRadius: radius.pill,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}>
                <View style={[styles.contactIconWrap, { backgroundColor: "#E3F2FD" }]}>
                  <MessageCircle size={16} color="#1565C0" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.uiBold, fontSize: size.caption + 1, color: c.ink }}>
                    @Leul_et
                  </Text>
                  <Text style={{ fontFamily: fonts.ui, fontSize: size.caption - 1, color: c.muted }}>
                    Telegram Channel & Chat
                  </Text>
                </View>
              </Pressable>

              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Send email"
                onPress={() => void Linking.openURL("mailto:leul.a.kassahun@gmail.com")}
                style={({ pressed }) => [
                  styles.contactRow,
                  {
                    backgroundColor: c.surfaceAlt,
                    borderColor: c.line,
                    borderRadius: radius.pill,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}>
                <View style={[styles.contactIconWrap, { backgroundColor: "#FFF3E0" }]}>
                  <Mail size={16} color="#E87A1E" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.uiBold, fontSize: size.caption + 1, color: c.ink }}>
                    leul.a.kassahun@gmail.com
                  </Text>
                  <Text style={{ fontFamily: fonts.ui, fontSize: size.caption - 1, color: c.muted }}>
                    {s.lang === "am" ? "ኢሜይል ላክ" : "Direct Email"}
                  </Text>
                </View>
              </Pressable>
            </View>

            {/* Close Button */}
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowDevModal(false)}
              style={({ pressed }) => [
                styles.modalDoneBtn,
                {
                  backgroundColor: c.accent,
                  borderRadius: radius.pill,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Text style={{ color: "#FFFFFF", fontFamily: fonts.uiBold, fontSize: size.body }}>
                {s.lang === "am" ? "ዝጋ" : "Close"}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileBanner: {
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  profileInfo: {
    flex: 1,
    gap: 6,
    paddingRight: 10,
  },
  badgeLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  profileTitle: {
    marginTop: 2,
  },
  xpBarTrack: {
    height: 8,
    width: "100%",
    overflow: "hidden",
  },
  xpBarFill: {
    height: "100%",
    borderRadius: 999,
  },
  avatarButton: {
    alignItems: "center",
    justifyContent: "center",
  },
  wardrobeBadge: {
    position: "absolute",
    bottom: -2,
    right: 6,
    padding: 5,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  segmentButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    overflow: "hidden",
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  prefRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    marginTop: 4,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  verbInput: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    padding: 22,
    borderWidth: 1.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 8,
    borderRadius: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  devIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  contactIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  modalDoneBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginTop: 16,
  },
});
