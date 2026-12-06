# phone-demo

Record a real website and turn it into a vertical phone demo: iPhone-style frame, tap highlights, and camera push-ins.

It is a [Cursor Agent Skill](https://cursor.com/docs/context/skills). Ask the agent for a promo video, product demo, or tutorial of a site, and it records the real pages at 60fps, then composites the phone frame and outro with Remotion.

```bash
git clone git@github.com:Aijuzicloud/-phone-demo.git ~/.cursor/skills/phone-demo
```

The folder name has to be `phone-demo`. Then ask the agent, for example: "用 phone-demo 给 https://example.com 做一条竖屏教程".

## Requirements

Linux, Node.js 20+, Python 3, ffmpeg, and Xvfb. Recording grabs a virtual screen, so this does not run on macOS or Windows as-is.

```bash
sudo apt install -y xvfb ffmpeg rsync python3
```

The first `promo.sh probe` or `promo.sh make` installs the npm packages and Playwright Chromium into `~/.cache/phone-demo`. Rendering uses [Remotion](https://www.remotion.dev/). Remotion is free for individuals and small teams; companies should check Remotion's own license. This repository's MIT license does not cover Remotion.

## What gets made

Each site lives in its own project pack under `~/promo-projects/<name>/`, separate from the site's source. The engine is never modified per project. Page tweaks for the recording (safe areas, hiding a chat bubble) go in `project.json` as injected CSS.

Output is a 1080×1920 H.264 video plus a contact sheet. `preview` renders a 540×960 check cut first.

## Layout

| Path | What |
|---|---|
| `SKILL.md` | Instructions the agent follows |
| `reference.md` | Project fields, flow API, errors |
| `engine/` | Recorder, probe, and Remotion composition |
| `examples/mock-shop/` | A mock project pack to read before writing one. It is not a hosted site |

Login state (`auth.json`) and HAR captures stay in the project pack. Do not commit them.

## Author

橘子 Cloud。联系 [@JuzihelpBot](https://t.me/JuzihelpBot)。

Juzi Cloud. Reach the author at [@JuzihelpBot](https://t.me/JuzihelpBot) on Telegram.

## Contributing

如果你也想把真实网站录成这种竖屏手机演示，欢迎一起来优化和升级这个 skill：镜头、录制流程、项目包写法、新平台支持，都可以提 issue 或 pull request。

If you have the same goal, help improve this skill. Open an issue or a pull request for the camera, the recording flow, project packs, or support for another platform.
