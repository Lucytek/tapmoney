// TAP MONEY – piccolo servizio sul mini-PC.
// Ricorda quali richieste sono chiuse, raccoglie i "Ho pagato" di chi paga e manda la notifica
// a chi ha chiesto i soldi. Non salva nomi completi, importi o IBAN: solo codici casuali.
//
//   GET  /tapmoney/api/s/<id>      -> {closed, claims:[{w,ts}]}   stato di una richiesta
//   GET  /tapmoney/api/vapid       -> {key}                       chiave pubblica per le notifiche
//   POST /tapmoney/api/open        {k, d, x}   registra una richiesta (k = chiave della richiesta, d = chiave del telefono)
//   POST /tapmoney/api/close       {k}         chiude la richiesta con id = sha256(k)
//   POST /tapmoney/api/sub         {d, sub}    collega il telefono alle notifiche (sub = PushSubscription)
//   POST /tapmoney/api/unsub       {d}
//   POST /tapmoney/api/claim       {t, w, a, c}  chi paga dice "Ho pagato" (t = id della richiesta)
//
// Solo chi ha creato il QR conosce le chiavi; nel link c'è soltanto l'id, quindi chi paga
// può controllare lo stato e dire "Ho pagato", ma non può chiudere la richiesta.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
let webpush = null; try { webpush = require('web-push'); } catch (e) { console.warn('web-push non installato: niente notifiche'); }

const PORT = +process.env.PORT || 8796;
const HOST = process.env.HOST || '127.0.0.1';
const DIR = process.env.DATA_DIR || __dirname;
const FILE = path.join(DIR, 'data.json');
const H = 3600e3, D = 24 * H;
const KEEP_CLOSED = 2 * D;     // dopo che una richiesta si chiude
const KEEP_OPEN = 90 * D;      // richieste con link fisso mai pagate
const GRACE = 30 * 60e3;       // "Ho pagato" accettato fino a 30 minuti dopo la scadenza del QR
const MAX = 100000, MAX_CLAIMS = 30;

const ID = /^[A-Za-z0-9_-]{22}$/, KEY = /^[A-Za-z0-9_-]{32}$/;
const idOf = k => crypto.createHash('sha256').update(k).digest('base64url').slice(0, 22);

/* ---- dati ---- */
const closed = new Map();    // id richiesta -> quando è stata chiusa
const tickets = new Map();   // id richiesta -> {dev, x, at, claims:[{w,ts}]}
const devices = new Map();   // id telefono -> {sub, at}
try {
  const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  for (const [k, v] of Object.entries(j.closed || {})) if (ID.test(k)) closed.set(k, v);
  for (const [k, v] of Object.entries(j.tickets || {})) if (ID.test(k)) tickets.set(k, v);
  for (const [k, v] of Object.entries(j.devices || {})) if (ID.test(k)) devices.set(k, v);
} catch (e) {
  try { for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(DIR, 'closed.json'), 'utf8')))) if (ID.test(k)) closed.set(k, v); } catch (e2) {}
}
let dirty = false;
const dump = () => JSON.stringify({closed: Object.fromEntries(closed), tickets: Object.fromEntries(tickets), devices: Object.fromEntries(devices)});
function prune() {
  const now = Date.now();
  for (const [k, v] of closed) if (v < now - KEEP_CLOSED) { closed.delete(k); dirty = true; }
  for (const [k, v] of tickets) {
    const end = v.x ? v.x + GRACE + KEEP_CLOSED : v.at + KEEP_OPEN;
    if (end < now || (closed.has(k) && closed.get(k) < now - KEEP_CLOSED)) { tickets.delete(k); dirty = true; }
  }
  for (const m of [closed, tickets]) while (m.size > MAX) { m.delete(m.keys().next().value); dirty = true; }
}
function flush() {
  prune();
  if (!dirty) return;
  dirty = false;
  const tmp = FILE + '.tmp';
  fs.writeFile(tmp, dump(), e => { if (!e) fs.rename(tmp, FILE, () => {}); });
}
setInterval(flush, 5000);
process.on('SIGTERM', () => { prune(); try { fs.writeFileSync(FILE, dump()); } catch (e) {} process.exit(0); });

/* ---- notifiche (Web Push con chiavi VAPID generate una volta e tenute qui) ---- */
let vapid = null;
if (webpush) {
  const vf = path.join(DIR, 'vapid.json');
  try { vapid = JSON.parse(fs.readFileSync(vf, 'utf8')); } catch (e) { vapid = webpush.generateVAPIDKeys(); fs.writeFileSync(vf, JSON.stringify(vapid), {mode: 0o600}); }
  webpush.setVapidDetails('https://github.com/Lucytek/tapmoney', vapid.publicKey, vapid.privateKey);
}
async function push(devId, msg) {
  const dv = devices.get(devId);
  if (!webpush || !dv) return false;
  try { await webpush.sendNotification(dv.sub, JSON.stringify(msg), {TTL: 6 * 3600, urgency: 'high'}); return true; }
  catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) { devices.delete(devId); dirty = true; }   // iscrizione non più valida
    console.warn('push', e.statusCode || e.message);
    return false;
  }
}
const fmt = a => (Math.round(a * 100) / 100).toFixed(2).replace('.', ',') + ' €';
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);

/* ---- http ---- */
function send(res, code, obj) {
  res.writeHead(code, {'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff'});
  res.end(JSON.stringify(obj));
}
function body(req, res, max, fn) {
  let b = '';
  req.setEncoding('utf8');
  req.on('data', c => { b += c; if (b.length > max) { send(res, 413, {error: 'size'}); req.destroy(); } });
  req.on('end', () => {
    if (res.headersSent) return;
    let j = null; try { j = JSON.parse(b); } catch (e) {}
    if (!j || typeof j !== 'object') return send(res, 400, {error: 'json'});
    Promise.resolve(fn(j)).catch(e => { console.error(e); if (!res.headersSent) send(res, 500, {error: 'server'}); });
  });
}

http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname.replace(/^\/tapmoney\/api/, '');
  let m;
  if (req.method === 'GET' && (m = p.match(/^\/s\/([^/]+)$/))) {
    if (!ID.test(m[1])) return send(res, 400, {error: 'id'});
    const t = tickets.get(m[1]);
    return send(res, 200, {closed: closed.has(m[1]), claims: t ? t.claims : []});
  }
  if (req.method === 'GET' && p === '/vapid') return vapid ? send(res, 200, {key: vapid.publicKey}) : send(res, 503, {error: 'push'});
  if (req.method !== 'POST') return send(res, 404, {error: 'not found'});

  if (p === '/close') return body(req, res, 300, j => {
    const k = String(j.k || '');
    if (!KEY.test(k)) return send(res, 400, {error: 'key'});
    const id = idOf(k);
    if (!closed.has(id)) { closed.set(id, Date.now()); dirty = true; }
    send(res, 200, {ok: true});
  });
  if (p === '/open') return body(req, res, 300, j => {
    const k = String(j.k || ''), d = String(j.d || ''), x = +j.x || 0;
    if (!KEY.test(k) || !KEY.test(d) || x < 0 || x > Date.now() + 2 * D) return send(res, 400, {error: 'data'});
    const id = idOf(k);
    if (!tickets.has(id)) { tickets.set(id, {dev: idOf(d), x, at: Date.now(), claims: []}); dirty = true; }
    send(res, 200, {ok: true});
  });
  if (p === '/sub') return body(req, res, 3000, j => {
    const d = String(j.d || ''), s = j.sub;
    if (!KEY.test(d) || !s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || !s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') return send(res, 400, {error: 'sub'});
    devices.set(idOf(d), {sub: {endpoint: s.endpoint, keys: {p256dh: s.keys.p256dh, auth: s.keys.auth}}, at: Date.now()}); dirty = true;
    send(res, 200, {ok: true});
  });
  if (p === '/unsub') return body(req, res, 300, j => {
    const d = String(j.d || '');
    if (!KEY.test(d)) return send(res, 400, {error: 'key'});
    devices.delete(idOf(d)); dirty = true;
    send(res, 200, {ok: true});
  });
  if (p === '/test') return body(req, res, 300, async j => {
    const d = String(j.d || '');
    if (!KEY.test(d)) return send(res, 400, {error: 'key'});
    const ok = await push(idOf(d), {title: 'TAP MONEY', body: 'Le notifiche funzionano 👍', url: './'});
    send(res, ok ? 200 : 409, {ok});
  });
  if (p === '/claim') return body(req, res, 600, async j => {
    const t = String(j.t || '');
    if (!ID.test(t)) return send(res, 400, {error: 'id'});
    const tk = tickets.get(t);
    if (!tk) return send(res, 404, {error: 'unknown'});
    if (closed.has(t)) return send(res, 409, {error: 'closed'});
    if (tk.x && Date.now() > tk.x + GRACE) return send(res, 410, {error: 'expired'});
    if (tk.claims.length >= MAX_CLAIMS) return send(res, 429, {error: 'too many'});
    const w = clean(j.w, 40), a = +j.a, c = clean(j.c, 60);
    tk.claims.push({w, ts: Date.now()}); dirty = true;
    const who = w || 'Qualcuno';
    const amt = a > 0 && a < 100000 ? ' ' + fmt(a) : '';
    await push(tk.dev, {title: 'Pagamento da controllare', body: `${who} dice di averti pagato${amt}${c ? ' · ' + c : ''}. Controlla e segnalo come pagato.`, tag: t, url: './?c=' + t});
    send(res, 200, {ok: true});
  });
  send(res, 404, {error: 'not found'});
}).listen(PORT, HOST, () => console.log(`tapmoney api su http://${HOST}:${PORT}`));
