/**
 * PathDecoration: Places our lion cub mascot (Anbessie) in the empty space
 * opposite the S-curve, alternating sides, cheering on the learner.
 */
import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import { Anbessie, type Mood } from "../Anbessie";

interface PathDecorationProps {
  side: "left" | "right";
  mascotMood: Mood;
  say: string;
}

export const PathDecoration = memo(function PathDecoration({
  side,
  mascotMood,
  say,
}: PathDecorationProps) {
  return (
    <View style={[styles.container, side === "right" ? styles.right : styles.left]}>
      <View style={styles.mascotWrapper}>
        <Anbessie size={90} mood={mascotMood} say={say} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    height: 100,
    width: "100%",
    justifyContent: "center",
    zIndex: 1,
  },
  mascotWrapper: {
    maxWidth: 150,
  },
  left: {
    alignItems: "flex-start",
    paddingLeft: 24,
  },
  right: {
    alignItems: "flex-end",
    paddingRight: 24,
  },
});
