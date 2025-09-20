import express from "express";
import cors from "cors";
import { DateTime, Interval } from "luxon";
import fs from "fs";
import dotenv from "dotenv";
import OpenAI from "openai";
dotenv.config();

const app = express();

// CORS: allow all for demo; in prod restrict via ALLOWED_ORIGIN
const allowed = process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(",") : null;
app.use(cors(allowed ? { origin: allowed } : undefined));
app.use(express.json());

// OpenAI client (optional). If no key is set, AI endpoint will 500.
const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

// Load demo schedule
const matches = JSON.parse(fs.readFileSync(new URL("./matches.json", import.meta.url)));

// Suggest windows endpoint (deterministic)
app.post("/api/suggest-slots", (req, res) => {
  const {
    teams = [],
    date = DateTime.now().toISODate(),
    timezone = "America/New_York",
    city = "Jersey City",
    durationMinutes = 120
  } = req.body || {};

  const dayStart = DateTime.fromISO(date, { zone: timezone }).set({ hour: 12, minute: 0, second: 0, millisecond: 0 });
  const dayEnd   = DateTime.fromISO(date, { zone: timezone }).set({ hour: 23, minute: 0, second: 0, millisecond: 0 });

  // Convert demo matches to local time (assume 2h broadcast)
  const localMatches = matches.map(m => {
    const start = DateTime.fromISO(m.utc, { zone: "utc" }).setZone(timezone);
    const end = start.plus({ hours: 2 });
    return { start, end, teams: new Set(m.teams), label: m.label };
  });

  // Build candidate windows every 30 min
  const candidates = [];
  for (let s = dayStart; s.plus({ minutes: durationMinutes }) <= dayEnd; s = s.plus({ minutes: 30 })) {
    const e = s.plus({ minutes: durationMinutes });
    const overlaps = localMatches.filter(m => Interval.fromDateTimes(s, e).overlaps(Interval.fromDateTimes(m.start, m.end)));

    const selectedConflicts = overlaps.filter(m => teams.some(t => m.teams.has(t))).length;
    const totalConflicts = overlaps.length;

    const score = 1 / (1 + selectedConflicts * 4 + Math.max(0, totalConflicts - selectedConflicts));
    let reason;
    if (!overlaps.length) reason = "No televised matches during this window—great for focus.";
    else if (!selectedConflicts) reason = "No conflicts for your selected teams; only minor overlaps.";
    else reason = "Some overlaps with your selected teams—consider the other options.";

    candidates.push({
      startISO: s.toISO(),
      endISO: e.toISO(),
      score,
      reason
    });
  }

  // Pick top 3 windows spaced >= 60 min apart
  const top = [];
  for (const w of candidates.sort((a, b) => b.score - a.score)) {
    const ok = top.every(old => Math.abs(DateTime.fromISO(old.startISO).diff(DateTime.fromISO(w.startISO), "minutes").minutes) >= 60);
    if (ok) top.push(w);
    if (top.length === 3) break;
  }

  const venues = [
    { name: "Hudson Watch Bar",   address: "Jersey City, NJ", vibe: "Big screens • family friendly", distanceKm: 1.2 },
    { name: "Hoboken Corner Pub", address: "Hoboken, NJ",     vibe: "Loud atmosphere • drink specials", distanceKm: 3.8 }
  ];

  const when = top[0]
    ? human(top[0].startISO, top[0].endISO)
    : "tonight";
  const who = teams.length ? `${teams.join(" & ")} fans` : "World Cup fans";
  const inviteText = `⚽ Watch-party meetup for ${who} in ${city} — ${when}. Tap to RSVP.`;

  res.json({ windows: top, venues, inviteText });
});

// AI invite polish & translate
// body: { city, teams: ["BRA","USA"], window: { startISO, endISO }, languages?: ["es","pt"] }
app.post("/api/invite-ai", async (req, res) => {
  try {
    if (!openai) return res.status(500).json({ error: "OPENAI_API_KEY not set" });

    const { city = "New Jersey", teams = [], window, languages = ["es","pt"] } = req.body || {};
    const who = teams.length ? `${teams.join(" & ")} fans` : "World Cup fans";
    const when = window
      ? human(window.startISO, window.endISO)
      : "later this week";

    const system = "You are a concise event copywriter for sports watch parties.";
    const user = `
Create a short, high-energy invite (35–55 words) for a soccer watch-party in ${city}.
Audience: ${who}. Time window: ${when}.
Constraints: positive, inclusive, no emojis except one ⚽ at the start.
Return JSON with keys:
{
  "english": "...",
  "translations": { "es": "...", "pt": "..." }
}
Languages array to include: ${languages.join(", ")}.
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ]
    });

    const content = completion.choices[0].message.content || "{}";
    const json = JSON.parse(content);
    res.json(json);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "OpenAI request failed" });
  }
});

app.get("/", (_, res) => res.send("World Cup Meetup Wizard API ✓"));

const port = process.env.PORT || 8080;
app.listen(port, () => console.log(`API listening on :${port}`));

// helpers
function human(startISO, endISO) {
  const s = DateTime.fromISO(startISO);
  const e = DateTime.fromISO(endISO);
  const a = s.toFormat("EEE, MMM d • h:mm a");
  const b = e.toFormat("h:mm a");
  return `${a} – ${b} (${s.zoneName})`;
}
