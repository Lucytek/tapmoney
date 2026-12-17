// Funzioni condivise tra l'app (index.html) e la pagina di chi paga (p.html)
const TM = {
  fmt: n => n.toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' €',
  esc: s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
  get(k, d) { try { const v = localStorage.getItem('tm.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('tm.' + k, JSON.stringify(v)); } catch (e) {} },
  // I dati della richiesta viaggiano nel # del link: il server non li riceve mai.
  enc(o) {
    const b = new TextEncoder().encode(JSON.stringify(o));
    let s = ''; b.forEach(x => s += String.fromCharCode(x));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(h) {
    try {
      let s = h.replace(/-/g, '+').replace(/_/g, '/');
      while (s.length % 4) s += '=';
      const bin = atob(s);
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    } catch (e) { return null; }
  },
  ppUser: s => String(s || '').trim().replace(/^(https?:\/\/)?(www\.)?paypal\.me\//i, '').replace(/\/.*$/, ''),
  ppUrl(u, a) { return 'https://paypal.me/' + encodeURIComponent(u) + '/' + a.toFixed(2).replace(/\.00$/, '') + 'EUR'; },
  // Link del QR personale di PayPal ("Fatti pagare"): apre l'app PayPal direttamente sul pagamento.
  pqId: s => (String(s || '').match(/paypal\.com\/qrcodes\/p2pqrc\/([A-Za-z0-9]{6,40})/i) || [])[1] || '',
  pqUrl: id => 'https://www.paypal.com/qrcodes/p2pqrc/' + encodeURIComponent(id),
  // Altre app con un link personale per farsi pagare. Si salva il link così com'è (senza https://)
  // e si apre solo se l'indirizzo è davvero quello del servizio.
  M: {
    rv: {n: 'Revolut', bg: '#191C1F', fg: '#fff',
      p: 'M20.9133 6.9566C20.9133 3.1208 17.7898 0 13.9503 0H2.424v3.8605h10.9782c1.7376 0 3.177 1.3651 3.2087 3.043.016.84-.2994 1.633-.8878 2.2324-.5886.5998-1.375.9303-2.2144.9303H9.2322a.2756.2756 0 0 0-.2755.2752v3.431c0 .0585.018.1142.052.1612L16.2646 24h5.3114l-7.2727-10.094c3.6625-.1838 6.61-3.2612 6.61-6.9494zM6.8943 5.9229H2.424V24h4.4704z',
      ok: u => u.hostname === 'revolut.me' && u.pathname.length > 1},
    ws: {n: 'Wise', bg: '#9FE870', fg: '#163300',
      p: 'M6.488 7.469 0 15.05h11.585l1.301-3.576H7.922l3.033-3.507.01-.092L8.993 4.48h8.873l-6.878 18.925h4.706L24 .595H2.543l3.945 6.874Z',
      ok: u => /^(www\.)?wise\.com$/.test(u.hostname) && /^\/pay\/me\/.+/.test(u.pathname)},
    sp: {n: 'Satispay', bg: '#F94C43', fg: '#fff',
      // simbolo ufficiale, dall'icona del sito Satispay (satispay.png), mostrato in bianco sul rosso
      img: 'satispay.png',
      ok: u => /(^|\.)satispay\.com$/.test(u.hostname) && u.pathname.length > 1}
  },
  linkUrl(k, v) {
    try {
      v = String(v || '');
      const u = new URL('https://' + v);
      if (!v || v.length > 200 || u.username || u.password || u.port || !TM.M[k] || !TM.M[k].ok(u)) return '';
      return u.href;
    } catch (e) { return ''; }
  },
  // Riconosce di quale servizio è un link (letto da un QR o incollato).
  linkFind(text) {
    const m = String(text || '').trim().match(/(?:https?:\/\/)?([a-z0-9.-]+\.(?:me|com)\/[^\s"'<>]+)/i);
    if (!m) return null;
    for (const k in TM.M) if (TM.linkUrl(k, m[1])) return {k, v: m[1]};
    return null;
  },
  // Icone dei due metodi che non sono "link": PayPal e bonifico.
  X: {
    pp: {bg: '#003087', fg: '#fff', p: 'M7.016 19.198h-4.2a.562.562 0 0 1-.555-.65L5.093.584A.692.692 0 0 1 5.776 0h7.222c3.417 0 5.904 2.488 5.846 5.5-.006.25-.027.5-.066.747A6.794 6.794 0 0 1 12.071 12H8.743a.69.69 0 0 0-.682.583l-.325 2.056-.013.083-.692 4.39-.015.087zM19.79 6.142c-.01.087-.01.175-.023.261a7.76 7.76 0 0 1-7.695 6.598H9.007l-.283 1.795-.013.083-.692 4.39-.134.843-.014.088H6.86l-.497 3.15a.562.562 0 0 0 .555.65h3.612c.34 0 .63-.249.683-.585l.952-6.031a.692.692 0 0 1 .683-.584h2.126a6.793 6.793 0 0 0 6.707-5.752c.306-1.95-.466-3.744-1.89-4.906z'},
    bk: {bg: '#0f766e', fg: '#fff', raw: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.5 12 4l9 5.5"/><path d="M4.500 9.500h15"/><path d="M6.500 12.500v5M10.200 12.500v5M13.800 12.500v5M17.500 12.500v5"/><path d="M4 20h16"/></svg>'}
  },
  icon(k) {
    const m = TM.M[k] || TM.X[k];
    if (m.raw) return `<span class="ic" style="background:${m.bg}">${m.raw}</span>`;
    return `<span class="ic" style="background:${m.bg};color:${m.fg}">` + (m.p ? `<svg viewBox="0 0 24 24" width="22" height="22" fill="${m.fg}" aria-hidden="true"><path d="${m.p}"/></svg>` : `<span aria-hidden="true" style="width:60%;height:60%;background:${m.fg};-webkit-mask:url(${m.img}?v=1) center/contain no-repeat;mask:url(${m.img}?v=1) center/contain no-repeat"></span>`) + '</span>';
  },
  iban: s => String(s || '').replace(/\s+/g, '').toUpperCase(),
  ibanOk(s) {
    s = TM.iban(s);
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
    const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55);
    let m = 0; for (const d of r) m = (m * 10 + +d) % 97;
    return m === 1;
  },
  ibanFmt: s => TM.iban(s).replace(/(.{4})/g, '$1 ').trim(),
  async copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', '');
      t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {}
      t.remove(); return ok;
    }
  },
  toast(msg) {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(TM._tt); TM._tt = setTimeout(() => t.classList.remove('on'), 1800);
  },
  /* ---- scadenza e chiusura delle richieste ----
     Ogni QR ha una chiave segreta k (resta sul telefono di chi riceve) e un id = sha256(k)
     che va nel link. Il servizio sul mini-PC ricorda solo gli id delle richieste chiuse. */
  TTL: 10 * 60e3,
  api: p => new URL('api/' + p, location.href).href,
  b64u: bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  newKey: () => TM.b64u(crypto.getRandomValues(new Uint8Array(24))),
  async idOf(k) { return TM.b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)))).slice(0, 22); },
  async isClosed(id) {
    try { const r = await fetch(TM.api('s/' + id), {cache: 'no-store'}); return r.ok ? !!(await r.json()).closed : null; }
    catch (e) { return null; }   // servizio non raggiungibile: non sappiamo
  },
  async close(k) {
    try { const r = await fetch(TM.api('close'), {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({k})}); return r.ok; }
    catch (e) { return false; }
  },
  left(x) { const s = Math.max(0, Math.ceil((x - Date.now()) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
