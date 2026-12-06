[English](README.md) | 中文

# phone-demo

给任何网站做三种视频：

- **使用教程**：竖屏手机演示，iPhone 风格外框、点击高亮、镜头推近。
- **宣传片**：横屏 16:9 和竖屏 9:16 两个版本。每句文案配最合适的画面：动态大字、3D 地球飞线、图标卖点、对比条、折线、数字滚动、用户评价、Logo 墙、步骤、截图特写、你自己的照片和视频，以及播放真实录屏的 3D 手机/笔记本/浏览器。剪辑点卡在音乐节拍上。
- **新功能介绍**：同一套画面，以「NEW」标签、截图特写加标注、三步上手为主。

这是一个 [Cursor Agent Skill](https://cursor.com/docs/context/skills)。让 agent 给某个网站做教程、宣传片或新功能介绍，它会以 60fps 录下真实页面，再用 Remotion 合成。

```bash
git clone git@github.com:Aijuzicloud/-phone-demo.git ~/.cursor/skills/phone-demo
```

目录名必须是 `phone-demo`。然后对 agent 说，例如：「用 phone-demo 给 https://example.com 做一条竖屏教程」，或「用 phone-demo 给 https://example.com 做一条横竖屏的产品宣传片」。

## 环境要求

Linux、Node.js 20+、Python 3、ffmpeg、Xvfb。录制抓的是虚拟屏幕，macOS 和 Windows 目前不能直接用。

```bash
sudo apt install -y xvfb ffmpeg rsync python3
```

第一次运行 `promo.sh probe` 或 `promo.sh make` 时，会把 npm 依赖和 Playwright Chromium 装到 `~/.cache/phone-demo`。合成使用 [Remotion](https://www.remotion.dev/)。Remotion 对个人和小团队免费，公司使用请看 Remotion 自己的许可证。本仓库的 MIT 许可证不覆盖 Remotion。

## 做出来的是什么

每个网站单独放在 `~/promo-projects/<名字>/`，不改网站自己的代码，也不为某个项目改引擎。录制时的页面调整（安全区、隐藏客服气泡）写在 `project.json` 里，作为注入的 CSS。

教程成片是 1080×1920 的 H.264 视频，外加一张缩略图。`preview` 会先出一条 540×960 的检查版。

宣传片讲的是产品是什么、能给用户带来什么，不是逐页介绍界面。用分镜文件 `films/<片名>.json` 描述，每个场景选一种画面：文字、品牌、地球、卖点、步骤、对比、折线、数据、评价、Logo 墙、截图特写、素材、设备。skill 会先读网站写简报和文案，再给每句文案挑画面，所有事实和数据都只取自网站或你的回答，渲染前列给你确认。设备展示页面时始终正对镜头，只在入场、离场和一次点缀时运动（旋转、翻转、升起、侧滑、冲进屏幕等）。内置 4 种节奏（`calm` 沉稳、`steady` 稳健、`punchy` 动感、`build` 渐进），按产品决定场景长短、转场和动作快慢。引擎会检测音乐的节拍，场景长度按拍计算，所以每个剪辑点都落在拍子上。输出 1920×1080 和 1080×1920，30fps。音乐需要自己提供并拥有使用权，仓库不附带音乐。

地球和设备是 3D，用 WebGL 渲染；在没有显卡的服务器上是软件渲染，约 1 秒一帧，其余 2D 画面快得多，30 秒的片子每个比例大约 10–15 分钟。有显卡的机器设置 `PROMO_GL=angle`。

## 目录

| 路径 | 内容 |
|---|---|
| `SKILL.md` | agent 遵循的操作说明 |
| `reference.md` | 项目字段、流程 API、常见错误 |
| `engine/` | 录制、probe、节拍检测，以及 Remotion 合成（`Promo` 教程、`Film` 宣传片和新功能介绍） |
| `examples/mock-shop/` | 一份供阅读的 mock 项目包，不是可访问的网站 |

登录态（`auth.json`）和 HAR 回放文件留在项目包里，不要提交。

## 致谢

宣传片模式借鉴了两个 MIT 许可的项目的思路，没有复制代码：

- [memex-lab/product-launch-video-skill](https://github.com/memex-lab/product-launch-video-skill)：先简报、再给视觉方向、再写分镜的流程，叙事结构，以及避免空洞文案的检查清单。
- [Sid-V5/mockreel](https://github.com/Sid-V5/mockreel)：3D 设备的镜头预设，以及横屏时标题放在设备旁边的构图。

## 作者

橘子 Cloud。联系方式 [@JuzihelpBot](https://t.me/JuzihelpBot)。

## 一起改进

如果你也想把真实网站做成教程或宣传片，欢迎一起来优化和升级这个 skill。镜头、录制流程、项目包写法、宣传片的新设备、新动作和新节奏、更快的渲染、新平台支持，都可以提 issue 或 pull request。
