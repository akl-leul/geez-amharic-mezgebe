/**
 * The learner's own data, in a separate writable database (user.db), so content updates can replace the
 * dictionary file without touching progress. Nothing here leaves the device.
 */
import * as SQLite from "expo-sqlite";
import { DEFAULT_SETTINGS, onSettingsChange, useSettings, type Settings } from "../store/settings";
import { sm2 } from "../learn/sm2";

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS lists (id INTEGER PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL, is_favorites INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS list_items (list_id INTEGER NOT NULL, lemma_id INTEGER NOT NULL, added_at INTEGER NOT NULL,
  PRIMARY KEY (list_id, lemma_id));
CREATE TABLE IF NOT EXISTS history (query TEXT PRIMARY KEY, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS progress (day TEXT PRIMARY KEY, xp INTEGER NOT NULL DEFAULT 0, games INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS game_scores (id INTEGER PRIMARY KEY, game TEXT NOT NULL, score INTEGER NOT NULL, stars INTEGER NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS badges (id TEXT PRIMARY KEY, at INTEGER NOT NULL);
-- SM-2 spaced repetition, one row per lemma being learned
CREATE TABLE IF NOT EXISTS cards (lemma_id INTEGER PRIMARY KEY, ease REAL NOT NULL DEFAULT 2.5, interval INTEGER NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reading (book TEXT PRIMARY KEY, chapter INTEGER NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lesson_progress (slug TEXT PRIMARY KEY, stars INTEGER NOT NULL, best INTEGER NOT NULL, at INTEGER NOT NULL);
`;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function userDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync("user.db");
      await db.execAsync(SCHEMA);
      const fav = await db.getFirstAsync<{ id: number }>("SELECT id FROM lists WHERE is_favorites = 1");
      if (!fav) await db.runAsync("INSERT INTO lists (name, created_at, is_favorites) VALUES ('favorites', ?, 1)", [Date.now()]);
      // settings
      const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM kv WHERE key = 'settings'");
      if (row) {
        try { useSettings.getState().hydrate({ ...DEFAULT_SETTINGS, ...(JSON.parse(row.value) as Partial<Settings>) }); } catch { /* keep defaults */ }
      }
      onSettingsChange((s) => { void db.runAsync("INSERT OR REPLACE INTO kv (key, value) VALUES ('settings', ?)", [JSON.stringify(s)]); });
      return db;
    })();
  }
  return dbPromise;
}

const today = (d = new Date()) => d.toISOString().slice(0, 10);

/* ---------- favourites & lists ---------- */
export async function favoritesListId(): Promise<number> {
  const db = await userDb();
  return (await db.getFirstAsync<{ id: number }>("SELECT id FROM lists WHERE is_favorites = 1"))!.id;
}
export async function isInList(listId: number, lemmaId: number) {
  const db = await userDb();
  return !!(await db.getFirstAsync("SELECT 1 FROM list_items WHERE list_id = ? AND lemma_id = ?", [listId, lemmaId]));
}
export async function toggleInList(listId: number, lemmaId: number): Promise<boolean> {
  const db = await userDb();
  if (await isInList(listId, lemmaId)) {
    await db.runAsync("DELETE FROM list_items WHERE list_id = ? AND lemma_id = ?", [listId, lemmaId]);
    return false;
  }
  await db.runAsync("INSERT INTO list_items (list_id, lemma_id, added_at) VALUES (?, ?, ?)", [listId, lemmaId, Date.now()]);
  await ensureCard(lemmaId);
  return true;
}
export async function getLists() {
  const db = await userDb();
  return db.getAllAsync<{ id: number; name: string; is_favorites: number; n: number }>(
    `SELECT l.id, l.name, l.is_favorites, (SELECT COUNT(*) FROM list_items i WHERE i.list_id = l.id) AS n
     FROM lists l ORDER BY l.is_favorites DESC, l.created_at`);
}
export async function createList(name: string) {
  const db = await userDb();
  return (await db.runAsync("INSERT INTO lists (name, created_at) VALUES (?, ?)", [name.trim(), Date.now()])).lastInsertRowId;
}
export async function listItems(listId: number) {
  const db = await userDb();
  return db.getAllAsync<{ lemma_id: number }>("SELECT lemma_id FROM list_items WHERE list_id = ? ORDER BY added_at DESC", [listId]);
}

/* ---------- search history ---------- */
export async function addHistory(q: string) {
  const db = await userDb();
  if (q.trim()) await db.runAsync("INSERT OR REPLACE INTO history (query, at) VALUES (?, ?)", [q.trim(), Date.now()]);
}
export async function getHistory(limit = 12) {
  const db = await userDb();
  return (await db.getAllAsync<{ query: string }>("SELECT query FROM history ORDER BY at DESC LIMIT ?", [limit])).map((r) => r.query);
}

/* ---------- XP, levels, streaks, badges ---------- */
export const XP_PER_LEVEL = 100;
export async function addXp(xp: number, game?: string, score = 0, stars = 0) {
  const db = await userDb();
  await db.runAsync(
    `INSERT INTO progress (day, xp, games) VALUES (?, ?, ?)
     ON CONFLICT(day) DO UPDATE SET xp = xp + excluded.xp, games = games + excluded.games`, [today(), xp, game ? 1 : 0]);
  if (game) await db.runAsync("INSERT INTO game_scores (game, score, stars, at) VALUES (?, ?, ?, ?)", [game, score, stars, Date.now()]);
  return checkBadges();
}
export async function getStats() {
  const db = await userDb();
  const tot = await db.getFirstAsync<{ xp: number; games: number }>("SELECT COALESCE(SUM(xp),0) AS xp, COALESCE(SUM(games),0) AS games FROM progress");
  const days = (await db.getAllAsync<{ day: string }>("SELECT day FROM progress WHERE xp > 0 ORDER BY day DESC")).map((r) => r.day);
  let streak = 0;
  const d = new Date();
  if (days[0] !== today(d)) d.setDate(d.getDate() - 1);          // today not played yet: count up to yesterday
  for (const day of days) { if (day === today(d)) { streak++; d.setDate(d.getDate() - 1); } else break; }
  const learned = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM cards WHERE reps >= 2");
  const xp = tot?.xp ?? 0;
  return { xp, level: 1 + Math.floor(xp / XP_PER_LEVEL), games: tot?.games ?? 0, streak, learned: learned?.n ?? 0 };
}
export async function getBadges() {
  const db = await userDb();
  return (await db.getAllAsync<{ id: string }>("SELECT id FROM badges")).map((b) => b.id);
}
async function award(id: string) {
  const db = await userDb();
  const r = await db.runAsync("INSERT OR IGNORE INTO badges (id, at) VALUES (?, ?)", [id, Date.now()]);
  return r.changes > 0 ? id : null;
}
/** Returns badges newly earned (for a celebration). */
export async function checkBadges(): Promise<string[]> {
  const s = await getStats();
  const db = await userDb();
  const fidel = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM game_scores WHERE game = 'fidel' AND stars = 3");
  const read = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM reading");
  const earned = await Promise.all([
    s.games >= 1 ? award("first_game") : null,
    s.streak >= 3 ? award("streak_3") : null,
    s.streak >= 7 ? award("streak_7") : null,
    (fidel?.n ?? 0) >= 5 ? award("fidel_master") : null,
    s.xp >= 500 ? award("xp_500") : null,
    (read?.n ?? 0) >= 1 ? award("psalm_reader") : null,
  ]);
  return earned.filter((x): x is string => !!x);
}

/* ---------- SM-2 flashcards ---------- */
const DAY = 86_400_000;
export async function ensureCard(lemmaId: number) {
  const db = await userDb();
  await db.runAsync("INSERT OR IGNORE INTO cards (lemma_id, due) VALUES (?, ?)", [lemmaId, Date.now()]);
}
export async function dueCards(limit = 20) {
  const db = await userDb();
  return db.getAllAsync<{ lemma_id: number; ease: number; interval: number; reps: number }>(
    "SELECT lemma_id, ease, interval, reps FROM cards WHERE due <= ? ORDER BY due LIMIT ?", [Date.now(), limit]);
}
export async function gradeCard(lemmaId: number, grade: 0 | 3 | 4 | 5) {
  const db = await userDb();
  const c = await db.getFirstAsync<{ ease: number; interval: number; reps: number }>(
    "SELECT ease, interval, reps FROM cards WHERE lemma_id = ?", [lemmaId]);
  if (!c) return;
  const n = sm2(c, grade);
  const due = Date.now() + (n.interval === 0 ? 10 * 60_000 : n.interval * DAY);
  await db.runAsync("UPDATE cards SET ease = ?, interval = ?, reps = ?, due = ? WHERE lemma_id = ?", [n.ease, n.interval, n.reps, due, lemmaId]);
}

/* ---------- reading position, kv ---------- */
export async function setReading(book: string, chapter: number) {
  const db = await userDb();
  await db.runAsync("INSERT OR REPLACE INTO reading (book, chapter, at) VALUES (?, ?, ?)", [book, chapter, Date.now()]);
}
export async function getReading(book: string) {
  const db = await userDb();
  return (await db.getFirstAsync<{ chapter: number }>("SELECT chapter FROM reading WHERE book = ?", [book]))?.chapter ?? null;
}
export async function kvGet(key: string) {
  const db = await userDb();
  return (await db.getFirstAsync<{ value: string }>("SELECT value FROM kv WHERE key = ?", [key]))?.value ?? null;
}
export async function kvSet(key: string, value: string) {
  const db = await userDb();
  await db.runAsync("INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)", [key, value]);
}

/* ---------- the course ---------- */
export async function getLessonProgress(): Promise<Record<string, number>> {
  const db = await userDb();
  const rows = await db.getAllAsync<{ slug: string; stars: number }>("SELECT slug, stars FROM lesson_progress");
  return Object.fromEntries(rows.map((r) => [r.slug, r.stars]));
}
/** Keeps the best star count; returns newly earned badges. */
export async function completeLesson(slug: string, stars: number, score: number) {
  const db = await userDb();
  await db.runAsync(
    `INSERT INTO lesson_progress (slug, stars, best, at) VALUES (?, ?, ?, ?)
     ON CONFLICT(slug) DO UPDATE SET stars = MAX(stars, excluded.stars), best = MAX(best, excluded.best), at = excluded.at`,
    [slug, stars, score, Date.now()]);
  return addXp(score * 10 + stars * 10, `lesson:${slug}`, score, stars);
}
