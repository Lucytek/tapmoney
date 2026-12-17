{
const $ = i => document.getElementById(i);
const d = TM.dec(location.hash.slice(1));
const go = id => document.querySelectorAll('.v').forEach(v => v.classList.toggle('on', v.id === id));

// Aperta dalla fotocamera dentro l'app (schermata Home): tasto per tornare all'app.
if (window.navigator.standalone || matchMedia('(display-mode: standalone)').matches)
  document.querySelectorAll('.toapp').forEach(a => a.hidden = false);

// Le versioni precedenti potevano ricordare il metodo: lo cancelliamo, si sceglie sempre.
TM.set('pref', null);

// Altre app (Revolut, Wise, Satispay): si tengono solo i link che portano davvero a quel servizio.
const more = d && d.m && typeof d.m === 'object' ? Object.keys(TM.M).filter(k => TM.linkUrl(k, d.m[k])) : [];
const valid = d && typeof d.a === 'number' && d.a > 0 && d.a < 100000 && typeof d.n === 'string'
  && (/^[A-Za-z0-9]{1,40}$/.test(d.pp || '') || /^[A-Za-z0-9]{6,40}$/.test(d.pq || '') || TM.ibanOk(d.ib || '') || more.length);

if (!valid) go('bad');
else {
  const hasPQ = /^[A-Za-z0-9]{6,40}$/.test(d.pq || '');
  const hasPP = hasPQ || /^[A-Za-z0-9]{1,40}$/.test(d.pp || ''), hasBK = TM.ibanOk(d.ib || '');
  document.title = 'Paga ' + TM.fmt(d.a) + ' a ' + d.n;
  document.querySelectorAll('.who-name').forEach(e => e.textContent = d.n);
  document.querySelectorAll('.js-sum').forEach(e => e.textContent = TM.fmt(d.a));
  document.querySelectorAll('.js-note').forEach(e => e.textContent = d.c || '');
  document.querySelectorAll('.js-ini').forEach(e => e.textContent = (d.n.trim().charAt(0) || '?').toUpperCase());
  $('optPP').hidden = !hasPP; $('optBK').hidden = !hasBK;
  $('more').innerHTML = more.map(k => `<a class="opt" href="${TM.esc(TM.linkUrl(k, d.m[k]))}">${TM.icon(k).replace('class="ic"', 'class="ic big"')}<span><b>${TM.M[k].n}</b><small>Apri ${TM.M[k].n} e invia ${TM.fmt(d.a)}</small></span><span class="chev" aria-hidden="true">›</span></a>`).join('');
  const names = [hasPP && 'PayPal', ...more.map(k => TM.M[k].n), hasBK && 'bonifico'].filter(Boolean);
  $('only').hidden = names.length > 1;
  $('only').textContent = d.n + ' accetta solo ' + names[0] + '.';
  $('bkOther').hidden = names.length < 2;

  // Un vero link (non un redirect via script): così iOS può aprire direttamente l'app PayPal.
  if (hasPP) $('optPP').href = hasPQ ? TM.pqUrl(d.pq) : TM.ppUrl(d.pp, d.a);
  $('ppSub').textContent = 'Apri PayPal e invia ' + TM.fmt(d.a);

  // Schermata del bonifico: l'IBAN in grande con il suo pulsante, sotto gli altri dati.
  const ib = hasBK ? TM.iban(d.ib) : '';
  $('ibVal').textContent = TM.ibanFmt(ib);
  const rows = [
    ['Intestatario', d.n],
    ['Importo', d.a.toFixed(2).replace('.', ',') + ' €', d.a.toFixed(2).replace('.', ',')],
    ['Causale', d.c || 'TAP MONEY']
  ];
  const cpIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
  $('rows').innerHTML = rows.map((r, i) => `<div class="box"><span><small>${r[0]}</small><b>${TM.esc(r[1])}</b></span><button class="cpi" data-i="${i}" aria-label="Copia ${r[0].toLowerCase()}">${cpIcon}</button></div>`).join('');
  $('rows').onclick = async e => {
    const b = e.target.closest('.cpi'); if (!b) return;
    const r = rows[b.dataset.i];
    if (await TM.copy(r[2] || r[1])) { TM.toast(r[0] + ' copiato'); b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1500); }
    else TM.toast('Copia non riuscita');
  };
  function ibState(ok) {
    $('ibCopy').classList.toggle('done', ok);
    $('ibCopy').textContent = ok ? '✓ IBAN copiato' : 'Copia IBAN';
    $('bkCopied').hidden = !ok;
    $('bkCopied').className = 'pill2 ok'; $('bkCopied').textContent = 'Pronto da incollare';
    $('bkStep2').innerHTML = ok ? '<b>Incolla</b> l’IBAN: è già copiato.' : '<b>Copia</b> l’IBAN qui sopra e incollalo.';
  }
  $('ibCopy').onclick = async () => { const ok = await TM.copy(ib); ibState(ok); if (!ok) TM.toast('Copia non riuscita'); };
  $('copyAll').onclick = async () => {
    const t = ['Intestatario: ' + d.n, 'IBAN: ' + ib, 'Importo: ' + rows[1][2], 'Causale: ' + rows[2][1]].join('\n');
    TM.toast(await TM.copy(t) ? 'Dati copiati: ora apri la tua banca' : 'Copia non riuscita');
  };
  // Toccando "Banca" l'IBAN finisce subito negli appunti: nell'app della banca basta incollarlo.
  $('optBK').onclick = async () => {
    const ok = await TM.copy(ib);
    go('bank'); window.scrollTo(0, 0);
    ibState(ok);
  };
  $('bkOther').onclick = () => go('choose');

  /* ---- scadenza e chiusura ----
     Il QR vale 15 minuti. Quando chi ha chiesto i soldi lo segna come pagato (o lo elimina),
     la pagina si chiude anche qui: chi torna indietro dalla app di pagamento non può ripagare. */
  const x = typeof d.x === 'number' ? d.x : 0;
  const tid = /^[A-Za-z0-9_-]{22}$/.test(d.t || '') ? d.t : '';
  let ended = false, polled = 0;
  const ICON = {
    paid: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    exp: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>'
  };
  function end(kind) {
    if (ended) return; ended = true;
    clearInterval(tick);
    document.title = 'TAP MONEY';
    $('dIc').className = 'dic ' + kind; $('dIc').innerHTML = ICON[kind];
    $('dTtl').textContent = kind === 'paid' ? 'Richiesta chiusa' : 'Richiesta scaduta';
    $('dTxt').textContent = kind === 'paid'
      ? d.n + ' ha già segnato questo pagamento come ricevuto (o ha annullato la richiesta). Non devi pagare di nuovo.'
      : 'Questo QR non è più valido. Se non hai ancora pagato, chiedi a ' + d.n + ' di mostrarti un nuovo QR.';
    go('done'); window.scrollTo(0, 0);
  }
  async function check() {
    if (ended || !tid || document.hidden) return;
    polled = Date.now();
    if (await TM.isClosed(tid)) end('paid');   // se il servizio non risponde si può comunque pagare
  }
  function step() {
    if (ended) return;
    if (!x || Date.now() >= x) return end('exp');
    const s = x - Date.now();
    document.querySelectorAll('.js-time').forEach(e => {
      e.hidden = false; e.className = 'ptime js-time' + (s < 120e3 ? ' soon' : '');
      e.textContent = 'Richiesta valida ancora ' + TM.left(x);
    });
    if (Date.now() - polled > 5000) check();
  }
  const tick = setInterval(step, 1000);
  // Tornando indietro dall'app di PayPal o della banca, ricontrolla subito.
  document.addEventListener('visibilitychange', () => { polled = 0; step(); });
  addEventListener('pageshow', () => { polled = 0; step(); });
  // Le opzioni si mostrano solo dopo aver controllato che la richiesta sia ancora aperta
  // (al massimo 2,5 secondi: se il servizio non risponde si può pagare lo stesso).
  polled = Date.now();
  step();
  if (!ended) Promise.race([tid ? TM.isClosed(tid) : null, new Promise(r => setTimeout(() => r(null), 2500))])
    .then(c => { if (c) end('paid'); else if (!ended) go('choose'); });
}
}
