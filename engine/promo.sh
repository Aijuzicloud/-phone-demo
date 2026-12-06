#!/usr/bin/env bash
# promo.sh init  <name> <url>                     create ~/promo-projects/<name> from the template
# promo.sh probe <name> <path> [--device laptop] [--click "text"]... list tappable elements + screenshot of a page
# promo.sh make  <name> <flow> [preview|final]    record + render one flow
#   preview: 540x960 30fps for checking pacing/camera. final: 1080x1920 60fps.
#   SKIP_RECORD=1 re-renders from the last recording (camera/outro tweaks only).
# promo.sh film  <name> <film> [preview|final]    3D product film from films/<film>.json, one video per aspect
#   Records clips that are missing or older than their flow (RERECORD=1 forces). preview: half size.
#   PROMO_GL (default swangle; angle on a machine with a GPU), PROMO_CONCURRENCY (default 2).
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
  if [ ! -d node_modules/remotion ] || [ ! -d node_modules/playwright ] || [ ! -d node_modules/@remotion/three ] || [ ! -d node_modules/world-atlas ]; then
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
    node --input-type=module -e "const m = await import(process.argv[1]); if ((m.device ?? 'phone') !== 'phone') { console.error('flow ' + process.argv[1] + ' records a ' + m.device + '; tutorials are phone only, use it in a film'); process.exit(1) }" "$DIR/flows/$FLOW.mjs"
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
  film)
    DIR=$(project_dir "${1:?usage: promo.sh film <name> <film> [preview|final]}")
    FILM=${2:?usage: promo.sh film <name> <film> [preview|final]}
    MODE=${3:-final}
    SPEC="$DIR/films/$FILM.json"
    [ -f "$SPEC" ] || { echo "no such storyboard: $SPEC" >&2; exit 1; }
    bootstrap
    npx remotion browser ensure --log=error >/dev/null
    NAME=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1])).name)" "$DIR/project.json")
    mkdir -p public out "$DIR/check"
    CLIPS=$(node -e "const f = JSON.parse(require('fs').readFileSync(process.argv[1])); console.log([...new Set(f.scenes.map((s) => s.clip).filter(Boolean))].join(' '))" "$SPEC")
    for CLIP in $CLIPS; do
      [ -f "$DIR/flows/$CLIP.mjs" ] || { echo "storyboard uses clip \"$CLIP\" but there is no $DIR/flows/$CLIP.mjs" >&2; exit 1; }
      KEY="$NAME-$CLIP"
      if [ "${RERECORD:-}" = 1 ] || [ ! -f "public/$KEY.mp4" ] || [ "$DIR/flows/$CLIP.mjs" -nt "public/$KEY.mp4" ]; then
        echo "== record $KEY (runs in real time)"
        pkill -f "Xvfb ${DISPLAY_NUM:-:77}" 2>/dev/null || true
        node record.mjs "$DIR" "$CLIP"
        python3 prep.py "$KEY"
      fi
    done

    MUSIC=$(node -e "const f = JSON.parse(require('fs').readFileSync(process.argv[1])); console.log(f.music?.file ?? '')" "$SPEC")
    rm -f "out/$NAME-$FILM.beats.json"
    if [ -n "$MUSIC" ]; then
      [ -f "$DIR/$MUSIC" ] || { echo "music file not found: $DIR/$MUSIC" >&2; exit 1; }
      cp "$DIR/$MUSIC" "public/$NAME-music.${MUSIC##*.}"
      python3 beats.py "$DIR/$MUSIC" "out/$NAME-$FILM.beats.json"
    else
      echo "no music: beats follow the rhythm's own tempo"
    fi

    node --input-type=module -e "
      import { loadProject } from './lib.mjs'
      import { copyFileSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
      import { extname } from 'node:path'
      import { execFileSync } from 'node:child_process'
      const [dir, specFile, name, film, music, mode] = process.argv.slice(1)
      const p = await loadProject(dir)
      const spec = JSON.parse(readFileSync(specFile, 'utf8'))
      const brand = { name: p.name, ...p.brand }
      spec.look = { accent: brand.accent ?? '#ff9a3d', ...spec.look }
      spec.outro = { name: brand.name, highlight: brand.highlight, ...spec.outro }
      let logo = null
      if (brand.logo) {
        logo = name + '-logo' + extname(brand.logo)
        copyFileSync(p.dir + '/' + brand.logo, 'public/' + logo)
      }
      const clips = {}
      for (const clip of new Set(spec.scenes.map((s) => s.clip).filter(Boolean))) {
        const m = JSON.parse(readFileSync('public/' + name + '-' + clip + '.json', 'utf8'))
        clips[clip] = { src: name + '-' + clip + '.mp4', width: m.width, height: m.height, device: m.device ?? 'phone', durationMs: m.durationMs }
      }
      const assets = {}
      for (const path of new Set(spec.scenes.flatMap((s) => [s.media, s.callout?.image, ...(s.logos ?? [])]).filter(Boolean))) {
        if (!existsSync(p.dir + '/' + path)) { console.error('storyboard uses ' + path + ' but there is no ' + p.dir + '/' + path); process.exit(1) }
        const src = name + '-asset-' + path.replace(/[^\w.-]/g, '_')
        copyFileSync(p.dir + '/' + path, 'public/' + src)
        const [width, height] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', 'public/' + src], { encoding: 'utf8' }).trim().split(',').map(Number)
        assets[path] = { src, width, height, video: /\.(mp4|mov|webm|m4v)$/i.test(path) }
      }
      const beatsFile = 'out/' + name + '-' + film + '.beats.json'
      const beats = existsSync(beatsFile) ? JSON.parse(readFileSync(beatsFile, 'utf8')) : null
      const bundle = { film: spec, clips, beats, music: music ? name + '-music' + extname(music) : null, logo, host: new URL(p.origin).host, assets }
      writeFileSync('public/film-' + name + '-' + film + '.json', JSON.stringify(bundle))
      mkdirSync(p.out, { recursive: true })
      writeFileSync('out/' + name + '-' + film + '.dest', p.out + '/' + (spec.title ?? film))
      writeFileSync('out/' + name + '-' + film + '.aspects', (spec.aspects ?? ['16:9', '9:16']).join(' '))
    " "$DIR" "$SPEC" "$NAME" "$FILM" "$MUSIC" "$MODE"
    DEST=$(cat "out/$NAME-$FILM.dest")
    if [ "$MODE" = preview ]; then SUFFIX="-预览"; RENDER=(--scale=0.5 --crf=26); else SUFFIX=""; RENDER=(--crf=15 --image-format=png); fi
    for ASPECT in $(cat "out/$NAME-$FILM.aspects"); do
      case "$ASPECT" in 16:9) LABEL=横屏 ;; 9:16) LABEL=竖屏 ;; *) echo "unknown aspect $ASPECT (use 16:9 or 9:16)" >&2; exit 1 ;; esac
      OUT="$DEST-$LABEL$SUFFIX.mp4"
      echo "{\"bundle\":\"film-$NAME-$FILM.json\",\"aspect\":\"$ASPECT\"}" > "out/$NAME-$FILM-$LABEL.props.json"
      echo "== render $ASPECT ($MODE) -> $OUT (3D on CPU takes about 1s per frame)"
      npx remotion render src/index.ts Film "out/$NAME-$FILM-$LABEL-$MODE.mp4" \
        --props="out/$NAME-$FILM-$LABEL.props.json" --codec=h264 --pixel-format=yuv420p "${RENDER[@]}" \
        --gl="${PROMO_GL:-swangle}" --concurrency="${PROMO_CONCURRENCY:-2}" --timeout=120000 --log=error
      cp "out/$NAME-$FILM-$LABEL-$MODE.mp4" "$OUT"
      SHEET="${OUT%.mp4}-缩略图.png"
      DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT")
      if [ "$ASPECT" = 16:9 ]; then TILE="scale=320:-1,tile=4x3"; else TILE="scale=180:-1,tile=6x2"; fi
      ffmpeg -loglevel error -y -i "$OUT" -vf "fps=12/$DUR,$TILE" -frames:v 1 "$SHEET"
      echo "DONE $OUT (${DUR}s)"
      if [ -f "out/$NAME-$FILM.beats.json" ]; then
        python3 -c "import json,sys; b=json.load(open(sys.argv[1])); have=b['duration']-b['downbeat']; need=float(sys.argv[2]); need > have and print(f'WARNING music: only {have:.1f}s after the first downbeat but the film is {need:.1f}s; the end is silent. Use fewer beats or a longer track.')" "out/$NAME-$FILM.beats.json" "$DUR"
      fi
      echo "contact sheet: $SHEET"
    done
    ;;
  *)
    sed -n '2,11p' "$0"
    exit 1
    ;;
esac
