/**
 * NodePopover: Interactive speech-bubble popover card pointing to a tapped lesson node.
 */
import { BookOpen, CheckCircle, Lock, Play, RotateCcw, Sparkles, Star, Trophy, X } from "lucide-react-native";
import React, { memo } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { PathNodeData } from "../../learn/pathLayout";
import { useSettings } from "../../store/settings";
import { useTheme } from "../../theme/tokens";
import { Button } from "../ui";

interface NodePopoverProps {
  node: PathNodeData | null;
  visible: boolean;
  onClose: () => void;
  onAction: (slug: string) => void;
}

export const NodePopover = memo(function NodePopover({
  node,
  visible,
  onClose,
  onAction,
}: NodePopoverProps) {
  const lang = useSettings((s) => s.lang);
  const { c, fonts, radius } = useTheme();

  if (!node) return null;

  const isCompleted = node.state === "completed";
  const isLocked = node.state === "locked";
  const isCurrent = node.state === "current";

  const actionTitle = isCompleted
    ? (lang === "am" ? "ድገም • REVIEW" : "REVIEW")
    : isLocked
    ? (lang === "am" ? "የቀደመውን ጨርስ" : "FINISH PREVIOUS FIRST")
    : (lang === "am" ? "ጀምር • START" : "START");

  const actionIcon = isCompleted ? RotateCcw : isCurrent ? Play : undefined;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.card,
            {
              backgroundColor: c.surface,
              borderRadius: radius.lg,
              borderTopColor: node.palette.primary,
            },
          ]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                {node.kind === "reading" ? (
                  <BookOpen size={16} color={node.palette.primary} />
                ) : node.kind === "trophy" ? (
                  <Trophy size={16} color="#EAB308" />
                ) : (
                  <CheckCircle size={16} color={node.palette.primary} />
                )}
                <Text style={[styles.sub, { color: node.palette.primary, fontFamily: fonts.uiBold }]}>
                  {lang === "en"
                    ? `UNIT ${node.unit} • LESSON ${node.indexInUnit + 1} OF ${node.totalInUnit}`
                    : `ክፍል ${node.unit} • ትምህርት ${node.indexInUnit + 1} ከ ${node.totalInUnit}`}
                </Text>
              </View>

              <Text style={[styles.title, { color: c.ink, fontFamily: fonts.uiBold }]}>
                {node.title_am}
              </Text>
              {lang === "en" || node.title_en ? (
                <Text style={[styles.titleEn, { color: c.muted, fontFamily: fonts.ui }]}>
                  {node.title_en}
                </Text>
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: c.surfaceAlt }]}>
              <X size={18} color={c.ink} />
            </Pressable>
          </View>

          {/* Stars / Reward Indicator */}
          <View style={styles.statusRow}>
            {isCompleted ? (
              <View style={[styles.badge, { backgroundColor: "#FEF9C3", flexDirection: "row", alignItems: "center", gap: 6 }]}>
                <View style={{ flexDirection: "row", gap: 2 }}>
                  {Array.from({ length: Math.max(1, node.stars) }).map((_, i) => (
                    <Star key={i} size={15} color="#CA8A04" fill="#CA8A04" />
                  ))}
                </View>
                <Text style={{ fontSize: 13, color: "#854D0E", fontFamily: fonts.uiBold }}>
                  {lang === "am" ? "ኮከቦች ተገኝተዋል" : "Stars Earned"}
                </Text>
              </View>
            ) : isCurrent ? (
              <View style={[styles.badge, { backgroundColor: node.palette.light, flexDirection: "row", alignItems: "center", gap: 6 }]}>
                <Sparkles size={15} color={node.palette.dark} />
                <Text style={{ fontSize: 13, color: node.palette.dark, fontFamily: fonts.uiBold }}>
                  +10 XP • {lang === "am" ? "የአሁኑ ትምህርት" : "Current Lesson"}
                </Text>
              </View>
            ) : (
              <View style={[styles.badge, { backgroundColor: "#F3F4F6", flexDirection: "row", alignItems: "center", gap: 6 }]}>
                <Lock size={15} color="#6B7280" />
                <Text style={{ fontSize: 13, color: "#6B7280", fontFamily: fonts.uiBold }}>
                  {lang === "am" ? "የተቆለፈ" : "Locked"}
                </Text>
              </View>
            )}
          </View>

          {/* Action Button */}
          <Button
            kid
            disabled={isLocked}
            kind={isLocked ? "ghost" : "primary"}
            title={actionTitle}
            icon={actionIcon}
            onPress={() => {
              onClose();
              if (!isLocked) onAction(node.slug);
            }}
            style={{ width: "100%", marginTop: 8 }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
    padding: 16,
    paddingBottom: 28,
  },
  card: {
    padding: 22,
    borderTopWidth: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  sub: {
    fontSize: 12,
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 20,
    marginTop: 2,
  },
  titleEn: {
    fontSize: 15,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  statusRow: {
    flexDirection: "row",
    marginVertical: 12,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
});
