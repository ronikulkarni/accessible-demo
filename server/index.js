// server/index.js
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Load + persist seed
const seedPath = path.join(__dirname, 'seed.json');
let seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
function saveSeed(){ fs.writeFileSync(seedPath, JSON.stringify(seed, null, 2)); }

// In-memory stores
const feedback = new Map();                 // { placeId: { up, down } }
const otps = new Map();                     // { email: { code, expires:number } }

// Helpers
function slugify(s){ return String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,''); }
function uniqueId(base){
  let id = base, i = 1;
  const ids = new Set(seed.places.map(p=>p.id));
  while(ids.has(id)) id = `${base}-${i++}`;
  return id;
}
function requirePlaceFields(b){
  const required = ['name','category','lat','lng','accessibility'];
  for (const k of required){
    if (b[k] === undefined || b[k] === null || b[k] === '') return `Missing field: ${k}`;
  }
  const a = b.accessibility || {};
  if (typeof a.entrance_step_free !== 'boolean' || typeof a.elevator_available !== 'boolean' || typeof a.restroom_accessible !== 'boolean') {
    return 'accessibility booleans are required';
  }
  if (a.door_width_in && (isNaN(a.door_width_in) || a.door_width_in < 24 || a.door_width_in > 72)) return 'door_width_in must be 24–72 inches';
  if (a.ramp_slope && (isNaN(a.ramp_slope) || a.ramp_slope < 0 || a.ramp_slope > 20)) return 'ramp_slope must be 0–20 % grade';
  return null;
}

// OTP: Request a demo code (prints to server console)
app.post('/api/otp/request', (req, res) => {
  const email = (req.body?.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'email required' });
  const code = String(Math.floor(100000 + Math.random()*900000));
  const expires = Date.now() + 5*60*1000; // 5 minutes
  otps.set(email, { code, expires });
  console.log(`[OTP] ${email} → ${code} (valid 5m)`);
  res.json({ ok:true, message: 'Code generated (check server console for demo).' });
});
function verifyOtp(email, code){
  const rec = otps.get((email||'').toLowerCase());
  if (!rec) return false;
  const ok = rec.code === String(code) && Date.now() < rec.expires;
  if (ok) otps.delete((email||'').toLowerCase());
  return ok;
}

// GET places (merge feedback)
app.get('/api/places', (_req, res) => {
  const places = seed.places.map(p => {
    const fb = feedback.get(p.id) || { up:0, down:0 };
    return { ...p, verification_count: (p.verification_count||0) + fb.up, _down: fb.down };
  });
  res.json({ center: seed.center, places });
});

// 🔎 Keyword search across existing places (name/category/notes)
app.get('/api/places/search', (req, res) => {
  const q = (req.query.q || '').trim().toLowerCase();
  if (!q) return res.json({ places: seed.places });

  const hits = seed.places.filter(p => {
    const hay = [
      p.name,
      p.category,
      p.accessibility?.notes || ''
    ].join(' ').toLowerCase();
    return hay.includes(q);
  });

  res.json({ places: hits });
});

// Feedback endpoints
app.get('/api/feedback/:id', (req, res) => {
  res.json(feedback.get(req.params.id) || { up:0, down:0 });
});
app.post('/api/feedback', (req, res) => {
  const { placeId, vote } = req.body || {};
  if (!placeId || !['up','down'].includes(vote)) return res.status(400).json({ error: 'Bad request' });
  const curr = feedback.get(placeId) || { up:0, down:0 };
  curr[vote]++;
  feedback.set(placeId, curr);
  return res.json({ ok:true, ...curr });
});

// Create place (requires OTP)
app.post('/api/places', (req, res) => {
  const b = req.body || {};
  if (!verifyOtp(b.email, b.otpCode)) return res.status(401).json({ error: 'invalid or expired OTP' });
  const err = requirePlaceFields(b); if (err) return res.status(400).json({ error: err });

  const base = slugify(b.name || 'place');
  const place = {
    id: uniqueId(base),
    name: String(b.name).trim(),
    lat: Number(b.lat),
    lng: Number(b.lng),
    category: String(b.category).trim(),
    distance: b.distance || '',
    accessibility: {
      entrance_step_free: !!b.accessibility.entrance_step_free,
      elevator_available: !!b.accessibility.elevator_available,
      restroom_accessible: !!b.accessibility.restroom_accessible,
      door_width_in: b.accessibility.door_width_in ? Number(b.accessibility.door_width_in) : undefined,
      ramp_slope: b.accessibility.ramp_slope ? Number(b.accessibility.ramp_slope) : undefined,
      notes: b.accessibility.notes || ''
    },
    hints: Array.isArray(b.hints)
      ? b.hints.map(h=>({ type: h.type||'entrance', lat: Number(h.lat), lng: Number(h.lng), text: h.text||'' }))
      : [],
    verification_count: Number(b.verification_count || 0)
  };
  seed.places.push(place);
  try { saveSeed(); } catch(err){ console.warn('Failed to persist seed.json, continuing in memory', err); }
  res.status(201).json(place);
});

// Update place (edit)
app.put('/api/places/:id', (req, res) => {
  const id = req.params.id;
  const idx = seed.places.findIndex(p=>p.id===id);
  if (idx === -1) return res.status(404).json({ error: 'not found' });

  const b = req.body || {};
  if (b.accessibility){
    const a = b.accessibility;
    if (a.door_width_in && (isNaN(a.door_width_in) || a.door_width_in < 24 || a.door_width_in > 72)) {
      return res.status(400).json({ error:'door_width_in must be 24–72 inches' });
    }
    if (a.ramp_slope && (isNaN(a.ramp_slope) || a.ramp_slope < 0 || a.ramp_slope > 20)) {
      return res.status(400).json({ error:'ramp_slope must be 0–20 % grade' });
    }
  }
  const prev = seed.places[idx];
  const next = {
    ...prev,
    ...('name' in b ? { name: String(b.name) } : {}),
    ...('category' in b ? { category: String(b.category) } : {}),
    ...('lat' in b ? { lat: Number(b.lat) } : {}),
    ...('lng' in b ? { lng: Number(b.lng) } : {}),
    accessibility: { ...prev.accessibility, ...(b.accessibility||{}) },
    ...(Array.isArray(b.hints) ? { hints: b.hints } : {})
  };
  seed.places[idx] = next;
  try { saveSeed(); } catch(err){ console.warn('persist failed', err); }
  res.json(next);
});

// Delete place
app.delete('/api/places/:id', (req, res) => {
  const id = req.params.id;
  const idx = seed.places.findIndex(p=>p.id===id);
  if (idx === -1) return res.status(404).json({ error: 'not found' });
  const [removed] = seed.places.splice(idx,1);
  try { saveSeed(); } catch(err){ console.warn('persist failed', err); }
  res.json({ ok:true, removed });
});

const port = process.env.PORT || 5175;
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));