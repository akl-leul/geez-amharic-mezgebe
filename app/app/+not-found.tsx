import { router } from "expo-router";
import { Body, Button, Screen } from "../src/components/ui";
import { useT } from "../src/i18n";

export default function NotFound() {
  const t = useT();
  return (
    <Screen>
      <Body>{t("common.noResults")}</Body>
      <Button title={t("tabs.home")} onPress={() => router.replace("/")} />
    </Screen>
  );
}
