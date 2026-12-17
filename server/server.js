// TAP MONEY – piccolo servizio che ricorda quali richieste sono chiuse (pagate o eliminate).
// Non riceve nomi, importi o IBAN: solo un codice casuale per richiesta.
//
//   GET  /tapmoney/api/s/<id>   -> {"closed": true|false}
//   POST /tapmoney/api/close    body {"k": "<chiave>"}  -> chiude la richiesta con id = sha256(k)
//
// Solo chi ha creato il QR conosce la chiave k; nel link c'è soltanto l'id, quindi
// chi paga può controllare lo stato ma non può chiudere la richiesta di qualcun altro.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const PORT = +process.env.PORT || 8796;
const HOST = process.env.HOST || '127.0.0.1';
const FILE = process.env.DATA || path.join(__dirname, 'closed.json');
const KEEP = 48 * 3600e3;   // i QR scadono in 15 minuti: due giorni bastano e avanzano
const MAX = 100000;         // tetto di sicurezza al numero di richieste ricordate

const ID = /^[A-Za-z0-9_-]{22}$/, KEY = /^[A-Za-z0-9_-]{32}$/;
const idOf = k => crypto.createHash('sha256').update(k).digest('base64url').slice(0, 22);

const closed = new Map();   // id -> quando è stata chiusa
try { for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(FILE, 'utf8')))) if (ID.test(k) && typeof v === 'number') closed.set(k, v); } catch (e) {}

let dirty = false;
function prune() {
  const old = Date.now() - KEEP;
  for (const [k, v] of closed) if (v < old) { closed.delete(k); dirty = true; }
  while (closed.size > MAX) { closed.delete(closed.keys().next().value); dirty = true; }
}
function flush() {
  prune();
  if (!dirty) return;
  dirty = false;
  const tmp = FILE + '.tmp';
  fs.writeFile(tmp, JSON.stringify(Object.fromEntries(closed)), e => { if (!e) fs.rename(tmp, FILE, () => {}); });
}
setInterval(flush, 5000);
process.on('SIGTERM', () => { prune(); try { fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(closed))); } catch (e) {} process.exit(0); });

function send(res, code, obj) {
  res.writeHead(code, {'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff'});
  res.end(JSON.stringify(obj));
}

http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname.replace(/^\/tapmoney\/api/, '');
  let m;
  if (req.method === 'GET' && (m = p.match(/^\/s\/([^/]+)$/))) {
    if (!ID.test(m[1])) return send(res, 400, {error: 'id'});
    return send(res, 200, {closed: closed.has(m[1])});
  }
  if (req.method === 'POST' && p === '/close') {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', c => { body += c; if (body.length > 300) { send(res, 413, {error: 'size'}); req.destroy(); } });
    req.on('end', () => {
      if (res.headersSent) return;
      let k = ''; try { k = String(JSON.parse(body).k || ''); } catch (e) {}
      if (!KEY.test(k)) return send(res, 400, {error: 'key'});
      const id = idOf(k);
      if (!closed.has(id)) { closed.set(id, Date.now()); dirty = true; }
      send(res, 200, {ok: true});
    });
    return;
  }
  send(res, 404, {error: 'not found'});
}).listen(PORT, HOST, () => console.log(`tapmoney api su http://${HOST}:${PORT}`));
