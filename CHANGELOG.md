# Storico Versioni — SagraPOS

Ogni versione principale di **SagraPOS** è conservata separatamente tramite **branch dedicati** e **tag Git**, così da poter sempre scaricare o ripristinare una versione precedente.

| Versione | Stato | Branch Git | Tag Git | Download ZIP diretto |
| :--- | :--- | :--- | :--- | :--- |
| **v2.1** | **Attuale (Consigliata)** | `main` | `v2.1` | [Scarica v2.1 (ZIP)](https://github.com/calliandrea30-cmd/CASSA-PER-FESTE-E-SAGRE_WEBPOS_OFFICIAL/archive/refs/heads/main.zip) |
| **v2.0** | **Archivio stabile** | `v2.0` | `v2.0` | [Scarica v2.0 (ZIP)](https://github.com/calliandrea30-cmd/CASSA-PER-FESTE-E-SAGRE_WEBPOS_OFFICIAL/archive/refs/heads/v2.0.zip) |
| **v1.0-legacy** | **Archivio classico** | `v1-legacy` | `v1.0-legacy` | [Scarica v1.0 (ZIP)](https://github.com/calliandrea30-cmd/CASSA-PER-FESTE-E-SAGRE_WEBPOS_OFFICIAL/archive/refs/heads/v1-legacy.zip) |

---

## v2.1 — Schermo Cliente 1/2 Casse + Fotocamera QR On-Demand (App Unica 2-in-1)
- **Schermo Cliente Unificato (`/display`):** pagina ultra-leggera in ES5 puro compatibile anche con tablet datati (Mediacom Android 4.2, iPad mini 2 iOS 12) e iPad moderni.
- **Modalità Divisa 2 Casse (50% / 50%):** visualizza in parallelo **Cassa 1 | Cassa 2** sullo stesso tablet al centro tra due computer affiancati, con tasto **⇄ Scambia** sinistra/destra e schermata di conferma **Ordine #N + Resto**.
- **Fotocamera QR integrata nella stessa schermata:** richiamabile con un clic dalla cassa (**Cam QR**) o dal tablet (**Leggi QR**); decodifica i codici `PL-...` completamente offline tramite `jsQR` locale, carica i piatti nel carrello via Socket.IO e richiude automaticamente la fotocamera tornando al riepilogo.
- **HTTPS Locale Automatico (porta `3443`):** certificato auto-generato e salvato automaticamente su macOS/Windows per sbloccare la fotocamera live via browser su iPad e smartphone senza configurazioni manuali.
- **Abbinamento con QR Offline:** modale **Display** in cassa con link pronti e QR code generati in locale (`/api/qr-svg`).

---

## v2.0 — UI Touch Resto, Stampa Windows <5ms & GitHub Pages
- Nuova interfaccia touch Resto per schermi capacitivi, con tastiera virtuale e calcolatore resto rapido.
- Daemon nativo Win32 `raw-print` con stampa termica ESC/POS sotto i 5ms.
- Sblocco automatico Windows Firewall per Hotspot mobile e installer automatico Node.js.
- Schermo Cucina KDS con svuota coda, codici QR Base36 Pro Loco (`PL-...`), icona dedicata e sito GitHub Pages (`docs/`).

---

## v1.0-legacy — Versione Classica
- Prima versione stabile di SagraPOS con gestione cassa multi-postazione, stampa ESC/POS, tavoli sospesi e chiusura Z (conservata sul branch `v1-legacy` come fallback).
