/**
 * አንበሴ (Anbessie): the app's lion-cub mascot, after the owner's design (docs/design/anbessie-reference.webp): orange
 * fur, dark spiky mane, big brown eyes, cream chest and muzzle, dark tail tuft, a paw that waves.
 *
 * Drawn as layered SVG (tail, body, arm, head, eyes) so each part animates on its own with Reanimated:
 *   idle      breathes, blinks, tail sways            wave       paw waves hello
 *   happy     bounces, sparkles                        cheer      jumps (a right answer)
 *   celebrate jumps, confetti (lesson done, level up)  think      head tilts, thought dots
 *   sad       ears and head droop, small shake         sleep      eyes closed, floating Z
 * Game extras: `xp` shows a rising "+N XP", `combo` a flame badge for answer streaks.
 * Respects the system "reduce motion" setting (no loops, no jumps).
 */
import { Flame } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { useTheme } from "../theme/tokens";

export type Mood = "idle" | "happy" | "wave" | "cheer" | "celebrate" | "think" | "sad" | "sleep" | "roar" | "laugh";
export type Outfit = "none" | "scarf" | "crown" | "book";
export const OUTFITS: readonly { id: Outfit; level: number }[] = [
  { id: "none", level: 1 }, { id: "scarf", level: 2 }, { id: "crown", level: 4 }, { id: "book", level: 6 },
];

const FUR = "#E8892A", FUR_LIGHT = "#F4A64B", FUR_SHADE = "#C46A1E", CREAM = "#F7D9A2", MANE = "#2B1912", MANE_HI = "#4A2C1E";
const MANE_EDGE = "#8A5636", EAR_IN = "#B8541F", IRIS = "#8A4A12", DARK = "#221510", NOSE = "#4B2A20", MOUTH = "#6E2A22", TONGUE = "#E97C7C", PAD = "#3A2419";
const VB_W = 200, VB_H = 220;

/** Spiky mane: points alternating between two radii around the head, joined with soft curves. */
function manePath(cx: number, cy: number, rx: number, ry: number, spikes: number, inner: number, seed = 0) {
  let d = "";
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2 + seed;
    const r = i % 2 === 0 ? 1 : inner;
    const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
    d += i === 0 ? `M${x.toFixed(1)} ${y.toFixed(1)}` : ` Q${(cx + Math.cos(a - 0.12) * rx * (r + 0.05)).toFixed(1)} ${(cy + Math.sin(a - 0.12) * ry * (r + 0.05)).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d + " Z";
}

export function Anbessie({ size = 140, mood = "idle", outfit = "none", say, xp, combo, onPress }: {
  size?: number; mood?: Mood | "happy"; outfit?: Outfit; say?: string; xp?: number; combo?: number; onPress?: () => void;
}) {
  const { c, fonts, radius } = useTheme();
  const reduce = useReducedMotion();
  const k = size / VB_W;                    // px per viewBox unit
  const H = VB_H * k;
  const origin = (x: number, y: number) => ({ transformOrigin: [x * k, y * k, 0] as [number, number, number] });

  const jump = useSharedValue(0), squash = useSharedValue(1), shake = useSharedValue(0);
  const breathe = useSharedValue(1), tail = useSharedValue(0), arm = useSharedValue(0), head = useSharedValue(0);
  const headY = useSharedValue(0), bubble = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    breathe.value = withRepeat(withSequence(withTiming(1.025, { duration: 1100 }), withTiming(1, { duration: 1100 })), -1);
  }, [reduce, breathe]);

  // blink: show the closed-eye drawing for a moment every few seconds (state, not a scale, so it never sticks half-shut)
  const [blinking, setBlinking] = useState(false);
  useEffect(() => {
    if (reduce || mood === "sleep") return;
    let off: ReturnType<typeof setTimeout> | undefined;
    const id = setInterval(() => { setBlinking(true); off = setTimeout(() => setBlinking(false), 130); }, 3400);
    return () => { clearInterval(id); if (off) clearTimeout(off); };
  }, [reduce, mood]);

  useEffect(() => {
    const ease = { duration: 500, easing: Easing.inOut(Easing.quad) };
    head.value = withTiming(0); headY.value = withTiming(0); arm.value = withTiming(0); shake.value = 0;
    if (reduce) { tail.value = 0; return; }
    tail.value = withRepeat(withSequence(withTiming(mood === "sad" || mood === "sleep" ? 4 : 12, { duration: mood === "happy" || mood === "cheer" ? 260 : 900 }),
      withTiming(-8, { duration: mood === "happy" || mood === "cheer" ? 260 : 900 })), -1, true);
    switch (mood) {
      case "wave":
        arm.value = withRepeat(withSequence(withTiming(-22, { duration: 260 }), withTiming(12, { duration: 260 })), 4, true);
        head.value = withTiming(-4, ease);
        break;
      case "roar":
        // Stand tall, chest puffed up, head tilted back, loud cub roar
        squash.value = withSequence(withTiming(0.88, { duration: 100 }), withSpring(1.15, { damping: 6 }), withSpring(1));
        jump.value = withSequence(withTiming(0, { duration: 100 }), withSpring(-28 * k, { damping: 6 }), withSpring(0));
        headY.value = withSequence(withTiming(-14, { duration: 180 }), withTiming(0, { duration: 400 }));
        arm.value = withSequence(withTiming(-40, { duration: 180 }), withTiming(20, { duration: 250 }), withTiming(0));
        break;
      case "laugh":
        // Joyful rhythmic chuckling bounce
        squash.value = withRepeat(withSequence(withTiming(0.95, { duration: 90 }), withTiming(1.05, { duration: 90 })), 6, true);
        jump.value = withRepeat(withSequence(withTiming(-10 * k, { duration: 110 }), withTiming(0, { duration: 110 })), 5, true);
        head.value = withRepeat(withSequence(withTiming(8, { duration: 120 }), withTiming(-8, { duration: 120 })), 4, true);
        arm.value = withRepeat(withSequence(withTiming(-18, { duration: 120 }), withTiming(10, { duration: 120 })), 4, true);
        break;
      case "cheer":
      case "celebrate":
        squash.value = withSequence(withTiming(0.9, { duration: 120 }), withSpring(1.06), withSpring(1));
        jump.value = withSequence(withTiming(0, { duration: 120 }), withSpring(-(mood === "celebrate" ? 34 : 22) * k, { damping: 7 }),
          withSpring(0, { damping: 9 }), ...(mood === "celebrate" ? [withSpring(-16 * k, { damping: 7 }), withSpring(0)] : []));
        arm.value = withSequence(withTiming(-30, { duration: 200 }), withTiming(10, { duration: 220 }), withTiming(0, { duration: 220 }));
        break;
      case "think":
        head.value = withRepeat(withSequence(withTiming(-11, ease), withTiming(-6, ease)), -1, true);
        break;
      case "sad":
        headY.value = withTiming(6, ease);
        head.value = withTiming(7, ease);
        shake.value = withSequence(withTiming(-5 * k, { duration: 60 }), withRepeat(withTiming(5 * k, { duration: 90 }), 4, true), withTiming(0, { duration: 60 }));
        break;
      case "sleep":
        headY.value = withTiming(8, ease);
        head.value = withTiming(10, ease);
        break;
    }
  }, [mood, reduce, k, arm, head, headY, jump, shake, squash, tail]);

  useEffect(() => {
    bubble.value = 0;
    bubble.value = reduce ? 1 : withSpring(1, { damping: 11 });
  }, [say, reduce, bubble]);

  const whole = useAnimatedStyle(() => ({ transform: [{ translateY: jump.value }, { translateX: shake.value }, { scaleY: squash.value }] }));
  const body = useAnimatedStyle(() => ({ transform: [{ scaleY: breathe.value }] }));
  const tailS = useAnimatedStyle(() => ({ transform: [{ rotate: `${tail.value}deg` }] }));
  const armS = useAnimatedStyle(() => ({ transform: [{ rotate: `${arm.value}deg` }] }));
  const headS = useAnimatedStyle(() => ({ transform: [{ translateY: headY.value * k }, { rotate: `${head.value}deg` }] }));
  const bubbleS = useAnimatedStyle(() => ({ opacity: bubble.value, transform: [{ scale: 0.6 + 0.4 * bubble.value }] }));

  const layer = { position: "absolute" as const, left: 0, top: 0, width: size, height: H };
  const svg = (children: React.ReactNode) => <Svg width={size} height={H} viewBox={`0 0 ${VB_W} ${VB_H}`}>{children}</Svg>;
  const waving = mood === "wave" || mood === "cheer" || mood === "celebrate" || mood === "roar" || mood === "laugh";
  const eyesClosed = mood === "sleep" || blinking;
  const happyEyes = mood === "cheer" || mood === "celebrate" || mood === "happy" || mood === "laugh" || mood === "roar";

  const content = (
    <View style={{ alignItems: "center", gap: 6 }} accessibilityRole="image" accessibilityLabel="አንበሴ Anbessie">
      {say ? (
        <Animated.View style={[bubbleS, {
          backgroundColor: c.surface, borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 8,
          borderWidth: 2, borderColor: c.accent, maxWidth: 280,
        }]}>
          <Text style={{ fontFamily: fonts.ui, fontSize: 16, color: c.ink, textAlign: "center" }}>{say}</Text>
        </Animated.View>
      ) : null}
      <View style={{ width: size, height: H }}>
        <Animated.View style={[layer, whole]}>
          {/* tail, behind the body; pivots at its base */}
          <Animated.View style={[layer, origin(70, 192), tailS]}>
            {svg(<G>
              <Path d="M72 192 Q40 196 36 168 Q33 150 40 140" stroke={FUR} strokeWidth={9} fill="none" strokeLinecap="round" />
              <Path d={manePath(38, 132, 15, 17, 7, 0.62, 0.3)} fill={MANE} />
            </G>)}
          </Animated.View>
          {/* body: sitting, cream chest, hind feet, one front paw */}
          <Animated.View style={[layer, origin(100, 212), body]}>
            {svg(<G>
              <Ellipse cx={100} cy={168} rx={44} ry={46} fill={FUR} />
              <Ellipse cx={100} cy={160} rx={22} ry={34} fill={CREAM} />
              <Ellipse cx={64} cy={196} rx={24} ry={16} fill={FUR_LIGHT} />
              <Ellipse cx={136} cy={196} rx={24} ry={16} fill={FUR_LIGHT} />
              <Ellipse cx={66} cy={205} rx={17} ry={9} fill={CREAM} />
              <Ellipse cx={134} cy={205} rx={17} ry={9} fill={CREAM} />
              <Path d="M80 168 Q80 150 92 150 Q104 150 104 168 L104 204 L80 204 Z" fill={FUR} />
              <Path d="M86 170 v28" stroke={FUR_SHADE} strokeWidth={1.4} opacity={0.6} />
              <Ellipse cx={92} cy={207} rx={15} ry={8} fill={CREAM} />
              {[87, 93, 99].map((x) => <Path key={x} d={`M${x} 204 v6`} stroke={FUR_SHADE} strokeWidth={1.2} strokeLinecap="round" />)}
              {waving ? null : <G>
                <Path d="M106 168 Q106 150 118 150 Q130 150 130 168 L130 204 L106 204 Z" fill={FUR} />
                <Ellipse cx={118} cy={207} rx={15} ry={8} fill={CREAM} />
              </G>}
              {outfit === "scarf" ? <G>
                <Path d="M66 132 Q100 150 134 132 L136 141 Q100 160 64 141 Z" fill="#FFFFFF" />
                <Path d="M65 137 Q100 155 135 137" stroke="#2E7D32" strokeWidth={3} fill="none" />
                <Path d="M65 141 Q100 159 135 141" stroke="#F9A825" strokeWidth={2.5} fill="none" />
                <Path d="M65 145 Q100 163 135 145" stroke="#C62828" strokeWidth={2.5} fill="none" />
              </G> : null}
              {outfit === "book" ? <G>
                <Rect x={78} y={164} width={44} height={30} rx={3} fill="#7B3F1E" />
                <Rect x={98.5} y={164} width={3} height={30} fill="#F3D9A4" />
                <Path d="M90 179 h20 M100 170 v18" stroke="#F3D9A4" strokeWidth={2.4} />
              </G> : null}
            </G>)}
          </Animated.View>
          {/* head: mane, ears, face; tilts around the neck */}
          <Animated.View style={[layer, origin(100, 120), headS]}>
            {svg(<G>
              <Path d={manePath(100, 80, 74, 70, 15, 0.78)} fill={MANE} stroke={MANE_EDGE} strokeWidth={2.2} strokeLinejoin="round" />
              <Path d={manePath(100, 78, 58, 56, 13, 0.8, 0.22)} fill={MANE_HI} opacity={0.6} />
              {[-1, 1].map((s) => <Path key={s} d={`M${100 + s * 40} 44 q${s * 18} 20 ${s * 22} 52`} stroke={MANE_EDGE} strokeWidth={1.6} fill="none" opacity={0.7} />)}
              <G transform={mood === "sad" || mood === "sleep" ? "rotate(18 58 44)" : undefined}>
                <Circle cx={58} cy={44} r={15} fill={FUR} /><Circle cx={58} cy={45} r={8} fill={EAR_IN} />
              </G>
              <G transform={mood === "sad" || mood === "sleep" ? "rotate(-18 142 42)" : undefined}>
                <Circle cx={142} cy={42} r={15} fill={FUR} /><Circle cx={142} cy={43} r={8} fill={EAR_IN} />
              </G>
              <Path d="M66 70 Q66 40 100 40 Q134 40 134 70 Q136 106 100 114 Q64 106 66 70 Z" fill={FUR} />
              <Ellipse cx={100} cy={102} rx={20} ry={14} fill={CREAM} />
              {/* forelock: the mane falls over the forehead */}
              <Path d="M70 58 Q74 30 96 34 Q104 20 120 30 Q136 34 132 58 Q122 44 112 50 Q104 38 96 48 Q84 40 70 58 Z" fill={MANE} stroke={MANE_EDGE} strokeWidth={1.6} />
              <Path d={mood === "sad" ? "M76 64 q8 4 16 2" : "M76 62 q8 -7 16 -2"} stroke={DARK} strokeWidth={3} fill="none" strokeLinecap="round" />
              <Path d={mood === "sad" ? "M108 66 q8 2 16 -2" : "M108 60 q8 -5 16 2"} stroke={DARK} strokeWidth={3} fill="none" strokeLinecap="round" />
              <Path d="M93 92 Q100 88 107 92 Q107 98 100 100 Q93 98 93 92 Z" fill={NOSE} />
              {mood === "sad" ? <Path d="M90 110 q10 -6 20 0" stroke={MOUTH} strokeWidth={2.4} fill="none" strokeLinecap="round" />
                : mood === "think" ? <Path d="M92 109 h14" stroke={MOUTH} strokeWidth={2.4} strokeLinecap="round" />
                : mood === "sleep" ? <Ellipse cx={100} cy={109} rx={3} ry={2.5} fill={MOUTH} />
                : <G>
                  <Path d="M88 104 Q100 122 112 104 Z" fill={MOUTH} />
                  <Path d="M93 113 Q100 118 107 113 Q100 110 93 113 Z" fill={TONGUE} />
                </G>}
              {[-1, 1].map((s) => <G key={s}>
                <Path d={`M${100 + s * 16} 100 l${s * 22} -3`} stroke="#FFF3DC" strokeWidth={0.8} />
                <Path d={`M${100 + s * 16} 104 l${s * 22} 2`} stroke="#FFF3DC" strokeWidth={0.8} />
              </G>)}
              <Circle cx={74} cy={94} r={5} fill="#F48FB1" opacity={0.35} /><Circle cx={126} cy={94} r={5} fill="#F48FB1" opacity={0.35} />
              {outfit === "crown" ? <G>
                <Path d="M76 34 L82 14 L92 26 L100 8 L108 26 L118 14 L124 34 Z" fill="#F4C542" stroke="#B8860B" strokeWidth={1.5} />
                <Circle cx={100} cy={20} r={3} fill="#C62828" />
              </G> : null}
            </G>)}
            {/* eyes: open, happy (closed arcs) or shut; a blink briefly shows the shut drawing */}
            <View style={layer}>
              {svg(eyesClosed
                ? <G>
                  <Path d="M76 80 q8 5 16 0" stroke={DARK} strokeWidth={3} fill="none" strokeLinecap="round" />
                  <Path d="M108 80 q8 5 16 0" stroke={DARK} strokeWidth={3} fill="none" strokeLinecap="round" />
                </G>
                : happyEyes
                  ? <G>
                    <Path d="M76 80 q8 -9 16 0" stroke={DARK} strokeWidth={3.4} fill="none" strokeLinecap="round" />
                    <Path d="M108 80 q8 -9 16 0" stroke={DARK} strokeWidth={3.4} fill="none" strokeLinecap="round" />
                  </G>
                  : <G>
                    {[84, 116].map((x) => <G key={x}>
                      <Ellipse cx={x} cy={78} rx={10} ry={12} fill="#FFFFFF" />
                      <Circle cx={x + (mood === "think" ? 2 : 0)} cy={mood === "think" ? 75 : 79} r={7.5} fill={IRIS} />
                      <Circle cx={x + (mood === "think" ? 2 : 0)} cy={mood === "think" ? 75 : 79} r={4} fill={DARK} />
                      <Circle cx={x + 3} cy={mood === "think" ? 72 : 76} r={2.3} fill="#FFFFFF" />
                    </G>)}
                  </G>)}
            </View>
          </Animated.View>
          {/* raised arm with paw pads, in front of the mane; pivots at the shoulder */}
          {waving ? (
            <Animated.View style={[layer, origin(128, 150), armS]}>
              {svg(<G>
                <Circle cx={126} cy={150} r={14} fill={FUR} />
                <Path d="M122 154 Q140 126 151 98" stroke={FUR} strokeWidth={22} fill="none" strokeLinecap="round" />
                <Path d="M131 140 Q142 122 148 106" stroke={FUR_SHADE} strokeWidth={1.4} fill="none" opacity={0.6} />
                <Circle cx={153} cy={88} r={17} fill={FUR_LIGHT} />
                <Ellipse cx={153} cy={93} rx={8} ry={7} fill={PAD} />
                {[[142, 80], [149, 75], [157, 75], [164, 80]].map(([x, y]) => <Ellipse key={x} cx={x} cy={y} rx={3.4} ry={4} fill={PAD} />)}
              </G>)}
            </Animated.View>
          ) : null}
          {/* effects */}
          {mood === "think" && !reduce ? <ThoughtDots k={k} /> : null}
          {mood === "sleep" && !reduce ? <Zzz k={k} color={c.muted} /> : null}
          {mood === "happy" || mood === "cheer" ? <Sparkles k={k} reduce={reduce} /> : null}
        </Animated.View>
        {mood === "celebrate" && !reduce ? <Confetti size={size} height={H} /> : null}
        {xp ? <XpPop key={`xp${xp}${mood}`} k={k} xp={xp} color={c.ok} reduce={reduce} /> : null}
        {combo && combo >= 2 ? (
          <View style={{ position: "absolute", right: -4, top: 8 * k, flexDirection: "row", alignItems: "center", gap: 2,
            backgroundColor: "#FFF1E0", borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: "#F0A04B" }}
            accessibilityLabel={`${combo}×`}>
            <Flame size={16} color="#E8590C" />
            <Text style={{ fontFamily: fonts.uiBold, color: "#B84A0B", fontSize: 14 }}>{`×${combo}`}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Interact with Anbessie">
        {content}
      </Pressable>
    );
  }

  return content;
}

/** Three dots rising beside the head, one after another. */
function ThoughtDots({ k }: { k: number }) {
  return <>{[0, 1, 2].map((i) => <Floater key={i} delay={i * 350} x={(150 + i * 12) * k} y={(36 - i * 10) * k} dy={-6 * k} loop>
    <View style={{ width: (6 + i * 3) * k, height: (6 + i * 3) * k, borderRadius: 99, backgroundColor: "#FFFFFF", borderWidth: 1.5, borderColor: "#B8A58E" }} />
  </Floater>)}</>;
}

function Zzz({ k, color }: { k: number; color: string }) {
  return <>{[0, 1, 2].map((i) => <Floater key={i} delay={i * 700} x={(140 + i * 10) * k} y={40 * k} dy={-40 * k} loop fade>
    <Text style={{ fontSize: (12 + i * 4) * k * 1.4, fontWeight: "700", color }}>z</Text>
  </Floater>)}</>;
}

/** Little four-point stars that pop around the head. */
function Sparkles({ k, reduce }: { k: number; reduce: boolean }) {
  const spots = [[40, 40], [160, 30], [172, 96], [28, 104]];
  return <>{spots.map(([x, y], i) => <Floater key={i} delay={reduce ? 0 : i * 140} x={x * k} y={y * k} dy={0} pop>
    <Svg width={18 * k} height={18 * k} viewBox="0 0 20 20">
      <Path d="M10 0 L12.5 7.5 L20 10 L12.5 12.5 L10 20 L7.5 12.5 L0 10 L7.5 7.5 Z" fill="#F4C542" />
    </Svg>
  </Floater>)}</>;
}

/** A child that floats (dy), pops in (scale) and/or fades; optionally loops. */
function Floater({ children, x, y, dy, delay = 0, loop, fade, pop }: {
  children: React.ReactNode; x: number; y: number; dy: number; delay?: number; loop?: boolean; fade?: boolean; pop?: boolean;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    const anim = withTiming(1, { duration: pop ? 520 : 1400, easing: Easing.out(Easing.quad) });
    t.value = withDelay(delay, loop ? withRepeat(withSequence(withTiming(0, { duration: 0 }), anim), -1) : anim);
  }, [t, delay, loop, pop]);
  const s = useAnimatedStyle(() => ({
    opacity: fade ? 1 - t.value : pop ? (t.value < 0.7 ? 1 : 1 - (t.value - 0.7) / 0.3) : 0.35 + 0.65 * t.value,
    transform: [{ translateY: dy * t.value }, { scale: pop ? 0.3 + t.value : 1 }],
  }));
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: x, top: y }, s]}>{children}</Animated.View>;
}

/** "+N XP" rising and fading above the mascot. */
function XpPop({ k, xp, color, reduce }: { k: number; xp: number; color: string; reduce: boolean }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = reduce ? 0.5 : withTiming(1, { duration: 1200, easing: Easing.out(Easing.cubic) }); }, [t, reduce]);
  const s = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, t.value - 0.6) / 0.4, transform: [{ translateY: -50 * k * t.value }, { scale: 0.8 + 0.4 * Math.min(1, t.value * 3) }] }));
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", alignSelf: "center", top: 30 * k }, s]}>
    <Text style={{ fontSize: 22, fontWeight: "800", color }}>{`+${xp} XP`}</Text>
  </Animated.View>;
}

const CONFETTI = ["#E8892A", "#2E7D32", "#F9A825", "#C62828", "#1565C0", "#8E24AA"];
/** A one-off confetti burst from the mascot's middle. */
function Confetti({ size, height }: { size: number; height: number }) {
  const [pieces] = useState(() => Array.from({ length: 22 }, (_, i) => ({
    dx: (Math.random() - 0.5) * size * 1.6, dy: -height * (0.4 + Math.random() * 0.5), rot: Math.random() * 720 - 360,
    color: CONFETTI[i % CONFETTI.length], w: 5 + Math.random() * 5, round: i % 3 === 0, delay: Math.random() * 120,
  })));
  return <>{pieces.map((p, i) => <ConfettiPiece key={i} {...p} cx={size / 2} cy={height * 0.55} />)}</>;
}

function ConfettiPiece({ dx, dy, rot, color, w, round, delay, cx, cy }: {
  dx: number; dy: number; rot: number; color: string; w: number; round: boolean; delay: number; cx: number; cy: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withDelay(delay, withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) })); }, [t, delay]);
  const s = useAnimatedStyle(() => {
    const fall = t.value * t.value * 120;                     // gravity after the burst
    return {
      opacity: t.value < 0.75 ? 1 : 1 - (t.value - 0.75) / 0.25,
      transform: [{ translateX: dx * t.value }, { translateY: dy * Math.sin(t.value * Math.PI * 0.6) + fall }, { rotate: `${rot * t.value}deg` }],
    };
  });
  return <Animated.View pointerEvents="none"
    style={[{ position: "absolute", left: cx, top: cy, width: w, height: round ? w : w * 1.8, borderRadius: round ? w : 1.5, backgroundColor: color }, s]} />;
}
