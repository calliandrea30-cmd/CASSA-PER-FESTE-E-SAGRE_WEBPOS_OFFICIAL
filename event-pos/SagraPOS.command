#!/bin/bash
# ╔══════════════════════════════════════════════════════════════════════════╗
# ║                🏪 SAGRA POS v2.0 — AVVIO ULTRA-RAPIDO                    ║
# ║                Doppio clic per avviare su macOS                          ║
# ╚══════════════════════════════════════════════════════════════════════════╝

cd "$(dirname "$0")"
PROJECT_ROOT="$(pwd)"
CONFIG_FILE="$PROJECT_ROOT/config.local.json"

API_PID=""
WEB_PID=""
AGENT_PID=""

cleanup() {
  echo ""
  echo "🛑 Arresto di tutti i servizi SagraPOS..."
  [ -n "$API_PID"   ] && kill "$API_PID"   2>/dev/null || true
  [ -n "$WEB_PID"   ] && kill "$WEB_PID"   2>/dev/null || true
  [ -n "$AGENT_PID" ] && kill "$AGENT_PID" 2>/dev/null || true
  pkill -f "print-agent" 2>/dev/null || true
  pkill -f "apps/api/dist" 2>/dev/null || true
  echo "👋 SagraPOS terminato. Arrivederci!"
}
trap cleanup EXIT INT TERM

log_info()  { echo "   $1"; }
log_ok()    { echo "✅ $1"; }
log_warn()  { echo "⚠️  $1"; }
log_err()   { echo "❌ $1"; }
log_step()  { echo ""; echo "──────────────────────────────────────────────────"; echo "🔧 $1"; }

clear 2>/dev/null || true
echo "╔══════════════════════════════════════════════════════════════════╗"
echo "║                🏪 SAGRA POS v2.0 — AVVIO SISTEMA                 ║"
echo "║           Sistema Cassa Touch per Pro Loco, Sagre ed Enti        ║"
echo "╚══════════════════════════════════════════════════════════════════╝"
echo ""

# ── 0. Rimuovi eventuale quarantena solo dallo script (istantaneo, senza scansionare node_modules) ─
xattr -d com.apple.quarantine "$0" 2>/dev/null || true

# ── 1. Verifica Node.js (con installazione guidata Homebrew se disponibile) ───
if ! command -v node &>/dev/null; then
  export PATH="/usr/local/bin:/opt/homebrew/bin:$HOME/.nvm/versions/node/$(ls ~/.nvm/versions/node 2>/dev/null | sort -V | tail -1)/bin:$PATH"
fi
if ! command -v node &>/dev/null; then
  if command -v brew &>/dev/null; then
    log_step "Installazione automatica Node.js tramite Homebrew..."
    brew install node || true
  fi
fi
if ! command -v node &>/dev/null; then
  echo "❌ Node.js non trovato sul sistema."
  osascript -e 'display alert "Installa Node.js (Gratuito)" message "SagraPOS richiede il motore gratuito Node.js LTS. Si aprirà la pagina ufficiale nodejs.org: clicca sul pulsante verde LTS, installalo e riapri SagraPOS.app." as critical' 2>/dev/null || true
  open "https://nodejs.org/it" 2>/dev/null || true
  exit 1
fi
log_ok "Node.js $(node --version) pronto"

# ── 2. Verifica e installazione automatica dipendenze ─────────────────────────
if [ ! -d "$PROJECT_ROOT/node_modules/socket.io-client" ]; then
  log_step "Prima installazione: scarico i componenti necessari..."
  log_info "Richiede 1-2 minuti solo alla primissima apertura..."
  npm install --no-audit --no-fund || { log_err "Installazione fallita. Controlla la connessione internet."; exit 1; }
  log_ok "Componenti installati con successo!"
fi

if [ ! -f "$PROJECT_ROOT/apps/api/.env" ]; then
  echo 'DATABASE_URL="file:./dev.db"' > "$PROJECT_ROOT/apps/api/.env"
fi

# Compila Print Agent solo se mancante o modificato
if [ ! -f "$PROJECT_ROOT/apps/print-agent/dist/index.js" ] || [ -n "$(find "$PROJECT_ROOT/apps/print-agent/src" -newer "$PROJECT_ROOT/apps/print-agent/dist/index.js" 2>/dev/null)" ]; then
  log_step "Aggiornamento Print Agent stampante..."
  (cd "$PROJECT_ROOT/apps/print-agent" && npx tsc)
  log_ok "Print Agent pronto!"
fi

# ── 3. Scelta modalità (Server Principale o Cassa Aggiuntiva) ─────────────────
CURRENT_MODE=""
CURRENT_SERVER_IP=""
if [ -f "$CONFIG_FILE" ]; then
  CURRENT_MODE=$(node -e "try{const c=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log(c.isServer?'1':'2')}catch{}" "$CONFIG_FILE" 2>/dev/null || true)
  CURRENT_SERVER_IP=$(node -e "try{const c=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log(c.serverIp||'')}catch{}" "$CONFIG_FILE" 2>/dev/null || true)
fi

echo ""
echo "Come vuoi utilizzare questo computer?"
echo ""
echo "  [1] CASSA 1 — SERVER PRINCIPALE (Gestisce database + cassa principale)"
echo "  [2] CASSA AGGIUNTIVA / CLIENT   (Si collega alla Cassa 1 via Wi-Fi o Hotspot)"
echo "  [3] Reset configurazione"
echo ""

SCELTA=""
if [ -n "$CURRENT_MODE" ]; then
  if [ "$CURRENT_MODE" = "1" ]; then
    echo "💡 Ruolo salvato: [1] CASSA 1 (SERVER PRINCIPALE)"
  else
    echo "💡 Ruolo salvato: [2] CASSA AGGIUNTIVA (Server: $CURRENT_SERVER_IP)"
  fi
  echo "Premi INVIO per confermare, o digita 1, 2 o 3 [avvio automatico in 4 secondi]:"
  read -t 4 -r SCELTA || true
  [ -z "$SCELTA" ] && SCELTA="$CURRENT_MODE"
else
  printf "Digita 1 o 2 e premi Invio [default: 1]: "
  read -r SCELTA
  [ -z "$SCELTA" ] && SCELTA="1"
fi

if [ "$SCELTA" = "3" ]; then
  rm -f "$CONFIG_FILE"
  echo "✅ Configurazione resettata."
  printf "Scegli ora: 1 (Server) o 2 (Cassa Aggiuntiva): "
  read -r SCELTA
  [ -z "$SCELTA" ] && SCELTA="1"
fi

# Libera sempre la porta 3002 del Print Agent locale prima dell'avvio
PIDS_3002=$(lsof -ti :3002 2>/dev/null || true)
[ -n "$PIDS_3002" ] && echo "$PIDS_3002" | xargs kill -9 2>/dev/null || true

# ══════════════════════════════════════════════════════════════════════════════
# MODALITÀ 1: CASSA 1 (SERVER PRINCIPALE)
# ══════════════════════════════════════════════════════════════════════════════
if [ "$SCELTA" = "1" ]; then
  log_step "Preparazione CASSA 1 (SERVER PRINCIPALE)"

  if [ ! -f "$PROJECT_ROOT/packages/shared-types/dist/index.d.ts" ] || [ -n "$(find "$PROJECT_ROOT/packages/shared-types/src" -newer "$PROJECT_ROOT/packages/shared-types/dist/index.d.ts" 2>/dev/null)" ]; then
    (cd "$PROJECT_ROOT/packages/shared-types" && npx tsc)
  fi

  # Compatibile sia con Intel (darwin) che Apple Silicon M1/M2/M3/M4 (darwin-arm64)!
  if ! ls "$PROJECT_ROOT"/node_modules/.prisma/client/libquery_engine-darwin*.dylib.node &>/dev/null; then
    log_step "Generazione Database Client Prisma per macOS..."
    (cd "$PROJECT_ROOT/apps/api" && npx prisma generate)
    log_ok "Database Client generato!"
  fi

  if [ ! -f "$PROJECT_ROOT/apps/api/dist/index.js" ] || [ -n "$(find "$PROJECT_ROOT/apps/api/src" -newer "$PROJECT_ROOT/apps/api/dist/index.js" 2>/dev/null)" ]; then
    log_step "Compilazione API Server..."
    (cd "$PROJECT_ROOT/apps/api" && npx prisma generate && npx tsc)
    log_ok "API Server compilato!"
  fi

  if [ ! -f "$PROJECT_ROOT/apps/web/.next/BUILD_ID" ] || [ -n "$(find "$PROJECT_ROOT/apps/web/src" -newer "$PROJECT_ROOT/apps/web/.next/BUILD_ID" 2>/dev/null)" ]; then
    log_step "Compilazione Interfaccia Touch SagraPOS..."
    (cd "$PROJECT_ROOT/apps/web" && npx next build)
    log_ok "Interfaccia Web pronta!"
  fi

  # Rilevamento IP reale (ignora interfacce virtuali)
  SERVER_IP=$(node -e "const os=require('os'),p=[],s=[];for(const[n,a]of Object.entries(os.networkInterfaces())){const v=/vbox|virtualbox|vmware|utun|bridge|awdl|llw|docker/i.test(n);for(const x of a||[]){if(x.family==='IPv4'&&!x.internal&&!x.address.startsWith('169.254.')){(v?s:p).push(x.address)}}}console.log(p[0]||s[0]||'127.0.0.1')" 2>/dev/null || echo "127.0.0.1")

  node -e "require('fs').writeFileSync(process.argv[1],JSON.stringify({isServer:true,serverIp:process.argv[2]},null,2))" "$CONFIG_FILE" "$SERVER_IP"

  for PORT in 3001 3000; do
    PIDS_ON_PORT=$(lsof -ti :"$PORT" 2>/dev/null || true)
    if [ -n "$PIDS_ON_PORT" ]; then
      echo "$PIDS_ON_PORT" | xargs kill -9 2>/dev/null || true
      sleep 0.5
    fi
  done

  if [ ! -f "$PROJECT_ROOT/apps/api/prisma/dev.db" ] || [ "$PROJECT_ROOT/apps/api/prisma/schema.prisma" -nt "$PROJECT_ROOT/apps/api/prisma/dev.db" ]; then
    (cd "$PROJECT_ROOT/apps/api" && npx prisma db push >/dev/null 2>&1 || true)
  fi

  # Aggiorna config.json preservando printers e STATION_ID
  node -e "const fs=require('fs'),p=process.argv[1];let c={printers:[]};try{c=JSON.parse(fs.readFileSync(p,'utf8'))}catch{}c.SERVER_URL='http://127.0.0.1:3001';c.AGENT_ID=c.AGENT_ID||'agent-server-local';if(!Array.isArray(c.printers))c.printers=[];fs.writeFileSync(p,JSON.stringify(c,null,2))" "$PROJECT_ROOT/apps/print-agent/config.json"

  log_step "Avvio servizi Cassa 1 (API + Web Touch + Spooler Stampa)..."
  (cd "$PROJECT_ROOT/apps/api" && PORT=3001 HOST=0.0.0.0 NODE_ENV=production node dist/index.js) &
  API_PID=$!

  for i in $(seq 1 30); do
    if curl -sf "http://127.0.0.1:3001/health" >/dev/null 2>&1; then break; fi
    sleep 0.4
  done

  (cd "$PROJECT_ROOT/apps/web" && npx next start -p 3000 -H 0.0.0.0) &
  WEB_PID=$!

  (cd "$PROJECT_ROOT/apps/print-agent" && node dist/index.js) &
  AGENT_PID=$!

  for i in $(seq 1 35); do
    if curl -sf "http://127.0.0.1:3000" >/dev/null 2>&1; then break; fi
    sleep 0.4
  done

  LOCAL_HOST=$(scutil --get LocalHostName 2>/dev/null || hostname 2>/dev/null || echo "mac")

  echo ""
  echo "╔══════════════════════════════════════════════════════════════════╗"
  echo "║                ✅  SAGRA POS OPERATIVO! (CASSA 1)                ║"
  echo "╠══════════════════════════════════════════════════════════════════╣"
  printf "║  🖥️  SU QUESTO COMPUTER : %-39s║\n" "http://localhost:3000"
  echo "╠══════════════════════════════════════════════════════════════════╣"
  echo "║  📱  DA IPAD / TABLET / ALTRI COMPUTER (Stesso Wi-Fi/Hotspot):  ║"
  printf "║  👉 Cassa / Tablet : %-43s║\n" "http://$SERVER_IP:3000"
  printf "║  👉 Cucina (KDS)   : %-43s║\n" "http://$SERVER_IP:3000/kds"
  printf "║  👉 Admin          : %-43s║\n" "http://$SERVER_IP:3000/admin"
  printf "║  🍏 Oppure Bonjour : %-43s║\n" "http://$LOCAL_HOST.local:3000"
  echo "║                                                                  ║"
  echo "║  ⚠️  NON CHIUDERE QUESTA FINESTRA DURANTE IL SERVIZIO            ║"
  echo "╚══════════════════════════════════════════════════════════════════╝"
  echo ""

  open "http://localhost:3000" 2>/dev/null || true
  wait "$API_PID"

# ══════════════════════════════════════════════════════════════════════════════
# MODALITÀ 2: CASSA AGGIUNTIVA / SECONDARIA (ZERO COMPILAZIONE WEB!)
# ══════════════════════════════════════════════════════════════════════════════
else
  log_step "Avvio modalità CASSA AGGIUNTIVA (CLIENT)"

  SERVER_IP="$CURRENT_SERVER_IP"
  if [ -z "$SERVER_IP" ] || [ "$SERVER_IP" = "127.0.0.1" ]; then
    SERVER_IP=$(osascript << 'APPLESCRIPT' 2>/dev/null || true
set defaultIP to "192.168."
try
  set result to display dialog "Inserisci l'indirizzo IP mostrato sulla Cassa 1 (Server):" & return & return & "(Es. 192.168.1.50 oppure 192.168.43.150 su Hotspot)" default answer defaultIP with title "SagraPOS — Cassa Aggiuntiva" buttons {"Annulla", "Connetti"} default button "Connetti"
  if button returned of result is "Connetti" then
    return text returned of result
  end if
on error
  return ""
end try
APPLESCRIPT
)
  fi

  if [ -z "$SERVER_IP" ]; then
    printf "Inserisci l'IP del Server Cassa 1 (es. 192.168.43.150): "
    read -r SERVER_IP
  fi

  if [ -z "$SERVER_IP" ]; then
    log_err "Nessun IP inserito. Impossibile avviare."
    exit 1
  fi

  SERVER_IP=$(echo "$SERVER_IP" | sed -e 's|http://||g' -e 's|https://||g' -e 's|:3000||g' -e 's|:3001||g' -e 's|/.*||g' -e 's| ||g')

  node -e "require('fs').writeFileSync(process.argv[1],JSON.stringify({isServer:false,serverIp:process.argv[2]},null,2))" "$CONFIG_FILE" "$SERVER_IP"
  node -e "const fs=require('fs'),p=process.argv[1],ip=process.argv[2],h=process.argv[3];let c={printers:[]};try{c=JSON.parse(fs.readFileSync(p,'utf8'))}catch{}c.SERVER_URL='http://'+ip+':3001';c.AGENT_ID=c.AGENT_ID||('agent-client-'+h);if(!Array.isArray(c.printers))c.printers=[];fs.writeFileSync(p,JSON.stringify(c,null,2))" "$PROJECT_ROOT/apps/print-agent/config.json" "$SERVER_IP" "$(hostname)"

  log_step "Avvio Print Agent per stampanti locali..."
  (cd "$PROJECT_ROOT/apps/print-agent" && node dist/index.js) &
  AGENT_PID=$!

  echo ""
  echo "╔══════════════════════════════════════════════════════════════════╗"
  echo "║            ✅  CASSA AGGIUNTIVA CONNESSA A CASSA 1!              ║"
  echo "╠══════════════════════════════════════════════════════════════════╣"
  printf "║  📡 Server collegato : %-41s║\n" "http://$SERVER_IP:3000"
  echo "║  ⚠️  NON CHIUDERE QUESTA FINESTRA DURANTE IL SERVIZIO            ║"
  echo "╚══════════════════════════════════════════════════════════════════╝"
  echo ""

  open "http://$SERVER_IP:3000" 2>/dev/null || true
  wait "$AGENT_PID"
fi
