"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderScannerPage = renderScannerPage;
/**
 * Camera QR Code Scanner page for iPad / Smartphone.
 * Uses local offline `/assets/jsqr.js` and works over local HTTPS (port 3443) for live camera stream,
 * with automatic photo-capture fallback if opened over plain HTTP.
 * Supports fixed-station targeting AND shared 2-station mode (with PC "Prenota Scanner" reservation
 * and 1-tap "← Cassa 1 | Cassa 2 →" routing).
 */
function renderScannerPage(httpsPort) {
    return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title>SagraPOS — Scanner QR Fotocamera</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    background: #090D16;
    color: #F8FAFC;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    overflow: hidden;
    -webkit-user-select: none;
    user-select: none;
  }

  .app {
    display: flex;
    flex-direction: column;
    height: 100%;
    width: 100%;
  }

  /* Header */
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 14px;
    background: #111827;
    border-bottom: 1px solid rgba(255,255,255,0.08);
    flex-shrink: 0;
  }
  .header-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 800;
    font-size: 15px;
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #F59E0B;
  }
  .dot.ok { background: #22C55E; box-shadow: 0 0 8px rgba(34,197,94,0.8); }
  .dot.err { background: #EF4444; }
  .header-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .pill-btn {
    border: 1px solid rgba(255,255,255,0.16);
    background: #1F2937;
    color: #F8FAFC;
    border-radius: 999px;
    padding: 7px 12px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    text-decoration: none;
    white-space: nowrap;
  }
  .pill-btn.accent {
    background: #CCF35A;
    color: #0F172A;
    border-color: #CCF35A;
  }

  /* Target Station Bar */
  .target-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    background: #0F172A;
    border-bottom: 1px solid rgba(255,255,255,0.08);
    overflow-x: auto;
    flex-shrink: 0;
  }
  .target-label {
    font-size: 11px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    color: #94A3B8;
    white-space: nowrap;
  }
  .station-pill {
    border: 2px solid #334155;
    background: #1E293B;
    color: #E2E8F0;
    border-radius: 14px;
    padding: 8px 14px;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.15s ease;
  }
  .station-pill.selected-0 {
    background: #4F46E5;
    border-color: #A5B4FC;
    color: #FFFFFF;
  }
  .station-pill.selected-1 {
    background: #059669;
    border-color: #6EE7B7;
    color: #FFFFFF;
  }
  .station-pill.selected-ask {
    background: #C8C3FF;
    border-color: #FFFFFF;
    color: #0F172A;
  }

  /* Reservation Banner (when a PC clicks "Prenota Scanner") */
  .reserve-banner {
    display: none;
    padding: 10px 14px;
    background: linear-gradient(90deg, #4F46E5, #059669);
    color: #FFFFFF;
    font-size: 14px;
    font-weight: 900;
    text-align: center;
    letter-spacing: 0.3px;
    flex-shrink: 0;
    animation: pulseBg 1.2s infinite;
  }
  @keyframes pulseBg {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.85; }
  }

  /* Camera Viewport */
  .viewport {
    position: relative;
    flex: 1;
    background: #000000;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  #video {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  #workCanvas { display: none; }

  .viewfinder {
    position: absolute;
    width: 260px;
    height: 260px;
    width: min(68vw, 300px);
    height: min(68vw, 300px);
    border-radius: 26px;
    box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.45);
    border: 3px solid rgba(204, 243, 90, 0.9);
    pointer-events: none;
    overflow: hidden;
  }
  .scan-line {
    position: absolute;
    left: 10px;
    right: 10px;
    height: 3px;
    background: #CCF35A;
    box-shadow: 0 0 12px #CCF35A;
    top: 12%;
    animation: scanMove 2.2s ease-in-out infinite;
  }
  @keyframes scanMove {
    0%, 100% { top: 12%; }
    50% { top: 86%; }
  }

  .flash-overlay {
    position: absolute;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(34, 197, 94, 0.38);
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.25s ease;
  }
  .flash-overlay.show { opacity: 1; }

  /* Camera / HTTPS error panel */
  .camera-fallback {
    display: none;
    position: absolute;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(9, 13, 22, 0.94);
    padding: 24px;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 14px;
    z-index: 10;
  }
  .camera-fallback h2 { font-size: 20px; font-weight: 900; }
  .camera-fallback p { font-size: 14px; color: #CBD5E1; max-width: 420px; line-height: 1.45; }
  .big-btn {
    border: none;
    border-radius: 16px;
    padding: 14px 22px;
    font-size: 15px;
    font-weight: 900;
    cursor: pointer;
    text-decoration: none;
    display: inline-block;
  }
  .big-btn.lime { background: #CCF35A; color: #0F172A; }
  .big-btn.indigo { background: #4F46E5; color: #FFFFFF; }
  .big-btn.dark { background: #1E293B; color: #F8FAFC; border: 1px solid #475569; }

  /* Bottom Status & Manual Fallback Bar */
  .footer {
    padding: 12px 14px;
    background: #111827;
    border-top: 1px solid rgba(255,255,255,0.08);
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex-shrink: 0;
  }
  .status-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 13px;
    font-weight: 700;
    color: #CBD5E1;
  }
  .status-line.ok { color: #A3E635; }
  .status-line.err { color: #FCA5A5; }
  .manual-row {
    display: flex;
    gap: 8px;
  }
  .manual-input {
    flex: 1;
    height: 42px;
    border-radius: 12px;
    border: 1px solid #334155;
    background: #0F172A;
    color: #FFFFFF;
    padding: 0 12px;
    font-size: 15px;
    font-weight: 800;
    font-family: monospace;
    text-transform: uppercase;
  }
  .manual-send {
    height: 42px;
    padding: 0 16px;
    border-radius: 12px;
    border: none;
    background: #C8C3FF;
    color: #0F172A;
    font-size: 14px;
    font-weight: 900;
    cursor: pointer;
  }

  /* Split-mode 2-button Station Picker Modal (appears on scan when no station fixed/reserved) */
  .choose-modal {
    display: none;
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(0, 0, 0, 0.8);
    z-index: 50;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }
  .choose-modal.show { display: flex; }
  .choose-card {
    background: #111827;
    border: 2px solid #CCF35A;
    border-radius: 24px;
    padding: 22px;
    width: 100%;
    max-width: 520px;
    text-align: center;
  }
  .choose-code {
    font-family: monospace;
    font-size: 30px;
    font-weight: 900;
    color: #CCF35A;
    margin: 8px 0 18px 0;
  }
  .choose-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 14px;
  }
  .choose-station-btn {
    border: none;
    border-radius: 18px;
    padding: 22px 12px;
    font-size: 18px;
    font-weight: 900;
    color: #FFFFFF;
    cursor: pointer;
  }
  .choose-station-btn.c0 { background: #4F46E5; }
  .choose-station-btn.c1 { background: #059669; }
</style>
</head>
<body>
<div class="app">
  <header class="header">
    <div class="header-title">
      <span id="connDot" class="dot"></span>
      <span>SagraPOS · Scanner QR</span>
    </div>
    <div class="header-actions">
      <button type="button" class="pill-btn" id="btnSwitchCam" onclick="toggleCamera()">&#128260; Camera</button>
      <label class="pill-btn" style="cursor:pointer;">
        &#128247; Foto
        <input type="file" id="photoInput" accept="image/*" capture="environment" style="display:none" onchange="handlePhotoFile(this)">
      </label>
      <a class="pill-btn accent" id="linkDisplay" href="/display?mode=split">Display</a>
    </div>
  </header>

  <div class="target-bar" id="targetBar">
    <span class="target-label">Invia a:</span>
    <span id="stationPills" style="display:flex;gap:8px;"></span>
  </div>

  <div id="reserveBanner" class="reserve-banner"></div>

  <main class="viewport">
    <video id="video" playsinline muted autoplay></video>
    <canvas id="workCanvas"></canvas>
    <div class="viewfinder"><div class="scan-line"></div></div>
    <div id="flashOverlay" class="flash-overlay"></div>

    <div id="cameraFallback" class="camera-fallback">
      <h2 id="fallbackTitle">Accesso fotocamera richiesto</h2>
      <p id="fallbackDesc"></p>
      <div id="fallbackActions" style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;"></div>
    </div>
  </main>

  <footer class="footer">
    <div id="statusLine" class="status-line">Inquadra il codice QR (PL-...) sul telefono del cliente</div>
    <div class="manual-row">
      <input id="manualCode" class="manual-input" type="text" placeholder="Oppure digita PL-..." onkeydown="if(event.key==='Enter')sendManual()">
      <button type="button" class="manual-send" onclick="sendManual()">Invia</button>
    </div>
  </footer>
</div>

<div id="chooseModal" class="choose-modal">
  <div class="choose-card">
    <div style="font-size:13px;font-weight:800;color:#94A3B8;text-transform:uppercase;">QR Letto — Scegli la Cassa</div>
    <div id="chooseCodeLabel" class="choose-code">PL-...</div>
    <div id="chooseGrid" class="choose-grid"></div>
    <button type="button" class="big-btn dark" style="width:100%;" onclick="cancelChoose()">Annulla</button>
  </div>
</div>

<script src="/assets/jsqr.js"></script>
<script>
(function () {
  var HTTPS_PORT = ${httpsPort};
  var params = new URLSearchParams(window.location.search);
  var urlStation = params.get('station') || '';
  var urlMode = params.get('mode') || '';

  var stations = [];
  var selectedTarget = urlStation || (urlMode === 'split' ? 'ASK' : '');
  var activeReservation = null;
  var facingMode = params.get('cam') === 'front' ? 'user' : 'environment';
  var mediaStream = null;
  var scanTimer = null;
  var lastScannedCode = '';
  var lastScannedAt = 0;
  var pendingCodeForChoice = '';

  var videoEl = document.getElementById('video');
  var canvasEl = document.getElementById('workCanvas');
  var ctx = canvasEl.getContext('2d', { willReadFrequently: true });

  // Update Display link with matching HTTP origin (port 3001) so old/new tablets work cleanly
  var dispLink = document.getElementById('linkDisplay');
  if (dispLink) {
    dispLink.href = '/display' + (urlMode === 'split' ? '?mode=split' : (urlStation ? '?station=' + encodeURIComponent(urlStation) : ''));
  }

  function setStatus(msg, cls) {
    var el = document.getElementById('statusLine');
    el.textContent = msg;
    el.className = 'status-line' + (cls ? ' ' + cls : '');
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
      setTimeout(function () { osc.stop(); ac.close(); }, ok ? 140 : 240);
    } catch (e) {}
  }

  function flashGreen() {
    var el = document.getElementById('flashOverlay');
    el.classList.add('show');
    setTimeout(function () { el.classList.remove('show'); }, 350);
  }

  function renderStationPills() {
    var wrap = document.getElementById('stationPills');
    wrap.innerHTML = '';

    if (stations.length > 1) {
      var askBtn = document.createElement('button');
      askBtn.type = 'button';
      askBtn.className = 'station-pill' + (selectedTarget === 'ASK' ? ' selected-ask' : '');
      askBtn.textContent = 'Chiedi / Prenotata';
      askBtn.onclick = function () { selectedTarget = 'ASK'; renderStationPills(); };
      wrap.appendChild(askBtn);
    }

    stations.forEach(function (st, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      var isSel = selectedTarget === st.stationId;
      btn.className = 'station-pill' + (isSel ? (idx % 2 === 0 ? ' selected-0' : ' selected-1') : '');
      btn.textContent = st.stationName;
      btn.onclick = function () { selectedTarget = st.stationId; renderStationPills(); };
      wrap.appendChild(btn);
    });
  }

  function updateReservationUI() {
    var banner = document.getElementById('reserveBanner');
    if (activeReservation && activeReservation.expiresAt > Date.now()) {
      var secs = Math.max(1, Math.ceil((activeReservation.expiresAt - Date.now()) / 1000));
      banner.style.display = 'block';
      banner.textContent = 'PRENOTATO DA ' + activeReservation.stationName.toUpperCase() + ' (' + secs + 's) — Inquadra il QR ora!';
    } else {
      activeReservation = null;
      banner.style.display = 'none';
    }
  }

  async function pollServerState() {
    try {
      var res = await fetch('/api/display/state?_t=' + Date.now());
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var data = await res.json();
      document.getElementById('connDot').className = 'dot ok';
      stations = data.stations || [];
      activeReservation = data.reservation || null;

      if (!selectedTarget) {
        if (stations.length === 1) selectedTarget = stations[0].stationId;
        else if (stations.length > 1) selectedTarget = 'ASK';
      }
      renderStationPills();
      updateReservationUI();
    } catch (e) {
      document.getElementById('connDot').className = 'dot err';
    }
  }

  async function sendScanToStation(code, stationId) {
    try {
      setStatus('Invio ' + code + ' in corso...', '');
      var res = await fetch('/api/scanner/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code, stationId: stationId || undefined })
      });
      var data = await res.json();
      if (!res.ok) {
        if (data && data.error === 'choose_station') {
          openChooseModal(code);
          return;
        }
        throw new Error((data && data.error) || 'Errore invio');
      }
      playBeep(true);
      flashGreen();
      activeReservation = null;
      updateReservationUI();
      setStatus('Inviato ' + data.code + ' a ' + data.stationName + ' ✓', 'ok');
    } catch (err) {
      playBeep(false);
      setStatus('Errore: ' + (err.message || err), 'err');
    }
  }

  function openChooseModal(code) {
    pendingCodeForChoice = code;
    document.getElementById('chooseCodeLabel').textContent = code;
    var grid = document.getElementById('chooseGrid');
    grid.innerHTML = '';
    stations.forEach(function (st, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choose-station-btn ' + (idx % 2 === 0 ? 'c0' : 'c1');
      btn.textContent = (idx === 0 ? '← ' : '') + st.stationName + (idx === 1 ? ' →' : '');
      btn.onclick = function () {
        document.getElementById('chooseModal').classList.remove('show');
        var c = pendingCodeForChoice;
        pendingCodeForChoice = '';
        sendScanToStation(c, st.stationId);
      };
      grid.appendChild(btn);
    });
    document.getElementById('chooseModal').classList.add('show');
  }

  window.cancelChoose = function () {
    pendingCodeForChoice = '';
    document.getElementById('chooseModal').classList.remove('show');
  };

  function onDecodedQr(rawText) {
    if (!rawText || pendingCodeForChoice) return;
    var now = Date.now();
    if (rawText === lastScannedCode && now - lastScannedAt < 3200) return;
    lastScannedCode = rawText;
    lastScannedAt = now;

    // Priority 1: Active PC reservation ("Prenota Scanner")
    if (activeReservation && activeReservation.expiresAt > now) {
      sendScanToStation(rawText, activeReservation.stationId);
      return;
    }

    // Priority 2: Fixed selected station
    if (selectedTarget && selectedTarget !== 'ASK') {
      sendScanToStation(rawText, selectedTarget);
      return;
    }

    // Priority 3: Only 1 station exists
    if (stations.length === 1) {
      sendScanToStation(rawText, stations[0].stationId);
      return;
    }

    // Priority 4: Split mode with multiple stations → ask with 2 giant buttons
    playBeep(true);
    openChooseModal(rawText);
  }

  function showFallback(title, desc, showHttpsRedirect) {
    var box = document.getElementById('cameraFallback');
    document.getElementById('fallbackTitle').textContent = title;
    document.getElementById('fallbackDesc').textContent = desc;
    var actions = document.getElementById('fallbackActions');
    actions.innerHTML = '';

    if (showHttpsRedirect) {
      var httpsUrl = 'https://' + window.location.hostname + ':' + HTTPS_PORT + window.location.pathname + window.location.search;
      var a = document.createElement('a');
      a.className = 'big-btn lime';
      a.href = httpsUrl;
      a.textContent = 'Apri in HTTPS sicuro (porta ' + HTTPS_PORT + ')';
      actions.appendChild(a);
    }

    var retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'big-btn indigo';
    retry.textContent = 'Riprova Fotocamera';
    retry.onclick = function () { startCamera(); };
    actions.appendChild(retry);

    var photoBtn = document.createElement('button');
    photoBtn.type = 'button';
    photoBtn.className = 'big-btn dark';
    photoBtn.textContent = 'Scatta Foto QR';
    photoBtn.onclick = function () { document.getElementById('photoInput').click(); };
    actions.appendChild(photoBtn);

    box.style.display = 'flex';
  }

  function stopCamera() {
    if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
    if (mediaStream) {
      mediaStream.getTracks().forEach(function (t) { t.stop(); });
      mediaStream = null;
    }
  }

  async function startCamera() {
    stopCamera();
    document.getElementById('cameraFallback').style.display = 'none';

    var isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!window.isSecureContext && !isLocalhost) {
      showFallback(
        'Serve HTTPS per la fotocamera live',
        'Su rete locale Safari e Chrome attivano il video live solo in HTTPS. Tocca il pulsante verde qui sotto e accetta il certificato locale del server una sola volta.',
        true
      );
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showFallback(
        'Fotocamera live non supportata su questo browser',
        'Puoi comunque scattare una foto al QR con il pulsante "Scatta Foto QR" oppure digitare il codice PL-... in basso.',
        false
      );
      return;
    }

    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      videoEl.srcObject = mediaStream;
      await videoEl.play();
      setStatus('Fotocamera attiva (' + (facingMode === 'user' ? 'Frontale' : 'Posteriore') + ') — Inquadra il QR', '');

      scanTimer = setInterval(function () {
        if (videoEl.readyState < 2 || !window.jsQR) return;
        var vw = videoEl.videoWidth;
        var vh = videoEl.videoHeight;
        if (!vw || !vh) return;

        // Scale down to max 640px wide for snappy decoding on older iPads
        var scale = Math.min(1, 640 / vw);
        var w = Math.floor(vw * scale);
        var h = Math.floor(vh * scale);
        if (canvasEl.width !== w || canvasEl.height !== h) {
          canvasEl.width = w;
          canvasEl.height = h;
        }
        ctx.drawImage(videoEl, 0, 0, w, h);
        var imgData = ctx.getImageData(0, 0, w, h);
        var result = window.jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
        if (result && result.data) {
          onDecodedQr(result.data);
        }
      }, 110);
    } catch (err) {
      showFallback(
        'Permesso fotocamera negato o non disponibile',
        'Consenti l\\'accesso alla fotocamera nelle impostazioni di Safari/Chrome (' + (err.message || err.name || 'errore') + '), oppure usa "Scatta Foto QR".',
        false
      );
    }
  }

  window.toggleCamera = function () {
    facingMode = facingMode === 'environment' ? 'user' : 'environment';
    startCamera();
  };

  window.handlePhotoFile = function (input) {
    var file = input && input.files && input.files[0];
    if (!file || !window.jsQR) return;
    var img = new Image();
    img.onload = function () {
      var scale = Math.min(1, 1024 / Math.max(img.width, img.height));
      var w = Math.floor(img.width * scale);
      var h = Math.floor(img.height * scale);
      canvasEl.width = w;
      canvasEl.height = h;
      ctx.drawImage(img, 0, 0, w, h);
      var imgData = ctx.getImageData(0, 0, w, h);
      var result = window.jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
      URL.revokeObjectURL(img.src);
      input.value = '';
      if (result && result.data) {
        onDecodedQr(result.data);
      } else {
        playBeep(false);
        setStatus('Nessun QR trovato nella foto. Riprova avvicinandoti.', 'err');
      }
    };
    img.src = URL.createObjectURL(file);
  };

  window.sendManual = function () {
    var inp = document.getElementById('manualCode');
    var val = (inp.value || '').trim().toUpperCase();
    if (!val) return;
    inp.value = '';
    onDecodedQr(val);
  };

  pollServerState();
  setInterval(pollServerState, 750);
  setInterval(updateReservationUI, 500);
  startCamera();
})();
</script>
</body>
</html>`;
}
