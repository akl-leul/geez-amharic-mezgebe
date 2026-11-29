import { ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Languages,
} from "lucide-react-native";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Anbessie, type Mood, type Outfit } from "./Anbessie";
import { useFeedback, useWelcomeVoice } from "../feedback/feedback";
import { useT } from "../i18n";
import { useSettings } from "../store/settings";
import { useTheme } from "../theme/tokens";

export interface WelcomeScreenProps {
  onFinish: () => void | Promise<void>;
  canDismiss?: boolean;
}

interface PageConfig {
  key: "page1" | "page2" | "page3" | "page4" | "page5";
  mood: Mood;
  outfit: Outfit;
  xp?: number;
  combo?: number;
  primaryColor: string;
  badgeBg: string;
  badgeBorder: string;
  lightGlow: string;
}

const PAGES: PageConfig[] = [
  {
    key: "page1",
    mood: "wave",
    outfit: "none",
    primaryColor: "#E87A1E", // warm sunny cub orange
    badgeBg: "#FFF3E0",
    badgeBorder: "#FFCC80",
    lightGlow: "#FFE8CC",
  },
  {
    key: "page2",
    mood: "happy",
    outfit: "scarf",
    primaryColor: "#2E7D32", // fresh vibrant school green
    badgeBg: "#E8F5E9",
    badgeBorder: "#A5D6A7",
    lightGlow: "#C8E6C9",
  },
  {
    key: "page3",
    mood: "think",
    outfit: "book",
    primaryColor: "#1565C0", // bright storybook blue
    badgeBg: "#E3F2FD",
    badgeBorder: "#90CAF9",
    lightGlow: "#BBDEFB",
  },
  {
    key: "page4",
    mood: "cheer",
    outfit: "crown",
    primaryColor: "#8E24AA", // magical royal crown purple
    badgeBg: "#F3E5F5",
    badgeBorder: "#CE93D8",
    lightGlow: "#E1BEE7",
  },
  {
    key: "page5",
    mood: "celebrate",
    outfit: "crown",
    xp: 100,
    combo: 3,
    primaryColor: "#E91E63", // festive celebration berry pink
    badgeBg: "#FCE4EC",
    badgeBorder: "#F48FB1",
    lightGlow: "#F8BBD0",
  },
];

export function WelcomeScreen({ onFinish }: WelcomeScreenProps) {
  const { c, fonts, radius, space, touch, size } = useTheme();
  const t = useT();
  const settings = useSettings();
  const feedback = useFeedback();
  const welcomeVoice = useWelcomeVoice();
  const { width } = useWindowDimensions();

  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  // Greet user on initial display
  useEffect(() => {
    welcomeVoice(0);
  }, [welcomeVoice]);

  const goToPage = useCallback((index: number) => {
    const target = Math.max(0, Math.min(index, PAGES.length - 1));
    scrollRef.current?.scrollTo({ x: target * width, animated: true });
    setCurrentIndex(target);
    welcomeVoice(target);
    if (target === PAGES.length - 1) {
      setTimeout(() => {
        feedback("celebrate");
      }, 1400);
    }
  }, [width, feedback, welcomeVoice]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const page = Math.round(offsetX / width);
    if (page !== currentIndex && page >= 0 && page < PAGES.length) {
      setCurrentIndex(page);
      welcomeVoice(page);
      if (page === PAGES.length - 1) {
        setTimeout(() => {
          feedback("celebrate");
        }, 1400);
      }
    }
  };

  const handleNext = () => {
    if (currentIndex < PAGES.length - 1) {
      goToPage(currentIndex + 1);
    } else {
      void onFinish();
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      goToPage(currentIndex - 1);
    }
  };

  const isLast = currentIndex === PAGES.length - 1;
  const currentPage = PAGES[currentIndex];

  return (
    <SafeAreaView edges={["top", "bottom", "left", "right"]} style={[styles.root, { backgroundColor: c.bg }]}>
      {/* Top Header Bar */}
      <View style={[styles.header, { paddingHorizontal: space.lg }]}>
        <View style={styles.langSelector}>
          <Languages size={20} color={currentPage.primaryColor} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Switch language"
            onPress={() => settings.set({ lang: settings.lang === "am" ? "en" : "am" })}
            style={[
              styles.langChip,
              {
                borderColor: currentPage.primaryColor,
                backgroundColor: currentPage.badgeBg,
              },
            ]}>
            <Text style={{ fontFamily: fonts.uiBold, fontSize: 13, color: currentPage.primaryColor }}>
              {settings.lang === "am" ? "English" : "አማርኛ"}
            </Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("welcome.skip")}
          onPress={() => void onFinish()}
          style={({ pressed }) => [
            styles.skipButton,
            { minHeight: touch.min, opacity: pressed ? 0.7 : 1 },
          ]}>
          <Text style={{ fontFamily: fonts.uiBold, fontSize: size.body, color: isLast ? "transparent" : c.muted }}>
            {isLast ? "" : t("welcome.skip")}
          </Text>
        </Pressable>
      </View>

      {/* Pages Carousel */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        scrollEventThrottle={16}
        style={{ flex: 1 }}>
        {PAGES.map((page, idx) => {
          const isCurrent = idx === currentIndex;
          return (
            <View key={page.key} style={[styles.pageContainer, { width, paddingHorizontal: space.lg }]}>
              {/* Playful Mascot Area with Soft Glow Backdrop */}
              <View style={styles.mascotWrapper}>
                <View
                  style={[
                    styles.glowCircle,
                    {
                      backgroundColor: page.lightGlow,
                      width: Math.min(220, width * 0.55),
                      height: Math.min(220, width * 0.55),
                    },
                  ]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(`welcome.${page.key}.say`)}
                  onPress={() => welcomeVoice(idx)}>
                  <Anbessie
                    size={Math.min(195, width * 0.5)}
                    mood={isCurrent ? page.mood : "idle"}
                    outfit={page.outfit}
                    say={t(`welcome.${page.key}.say`)}
                    xp={isCurrent ? page.xp : undefined}
                    combo={isCurrent ? page.combo : undefined}
                  />
                </Pressable>
              </View>

              {/* Plain, Clean & Playful Content Area */}
              <View style={[styles.contentSection, { gap: space.md, paddingHorizontal: space.sm }]}>
                {/* Title (No icons, bright, child-friendly color) */}
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.pageTitle,
                    {
                      color: page.primaryColor,
                      fontFamily: fonts.uiBold,
                      fontSize: (size.title ?? 20) + 4,
                    },
                  ]}>
                  {t(`welcome.${page.key}.title`)}
                </Text>

                {/* Subtitle */}
                <Text
                  style={[
                    styles.pageSubtitle,
                    {
                      color: c.ink,
                      fontFamily: fonts.ui,
                      fontSize: size.body,
                      lineHeight: size.body * 1.55,
                    },
                  ]}>
                  {t(`welcome.${page.key}.subtitle`)}
                </Text>

                {/* Badges / Highlights for pages */}
                {page.key === "page1" ? (
                  <View style={{ marginTop: space.sm, gap: space.xs, alignItems: "center" }}>
                    <Text style={{ color: c.muted, fontFamily: fonts.uiBold, fontSize: size.caption }}>
                      {t("welcome.page1.chooseLanguage")}
                    </Text>
                    <View style={styles.badgeRow}>
                      <Pressable
                        onPress={() => settings.set({ lang: "am" })}
                        style={[
                          styles.playfulChip,
                          {
                            backgroundColor: settings.lang === "am" ? page.primaryColor : page.badgeBg,
                            borderColor: page.primaryColor,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.chipText,
                            {
                              color: settings.lang === "am" ? "#FFFFFF" : page.primaryColor,
                              fontFamily: fonts.uiBold,
                            },
                          ]}>
                          አማርኛ (Amharic)
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => settings.set({ lang: "en" })}
                        style={[
                          styles.playfulChip,
                          {
                            backgroundColor: settings.lang === "en" ? page.primaryColor : page.badgeBg,
                            borderColor: page.primaryColor,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.chipText,
                            {
                              color: settings.lang === "en" ? "#FFFFFF" : page.primaryColor,
                              fontFamily: fonts.uiBold,
                            },
                          ]}>
                          English
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={[styles.badgeRow, { marginTop: space.xs }]}>
                    {[1, 2, 3].map((num) => (
                      <View
                        key={num}
                        style={[
                          styles.playfulBadge,
                          {
                            backgroundColor: page.badgeBg,
                            borderColor: page.badgeBorder,
                          },
                        ]}>
                        <View style={[styles.badgeDot, { backgroundColor: page.primaryColor }]} />
                        <Text
                          style={[
                            styles.badgeText,
                            { color: page.primaryColor, fontFamily: fonts.uiBold, fontSize: size.caption + 1 },
                          ]}>
                          {t(`welcome.${page.key}.badge${num}`)}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Bottom Footer Controls */}
      <View style={[styles.footer, { paddingHorizontal: space.lg, paddingBottom: space.lg }]}>
        {/* Colorful Pagination Indicator Dots */}
        <View style={styles.dotsContainer}>
          {PAGES.map((p, i) => {
            const active = i === currentIndex;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`Go to page ${i + 1}`}
                onPress={() => goToPage(i)}
                style={[
                  styles.dot,
                  {
                    backgroundColor: active ? currentPage.primaryColor : c.line,
                    width: active ? 28 : 9,
                    height: 9,
                    borderRadius: radius.pill,
                  },
                ]}
              />
            );
          })}
        </View>

        {/* Action Buttons with Kid-Friendly Touch Targets */}
        <View style={styles.buttonRow}>
          {currentIndex > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.back")}
              onPress={handleBack}
              style={({ pressed }) => [
                styles.navBtn,
                styles.backBtn,
                {
                  minHeight: touch.kid,
                  borderRadius: radius.pill,
                  borderColor: c.line,
                  backgroundColor: c.surface,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}>
              <ChevronLeft size={22} color={c.ink} />
              <Text style={{ color: c.ink, fontFamily: fonts.uiBold, fontSize: size.body }}>
                {t("common.back")}
              </Text>
            </Pressable>
          ) : (
            <View style={{ flex: 1 }} />
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isLast ? t("welcome.getStarted") : t("common.next")}
            onPress={handleNext}
            style={({ pressed }) => [
              styles.navBtn,
              styles.nextBtn,
              {
                minHeight: touch.kid,
                borderRadius: radius.pill,
                backgroundColor: currentPage.primaryColor,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <Text style={{ color: "#FFFFFF", fontFamily: fonts.uiBold, fontSize: size.body + 1 }}>
              {isLast ? t("welcome.getStarted") : t("common.next")}
            </Text>
            {isLast ? (
              <CheckCircle2 size={22} color="#FFFFFF" />
            ) : (
              <ChevronRight size={22} color="#FFFFFF" />
            )}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
    paddingBottom: 4,
  },
  langSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  langChip: {
    borderWidth: 1.5,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  skipButton: {
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  pageContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  mascotWrapper: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    minHeight: 220,
  },
  glowCircle: {
    position: "absolute",
    borderRadius: 999,
    opacity: 0.65,
  },
  contentSection: {
    width: "100%",
    alignItems: "center",
  },
  pageTitle: {
    textAlign: "center",
    letterSpacing: -0.2,
  },
  pageSubtitle: {
    marginTop: 2,
    maxWidth: 340,
    textAlign: "center",
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  playfulBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  badgeText: {},
  playfulChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  chipText: {
    fontSize: 14,
  },
  footer: {
    gap: 16,
  },
  dotsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 4,
  },
  dot: {
    transitionProperty: "width, backgroundColor",
    transitionDuration: "250ms",
  },
  buttonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  navBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  backBtn: {
    borderWidth: 1.5,
  },
  nextBtn: {},
});
