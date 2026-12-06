#!/usr/bin/env bash
# promo.sh init  <name> <url>                     create ~/promo-projects/<name> from the template
# promo.sh probe <name> <path> [--click "text"]... list tappable elements + screenshot of a page
# promo.sh make  <name> <flow> [preview|final]    record + render one flow
#   preview: 540x960 30fps for checking pacing/camera. final: 1080x1920 60fps.
#   SKIP_RECORD=1 re-renders from the last recording (camera/outro tweaks only).
# <name> may also be a path to a project dir. Env: PROMO_PROJECTS (default ~/promo-projects), PROMO_WORK.
set -euo pipefail

ENGINE=$(cd "$(dirname "$0")" && pwd)
PROJECTS=${PROMO_PROJECTS:-$HOME/promo-projects}
WORK=${PROMO_WORK:-$HOME/.cache/phone-demo}
CMD=${1:-}
shift || true

project_dir() {
  if [ -d "$1" ]; then (cd "$1" && pwd); else echo "$PROJECTS/$1"; fi
}

bootstrap() {
  for bin in node npx python3 ffmpeg ffprobe Xvfb rsync; do
    command -v "$bin" >/dev/null || { echo "missing dependency: $bin (apt install xvfb ffmpeg rsync python3)" >&2; exit 1; }
  done
  mkdir -p "$WORK"
  rsync -a --exclude template "$ENGINE"/ "$WORK"/
  cd "$WORK"
  if [ ! -d node_modules/remotion ] || [ ! -d node_modules/playwright ]; then
    echo "== npm install (first run only)"
    npm install --no-audit --no-fund --loglevel=error
  fi
  SHELL_BIN=$(ls -d "$HOME"/.cache/ms-playwright/chromium_headless_shell-*/chrome-linux/headless_shell 2>/dev/null | tail -1 || true)
  if [ -z "$SHELL_BIN" ] || ! ls -d "$HOME"/.cache/ms-playwright/chromium-* >/dev/null 2>&1; then
    echo "== playwright install chromium (first run only)"
    npx playwright install chromium
    SHELL_BIN=$(ls -d "$HOME"/.cache/ms-playwright/chromium_headless_shell-*/chrome-linux/headless_shell | tail -1)
  fi
}

case "$CMD" in
  init)
    NAME=${1:?usage: promo.sh init <name> <url>}
    URL=${2:?usage: promo.sh init <name> <url>}
    DIR=$(project_dir "$NAME")
    [ -e "$DIR/project.json" ] && { echo "already exists: $DIR" >&2; exit 1; }
    mkdir -p "$DIR"
    cp -r "$ENGINE/template/." "$DIR/"
    sed -i "s#__NAME__#$(basename "$DIR")#; s#__URL__#$URL#" "$DIR/project.json"
    echo "created $DIR — edit project.json, then: promo.sh probe $NAME /"
    ;;
  probe)
    DIR=$(project_dir "${1:?usage: promo.sh probe <name> <path>}")
    shift
    bootstrap
    node probe.mjs "$DIR" "$@"
    ;;
  make)
    DIR=$(project_dir "${1:?usage: promo.sh make <name> <flow> [preview|final]}")
    FLOW=${2:?usage: promo.sh make <name> <flow> [preview|final]}
    MODE=${3:-final}
    [ -f "$DIR/flows/$FLOW.mjs" ] || { echo "no such flow: $DIR/flows/$FLOW.mjs" >&2; exit 1; }
    bootstrap
    NAME=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1])).name)" "$DIR/project.json")
    KEY="$NAME-$FLOW"
    mkdir -p public out "$DIR/check"
    if [ "${SKIP_RECORD:-}" != 1 ]; then
      echo "== record $KEY (runs in real time)"
      pkill -f "Xvfb ${DISPLAY_NUM:-:77}" 2>/dev/null || true
      node record.mjs "$DIR" "$FLOW"
      echo "== prep"
      python3 prep.py "$KEY"
    fi
    [ -f "public/$KEY.mp4" ] || { echo "no recording for $KEY; run without SKIP_RECORD" >&2; exit 1; }
    ffmpeg -loglevel error -y -i "public/$KEY.mp4" -vf "fps=1/3,scale=195:-1,tile=8x3" -frames:v 1 "$DIR/check/$FLOW-recording.png"
    echo "recording contact sheet: $DIR/check/$FLOW-recording.png"

    node --input-type=module -e "
      import { loadProject } from './lib.mjs'
      import { copyFileSync, writeFileSync, mkdirSync } from 'node:fs'
      import { extname } from 'node:path'
      const p = await loadProject(process.argv[1])
      const brand = { name: p.name, ...p.brand }
      if (brand.logo) {
        const logo = '$NAME-logo' + extname(brand.logo)
        copyFileSync(p.dir + '/' + brand.logo, 'public/' + logo)
        brand.logo = logo
      }
      const { title } = await import(p.dir + '/flows/$FLOW.mjs')
      writeFileSync('out/$KEY.props.json', JSON.stringify({ flow: '$KEY', brand, preview: '$MODE' === 'preview' }))
      mkdirSync(p.out, { recursive: true })
      writeFileSync('out/$KEY.dest', p.out + '/' + (title ?? '$FLOW'))
    " "$DIR"
    DEST=$(cat "out/$KEY.dest")
    if [ "$MODE" = preview ]; then OUT="$DEST-预览.mp4"; RENDER=(--scale=0.5 --crf=26); else OUT="$DEST.mp4"; RENDER=(--crf=16); fi
    echo "== render ($MODE) -> $OUT"
    npx remotion render src/index.ts Promo "out/$KEY-$MODE.mp4" \
      --props="out/$KEY.props.json" --codec=h264 --pixel-format=yuv420p "${RENDER[@]}" \
      --concurrency="$(nproc)" --browser-executable="$SHELL_BIN" --log=error
    cp "out/$KEY-$MODE.mp4" "$OUT"
    SHEET="${OUT%.mp4}-缩略图.png"
    ffmpeg -loglevel error -y -i "$OUT" -vf "fps=1/4,scale=216:-1,tile=7x2" -frames:v 1 "$SHEET"
    echo "DONE $OUT ($(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT")s)"
    echo "contact sheet: $SHEET"
    ;;
  *)
    sed -n '2,8p' "$0"
    exit 1
    ;;
esac
