/* ==================================================================
   Storage — Neon Postgres in production, a local JSON file in dev.
   Every route talks to this interface, never to SQL directly.
   ================================================================== */
const fs = require('fs');
const path = require('path');
const { neon } = require('@neondatabase/serverless');

const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
const ON_VERCEL = !!process.env.VERCEL;

class StoreUnavailable extends Error {}

/* ---------------------------------------------------------------- */
function neonStore() {
  const sql = neon(DB_URL);
  let ready = null;
  const init = () => (ready ||= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS stories (
      id SERIAL PRIMARY KEY,
      feeling VARCHAR(255) NOT NULL,
      text TEXT NOT NULL,
      emoji VARCHAR(255) NOT NULL DEFAULT '🌸',
      sticker_color VARCHAR(255) NOT NULL DEFAULT 'sn-y',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`;
    await sql`ALTER TABLE stories ADD COLUMN IF NOT EXISTS reactions JSONB DEFAULT '{"heart": 0, "hug": 0, "bloom": 0}'::jsonb`;
  })().catch((err) => { ready = null; throw err; }));

  return {
    kind: 'neon',
    async listStories(limit = 60) {
      await init();
      return sql`SELECT * FROM stories ORDER BY created_at DESC LIMIT ${limit}`;
    },
    async countStories() {
      await init();
      const r = await sql`SELECT COUNT(*) AS total FROM stories`;
      return parseInt(r[0].total, 10);
    },
    async addStory({ feeling, text, emoji, color }) {
      await init();
      const r = await sql`INSERT INTO stories (feeling, text, emoji, sticker_color)
        VALUES (${feeling}, ${text}, ${emoji}, ${color}) RETURNING *`;
      return r[0];
    },
    async react(id, type) {
      await init();
      const r = await sql`UPDATE stories SET reactions = jsonb_set(
          COALESCE(reactions, '{"heart": 0, "hug": 0, "bloom": 0}'::jsonb),
          array[${type}],
          (COALESCE((reactions->>${type})::int, 0) + 1)::text::jsonb)
        WHERE id = ${id} RETURNING reactions`;
      return r[0]?.reactions || null;
    },
    async deleteStory(id) {
      await init();
      await sql`DELETE FROM stories WHERE id = ${id}`;
    },
  };
}

/* ---------------------------------------------------------------- */
function fileStore() {
  const file = path.join(__dirname, '..', 'data', 'local-db.json');
  const empty = () => ({ nextId: 1, stories: [] });
  const load = () => {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return empty(); }
  };
  // write to a temp file then rename, so a crash never leaves half a JSON file
  const save = (db) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, file);
  };

  return {
    kind: 'file',
    async listStories(limit = 60) {
      return load().stories.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
    },
    async countStories() { return load().stories.length; },
    async addStory({ feeling, text, emoji, color }) {
      const db = load();
      const story = { id: db.nextId++, feeling, text, emoji, sticker_color: color, created_at: new Date().toISOString(), reactions: { heart: 0, hug: 0, bloom: 0 } };
      db.stories.push(story);
      save(db);
      return story;
    },
    async react(id, type) {
      const db = load();
      const s = db.stories.find((x) => x.id === id);
      if (!s) return null;
      s.reactions = { heart: 0, hug: 0, bloom: 0, ...(s.reactions || {}) };
      s.reactions[type] += 1;
      save(db);
      return s.reactions;
    },
    async deleteStory(id) {
      const db = load();
      db.stories = db.stories.filter((x) => x.id !== id);
      save(db);
    },
  };
}

/* ---------------------------------------------------------------- */
function unavailableStore() {
  const fail = async () => { throw new StoreUnavailable('DATABASE_URL is not configured on this deployment.'); };
  return { kind: 'none', listStories: fail, countStories: fail, addStory: fail, react: fail, deleteStory: fail };
}

// Serverless filesystems are read-only/ephemeral, so the file store is local-only.
const store = DB_URL ? neonStore() : ON_VERCEL ? unavailableStore() : fileStore();
module.exports = { store, StoreUnavailable };
