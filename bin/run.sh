#!/bin/sh
cd "$(dirname "$0")/.." || exit 1
exec env VITE_GAME_DEBUG=false npm run dev -- "$@"
