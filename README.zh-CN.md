[English](README.md) | 中文

# phone-demo

把真实网站录成竖屏手机演示：iPhone 风格外框、点击高亮、镜头推近。

这是一个 [Cursor Agent Skill](https://cursor.com/docs/context/skills)。让 agent 给某个网站做宣传视频、产品演示或教程，它会以 60fps 录下真实页面，再用 Remotion 合成手机外框和片尾。

```bash
git clone git@github.com:Aijuzicloud/-phone-demo.git ~/.cursor/skills/phone-demo
```

目录名必须是 `phone-demo`。然后对 agent 说，例如：「用 phone-demo 给 https://example.com 做一条竖屏教程」。

## 环境要求

Linux、Node.js 20+、Python 3、ffmpeg、Xvfb。录制抓的是虚拟屏幕，macOS 和 Windows 目前不能直接用。

```bash
sudo apt install -y xvfb ffmpeg rsync python3
```

第一次运行 `promo.sh probe` 或 `promo.sh make` 时，会把 npm 依赖和 Playwright Chromium 装到 `~/.cache/phone-demo`。合成使用 [Remotion](https://www.remotion.dev/)。Remotion 对个人和小团队免费，公司使用请看 Remotion 自己的许可证。本仓库的 MIT 许可证不覆盖 Remotion。

## 做出来的是什么

每个网站单独放在 `~/promo-projects/<名字>/`，不改网站自己的代码，也不为某个项目改引擎。录制时的页面调整（安全区、隐藏客服气泡）写在 `project.json` 里，作为注入的 CSS。

成片是 1080×1920 的 H.264 视频，外加一张缩略图。`preview` 会先出一条 540×960 的检查版。

## 目录

| 路径 | 内容 |
|---|---|
| `SKILL.md` | agent 遵循的操作说明 |
| `reference.md` | 项目字段、流程 API、常见错误 |
| `engine/` | 录制、probe 和 Remotion 合成 |
| `examples/mock-shop/` | 一份供阅读的 mock 项目包，不是可访问的网站 |

登录态（`auth.json`）和 HAR 回放文件留在项目包里，不要提交。

## 作者

橘子 Cloud。联系方式 [@JuzihelpBot](https://t.me/JuzihelpBot)。

## 一起改进

如果你也想把真实网站录成这种竖屏手机演示，欢迎一起来优化和升级这个 skill。镜头、录制流程、项目包写法、新平台支持，都可以提 issue 或 pull request。
