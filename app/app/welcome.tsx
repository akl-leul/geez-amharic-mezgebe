import { router, Stack } from "expo-router";
import { useCallback } from "react";
import { WelcomeScreen } from "../src/components/WelcomeScreen";
import { kvSet } from "../src/db/user";

export default function WelcomeRoute() {
  const handleFinish = useCallback(async () => {
    try {
      await kvSet("welcome_completed", "1");
    } catch {
      // db write error should not prevent proceeding
    }
    router.replace("/(tabs)");
  }, []);

  return (
    <>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <WelcomeScreen onFinish={handleFinish} />
    </>
  );
}
