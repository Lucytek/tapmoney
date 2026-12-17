{
const $ = i => document.getElementById(i);
let cfg = TM.get('cfg', null);
let items = TM.get('items', []);
let amt = '0', cur = [];   // cur: richieste mostrate nella schermata QR

const save = () => TM.set('items', items);
const num = s => { s = String(s).trim(); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return parseFloat(s) || 0; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function go(id) {
  document.querySelectorAll('.v').forEach(v => v.classList.toggle('on', v.id === id));
  window.scrollTo(0, 0);
  if (id === 'home') renderHome();
  if (id === 'hist') renderHist();
  if (id === 'scan') startCam(); else stopCam();
}
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go); });

/* ---------- impostazioni ---------- */
function openSetup(first) {
  $('setupIntro').hidden = !first;
  $('setupTtl').innerHTML = first ? 'TAP<i>MONEY</i>' : 'Impostazioni';
  $('setupTtl').className = first ? 'brand' : 'ttl';
  $('setupBack').hidden = first;
  $('sName').value = cfg?.name || '';
  avatar();
  $('sPP').value = cfg?.pq ? TM.pqUrl(cfg.pq) : cfg?.pp ? 'paypal.me/' + cfg.pp : '';
  $('sIB').value = cfg?.iban ? TM.ibanFmt(cfg.iban) : '';
  $('sErr').textContent = '';
  links = Object.assign({}, cfg?.links);
  document.querySelectorAll('#setup .mc').forEach(m => m.open = false);
  checkPP(); checkIB(); renderLinks();
  $('mcPP').open = first;
  go('setup');
}
// Iniziale del nome nel cerchio del profilo
function avatar() { $('sAv').textContent = ($('sName').value.trim().charAt(0) || '?').toUpperCase(); }
$('sName').addEventListener('input', avatar);
// Altre app collegate (Revolut, Wise, Satispay): {sigla: link senza https://}
let links = {};
const GUIDE = {
  rv: {ph: 'revolut.me/nome', s: ['Apri l\u2019app <b>Revolut</b>.', 'Cerca il tuo link <b>revolut.me/\u2026</b> o il tuo QR (dal profilo o da Richiedi).', 'Copia il link e incollalo qui, oppure carica lo <b>screenshot</b> del QR.']},
  ws: {ph: 'wise.com/pay/me/nome', s: ['Apri l\u2019app <b>Wise</b> e vai in <b>Pagamenti</b>.', 'In <b>Strumenti di pagamento</b> apri il tuo <b>Wisetag</b>.', 'Copia il link e incollalo qui, oppure carica lo <b>screenshot</b> del QR.']},
  sp: {ph: 'Link Satispay', s: ['Apri l\u2019app <b>Satispay</b> e vai nel <b>Profilo</b>.', 'Accanto al tuo nome apri il tuo <b>QR Code</b>.', 'Fai uno <b>screenshot</b> e caricalo qui.']}
};
function renderLinks() {
  const open = new Set([...document.querySelectorAll('#mcMore .mc[open]')].map(m => m.dataset.k));
  $('mcMore').innerHTML = Object.keys(TM.M).map(k => {
    const on = !!TM.linkUrl(k, links[k]), m = TM.M[k], g = GUIDE[k];
    return `<details class="mc${on ? ' on' : ''}" data-k="${k}"${open.has(k) ? ' open' : ''}>
      <summary>${TM.icon(k)}<span><b>${m.n}</b><small>${on ? 'Collegato' : 'Non collegato'}</small></span><span class="chev" aria-hidden="true">›</span></summary>
      <div class="mcb">
        ${on ? `<div class="lk"><span>${TM.esc(links[k])}</span><button class="cp" type="button" data-rm="${k}">Scollega</button></div>` : `<ol>${g.s.map(x => '<li>' + x + '</li>').join('')}</ol>`}
        <button class="b g" type="button" data-shot="${k}">${on ? 'Cambia: carica un altro QR' : 'Carica lo screenshot del QR'}</button>
        <label class="or">Oppure incolla il link<input class="f" data-in="${k}" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${g.ph}" style="margin:6px 0 0"></label>
      </div></details>`;
  }).join('');
  count();
}
function count() {
  const p = parsePP($('sPP').value);
  const n = (p.pq || p.pp ? 1 : 0) + Object.keys(TM.M).filter(k => TM.linkUrl(k, links[k])).length + (TM.ibanOk($('sIB').value) ? 1 : 0);
  $('mCount').textContent = n ? n + (n === 1 ? ' collegato' : ' collegati') : '';
}
function addLink(text) {
  const l = TM.linkFind(text); if (!l) return false;
  links[l.k] = l.v; renderLinks(); TM.toast(TM.M[l.k].n + ' collegato');
  return true;
}
$('mcMore').onclick = e => {
  const rm = e.target.closest('[data-rm]'), sh = e.target.closest('[data-shot]');
  if (rm || sh) $('sErr').textContent = '';
  if (rm) { delete links[rm.dataset.rm]; renderLinks(); }
  if (sh) { shotBtn = sh; $('ppFile').click(); }
};
// Il link si collega quando viene incollato o quando si esce dal campo, non a ogni lettera scritta.
$('mcMore').oninput = e => { if (e.inputType === 'insertFromPaste') linkTyped(e); };
$('mcMore').onchange = e => linkTyped(e);
function linkTyped(e) {
  const k = e.target.dataset.in; if (!k || !e.target.value.trim()) return;
  const l = TM.linkFind(e.target.value);
  if (l && l.k !== k) { $('sErr').textContent = 'Questo è un link ' + TM.M[l.k].n + ': l\u2019ho collegato a ' + TM.M[l.k].n + '.'; }
  else $('sErr').textContent = l ? '' : 'Questo non sembra un link ' + TM.M[k].n + ' valido.';
  addLink(e.target.value);
}
// Codici ABI delle banche italiane più diffuse, per confermare a chi appartiene l'IBAN.
const ABI = {
  '03069': 'Intesa Sanpaolo', '02008': 'UniCredit', '05034': 'Banco BPM', '01030': 'Monte dei Paschi di Siena',
  '05387': 'BPER Banca', '01005': 'BNL', '06230': 'Crédit Agricole Italia', '07601': 'Poste Italiane (BancoPosta)',
  '03015': 'Fineco', '03062': 'Banca Mediolanum', '03268': 'Banca Sella', '03475': 'ING', '03032': 'Credem',
  '05696': 'Banca Popolare di Sondrio'
};
function checkPP() {
  const p = parsePP($('sPP').value), ok = !!(p.pq || p.pp);
  $('mcPP').classList.toggle('on', ok);
  $('ppSt').textContent = p.pq ? 'Collegato' : p.pp ? 'Collegato con PayPal.me' : 'Non collegato';
  $('ppOk').hidden = !ok; $('ppRm').hidden = !ok; $('ppGuide').hidden = !!p.pq;
  if (p.pq) $('ppOk').innerHTML = '<span class="okc">✓</span> QR PayPal collegato: chi paga arriva direttamente al pagamento nell\u2019app PayPal.';
  else if (p.pp) $('ppOk').innerHTML = '<span class="okc">✓</span> Link PayPal.me valido. Con il QR PayPal chi paga fa meno passaggi.';
  $('ppShot').textContent = p.pq ? 'Cambia: carica un altro QR' : 'Carica lo screenshot del QR';
  count();
}
$('ppRm').onclick = () => { $('sPP').value = ''; checkPP(); };
/* ---------- lettura del QR PayPal da uno screenshot ---------- */
// I QR di PayPal hanno punti tondi e un logo al centro: per leggerli si sfoca un po' l'immagine.
function loadScript(src) {
  return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
}
function loadImage(file) {
  return new Promise((ok, ko) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = ko; i.src = u; });
}
function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length), win = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let sum = 0; const o = y * w;
    for (let x = -r; x <= r; x++) sum += src[o + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) { tmp[o + x] = sum / win; sum += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) { out[y * w + x] = sum / win; sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; }
  }
  return out;
}
async function readQR(file) {
  if (!window.jsQR) await loadScript('jsqr.js?v=1');
  const img = await loadImage(file), W = img.naturalWidth, H = img.naturalHeight;
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', {willReadFrequently: true});
  // zone da provare: quadrato centrale (dove sta il QR in uno screenshot), poi tutta l'immagine
  const side = Math.min(W, H);
  const zones = [[(W - side) / 2, (H - side) / 2, side, side], [0, 0, W, H], [0, H * 0.25, W, Math.min(H * 0.6, H)]];
  for (const [sx, sy, sw, sh] of zones) for (const tw of [800, 500, 1100]) {
    const s = Math.min(1, tw / sw), w = Math.round(sw * s), h = Math.round(sh * s);
    cv.width = w; cv.height = h; cx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    const px = cx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (let i = 0; i < g.length; i++) g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    for (const r of [0, 2, 3, 5, 7]) {
      const b = r ? boxBlur(boxBlur(g, w, h, r), w, h, r) : g;
      for (const thr of [0, 190, 150]) {
        const rgba = new Uint8ClampedArray(w * h * 4);
        for (let i = 0; i < b.length; i++) { const v = thr ? (b[i] > thr ? 255 : 0) : b[i]; rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = 255; }
        const res = window.jsQR(rgba, w, h, {inversionAttempts: 'attemptBoth'});
        if (res && res.data) return res.data;
      }
      await new Promise(r2 => setTimeout(r2, 0));   // lascia respirare l'interfaccia
    }
  }
  return '';
}
let shotBtn = $('ppShot');
$('ppShot').onclick = () => { shotBtn = $('ppShot'); $('ppFile').click(); };
$('ppFile').onchange = async () => {
  const f = $('ppFile').files[0]; $('ppFile').value = '';
  if (!f) return;
  const btn = shotBtn, old = btn.textContent;
  btn.disabled = true; btn.textContent = 'Sto leggendo il QR…'; $('sErr').textContent = '';
  let text = '';
  try { text = await readQR(f); } catch (e) {}
  btn.disabled = false; btn.textContent = old;
  const id = TM.pqId(text);
  if (id) { $('sPP').value = TM.pqUrl(id); checkPP(); TM.toast('QR PayPal letto'); }
  else if (addLink(text)) {}
  else $('sErr').textContent = text
    ? 'Ho letto un QR, ma non è di PayPal (“Fatti pagare”), Revolut, Wise o Satispay.'
    : 'Non sono riuscito a leggere il QR: fai uno screenshot dove si vede tutto il codice.';
};
// Il campo accetta sia il link del QR PayPal sia un link PayPal.me.
function parsePP(v) {
  const pq = TM.pqId(v); if (pq) return {pq, pp: ''};
  const u = TM.ppUser(v);
  return {pq: '', pp: /^[A-Za-z0-9]{1,40}$/.test(u) ? u : ''};
}
function checkIB() {
  const s = TM.iban($('sIB').value), h = $('ibHelp'), ok = TM.ibanOk(s);
  const bank = ok && s.startsWith('IT') ? ABI[s.slice(5, 10)] : '';
  $('mcBK').classList.toggle('on', ok);
  $('ibSt').textContent = ok ? 'Collegato' + (bank ? ' · ' + bank : '') : 'Non collegato';
  count();
  if (!s) { h.textContent = 'Così può pagarti chiunque, da qualsiasi banca.'; return; }
  if (s.length < 15) { h.textContent = 'Continua a scrivere…'; return; }
  if (s.startsWith('IT') && s.length !== 27) { h.innerHTML = `<span class="koc">✗</span> Un IBAN italiano ha 27 caratteri, questo ne ha ${s.length}.`; return; }
  if (!ok) { h.innerHTML = '<span class="koc">✗</span> C’è un errore: probabilmente una cifra sbagliata o invertita.'; return; }
  h.innerHTML = '<span class="okc">✓</span> IBAN corretto' + (bank ? ' · ' + TM.esc(bank) : s.startsWith('IT') ? '' : ' · conto estero (' + TM.esc(s.slice(0, 2)) + ')');
}
$('sPP').oninput = checkPP;
$('sIB').oninput = checkIB;
$('setupBack').onclick = () => go('home');
$('goSet').onclick = () => openSetup(false);
$('sSave').onclick = () => {
  const name = $('sName').value.trim(), raw = $('sPP').value.trim(), {pq, pp} = parsePP(raw), ib = TM.iban($('sIB').value);
  const err = m => { $('sErr').textContent = m; };
  if (!name) return err('Scrivi il tuo nome: lo vede chi ti paga.');
  if (raw && !pq && !pp) return err('Il link PayPal non è valido: incolla il link del QR o il tuo PayPal.me.');
  if (ib && !TM.ibanOk(ib)) return err('L’IBAN non sembra corretto: controllalo.');
  const lk = {};
  for (const k in links) if (TM.linkUrl(k, links[k])) lk[k] = links[k];
  if (!pq && !pp && !ib && !Object.keys(lk).length) return err('Serve almeno un modo per farti pagare.');
  cfg = {name, pp, pq, iban: ib, links: lk};
  TM.set('cfg', cfg);
  go('home');
};

/* ---------- home ---------- */
function renderHome() {
  const w = items.filter(i => !i.ok);
  $('hello').textContent = 'Ciao ' + cfg.name.split(' ')[0] + ', ti devono ancora';
  $('owed').textContent = TM.fmt(w.reduce((s, i) => s + i.amt, 0));
  $('owedN').textContent = w.length ? (w.length === 1 ? '1 richiesta in attesa' : w.length + ' richieste in attesa') : 'Nessuno ti deve niente';
  const ms = [(cfg.pq || cfg.pp) && 'pp', ...Object.keys(cfg.links || {}).filter(k => TM.M[k]), cfg.iban && 'bk'].filter(Boolean);
  $('hMeth').innerHTML = ms.map(TM.icon).join('');
  const got = items.filter(i => i.ok).reduce((s, i) => s + i.amt, 0);
  $('hGot').textContent = got ? 'Incassato ' + TM.fmt(got) : '';
  // In home solo gli ultimi 4: gli altri stanno nello storico.
  $('list').innerHTML = items.length ? items.slice(0, 4).map(rowHtml).join('') : '<p class="empty">Ancora nessuna richiesta.<br>Tocca <b>Ricevi</b> per creare il primo QR.</p>';
  $('goHist').hidden = !items.length;
  $('goHist').textContent = items.length > 4 ? `Vedi tutti (${items.length}) ›` : 'Storico ›';
}
function rowHtml(i) {
  return `
    <button class="row" data-id="${i.id}">
      <span class="av ${i.ok ? 'ok' : 'wait'}">${TM.esc((i.who || '?').charAt(0).toUpperCase())}</span>
      <span class="who">${TM.esc(i.who || 'Qualcuno')}<small>${TM.esc(i.note || 'Senza causale')} · ${new Date(i.ts).toLocaleDateString('it-IT', {day: 'numeric', month: 'short'})}</small></span>
      <span class="amt">${i.ok ? '+' : ''}${TM.fmt(i.amt)}<small class="pill ${i.ok ? 'ok' : 'wait'}">${i.ok ? 'Pagato' : 'In attesa'}</small></span>
    </button>`;
}
let qFrom = 'home';   // da dove si è aperto il QR, per tornare lì
function openRow(e, from) {
  const r = e.target.closest('.row'); if (!r) return;
  const it = items.find(i => i.id === r.dataset.id); if (!it) return;
  cur = it.group ? items.filter(i => i.group === it.group) : [it];
  qFrom = from; showQR(it);
}
$('list').onclick = e => openRow(e, 'home');
$('hList').onclick = e => openRow(e, 'hist');
$('goHist').onclick = () => go('hist');

/* ---------- storico: tutti i movimenti, divisi per mese e anno ---------- */
function renderHist() {
  const got = items.filter(i => i.ok).reduce((s, i) => s + i.amt, 0), wait = items.filter(i => !i.ok).reduce((s, i) => s + i.amt, 0);
  $('hSum').innerHTML = `<div><small>Incassato</small><b>${TM.fmt(got)}</b></div><div><small>In attesa</small><b>${TM.fmt(wait)}</b></div>`;
  const groups = new Map();
  for (const i of [...items].sort((a, b) => b.ts - a.ts)) {
    const d = new Date(i.ts), k = d.getFullYear() * 12 + d.getMonth();
    if (!groups.has(k)) groups.set(k, {d, rows: []});
    groups.get(k).rows.push(i);
  }
  $('hList').innerHTML = groups.size ? [...groups.values()].map(g => {
    const name = g.d.toLocaleDateString('it-IT', {month: 'long', year: 'numeric'});
    const paid = g.rows.filter(i => i.ok).reduce((s, i) => s + i.amt, 0);
    return `<div class="sect"><span>${name.charAt(0).toUpperCase() + name.slice(1)}</span><span class="mtot">${g.rows.length} ${g.rows.length === 1 ? 'movimento' : 'movimenti'} · +${TM.fmt(paid)}</span></div><div class="lst">${g.rows.map(rowHtml).join('')}</div>`;
  }).join('') : '<p class="empty">Ancora nessun movimento.</p>';
}

/* ---------- ricevi ---------- */
$('goRecv').onclick = () => { qFrom = 'home'; amt = '0'; $('amt').textContent = amt; $('rWho').value = ''; $('rNote').value = ''; $('mkqr').disabled = true; go('recv'); };
$('pad').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'].map(k => `<button class="key" data-k="${k}" aria-label="${k === '⌫' ? 'Cancella' : k}">${k}</button>`).join('');
$('pad').onclick = e => {
  const k = e.target.closest('.key')?.dataset.k; if (!k) return;
  let a = amt;
  if (k === '⌫') a = a.slice(0, -1) || '0';
  else if (k === ',') { if (!a.includes(',')) a += ','; }
  else if (a === '0') a = k;
  else if (!/,\d\d$/.test(a) && a.replace(',', '').length < 6) a += k;
  amt = a; $('amt').textContent = a;
  $('mkqr').disabled = num(a) <= 0;
};
$('mkqr').onclick = () => {
  const a = Math.round(num(amt) * 100) / 100; if (a <= 0) return;
  const it = {id: newId(), who: $('rWho').value.trim(), note: $('rNote').value.trim(), amt: a, ts: Date.now(), ok: false};
  items.unshift(it); save(); cur = [it]; showQR(it);
};

/* ---------- dividi conto ---------- */
let spN = 2;
function spCalc() {
  const tot = num($('spTot').value), q = Math.round(tot / spN * 100) / 100;
  $('spN').textContent = spN;
  $('spOut').hidden = !(tot > 0);
  $('spOut').innerHTML = tot > 0 ? `<small>A testa</small><b>${TM.fmt(q)}</b><span>${spN - 1} ${spN - 1 === 1 ? 'persona deve' : 'persone devono'} pagarti · in tutto ${TM.fmt(q * (spN - 1))}</span>` : '';
  $('spGo').disabled = !(tot > 0);
  return q;
}
$('goSplit').onclick = () => { qFrom = 'home'; $('spTot').value = ''; $('spNote').value = ''; spN = 2; spCalc(); go('split'); };
$('spTot').oninput = spCalc;
$('spMinus').onclick = () => { spN = Math.max(2, spN - 1); spCalc(); };
$('spPlus').onclick = () => { spN = Math.min(30, spN + 1); spCalc(); };
$('spGo').onclick = () => {
  const q = spCalc(); if (q <= 0) return;
  const g = newId(), note = $('spNote').value.trim() || 'Conto diviso', ts = Date.now();
  const made = [];
  for (let k = 1; k < spN; k++) made.push({id: newId(), group: g, who: 'Persona ' + k, note, amt: q, ts, ok: false});
  items = made.concat(items); save(); cur = made; showQR(made[0]);
};

/* ---------- QR ---------- */
/* Scadenza: ogni QR vale 15 minuti. La chiave (tk) resta qui; nel link vanno solo id (t) e scadenza (x). */
async function ticket(force) {
  const lead = cur[0];
  if (!force && lead.tk && lead.tid && lead.tx > Date.now() + 15e3) return;
  const k = TM.newKey(), id = await TM.idOf(k), x = Date.now() + TM.TTL;
  cur.forEach(i => { i.tk = k; i.tid = id; i.tx = x; });
  save();
}
// Chiude la pagina di chi paga. Se il servizio non risponde, riprova più tardi.
function closeReq(k) {
  if (!k) return;
  const q = TM.get('closeQ', []); if (!q.includes(k)) q.push(k); TM.set('closeQ', q.slice(-200));
  flushClose();
}
let flushing = false;
async function flushClose() {
  if (flushing) return; flushing = true;
  const q = TM.get('closeQ', []), rest = [];
  for (const k of q) if (!(await TM.close(k))) rest.push(k);
  TM.set('closeQ', rest); flushing = false;
}
addEventListener('online', flushClose);
function payLink(it) {
  const d = {n: cfg.name, a: it.amt, t: it.tid, x: it.tx};
  if (it.note) d.c = it.note;
  if (cfg.pq) d.pq = cfg.pq; else if (cfg.pp) d.pp = cfg.pp;
  if (cfg.iban) d.ib = cfg.iban;
  if (cfg.links && Object.keys(cfg.links).length) d.m = cfg.links;
  return new URL('p.html#' + TM.enc(d), location.href).href;
}
// QR del bonifico SEPA (standard EPC069-12): lo leggono le app delle banche, non la fotocamera.
function epcText(it) {
  return ['BCD', '002', '1', 'SCT', '', cfg.name.slice(0, 70), cfg.iban, 'EUR' + it.amt.toFixed(2), '', '', (it.note || 'TAP MONEY').slice(0, 140), ''].join('\n');
}
let qIt = null;
// Un solo QR: apre la pagina dove chi paga sceglie PayPal o banca.
function qMode() {
  drawQR(link, 'L');
  const ms = [(cfg.pq || cfg.pp) && 'pp', ...Object.keys(cfg.links || {}).filter(k => TM.M[k]), cfg.iban && 'bk'].filter(Boolean);
  $('qIcons').innerHTML = ms.map(TM.icon).join('');
}
function drawQR(text, level) {
  const q = qrcode(0, level || 'L'); q.addData(text); q.make();
  const n = q.getModuleCount(), cell = 10, c = $('qr');
  c.width = c.height = n * cell;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(k * cell, r * cell, cell, cell);
}
let link = '', qTick = 0;
async function showQR(it) {
  qIt = it;
  if (cur.some(i => !i.ok)) await ticket(false);
  link = payLink(cur[0]);
  const group = cur.length > 1;
  $('qAmt').textContent = TM.fmt(it.amt) + (group ? ' a testa' : '');
  $('qSub').textContent = [group ? cur.length + ' persone' : it.who, it.note].filter(Boolean).join(' · ');
  qMode();
  qState();
  $('qDel').classList.remove('arm'); delArmed = 0;
  go('qrv');
}
// Conto alla rovescia sotto al QR; a tempo scaduto il QR si copre.
function qTimer() {
  const on = document.querySelector('.v.on')?.id === 'qrv';
  if (!on) { clearInterval(qTick); qTick = 0; return; }
  const open = cur.some(i => !i.ok), x = cur[0].tx || 0, exp = open && x <= Date.now();
  $('qTime').hidden = !open;
  $('qRenew').hidden = !exp;
  document.querySelector('#qrv .qr').classList.toggle('exp', exp || !open);
  $('qTime').className = 'qtime' + (exp ? ' end' : x - Date.now() < 120e3 ? ' soon' : '');
  $('qTime').textContent = exp ? 'Scaduto: non si può più pagare' : 'Valido ancora ' + TM.left(x);
  $('qShare').disabled = exp || !open;
}
$('qRenew').onclick = async () => {
  await ticket(true); link = payLink(cur[0]); qMode(); qTimer();
  TM.toast('Nuovo QR valido 15 minuti');
};
function qState() {
  if (!qTick) qTick = setInterval(qTimer, 1000);
  setTimeout(qTimer);
  const left = cur.filter(i => !i.ok).length, n = cur.length;
  $('qPill').className = 'pill2 ' + (left ? 'wait' : 'ok');
  if (n > 1) {
    $('qPill').textContent = left ? `Pagati ${n - left} su ${n}` : 'Hanno pagato tutti';
    $('qState').textContent = left ? 'Tutti inquadrano lo stesso QR. Segna ogni pagamento quando arriva.' : '';
    $('qPaid').textContent = left ? 'Segna un pagamento' : 'Tutti pagati';
  } else {
    $('qPill').textContent = left ? 'In attesa' : 'Pagato';
    $('qState').textContent = left ? 'Quando ti arriva la notifica del pagamento, segnalo come pagato.' : '';
    $('qPaid').textContent = left ? 'Segna come pagato' : 'Pagato';
  }
  $('qPaid').disabled = !left;
}
$('qBack').onclick = () => go(qFrom);
$('qPaid').onclick = () => {
  const it = cur.find(i => !i.ok); if (!it) return;
  it.ok = true; it.paidAt = Date.now(); save(); qState();
  TM.toast('Segnato: +' + TM.fmt(it.amt));
  // Pagato da tutti: la pagina di pagamento si chiude per chi la riapre.
  if (!cur.some(i => !i.ok)) { closeReq(cur[0].tk); setTimeout(() => go(qFrom), 700); }
};
$('qShare').onclick = async () => {
  const text = `${cfg.name} ti chiede ${TM.fmt(cur[0].amt)}${cur[0].note ? ' per ' + cur[0].note : ''}`;
  if (navigator.share) { try { await navigator.share({title: 'TAP MONEY', text, url: link}); return; } catch (e) { if (e.name === 'AbortError') return; } }
  TM.toast(await TM.copy(link) ? 'Link copiato' : 'Copia non riuscita');
};
let delArmed = 0;
$('qDel').onclick = () => {
  if (Date.now() - delArmed > 3000) { delArmed = Date.now(); $('qDel').classList.add('arm'); TM.toast('Tocca di nuovo il cestino per eliminare'); setTimeout(() => { if (Date.now() - delArmed >= 3000) $('qDel').classList.remove('arm'); }, 3100); return; }
  const ids = new Set(cur.map(i => i.id));
  if (cur.some(i => !i.ok)) closeReq(cur[0].tk);
  items = items.filter(i => !ids.has(i.id)); save();
  $('qDel').classList.remove('arm'); delArmed = 0;
  go(qFrom);
};

/* ---------- scansiona: fotocamera dentro l'app ---------- */
let camStream = null, camRaf = 0, camRun = 0;
async function startCam() {
  const run = ++camRun;
  $('camErr').hidden = true; $('scRes').hidden = true; $('cam').hidden = false;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return camFail('Qui la fotocamera non si può usare: scegli una foto del QR.');
  try {
    if (!window.jsQR) await loadScript('jsqr.js?v=1');
    const s = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}}, audio: false});
    if (run !== camRun) { s.getTracks().forEach(t => t.stop()); return; }   // nel frattempo sei uscito
    camStream = s;
  } catch (e) {
    return camFail(e && e.name === 'NotAllowedError'
      ? 'Non hai dato il permesso alla fotocamera. Puoi darlo da Impostazioni › Safari › Fotocamera, oppure scegliere una foto del QR.'
      : 'Fotocamera non disponibile: scegli una foto del QR.');
  }
  const v = $('camV'); v.srcObject = camStream;
  try { await v.play(); } catch (e) {}
  const c = document.createElement('canvas'), x = c.getContext('2d', {willReadFrequently: true});
  let n = 0;
  const tick = () => {
    if (!camStream || run !== camRun) return;
    // un fotogramma su due, rimpicciolito: basta per leggere il QR e non scalda il telefono
    if ((n++ & 1) === 0 && v.readyState >= 2 && v.videoWidth) {
      const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
      c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
      x.drawImage(v, 0, 0, c.width, c.height);
      const r = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, {inversionAttempts: 'dontInvert'});
      if (r && r.data) return onScan(r.data);
    }
    camRaf = requestAnimationFrame(tick);
  };
  camRaf = requestAnimationFrame(tick);
}
function stopCam() {
  camRun++;
  cancelAnimationFrame(camRaf);
  if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; }
  const v = document.getElementById('camV'); if (v) v.srcObject = null;
}
function camFail(m) { stopCam(); $('cam').hidden = true; $('camErrT').textContent = m; $('camErr').hidden = false; }
// Cosa fare con il QR letto
function onScan(text) {
  stopCam();
  if (navigator.vibrate) navigator.vibrate(40);
  let u = null; try { u = new URL(String(text).trim()); } catch (e) {}
  const pay = new URL('p.html', location.href);
  // Richiesta TAP MONEY: si apre qui, dentro l'app
  if (u && u.origin === pay.origin && u.pathname === pay.pathname && u.hash.length > 1) { location.href = pay.href + u.hash; return; }
  $('cam').hidden = true;
  const again = '<button class="b g" type="button" data-again>Scansiona di nuovo</button>';
  const ic = p => `<span class="srIc" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg></span>`;
  if (u && /^https?:$/.test(u.protocol)) {
    // Altri link: prima si mostra dove portano, poi si apre solo se lo vuoi tu
    $('scRes').innerHTML = ic('<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>')
      + `<small>Questo QR apre un sito</small><b>${TM.esc(u.hostname)}</b><p class="srNote">Non è una richiesta TAP MONEY: aprilo solo se ti fidi.</p><a class="b p" href="${TM.esc(u.href)}" rel="noopener noreferrer">Apri il sito</a>${again}`;
  } else {
    $('scRes').innerHTML = ic('<path d="M5 6h14M5 12h14M5 18h9"/>')
      + `<small>Il QR contiene del testo</small><b>${TM.esc(String(text).slice(0, 300))}</b><button class="b p" type="button" data-copy>Copia il testo</button>${again}`;
  }
  $('scRes').hidden = false;
  $('scRes').onclick = async e => {
    if (e.target.closest('[data-again]')) startCam();
    if (e.target.closest('[data-copy]')) TM.toast(await TM.copy(String(text)) ? 'Testo copiato' : 'Copia non riuscita');
  };
}
$('goScan').onclick = () => go('scan');
$('scPhoto').onclick = () => $('scFile').click();
$('scFile').onchange = async () => {
  const f = $('scFile').files[0]; $('scFile').value = ''; if (!f) return;
  stopCam();
  const b = $('scPhoto'); b.disabled = true; $('scPhotoT').textContent = 'Sto leggendo il QR…';
  let t = ''; try { t = await readQR(f); } catch (e) {}
  b.disabled = false; $('scPhotoT').textContent = 'Scegli una foto del QR';
  if (t) onScan(t); else { camFail('Non ho trovato un QR nella foto. Riprova con una foto più nitida.'); }
};
// Se esci dall'app con la fotocamera accesa, si spegne; quando torni riparte.
document.addEventListener('visibilitychange', () => {
  const on = document.querySelector('.v.on');
  if (document.hidden) stopCam(); else if (on && on.id === 'scan' && $('scRes').hidden) startCam();
});

/* ---------- avvio ---------- */
if (cfg) go('home'); else openSetup(true);
flushClose();
}
