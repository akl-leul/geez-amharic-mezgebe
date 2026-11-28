/**
 * PathNode: Individual 3D raised circular lesson button on the winding path.
 * Features:
 * - 74dp diameter with 3D tactile base offset (spring press effect via Reanimated)
 * - Light haptic feedback (expo-haptics)
 * - Animated bouncing "ጀምር / START" tooltip on active node
 * - Circular SVG progress ring on current node
 * - Shake animation on tapping a locked node
 */
import * as Haptics from "expo-haptics";
import { BookOpen, Check, Lock, Star, Trophy } from "lucide-react-native";
import React, { memo, useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type { PathNodeData } from "../../learn/pathLayout";
import { useFeedback } from "../../feedback/feedback";
import { useSettings } from "../../store/settings";
import { useTheme } from "../../theme/tokens";
import { Anbessie, type Mood } from "../Anbessie";
import { ProgressRing } from "./ProgressRing";

interface PathNodeProps {
  node: PathNodeData;
  onPress: (node: PathNodeData) => void;
}

const NODE_SIZE = 74;
const BASE_OFFSET = 6;

export const PathNode = memo(function PathNode({ node, onPress }: PathNodeProps) {
  const lang = useSettings((s) => s.lang);
  const { fonts } = useTheme();
  const feedback = useFeedback();

  // Interactive state for the mascot when tapped
  const [mascotMood, setMascotMood] = React.useState<Mood | null>(null);
  const [mascotSay, setMascotSay] = React.useState<string>("");
  const mascotTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (mascotTimeoutRef.current) clearTimeout(mascotTimeoutRef.current);
    };
  }, []);

  const handleMascotInteract = useCallback(() => {
    if (mascotTimeoutRef.current) clearTimeout(mascotTimeoutRef.current);
    // Alternate between roaring, laughing, standing & cheering
    const interactions: { mood: Mood; sound: "roar" | "laugh" | "celebrate"; am: string; en: string }[] = [
      { mood: "roar", sound: "roar", am: "ግሣፅ! ግዕዝ ቀላል ነው!", en: "Roar! Ge'ez is fun!" },
      { mood: "laugh", sound: "laugh", am: "ሀሀሀ! በጣም ጎበዝ ነህ!", en: "Hahaha! You are doing great!" },
      { mood: "cheer", sound: "celebrate", am: "ድንቅ ነው! እንቀጥል!", en: "Awesome! Let's keep going!" },
      { mood: "celebrate", sound: "roar", am: "እኔ አንበሴ ነኝ!", en: "I am Anbessie the Lion!" },
    ];
    const picked = interactions[Math.floor(Math.random() * interactions.length)];
    setMascotMood(picked.mood);
    setMascotSay(lang === "am" ? picked.am : picked.en);
    feedback(picked.sound);

    mascotTimeoutRef.current = setTimeout(() => {
      setMascotMood(null);
      setMascotSay("");
    }, 3800);
  }, [feedback, lang]);

  // Animation shared values
  const translateY = useSharedValue(0);
  const shakeX = useSharedValue(0);
  const bounceY = useSharedValue(0);

  // Bouncing tooltip for current node
  React.useEffect(() => {
    if (node.state === "current") {
      bounceY.value = withRepeat(
        withSequence(
          withTiming(-6, { duration: 450 }),
          withTiming(0, { duration: 450 })
        ),
        -1,
        true
      );
    }
  }, [bounceY, node.state]);

  const tooltipAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bounceY.value }],
  }));

  const nodeAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { translateX: shakeX.value }],
  }));

  const handlePressIn = useCallback(() => {
    translateY.value = withTiming(BASE_OFFSET, { duration: 80 });
  }, [translateY]);

  const handlePressOut = useCallback(() => {
    translateY.value = withSpring(0, { damping: 12, stiffness: 200 });
  }, [translateY]);

  const handlePress = useCallback(() => {
    if (node.state === "locked") {
      // Trigger subtle haptic and shake
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      shakeX.value = withSequence(
        withTiming(-8, { duration: 50 }),
        withTiming(8, { duration: 50 }),
        withTiming(-6, { duration: 50 }),
        withTiming(6, { duration: 50 }),
        withTiming(0, { duration: 50 })
      );
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress(node);
  }, [node, onPress, shakeX]);

  const isCompleted = node.state === "completed";
  const isCurrent = node.state === "current";
  const isLocked = node.state === "locked";

  // Color scheme based on state
  let topColor = node.palette.primary;
  let baseColor = node.palette.dark;
  let iconColor = "#FFFFFF";

  if (isLocked) {
    topColor = "#E5E7EB";
    baseColor = "#D1D5DB";
    iconColor = "#9CA3AF";
  } else if (isCurrent) {
    topColor = node.palette.primary;
    baseColor = node.palette.dark;
    iconColor = "#FFFFFF";
  }

  // Accessibility label
  const stateLabel = isCompleted ? "completed" : isCurrent ? "current" : "locked";
  const accessibilityLabel = `${node.title_am}, ${node.title_en}, ${stateLabel}`;

  return (
    <View style={[styles.container, { transform: [{ translateX: node.xOffset }] }]}>
      {/* Bouncing START Tooltip */}
      {isCurrent ? (
        <Animated.View style={[styles.tooltipContainer, tooltipAnimStyle]}>
          <View style={[styles.tooltipBubble, { backgroundColor: node.palette.accent }]}>
            <Text style={[styles.tooltipText, { fontFamily: fonts.uiBold }]}>
              {lang === "am" ? "ጀምር • START" : "START"}
            </Text>
          </View>
          <View style={[styles.tooltipArrow, { borderTopColor: node.palette.accent }]} />
        </Animated.View>
      ) : null}

      {/* 3D Button Container with Centered Progress Ring */}
      <View style={styles.buttonFrame}>
        {/* Progress Ring for Active Node perfectly concentric with button */}
        {isCurrent ? (
          <View style={styles.progressRingWrapper} pointerEvents="none">
            <ProgressRing
              size={NODE_SIZE + 16}
              strokeWidth={5}
              progress={node.progressRatio}
              color={node.palette.primary}
              trackColor="rgba(0,0,0,0.06)"
            />
          </View>
        ) : null}

        {/* Darker 3D Base Circle */}
        <View
          style={[
            styles.baseCircle,
            {
              backgroundColor: baseColor,
              top: BASE_OFFSET,
            },
          ]}
        />

        {/* Tactile Raised Top Circle */}
        <Animated.View style={[styles.topCircleWrapper, nodeAnimStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            onPress={handlePress}
            style={[styles.topCircle, { backgroundColor: topColor }]}>
            {isCompleted ? (
              <Check size={36} color={iconColor} strokeWidth={3.5} />
            ) : isCurrent ? (
              node.kind === "trophy" ? (
                <Trophy size={32} color={iconColor} />
              ) : node.kind === "reading" ? (
                <BookOpen size={30} color={iconColor} />
              ) : (
                <Star size={34} color={iconColor} fill="#FFFFFF" />
              )
            ) : (
              <Lock size={28} color={iconColor} strokeWidth={2.5} />
            )}
          </Pressable>
        </Animated.View>
        {/* Interactive Mascot Placed Beside Node in the Open Spacious Area */}
        {node.mascot ? (
          <View
            style={[
              styles.sideMascotContainer,
              node.mascot.side === "left"
                ? { right: NODE_SIZE + 10 }
                : { left: NODE_SIZE + 10 },
            ]}>
            <Anbessie
              size={108}
              mood={mascotMood ?? node.mascot.mascotMood}
              say={mascotSay || (lang === "am" ? node.mascot.say_am : node.mascot.say_en)}
              onPress={handleMascotInteract}
            />
          </View>
        ) : null}
      </View>

      {/* Stars Under Completed Node */}
      {isCompleted ? (
        <View style={styles.starsRow}>
          {Array.from({ length: 3 }).map((_, sIdx) => (
            <Star
              key={sIdx}
              size={13}
              color={sIdx < node.stars ? "#EAB308" : "#E5E7EB"}
              fill={sIdx < node.stars ? "#EAB308" : "#E5E7EB"}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    height: 116,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    position: "relative",
  },
  sideMascotContainer: {
    position: "absolute",
    top: -36,
    width: 154,
    alignItems: "center",
    zIndex: 15,
    marginLeft: 10,
  },
  buttonFrame: {
    width: NODE_SIZE,
    height: NODE_SIZE + BASE_OFFSET,
    position: "relative",
  },
  baseCircle: {
    position: "absolute",
    width: NODE_SIZE,
    height: NODE_SIZE,
    borderRadius: NODE_SIZE / 2,
  },
  topCircleWrapper: {
    position: "absolute",
    width: NODE_SIZE,
    height: NODE_SIZE,
  },
  topCircle: {
    width: NODE_SIZE,
    height: NODE_SIZE,
    borderRadius: NODE_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },
  progressRingWrapper: {
    position: "absolute",
    top: -(16 / 2),
    left: -(16 / 2),
    zIndex: 1,
  },
  tooltipContainer: {
    position: "absolute",
    top: -38,
    alignItems: "center",
    zIndex: 10,
  },
  tooltipBubble: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 4,
  },
  tooltipText: {
    color: "#FFFFFF",
    fontSize: 12,
    letterSpacing: 0.5,
  },
  tooltipArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
  },
  starsRow: {
    flexDirection: "row",
    gap: 3,
    marginTop: 6,
  },
});
