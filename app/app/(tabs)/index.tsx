import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { LearnPath } from "../../src/components/learn/LearnPath";
import { Screen } from "../../src/components/ui";
import { getCourse, getUnits } from "../../src/db/content";
import { getLessonProgress, getStats, kvGet } from "../../src/db/user";

type Course = Awaited<ReturnType<typeof getCourse>>;
type Units = Awaited<ReturnType<typeof getUnits>>;

export default function Learn() {
  const db = useSQLiteContext();

  const [course, setCourse] = useState<Course>([]);
  const [units, setUnits] = useState<Units>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [stats, setStats] = useState({ xp: 0, level: 1, streak: 0 });
  const [unlockAll, setUnlockAll] = useState(false);

  useFocusEffect(
    useCallback(() => {
      // First-time welcome gate
      void kvGet("welcome_completed").then((done) => {
        if (done !== "1") {
          router.replace("/welcome");
        }
      });

      // Load all data concurrently
      void Promise.all([
        getCourse(db).then(setCourse),
        getUnits(db).then(setUnits),
        getLessonProgress().then(setProgress),
        getStats().then(setStats),
        kvGet("unlock_all").then((v) => setUnlockAll(v === "1")),
      ]);
    }, [db])
  );

  return (
    <Screen scroll={false} style={{ paddingHorizontal: 0 }}>
      <View style={{ flex: 1 }}>
        <LearnPath
          lessons={course}
          units={units}
          progress={progress}
          stats={stats}
          unlockAll={unlockAll}
        />
      </View>
    </Screen>
  );
}
