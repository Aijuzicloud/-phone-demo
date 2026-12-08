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
| `device` | | 默认机型：`phone`（iPhone，默认）、`android`（安卓外框 + 安卓 Chrome UA），视口都是 390×844。流程文件的 `export const device` 优先，网页端流程写 `'browser'` |
| `desktopCss` | | 网页端录制（`device` 为 `browser`）时注入的 CSS |
| `locale` | | 默认 `zh-CN`；`make --locale en-US` 临时覆盖 |
| `theme` | | 网页按 `light`（默认）还是 `dark` 模式打开（网站要支持 `prefers-color-scheme`）；`make --theme dark` 临时覆盖 |
| `statusBar` | | 手机状态栏文字颜色 `dark`/`light`，默认按录制时页面顶部的背景亮度自动选 |
| `captions` | | `false` 关掉步骤字幕（默认显示流程里的 `say`） |
| `music` | | 教程配乐：`synth`（默认，合成轻音乐）、`none`，或项目包里的音乐文件名 |
| `musicVolume` | | 用户音乐的音量，默认 0.6 |
| `tapSound` | | `false` 关掉点击音效 |
| `brand.locales` | | 按语言覆盖品牌：`{"en-US": {"name": "Example Cloud", "highlight": "Cloud"}}` |
| `out` | | 成片输出目录，默认 `<项目包>/videos` |
| `aspect` | | 教程画幅：`1:1`（手机默认，1080×1080）、`9:16`（1080×1920）、`16:9`（网页端默认，1920×1080） |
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
| `tap(locator, { hold=110, after=520, zoom=false, say })` | 自动滚动到元素 → 触摸点 → 点击 → 等 `after` 毫秒。`zoom: true` 时镜头特写这次点击，只用于关键选择；普通点击镜头自动取景，见 SKILL.md 镜头规则。`say` 是这一步的字幕 |
| `type(locator, text, { say }?)` | 点输入框，逐字输入，然后失焦 |
| `say(text)` | 从现在开始显示一句步骤字幕，到下一句或读完为止 |
| `t({ 'zh-CN': '充值', en: 'Top up' })` | 按当前 `locale` 选文字（先找完整语言，再找 `en` 这类前缀，都没有就用第一个），用于定位写法、字幕；`title` 也可以写成同样的对象 |
| `scroll(delta, ms=900, selector=null)` | 平滑滚动页面（或 `selector` 指定的容器，如 `'dialog[open]'`） |
| `reveal(locator)` | 只滚动到元素可见，不点击 |
| `mark(name, focus?)` | 打时间点。带 `focus` 时镜头特写：`{ x, y, s?, hold, delay?, say? }`；只写 `{ say }` 时只出字幕不推近 |
| `sleep(ms)` | 等待（控制节奏用） |
| `push(event, payload?)` | 由 `setup.mjs` 返回。向页面推送 WebSocket 事件，让页面刷新 mock 状态 |
| `page` / `context` / `project` | Playwright 原生对象 / 项目配置 |

流程文件可以导出 `device`：`'phone'`（iPhone，默认取 project.json 的 `device`）、`'android'`（安卓，同为 390×844）或 `'browser'`（1440×900 桌面页面，鼠标点击，成片是浏览器窗口 + 鼠标指针）。probe 时用 `--device android` / `--device browser` 看对应的页面。

`focus` 字段：`x, y` 为屏幕坐标（手机宽 390、高 844，中心 `195, 422`；网页端宽 1440、高 900）；`s` 为特写倍数（手机默认 1.55、最大 1.8，网页端默认 2.0、最大 2.4）；`hold` 为停留毫秒数，或 `'end'` 表示停到片尾；`delay` 为推近延迟，默认 200ms。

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
| `promo.sh studio <项目> <片名> check` | 文案事实检查：画面上的数字和英文术语必须在 facts.txt 里；still/preview/final 前自动运行 |
| `promo.sh studio <项目> <片名> still 30,240,600` | 半尺寸静帧，拼成 `check/<片名>-stills-H.png` / `-V.png` |
| `promo.sh studio <项目> <片名> preview` | 半尺寸视频，文件名带 `-预览` |
| `promo.sh studio <项目> <片名> final` | 1920×1080、1080×1920，CRF 14 |

渲染时 Film.tsx 和 public/ 会被复制到 `~/.cache/phone-demo/studio/<项目>-<片名>/`，同目录放入 `kit.tsx`，所以 Film.tsx 里写 `import { ... } from './kit'`。同目录的其他 `.tsx` 文件也会一起复制，片子长了可以拆文件。

score.json 整体字段：`bpm`（默认 120）、`fps`（默认 30）、`frames` 或 `duration`（秒）、`cues`。提示里所有时间参数都能写成帧（`f`、`toF`、`kickFromF`、`hatFromF`、`liftF`）或秒（`at`、`to`、`kickFrom`、`hatFrom`、`lift`）。和弦写法：`C`、`Am`、`F#`、`Bb`、`Em`。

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
| `== network or page crash; recording again` | 网络或页面偶发错误，已自动重录；连续失败会停下并显示原因 |
| 网页深色模式下状态栏看不清 | `project.json` 设 `"statusBar": "light"` 或 `"dark"` |
| `DeviceClip "x" has no recording` | 先 `promo.sh make <项目> x preview` 录一次 |
| `WARNING factcheck: not in facts.txt` | 画面上的数字或术语在网站文字里找不到：改成网站上的说法；推算出来的（如数城市个数）向用户确认 |
| studio `facts` 截图超时 | 页面上有很重的 WebGL 动画；已用软件渲染，仍超时就用 `--hide` 隐藏那块，或换 `--section` |
| studio `unknown sound "x"` | 按报错列出的名字改 score.json |
| studio `Cannot find module './kit'` | Film.tsx 要放在 `studio/<片名>/` 根目录，`import ... from './kit'` |
| studio 竖屏里字出画 | 尺寸都乘 `u`，竖屏单独构图（`P` 为真时换布局），用 `still` 检查 |

## 文件位置

- 引擎：`~/.cursor/skills/phone-demo/engine/`（运行时同步到 `~/.cache/phone-demo/`，依赖装在那里）
- 项目包：`~/promo-projects/<项目>/`（`project.json`、`flows/`、可选 `setup.mjs`、Logo、`check/`）
- 导演模式：`~/promo-projects/<项目>/studio/<片名>/`
- 成片：`project.json` 的 `out`，教程文件名为流程的 `title`，宣传片为 Film.tsx 的 `title` 加 `-横屏`/`-竖屏`；预览版带 `-预览` 后缀
