import { Stack, useLocalSearchParams } from "expo-router";
import { GAMES, type GameId } from "../../src/games/Games";
import { useT } from "../../src/i18n";

export default function KidGame() {
  const { game, r } = useLocalSearchParams<{ game: string; r?: string }>();
  const t = useT();
  const id = (game in GAMES ? game : "fidel") as GameId;
  const Game = GAMES[id];
  return (
    <>
      <Stack.Screen options={{ title: t(`games.${id}`) }} />
      <Game key={r ?? "0"} />
    </>
  );
}
