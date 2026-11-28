/**
 * Path layout calculation helper for Mezgebe's winding lesson trail.
 * Computes S-curve zig-zag offsets, unit grouping, row item types for FlashList virtualization.
 */
import type { LessonRow } from "../db/content";

export type CourseLesson = Pick<LessonRow, "slug" | "unit" | "order" | "title_am" | "title_en" | "status">;

export interface UnitInfo {
  unit: number;
  part: number;
  title_am: string;
  title_en: string;
  part_am?: string;
  part_en?: string;
}

export interface UnitPalette {
  primary: string;
  dark: string;
  light: string;
  glow: string;
  accent: string;
}

// High-contrast vibrant palettes as selected
export const UNIT_PALETTES: UnitPalette[] = [
  { primary: "#58CC02", dark: "#46A302", light: "#D7FFB8", glow: "#89E219", accent: "#FFC800" }, // Electric Green
  { primary: "#1CB0F6", dark: "#1899D6", light: "#DDF4FF", glow: "#70D5FF", accent: "#FF4B4B" }, // Vivid Blue
  { primary: "#FF9600", dark: "#E08400", light: "#FFF0D6", glow: "#FFB03A", accent: "#58CC02" }, // Bright Orange
  { primary: "#FF4B4B", dark: "#EA2B2B", light: "#FFE3E3", glow: "#FF7878", accent: "#FFC800" }, // Hot Coral
  { primary: "#854CE6", dark: "#6F32D2", light: "#EDE4FF", glow: "#AC7FF4", accent: "#1CB0F6" }, // Deep Indigo / Violet
  { primary: "#2B70C9", dark: "#1F5499", light: "#D9E8FC", glow: "#5898ED", accent: "#FF9600" }, // Royal Blue
];

export type NodeKind = "normal" | "reading" | "game" | "trophy";
export type NodeState = "completed" | "current" | "locked";

export interface PathNodeData {
  slug: string;
  title_am: string;
  title_en: string;
  unit: number;
  order: number;
  kind: NodeKind;
  state: NodeState;
  stars: number;
  progressRatio: number; // 0 to 1 for progress ring
  xOffset: number;
  unitIndex: number;
  indexInUnit: number;
  totalInUnit: number;
  palette: UnitPalette;
  mascot?: {
    side: "left" | "right";
    mascotMood: "happy" | "wave" | "think" | "cheer";
    say_am: string;
    say_en: string;
  };
}

export type PathRow =
  | { type: "unitBanner"; unit: number; title_am: string; title_en: string; completedCount: number; totalCount: number; palette: UnitPalette }
  | { type: "node"; node: PathNodeData }
  | { type: "divider"; nextUnitTitle_am: string; nextUnitTitle_en: string };

/**
 * Gentle S-curve zig-zag offsets:
 * [0, 1, 1.5, 1, 0, -1, -1.5, -1] * amplitude
 * Center -> Right -> Center -> Left -> Center...
 */
export const S_CURVE_FACTORS = [0, 1.0, 1.5, 1.0, 0, -1.0, -1.5, -1.0];

export function computePathRows(
  lessons: CourseLesson[],
  units: UnitInfo[],
  progress: Record<string, number>,
  unlockAll: boolean,
  amplitude = 52
): { rows: PathRow[]; currentNodeSlug: string | null } {
  const rows: PathRow[] = [];

  // Group lessons by chapter/unit. If adjacent units only have 1-2 lessons, group them into chapter clusters (4-7 lessons)
  const unitMap = new Map<number, CourseLesson[]>();
  for (const l of lessons) {
    const u = l.unit || 1;
    if (!unitMap.has(u)) unitMap.set(u, []);
    unitMap.get(u)!.push(l);
  }

  // Clustered units so every section has a satisfying winding path (at least 4-7 lessons)
  interface Cluster {
    clusterId: number;
    title_am: string;
    title_en: string;
    lessons: CourseLesson[];
  }

  const clusters: Cluster[] = [];
  let currentCluster: Cluster | null = null;

  for (const [uNum, uLessons] of unitMap.entries()) {
    const meta = units.find((u) => u.unit === uNum);
    const uTitleAm = meta?.title_am ?? `ክፍል ${uNum}`;
    const uTitleEn = meta?.title_en ?? `Unit ${uNum}`;

    if (!currentCluster || currentCluster.lessons.length >= 6) {
      currentCluster = {
        clusterId: clusters.length + 1,
        title_am: uTitleAm,
        title_en: uTitleEn,
        lessons: [...uLessons],
      };
      clusters.push(currentCluster);
    } else {
      // Append to keep cluster balanced between 4 and 7 lessons
      currentCluster.lessons.push(...uLessons);
    }
  }

  // Determine open and current node
  let currentNodeSlug: string | null = null;
  const isLessonOpen = (slug: string, indexInCourse: number) => {
    if (unlockAll || indexInCourse === 0) return true;
    const prev = lessons[indexInCourse - 1];
    return (progress[prev.slug] ?? 0) > 0;
  };

  for (let i = 0; i < lessons.length; i++) {
    const l = lessons[i];
    const open = isLessonOpen(l.slug, i);
    const stars = progress[l.slug] ?? 0;
    if (open && stars === 0 && !currentNodeSlug) {
      currentNodeSlug = l.slug;
      break;
    }
  }

  // Fallback to first lesson if not set
  if (!currentNodeSlug && lessons.length > 0) {
    currentNodeSlug = lessons[0].slug;
  }

  clusters.forEach((cluster, clusterIdx) => {
    const palette = UNIT_PALETTES[clusterIdx % UNIT_PALETTES.length];
    const totalInCluster = cluster.lessons.length;
    const completedCount = cluster.lessons.filter((l) => (progress[l.slug] ?? 0) > 0).length;

    // Unit Divider before cluster if not the first
    if (clusterIdx > 0) {
      rows.push({
        type: "divider",
        nextUnitTitle_am: cluster.title_am,
        nextUnitTitle_en: cluster.title_en,
      });
    }

    // Sticky Unit Banner
    rows.push({
      type: "unitBanner",
      unit: cluster.clusterId,
      title_am: cluster.title_am,
      title_en: cluster.title_en,
      completedCount,
      totalCount: totalInCluster,
      palette,
    });

    // Attach mascot alongside nodes that swing away, in the open spacious areas
    // E.g. at index 2 (swings right -> mascot placed in left open space), and if long unit, index 5 (swings left -> mascot on right)
    const attachSet = new Set<number>();
    if (totalInCluster > 0) attachSet.add(Math.min(2, totalInCluster - 1));
    if (totalInCluster >= 6) attachSet.add(5);

    cluster.lessons.forEach((lesson, lIdx) => {
      // Compute S-curve offset
      const factor = S_CURVE_FACTORS[lIdx % S_CURVE_FACTORS.length];
      const xOffset = factor * amplitude;

      const stars = progress[lesson.slug] ?? 0;
      const isCurrent = lesson.slug === currentNodeSlug;
      const isCompleted = stars > 0;

      let state: NodeState = "locked";
      if (isCompleted) state = "completed";
      else if (isCurrent) state = "current";

      // Special node types: milestone trophy at unit end, reading in mid, normal otherwise
      let kind: NodeKind = "normal";
      if (lIdx === totalInCluster - 1 && totalInCluster >= 4) {
        kind = "trophy";
      } else if (lesson.slug.includes("reading") || lesson.slug.includes("psalm") || (lIdx > 0 && lIdx % 4 === 0)) {
        kind = "reading";
      }

      const hasMascot = attachSet.has(lIdx);
      const mascotSide: "left" | "right" = factor >= 0 ? "left" : "right";

      const nodeData: PathNodeData = {
        slug: lesson.slug,
        title_am: lesson.title_am,
        title_en: lesson.title_en,
        unit: cluster.clusterId,
        order: lesson.order,
        kind,
        state,
        stars,
        progressRatio: isCompleted ? 1.0 : isCurrent ? 0.35 : 0,
        xOffset,
        unitIndex: clusterIdx,
        indexInUnit: lIdx,
        totalInUnit: totalInCluster,
        palette,
        mascot: hasMascot
          ? {
              side: mascotSide,
              mascotMood: isCompleted ? "cheer" : isCurrent ? "wave" : "happy",
              say_am: isCompleted ? "ጎበዝ! ቀጥል!" : isCurrent ? "እንጀምር!" : "በርታ!",
              say_en: isCompleted ? "Great job!" : isCurrent ? "Let's learn!" : "Keep it up!",
            }
          : undefined,
      };

      rows.push({
        type: "node",
        node: nodeData,
      });
    });
  });

  return { rows, currentNodeSlug };
}
