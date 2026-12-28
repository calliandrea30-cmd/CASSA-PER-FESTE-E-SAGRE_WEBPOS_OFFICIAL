#!/bin/bash
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -f "$SCRIPT_DIR/event-pos/SagraPOS.command" ]; then
  cd "$SCRIPT_DIR/event-pos" && exec bash ./SagraPOS.command "$@"
else
  echo "❌ Cartella event-pos non trovata accanto a SagraPOS.command"
  exit 1
fi
