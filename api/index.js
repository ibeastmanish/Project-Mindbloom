/* ==================================================================
   MindBloom API — Story Wall and reactions.
   Runs as a Vercel serverless function, or locally with `npm run dev`.
   ================================================================== */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');
const { store, StoreUnavailable } = require('../lib/store');

const app = express();
const PORT = process.env.PORT || 3001;

/* ── Bad-word list (server-side, English + common slang) ── */
const BAD_WORDS = [
  'fuck', 'fucked', 'fucker', 'fucking', 'fucks', 'f u c k',
  'shit', 'shitting', 'shitter', 'shits',
  'bitch', 'bitches', 'bitching',
  'ass', 'asses', 'asshole', 'assholes',
  'bastard', 'bastards',
  'cunt', 'cunts',
  'damn', 'dammit',
  'dick', 'dicks',
  'cock', 'cocks',
  'piss', 'pissing', 'pissed',
  'pussy', 'pussies',
  'slut', 'sluts',
  'whore', 'whores',
  'nigger', 'niggers', 'nigga', 'niggas',
  'faggot', 'faggots', 'fag', 'fags',
  'retard', 'retarded', 'retards',
  'twat', 'twats',
  'wank', 'wanker', 'wankers',
  'bollocks',
  'motherfucker', 'motherfuckers', 'mf',
  'wtf', 'stfu', 'gtfo',
  'kike', 'kikes', 'spic', 'spics', 'chink', 'chinks', 'gook', 'gooks', 'tranny', 'trannies', 'dyke', 'dykes',
  'kill yourself', 'kys', 'end yourself', 'go die', 'should die', 'hang yourself', 'slit your',
  'rape', 'raping', 'rapist', 'molest', 'molested', 'molester', 'porn', 'porno', 'pornography',
  'sex', 'sexy', 'sexting', 'nude', 'nudes', 'naked', 'boobs', 'boob', 'tits', 'tit'
];

function normaliseLeet(str) {
  return str.toLowerCase()
    .replace(/4|@/g, 'a').replace(/3/g, 'e').replace(/1|!|\|/g, 'i')
    .replace(/0/g, 'o').replace(/5|\$/g, 's').replace(/7/g, 't')
    .replace(/\+/g, 't').replace(/8/g, 'b').replace(/9/g, 'g')
    .replace(/\s+/g, ' ').trim();
}

function filterContent(text) {
  const raw = text.toLowerCase();
  const normalised = normaliseLeet(text);
  const compact = raw.replace(/[^a-z0-9]/g, '');

  for (const word of BAD_WORDS) {
    const w = word.toLowerCase();
    const wRe = new RegExp('\\b' + w.replace(/\s+/g, '\\s+') + '\\b', 'i');

    if (wRe.test(raw) || wRe.test(normalised) || compact.includes(w.replace(/\s+/g, ''))) {
      return { clean: false, reason: 'inappropriate language' };
    }
  }
  return { clean: true };
}

/* ── Rate limiting — one bucket per action so they don't block each other ── */
// Note: in-memory, so on Vercel it resets per serverless instance.
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMITS = { story: 5, react: 60, sentiment: 10 };
const rateLimitMap = new Map();

function checkRateLimit(ip, action = 'story') {
  const key = `${action}:${ip}`;
  const now = Date.now();
  const record = rateLimitMap.get(key);
  if (!record || now - record.windowStart > RATE_WINDOW_MS) {
    rateLimitMap.set(key, { count: 1, windowStart: now });
    return true;
  }
  if (record.count >= (RATE_LIMITS[action] || 5)) return false;
  record.count++;
  return true;
}

/* ── Middleware ──────────────────────────────────────────── */
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10kb' }));

function getIP(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'unknown'
  );
}

/** Maps infrastructure errors to honest, user-facing responses. */
function fail(res, err, fallback) {
  if (err instanceof StoreUnavailable) {
    console.error(err.message);
    return res.status(503).json({ error: 'Our database is not connected right now. Please try again later.' });
  }
  console.error(fallback, err);
  return res.status(500).json({ error: fallback });
}


/* ════════════════════════════════════════════════════════════
   ROUTES
════════════════════════════════════════════════════════════ */

/* Health — tells you which backends are live (no secrets). */
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, storage: store.kind });
});

/* ── Story Wall ─────────────────────────────────────────── */
app.post('/api/stories', async (req, res) => {
  if (!checkRateLimit(getIP(req), 'story')) {
    return res.status(429).json({ error: '🌸 Slow down — you can share up to 5 stories every 10 minutes.' });
  }
  const { feeling, text } = req.body || {};
  if (!feeling || typeof feeling !== 'string') return res.status(400).json({ error: 'Please select how you are feeling.' });
  if (!text || typeof text !== 'string') return res.status(400).json({ error: 'Please write your story.' });

  const trimmed = text.trim();
  if (trimmed.length < 8) return res.status(400).json({ error: 'Your story is too short — say a little more 🌱' });
  if (trimmed.length > 280) return res.status(400).json({ error: 'Please keep your story under 280 characters.' });
  if (!filterContent(trimmed).clean) {
    return res.status(422).json({ error: '🌸 Please keep it kind — this is a safe space. Your message contains inappropriate language.' });
  }

  const emojiMap = { anxious: '😰', lonely: '😔', 'burned-out': '🥱', angry: '😤', hopeful: '🌱', okay: '😊' };
  if (!emojiMap[feeling]) return res.status(400).json({ error: 'Invalid feeling selection.' });
  const colors = ['sn-y', 'sn-m', 'sn-l', 'sn-p', 'sn-b', 'sn-k'];

  try {
    const story = await store.addStory({ feeling, text: trimmed, emoji: emojiMap[feeling], color: colors[Math.floor(Math.random() * colors.length)] });
    return res.status(201).json({ success: true, story });
  } catch (err) {
    return fail(res, err, 'We couldn’t save your story. Please try again.');
  }
});

app.get('/api/stories', async (_req, res) => {
  try {
    return res.json(await store.listStories(60));
  } catch (err) {
    return fail(res, err, 'We couldn’t load the wall right now.');
  }
});

app.get('/api/stories/count', async (_req, res) => {
  try {
    return res.json({ total: await store.countStories() });
  } catch (err) {
    return fail(res, err, 'Could not count stories.');
  }
});

app.post('/api/stories/:id/react', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!id) return res.status(400).json({ error: 'Invalid id' });
  const { type } = req.body || {};
  if (!['heart', 'hug', 'bloom'].includes(type)) return res.status(400).json({ error: 'Invalid reaction type' });
  if (!checkRateLimit(getIP(req), 'react')) return res.status(429).json({ error: 'Too many reactions — take a breather 🌸' });
  try {
    const reactions = await store.react(id, type);
    if (!reactions) return res.status(404).json({ error: 'Story not found' });
    return res.json({ success: true, reactions });
  } catch (err) {
    return fail(res, err, 'We couldn’t save that reaction.');
  }
});

/* ── Analyze Sentiment (Gemini API) ──────────────────────── */
app.post('/api/analyze-sentiment', express.json(), async (req, res) => {
  const { text } = req.body;
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'Please provide text to analyze.' });
  }

  const ip = getIP(req);
  if (!checkRateLimit(ip, 'sentiment')) {
    return res.status(429).json({ error: 'Slow down! Too many requests.' });
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      console.warn("GEMINI_API_KEY is not set. Falling back to default low-risk response.");
      return res.json({ riskLevel: "low", primaryEmotion: "neutral", recommendedAction: "scroll_to_stories" });
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    
    const prompt = `You are a crisis and sentiment triage engine for a youth mental health NGO.
Analyze the following text and determine the user's state of mind.
Output strictly JSON matching this schema:
{
  "riskLevel": "high" | "medium" | "low",
  "primaryEmotion": string (e.g. "lonely", "anxious", "suicidal", "overwhelmed"),
  "recommendedAction": "show_crisis_banner" | "scroll_to_stories" | "show_resources"
}

Rules:
- If there is ANY hint of severe distress, self-harm, or suicidal ideation, set riskLevel to "high" and recommendedAction to "show_crisis_banner".
- If the user feels alone or isolated, recommendedAction should be "scroll_to_stories".
- Otherwise, recommendedAction can be "show_resources".

Text to analyze: "${text}"
`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            temperature: 0.1
        }
    });

    let result;
    try {
      result = JSON.parse(response.text);
    } catch(e) {
      result = { riskLevel: "medium", primaryEmotion: "unknown", recommendedAction: "show_resources" };
    }
    return res.json(result);
  } catch (err) {
    console.error('Error analyzing sentiment:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});



/* Admin: delete a story by ID (requires secret key header) */
app.delete('/api/stories/:id', async (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (!process.env.ADMIN_SECRET || adminKey !== process.env.ADMIN_SECRET) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const id = parseInt(req.params.id, 10);
  if (!id) return res.status(400).json({ error: 'Invalid id' });
  try {
    await store.deleteStory(id);
    return res.json({ success: true, deleted: id });
  } catch (err) {
    return fail(res, err, 'Delete failed.');
  }
});

if (require.main === module) {
  // Local dev: serve the static site alongside the API (Vercel serves it in production)
  const root = path.join(__dirname, '..');
  app.use('/assets', express.static(path.join(root, 'assets')));
  app.use('/images', express.static(path.join(root, 'images')));
  const PAGES = ['index', 'about', 'programs', 'stories', 'get-involved', 'blog', 'partners'];
  app.get('/', (_req, res) => res.sendFile(path.join(root, 'index.html')));
  app.get(/^\/([\w-]+?)(\.html)?$/, (req, res, next) => {
    const name = req.params[0];
    if (!PAGES.includes(name)) return next();
    res.sendFile(path.join(root, `${name}.html`));
  });
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`  storage: ${store.kind === 'file' ? 'local file (data/local-db.json)' : store.kind}`);
  });
}

// Export for Vercel Serverless Functions
module.exports = app;
