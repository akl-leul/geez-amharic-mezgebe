import { AbyssinicaSIL_400Regular } from "@expo-google-fonts/abyssinica-sil";
import { NotoSansEthiopic_400Regular, NotoSansEthiopic_700Bold } from "@expo-google-fonts/noto-sans-ethiopic";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { deleteDatabaseAsync, importDatabaseFromAssetAsync, openDatabaseAsync, SQLiteProvider } from "expo-sqlite";
import { Suspense, useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import "react-native-reanimated";
import { Anbessie } from "../src/components/Anbessie";
import { Button } from "../src/components/ui";
import { userDb } from "../src/db/user";
import { useT } from "../src/i18n";
import { useTheme } from "../src/theme/tokens";

export { ErrorBoundary } from "expo-router";
export const unstable_settings = { anchor: "(tabs)" };

SplashScreen.preventAutoHideAsync();

/** Bump with every shipped content DB, so the bundled copy replaces the one already on the device. */
const CONTENT_DB = "mezgebe-2.0.0.db";
/** Earlier content DBs: deleted at start-up so old copies (40–70 MB each) do not fill the device. Add the old name
 *  here whenever CONTENT_DB is bumped. */
const OLD_CONTENT_DBS = ["mezgebe-1.0.0.db", "mezgebe-1.1.0.db", "mezgebe-1.2.0.db", "mezgebe-1.3.0.db", "mezgebe-1.3.1.db",
  "mezgebe-1.3.2.db", "mezgebe-1.4.0.db", "mezgebe-1.4.1.db", "mezgebe-1.5.0.db", "mezgebe-1.5.1.db", "mezgebe-1.6.0.db", "mezgebe-1.7.0.db", "mezgebe-1.7.1.db", "mezgebe-1.7.2.db"];

async function removeOldContentDbs() {
  for (const name of OLD_CONTENT_DBS) {
    try { await deleteDatabaseAsync(name); } catch { /* not on this device */ }
  }
}

const CONTENT_ASSET = require("../assets/db/mezgebe.db");

/** Make sure the content DB on the device is a complete copy. An interrupted first copy can leave an empty file under
 *  the current name, and the provider never replaces an existing file; so check for the dictionary table and
 *  re-import the bundled DB when it is missing. */
async function ensureContentDb(log: (m: string) => void = () => undefined) {
  try {
    const db = await openDatabaseAsync(CONTENT_DB);
    const ok = await db.getFirstAsync("SELECT 1 AS x FROM lemmas LIMIT 1").then(() => true, () => false);
    await db.closeAsync();
    if (ok) {
      log("dictionary already on the device");
      // Clean up old DBs in background without delaying startup
      setTimeout(() => {
        void removeOldContentDbs();
      }, 1000);
      return;
    }
  } catch { /* fall through and re-import */ }

  // Clean old DBs before importing the big one
  await removeOldContentDbs();
  try { await deleteDatabaseAsync(CONTENT_DB); } catch { /* nothing to delete */ }
  log("copying the dictionary onto the device (first start)");
  await importDatabaseFromAssetAsync(CONTENT_DB, { assetId: CONTENT_ASSET, forceOverwrite: true });
  log("dictionary copied");
}

type Startup = "preparing" | "ready" | { error: string };

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ AbyssinicaSIL_400Regular, NotoSansEthiopic_400Regular, NotoSansEthiopic_700Bold });
  const [startup, setStartup] = useState<Startup>("preparing");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    // Check dictionary and open user DB concurrently for maximum speed
    let alive = true;
    const t0 = Date.now();
    const log = (m: string) => console.log(`[startup ${Date.now() - t0} ms] ${m}`);
    (async () => {
      log("starting initialization");
      await Promise.all([
        ensureContentDb(log),
        userDb(),
      ]);
      log("ready");
      if (alive) setStartup("ready");
    })().catch((e: unknown) => {
      log(`failed: ${String((e as Error)?.message ?? e)}`);
      if (alive) setStartup({ error: String((e as Error)?.message ?? e) });
    });
    return () => { alive = false; };
  }, [attempt]);
  useEffect(() => { if (fontError) throw fontError; }, [fontError]);
  useEffect(() => { if (fontsLoaded) void SplashScreen.hideAsync(); }, [fontsLoaded]);
  if (!fontsLoaded) return null;
  if (startup !== "ready") {
    return <Preparing error={typeof startup === "object" ? startup.error : null}
      onRetry={() => { setStartup("preparing"); setAttempt((n) => n + 1); }} />;
  }
  return (
    <Suspense fallback={<Loading />}>
      <SQLiteProvider databaseName={CONTENT_DB} assetSource={{ assetId: CONTENT_ASSET }} useSuspense>
        <Nav />
      </SQLiteProvider>
    </Suspense>
  );
}

/** First start: the dictionary (≈70 MB) is copied onto the device, which can take a minute. Say so, with Anbessie. */
function Preparing({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  const { c, fonts } = useTheme();
  const t = useT();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24, backgroundColor: c.bg }}>
      <Anbessie size={150} mood={error ? "sad" : "think"} say={error ? t("startup.failed") : t("startup.preparing")} />
      {error ? (
        <>
          <Text selectable style={{ color: c.bad, fontFamily: fonts.ui, textAlign: "center" }}>{error}</Text>
          <Button title={t("startup.retry")} onPress={onRetry} />
        </>
      ) : (
        <>
          <ActivityIndicator color={c.accent} />
          <Text style={{ color: c.muted, fontFamily: fonts.ui, textAlign: "center" }}>{t("startup.firstTime")}</Text>
        </>
      )}
    </View>
  );
}

function Loading() {
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator /></View>;
}

function Nav() {
  const { c, dark, fonts } = useTheme();
  const t = useT();
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, background: c.bg, card: c.surface, text: c.ink, primary: c.accent, border: c.line } }}>
      <Stack screenOptions={{ headerTitleStyle: { fontFamily: fonts.uiBold }, headerBackTitle: t("common.back") }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="learn/[slug]" options={{ title: "" }} />
        <Stack.Screen name="word/[id]" options={{ title: "" }} />
        <Stack.Screen name="psalms/[n]" options={{ title: t("reader.title") }} />
        <Stack.Screen name="settings" options={{ title: t("settings.title") }} />
        <Stack.Screen name="grammar" options={{ title: t("reference.title") }} />
        <Stack.Screen name="lists" options={{ title: t("lists.title") }} />
        <Stack.Screen name="kids/[game]" options={{ title: "" }} />
        <Stack.Screen name="parent" options={{ title: t("parent.title") }} />
        <Stack.Screen name="mascot" options={{ title: "" }} />
        <Stack.Screen name="about" options={{ title: "" }} />
      </Stack>
    </ThemeProvider>
  );
}
