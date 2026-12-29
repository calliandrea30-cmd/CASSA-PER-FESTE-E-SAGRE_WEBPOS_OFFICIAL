"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderDisplayPage = renderDisplayPage;
/**
 * Unified 2-in-1 Customer Display + On-Demand QR Camera Overlay.
 * - 100% pure ES5 JavaScript & Android 4.2 / iOS 12 safe CSS (no const/let/arrows, no CSS inset).
 * - Normally shows the live Customer Display (1 Cassa or Split-Screen 2 Casse 50%/50%).
 * - When a cashier clicks "Richiama QR su Tablet" from the PC (creating a reservation) OR the
 *   user taps "QR Cam" on the tablet, a full-screen QR Camera overlay activates right inside
 *   the same page, decodes `PL-...` via lazy-loaded offline `/assets/jsqr.js`, sends the code
 *   to the POS, beeps/flashes green, and automatically closes back to the updated Order Summary!
 */
function renderDisplayPage(httpsPort = 3443) {
    return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title>SagraPOS — Schermo Cliente &amp; QR</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #0F172A;
    color: #0F172A;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
    -webkit-user-select: none;
    user-select: none;
  }

  /* Outer shell using classic positioning so Android 4.2 & iOS 12 never break */
  #topbar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 44px;
    background: #0B1120;
    border-bottom: 1px solid #1E293B;
    color: #E2E8F0;
    padding: 0 12px;
    line-height: 44px;
    z-index: 20;
    white-space: nowrap;
    overflow: hidden;
  }
  .tb-left { float: left; }
  .tb-right { float: right; }
  .brand {
    font-weight: 800;
    font-size: 14px;
    letter-spacing: 0.3px;
    color: #F8FAFC;
    vertical-align: middle;
  }
  .status-dot {
    display: inline-block;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #F59E0B;
    margin-right: 7px;
    vertical-align: middle;
  }
  .status-dot.ok { background: #22C55E; }
  .status-dot.err { background: #EF4444; }
  .tb-btn {
    display: inline-block;
    height: 28px;
    line-height: 26px;
    padding: 0 10px;
    margin-left: 6px;
    border-radius: 14px;
    border: 1px solid #334155;
    background: #1E293B;
    color: #E2E8F0;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    vertical-align: middle;
  }
  .tb-btn.active {
    background: #C8C3FF;
    color: #0F172A;
    border-color: #C8C3FF;
  }
  .tb-btn.qr-trigger {
    background: #CCF35A;
    color: #0F172A;
    border-color: #CCF35A;
    font-weight: 800;
  }
  .tb-btn:active { opacity: 0.8; }

  #stage {
    position: absolute;
    top: 44px;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 10px;
  }

  /* Classic table layout guarantees 50/50 split on every browser since 2010 */
  .panes-table {
    display: table;
    width: 100%;
    height: 100%;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 10px 0;
  }
  .panes-table.single-mode {
    border-spacing: 0;
  }
  .pane-cell {
    display: table-cell;
    vertical-align: top;
    height: 100%;
  }

  .pane-card {
    position: relative;
    width: 100%;
    height: 100%;
    background: #F8FAFC;
    border-radius: 18px;
    overflow: hidden;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
    border: 2px solid #E2E8F0;
  }
  .pane-card.theme-left { border-color: #4F46E5; }
  .pane-card.theme-right { border-color: #059669; }

  .pane-header {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 58px;
    padding: 0 18px;
    color: #FFFFFF;
    line-height: 58px;
  }
  .theme-left .pane-header { background: #3730A3; }
  .theme-right .pane-header { background: #047857; }

  .pane-title {
    float: left;
    font-size: 22px;
    font-weight: 900;
    letter-spacing: 0.4px;
    max-width: 65%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pane-meta {
    float: right;
    font-size: 13px;
    font-weight: 700;
    background: rgba(255, 255, 255, 0.18);
    height: 28px;
    line-height: 28px;
    margin-top: 15px;
    padding: 0 12px;
    border-radius: 14px;
  }

  .pane-body {
    position: absolute;
    top: 58px;
    left: 0;
    right: 0;
    bottom: 108px;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding: 12px 16px;
    background: #F8FAFC;
  }

  .pane-footer {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 108px;
    background: #0F172A;
    color: #FFFFFF;
    padding: 12px 18px;
    border-top: 2px solid #1E293B;
  }
  .theme-left .pane-footer { border-top-color: #4F46E5; }
  .theme-right .pane-footer { border-top-color: #059669; }

  .footer-sub {
    font-size: 13px;
    color: #94A3B8;
    font-weight: 700;
    height: 22px;
    line-height: 22px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .footer-sub .accent-change { color: #A3E635; font-weight: 800; }
  .footer-sub .accent-disc { color: #FBBF24; font-weight: 800; }

  .footer-main {
    margin-top: 4px;
    height: 58px;
    line-height: 58px;
  }
  .total-label {
    float: left;
    font-size: 20px;
    font-weight: 800;
    color: #CBD5E1;
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .total-value {
    float: right;
    font-size: 44px;
    font-weight: 900;
    color: #CCF35A;
    letter-spacing: -0.5px;
  }
  .split-mode .total-label { font-size: 16px; }
  .split-mode .total-value { font-size: 36px; }

  /* Item rows */
  .item-row {
    width: 100%;
    background: #FFFFFF;
    border: 1px solid #E2E8F0;
    border-radius: 12px;
    padding: 10px 12px;
    margin-bottom: 8px;
    display: table;
    table-layout: fixed;
  }
  .item-qty-cell {
    display: table-cell;
    width: 50px;
    vertical-align: middle;
  }
  .item-qty-badge {
    display: inline-block;
    min-width: 38px;
    height: 34px;
    line-height: 34px;
    text-align: center;
    border-radius: 10px;
    font-size: 18px;
    font-weight: 900;
    color: #FFFFFF;
    background: #4F46E5;
  }
  .theme-right .item-qty-badge { background: #059669; }
  .item-info-cell {
    display: table-cell;
    vertical-align: middle;
    padding: 0 10px;
  }
  .item-name {
    font-size: 19px;
    font-weight: 800;
    color: #0F172A;
    line-height: 1.2;
    word-wrap: break-word;
  }
  .split-mode .item-name { font-size: 16px; }
  .item-sub {
    margin-top: 2px;
    font-size: 13px;
    font-weight: 600;
    color: #64748B;
  }
  .item-price-cell {
    display: table-cell;
    width: 92px;
    text-align: right;
    vertical-align: middle;
    font-size: 19px;
    font-weight: 900;
    color: #0F172A;
    white-space: nowrap;
  }
  .split-mode .item-price-cell { font-size: 16px; width: 78px; }
  .badge-free {
    display: inline-block;
    background: #FEF3C7;
    color: #B45309;
    font-size: 11px;
    font-weight: 900;
    padding: 2px 7px;
    border-radius: 6px;
  }

  /* Idle welcome screen inside pane-body */
  .idle-box {
    width: 100%;
    height: 100%;
    display: table;
    text-align: center;
  }
  .idle-inner {
    display: table-cell;
    vertical-align: middle;
    padding: 20px;
  }
  .idle-logo {
    display: inline-block;
    width: 72px;
    height: 72px;
    line-height: 72px;
    border-radius: 22px;
    font-size: 36px;
    font-weight: 900;
    color: #FFFFFF;
    background: #3730A3;
    margin-bottom: 16px;
  }
  .theme-right .idle-logo { background: #047857; }
  .idle-heading {
    font-size: 28px;
    font-weight: 900;
    color: #0F172A;
    margin-bottom: 8px;
  }
  .split-mode .idle-heading { font-size: 22px; }
  .idle-text {
    font-size: 16px;
    font-weight: 600;
    color: #64748B;
  }

  /* Completed order celebration overlay */
  .done-overlay {
    position: absolute;
    top: 58px;
    left: 0;
    right: 0;
    bottom: 0;
    background: #065F46;
    color: #FFFFFF;
    display: table;
    width: 100%;
    text-align: center;
    z-index: 10;
  }
  .done-inner {
    display: table-cell;
    vertical-align: middle;
    padding: 24px;
  }
  .done-check {
    display: inline-block;
    width: 74px;
    height: 74px;
    line-height: 74px;
    border-radius: 50%;
    background: #CCF35A;
    color: #064E3B;
    font-size: 40px;
    font-weight: 900;
    margin-bottom: 14px;
  }
  .done-title {
    font-size: 24px;
    font-weight: 800;
    color: #D1FAE5;
    text-transform: uppercase;
    letter-spacing: 1px;
  }
  .done-number {
    font-size: 64px;
    font-weight: 900;
    color: #FFFFFF;
    line-height: 1.05;
    margin: 6px 0 14px 0;
  }
  .split-mode .done-number { font-size: 50px; }
  .done-summary {
    display: inline-block;
    background: rgba(0, 0, 0, 0.28);
    border-radius: 16px;
    padding: 14px 24px;
    min-width: 220px;
  }
  .done-row {
    font-size: 20px;
    font-weight: 800;
    margin: 4px 0;
  }
  .done-change {
    font-size: 28px;
    font-weight: 900;
    color: #CCF35A;
    margin-top: 6px;
  }

  /* ── UNIFIED ON-DEMAND QR CAMERA OVERLAY ────────────────────────────────── */
  #qrOverlay {
    display: none;
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: #090D16;
    color: #FFFFFF;
    z-index: 60;
    border: 6px solid #CCF35A;
  }
  #qrOverlay.accent-left { border-color: #6366F1; }
  #qrOverlay.accent-right { border-color: #10B981; }

  .qr-header {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 62px;
    background: #111827;
    border-bottom: 1px solid #1F2937;
    padding: 0 16px;
    line-height: 62px;
    z-index: 10;
  }
  .qr-header-left { float: left; }
  .qr-header-right { float: right; }
  .qr-badge {
    display: inline-block;
    padding: 0 14px;
    height: 36px;
    line-height: 36px;
    border-radius: 18px;
    background: #CCF35A;
    color: #0F172A;
    font-size: 16px;
    font-weight: 900;
    vertical-align: middle;
  }
  .accent-left .qr-badge { background: #6366F1; color: #FFFFFF; }
  .accent-right .qr-badge { background: #10B981; color: #FFFFFF; }
  .qr-countdown {
    display: inline-block;
    margin-left: 10px;
    font-size: 15px;
    font-weight: 800;
    color: #CBD5E1;
    vertical-align: middle;
  }
  .qr-btn {
    display: inline-block;
    height: 36px;
    line-height: 34px;
    padding: 0 14px;
    margin-left: 8px;
    border-radius: 18px;
    border: 1px solid #334155;
    background: #1E293B;
    color: #FFFFFF;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    vertical-align: middle;
  }
  .qr-btn.close-btn {
    background: #EF4444;
    border-color: #EF4444;
    color: #FFFFFF;
  }

  .qr-stage {
    position: absolute;
    top: 62px;
    left: 0;
    right: 0;
    bottom: 66px;
    background: #000000;
    overflow: hidden;
  }
  #qrVideo {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  #qrCanvas { display: none; }

  .qr-viewfinder {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 280px;
    height: 280px;
    margin-top: -140px;
    margin-left: -140px;
    border-radius: 26px;
    border: 4px solid #CCF35A;
    box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.45);
    pointer-events: none;
    overflow: hidden;
  }
  .qr-laser {
    position: absolute;
    left: 12px;
    right: 12px;
    height: 3px;
    background: #CCF35A;
    top: 50%;
  }
  .qr-flash {
    display: none;
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(34, 197, 94, 0.45);
    z-index: 15;
    text-align: center;
  }
  .qr-flash-inner {
    display: table;
    width: 100%;
    height: 100%;
  }
  .qr-flash-text {
    display: table-cell;
    vertical-align: middle;
    font-size: 32px;
    font-weight: 900;
    color: #FFFFFF;
    text-shadow: 0 3px 16px rgba(0,0,0,0.6);
  }

  .qr-fallback {
    display: none;
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(9, 13, 22, 0.94);
    z-index: 12;
    text-align: center;
  }
  .qr-fallback-table {
    display: table;
    width: 100%;
    height: 100%;
  }
  .qr-fallback-cell {
    display: table-cell;
    vertical-align: middle;
    padding: 24px;
  }
  .qr-fallback h2 {
    font-size: 22px;
    font-weight: 900;
    margin-bottom: 10px;
  }
  .qr-fallback p {
    font-size: 15px;
    color: #CBD5E1;
    max-width: 460px;
    margin: 0 auto 18px auto;
    line-height: 1.45;
  }
  .qr-big-btn {
    display: inline-block;
    border: none;
    border-radius: 16px;
    padding: 14px 22px;
    margin: 6px;
    font-size: 15px;
    font-weight: 900;
    cursor: pointer;
    text-decoration: none;
  }
  .qr-big-btn.lime { background: #CCF35A; color: #0F172A; }
  .qr-big-btn.indigo { background: #4F46E5; color: #FFFFFF; }
  .qr-big-btn.dark { background: #1E293B; color: #FFFFFF; border: 1px solid #475569; }

  .qr-footer {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 66px;
    background: #111827;
    border-top: 1px solid #1F2937;
    padding: 0 18px;
    line-height: 66px;
    text-align: center;
    font-size: 16px;
    font-weight: 800;
    color: #E2E8F0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .qr-footer.ok { color: #A3E635; }
  .qr-footer.err { color: #FCA5A5; }

  /* Split-mode 2-button target chooser (when user taps QR Cam locally in 2-casse mode) */
  #chooseStationOverlay {
    display: none;
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.85);
    z-index: 80;
    padding: 20px;
  }
  .choose-box {
    max-width: 520px;
    margin: 80px auto 0 auto;
    background: #111827;
    border: 2px solid #CCF35A;
    border-radius: 24px;
    padding: 24px;
    text-align: center;
    color: #FFFFFF;
  }
  .choose-code {
    font-family: monospace;
    font-size: 32px;
    font-weight: 900;
    color: #CCF35A;
    margin: 8px 0 18px 0;
  }
  .choose-btn {
    display: inline-block;
    width: 46%;
    margin: 0 1.5% 12px 1.5%;
    padding: 22px 10px;
    border: none;
    border-radius: 16px;
    font-size: 18px;
    font-weight: 900;
    color: #FFFFFF;
    cursor: pointer;
  }
  .choose-btn.left { background: #4F46E5; }
  .choose-btn.right { background: #059669; }

  /* Toast banner over display after scan returns */
  #displayToast {
    display: none;
    position: fixed;
    left: 50%;
    top: 56px;
    width: 360px;
    margin-left: -180px;
    padding: 12px 18px;
    border-radius: 14px;
    background: #065F46;
    color: #FFFFFF;
    border: 2px solid #CCF35A;
    text-align: center;
    font-size: 15px;
    font-weight: 900;
    z-index: 90;
    box-shadow: 0 8px 24px rgba(0,0,0,0.4);
  }

  /* Settings modal */
  #settingsModal {
    display: none;
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(0, 0, 0, 0.72);
    z-index: 100;
    padding: 20px;
  }
  .modal-card {
    max-width: 480px;
    margin: 40px auto 0 auto;
    background: #FFFFFF;
    color: #0F172A;
    border-radius: 20px;
    padding: 20px;
  }
  .modal-title {
    font-size: 18px;
    font-weight: 900;
    margin-bottom: 14px;
  }
  .field-label {
    display: block;
    font-size: 12px;
    font-weight: 800;
    color: #475569;
    text-transform: uppercase;
    margin: 12px 0 5px 0;
  }
  .field-select {
    width: 100%;
    height: 42px;
    border-radius: 10px;
    border: 1px solid #CBD5E1;
    padding: 0 10px;
    font-size: 15px;
    font-weight: 700;
    background: #F8FAFC;
    color: #0F172A;
  }
  .modal-actions {
    margin-top: 18px;
    text-align: right;
  }
  .btn-primary {
    height: 40px;
    padding: 0 18px;
    border: none;
    border-radius: 10px;
    background: #0F172A;
    color: #FFFFFF;
    font-size: 14px;
    font-weight: 800;
    cursor: pointer;
    margin-left: 8px;
  }
  .btn-secondary {
    height: 40px;
    padding: 0 16px;
    border: 1px solid #CBD5E1;
    border-radius: 10px;
    background: #F1F5F9;
    color: #0F172A;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
  }
</style>
</head>
<body>
  <div id="topbar">
    <div class="tb-left">
      <span id="connDot" class="status-dot"></span>
      <span class="brand">SagraPOS &middot; Display</span>
    </div>
    <div class="tb-right">
      <button type="button" id="btnQrCam" class="tb-btn qr-trigger" onclick="openQrCameraLocal()">&#128247; Leggi QR</button>
      <button type="button" id="btnModeSingle" class="tb-btn" onclick="setMode('single')">1 Cassa</button>
      <button type="button" id="btnModeSplit" class="tb-btn" onclick="setMode('split')">2 Casse</button>
      <button type="button" id="btnSwap" class="tb-btn" onclick="swapSides()">&#8644; Scambia</button>
      <button type="button" class="tb-btn" onclick="openSettings()">&#9881;</button>
      <button type="button" id="btnFs" class="tb-btn" onclick="toggleFs()">&#9974;</button>
    </div>
  </div>

  <div id="stage">
    <div id="panesContainer" class="panes-table"></div>
  </div>

  <div id="displayToast"></div>

  <!-- ── UNIFIED ON-DEMAND QR CAMERA OVERLAY ──────────────────────────────── -->
  <div id="qrOverlay">
    <div class="qr-header">
      <div class="qr-header-left">
        <span id="qrTargetBadge" class="qr-badge">Inquadra il QR</span>
        <span id="qrCountdownLabel" class="qr-countdown"></span>
      </div>
      <div class="qr-header-right">
        <button type="button" class="qr-btn" onclick="flipCamera()">&#128260; Camera</button>
        <label class="qr-btn" style="cursor:pointer;">
          &#128247; Foto
          <input type="file" id="qrPhotoInput" accept="image/*" capture="environment" style="display:none" onchange="handlePhotoUpload(this)">
        </label>
        <button type="button" class="qr-btn close-btn" onclick="closeQrOverlay(true)">&#10005; Torna al riepilogo</button>
      </div>
    </div>

    <div class="qr-stage">
      <video id="qrVideo" playsinline="true" webkit-playsinline="true" muted="true" autoplay="true"></video>
      <canvas id="qrCanvas"></canvas>
      <div class="qr-viewfinder"><div class="qr-laser"></div></div>
      <div id="qrFlash" class="qr-flash">
        <div class="qr-flash-inner">
          <div id="qrFlashText" class="qr-flash-text">QR Letto &#10003;</div>
        </div>
      </div>

      <div id="qrFallback" class="qr-fallback">
        <div class="qr-fallback-table">
          <div class="qr-fallback-cell">
            <h2 id="qrFallbackTitle">Attiva la Fotocamera</h2>
            <p id="qrFallbackDesc"></p>
            <div id="qrFallbackActions"></div>
          </div>
        </div>
      </div>
    </div>

    <div id="qrFooter" class="qr-footer">Avvicina il codice QR (PL-...) sul telefono del cliente</div>
  </div>

  <!-- ── SPLIT-MODE STATION CHOOSER AFTER LOCAL SCAN ──────────────────────── -->
  <div id="chooseStationOverlay">
    <div class="choose-box">
      <div style="font-size:13px;font-weight:800;color:#94A3B8;text-transform:uppercase;">QR Decodificato &mdash; Invia alla Cassa</div>
      <div id="chooseCodeVal" class="choose-code">PL-...</div>
      <div id="chooseButtonsWrap"></div>
      <button type="button" class="qr-big-btn dark" style="width:95%;" onclick="cancelStationChoice()">Annulla</button>
    </div>
  </div>

  <!-- ── SETTINGS MODAL ───────────────────────────────────────────────────── -->
  <div id="settingsModal" onclick="closeSettings()">
    <div class="modal-card" onclick="event.stopPropagation()">
      <div class="modal-title">Configurazione Schermo Cliente &amp; QR</div>
      <label class="field-label" for="selMode">Modalit&agrave; schermo</label>
      <select id="selMode" class="field-select" onchange="onModalModeChange()">
        <option value="single">1 Cassa (Schermo intero)</option>
        <option value="split">2 Casse affiancate (Diviso 50% / 50%)</option>
      </select>

      <label class="field-label" for="selLeft">Cassa Sinistra (o Principale)</label>
      <select id="selLeft" class="field-select"></select>

      <div id="rightGroup">
        <label class="field-label" for="selRight">Cassa Destra</label>
        <select id="selRight" class="field-select"></select>
      </div>

      <label class="field-label" for="selCamFacing">Fotocamera predefinita QR</label>
      <select id="selCamFacing" class="field-select">
        <option value="user">Frontale (rivolta verso il cliente)</option>
        <option value="environment">Posteriore (retro del tablet)</option>
      </select>

      <div class="modal-actions">
        <button type="button" class="btn-secondary" onclick="closeSettings()">Annulla</button>
        <button type="button" class="btn-primary" onclick="saveSettings()">Salva</button>
      </div>
    </div>
  </div>

<script type="text/javascript">
(function () {
  var STORAGE_KEY = 'sagrapos_display_cfg_v2';
  var POLL_MS = 450;
  var HTTPS_PORT = ${httpsPort};

  var config = {
    mode: 'single',
    leftId: '',
    rightId: '',
    facing: 'user'
  };

  var lastStations = [];
  var lastRenderHash = '';
  var requestInFlight = false;

  // On-demand QR Camera overlay state
  var qrOverlayOpen = false;
  var qrTriggeredByRemote = false;
  var qrTargetStationId = '';
  var qrTargetStationName = '';
  var activeReservation = null;
  var dismissedReservationCreatedAt = 0;
  var mediaStream = null;
  var scanInterval = null;
  var jsQrLoaded = false;
  var jsQrLoading = false;
  var lastScanCode = '';
  var lastScanTs = 0;
  var pendingChoiceCode = '';
  var toastTimer = null;

  function getQueryParam(name) {
    var search = window.location.search || '';
    if (search.charAt(0) === '?') search = search.substring(1);
    var pairs = search.split('&');
    for (var i = 0; i < pairs.length; i++) {
      var kv = pairs[i].split('=');
      if (decodeURIComponent(kv[0] || '') === name) {
        return decodeURIComponent((kv[1] || '').replace(/\\+/g, ' '));
      }
    }
    return '';
  }

  function loadConfig() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.mode) config.mode = parsed.mode;
        if (parsed && parsed.leftId) config.leftId = parsed.leftId;
        if (parsed && parsed.rightId) config.rightId = parsed.rightId;
        if (parsed && parsed.facing) config.facing = parsed.facing;
      }
    } catch (e) {}

    var qMode = getQueryParam('mode');
    var qStation = getQueryParam('station');
    var qStations = getQueryParam('stations');
    var qCam = getQueryParam('cam');

    if (qMode === 'split' || qMode === '2') {
      config.mode = 'split';
    } else if (qMode === 'single' || qMode === '1') {
      config.mode = 'single';
    }

    if (qStations) {
      var parts = qStations.split(',');
      config.leftId = parts[0] || '';
      config.rightId = parts[1] || '';
      config.mode = parts.length > 1 ? 'split' : 'single';
    } else if (qStation) {
      config.leftId = qStation;
      if (qMode !== 'split') config.mode = 'single';
    }

    if (qCam === 'back' || qCam === 'environment') config.facing = 'environment';
    else if (qCam === 'front' || qCam === 'user') config.facing = 'user';
  }

  function persistConfig() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (e) {}
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatEuro(num) {
    var n = Number(num);
    if (isNaN(n)) n = 0;
    return '\\u20AC ' + n.toFixed(2).replace('.', ',');
  }

  function showDisplayToast(msg) {
    var el = document.getElementById('displayToast');
    if (!el) return;
    el.innerHTML = escapeHtml(msg);
    el.style.display = 'block';
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.style.display = 'none';
    }, 3200);
  }

  function updateToolbarButtons() {
    var bSingle = document.getElementById('btnModeSingle');
    var bSplit = document.getElementById('btnModeSplit');
    var bSwap = document.getElementById('btnSwap');
    if (bSingle) bSingle.className = config.mode === 'single' ? 'tb-btn active' : 'tb-btn';
    if (bSplit) bSplit.className = config.mode === 'split' ? 'tb-btn active' : 'tb-btn';
    if (bSwap) bSwap.style.display = config.mode === 'split' ? 'inline-block' : 'none';
  }

  function setConnDot(state) {
    var dot = document.getElementById('connDot');
    if (!dot) return;
    if (state === 'ok') dot.className = 'status-dot ok';
    else if (state === 'err') dot.className = 'status-dot err';
    else dot.className = 'status-dot';
  }

  function findStationById(list, id) {
    if (!id) return null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].stationId === id) return list[i];
    }
    return null;
  }

  function resolveDisplayedStations(stations) {
    if (config.mode === 'single') {
      var st = findStationById(stations, config.leftId);
      if (!st && stations.length > 0) st = stations[0];
      return [st || { stationId: '', stationName: 'Cassa 1', items: [], total: 0, subtotal: 0, discount: 0, totalPieces: 0 }];
    }

    var left = findStationById(stations, config.leftId);
    var right = findStationById(stations, config.rightId);

    if (!left && stations.length > 0) {
      for (var i = 0; i < stations.length; i++) {
        if (!right || stations[i].stationId !== right.stationId) {
          left = stations[i];
          break;
        }
      }
    }
    if (!right && stations.length > 1) {
      for (var j = 0; j < stations.length; j++) {
        if (!left || stations[j].stationId !== left.stationId) {
          right = stations[j];
          break;
        }
      }
    }

    if (!left) {
      left = { stationId: '', stationName: 'Cassa 1', items: [], total: 0, subtotal: 0, discount: 0, totalPieces: 0 };
    }
    if (!right) {
      right = {
        stationId: '__missing_2__',
        stationName: 'Cassa 2 (Non configurata)',
        missingPlaceholder: true,
        items: [],
        total: 0,
        subtotal: 0,
        discount: 0,
        totalPieces: 0
      };
    }
    return [left, right];
  }

  function isStationShownOnThisDisplay(stationId) {
    if (!stationId) return false;
    var shown = resolveDisplayedStations(lastStations);
    for (var i = 0; i < shown.length; i++) {
      if (shown[i] && shown[i].stationId === stationId) return true;
    }
    return false;
  }

  function getStationSide(stationId) {
    var shown = resolveDisplayedStations(lastStations);
    if (shown[1] && shown[1].stationId === stationId) return 'right';
    return 'left';
  }

  function renderPaneHtml(st, themeClass, isSplit) {
    var items = st.items || [];
    var pieces = st.totalPieces || 0;
    var metaText = pieces > 0
      ? (pieces === 1 ? '1 articolo' : pieces + ' articoli')
      : (st.customerName ? escapeHtml(st.customerName) : 'Pronta');

    var bodyHtml = '';
    if (st.missingPlaceholder) {
      bodyHtml =
        '<div class="idle-box"><div class="idle-inner">' +
        '<div class="idle-logo">2</div>' +
        '<div class="idle-heading">In attesa della 2&ordf; Cassa</div>' +
        '<div class="idle-text">Crea una seconda postazione in Admin oppure selezionala da &ldquo;&#9881;&rdquo;.</div>' +
        '</div></div>';
    } else if (items.length === 0) {
      bodyHtml =
        '<div class="idle-box"><div class="idle-inner">' +
        '<div class="idle-logo">S</div>' +
        '<div class="idle-heading">Benvenuto!</div>' +
        '<div class="idle-text">Il riepilogo del tuo ordine apparir&agrave; qui in tempo reale.</div>' +
        '</div></div>';
    } else {
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var subParts = [];
        if (it.variantName) subParts.push(escapeHtml(it.variantName));
        if (it.note) subParts.push(escapeHtml(it.note));
        var subHtml = subParts.length > 0 ? '<div class="item-sub">' + subParts.join(' &middot; ') + '</div>' : '';
        var priceHtml = it.isFree
          ? '<span class="badge-free">OMAGGIO</span>'
          : escapeHtml(formatEuro(it.lineTotal));

        bodyHtml +=
          '<div class="item-row">' +
            '<div class="item-qty-cell"><span class="item-qty-badge">' + escapeHtml(it.quantity) + '&times;</span></div>' +
            '<div class="item-info-cell">' +
              '<div class="item-name">' + escapeHtml(it.name) + '</div>' +
              subHtml +
            '</div>' +
            '<div class="item-price-cell">' + priceHtml + '</div>' +
          '</div>';
      }
    }

    var subFooter = '';
    if (st.checkoutOpen && st.cashReceived && st.cashReceived > 0) {
      subFooter = 'Contanti: ' + escapeHtml(formatEuro(st.cashReceived)) +
        ' &nbsp;&middot;&nbsp; <span class="accent-change">Resto: ' + escapeHtml(formatEuro(st.change || 0)) + '</span>';
    } else if (st.discount && st.discount > 0) {
      subFooter = 'Subtotale ' + escapeHtml(formatEuro(st.subtotal || st.total)) +
        ' &nbsp;&middot;&nbsp; <span class="accent-disc">Sconto -' + escapeHtml(formatEuro(st.discount)) + '</span>';
    } else if (st.customerName) {
      subFooter = 'Cliente / Tavolo: ' + escapeHtml(st.customerName);
    } else {
      subFooter = isSplit ? escapeHtml(st.stationName) : 'Totale ordine corrente';
    }

    var doneHtml = '';
    if (st.completedOrder) {
      var co = st.completedOrder;
      var payLabel = co.paymentType === 'CARD' ? 'Carta / POS' : 'Contanti';
      var changeLine = (co.paymentType !== 'CARD' && co.cashReceived && co.cashReceived > 0)
        ? '<div class="done-row">Ricevuti: ' + escapeHtml(formatEuro(co.cashReceived)) + '</div>' +
          '<div class="done-change">Resto: ' + escapeHtml(formatEuro(co.change || 0)) + '</div>'
        : '';

      doneHtml =
        '<div class="done-overlay">' +
          '<div class="done-inner">' +
            '<div class="done-check">&#10003;</div>' +
            '<div class="done-title">Grazie! Ordine confermato</div>' +
            '<div class="done-number">#' + escapeHtml(co.orderNumber || '') + '</div>' +
            '<div class="done-summary">' +
              '<div class="done-row">Totale (' + payLabel + '): ' + escapeHtml(formatEuro(co.total)) + '</div>' +
              changeLine +
            '</div>' +
          '</div>' +
        '</div>';
    }

    return (
      '<div class="pane-cell">' +
        '<div class="pane-card ' + themeClass + (isSplit ? ' split-mode' : '') + '">' +
          '<div class="pane-header">' +
            '<div class="pane-title">' + escapeHtml(st.stationName || 'Cassa') + '</div>' +
            '<div class="pane-meta">' + metaText + '</div>' +
          '</div>' +
          '<div class="pane-body">' + bodyHtml + '</div>' +
          '<div class="pane-footer">' +
            '<div class="footer-sub">' + subFooter + '</div>' +
            '<div class="footer-main">' +
              '<div class="total-label">Totale</div>' +
              '<div class="total-value">' + escapeHtml(formatEuro(st.total || 0)) + '</div>' +
            '</div>' +
          '</div>' +
          doneHtml +
        '</div>' +
      '</div>'
    );
  }

  function render(stations) {
    var displayed = resolveDisplayedStations(stations);
    var isSplit = config.mode === 'split';
    var hash = config.mode + '|' + JSON.stringify(displayed);
    if (hash === lastRenderHash) return;
    lastRenderHash = hash;

    var container = document.getElementById('panesContainer');
    if (!container) return;
    container.className = isSplit ? 'panes-table' : 'panes-table single-mode';

    var html = renderPaneHtml(displayed[0], 'theme-left', isSplit);
    if (isSplit && displayed[1]) {
      html += renderPaneHtml(displayed[1], 'theme-right', true);
    }
    container.innerHTML = html;

    var bodies = container.getElementsByClassName('pane-body');
    for (var i = 0; i < bodies.length; i++) {
      bodies[i].scrollTop = bodies[i].scrollHeight;
    }
  }

  // ── ON-DEMAND QR CAMERA LOGIC (ES5, lazy-loaded jsQR) ─────────────────────
  function ensureJsQr(callback) {
    if (jsQrLoaded && window.jsQR) {
      callback(true);
      return;
    }
    if (jsQrLoading) {
      window.setTimeout(function () { ensureJsQr(callback); }, 120);
      return;
    }
    jsQrLoading = true;
    var s = document.createElement('script');
    s.type = 'text/javascript';
    s.src = '/assets/jsqr.js';
    s.onload = function () {
      jsQrLoading = false;
      jsQrLoaded = true;
      callback(!!window.jsQR);
    };
    s.onerror = function () {
      jsQrLoading = false;
      callback(false);
    };
    document.body.appendChild(s);
  }

  function playBeep(ok) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ac = new AC();
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = ok ? 'sine' : 'sawtooth';
      osc.frequency.value = ok ? 1046 : 320;
      gain.gain.value = 0.16;
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      window.setTimeout(function () {
        try { osc.stop(); ac.close(); } catch (e) {}
      }, ok ? 140 : 240);
    } catch (e) {}
  }

  function setQrFooter(msg, cls) {
    var el = document.getElementById('qrFooter');
    if (!el) return;
    el.innerHTML = escapeHtml(msg);
    el.className = 'qr-footer' + (cls ? ' ' + cls : '');
  }

  function stopCameraStream() {
    if (scanInterval) {
      window.clearInterval(scanInterval);
      scanInterval = null;
    }
    if (mediaStream) {
      try {
        var tracks = mediaStream.getTracks();
        for (var i = 0; i < tracks.length; i++) tracks[i].stop();
      } catch (e) {}
      mediaStream = null;
    }
    var video = document.getElementById('qrVideo');
    if (video) {
      try { video.srcObject = null; } catch (e) {}
    }
  }

  function showCameraFallback(title, desc, showHttpsBtn, showStartTapBtn) {
    var fb = document.getElementById('qrFallback');
    var t = document.getElementById('qrFallbackTitle');
    var d = document.getElementById('qrFallbackDesc');
    var acts = document.getElementById('qrFallbackActions');
    if (!fb || !t || !d || !acts) return;

    t.innerHTML = escapeHtml(title);
    d.innerHTML = escapeHtml(desc);

    var html = '';
    if (showHttpsBtn) {
      var httpsUrl = 'https://' + window.location.hostname + ':' + HTTPS_PORT + window.location.pathname + window.location.search;
      html += '<a class="qr-big-btn lime" href="' + escapeHtml(httpsUrl) + '">Passa alla versione HTTPS (porta ' + HTTPS_PORT + ')</a>';
    }
    if (showStartTapBtn) {
      html += '<button type="button" class="qr-big-btn lime" onclick="startLiveCamera()">&#128247; Tocca per attivare Fotocamera</button>';
    }
    html += '<button type="button" class="qr-big-btn dark" onclick="document.getElementById(\\'qrPhotoInput\\').click()">&#128247; Scatta Foto QR</button>';
    acts.innerHTML = html;
    fb.style.display = 'block';
  }

  function hideCameraFallback() {
    var fb = document.getElementById('qrFallback');
    if (fb) fb.style.display = 'none';
  }

  window.startLiveCamera = function () {
    stopCameraStream();
    hideCameraFallback();

    var host = window.location.hostname;
    var isLocal = host === 'localhost' || host === '127.0.0.1';
    var isSecure = window.location.protocol === 'https:' || isLocal;

    if (!isSecure) {
      showCameraFallback(
        'Serve la pagina HTTPS per la fotocamera live',
        'Su rete locale i browser sbloccano la fotocamera solo in HTTPS. Apri questa stessa schermata in HTTPS una sola volta (accetta il certificato locale) per avere Display + QR integrati.',
        true,
        false
      );
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showCameraFallback(
        'Fotocamera live non supportata su questo tablet',
        'Questo dispositivo puo funzionare come schermo cliente, oppure puoi scattare una foto al QR qui sotto.',
        false,
        false
      );
      return;
    }

    setQrFooter('Avvio fotocamera in corso...', '');
    ensureJsQr(function (loaded) {
      if (!loaded) {
        setQrFooter('Impossibile caricare il decoder QR locale', 'err');
        return;
      }
      var constraints = {
        video: {
          facingMode: { ideal: config.facing || 'user' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      };

      navigator.mediaDevices.getUserMedia(constraints).then(function (stream) {
        if (!qrOverlayOpen) {
          var tr = stream.getTracks();
          for (var k = 0; k < tr.length; k++) tr[k].stop();
          return;
        }
        mediaStream = stream;
        var video = document.getElementById('qrVideo');
        video.srcObject = stream;
        var playPromise = video.play();
        if (playPromise && playPromise.catch) {
          playPromise.catch(function () {});
        }
        var camLabel = config.facing === 'environment' ? 'Posteriore' : 'Frontale';
        setQrFooter('Fotocamera ' + camLabel + ' attiva — Inquadra il codice QR (PL-...)', '');

        var canvas = document.getElementById('qrCanvas');
        var ctx = canvas.getContext('2d');

        scanInterval = window.setInterval(function () {
          if (!qrOverlayOpen || pendingChoiceCode) return;
          if (!video || video.readyState < 2 || !window.jsQR) return;
          var vw = video.videoWidth;
          var vh = video.videoHeight;
          if (!vw || !vh) return;
          var scale = Math.min(1, 640 / vw);
          var w = Math.floor(vw * scale);
          var h = Math.floor(vh * scale);
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          ctx.drawImage(video, 0, 0, w, h);
          var imgData = ctx.getImageData(0, 0, w, h);
          var res = window.jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
          if (res && res.data) {
            handleDecodedQr(res.data);
          }
        }, 120);
      })['catch'](function (err) {
        var msg = (err && (err.message || err.name)) ? (' (' + (err.message || err.name) + ')') : '';
        showCameraFallback(
          'Tocca per attivare la Fotocamera',
          'Safari richiede un tocco o il consenso fotocamera per avviare il video live' + msg + '.',
          false,
          true
        );
      });
    });
  };

  function openQrOverlay(stationId, stationName, fromRemote) {
    qrOverlayOpen = true;
    qrTriggeredByRemote = !!fromRemote;
    qrTargetStationId = stationId || '';
    qrTargetStationName = stationName || '';

    var ov = document.getElementById('qrOverlay');
    var badge = document.getElementById('qrTargetBadge');
    var flash = document.getElementById('qrFlash');
    if (flash) flash.style.display = 'none';

    var sideClass = '';
    if (qrTargetStationId && config.mode === 'split') {
      sideClass = getStationSide(qrTargetStationId) === 'right' ? 'accent-right' : 'accent-left';
    }
    ov.className = sideClass;
    badge.innerHTML = qrTargetStationName
      ? '&#128247; QR per ' + escapeHtml(qrTargetStationName)
      : '&#128247; Inquadra il QR Ordine';

    ov.style.display = 'block';
    updateReservationCountdown();
    window.startLiveCamera();
  }

  function clearRemoteReservationOnServer(stationId) {
    var xhr = new XMLHttpRequest();
    var q = stationId ? ('?stationId=' + encodeURIComponent(stationId)) : '';
    xhr.open('DELETE', '/api/scanner/reserve' + q, true);
    try { xhr.send(); } catch (e) {}
  }

  window.closeQrOverlay = function (cancelRemote) {
    qrOverlayOpen = false;
    pendingChoiceCode = '';
    stopCameraStream();
    var ov = document.getElementById('qrOverlay');
    if (ov) ov.style.display = 'none';
    var ch = document.getElementById('chooseStationOverlay');
    if (ch) ch.style.display = 'none';

    if (cancelRemote && activeReservation) {
      dismissedReservationCreatedAt = activeReservation.createdAt || 0;
      clearRemoteReservationOnServer(activeReservation.stationId);
      activeReservation = null;
    }
    qrTriggeredByRemote = false;
    qrTargetStationId = '';
    qrTargetStationName = '';
  };

  window.openQrCameraLocal = function () {
    var shown = resolveDisplayedStations(lastStations);
    if (config.mode === 'single' && shown[0] && shown[0].stationId) {
      openQrOverlay(shown[0].stationId, shown[0].stationName, false);
    } else if (lastStations.length === 1) {
      openQrOverlay(lastStations[0].stationId, lastStations[0].stationName, false);
    } else {
      // Split mode local tap: will ask Left or Right right after scan
      openQrOverlay('', '', false);
    }
  };

  window.flipCamera = function () {
    config.facing = config.facing === 'environment' ? 'user' : 'environment';
    persistConfig();
    window.startLiveCamera();
  };

  function postScannedCode(code, targetStationId) {
    setQrFooter('Invio ' + code + ' alla cassa...', '');
    var xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/scanner/scan', true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        var data = {};
        try { data = JSON.parse(xhr.responseText); } catch (e) {}
        playBeep(true);
        stopCameraStream();
        activeReservation = null;

        var flash = document.getElementById('qrFlash');
        var flashTxt = document.getElementById('qrFlashText');
        var destName = data.stationName || qrTargetStationName || 'Cassa';
        var cleanCode = data.code || code;
        if (flashTxt) flashTxt.innerHTML = escapeHtml(cleanCode) + '<br>Inviato a ' + escapeHtml(destName) + ' &#10003;';
        if (flash) flash.style.display = 'block';

        // Automatically close camera overlay and return to live Order Summary!
        window.setTimeout(function () {
          window.closeQrOverlay(false);
          showDisplayToast('QR ' + cleanCode + ' caricato su ' + destName + ' \\u2713');
          pollOnce();
        }, 900);
      } else {
        var errMsg = 'Errore invio QR';
        try {
          var ej = JSON.parse(xhr.responseText);
          if (ej && ej.error === 'choose_station') {
            openStationChoice(code);
            return;
          }
          if (ej && ej.error) errMsg = ej.error;
        } catch (e) {}
        playBeep(false);
        setQrFooter(errMsg, 'err');
      }
    };
    try {
      xhr.send(JSON.stringify({ code: code, stationId: targetStationId || undefined }));
    } catch (e) {
      setQrFooter('Errore di rete', 'err');
    }
  }

  function openStationChoice(code) {
    pendingChoiceCode = code;
    var shown = resolveDisplayedStations(lastStations);
    var lbl = document.getElementById('chooseCodeVal');
    var wrap = document.getElementById('chooseButtonsWrap');
    if (lbl) lbl.innerHTML = escapeHtml(code);

    var html = '';
    for (var i = 0; i < shown.length; i++) {
      var st = shown[i];
      if (!st || !st.stationId || st.missingPlaceholder) continue;
      var cls = i === 0 ? 'choose-btn left' : 'choose-btn right';
      var arrowL = i === 0 ? '&larr; ' : '';
      var arrowR = i === 1 ? ' &rarr;' : '';
      html += '<button type="button" class="' + cls + '" onclick="confirmStationChoice(\\'' + escapeHtml(st.stationId) + '\\')">' +
        arrowL + escapeHtml(st.stationName) + arrowR + '</button>';
    }
    if (wrap) wrap.innerHTML = html;
    document.getElementById('chooseStationOverlay').style.display = 'block';
  }

  window.confirmStationChoice = function (stationId) {
    var code = pendingChoiceCode;
    pendingChoiceCode = '';
    document.getElementById('chooseStationOverlay').style.display = 'none';
    if (code) postScannedCode(code, stationId);
  };

  window.cancelStationChoice = function () {
    pendingChoiceCode = '';
    document.getElementById('chooseStationOverlay').style.display = 'none';
  };

  function handleDecodedQr(rawText) {
    if (!rawText || pendingChoiceCode) return;
    var now = new Date().getTime();
    if (rawText === lastScanCode && now - lastScanTs < 3000) return;
    lastScanCode = rawText;
    lastScanTs = now;

    if (qrTargetStationId) {
      postScannedCode(rawText, qrTargetStationId);
      return;
    }
    if (activeReservation && activeReservation.expiresAt > now) {
      postScannedCode(rawText, activeReservation.stationId);
      return;
    }
    if (lastStations.length === 1 && lastStations[0].stationId) {
      postScannedCode(rawText, lastStations[0].stationId);
      return;
    }
    playBeep(true);
    openStationChoice(rawText);
  }

  window.handlePhotoUpload = function (input) {
    var file = input && input.files && input.files[0];
    if (!file) return;
    ensureJsQr(function (loaded) {
      if (!loaded) return;
      var img = new Image();
      img.onload = function () {
        var canvas = document.getElementById('qrCanvas');
        var ctx = canvas.getContext('2d');
        var maxSide = Math.max(img.width, img.height);
        var scale = Math.min(1, 1024 / maxSide);
        var w = Math.floor(img.width * scale);
        var h = Math.floor(img.height * scale);
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(img, 0, 0, w, h);
        var imgData = ctx.getImageData(0, 0, w, h);
        var res = window.jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
        try { URL.revokeObjectURL(img.src); } catch (e) {}
        input.value = '';
        if (res && res.data) {
          handleDecodedQr(res.data);
        } else {
          playBeep(false);
          setQrFooter('Nessun QR trovato nella foto. Riprova avvicinandoti.', 'err');
        }
      };
      img.src = URL.createObjectURL(file);
    });
  };

  function updateReservationCountdown() {
    var lbl = document.getElementById('qrCountdownLabel');
    if (!lbl) return;
    if (activeReservation && activeReservation.expiresAt > new Date().getTime()) {
      var secs = Math.max(1, Math.ceil((activeReservation.expiresAt - new Date().getTime()) / 1000));
      lbl.innerHTML = 'Chiusura auto: ' + secs + 's';
    } else {
      lbl.innerHTML = '';
    }
  }

  function handleRemoteReservation(res) {
    var now = new Date().getTime();
    if (res && res.expiresAt > now) {
      activeReservation = res;
      // Only auto-open camera overlay if this display is HTTPS (or localhost) AND displays this station
      var isSecure = window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';

      if (
        isSecure &&
        isStationShownOnThisDisplay(res.stationId) &&
        res.createdAt !== dismissedReservationCreatedAt
      ) {
        if (!qrOverlayOpen || qrTargetStationId !== res.stationId) {
          openQrOverlay(res.stationId, res.stationName, true);
        } else {
          updateReservationCountdown();
        }
      }
    } else {
      activeReservation = null;
      // If the overlay was opened remotely by a PC reservation and it expired or was cancelled, close automatically!
      if (qrOverlayOpen && qrTriggeredByRemote && !pendingChoiceCode) {
        window.closeQrOverlay(false);
      }
    }
  }

  function pollOnce() {
    if (requestInFlight) return;
    requestInFlight = true;
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/api/display/state?_t=' + (new Date().getTime()), true);
    xhr.timeout = 3000;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      requestInFlight = false;
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          var data = JSON.parse(xhr.responseText);
          setConnDot('ok');
          lastStations = data.stations || [];
          render(lastStations);
          handleRemoteReservation(data.reservation || null);
        } catch (e) {
          setConnDot('err');
        }
      } else {
        setConnDot('err');
      }
    };
    xhr.onerror = function () {
      requestInFlight = false;
      setConnDot('err');
    };
    xhr.ontimeout = function () {
      requestInFlight = false;
      setConnDot('err');
    };
    try {
      xhr.send();
    } catch (e) {
      requestInFlight = false;
      setConnDot('err');
    }
  }

  window.setMode = function (mode) {
    config.mode = mode === 'split' ? 'split' : 'single';
    persistConfig();
    updateToolbarButtons();
    lastRenderHash = '';
    render(lastStations);
  };

  window.swapSides = function () {
    var displayed = resolveDisplayedStations(lastStations);
    var lId = displayed[0] ? displayed[0].stationId : config.leftId;
    var rId = displayed[1] && !displayed[1].missingPlaceholder ? displayed[1].stationId : config.rightId;
    config.leftId = rId || '';
    config.rightId = lId || '';
    persistConfig();
    lastRenderHash = '';
    render(lastStations);
  };

  window.onModalModeChange = function () {
    var selMode = document.getElementById('selMode');
    var rg = document.getElementById('rightGroup');
    if (selMode && rg) {
      rg.style.display = selMode.value === 'split' ? 'block' : 'none';
    }
  };

  window.openSettings = function () {
    var selMode = document.getElementById('selMode');
    var selLeft = document.getElementById('selLeft');
    var selRight = document.getElementById('selRight');
    var selCam = document.getElementById('selCamFacing');
    selMode.value = config.mode;
    if (selCam) selCam.value = config.facing || 'user';

    var opts = '<option value="">Automatica</option>';
    for (var i = 0; i < lastStations.length; i++) {
      var s = lastStations[i];
      opts += '<option value="' + escapeHtml(s.stationId) + '">' + escapeHtml(s.stationName) + '</option>';
    }
    selLeft.innerHTML = opts;
    selRight.innerHTML = opts;
    selLeft.value = config.leftId || '';
    selRight.value = config.rightId || '';
    window.onModalModeChange();
    document.getElementById('settingsModal').style.display = 'block';
  };

  window.closeSettings = function () {
    document.getElementById('settingsModal').style.display = 'none';
  };

  window.saveSettings = function () {
    config.mode = document.getElementById('selMode').value === 'split' ? 'split' : 'single';
    config.leftId = document.getElementById('selLeft').value || '';
    config.rightId = document.getElementById('selRight').value || '';
    var selCam = document.getElementById('selCamFacing');
    if (selCam) config.facing = selCam.value || 'user';
    persistConfig();
    updateToolbarButtons();
    lastRenderHash = '';
    render(lastStations);
    window.closeSettings();
  };

  window.toggleFs = function () {
    var doc = document;
    var el = doc.documentElement;
    var isFs = doc.fullscreenElement || doc.webkitFullscreenElement;
    try {
      if (!isFs) {
        if (el.requestFullscreen) el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (doc.exitFullscreen) doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      }
    } catch (e) {}
  };

  loadConfig();
  updateToolbarButtons();
  pollOnce();
  window.setInterval(pollOnce, POLL_MS);
  window.setInterval(updateReservationCountdown, 500);
})();
</script>
</body>
</html>`;
}
