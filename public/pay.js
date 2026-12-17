{
const $ = i => document.getElementById(i);
const d = TM.decPay(location.hash.slice(1));
const go = id => document.querySelectorAll('.v').forEach(v => v.classList.toggle('on', v.id === id));

/* ---- lingua: italiano, oppure inglese se il telefono non è in italiano ---- */
const EN = !/^it\b/i.test(navigator.language || 'it');
const T = {
  it: {
    badT: 'Link non valido', badP: 'Questo link di pagamento è incompleto. Chiedi a chi te l\'ha mandato di generare un nuovo QR.',
    safe: 'Sicuro', how: 'Scegli come pagare', bk: 'Bonifico istantaneo', bkSub: 'Da qualsiasi banca',
    already: 'Ho già pagato', backQ: 'Hai già pagato?', claim: 'Ho pagato', claimDone: 'Ho fatto il bonifico',
    howTo: 'Come fare', s1: 'Apri l\'app della tua <b>banca</b> e scegli <b>Bonifico istantaneo</b>.',
    s3: 'Scrivi nome, importo e causale (li copi qui sopra) e <b>conferma</b>.', copyAll: 'Copia tutti i dati insieme',
    whoTtl: 'Chi sei?', whoNone: 'Non sono nella lista',
    asks: n => `<b>${n}</b> ti chiede`, bkTo: n => `Bonifico a <b>${n}</b>`,
    open: (m, a) => `Apri ${m} e invia ${a}`, only: (n, m) => `${n} accetta solo ${m}.`, bkWord: 'bonifico',
    trust: n => `I soldi vanno direttamente a <b>${n}</b>: TAP MONEY non li tocca.`,
    valid: t => 'Richiesta valida ancora ' + t, title: (a, n) => `Paga ${a} a ${n}`,
    holder: 'Intestatario', amount: 'Importo', reason: 'Causale', copied: w => w + ' copiato', copyFail: 'Copia non riuscita',
    ibOk: '✓ IBAN copiato', ibCopy: 'Copia IBAN', ready: 'Pronto da incollare',
    step2ok: '<b>Incolla</b> l’IBAN: è già copiato.', step2: '<b>Copia</b> l’IBAN qui sopra e incollalo.',
    allCopied: 'Dati copiati: ora apri la tua banca',
    claimSub: n => `Tocca qui per avvisare ${n}.`,
    whoP: n => `Tocca il tuo nome: ${n} saprà chi ha pagato.`,
    paidT: 'Richiesta chiusa', paidP: n => `${n} ha già segnato questo pagamento come ricevuto (o ha annullato la richiesta). Non devi pagare di nuovo.`,
    expT: 'Richiesta scaduta', expP: n => `Questo QR non è più valido. Se non hai ancora pagato, chiedi a ${n} di mostrarti un nuovo QR.`,
    lateT: 'Hai pagato?', lateP: n => `Il QR è scaduto mentre pagavi. Se hai già pagato, avvisa ${n}.`,
    sentT: 'Avviso mandato', sentP: n => `${n} ha ricevuto il tuo avviso e controllerà il pagamento. Puoi chiudere questa pagina.`,
    sendFail: 'Avviso non mandato: riprova tra poco', foot: 'Per sicurezza ogni QR di TAP MONEY vale 10 minuti e si chiude quando viene pagato.',
    fixed: 'Il link resta valido finché non viene pagato.'
  },
  en: {
    badT: 'Invalid link', badP: 'This payment link is incomplete. Ask the person who sent it to create a new QR code.',
    safe: 'Secure', how: 'Choose how to pay', bk: 'Instant bank transfer', bkSub: 'From any bank',
    already: 'I\'ve already paid', backQ: 'Already paid?', claim: 'I\'ve paid', claimDone: 'I\'ve made the transfer',
    howTo: 'How to', s1: 'Open your <b>bank</b> app and choose <b>instant transfer</b> (SEPA).',
    s3: 'Enter name, amount and reference (copy them above) and <b>confirm</b>.', copyAll: 'Copy all the details',
    whoTtl: 'Who are you?', whoNone: 'I\'m not on the list',
    asks: n => `<b>${n}</b> is asking you for`, bkTo: n => `Transfer to <b>${n}</b>`,
    open: (m, a) => `Open ${m} and send ${a}`, only: (n, m) => `${n} only accepts ${m}.`, bkWord: 'bank transfer',
    trust: n => `The money goes straight to <b>${n}</b>: TAP MONEY never touches it.`,
    valid: t => 'Request valid for ' + t, title: (a, n) => `Pay ${a} to ${n}`,
    holder: 'Account holder', amount: 'Amount', reason: 'Reference', copied: w => w + ' copied', copyFail: 'Copy failed',
    ibOk: '✓ IBAN copied', ibCopy: 'Copy IBAN', ready: 'Ready to paste',
    step2ok: '<b>Paste</b> the IBAN: it\'s already copied.', step2: '<b>Copy</b> the IBAN above and paste it.',
    allCopied: 'Details copied: now open your bank',
    claimSub: n => `Tap here to let ${n} know.`,
    whoP: n => `Tap your name so ${n} knows who paid.`,
    paidT: 'Request closed', paidP: n => `${n} has already marked this payment as received (or cancelled the request). You don't need to pay again.`,
    expT: 'Request expired', expP: n => `This QR code is no longer valid. If you haven't paid yet, ask ${n} for a new one.`,
    lateT: 'Have you paid?', lateP: n => `The QR code expired while you were paying. If you've already paid, let ${n} know.`,
    sentT: 'Notification sent', sentP: n => `${n} got your message and will check the payment. You can close this page.`,
    sendFail: 'Not sent: please try again shortly', foot: 'For your safety, every TAP MONEY QR code is valid for 10 minutes and closes once paid.',
    fixed: 'This link stays valid until it is paid.'
  }
}[EN ? 'en' : 'it'];
if (EN) document.documentElement.lang = 'en';
document.querySelectorAll('[data-t]').forEach(e => { const v = T[e.dataset.t]; if (typeof v === 'string') e.innerHTML = v; });
const money = a => EN ? '€' + a.toFixed(2) : TM.fmt(a);

// Aperta dalla fotocamera dentro l'app (schermata Home): tasto per tornare all'app.
if (window.navigator.standalone || matchMedia('(display-mode: standalone)').matches)
  document.querySelectorAll('.toapp').forEach(a => a.hidden = false);
TM.set('pref', null);   // le versioni vecchie ricordavano il metodo

// Altre app (Revolut, Wise, Satispay): si tengono solo i link che portano davvero a quel servizio.
const more = d && d.m && typeof d.m === 'object' ? Object.keys(TM.M).filter(k => TM.linkUrl(k, d.m[k])) : [];
const valid = d && typeof d.a === 'number' && d.a > 0 && d.a < 100000 && typeof d.n === 'string'
  && (/^[A-Za-z0-9]{1,40}$/.test(d.pp || '') || /^[A-Za-z0-9]{6,40}$/.test(d.pq || '') || TM.ibanOk(d.ib || '') || more.length);

if (!valid) go('bad');
else {
  const N = TM.esc(d.n);
  const hasPQ = /^[A-Za-z0-9]{6,40}$/.test(d.pq || '');
  const hasPP = hasPQ || /^[A-Za-z0-9]{1,40}$/.test(d.pp || ''), hasBK = TM.ibanOk(d.ib || '');
  document.title = T.title(money(d.a), d.n);
  $('pWho').innerHTML = T.asks(N); $('bkWho').innerHTML = T.bkTo(N); $('trustT').innerHTML = T.trust(N);
  document.querySelectorAll('.js-sum').forEach(e => e.textContent = money(d.a));
  document.querySelectorAll('.js-note').forEach(e => e.textContent = d.c || '');
  document.querySelectorAll('.js-ini').forEach(e => e.textContent = (d.n.trim().charAt(0) || '?').toUpperCase());
  $('optPP').hidden = !hasPP; $('optBK').hidden = !hasBK;
  $('more').innerHTML = more.map(k => `<a class="opt js-pay" href="${TM.esc(TM.linkUrl(k, d.m[k]))}">${TM.icon(k).replace('class="ic"', 'class="ic big"')}<span><b>${TM.M[k].n}</b><small>${T.open(TM.M[k].n, money(d.a))}</small></span><span class="chev" aria-hidden="true">›</span></a>`).join('');
  const names = [hasPP && 'PayPal', ...more.map(k => TM.M[k].n), hasBK && T.bkWord].filter(Boolean);
  $('only').hidden = names.length > 1;
  $('only').textContent = T.only(d.n, names[0]);
  $('bkOther').hidden = names.length < 2;

  // Un vero link (non un redirect via script): così iOS può aprire direttamente l'app PayPal.
  if (hasPP) $('optPP').href = hasPQ ? TM.pqUrl(d.pq) : TM.ppUrl(d.pp, d.a);
  $('ppSub').textContent = T.open('PayPal', money(d.a));

  // Schermata del bonifico: l'IBAN in grande con il suo pulsante, sotto gli altri dati.
  const ib = hasBK ? TM.iban(d.ib) : '';
  $('ibVal').textContent = TM.ibanFmt(ib);
  const amt = d.a.toFixed(2).replace('.', EN ? '.' : ',');
  const rows = [[T.holder, d.n], [T.amount, money(d.a), amt], [T.reason, d.c || 'TAP MONEY']];
  const cpIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
  $('rows').innerHTML = rows.map((r, i) => `<div class="box"><span><small>${r[0]}</small><b>${TM.esc(r[1])}</b></span><button class="cpi" data-i="${i}" aria-label="${r[0]}">${cpIcon}</button></div>`).join('');
  $('rows').onclick = async e => {
    const b = e.target.closest('.cpi'); if (!b) return;
    const r = rows[b.dataset.i];
    if (await TM.copy(r[2] || r[1])) { TM.toast(T.copied(r[0])); b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1500); }
    else TM.toast(T.copyFail);
  };
  function ibState(ok) {
    $('ibCopy').classList.toggle('done', ok);
    $('ibCopy').textContent = ok ? T.ibOk : T.ibCopy;
    $('bkCopied').hidden = !ok;
    $('bkCopied').className = 'pill2 ok'; $('bkCopied').textContent = T.ready;
    $('bkStep2').innerHTML = ok ? T.step2ok : T.step2;
  }
  ibState(false);
  $('ibCopy').onclick = async () => { const ok = await TM.copy(ib); ibState(ok); if (!ok) TM.toast(T.copyFail); };
  $('copyAll').onclick = async () => {
    const t = [T.holder + ': ' + d.n, 'IBAN: ' + ib, T.amount + ': ' + amt, T.reason + ': ' + rows[2][1]].join('\n');
    TM.toast(await TM.copy(t) ? T.allCopied : T.copyFail);
  };
  // Toccando "Banca" l'IBAN finisce subito negli appunti: nell'app della banca basta incollarlo.
  $('optBK').onclick = async () => {
    const ok = await TM.copy(ib);
    mark('went'); go('bank'); window.scrollTo(0, 0);
    ibState(ok);
  };
  $('bkOther').onclick = () => go('choose');

  /* ---- scadenza, chiusura e "Ho pagato" ----
     Il QR vale 10 minuti (i link fissi dei promemoria non scadono). Quando chi ha chiesto i soldi
     segna il pagamento (o elimina la richiesta) la pagina si chiude anche qui. */
  const tid = /^[A-Za-z0-9_-]{22}$/.test(d.t || '') ? d.t : '';
  const fixed = d.f === 1 && !!tid;
  const x = fixed ? 0 : typeof d.x === 'number' ? d.x : 0;
  const GRACE = 30 * 60e3;
  const group = Array.isArray(d.g) ? d.g.filter(s => typeof s === 'string' && s.trim()).slice(0, 30).map(s => s.slice(0, 40)) : [];
  // Cosa ha già fatto chi paga, su questo telefono: è andato a pagare? ha già avvisato?
  const pkey = 'pw.' + tid, me = () => TM.get(pkey, {});
  function mark(k) { if (tid) { const s = me(); s[k] = Date.now(); TM.set(pkey, s); } }
  document.querySelectorAll('.js-pay').forEach(a => a.addEventListener('click', () => mark('went')));

  let ended = false, polled = 0, view = '';
  const ICON = {
    paid: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    exp: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>',
    sent: '<svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>'
  };
  // Schermata finale: chiusa, scaduta, "hai pagato?" (scaduta mentre pagavi) o avviso mandato.
  function show(kind) {
    view = kind;
    if (kind === 'paid' || kind === 'exp') { ended = true; clearInterval(tick); }
    document.title = 'TAP MONEY';
    const k = kind === 'late' ? 'sent' : kind;
    $('dIc').className = 'dic ' + (kind === 'late' ? 'exp' : k); $('dIc').innerHTML = ICON[kind === 'late' ? 'exp' : k];
    $('dTtl').textContent = T[kind + 'T']; $('dTxt').textContent = T[kind + 'P'](d.n);
    $('dClaim').hidden = kind !== 'late'; $('dClaim').textContent = T.claim;
    $('dFoot').textContent = T.foot;
    go('done'); window.scrollTo(0, 0);
  }
  async function check() {
    if (ended || !tid || document.hidden) return;
    polled = Date.now();
    const s = await TM.status(tid);
    if (s && s.closed) show('paid');   // se il servizio non risponde si può comunque pagare
  }
  function step() {
    if (ended) return;
    const s = me();
    if (x && Date.now() >= x) {
      // Scaduto: se era andato a pagare (e non ha ancora avvisato) può ancora dire "Ho pagato".
      if (s.went && !s.claimed && Date.now() < x + GRACE) { if (view !== 'late' && view !== 'who') show('late'); }
      else if (!s.claimed) return show('exp');
    }
    if (!x && !fixed) return show('exp');   // link vecchi, senza scadenza
    if (s.claimed && view !== 'sent') show('sent');
    // Tornato dall'app di pagamento: in alto compare "Hai già pagato? Ho pagato".
    $('claimBox').hidden = !s.went || !!s.claimed || !tid;
    $('claimLink').hidden = !$('claimBox').hidden || !tid;
    $('claimSub').textContent = T.claimSub(d.n);
    document.querySelectorAll('.js-time').forEach(e => {
      if (fixed) { e.hidden = false; e.className = 'ptime js-time fixed'; e.textContent = T.fixed; return; }
      const r = x - Date.now();
      e.hidden = r <= 0; e.className = 'ptime js-time' + (r < 120e3 ? ' soon' : '');
      e.textContent = T.valid(TM.left(x));
    });
    if (Date.now() - polled > 5000) check();
  }

  // "Ho pagato": nel conto diviso si sceglie il proprio nome, poi parte l'avviso.
  let backTo = 'choose';
  document.querySelectorAll('.js-claim').forEach(b => b.onclick = () => {
    backTo = document.querySelector('.v.on')?.id || 'choose';
    if (group.length > 1) {
      $('whoP').textContent = T.whoP(d.n);
      $('whoList').innerHTML = group.map((g, i) => `<button class="chip" type="button" data-i="${i}">${TM.esc(g)}</button>`).join('');
      view = 'who'; go('who'); window.scrollTo(0, 0);
    } else claim(group[0] || d.w || '');
  });
  $('whoList').onclick = e => { const c = e.target.closest('.chip'); if (c) claim(group[+c.dataset.i]); };
  $('whoNone').onclick = () => claim('');
  $('whoBack').onclick = () => { view = backTo === 'done' ? 'late' : ''; go(backTo); };
  async function claim(w) {
    document.querySelectorAll('.js-claim,.chip').forEach(b => b.disabled = true);
    const ok = await TM.claim({t: tid, w, a: d.a, c: d.c || ''});
    document.querySelectorAll('.js-claim,.chip').forEach(b => b.disabled = false);
    if (ok === 'closed') return show('paid');
    if (!ok) return TM.toast(T.sendFail);
    mark('claimed'); show('sent');
  }

  const tick = setInterval(step, 1000);
  // Tornando indietro dall'app di PayPal o della banca, ricontrolla subito.
  document.addEventListener('visibilitychange', () => { polled = 0; step(); });
  addEventListener('pageshow', () => { polled = 0; step(); });
  // Le opzioni si mostrano solo dopo aver controllato che la richiesta sia ancora aperta
  // (al massimo 2,5 secondi: se il servizio non risponde si può pagare lo stesso).
  polled = Date.now();
  step();
  if (!ended && !view) Promise.race([tid ? TM.status(tid) : null, new Promise(r => setTimeout(() => r(null), 2500))])
    .then(s => { if (s && s.closed) show('paid'); else if (!ended && !view) go('choose'); });
}
}
