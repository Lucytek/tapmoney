{
const $ = i => document.getElementById(i);
let cfg = TM.get('cfg', null);
let items = TM.get('items', []);
let amt = '0', cur = [];   // cur: richieste mostrate nella schermata QR

const save = () => TM.set('items', items);
const num = s => { s = String(s).trim(); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return parseFloat(s) || 0; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// Chiave segreta di questo telefono: serve al servizio per sapere a chi mandare i "Ho pagato".
const devKey = () => { let k = TM.get('dk', ''); if (!/^[A-Za-z0-9_-]{32}$/.test(k)) { k = TM.newKey(); TM.set('dk', k); } return k; };
const DAY = 864e5;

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
  checkPP(); checkIB(); renderLinks(); nfState(); lkState();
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
  cfg = Object.assign({}, cfg, {name, pp, pq, iban: ib, links: lk});   // tiene anche il Face ID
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
  // Pagamenti che qualcuno dice di aver fatto: da controllare
  const chk = items.filter(claimed);
  $('claimsBar').hidden = !chk.length;
  $('claimsBar').innerHTML = chk.length ? `<span class="bell" aria-hidden="true"></span><span><b>${chk.length === 1 ? TM.esc(chk[0].who || 'Qualcuno') + ' dice di averti pagato' : chk.length + ' pagamenti da controllare'}</b><small>Tocca per controllare e segnare come pagato</small></span><span class="chev" aria-hidden="true">›</span>` : '';
  $('claimsBar').onclick = () => { const it = chk[0]; if (!it) return; cur = it.group ? items.filter(i => i.group === it.group) : [it]; qFrom = 'home'; showQR(it); };
  pollClaims();
}
function rowHtml(i) {
  return `
    <button class="row" data-id="${i.id}">
      <span class="av ${i.ok ? 'ok' : 'wait'}">${TM.esc((i.who || '?').charAt(0).toUpperCase())}</span>
      <span class="who">${TM.esc(i.who || 'Qualcuno')}<small>${TM.esc(i.note || 'Senza causale')} · ${new Date(i.ts).toLocaleDateString('it-IT', {day: 'numeric', month: 'short'})}${age(i)}</small></span>
      <span class="amt">${i.ok ? '+' : ''}${TM.fmt(i.amt)}<small class="pill ${i.ok ? 'ok' : claimed(i) ? 'chk' : 'wait'}">${i.ok ? 'Pagato' : claimed(i) ? 'Da controllare' : 'In attesa'}</small></span>
    </button>`;
}
// Promemoria: chi ti deve soldi da 2 giorni o più viene evidenziato.
function age(i) {
  const n = Math.floor((Date.now() - i.ts) / DAY);
  return !i.ok && n >= 2 ? ` · <b class="late">da ${n} giorni</b>` : '';
}
// Amici frequenti: i nomi usati più spesso, suggeriti mentre scrivi.
function friends() {
  const c = new Map();
  for (const i of items) { const w = (i.who || '').trim(); if (w && !/^Persona \d+$/.test(w)) c.set(w, (c.get(w) || 0) + 1); }
  return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(e => e[0]);
}
function renderFriends() {
  const f = friends();
  $('friends').innerHTML = f.map(n => `<option value="${TM.esc(n)}"></option>`).join('');
  $('rFriends').innerHTML = f.slice(0, 6).map(n => `<button class="fchip" type="button">${TM.esc(n)}</button>`).join('');
}
$('rFriends').onclick = e => {
  const b = e.target.closest('.fchip'); if (!b) return;
  $('rWho').value = b.textContent;
  document.querySelectorAll('#rFriends .fchip').forEach(x => x.classList.toggle('on', x === b));
};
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
  // Chi ti deve di più (solo richieste con un nome)
  const debt = new Map();
  for (const i of items) if (!i.ok && realName(i.who)) debt.set(i.who, cents((debt.get(i.who) || 0) + i.amt));
  const top = [...debt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  $('hDebt').innerHTML = top.length ? `<div class="sect"><span>Chi ti deve di più</span></div><div class="lst">${top.map(([w, a]) => `<div class="row dr"><span class="av wait">${TM.esc(w.charAt(0).toUpperCase())}</span><span class="who">${TM.esc(w)}<small>${items.filter(i => !i.ok && i.who === w).length} da pagare</small></span><span class="amt">${TM.fmt(a)}</span></div>`).join('')}</div>` : '';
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
$('goRecv').onclick = () => { qFrom = 'home'; amt = '0'; $('amt').textContent = amt; $('rWho').value = ''; $('rNote').value = ''; $('mkqr').disabled = true; renderFriends(); go('recv'); };
$('rWho').oninput = () => document.querySelectorAll('#rFriends .fchip').forEach(x => x.classList.toggle('on', x.textContent === $('rWho').value.trim()));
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
// Tu sei compreso. Con quote uguali gli altri pagano la quota arrotondata per difetto
// e i centesimi che avanzano li metti tu; con quote diverse ognuno ha il suo QR.
let spN = 2, spCustom = false, spRows = [];   // spRows: [{who, amt}] per gli altri
const cents = v => Math.round(v * 100) / 100;
const eur = v => v.toFixed(2).replace('.', ',');
function spRender() {
  const tot = num($('spTot').value);
  while (spRows.length < spN - 1) spRows.push({who: '', amt: 0});
  spRows.length = spN - 1;
  if (!spCustom) { const q = Math.floor(tot / spN * 100) / 100; spRows.forEach(r => r.amt = q); }
  $('spN').textContent = spN;
  $('spPeople').innerHTML = spRows.map((r, i) => `<div class="prow">
      <span class="av wait">${TM.esc((r.who || String(i + 1)).charAt(0).toUpperCase())}</span>
      <input class="pn" data-i="${i}" value="${TM.esc(r.who)}" placeholder="Persona ${i + 1}" list="friends" autocomplete="off" aria-label="Nome della persona ${i + 1}">
      <input class="pa" data-i="${i}" inputmode="decimal" value="${tot > 0 ? eur(r.amt) : ''}" placeholder="0,00" autocomplete="off" aria-label="Quota della persona ${i + 1}"><span class="eur">€</span>
    </div>`).join('');
  spCalc();
}
function spCalc() {
  const tot = num($('spTot').value), others = cents(spRows.reduce((s, r) => s + r.amt, 0)), mine = cents(tot - others);
  const same = spRows.every(r => r.amt === spRows[0].amt);
  $('spEq').hidden = !spCustom;
  $('spErr').textContent = !(tot > 0) ? '' : mine < 0 ? 'Le quote superano il totale di ' + TM.fmt(-mine) + '.' : spRows.some(r => !(r.amt > 0)) ? 'Ogni persona deve avere una quota.' : '';
  $('spOut').hidden = !(tot > 0);
  $('spOut').innerHTML = !(tot > 0) ? '' : same
    ? `<small>A testa</small><b>${TM.fmt(spRows[0].amt)}</b><span>${spRows.length} ${spRows.length === 1 ? 'persona deve' : 'persone devono'} pagarti · la tua parte ${TM.fmt(Math.max(0, mine))}</span>`
    : `<small>Quote diverse</small><b>${TM.fmt(others)}</b><span>da ${spRows.length} persone · la tua parte ${TM.fmt(Math.max(0, mine))}</span>`;
  $('spGo').disabled = !(tot > 0) || !!$('spErr').textContent;
  $('spGo').textContent = same ? 'Genera QR' : 'Genera un QR a testa';
}
$('goSplit').onclick = () => { qFrom = 'home'; $('spTot').value = ''; $('spNote').value = ''; spN = 2; spCustom = false; spRows = []; renderFriends(); spRender(); go('split'); };
$('spTot').oninput = () => { spCustom = false; spRender(); };
$('spMinus').onclick = () => { spN = Math.max(2, spN - 1); spRender(); };
$('spPlus').onclick = () => { spN = Math.min(30, spN + 1); spRender(); };
$('spEq').onclick = () => { spCustom = false; spRender(); };
$('spPeople').oninput = e => {
  const t = e.target, r = spRows[+t.dataset.i]; if (!r) return;
  if (t.classList.contains('pn')) { r.who = t.value.trim(); t.previousElementSibling.textContent = (r.who || String(+t.dataset.i + 1)).charAt(0).toUpperCase(); }
  if (t.classList.contains('pa')) { r.amt = cents(num(t.value)); spCustom = true; spCalc(); }
};
$('spPeople').addEventListener('focusout', e => {
  const t = e.target; if (!t.classList.contains('pa')) return;
  const r = spRows[+t.dataset.i]; t.value = r.amt > 0 ? eur(r.amt) : '';
});
$('spGo').onclick = () => {
  spCalc(); if ($('spGo').disabled) return;
  const g = newId(), note = $('spNote').value.trim() || 'Conto diviso', ts = Date.now();
  const same = spRows.every(r => r.amt === spRows[0].amt);
  const made = spRows.map((r, k) => ({id: newId(), group: g, split: same ? 'eq' : 'cu', who: r.who || 'Persona ' + (k + 1), note, amt: r.amt, ts, ok: false}));
  items = made.concat(items); save(); cur = made; showQR(made[0]);
};

/* ---------- QR ---------- */
// Conto diviso a quote uguali: un solo QR per tutti. A quote diverse: un QR per persona.
let qIt = null, qSel = 0;
const eqItem = i => !!i.group && i.split !== 'cu';
const isEq = () => cur.length > 1 && eqItem(cur[0]);
const unit = () => isEq() || cur.length === 1 ? cur : [cur[qSel]];
const realName = w => w && !/^Persona \d+$/.test(w) ? w : '';

/* Scadenza: ogni QR vale 10 minuti. La chiave (tk) resta qui; nel link vanno solo id (t) e scadenza (x). */
async function ticket(force) {
  const u = unit(), lead = u[0];
  if (!force && lead.tk && lead.tid && lead.tx > Date.now() + 15e3) return;
  const k = TM.newKey(), id = await TM.idOf(k), x = Date.now() + TM.TTL;
  u.forEach(i => { i.tk = k; i.tid = id; i.tx = x; });
  save();
  TM.post('open', {k, d: devKey(), x});   // così chi paga può dire "Ho pagato"
}
// Link fisso per i promemoria in chat: non scade, si chiude quando segni pagato.
async function fixedTicket() {
  const u = unit(), lead = u[0];
  if (lead.fk && lead.fid) return;
  const k = TM.newKey(), id = await TM.idOf(k);
  u.forEach(i => { i.fk = k; i.fid = id; });
  save();
  await TM.post('open', {k, d: devKey(), x: 0});
}
// Chiude la pagina di chi paga. Se il servizio non risponde, riprova più tardi.
function closeReq(k) {
  if (!k) return;
  const q = TM.get('closeQ', []); if (!q.includes(k)) q.push(k); TM.set('closeQ', q.slice(-200));
  flushClose();
}
const closeKeys = list => new Set(list.flatMap(i => [i.tk, i.fk]).filter(Boolean)).forEach(closeReq);
let flushing = false;
async function flushClose() {
  if (flushing) return; flushing = true;
  const failed = new Set();
  for (;;) {
    const k = TM.get('closeQ', []).find(x => !failed.has(x)); if (!k) break;
    if (await TM.close(k)) TM.set('closeQ', TM.get('closeQ', []).filter(x => x !== k)); else failed.add(k);
  }
  flushing = false;
}
addEventListener('online', flushClose);

function payLink(it, fixed) {
  const d = {n: cfg.name, a: it.amt, t: fixed ? it.fid : it.tid};
  if (fixed) d.f = 1; else d.x = it.tx;
  if (it.note) d.c = it.note;
  if (isEq()) d.g = cur.filter(i => !i.ok).map(i => i.who);   // chi paga sceglie il suo nome
  else if (realName(it.who)) d.w = it.who;
  if (cfg.pq) d.pq = cfg.pq; else if (cfg.pp) d.pp = cfg.pp;
  if (cfg.iban) d.ib = cfg.iban;
  if (cfg.links && Object.keys(cfg.links).length) d.m = cfg.links;
  return new URL('p.html#' + TM.encPay(d), location.href).href;
}
// Un solo QR: apre la pagina dove chi paga sceglie come pagare.
function qMode() {
  TM.drawQR($('qr'), link);
  const ms = [(cfg.pq || cfg.pp) && 'pp', ...Object.keys(cfg.links || {}).filter(k => TM.M[k]), cfg.iban && 'bk'].filter(Boolean);
  $('qIcons').innerHTML = ms.map(TM.icon).join('');
}
let link = '', qTick = 0;
async function renderQR() {
  const u = unit(), it = u[0], group = cur.length > 1;
  if (u.some(i => !i.ok)) await ticket(false);
  link = payLink(it, false);
  $('qAmt').textContent = TM.fmt(it.amt) + (isEq() ? ' a testa' : '');
  $('qSub').textContent = [isEq() ? cur.length + ' persone' : it.who, it.note].filter(Boolean).join(' · ');
  $('qPeople').hidden = !group;
  if (group) $('qPeople').innerHTML = cur.map((i, k) => `<button class="pchip${k === qSel ? ' on' : ''}${i.ok ? ' ok' : claimed(i) ? ' chk' : ''}" data-k="${k}" type="button">${i.ok ? '✓ ' : ''}${TM.esc(i.who)}${isEq() ? '' : ' · ' + TM.fmt(i.amt)}</button>`).join('');
  qMode();
  qState();
}
async function showQR(it) {
  qIt = it; qSel = Math.max(0, cur.indexOf(it));
  if (cur[qSel].ok) { const f = cur.findIndex(i => !i.ok); if (f >= 0) qSel = f; }
  $('qDel').classList.remove('arm'); delArmed = 0;
  await renderQR();
  go('qrv');
  pollClaims(true);
}
$('qPeople').onclick = e => { const b = e.target.closest('.pchip'); if (!b) return; qSel = +b.dataset.k; renderQR(); };
// Conto alla rovescia sotto al QR; a tempo scaduto il QR si copre.
function qTimer() {
  const on = document.querySelector('.v.on')?.id === 'qrv';
  if (!on) { clearInterval(qTick); qTick = 0; return; }
  const u = unit(), open = u.some(i => !i.ok), x = u[0].tx || 0, exp = open && x <= Date.now();
  $('qTime').hidden = !open;
  $('qRenew').hidden = !exp;
  document.querySelector('#qrv .qr').classList.toggle('exp', exp || !open);
  $('qTime').className = 'qtime' + (exp ? ' end' : x - Date.now() < 120e3 ? ' soon' : '');
  $('qTime').textContent = exp ? 'Scaduto: non si può più pagare' : 'Valido ancora ' + TM.left(x);
  $('qShare').disabled = !open;
  $('qShareT').textContent = remindMode() ? 'Ricorda' : 'Link';
  if (Date.now() - lastPoll > 5000) pollClaims(true);
}
// Dopo un'ora (o a QR scaduto) il tasto diventa "Ricorda": manda un link fisso in chat.
const remindMode = () => { const it = unit()[0]; return Date.now() - it.ts > 3600e3 || !(it.tx > Date.now()); };
$('qRenew').onclick = async () => {
  await ticket(true); await renderQR();
  TM.toast('Nuovo QR valido 10 minuti');
};
function qState() {
  if (!qTick) qTick = setInterval(qTimer, 1000);
  setTimeout(qTimer);
  const left = cur.filter(i => !i.ok).length, n = cur.length, sel = cur[qSel] || cur[0];
  $('qPill').className = 'pill2 ' + (left ? (n === 1 && claimed(sel) ? 'chk' : 'wait') : 'ok');
  if (n > 1) {
    $('qPill').textContent = left ? `Pagati ${n - left} su ${n}` : 'Hanno pagato tutti';
    $('qState').textContent = !left ? '' : isEq() ? 'Tutti inquadrano lo stesso QR. Tocca il nome di chi ha pagato e segnalo.' : 'Un QR a testa: tocca un nome per mostrare il suo.';
    $('qPaid').textContent = sel.ok ? 'Ha già pagato' : 'Segna ' + (sel.who.length > 14 ? 'come pagato' : sel.who + ' pagato');
  } else {
    $('qPill').textContent = sel.ok ? 'Pagato' : claimed(sel) ? 'Da controllare' : 'In attesa';
    $('qState').textContent = sel.ok ? '' : 'Quando ti arriva il pagamento, segnalo come pagato.';
    $('qPaid').textContent = sel.ok ? 'Pagato' : 'Segna come pagato';
  }
  $('qPaid').disabled = sel.ok;
  // "Ho pagato" mandato da chi paga
  const cl = (unit()[0].claims || []).filter(c => !cur.some(p => p.ok && eqItem(p) && p.who === c.w));
  const names = [...new Set(cl.map(c => c.w || 'Qualcuno'))];
  $('qClaim').hidden = !left || !names.length || (!isEq() && unit()[0].ok);
  $('qClaim').innerHTML = names.length ? `<span class="bell" aria-hidden="true"></span><span><b>${TM.esc(names.join(', '))}</b> ${names.length > 1 ? 'dicono' : 'dice'} di averti pagato. Controlla che i soldi siano arrivati.</span>` : '';
  if (!$('qClaim').hidden) $('qState').textContent = '';
}
$('qBack').onclick = () => go(qFrom);
$('qPaid').onclick = () => {
  const it = cur[qSel] && !cur[qSel].ok ? cur[qSel] : cur.find(i => !i.ok); if (!it) return;
  it.ok = true; it.paidAt = Date.now(); save();
  TM.toast('Segnato: +' + TM.fmt(it.amt));
  // La pagina di pagamento si chiude per chi la riapre (nel conto a quote uguali quando hanno pagato tutti).
  if (!isEq()) closeKeys([it]); else if (!cur.some(i => !i.ok)) closeKeys(cur);
  if (!cur.some(i => !i.ok)) { qState(); setTimeout(() => go(qFrom), 700); return; }
  qSel = cur.findIndex(i => !i.ok);
  renderQR();
};
$('qShare').onclick = async () => {
  const it = unit()[0], remind = remindMode();
  let url = link;
  if (remind) { await fixedTicket(); url = payLink(it, true); }
  const who = isEq() ? '' : realName(it.who);
  const what = TM.fmt(it.amt) + (it.note ? ' per ' + it.note : '');
  const text = remind ? `Ciao${who ? ' ' + who : ''}, ti ricordo ${isEq() ? 'la tua quota di ' : 'i '}${what}. Puoi pagarmi da qui:` : `${cfg.name} ti chiede ${what}`;
  if (navigator.share) { try { await navigator.share({title: 'TAP MONEY', text, url}); return; } catch (e) { if (e.name === 'AbortError') return; } }
  TM.toast(await TM.copy(text + ' ' + url) ? 'Messaggio copiato' : 'Copia non riuscita');
};
let delArmed = 0;
$('qDel').onclick = () => {
  if (Date.now() - delArmed > 3000) { delArmed = Date.now(); $('qDel').classList.add('arm'); TM.toast('Tocca di nuovo il cestino per eliminare'); setTimeout(() => { if (Date.now() - delArmed >= 3000) $('qDel').classList.remove('arm'); }, 3100); return; }
  const ids = new Set(cur.map(i => i.id));
  closeKeys(cur.filter(i => !i.ok));
  items = items.filter(i => !ids.has(i.id)); save();
  $('qDel').classList.remove('arm'); delArmed = 0;
  go(qFrom);
};

/* ---------- "Ho pagato": avvisi da chi paga ---------- */
const claimed = i => !i.ok && (i.claims || []).some(c => !eqItem(i) || c.w === i.who);
let lastPoll = 0, polling = false;
async function pollClaims(force) {
  if (polling || (!force && Date.now() - lastPoll < 15000)) return;
  polling = true; lastPoll = Date.now();
  const now = Date.now(), ids = new Map();
  const add = (id, i) => { if (!ids.has(id)) ids.set(id, []); ids.get(id).push(i); };
  for (const i of items) {
    if (i.ok) continue;
    if (i.tid && i.tx + 30 * 60e3 > now) add(i.tid, i);
    if (i.fid) add(i.fid, i);
  }
  let changed = false;
  for (const [id, list] of [...ids].slice(0, 25)) {
    const s = await TM.status(id); if (!s || !Array.isArray(s.claims)) continue;
    for (const i of list) {
      const seen = new Set((i.claims || []).map(c => c.ts));
      for (const c of s.claims) if (!seen.has(c.ts)) { (i.claims = i.claims || []).push({w: String(c.w || '').slice(0, 40), ts: +c.ts}); changed = true; }
    }
  }
  polling = false;
  if (!changed) return;
  save();
  const v = document.querySelector('.v.on')?.id;
  if (v === 'home') renderHome(); else if (v === 'hist') renderHist(); else if (v === 'qrv') renderQR();
}
// Dalla notifica: apre la richiesta giusta.
function openClaim(id) {
  const it = items.find(i => i.tid === id || i.fid === id); if (!it) return;
  cur = it.group ? items.filter(i => i.group === it.group) : [it];
  qFrom = 'home'; showQR(it);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && typeof e.data.c === 'string') openClaim(e.data.c); });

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

/* ---------- notifiche: "Mario dice di averti pagato" ---------- */
// Su iPhone funzionano solo con l'app aggiunta alla schermata Home (iOS 16.4 o successivo).
const standalone = () => !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const pushOk = () => 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
const fromB64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function pushSub() {
  if (!pushOk() || Notification.permission !== 'granted') return null;
  try { return await (await navigator.serviceWorker.ready).pushManager.getSubscription(); } catch (e) { return null; }
}
async function nfState() {
  const sub = await pushSub(), on = !!sub;
  $('nfSt').textContent = on ? 'Attive: ti avviso quando qualcuno dice di averti pagato'
    : !pushOk() ? (standalone() ? 'Non disponibili su questo iPhone (serve iOS 16.4)' : 'Prima aggiungi l’app alla schermata Home')
    : Notification.permission === 'denied' ? 'Bloccate: riattivale in Impostazioni › Notifiche › TAP MONEY' : 'Disattivate';
  $('nfBtn').textContent = on ? 'Prova' : 'Attiva';
  $('nfBtn').disabled = !on && (!pushOk() || Notification.permission === 'denied');
  $('nfBtn').dataset.on = on ? '1' : '';
  $('nfHelp').hidden = pushOk() || standalone();
  $('nfHelp').textContent = 'Per le notifiche e il Face ID apri TAP MONEY da Safari, tocca Condividi › Aggiungi alla schermata Home e usa l’icona che compare.';
}
$('nfBtn').onclick = async () => {
  if ($('nfBtn').dataset.on) { const r = await TM.post('test', {d: devKey()}); TM.toast(r && r.ok ? 'Notifica di prova mandata' : 'Notifica non arrivata: riprova'); return; }
  $('nfBtn').disabled = true;
  try {
    if (await Notification.requestPermission() !== 'granted') return nfState();
    const reg = await navigator.serviceWorker.ready;
    const {key} = await (await fetch(TM.api('vapid'))).json();
    const sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: fromB64u(key)});
    const r = await TM.post('sub', {d: devKey(), sub: sub.toJSON()});
    TM.toast(r && r.ok ? 'Notifiche attive' : 'Non sono riuscito ad attivarle');
  } catch (e) { TM.toast('Non sono riuscito ad attivarle'); }
  nfState();
};

/* ---------- blocco con Face ID ---------- */
// Usa una passkey di questo telefono solo per chiedere Face ID (o il codice) prima di aprire l'app.
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const LOCK_AFTER = 5 * 60e3;
function lkState() {
  const on = !!cfg?.lock, ok = !!window.PublicKeyCredential;
  $('lkSt').textContent = on ? 'Attivo: lo chiede dopo 5 minuti fuori dall’app' : ok ? 'Disattivato' : 'Non disponibile su questo telefono';
  $('lkBtn').textContent = on ? 'Disattiva' : 'Attiva';
  $('lkBtn').disabled = !ok;
}
async function faceId() {
  try {
    await navigator.credentials.get({publicKey: {challenge: rnd(32), allowCredentials: [{type: 'public-key', id: fromB64u(cfg.lock)}], userVerification: 'required', timeout: 60000}});
    return true;
  } catch (e) { return false; }
}
$('lkBtn').onclick = async () => {
  if (!cfg) return TM.toast('Prima salva le impostazioni');
  if (cfg.lock) {
    if (!(await faceId())) return TM.toast('Face ID non riconosciuto');
    delete cfg.lock; TM.set('cfg', cfg); lkState(); TM.toast('Blocco disattivato'); return;
  }
  try {
    const c = await navigator.credentials.create({publicKey: {
      rp: {name: 'TAP MONEY'}, user: {id: rnd(16), name: 'TAP MONEY', displayName: cfg.name},
      challenge: rnd(32), pubKeyCredParams: [{type: 'public-key', alg: -7}, {type: 'public-key', alg: -257}],
      authenticatorSelection: {authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged'},
      timeout: 60000, attestation: 'none'}});
    cfg.lock = TM.b64u(new Uint8Array(c.rawId)); TM.set('cfg', cfg); lkState(); TM.toast('Face ID attivo');
  } catch (e) { TM.toast('Face ID non attivato'); }
};
function lockNow() { document.documentElement.classList.add('locked'); $('lock').hidden = false; $('lockErr').textContent = ''; stopCam(); }
async function tryUnlock(manual) {
  if (await faceId()) { document.documentElement.classList.remove('locked'); $('lock').hidden = true; return; }
  if (manual) $('lockErr').textContent = 'Non riconosciuto: riprova.';
}
$('lockBtn').onclick = () => tryUnlock(true);
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (!cfg?.lock) return;
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt >= LOCK_AFTER) { lockNow(); tryUnlock(false); }
});

/* ---------- avvio ---------- */
if (cfg) go('home'); else openSetup(true);
if (cfg?.lock) { lockNow(); tryUnlock(false); }
// Aperta da una notifica: ./?c=<id della richiesta>
const qc = new URLSearchParams(location.search).get('c');
if (qc) { history.replaceState(null, '', location.pathname); if (cfg) openClaim(qc); }
// Tiene aggiornata l'iscrizione alle notifiche sul servizio.
pushSub().then(s => { if (s) TM.post('sub', {d: devKey(), sub: s.toJSON()}); });
flushClose();
}
