#!/usr/bin/env bash
# promo.sh init  <name> <url>                     create ~/promo-projects/<name> from the template
# promo.sh probe <name> <path> [--device browser] [--click "text"]... list tappable elements + screenshot of a page
# promo.sh make  <name> <flow> [preview|final] [--locale en-US] [--theme dark]   record + render one flow
#   preview: half size 30fps for checking pacing/camera. final: 1080x1080 (project.json aspect) 60fps.
#   SKIP_RECORD=1 re-renders from the last recording (camera/outro tweaks only). PROMO_RETRIES (default 2) re-records after network errors.
# promo.sh studio <name> <film> <step>           hand-written film in studio/<film>/Film.tsx, 16:9 + 9:16
#   new | facts [--section "heading"]... [--path /x]... | map | check | still <f,f,...> | preview | final
#   PROMO_GL (Remotion --gl; unset is fastest on CPU, angle on a machine with a GPU), PROMO_CONCURRENCY (default nproc).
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
  rsync -a --delete "$ENGINE"/src/ "$WORK"/src/
  rsync -a --delete "$ENGINE"/kit/ "$WORK"/kit/
  cd "$WORK"
  if [ ! -d node_modules/remotion ] || [ ! -d node_modules/playwright ] || [ ! -d node_modules/world-atlas ]; then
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

# sheet <video> <png> <cols> <rows> <tile width>: frames spread evenly over the whole video, no empty tiles.
sheet() {
  local N STEP
  N=$(ffprobe -v error -select_streams v:0 -count_packets -show_entries stream=nb_read_packets -of csv=p=0 "$1" | tr -cd '0-9')
  STEP=$(( N / ($3 * $4) )); [ "$STEP" -ge 1 ] || STEP=1
  ffmpeg -loglevel error -y -i "$1" -vf "select='not(mod(n\,$STEP))',scale=$5:-1,tile=$3x$4" -frames:v 1 "$2"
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
    DIR=$(project_dir "${1:?usage: promo.sh make <name> <flow> [preview|final] [--locale xx-XX] [--theme dark]}")
    FLOW=${2:?usage: promo.sh make <name> <flow> [preview|final] [--locale xx-XX] [--theme dark]}
    MODE=final
    shift 2
    while [ $# -gt 0 ]; do
      case "$1" in
        preview|final) MODE=$1 ;;
        --locale) export PROMO_LOCALE=$2; shift ;;
        --theme) export PROMO_THEME=$2; shift ;;
        *) echo "unknown option: $1" >&2; exit 1 ;;
      esac
      shift
    done
    [ -f "$DIR/flows/$FLOW.mjs" ] || { echo "no such flow: $DIR/flows/$FLOW.mjs" >&2; exit 1; }
    bootstrap
    NAME=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1])).name)" "$DIR/project.json")
    KEY="$NAME-$FLOW${PROMO_LOCALE:+-$PROMO_LOCALE}${PROMO_THEME:+-$PROMO_THEME}"
    export PROMO_KEY=$KEY
    mkdir -p public out "$DIR/check"
    if [ "${SKIP_RECORD:-}" != 1 ]; then
      for TRY in $(seq 1 $((${PROMO_RETRIES:-2} + 1))); do
        ATTEMPT=""; [ "$TRY" -gt 1 ] && ATTEMPT=", attempt $TRY"
        echo "== record $KEY (runs in real time$ATTEMPT)"
        pkill -f "Xvfb ${DISPLAY_NUM:-:77}" 2>/dev/null || true
        CODE=0; node record.mjs "$DIR" "$FLOW" || CODE=$?
        [ "$CODE" = 0 ] && break
        [ "$CODE" = 75 ] && [ "$TRY" -le "${PROMO_RETRIES:-2}" ] || exit "$CODE"
        echo "== network or page crash; recording again"
      done
      echo "== prep"
      python3 prep.py "$KEY"
    fi
    [ -f "public/$KEY.mp4" ] || { echo "no recording for $KEY; run without SKIP_RECORD" >&2; exit 1; }
    sheet "public/$KEY.mp4" "$DIR/check/$FLOW-recording.png" 8 3 195
    echo "recording contact sheet: $DIR/check/$FLOW-recording.png"

    node --input-type=module -e "
      import { loadProject } from './lib.mjs'
      import { copyFileSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
      import { execFileSync } from 'node:child_process'
      import { extname } from 'node:path'
      const p = await loadProject(process.argv[1])
      const meta = JSON.parse(readFileSync('public/$KEY.json', 'utf8'))
      const brand = { ...p.brand }
      if (brand.logo) {
        const logo = '$NAME-logo' + extname(brand.logo)
        copyFileSync(p.dir + '/' + brand.logo, 'public/' + logo)
        brand.logo = logo
      }
      const music = p.music ?? 'synth'
      const audio = []
      const dur = meta.durationMs / 1000
      const cues = p.tapSound === false ? [] : meta.events.filter((e) => e.type === 'tap').map((e) => ({ sound: 'tap', at: e.t / 1000 }))
      if (music === 'synth') cues.push({ sound: 'bed', at: 0, to: dur + 2.1 }, { sound: 'ping', at: dur + 0.25, note: 84, gain: 0.8 })
      else if (music !== 'none') {
        copyFileSync(p.dir + '/' + music, 'public/$KEY-music' + extname(music))
        audio.push({ src: '$KEY-music' + extname(music), volume: p.musicVolume ?? 0.6, loop: true })
      }
      if (cues.length) {
        writeFileSync('out/$KEY.score.json', JSON.stringify({ bpm: 96, duration: dur + 2.1, cues }))
        execFileSync('node', ['kit/score.mjs', 'out/$KEY.score.json', 'public/$KEY.wav'], { stdio: 'inherit' })
        audio.push({ src: '$KEY.wav', volume: music === 'synth' ? 0.7 : 0.5 })
      }
      const mod = await import(p.dir + '/flows/$FLOW.mjs')
      const pick = (v) => (v && typeof v === 'object' ? v[p.locale] ?? v[p.locale.split('-')[0]] ?? Object.values(v)[0] : v)
      let title = pick(mod.title) ?? '$FLOW'
      if (process.env.PROMO_LOCALE && typeof mod.title !== 'object') title += ' (' + p.locale + ')'
      if (process.env.PROMO_THEME) title += p.theme === 'dark' ? '-深色' : '-浅色'
      const desktop = meta.device === 'browser'
      writeFileSync('out/$KEY.props.json', JSON.stringify({
        flow: '$KEY', brand, preview: '$MODE' === 'preview', aspect: p.aspect ?? (desktop ? '16:9' : '1:1'), audio, host: new URL(p.origin).host,
        captions: p.captions !== false, look: { bg: p.bg, phone: p.phone ?? 'silver', statusBar: p.statusBar },
      }))
      mkdirSync(p.out, { recursive: true })
      writeFileSync('out/$KEY.dest', p.out + '/' + title)
    " "$DIR"
    DEST=$(cat "out/$KEY.dest")
    if [ "$MODE" = preview ]; then OUT="$DEST-预览.mp4"; RENDER=(--scale=0.5 --crf=26); else OUT="$DEST.mp4"; RENDER=(--crf=16); fi
    echo "== render ($MODE) -> $OUT"
    npx remotion render src/index.ts Promo "out/$KEY-$MODE.mp4" \
      --props="out/$KEY.props.json" --codec=h264 --pixel-format=yuv420p "${RENDER[@]}" \
      --concurrency="${PROMO_CONCURRENCY:-$(nproc)}" --browser-executable="$SHELL_BIN" --log=error
    cp "out/$KEY-$MODE.mp4" "$OUT"
    SHEET="${OUT%.mp4}-缩略图.png"
    sheet "$OUT" "$SHEET" 7 2 216
    echo "DONE $OUT ($(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT")s)"
    echo "contact sheet: $SHEET"
    ;;
  studio)
    DIR=$(project_dir "${1:?usage: promo.sh studio <name> <film> new|facts|map|check|still|preview|final}")
    FILM=${2:?usage: promo.sh studio <name> <film> new|facts|map|check|still|preview|final}
    STEP=${3:?usage: promo.sh studio <name> <film> new|facts|map|check|still|preview|final}
    ARG=$1
    shift 3
    SDIR="$DIR/studio/$FILM"
    bootstrap
    ORIGIN=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1])).origin)" "$DIR/project.json")
    NAME=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1])).name)" "$DIR/project.json")
    case "$STEP" in
      new)
        [ -e "$SDIR/Film.tsx" ] && { echo "already exists: $SDIR/Film.tsx" >&2; exit 1; }
        mkdir -p "$SDIR/public"
        cp "$WORK/kit/new/Film.tsx" "$WORK/kit/new/score.json" "$SDIR/"
        node -e "
          const fs = require('fs'), [dir, sdir, film, origin] = process.argv.slice(1)
          const p = JSON.parse(fs.readFileSync(dir + '/project.json')), b = p.brand ?? {}
          const f = sdir + '/Film.tsx'
          fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('__TITLE__', film).replace('__ACCENT__', b.accent ?? '#ff9a3d').replace('__NAME__', b.name ?? p.name).replace('__HOST__', new URL(origin).host))
          console.log(b.logo ? dir + '/' + b.logo : '')
        " "$DIR" "$SDIR" "$FILM" "$ORIGIN" > "$SDIR/.logo"
        LOGO=$(cat "$SDIR/.logo"); rm -f "$SDIR/.logo"
        [ -n "$LOGO" ] && ffmpeg -loglevel error -y -i "$LOGO" "$SDIR/public/logo.png"
        echo "created $SDIR (Film.tsx, score.json, public/)"
        echo "next: promo.sh studio $ARG $FILM facts --section \"<heading>\" ...   then write the brief and storyboard"
        ;;
      facts)
        node "$WORK/kit/shoot.mjs" "$ORIGIN" "$SDIR/public" "$@"
        ;;
      map)
        node "$WORK/kit/dots.mjs" "$SDIR/public/dots.png"
        ;;
      check)
        node "$WORK/kit/factcheck.mjs" "$SDIR/facts.txt" "$SDIR"/*.tsx
        ;;
      still|preview|final)
        [ -f "$SDIR/Film.tsx" ] || { echo "no $SDIR/Film.tsx; run: promo.sh studio $ARG $FILM new" >&2; exit 1; }
        if [ -f "$SDIR/facts.txt" ]; then node "$WORK/kit/factcheck.mjs" "$SDIR/facts.txt" "$SDIR"/*.tsx; else echo "WARNING factcheck: no facts.txt; run: promo.sh studio $ARG $FILM facts"; fi
        S="$WORK/studio/$NAME-$FILM"
        mkdir -p "$S/src" "$S/public" "$S/out" "$DIR/check"
        ln -sfn "$WORK/node_modules" "$S/node_modules"
        cp "$WORK/package.json" "$S/"
        rsync -a --delete --exclude public --exclude facts.txt --exclude score.json "$SDIR/" "$S/src/"
        rsync -a --delete "$SDIR/public/" "$S/public/"
        cp "$WORK/kit/kit.tsx" "$WORK/src/Phone.tsx" "$WORK/src/Browser.tsx" "$S/src/"
        node -e "
          const fs = require('fs'), [sdir, s, work, name] = process.argv.slice(1)
          const used = new Set()
          for (const f of fs.readdirSync(sdir).filter((f) => f.endsWith('.tsx'))) {
            for (const m of fs.readFileSync(sdir + '/' + f, 'utf8').matchAll(/<DeviceClip[^>]*?name=[{]?['\\x22]([^'\\x22]+)/g)) used.add(m[1])
          }
          const clips = {}
          for (const c of used) {
            const src = work + '/public/' + name + '-' + c
            if (!fs.existsSync(src + '.mp4')) { console.error('DeviceClip \\x22' + c + '\\x22 has no recording; run: promo.sh make <project> ' + c + ' preview'); process.exit(1) }
            fs.copyFileSync(src + '.mp4', s + '/public/clip-' + c + '.mp4')
            const meta = JSON.parse(fs.readFileSync(src + '.json', 'utf8'))
            clips[c] = { device: meta.device ?? 'phone', theme: meta.theme ?? 'light' }
          }
          fs.writeFileSync(s + '/src/clips.ts', 'export const CLIPS: Record<string, { device: string; theme: string }> = ' + JSON.stringify(clips) + ';\\n')
        " "$SDIR" "$S" "$WORK" "$NAME"
        printf "import { registerRoot } from 'remotion';\nimport { Root } from './Root';\n\nregisterRoot(Root);\n" > "$S/src/index.ts"
        cat > "$S/src/Root.tsx" <<'EOF'
import React from 'react';
import { Composition } from 'remotion';
import * as F from './Film';

const fps = (F as { FPS?: number }).FPS ?? 30;
export const Root: React.FC = () => (
  <>
    <Composition id="H" component={F.Film} durationInFrames={F.TOTAL} fps={fps} width={1920} height={1080} />
    <Composition id="V" component={F.Film} durationInFrames={F.TOTAL} fps={fps} width={1080} height={1920} />
  </>
);
EOF
        if [ -f "$SDIR/score.json" ]; then node "$WORK/kit/score.mjs" "$SDIR/score.json" "$S/public/score.wav"; fi
        ASPECTS=$(node -e "const m = /export const aspects\s*=\s*\[([^\]]*)\]/.exec(require('fs').readFileSync(process.argv[1], 'utf8')); console.log(m ? (m[1].match(/9:16|16:9/g) ?? []).join(' ') : '16:9 9:16')" "$SDIR/Film.tsx")
        IDS=$(echo "$ASPECTS" | sed 's/16:9/H/; s/9:16/V/' | tr ' ' ',')
        cd "$S"
        if [ "$STEP" = still ]; then
          FRAMES=${1:?usage: promo.sh studio <name> <film> still <frame,frame,...>}
          rm -f "$DIR/check/$FILM"-[HV]-*.png
          node "$WORK/kit/stills.mjs" "$S" "$SHELL_BIN" "$DIR/check/$FILM" "$IDS" "$FRAMES"
          for ID in ${IDS//,/ }; do
            ls "$DIR/check/$FILM-$ID"-*.png 2>/dev/null | sort -V > out/stills.txt || true
            COUNT=$(wc -l < out/stills.txt); [ "$COUNT" -gt 0 ] || continue
            if [ "$ID" = H ]; then COLS=3; else COLS=6; fi
            [ "$COUNT" -lt "$COLS" ] && COLS=$COUNT
            INPUTS=(); while read -r P; do INPUTS+=(-i "$P"); done < out/stills.txt
            ffmpeg -loglevel error -y "${INPUTS[@]}" -filter_complex "$(seq 0 $((COUNT - 1)) | sed 's/.*/[&:v]/' | tr -d '\n')concat=n=$COUNT:v=1:a=0,tile=${COLS}x$(( (COUNT + COLS - 1) / COLS ))" -frames:v 1 "$DIR/check/$FILM-stills-$ID.png"
            echo "stills sheet: $DIR/check/$FILM-stills-$ID.png (frames in order: $FRAMES)"
          done
          exit 0
        fi
        TITLE=$(node -e "const m = /export const title\s*=\s*['\"]([^'\"]+)/.exec(require('fs').readFileSync(process.argv[1], 'utf8')); console.log(m ? m[1] : process.argv[2])" "$SDIR/Film.tsx" "$FILM")
        DEST=$(node -e "const p = JSON.parse(require('fs').readFileSync(process.argv[1])); console.log(p.out ?? process.argv[2] + '/videos')" "$DIR/project.json" "$DIR")
        mkdir -p "$DEST"
        if [ "$STEP" = preview ]; then SUFFIX="-预览"; RENDER=(--scale=0.5 --crf=26); else SUFFIX=""; RENDER=(--crf=14); fi
        for ID in ${IDS//,/ }; do
          if [ "$ID" = H ]; then LABEL=横屏; else LABEL=竖屏; fi
          OUT="$DEST/$TITLE-$LABEL$SUFFIX.mp4"
          echo "== render $LABEL ($STEP) -> $OUT"
          npx remotion render src/index.ts "$ID" "out/$ID.mp4" --codec=h264 --pixel-format=yuv420p "${RENDER[@]}" \
            ${PROMO_GL:+--gl=$PROMO_GL} --concurrency="${PROMO_CONCURRENCY:-$(nproc)}" --timeout=120000 --browser-executable="$SHELL_BIN" --log=error
          cp "out/$ID.mp4" "$OUT"
          DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT")
          if [ "$ID" = H ]; then sheet "$OUT" "${OUT%.mp4}-缩略图.png" 4 3 320; else sheet "$OUT" "${OUT%.mp4}-缩略图.png" 6 2 180; fi
          echo "DONE $OUT (${DUR}s)"
          echo "contact sheet: ${OUT%.mp4}-缩略图.png"
        done
        ;;
      *) echo "unknown studio step: $STEP (new|facts|map|check|still|preview|final)" >&2; exit 1 ;;
    esac
    ;;
  *)
    sed -n '2,12p' "$0"
    exit 1
    ;;
esac
