/**
 * LearnPath: Winding lesson path with round 3D buttons arranged in an S-curve.
 * Implements:
 * - FlashList virtualization
 * - Sticky unit banners
 * - Popover for node details & actions
 * - Floating "Jump to current lesson" button
 * - Auto-scroll to current node
 */
import { ArrowDown, Flame, Sparkles } from "lucide-react-native";
import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import {
  computePathRows,
  type CourseLesson,
  type PathNodeData,
  type PathRow,
  type UnitInfo,
} from "../../learn/pathLayout";
import { useSettings } from "../../store/settings";
import { useTheme } from "../../theme/tokens";
import { NodePopover } from "./NodePopover";
import { PathNode } from "./PathNode";
import { UnitBanner } from "./UnitBanner";
import { UnitDivider } from "./UnitDivider";

interface LearnPathProps {
  lessons: CourseLesson[];
  units: UnitInfo[];
  progress: Record<string, number>;
  stats: { streak: number; xp: number; level: number };
  unlockAll: boolean;
}

export const LearnPath = memo(function LearnPath({
  lessons,
  units,
  progress,
  stats,
  unlockAll,
}: LearnPathProps) {
  const { width } = useWindowDimensions();
  const lang = useSettings((s) => s.lang);
  const { c, fonts } = useTheme();

  const listRef = useRef<any>(null);

  // Popover state
  const [selectedNode, setSelectedNode] = useState<PathNodeData | null>(null);
  const [popoverVisible, setPopoverVisible] = useState(false);

  // Floating jump button state
  const [showJumpBtn, setShowJumpBtn] = useState(false);

  // Dynamic S-curve amplitude scaled to device width (approx 45-55dp)
  const amplitude = useMemo(() => Math.min(54, width * 0.14), [width]);

  // Compute virtualized path rows
  const { rows, currentNodeSlug } = useMemo(
    () => computePathRows(lessons, units, progress, unlockAll, amplitude),
    [lessons, units, progress, unlockAll, amplitude]
  );

  // Find index of current node for auto-scrolling
  const currentNodeIndex = useMemo(() => {
    if (!currentNodeSlug) return 0;
    return rows.findIndex((r) => r.type === "node" && r.node.slug === currentNodeSlug);
  }, [rows, currentNodeSlug]);

  // Auto-scroll on mount so current node is in view (approx upper third)
  useEffect(() => {
    if (currentNodeIndex > 0 && listRef.current) {
      const timer = setTimeout(() => {
        listRef.current?.scrollToIndex({
          index: Math.max(0, currentNodeIndex - 1),
          animated: true,
        });
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [currentNodeIndex]);

  const handleNodePress = useCallback((node: PathNodeData) => {
    setSelectedNode(node);
    setPopoverVisible(true);
  }, []);

  const handlePopoverAction = useCallback((slug: string) => {
    setPopoverVisible(false);
    router.push({ pathname: "/learn/[slug]", params: { slug } });
  }, []);

  const handleJumpToCurrent = useCallback(() => {
    if (currentNodeIndex >= 0 && listRef.current) {
      listRef.current.scrollToIndex({
        index: Math.max(0, currentNodeIndex - 1),
        animated: true,
      });
      setShowJumpBtn(false);
    }
  }, [currentNodeIndex]);

  const handleScroll = useCallback(
    (event: { nativeEvent: { contentOffset: { y: number } } }) => {
      const scrollY = event.nativeEvent.contentOffset.y;
      // Show jump button if user scrolled more than 450dp away from top
      setShowJumpBtn(scrollY > 450);
    },
    []
  );

  const renderItem = useCallback(
    ({ item }: { item: PathRow }) => {
      switch (item.type) {
        case "unitBanner":
          return (
            <UnitBanner
              unit={item.unit}
              title_am={item.title_am}
              title_en={item.title_en}
              completedCount={item.completedCount}
              totalCount={item.totalCount}
              palette={item.palette}
            />
          );
        case "node":
          return <PathNode node={item.node} onPress={handleNodePress} />;
        case "divider":
          return (
            <UnitDivider
              nextUnitTitle_am={item.nextUnitTitle_am}
              nextUnitTitle_en={item.nextUnitTitle_en}
            />
          );
        default:
          return null;
      }
    },
    [handleNodePress]
  );

  const getItemType = useCallback((item: PathRow) => item.type, []);
  const keyExtractor = useCallback((item: PathRow, index: number) => {
    switch (item.type) {
      case "node":
        return `node-${item.node.slug}`;
      case "unitBanner":
        return `banner-${item.unit}`;
      case "divider":
        return `divider-${index}`;
    }
  }, []);

  return (
    <View style={styles.container}>
      {/* Top Header Bar */}
      <View style={[styles.topBar, { backgroundColor: c.surface, borderBottomColor: c.line }]}>
        <View style={styles.statGroup}>
          <Flame size={20} color="#F97316" fill={stats.streak ? "#F97316" : "transparent"} />
          <Text style={[styles.statValue, { color: "#C2410C", fontFamily: fonts.uiBold }]}>
            {stats.streak}
          </Text>
        </View>

        <View style={styles.statGroup}>
          <Sparkles size={20} color="#EAB308" />
          <Text style={[styles.statValue, { color: "#A16207", fontFamily: fonts.uiBold }]}>
            {stats.xp} XP
          </Text>
        </View>

        <View style={styles.statGroup}>
          <View style={styles.levelBadge}>
            <Text style={[styles.levelText, { fontFamily: fonts.uiBold }]}>
              {stats.level}
            </Text>
          </View>
          <Text style={[styles.statValue, { color: c.muted, fontFamily: fonts.uiBold }]}>
            {lang === "am" ? "ደረጃ" : "Lvl"}
          </Text>
        </View>
      </View>

      {/* 60 FPS Winding Path FlashList */}
      <FlashList
        ref={listRef}
        data={rows}
        renderItem={renderItem}
        getItemType={getItemType}
        keyExtractor={keyExtractor}
        onScroll={handleScroll}
        scrollEventThrottle={32}
        contentContainerStyle={{ paddingBottom: 80 }}
        showsVerticalScrollIndicator={false}
      />

      {/* Floating Jump to Current Lesson Button */}
      {showJumpBtn ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Jump to current lesson"
          onPress={handleJumpToCurrent}
          style={[styles.jumpBtn, { backgroundColor: c.accent }]}>
          <ArrowDown size={18} color="#FFFFFF" />
          <Text style={[styles.jumpBtnText, { fontFamily: fonts.uiBold }]}>
            {lang === "am" ? "ወደ ወቅታዊው ሂድ" : "JUMP TO CURRENT"}
          </Text>
        </Pressable>
      ) : null}

      {/* Popover on Node Tap */}
      <NodePopover
        node={selectedNode}
        visible={popoverVisible}
        onClose={() => setPopoverVisible(false)}
        onAction={handlePopoverAction}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: "relative",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 10,
    borderBottomWidth: 1,
    zIndex: 10,
  },
  statGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statValue: {
    fontSize: 15,
  },
  levelBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#854CE6",
    alignItems: "center",
    justifyContent: "center",
  },
  levelText: {
    color: "#FFFFFF",
    fontSize: 12,
  },
  jumpBtn: {
    position: "absolute",
    bottom: 24,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 20,
  },
  jumpBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    letterSpacing: 0.5,
  },
});
