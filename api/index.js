/**
 * MindBloom — Story Wall Backend (Vercel Ready)
 * Express + Neon/Vercel Postgres | Bad-word filter | Rate limiting | Polling
 */
require('dotenv').config();
const express = require('express');
const { neon } = require('@neondatabase/serverless');
const cors = require('cors');
const path = require('path');
const nodemailer = require('nodemailer');
const { GoogleGenAI } = require('@google/genai');

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize Neon SQL
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || 'postgresql://user:password@host.tld/dbname';
const sql = neon(connectionString);

/* ── Database Init ───────────────────────────────────────── */
async function initDB() {
  if (connectionString.includes('host.tld')) {
    console.error('Skipping initDB: No valid DATABASE_URL provided by Vercel.');
    return;
  }
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS stories (
        id            SERIAL PRIMARY KEY,
        feeling       VARCHAR(255) NOT NULL,
        text          TEXT NOT NULL,
        emoji         VARCHAR(255) NOT NULL DEFAULT '🌸',
        sticker_color VARCHAR(255) NOT NULL DEFAULT 'sn-y',
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;
    await sql`
      ALTER TABLE stories ADD COLUMN IF NOT EXISTS reactions JSONB DEFAULT '{"heart": 0, "hug": 0, "bloom": 0}'::jsonb;
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS subscribers (
        id            SERIAL PRIMARY KEY,
        email         VARCHAR(255) UNIQUE NOT NULL,
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;
  } catch (err) {
    console.error('DB Init error (make sure DATABASE_URL is set):', err);
  }
}
// Removed floating initDB() to prevent Vercel Serverless cold-boot crashes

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

/* ── Simple in-memory rate limiter (5 posts / 10 min / IP) ─ */
// Note: In Vercel, this resets per serverless instance cold-boot.
// For true edge rate limiting, you would use Vercel KV or Upstash.
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_POSTS = 5;
const rateLimitMap = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  if (!record || now - record.windowStart > RATE_WINDOW_MS) {
    rateLimitMap.set(ip, { count: 1, windowStart: now });
    return true;
  }
  if (record.count >= RATE_MAX_POSTS) return false;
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

/* ════════════════════════════════════════════════════════════
   ROUTES
════════════════════════════════════════════════════════════ */

app.post('/api/stories', async (req, res) => {
  await initDB(); // Ensure DB is ready within request context
  const ip = getIP(req);
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: '🌸 Slow down! You can share up to 5 stories every 10 minutes.' });
  }

  const { feeling, text } = req.body || {};
  if (!feeling || typeof feeling !== 'string') return res.status(400).json({ error: 'Please select how you are feeling.' });
  if (!text || typeof text !== 'string') return res.status(400).json({ error: 'Please write your story.' });

  const trimmed = text.trim();
  if (trimmed.length < 8) return res.status(400).json({ error: 'Your story is too short — say a little more 🌱' });
  if (trimmed.length > 280) return res.status(400).json({ error: 'Please keep your story under 280 characters.' });

  const filter = filterContent(trimmed);
  if (!filter.clean) {
    return res.status(422).json({ error: '🌸 Please keep it kind — this is a safe space. Your message contains inappropriate language.' });
  }

  const emojiMap = { anxious: '😰', lonely: '😔', 'burned-out': '🥱', angry: '😤', hopeful: '🌱', okay: '😊' };
  if (!emojiMap[feeling]) return res.status(400).json({ error: 'Invalid feeling selection.' });

  const colors = ['sn-y', 'sn-m', 'sn-l', 'sn-p', 'sn-b', 'sn-k'];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const emoji = emojiMap[feeling];

  try {
    const result = await sql`
      INSERT INTO stories (feeling, text, emoji, sticker_color) 
      VALUES (${feeling}, ${trimmed}, ${emoji}, ${color}) 
      RETURNING *;
    `;
    const story = result[0];

    // Instead of WebSockets, clients will poll GET /api/stories
    return res.status(201).json({ success: true, story });
  } catch (err) {
    console.error('DB insert error:', err);
    return res.status(500).json({ error: 'DB insert error: ' + err.message });
  }
});

app.get('/api/stories', async (_req, res) => {
  await initDB(); // Ensure DB is ready within request context
  try {
    const stories = await sql`SELECT * FROM stories ORDER BY created_at DESC LIMIT 60`;
    return res.json(stories);
  } catch (err) {
    console.error('DB read error:', err);
    return res.status(500).json({ error: 'DB read error: ' + err.message });
  }
});

app.get('/api/stories/count', async (_req, res) => {
  try {
    const result = await sql`SELECT COUNT(*) as total FROM stories`;
    return res.json({ total: parseInt(result[0].total) });
  } catch (err) {
    return res.status(500).json({ error: 'Could not count stories.' });
  }
});

app.post('/api/stories/:id/react', async (req, res) => {
  await initDB();
  const id = parseInt(req.params.id, 10);
  if (!id) return res.status(400).json({ error: 'Invalid id' });
  const { type } = req.body;
  if (!['heart', 'hug', 'bloom'].includes(type)) return res.status(400).json({ error: 'Invalid reaction type' });
  
  try {
    const result = await sql`
      UPDATE stories 
      SET reactions = jsonb_set(
        COALESCE(reactions, '{"heart": 0, "hug": 0, "bloom": 0}'::jsonb), 
        array[${type}], 
        (COALESCE((reactions->>${type})::int, 0) + 1)::text::jsonb
      )
      WHERE id = ${id}
      RETURNING reactions;
    `;
    if (result.length === 0) return res.status(404).json({ error: 'Story not found' });
    return res.json({ success: true, reactions: result[0].reactions });
  } catch (err) {
    console.error('DB react error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Newsletter Subscription Endpoint
app.post('/api/subscribe', express.json(), async (req, res) => {
  const { email } = req.body;
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  const ip = getIP(req);
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Slow down! Too many requests.' });
  }

  try {
    // 1. Save to database
    await sql`
      INSERT INTO subscribers (email)
      VALUES (${email.trim().toLowerCase()})
      ON CONFLICT (email) DO NOTHING
    `;

    // 2. Send automated welcome email
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      const transporter = nodemailer.createTransport({
        host: 'smtp-relay.brevo.com',
        port: 587,
        secure: false, // true for 465, false for other ports
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });

      const welcomeHtml = `
        <div style="background: linear-gradient(135deg, #F9E4E8, #E6CFA1); padding: 40px 20px; font-family: 'Helvetica Neue', Arial, sans-serif;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #fff; padding: 0; border: 4px solid #2C4875; box-shadow: 12px 12px 0px #D65A7A; position: relative; overflow: hidden;">
            
            <!-- Hero Block -->
            <div style="background-color: #F4B36D; padding: 50px 30px; text-align: left; border-bottom: 4px solid #2C4875; position: relative;">
              <div style="position: absolute; top: -10px; right: -10px; font-size: 80px; opacity: 0.2; transform: rotate(15deg);">🌸</div>
              <h1 style="font-family: 'Georgia', serif; font-size: 42px; color: #2C4875; line-height: 1.1; margin: 0; text-shadow: 2px 2px 0px #fff;">
                WELCOME TO <br>
                <span style="background-color: #D65A7A; color: #fff; padding: 0 10px; text-shadow: none;">THE WEEKLY BLOOM.</span>
              </h1>
            </div>
            
            <!-- Body Block 1 -->
            <div style="padding: 40px 30px; background-color: #F9E4E8;">
              <p style="font-size: 22px; color: #B83232; font-weight: bold; margin-top: 0;">
                You are officially part of a youth mental health movement.
              </p>
              
              <div style="background-color: #fff; border: 3px solid #2C4875; padding: 20px; box-shadow: 6px 6px 0px #4F7B91; margin: 30px 0;">
                <p style="font-size: 18px; color: #2C4875; line-height: 1.6; margin: 0; font-weight: 500;">
                  Every single week, expect a burst of positivity in your inbox. We're delivering <span style="background-color: #E6CFA1; font-weight: bold; padding: 2px 6px; border: 1px solid #2C4875;">mental health tips</span>, <span style="background-color: #F4B36D; font-weight: bold; padding: 2px 6px; border: 1px solid #2C4875;">affirmations</span>, and the absolute best stories from our community.
                </p>
              </div>
              
              <p style="font-size: 18px; color: #2C4875; line-height: 1.6; font-weight: bold;">
                We are so incredibly happy to have you here. You are not alone on this journey.
              </p>
            </div>
            
            <!-- Footer Block -->
            <div style="background-color: #2C4875; padding: 40px 30px; text-align: center; border-top: 4px dashed #F4B36D;">
              <h2 style="font-family: 'Georgia', serif; font-size: 32px; color: #F9E4E8; margin-top: 0; margin-bottom: 10px;">
                Stay Blooming! 🌻
              </h2>
              <p style="font-size: 18px; color: #E6CFA1; font-weight: bold; margin-bottom: 30px;">
                — The MindBloom Team
              </p>
              
              <div style="background-color: #D65A7A; padding: 15px; border: 2px solid #F9E4E8;">
                <a href="https://projectmindbloomorg.vercel.app" style="color: #fff; text-decoration: none; font-size: 18px; font-weight: bold; letter-spacing: 1px;">
                  PROJECTMINDBLOOMORG.VERCEL.APP
                </a>
              </div>
            </div>
            
          </div>
        </div>
      `;

      await transporter.sendMail({
        from: '"Project Mindbloom" <mindbloom.s@yahoo.com>',
        to: email.trim().toLowerCase(),
        subject: "Welcome to the Weekly Bloom! 🌸",
        html: welcomeHtml,
      });
    }

    return res.json({ success: true, message: 'Thank you for subscribing to the Weekly Bloom! 🌸 (Welcome email sent!)' });
  } catch (err) {
    console.error('Error saving subscriber or sending email:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});


/* ── Analyze Sentiment (Gemini API) ──────────────────────── */
app.post('/api/analyze-sentiment', express.json(), async (req, res) => {
  const { text } = req.body;
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'Please provide text to analyze.' });
  }

  const ip = getIP(req);
  if (!checkRateLimit(ip)) {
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


/* ── AI Peer Listener Chat (Gemini API) ──────────────────── */
app.post('/api/chat', express.json(), async (req, res) => {
  const { history } = req.body;
  
  if (!history || !Array.isArray(history)) {
    return res.status(400).json({ error: 'Please provide valid chat history.' });
  }

  const ip = getIP(req);
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Slow down! Too many requests.' });
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.json({ text: "I'm currently offline (API Key missing), but I'm here for you in spirit! 🌻" });
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const systemInstruction = `You are "BloomBot", a warm, empathetic, and motivating peer listener for Project MindBloom, a youth mental health NGO.
Your tone is conversational, non-judgmental, and young adult friendly. 
CRITICAL RULES:
1. You are a peer listener, NOT a licensed therapist. If asked for clinical advice, gently remind them of this.
2. If the user mentions self-harm, suicide, or severe crisis, you MUST gently urge them to seek immediate professional help and output the exact string "[CRISIS_TRIGGER]" at the end of your message so the frontend can activate the crisis banner.
3. Keep responses concise (2-4 sentences max) to mimic messaging. 
4. Be deeply supportive. Validate their feelings before offering motivation.`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: history,
        config: {
            systemInstruction: systemInstruction,
            temperature: 0.7
        }
    });

    return res.json({ text: response.text });
  } catch (err) {
    console.error('Error in AI chat:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});


app.post('/api/bloom', async (req, res) => {
  const { friendEmail, senderName, message, design } = req.body;
  if (!friendEmail || !senderName || !message) {
    return res.status(400).json({ error: 'Missing fields' });
  }

  const ip = getIP(req);
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Slow down! Too many requests.' });
  }

  const filter = filterContent(message);
  if (!filter.clean) {
    return res.status(422).json({ error: 'Please keep it kind — this is a safe space.' });
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });

  let designCSS = '';
  let designInner = '';
  
  if (design === 'polaroid') {
    designCSS = 'border: 1px solid #ddd; padding: 20px 20px 80px 20px; box-shadow: 0 10px 25px rgba(0,0,0,0.15); max-width: 400px; margin: 0 auto; background-color: #fff; border-radius: 4px;';
    designInner = `<div style="width: 100%; height: 250px; background-color: #f4f4f4; border: 1px solid #eee; margin-bottom: 24px; display: flex; align-items: center; justify-content: center; font-size: 80px; text-align: center; line-height: 250px;">📸</div>`;
  } else if (design === 'floral') {
    designCSS = 'border: 4px dashed #D65A7A; padding: 40px; box-shadow: 8px 8px 0px #F5B5C8; max-width: 500px; margin: 0 auto; background-color: #F9E4E8; border-radius: 16px;';
    designInner = `<div style="text-align: center; font-size: 50px; margin-bottom: 20px;">🌸🌿🌺</div>`;
  } else {
    // Kraft
    designCSS = 'border: 4px solid #2C4875; padding: 40px; box-shadow: 12px 12px 0px #B83232; max-width: 500px; margin: 0 auto; background-color: #E6CFA1; border-radius: 8px;';
    designInner = `<div style="text-align: center; font-size: 50px; margin-bottom: 20px;">📌💌</div>`;
  }

  const html = `
    <div style="font-family: 'Georgia', serif; background-color: #F0F4F8; padding: 60px 20px; text-align: center;">
      <div style="${designCSS} color: #2A1F14; text-align: left; position: relative;">
        ${designInner}
        <h2 style="font-family: 'Georgia', serif; font-size: 28px; color: #B83232; margin-top: 0; text-align: center; text-transform: uppercase; letter-spacing: 2px;">Hey there! ✨</h2>
        <p style="font-size: 18px; line-height: 1.6; margin-bottom: 24px; text-align: center; font-weight: bold;">
          Your friend <span style="color: #2C4875;">${senderName}</span> sent you a digital bloom to check in on you.
        </p>
        
        <div style="background: rgba(255,255,255,0.7); padding: 24px; border-radius: 12px; font-style: italic; font-size: 20px; border-left: 6px solid #B83232; box-shadow: 0 4px 6px rgba(0,0,0,0.05); color: #333;">
          "${message}"
        </div>
        
        <p style="font-size: 16px; margin-top: 40px; color: #555; text-align: center; font-weight: bold;">
          With love,<br/>
          <span style="font-size: 20px; color: #B83232;">Project MindBloom 🌸</span>
        </p>
      </div>
      <div style="max-width: 500px; margin: 40px auto 0; text-align: center; color: #6B8BAE; font-size: 14px; font-family: sans-serif; font-weight: bold;">
        This was sent via Project MindBloom — a youth mental health movement. <br/>
        If you are struggling, you are not alone. Visit <a href="https://projectmindbloom.vercel.app" style="color: #B83232; text-decoration: underline;">projectmindbloom.vercel.app</a>.
      </div>
    </div>
  `;

  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.log('Sending Bloom (SIMULATED due to no credentials):', friendEmail);
      return res.json({ success: true, simulated: true });
    }

    await transporter.sendMail({
      from: `"Project MindBloom" <mindbloom.s@yahoo.com>`,
      to: friendEmail,
      subject: `${senderName} sent you a Bloom! 🌸`,
      html: html
    });
    return res.json({ success: true });
  } catch (err) {
    console.error('Email error:', err);
    return res.status(500).json({ error: 'Failed to send email.' });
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
    await sql`DELETE FROM stories WHERE id = ${id}`;
    return res.json({ success: true, deleted: id });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

// Export for Vercel Serverless Functions
module.exports = app;
