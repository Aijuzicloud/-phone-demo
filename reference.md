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
| `css` | | 录制时注入的 CSS（安全区修正等），不改项目代码 |
| `locale` | | 默认 `zh-CN` |
| `out` | | 成片输出目录，默认 `<项目包>/videos` |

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
| `tap(locator, { hold=110, after=520, zoom=false })` | 自动滚动到元素 → 触摸点 → 点击 → 等 `after` 毫秒。`zoom: true`（或倍数如 `1.25`）时镜头推近，只用于关键选择，见 SKILL.md 镜头规则 |
| `type(locator, text)` | 点输入框，逐字输入，然后失焦 |
| `scroll(delta, ms=900, selector=null)` | 平滑滚动页面（或 `selector` 指定的容器，如 `'dialog[open]'`） |
| `reveal(locator)` | 只滚动到元素可见，不点击 |
| `mark(name, focus?)` | 打时间点。带 `focus` 时镜头推近：`{ x, y, s, hold, delay? }` |
| `sleep(ms)` | 等待（控制节奏用） |
| `push(event, payload?)` | 由 `setup.mjs` 返回。向页面推送 WebSocket 事件，让页面刷新 mock 状态 |
| `page` / `context` / `project` | Playwright 原生对象 / 项目配置 |

`focus` 字段：`x, y` 为屏幕坐标（宽 390、高 844，中心 `195, 422`）；`s` 为放大倍数（1.25–1.4）；`hold` 为停留毫秒数，或 `'end'` 表示停到片尾；`delay` 为推近延迟，默认 200ms。

节奏参考：换页后 `after: 900`；同页内连续点击 `after: 500–650`；结果画面 `sleep(1500–2200)`；结尾 `sleep(2000)`。录制部分控制在 25–50 秒，成片会再加约 2 秒片尾 Logo。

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

## 文件位置

- 引擎：`~/.cursor/skills/phone-demo/engine/`（运行时同步到 `~/.cache/phone-demo/`，依赖装在那里）
- 项目包：`~/promo-projects/<项目>/`（`project.json`、`flows/`、可选 `setup.mjs`、Logo、`check/`）
- 成片：`project.json` 的 `out`，文件名为流程的 `title`；预览版带 `-预览` 后缀
