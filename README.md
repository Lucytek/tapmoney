<p align="center">
  <img src="docs/logo.png" width="112" alt="Logo TAP MONEY">
</p>

<h1 align="center">TAP MONEY</h1>

<p align="center">
  Fatti pagare dagli amici con un QR, a costo zero.<br>
  Web app (PWA) pensata per iPhone: si aggiunge alla schermata Home e funziona come un'app.
</p>

L'idea è semplice: **chi paga deve fare meno cose possibili**. Inquadra il QR con la fotocamera, sceglie come pagare e si ritrova già nell'app giusta.

## Screenshot

**Chi riceve**

<p>
  <img src="docs/1-home.jpg" width="200" alt="Home">
  <img src="docs/2-ricevi.jpg" width="200" alt="Ricevi">
  <img src="docs/3-qr.jpg" width="200" alt="QR da far inquadrare">
  <img src="docs/4-dividi.jpg" width="200" alt="Dividi conto">
  <img src="docs/7-impostazioni.jpg" width="200" alt="Impostazioni">
</p>

**Chi paga** (si apre inquadrando il QR, senza installare nulla)

<p>
  <img src="docs/5-paga.jpg" width="200" alt="Scelta del metodo di pagamento">
  <img src="docs/6-bonifico.jpg" width="200" alt="Bonifico istantaneo">
</p>

<sub>Dati di esempio.</sub>

## Cosa fa

- **Ricevi:** scrivi l'importo (e, se vuoi, chi e per cosa) e mostri un QR.
- **Dividi conto:** inserisci il totale e quante persone, e un solo QR vale per tutti.
- **Pagina di chi paga:** chi inquadra il QR vede quanto deve e i metodi che hai configurato:
  - **PayPal**, tramite il link del tuo QR personale "Fatti pagare";
  - **Revolut, Wise, Satispay**, tramite il tuo link personale;
  - **Bonifico istantaneo**: l'IBAN viene copiato da solo, con nome, importo e causale pronti da copiare.
- **Scansiona:** lettore QR con la fotocamera dentro l'app, oppure da una foto.
- **Movimenti:** ultimi 4 in home e storico completo diviso per mese e anno.

## Come funziona

- Nessun server e nessun database: i dati restano sul telefono (`localStorage`) e la richiesta viaggia dentro il link del QR.
- I soldi vanno direttamente da chi paga a chi riceve, tramite PayPal, la banca o le altre app. TAP MONEY non li tocca.
- Sono solo file statici nella cartella `public/`: basta servirla in HTTPS (serve HTTPS per la fotocamera e per l'installazione come app).

## Provarla in locale

```sh
npx serve public
```

Poi apri l'indirizzo dal telefono. Per la fotocamera serve HTTPS, quindi su iPhone conviene pubblicarla su un hosting statico (GitHub Pages, Netlify, Tailscale Funnel…).

## Librerie incluse

- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) di Kazuhiko Arase, licenza MIT (`public/qrcode.js`).
- [jsQR](https://github.com/cozmo/jsQR), licenza Apache-2.0 (`public/jsqr.js`).
- Icone di PayPal, Revolut e Wise da [Simple Icons](https://simpleicons.org/) (CC0).

I nomi e i loghi di PayPal, Revolut, Wise e Satispay appartengono ai rispettivi proprietari. TAP MONEY non è affiliata a nessuno di loro.

## Licenza

Il codice di TAP MONEY è rilasciato con licenza MIT (vedi `LICENSE`). Le librerie incluse mantengono la loro licenza.
