# phone-demo 参考

## project.json

| 字段 | 必填 | 说明 |
|---|---|---|
| `name` | 是 | 项目标识（小写字母/数字/连字符） |
| `origin` | 是 | 网站根地址，如 `https://example.com` |
| `start` | | `start()` 默认打开的路径，默认 `/` |
| `ready` | | 首屏加载完成标志：`{"text":"欢迎"}` 或 `{"selector":".dashboard"}` |
| `brand.name` | | 片尾文字，默认 `name` |
| `brand.highlight` | | `brand.name` 中用主色显示的部分，如 `"Cloud"` |
| `brand.accent` | | 主色，默认 `#ff9a3d` |
| `brand.logo` | | 项目包里的方形图片文件名，片尾显示为圆形；留空不显示 |
| `data` | | 见下文，默认 `{"mode":"live"}` |
| `hide` | | 录制时隐藏的选择器，如悬浮客服按钮 `[".help"]` |
| `css` | | 手机录制时注入的 CSS（安全区修正等），不改项目代码 |
| `device` | | 手机录制的机型：`phone`（iPhone，默认）、`android`（安卓外框 + 安卓 Chrome UA）；视口都是 390×844。流程文件的 `export const device` 优先 |
| `desktopCss` | | 桌面录制（`device` 为 `laptop`/`browser`）时注入的 CSS |
| `locale` | | 默认 `zh-CN` |
| `out` | | 成片输出目录，默认 `<项目包>/videos` |
| `aspect` | | 教程画幅：`1:1`（默认，1080×1080）、`9:16`（1080×1920）、`16:9`（1920×1080） |
| `bg` | | 教程背景：CSS 颜色，或 `["中心色", "边缘色"]` 径向渐变；默认浅灰 `["#f2f2f6", "#dfe0e7"]` |
| `phone` | | 教程手机外壳：`silver`（默认）、`graphite`（深色） |

### 安全区

手机外框的状态栏盖住页面顶部 47px，Home 条盖住底部 34px。常见修正：

```json
"css": ".app-header { padding-top: 47px; } .tabbar { bottom: 34px !important; }"
```

## data 模式

**live**：直接访问真实网站。需要登录时，生成一次登录态：

```bash
cd ~/.cache/phone-demo && node -e "
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const p = await (await b.newContext()).newPage();
  await p.goto('https://example.com/login');
  await p.fill('input[type=email]', 'TEST_EMAIL'); await p.fill('input[type=password]', 'TEST_PASSWORD');
  await p.click('button[type=submit]'); await p.waitForLoadState('networkidle');
  await p.context().storageState({ path: process.env.HOME + '/promo-projects/<项目>/auth.json' });
  await b.close();
})()"
```

也可以手动构造 `auth.json`：`{"cookies":[{"name":"sid","value":"...","domain":"example.com","path":"/","httpOnly":true,"secure":true,"sameSite":"Lax"}],"origins":[]}`。
只能用**测试账号**；会产生真实订单/扣费的操作不要用 live 模式录。

**har**：先用 live 模式录一次接口，然后回放：

```bash
cd ~/.cache/phone-demo && node -e "
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const c = await b.newContext({ storageState: process.env.HOME + '/promo-projects/<项目>/auth.json', recordHar: { path: process.env.HOME + '/promo-projects/<项目>/api.har', urlFilter: /\/api\// } });
  const p = await c.newPage();
  for (const path of ['/', '/products', '/orders']) { await p.goto('https://example.com' + path, { waitUntil: 'networkidle' }); }
  await c.close(); await b.close();
})()"
```

`"data": {"mode":"har","har":"api.har","match":"**/api/**"}`。HAR 里没有的请求会直接访问真实网站。

**mock**：项目包里写 `setup.mjs`，自己应答所有接口，并返回流程里要用的辅助函数：

```js
export default async function setup({ page, context, tap, mark, sleep }) {
  const state = { paid: false }
  await context.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/me') return route.fulfill({ json: { name: '演示用户', balance: 128 } })
    if (path === '/api/order') return route.fulfill({ json: { paid: state.paid } })
    return route.fulfill({ status: 404, json: {} })
  })
  return { state }   // 会合并进流程的参数：async function ({ page, tap, state }) {...}
}
```

WebSocket 用 `context.routeWebSocket(/\/ws$/, (ws) => ...)` 模拟推送。完整例子：[examples/mock-shop/setup.mjs](examples/mock-shop/setup.mjs)（下单后改状态，并通过 WebSocket 推送 `order.paid`）。
`setup.mjs` 在任何模式下都会加载，所以 live/har 模式也可以用它提供辅助函数。

## 流程 API

流程函数收到的参数（加上 `setup.mjs` 返回的内容）：

| 名称 | 用法 |
|---|---|
| `start(path?, ready?)` | **必须第一句**。打开页面、等 `ready`，开始计时 |
| `tap(locator, { hold=110, after=520, zoom=false })` | 自动滚动到元素 → 触摸点 → 点击 → 等 `after` 毫秒。`zoom: true` 时镜头特写这次点击（1.55 倍），只用于关键选择；普通点击镜头自动取景，见 SKILL.md 镜头规则 |
| `type(locator, text)` | 点输入框，逐字输入，然后失焦 |
| `scroll(delta, ms=900, selector=null)` | 平滑滚动页面（或 `selector` 指定的容器，如 `'dialog[open]'`） |
| `reveal(locator)` | 只滚动到元素可见，不点击 |
| `mark(name, focus?)` | 打时间点。带 `focus` 时镜头特写：`{ x, y, s?, hold, delay? }` |
| `sleep(ms)` | 等待（控制节奏用） |
| `push(event, payload?)` | 由 `setup.mjs` 返回。向页面推送 WebSocket 事件，让页面刷新 mock 状态 |
| `page` / `context` / `project` | Playwright 原生对象 / 项目配置 |

流程文件可以导出 `device`：`'phone'`（iPhone，默认取 project.json 的 `device`）、`'android'`（安卓，同为 390×844）、`'laptop'` 或 `'browser'`（都是 1440×900 桌面视口，鼠标点击）。桌面流程只能用在宣传片里，`make` 会拒绝。probe 时用 `--device android` 看安卓 UA 下的页面。快速草稿的 3D 场景里，安卓片段仍显示为通用 3D 手机。

`focus` 字段：`x, y` 为屏幕坐标（宽 390、高 844，中心 `195, 422`）；`s` 为特写倍数（默认 1.55，范围 1.55–1.8）；`hold` 为停留毫秒数，或 `'end'` 表示停到片尾；`delay` 为推近延迟，默认 200ms。

节奏参考：换页后 `after: 900`；同页内连续点击 `after: 500–650`；结果画面 `sleep(1500–2200)`；结尾 `sleep(2000)`。录制部分控制在 25–50 秒，成片会再加约 2 秒片尾 Logo。

## 导演模式 studio/

```
~/promo-projects/<项目>/studio/<片名>/
  Film.tsx       整支片子（导出 Film、TOTAL、title，可选 FPS、aspects）
  score.json     配乐提示表，渲染前合成 public/score.wav；用用户音乐时删掉
  facts.txt      facts 抓到的网站文字，文案的唯一事实来源
  public/        logo.png、site-hero.png、site-<n>.png、dots.png 和其他素材
```

| 命令 | 作用 |
|---|---|
| `promo.sh studio <项目> <片名> new` | 建目录，放入起步骨架和品牌 Logo |
| `promo.sh studio <项目> <片名> facts [--section "标题"]... [--path /x]... [--hide ".a,.b"]` | 存网站文字到 facts.txt，截首屏和各 section（1440×900 @2x） |
| `promo.sh studio <项目> <片名> map` | 生成点阵世界地图 `public/dots.png`（7200×3600，经纬度等距投影） |
| `promo.sh studio <项目> <片名> still 30,240,600` | 半尺寸静帧，拼成 `check/<片名>-stills-H.png` / `-V.png` |
| `promo.sh studio <项目> <片名> preview` | 半尺寸视频，文件名带 `-预览` |
| `promo.sh studio <项目> <片名> final` | 1920×1080、1080×1920，CRF 14 |

渲染时 Film.tsx 和 public/ 会被复制到 `~/.cache/phone-demo/studio/<项目>-<片名>/`，同目录放入 `kit.tsx`，所以 Film.tsx 里写 `import { ... } from './kit'`。同目录的其他 `.tsx` 文件也会一起复制，片子长了可以拆文件。

score.json 整体字段：`bpm`（默认 120）、`fps`（默认 30）、`frames` 或 `duration`（秒）、`cues`。提示里所有时间参数都能写成帧（`f`、`toF`、`kickFromF`、`hatFromF`、`liftF`）或秒（`at`、`to`、`kickFrom`、`hatFrom`、`lift`）。和弦写法：`C`、`Am`、`F#`、`Bb`、`Em`。

## 宣传片分镜 films/*.json（快速草稿）

示例（虚构产品，数字仅示意字段写法；真实片子里每个数字都要有出处）：

```json
{
  "title": "示例云 宣传片",
  "rhythm": "steady",
  "aspects": ["16:9", "9:16"],
  "look": { "backdrop": "studio", "motif": "particles", "finish": "silver" },
  "music": { "file": "music.mp3", "volume": 0.8 },
  "scenes": [
    { "title": "海外业务，网络总掉链子？", "motif": "lines" },
    { "brand": true, "subtitle": "为跨境业务而生的云服务器" },
    { "globe": [{ "name": "上海", "lat": 31.2, "lon": 121.5 }, { "name": "东京", "lat": 35.7, "lon": 139.7 }, { "name": "洛杉矶", "lat": 34.1, "lon": -118.2 }], "title": "多地机房 一键部署" },
    { "features": [{ "icon": "shield-check", "title": "DDoS 防护" }, { "icon": "zap", "title": "秒级开通" }, { "icon": "headphones", "title": "7×24 支持" }], "title": "省心，从第一天开始" },
    { "clip": "desk", "device": "laptop", "enter": "left", "title": "控制台 一目了然", "from": 1 },
    { "clip": "home", "from": 2, "callout": { "box": [0.05, 0.6, 0.9, 0.12], "label": "实时流量" }, "title": "用量随时可查" },
    { "stats": [{ "value": "$4.49", "label": "每月起" }], "title": "按月付费" },
    { "steps": [{ "title": "选地区" }, { "title": "选套餐" }, { "title": "付款开通" }], "title": "三步上线" }
  ],
  "outro": { "subtitle": "example.com" }
}
```

整片字段：

| 字段 | 说明 |
|---|---|
| `title` | 输出文件名，生成 `<title>-横屏.mp4`、`<title>-竖屏.mp4` |
| `rhythm` | `calm`、`steady`（默认）、`punchy`、`build`，见 SKILL.md 节奏表 |
| `aspects` | `["16:9", "9:16"]` 的子集，默认两个都出 |
| `look.backdrop` | `studio`（浅色棚拍，默认）、`midnight`（深色）、`aurora`（深色 + 强光晕），或任意 CSS background（同时设 `look.dark`） |
| `look.motif` | 整片背景图案：`particles` 粒子、`grid` 透视网格、`lines` 流动线条、`none`（默认） |
| `look.finish` | 设备外壳：`silver`（默认）、`graphite`、`gold`、`midnight` |
| `look.accent` | 主色（标题短横、数字、图标底色、高亮、光晕），默认 `brand.accent` |
| `look.font` | 标题字体（CSS font-family），默认 Noto Sans CJK SC |
| `music.file` | 项目包里的音乐文件；自动检测 BPM 和第一个重拍，片子从重拍开始 |
| `music.volume` | 0–1，默认 0.9；最后 1.5 秒自动淡出 |
| `outro` | `name`/`highlight` 默认取 `brand`，`subtitle` 一般写网址，`beats` 默认 8 |

场景类型由字段决定，每个场景只写一种（文件路径都相对项目包）：

| 场景 | 写法 | 画面 |
|---|---|---|
| 文字 | 只有 `title`/`subtitle`（可加 `badge`） | 大字居中，逐字升起 |
| 品牌 | `"brand": true` | Logo 像硬币一样转入 + 产品名（默认 `brand.name`）+ 副标题写定位 |
| 数据 | `"stats": [{ "value": "30+", "label": "全球节点" }]` | 数字从 0 滚动到目标值，前后缀（`$`、`+`、`%`）保留 |
| 地球 | `"globe": [{ "name": "上海", "lat": 31.2, "lon": 121.5 }, ...]` | 3D 点阵地球，第一个地点是中心，依次飞线到其余地点并标出名字；2–10 个地点。离中心太远的地点会转到背面看不到 |
| 卖点 | `"features": [{ "icon": "shield-check", "title": "...", "text": "可选" }]` | 1–4 张图标卡片依次弹出。`icon` 是 [Lucide](https://lucide.dev/icons) 图标名（小写连字符），写错会报错 |
| 步骤 | `"steps": [{ "title": "...", "text": "可选" }]` | 2–4 个编号圆点，连线依次画过去 |
| 对比 | `"compare": { "unit": "ms", "items": [{ "label": "我们", "value": 45, "highlight": true }, ...] }` | 2–5 根横条按数值长出来，`highlight` 的那条用主色 |
| 折线 | `"chart": { "values": [12, 30, 66], "labels": ["1月", "2月", "3月"], "unit": "万" }` | 折线从左画到右，末端标出最后一个值 |
| 评价 | `"quotes": [{ "text": "...", "name": "...", "role": "可选" }]` | 1–3 张评价卡片 |
| Logo 墙 | `"logos": ["logos/a.png", ...]` | 1–8 个 Logo 放在白色圆角块里依次弹出 |
| 截图特写 | `"callout": { "box": [x, y, w, h], "label": "可选" }` + `clip`（录屏），或 `callout.image`（项目包里的图片） | 平面截图先完整出现，再裁切推近到 `box`，画出高亮框和标签。`box` 是截图宽高的比例 0–1 |
| 素材 | `"media": "photos/team.jpg"`（或 `.mp4`） | 用户的照片/视频铺满画面缓慢推拉；有标题时一侧压暗。视频用 `from` 选起点，静音播放 |
| 设备 | `"clip": "<流程名>"` | 录屏放进 3D 设备；横屏标题在左、设备在右，竖屏标题在上 |

除文字、设备、地球、截图特写、素材外，其余画面的标题和副标题显示在内容上方。

场景字段：

| 字段 | 说明 |
|---|---|
| `clip` | 流程名（`flows/<clip>.mjs`） |
| `device` | 桌面片段放进 `laptop` 还是 `browser`；默认按流程的 `device` |
| `enter` | （仅设备）入场：`rise`、`drop`、`left`、`right`、`turn`、`spin`、`flip`、`zoom`、`none`；默认按节奏轮换 |
| `move` | （仅设备）中段点缀一次：`spin`、`flip`、`peek`、`nod`、`none`（默认） |
| `exit` | （仅设备）离场：`fall`、`lift`、`left`、`right`、`spin`、`zoom`、`none`；`punchy` 默认隔一个场景 `zoom`，其余默认 `none`。有离场时标题提前淡出 |
| `focus` | 设备落定后推近到屏幕上的位置 `[x, y]`（屏幕比例，左上角 `[0, 0]`）；不写不推近。竖屏且有标题时忽略（推近会压住标题） |
| `zoom` | 推近程度，越小越近，默认 `0.62` |
| `beats` | 场景长度（拍）；默认由节奏决定（文字 2–4 拍、品牌/数据 4–8 拍、其余 4–8 拍） |
| `badge` | 标题上方的小标签，如 `NEW`、`限时` |
| `motif` | 覆盖整片的 `look.motif` |
| `seconds` | 直接指定秒数（会打破卡拍，尽量不用） |
| `title` / `subtitle` | 标题逐词升起，副标题晚一拍出现 |
| `from` | 从录屏或素材视频的第几秒开始播放，默认 0 |
| `transition` | 进入方式：`cut`（硬切）或 `dip`（经背景淡入淡出）；默认由节奏决定，第一个场景总是 `dip` |

## 常见错误

| 现象 | 处理 |
|---|---|
| `Timeout ... waiting for locator` | 看 `check/error-*.png`。元素名称不对就重新 probe 那一页；还在加载就在 `tap` 前加 `waitFor` |
| `strict mode violation ... resolved to N elements` | 加 `.first()`，或用 `.filter({ hasText: '...' })` 缩小范围 |
| 跳到了登录页 | live 模式缺少或过期 `auth.json`；mock 模式下某个接口返回了 401，补上对应 mock |
| `unexpected viewport` | 不要修改 `lib.mjs` 里的尺寸；检查 Xvfb 是否被其他进程占用（`pkill Xvfb`） |
| `sync marker not found` | `start()` 没有在最开始调用，或页面在 `start()` 时报错 |
| `flow never called start()` | 流程第一句必须是 `await start()` |
| 录屏里内容被状态栏挡住 | 在 `project.json` 的 `css` 里给顶部加 `padding-top: 47px` |
| 成片停在加载骨架 | 在 `mark` / `tap` 前 `waitFor` 真实内容（如列表的第一项） |
| 状态变了但页面没更新（余额、列表） | mock 模式下改了 `state` 后要 `push` 对应事件 |
| `missing dependency: Xvfb` | `apt install -y xvfb ffmpeg rsync` |
| 宣传片 `delayRender() ... was not cleared` | 机器太忙；`PROMO_CONCURRENCY=1` 重跑 |
| `unknown enter/exit/move/rhythm` | 拼写不在可选列表里，按报错给出的列表改 |
| 宣传片 `clip "x" was recorded as phone` | 手机片段不能放进笔记本/浏览器，反之亦然；为桌面单独写一个 `device = 'laptop'` 的流程 |
| `WARNING music: only Ns after the first downbeat` | 音乐比成片短，结尾会没声音；减少场景拍数或换更长的音乐 |
| `no icon "x"` | 去 lucide.dev/icons 找正确的图标名 |
| `use one of ... per scene` | 一个场景只能写一种画面字段，拆成两个场景 |
| `file "x" was not found` / `storyboard uses x but there is no` | 素材路径相对项目包，检查文件名 |
| 3D 屏幕里是加载中/空白 | 调大场景的 `from`，或在流程里 `waitFor` 真实内容后再 `sleep` |
| studio `facts` 截图超时 | 页面上有很重的 WebGL 动画；已用软件渲染，仍超时就用 `--hide` 隐藏那块，或换 `--section` |
| studio `unknown sound "x"` | 按报错列出的名字改 score.json |
| studio `Cannot find module './kit'` | Film.tsx 要放在 `studio/<片名>/` 根目录，`import ... from './kit'` |
| studio 竖屏里字出画 | 尺寸都乘 `u`，竖屏单独构图（`P` 为真时换布局），用 `still` 检查 |

## 文件位置

- 引擎：`~/.cursor/skills/phone-demo/engine/`（运行时同步到 `~/.cache/phone-demo/`，依赖装在那里）
- 项目包：`~/promo-projects/<项目>/`（`project.json`、`flows/`、可选 `setup.mjs`、Logo、`check/`）
- 导演模式：`~/promo-projects/<项目>/studio/<片名>/`
- 快速草稿分镜：`~/promo-projects/<项目>/films/<片名>.json`，音乐文件也放在项目包里
- 成片：`project.json` 的 `out`，教程文件名为流程的 `title`，宣传片为 Film.tsx（或分镜）的 `title` 加 `-横屏`/`-竖屏`；预览版带 `-预览` 后缀
