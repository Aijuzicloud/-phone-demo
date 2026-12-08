[English](README.md) | 中文

# phone-demo

给任何网站做三种视频：

- **使用教程**：Telegram 新功能演示风格。浅灰背景上的银色 iPhone 或安卓手机（`project.json` 里写 `"device": "android"`），触摸点高亮，镜头自动取景：先看全貌，再平滑推近到操作区域，关键处特写。
- **宣传片**：横屏 16:9 和竖屏 9:16 两个版本。agent 像导演一样工作：先读网站，定一句话主意和一个贯穿全片的主意象，写节拍表给你确认，再为这支片子单独写画面代码，配乐和音效对齐画面事件。
- **新功能介绍**：同样的做法，围绕「以前麻烦，现在一步搞定」展开。

这是一个 [Cursor Agent Skill](https://cursor.com/docs/context/skills)。让 agent 给某个网站做教程、宣传片或新功能介绍，它会以 60fps 录下真实页面，再用 Remotion 合成。

```bash
git clone git@github.com:Aijuzicloud/-phone-demo.git ~/.cursor/skills/phone-demo
```

目录名必须是 `phone-demo`。然后对 agent 说，例如：「用 phone-demo 给 https://example.com 做一条教程」，或「用 phone-demo 给 https://example.com 做一条横竖屏的产品宣传片」。

## 环境要求

Linux、Node.js 20+、Python 3、ffmpeg、Xvfb。录制抓的是虚拟屏幕，macOS 和 Windows 目前不能直接用。

```bash
sudo apt install -y xvfb ffmpeg rsync python3
```

第一次运行 `promo.sh probe` 或 `promo.sh make` 时，会把 npm 依赖和 Playwright Chromium 装到 `~/.cache/phone-demo`。合成使用 [Remotion](https://www.remotion.dev/)。Remotion 对个人和小团队免费，公司使用请看 Remotion 自己的许可证。本仓库的 MIT 许可证不覆盖 Remotion。

## 做出来的是什么

每个网站单独放在 `~/promo-projects/<名字>/`，不改网站自己的代码，也不为某个项目改引擎。录制时的页面调整（安全区、隐藏客服气泡）写在 `project.json` 里，作为注入的 CSS。

教程成片默认是 1080×1080 的方形 H.264 视频（也可在 `project.json` 里设 `aspect` 为 `9:16` 或 `16:9`），外加一张缩略图。`preview` 会先出一条半尺寸的检查版。机型可以是 iPhone、安卓，或者浏览器窗口（网页端教程，带平滑移动的鼠标指针，默认 16:9）。每一步可以配一句字幕，默认配一段合成的轻音乐和点击音效，也能换成你自己的音乐。同一流程可以按 `--locale en-US` 出其他语言版本，按 `--theme dark` 录网站的深色模式。录制遇到网络错误会自动重录。教程和宣传片默认都是明亮主题，要深色时在 `project.json` 或 Film.tsx 里改。

宣传片讲的是产品能给用户带来什么，不是逐页介绍界面。做法参考 Apple、Linear、Stripe、Vercel 的发布片：5 秒内说清是什么，一个画面只说一件事，字就是旁白，整片只用三种动作反复出现，切点卡拍，真实界面只作证据出现一两次，片尾故意朴素。看不见的产品（网络、安全、支付、API）会被画成会动的示意图：节点、路径、沿路径移动的光点。

每支宣传片是一个手写的 Remotion 组件 `studio/<片名>/Film.tsx`，不套模板。引擎提供一些可选零件：遮罩升起的文字、描线、平滑路径和弧线、点阵世界地图镜头、正对镜头的浏览器窗口、放在手机或浏览器外框里的真实录屏（`DeviceClip`）；还有 `facts`（抓网站文字和截图）、`check`（渲染前把画面上的数字和术语与网站文字逐个比对）、`still`（几十秒出关键帧检查图），以及按提示表合成配乐和音效的 `score.json`。你有自己的音乐也可以直接用。输出 1920×1080 和 1080×1920，30fps；35 秒的片子在 8 核机器上每个比例约 2.5–3 分钟。

[examples/juzi-launch/](examples/juzi-launch/) 是一支完整的例子：橘子Cloud 卖的是网络线路，整片用一条线讲完，从绕路丢包的灰线，到拉直变亮，再到三地回国的地图连线和品牌下划线。

## 目录

| 路径 | 内容 |
|---|---|
| `SKILL.md` | agent 遵循的操作说明 |
| `reference.md` | 项目字段、流程 API、常见错误 |
| `engine/` | 录制、probe，以及教程的 Remotion 合成（手机、浏览器外框，镜头、字幕、声音） |
| `engine/kit/` | 导演模式：零件 `kit.tsx`、配乐合成、网站抓取、文案事实检查、点阵地图、静帧检查、起步骨架 |
| `examples/juzi-launch/` | 导演模式的完整宣传片（Film.tsx + score.json） |
| `examples/mock-shop/` | 一份供阅读的 mock 项目包，不是可访问的网站 |

登录态（`auth.json`）和 HAR 回放文件留在项目包里，不要提交。

## 致谢

借鉴了两个 MIT 许可的项目的思路，没有复制代码：

- [memex-lab/product-launch-video-skill](https://github.com/memex-lab/product-launch-video-skill)：先简报、再给视觉方向、再写分镜的流程，叙事结构，以及避免空洞文案的检查清单。
- [Sid-V5/mockreel](https://github.com/Sid-V5/mockreel)：早期版本里 3D 设备的镜头预设和横屏构图（该模式现已移除）。

## 作者

橘子 Cloud。联系方式 [@JuzihelpBot](https://t.me/JuzihelpBot)。

## 一起改进

如果你也想把真实网站做成教程或宣传片，欢迎一起来优化和升级这个 skill。镜头、录制流程、项目包写法、导演模式的新零件和新音色、更快的渲染、新平台支持，都可以提 issue 或 pull request。
