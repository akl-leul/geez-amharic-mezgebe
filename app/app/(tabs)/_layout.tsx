import { Tabs } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useT } from "../../src/i18n";
import { useTheme } from "../../src/theme/tokens";

/** Five tabs (Android's limit). Learn (the course) comes first; camera scanning lives inside the Translator tab; Settings & Reference is 5th. */
const TABS: { name: string; label: string; icon: SymbolViewProps["name"] }[] = [
  { name: "index", label: "tabs.learn", icon: { ios: "graduationcap.fill", android: "school", web: "school" } },
  { name: "dictionary", label: "tabs.dictionary", icon: { ios: "book.fill", android: "menu_book", web: "menu_book" } },
  { name: "translate", label: "tabs.translate", icon: { ios: "character.bubble.fill", android: "translate", web: "translate" } },
  { name: "games", label: "tabs.practice", icon: { ios: "gamecontroller.fill", android: "sports_esports", web: "sports_esports" } },
  { name: "settings", label: "tabs.settings", icon: { ios: "gearshape.fill", android: "settings", web: "settings" } },
];

export default function TabLayout() {
  const { c, fonts } = useTheme();
  const t = useT();
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: c.accent, tabBarInactiveTintColor: c.muted,
      tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line },
      tabBarLabelStyle: { fontFamily: fonts.ui, fontSize: 12 },
    }}>
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{
          title: t(tab.label),
          tabBarIcon: ({ color }) => <SymbolView name={tab.icon} tintColor={color} size={24} />,
        }} />
      ))}
    </Tabs>
  );
}
