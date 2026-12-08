English | [中文](README.zh-CN.md)

# phone-demo

Make three kinds of video for any website:

- **Tutorial**: a Telegram-style feature demo. A silver iPhone or Android phone (`"device": "android"` in `project.json`) on a light grey backdrop, tap highlights, and an automatic camera that shows the whole phone, eases in on the area being used, and pushes in close on key moments.
- **Promo film**: landscape 16:9 and portrait 9:16 cuts. The agent works like a director: it reads the site, settles on one idea and one visual motif that carries the whole film, shows you a beat sheet, then writes the picture for this film alone, with music and sound effects placed on picture events.
- **Feature launch**: the same approach, built around "this used to be a chore, now it is one step".

It is a [Cursor Agent Skill](https://cursor.com/docs/context/skills). Ask the agent for a tutorial, promo film, or feature launch video of a site, and it records the real pages at 60fps, then composites everything with Remotion.

```bash
git clone git@github.com:Aijuzicloud/-phone-demo.git ~/.cursor/skills/phone-demo
```

The folder name has to be `phone-demo`. Then ask the agent, for example: "Make a phone demo of https://example.com with phone-demo", or "Make a landscape and portrait product film of https://example.com with phone-demo".

## Requirements

Linux, Node.js 20+, Python 3, ffmpeg, and Xvfb. Recording grabs a virtual screen, so this does not run on macOS or Windows as-is.

```bash
sudo apt install -y xvfb ffmpeg rsync python3
```

The first `promo.sh probe` or `promo.sh make` installs the npm packages and Playwright Chromium into `~/.cache/phone-demo`. Rendering uses [Remotion](https://www.remotion.dev/). Remotion is free for individuals and small teams; companies should check Remotion's own license. This repository's MIT license does not cover Remotion.

## What gets made

Each site lives in its own project pack under `~/promo-projects/<name>/`, separate from the site's source. The engine is never modified per project. Page tweaks for the recording (safe areas, hiding a chat bubble) go in `project.json` as injected CSS.

A tutorial is a square 1080×1080 H.264 video by default (set `aspect` in `project.json` to `9:16` or `16:9` for other shapes) plus a contact sheet. `preview` renders a half-size check cut first. The device can be an iPhone, an Android phone, or a browser window (web tutorials, with a gliding mouse pointer, 16:9 by default). Each step can carry a caption, and a synthesized light music bed plus tap sounds play by default; your own music works too. The same flow renders in other languages with `--locale en-US`, or with the site in dark mode with `--theme dark`. Network hiccups during recording trigger an automatic retake. Tutorials and films default to a light theme; ask for dark, or set it in `project.json` or `Film.tsx`.

A promo film tells what the product does for people; it does not walk through pages. The craft follows launch films from Apple, Linear, Stripe, and Vercel: say what it is within five seconds, one claim per shot, type as the narrator, three motion behaviours repeated, cuts on the beat, the real interface shown once or twice as evidence, and a plain end card. Products you cannot see (networks, security, payments, APIs) are drawn as moving diagrams: labelled nodes, a path, and a light travelling along it.

Each film is a hand-written Remotion component, `studio/<name>/Film.tsx`, not a filled-in template. The engine offers optional parts: type that rises out of a mask, drawn rules, smooth paths and arcs, a dotted world map with a camera, a flat browser frame, and real recordings inside their phone or browser frame (`DeviceClip`). It also has `facts` (saves the site's text and screenshots), `check` (compares every number and term on screen with the site's text before rendering), `still` (key frames in under a minute), and `score.json`, a cue list that synthesizes music and effects to picture. Your own music works too. It renders 1920×1080 and 1080×1920 at 30fps; a 35-second film takes about 2.5–3 minutes per aspect on 8 cores.

[examples/juzi-launch/](examples/juzi-launch/) is a complete example. Juzi Cloud sells network routes, so the whole film is one line: a grey path that detours and drops packets, straightened and lit, then routes from three regions into mainland China, then the underline of the brand.

## Layout

| Path | What |
|---|---|
| `SKILL.md` | Instructions the agent follows |
| `reference.md` | Project fields, flow API, errors |
| `engine/` | Recorder, probe, and the tutorial composition in Remotion (phone and browser frames, camera, captions, sound) |
| `engine/kit/` | Director mode: `kit.tsx` parts, score synth, site capture, copy fact check, dotted map, stills, starter film |
| `examples/juzi-launch/` | A complete director-mode film (Film.tsx + score.json) |
| `examples/mock-shop/` | A mock project pack to read before writing one. It is not a hosted site |

Login state (`auth.json`) and HAR captures stay in the project pack. Do not commit them.

## Credits

This skill borrows ideas from two MIT-licensed projects. No code was copied.

- [memex-lab/product-launch-video-skill](https://github.com/memex-lab/product-launch-video-skill): the brief, then aesthetic directions, then storyboard workflow, the narrative arc, and the checklist against generic copy.
- [Sid-V5/mockreel](https://github.com/Sid-V5/mockreel): camera presets for a 3D device and the landscape layout in an earlier version (that mode has since been removed).

## Author

Juzi Cloud. Reach the author at [@JuzihelpBot](https://t.me/JuzihelpBot) on Telegram.

## Contributing

If you have the same goal, help improve this skill. Open an issue or a pull request for the camera, the recording flow, project packs, new parts and sounds for director mode, faster rendering, or support for another platform.
