English | [中文](README.zh-CN.md)

# phone-demo

Make three kinds of video for any website:

- **Tutorial**: a vertical phone demo with an iPhone-style frame, tap highlights, and camera push-ins.
- **Promo film**: landscape 16:9 and portrait 9:16 cuts. Each line of copy gets the visual that fits it: kinetic type, a 3D globe with routes, icon selling points, comparison bars, a growth chart, counting numbers, customer quotes, a logo wall, steps, flat screenshot close-ups, your own photos and footage, and 3D phone, laptop, and browser models playing real recordings. Cuts land on the beat of your music.
- **Feature launch**: the same visuals, built around a NEW badge, annotated screenshot close-ups, and three steps to try it.

It is a [Cursor Agent Skill](https://cursor.com/docs/context/skills). Ask the agent for a tutorial, promo film, or feature launch video of a site, and it records the real pages at 60fps, then composites everything with Remotion.

```bash
git clone git@github.com:Aijuzicloud/-phone-demo.git ~/.cursor/skills/phone-demo
```

The folder name has to be `phone-demo`. Then ask the agent, for example: "Make a vertical phone demo of https://example.com with phone-demo", or "Make a landscape and portrait product film of https://example.com with phone-demo".

## Requirements

Linux, Node.js 20+, Python 3, ffmpeg, and Xvfb. Recording grabs a virtual screen, so this does not run on macOS or Windows as-is.

```bash
sudo apt install -y xvfb ffmpeg rsync python3
```

The first `promo.sh probe` or `promo.sh make` installs the npm packages and Playwright Chromium into `~/.cache/phone-demo`. Rendering uses [Remotion](https://www.remotion.dev/). Remotion is free for individuals and small teams; companies should check Remotion's own license. This repository's MIT license does not cover Remotion.

## What gets made

Each site lives in its own project pack under `~/promo-projects/<name>/`, separate from the site's source. The engine is never modified per project. Page tweaks for the recording (safe areas, hiding a chat bubble) go in `project.json` as injected CSS.

A tutorial is a 1080×1920 H.264 video plus a contact sheet. `preview` renders a 540×960 check cut first.

A promo film tells what the product is and what it does for people; it does not walk through pages. It is written as a storyboard, `films/<name>.json`, where each scene is one visual: text, brand, globe, features, steps, compare, chart, stats, quotes, logos, callout, media, or device. The skill reads the site, writes a brief and the copy, then picks a visual for each line. Every fact and number comes from the site or from you, and the full storyboard is shown to you before rendering. Devices always face the camera while the page is on screen; they move only as they arrive, leave, or for one flourish (spin, flip, rise, slide, fly into the screen, and more). Four built-in rhythms (`calm`, `steady`, `punchy`, `build`) set scene length, transitions, and motion to suit the product. The engine finds the tempo of your music and sizes every scene in beats, so each cut lands on a beat. It renders 1920×1080 and 1080×1920 at 30fps. Bring your own music that you have the rights to; none is bundled.

The globe and devices are 3D and render with WebGL. On a server without a GPU this runs in software at about one second per frame; the 2D visuals are much faster, so a 30-second film takes roughly 10–15 minutes per aspect. Set `PROMO_GL=angle` on a machine with a GPU.

## Layout

| Path | What |
|---|---|
| `SKILL.md` | Instructions the agent follows |
| `reference.md` | Project fields, flow API, errors |
| `engine/` | Recorder, probe, beat detection, and the Remotion compositions (`Promo` tutorial, `Film` promo and feature launch) |
| `examples/mock-shop/` | A mock project pack to read before writing one. It is not a hosted site |

Login state (`auth.json`) and HAR captures stay in the project pack. Do not commit them.

## Credits

The product film mode borrows ideas from two MIT-licensed projects. No code was copied.

- [memex-lab/product-launch-video-skill](https://github.com/memex-lab/product-launch-video-skill): the brief, then aesthetic directions, then storyboard workflow, the narrative arc, and the checklist against generic copy.
- [Sid-V5/mockreel](https://github.com/Sid-V5/mockreel): camera presets for a device in 3D, and placing the title beside the device in landscape.

## Author

Juzi Cloud. Reach the author at [@JuzihelpBot](https://t.me/JuzihelpBot) on Telegram.

## Contributing

If you have the same goal, help improve this skill. Open an issue or a pull request for the camera, the recording flow, project packs, new devices, moves, or rhythms for films, faster rendering, or support for another platform.
