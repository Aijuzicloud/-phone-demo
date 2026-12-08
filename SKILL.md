---
name: phone-demo
description: >-
  Turn any website or web app into a Telegram-style feature demo / tutorial video (light
  background, silver iPhone or Android phone, touch points, smooth auto camera, brand outro), or direct a product promo film / new-feature launch video in
  landscape and portrait: research the real site, find one idea and one visual motif,
  write a beat sheet, then hand-write the film in Remotion with a small kit (type reveals,
  animated paths, dotted world map, browser frame) and a score synthesized to picture events.
  Use when the user asks for a promo video, product film, launch video, feature intro,
  product demo, tutorial video, 教程视频, 宣传视频, 宣传片, 产品片, 新功能介绍, 功能介绍视频, or 演示视频.
---

# 教程 / 宣传片 / 新功能介绍

三种视频，适用于任何网站：

| | 使用教程（`promo.sh make`） | 宣传片（`promo.sh studio`） | 新功能介绍（`promo.sh studio`） |
|---|---|---|---|
| 目的 | 教会用户一步步操作 | 让人记住这个产品、想去用 | 让老用户知道多了什么、马上去试 |
| 画面 | Telegram 新功能演示风格：浅灰背景上的银色 iPhone、安卓手机（方形 1:1）或浏览器窗口（网页端，16:9）；镜头自动取景（先全景，再推近到操作区域，关键处特写），触摸点/鼠标指针，可选步骤字幕 | 横屏 + 竖屏；为这支片子单独写的画面，一个主意象贯穿全片，真实界面只作证据 | 同宣传片，以真实界面特写为主 |
| 声音 | 默认合成的轻音乐 + 点击音效，或用户的音乐 | 按画面事件合成的配乐和音效，或用户的音乐；切点卡拍 | 同左 |

**默认明亮主题**：教程是浅灰背景 + 银色手机，宣传片是浅色底 + 深色字。用户明确要深色、或品牌本身是深色调时才用深色。

用户说「教程」「怎么操作」→ 教程；说「宣传片」「产品片」「品牌」→ 宣传片；说「新功能」「上新」「更新介绍」「发布」→ 新功能介绍。后两种走文末的[导演模式](#宣传片和新功能介绍导演模式)。

引擎在 `engine/`，**不要修改引擎来适配某个项目**。每个项目一个「项目包」：`~/promo-projects/<名字>/`。
所有命令通过 `engine/promo.sh` 运行（下文写作 `promo.sh`，实际路径 `~/.cursor/skills/phone-demo/engine/promo.sh`）。

**绝不修改用户的项目代码。** 页面样式修正只写在项目包的 `project.json` 的 `css` 里（仅录制时注入）。

## 教程流程

复制并逐项勾选：

```
- [ ] 1. 准备项目包（已有则跳过）
- [ ] 2. probe 每个要经过的页面，拿到定位写法
- [ ] 3. 写 flows/<流程>.mjs
- [ ] 4. promo.sh make <项目> <流程> preview，看缩略图
- [ ] 5. 有问题回到 3；没问题 promo.sh make <项目> <流程> final
- [ ] 6. 把成片路径和缩略图发给用户
```

### 1. 准备项目包

```bash
promo.sh init <名字> https://example.com
```

然后编辑 `~/promo-projects/<名字>/project.json`（字段说明见 [reference.md](reference.md#projectjson)）：

- `ready`：首页加载完成的标志（`{"text":"..."}` 或 `{"selector":"..."}`）。
- `brand`：片尾文字、高亮部分、主色、Logo 文件（放进项目包目录）。
- `data`：演示数据从哪来，**按这个顺序选**：
  1. `{"mode":"live","storageState":"auth.json"}` —— 有测试账号时最简单。登录态生成方法见 reference.md。
  2. `{"mode":"har","har":"api.har"}` —— 回放录好的接口，数据固定不变。
  3. `{"mode":"mock"}` + `setup.mjs` —— 需要模拟「支付成功」「部署完成」这类状态变化时用（参考 [examples/mock-shop/setup.mjs](examples/mock-shop/setup.mjs)）。
- `device`：手机外框，`phone`（iPhone，默认）或 `android`（安卓：挖孔屏、安卓状态栏和手势条，录制时用安卓 Chrome 的 UA）。用户说「安卓」「Android」时设成 `android`。只想让某一个流程用安卓，就在那个流程文件里写 `export const device = 'android'`。
- `css`：页面顶部要给状态栏留 47px，底部要给 Home 条/手势条留 34px（iPhone 和安卓相同）。先 probe 看截图，被挡住了再加。
- 网页端教程：流程文件写 `export const device = 'browser'`（1440×900 桌面页面，鼠标点击），成片是浏览器窗口 + 平滑移动的鼠标指针，默认 16:9。桌面页面的样式修正写在 `desktopCss`。probe 时加 `--device browser`。

### 2. probe 页面

```bash
promo.sh probe <项目> /some/path
promo.sh probe <项目> / --click "立即购买"      # 先点击再分析（可多个 --click）
```

输出每个可点元素的**坐标和可直接粘贴的定位写法**，还会检查文字溢出（`OVERFLOW` 段）。
截图在 `~/promo-projects/<项目>/check/probe-*.png`，**用 Read 打开看一眼**。

- `--click` 后面填的是元素上**完整的可见文字**（如 `"日本大阪"`、`"下一步"`），不是定位写法。
- `OVERFLOW` 只是提示，以截图为准：通栏按钮等常被误报，截图里文字完整就忽略。
- 只有在 mock 状态变化后才出现的画面（如「开通中→已完成」、部署中的列表）无法 probe：先按前一页的 probe 结果写，跑一次 preview，再看 `check/error-*.png` 或录屏缩略图修正。

### 3. 写流程

`flows/<流程>.mjs`，`title` 就是输出文件名。最小例子：

```js
export const title = '购买套餐'

export default async function ({ page, start, tap, type, scroll, mark, sleep }) {
  await start()                                                    // 必须第一句
  await tap(page.getByRole('link', { name: '产品', exact: true }), { after: 900, say: '打开「产品」' })  // say = 步骤字幕
  await page.getByRole('heading', { name: '选择套餐' }).waitFor()   // 换页后等标题
  await tap(page.getByRole('button', { name: /^基础版/ }), { zoom: true })  // 关键选择才特写
  await type(page.getByPlaceholder('邮箱'), 'demo@example.com')
  await tap(page.getByRole('button', { name: '提交', exact: true }))
  await page.getByText('提交成功').waitFor()
  mark('success', { x: 195, y: 300, hold: 'end' })                // 结果画面特写并停到片尾
  await sleep(2000)                                                // 结尾留 2 秒
}
```

规则：
- 只用 probe 给出的定位写法；每次换页后先 `waitFor` 一个标题或文字，再点下一个。
- `tap()` 会自动滚动到元素、画触摸点，**不要自己写 `page.click`**。镜头会自动跟随点击取景，只按下面的镜头规则决定是否加 `{ zoom: true }` 特写。
- 每个关键结果（支付成功、部署完成、详情页）加一个 `mark(名字, 焦点)`，镜头会特写；最后一个用 `hold: 'end'`。
- **步骤字幕**：`tap`、`type` 和 `mark` 的焦点都可以带 `say: '一句话'`，也可以单独调用 `say('...')`。字幕显示在画面下方，停到下一句或读完为止。只给 3–6 个关键步骤写，写成结果或动作（「选择充值金额」），不要每次点击都写。用户不要字幕时在 project.json 设 `"captions": false`。

### 镜头规则（Telegram 新功能演示风格）

镜头是自动的，不用写：开头约 1 秒完整手机，然后平滑推近（1.3 倍）到第一次点击所在的上半屏或下半屏；之后只有点击会跑出画面时才平移；结尾拉回完整手机，接品牌片尾。所有运动约 1.4 秒、缓入缓出，不会每次点击都晃。

你只决定**特写**（1.55 倍，对准一个点）放在哪：

| 特写 | 不特写 |
|---|---|
| 教程要教的关键选择：选地区、套餐、系统，打开关键开关 → `tap(..., { zoom: true })` | 导航：底部 tab、返回、「下一步」「去开通」「确认」等流程按钮 |
| 需要看清的信息：收款地址、价格、节点链接、二维码 → `mark` 带焦点 | 点输入框、关闭弹窗、滚动 |
| 结果画面：支付成功、开通完成、运行中 → `mark` 带焦点 | 同一页面里的次要点击 |

- 整片 1–4 次特写，平均每 8 秒最多一次。`make` 时会打印 `camera: auto framing, N detail push-ins`，太密会出现 `WARNING camera`，**看到警告就回去删减**。
- `mark` 的 `s` 不用写（默认 1.55，可写到 1.8）；`hold: 'end'` 停到片尾前拉远。
- 画幅、背景和机身在 project.json 里改：`device`（`phone` 即 iPhone、`android`）、`aspect`（手机默认 `1:1`，网页端默认 `16:9`，可选 `9:16`）、`bg`（CSS 颜色，或两个颜色的数组做径向渐变）、`phone`（`silver` 默认、`graphite` 深色机身）。网页端的镜头倍数是 1.6（工作区域）和 2.0（特写）。

### 声音、深色网页、多语言

- **声音**：默认合成一段轻音乐（无鼓点）并在每次点击放一个轻微的点击声。project.json：`"music": "none"` 关掉音乐，`"music": "bgm.mp3"` 用项目包里的音乐（循环、片尾淡出，`musicVolume` 默认 0.6），`"tapSound": false` 关掉点击声。
- **深色网页**：`"theme": "dark"`（或命令行 `--theme dark`）让网页按系统深色模式打开；网站本身不支持深色模式时页面不会变，先 probe 看截图确认。外框和背景仍是浅色。状态栏黑字还是白字按录制时页面顶部的实际颜色自动选，不对时用 `"statusBar": "light"`/`"dark"` 指定。
- **多语言**：`promo.sh make <项目> <流程> final --locale en-US` 用英文环境录同一流程（网站要支持按浏览器语言切换）。流程里不同语言的文字用 `t({ 'zh-CN': '充值', en: 'Top up' })` 选择，定位写法、字幕和 `title` 都可以这样写；片尾品牌用 `brand.locales`（见 reference.md）。每个语言单独出一个文件。
- mock 模式下改了 `state` 后，页面不会自己刷新，要用 `push(事件)` 通知页面（如扣款后 `push('order.paid')`）。项目包的 `setup.mjs` 可以封装辅助函数（如 [examples/mock-shop](examples/mock-shop/setup.mjs) 的 `completeOrder`），在里面改状态并推送。
- 全部 API 见 [reference.md](reference.md#流程-api)。

### 4–5. 预览 → 成片

```bash
promo.sh make <项目> <流程> preview   # 半尺寸 30fps；30 秒视频约 3–4 分钟（8 核）
promo.sh make <项目> <流程> final     # 1080×1080（默认 1:1）60fps；50 秒视频约 10 分钟（8 核）
SKIP_RECORD=1 promo.sh make <项目> <流程> final   # 只改了镜头/片尾时，跳过录制
```

脚本运行时间较长，**用后台运行并定期查看**，不要让命令超时被中止。

每次运行后**必须用 Read 打开两张图检查**：
- `~/promo-projects/<项目>/check/<流程>-recording.png`：录屏内容，确认每一步画面都对。
- 输出目录里的 `*-缩略图.png`：成片效果。

检查点：没有空白/加载骨架停留太久、文字没有被状态栏挡住、没有溢出、最后画面是结果页。

缩略图约每 3–4 秒一帧，短暂画面（如「已复制」）可能看不到。录制结束时会打印 `events tap@1864 qr@45943 ...`（毫秒），按时间点单独抽帧核对：

```bash
ffmpeg -loglevel error -y -ss 45.9 -i ~/.cache/phone-demo/public/<项目>-<流程>.mp4 -frames:v 1 /tmp/at.png
```

### 出错时

网络错误、页面崩溃这类偶发问题会自动重录（默认最多 2 次，`PROMO_RETRIES` 可改）；定位写法错了不会重试。录制失败会打印 `FAILED at url`、页面上的文字，并保存 `check/error-<流程>.png`。**先看截图**，再对照 [reference.md](reference.md#常见错误) 修改流程。同一个错误改两次仍失败，就重新 probe 那个页面。

## 宣传片和新功能介绍（导演模式）

**先当导演，再写代码。这个 skill 不提供宣传片模板。** 每支片子都在 `studio/<片名>/Film.tsx` 里从零写一个 Remotion 组件，`kit.tsx` 只是可选的零件。不要从「引擎有哪些场景类型」出发想片子，也不要每个场景都放一台设备：那是教程，不是宣传片。

复制并逐项勾选：

```
- [ ] 1. promo.sh studio <项目> <片名> new
- [ ] 2. promo.sh studio <项目> <片名> facts --section "<标题文字>" ...，读 facts.txt 写简报
- [ ] 3. 写一句话主意，找主意象
- [ ] 4. 写节拍表（时间、画面、文字、声音），连同所有文案和数字给用户确认
- [ ] 5. 锁定风格：一种字体、一个强调色、三种动作
- [ ] 6. 写 Film.tsx 和 score.json
- [ ] 7. promo.sh studio <项目> <片名> still <帧,帧,...>，横竖两张关键帧图都看
- [ ] 8. promo.sh studio <项目> <片名> final，把成片和缩略图发给用户
```

### 1–2. 简报：只写查得到的事实

`facts` 把网站每页的可见文字存进 `studio/<片名>/facts.txt`，把首屏和每个 `--section` 截图存进 `public/site-*.png`（1440×900 两倍清晰度）。可以多次 `--path /pricing` 抓更多页面，`--hide ".help"` 隐藏悬浮按钮。

简报写五行：产品一句话定位、目标观众、3 个核心卖点、可公开的真实数字、品牌色。**卖点、地区、支付方式、价格、数字、客户名、评价，只能来自 facts.txt、截图或用户的回答。** 拿不准就问，宁可不写。音乐、照片、客户 Logo 必须由用户提供并有使用权。

### 3. 一句话主意和主意象

补完这句话：「看完后，一个陌生人会知道 ___。」句子里有「和」，就是两支片子，挑一个。新功能介绍一样：「现在可以 ___，不用再 ___。」

再找**主意象**：一个贯穿全片、随剧情变化的视觉元素。全片的画面都从它长出来，而不是一场换一种画面。
- **产品看得见**（App、编辑器、仪表盘）：真实界面就是主体。画面是界面的特写和局部推近，字讲结果。
- **产品看不见**（网络线路、安全、支付、AI、API、基础设施）：把它画出来。几个带标签的节点，加一条路径，加一个沿路径移动的光点（Stripe 的做法）。动起来的路径表示「正在发生」，静态图做不到。
- 例子：橘子Cloud 卖的是「线路」。整片就是一条线：开头灰色的线绕路、拥堵、丢包，转折点拉直变亮，接着变成地图上三地回国的连线，最后成为品牌名下的下划线。见 [examples/juzi-launch](examples/juzi-launch/Film.tsx)。

### 4. 节拍表

整片 20–40 秒，6–10 拍。宣传片的骨架是：钩子（痛点或愿望）→ 转折 → 品牌 → 2–3 个核心价值 → 证据（真实界面或真实数字）→ 片尾。新功能介绍的骨架是：NEW + 功能名 → 以前的麻烦 → 现在怎么做 → 带来的变化 → 去哪里试。

时间用帧写，卡在节拍上：120 BPM、30fps 时一拍 15 帧，一小节 60 帧。表格列：帧范围、画面（主意象此刻在做什么）、标题/副标题、声音。先把这张表和所有文案、数字给用户确认，再写代码。

### 5. 大公司宣传片的规矩

来自 Apple、Linear、Stripe、Vercel、Raycast 的发布片拆解：

| 规矩 | 怎么做 |
|---|---|
| 5 秒内说清是什么 | 产品名或承诺在前 5 秒出现（Apple 平均第 5.3 秒）；聪明的部分放在后面 |
| 一个画面只说一件事 | 任意暂停，屏幕上只有一个主张、一行字；标题 4–12 字，副标题给证据 |
| 字就是旁白 | 大字、一种字体、最多两种字重；关掉声音也能看懂 |
| 动作少而重复 | 整片只用三种动作（例如：字从遮罩里升起、线条描绘、镜头缓慢推近），反复用。动作种类多了就像模板库 |
| 切点卡拍 | 硬切为主，切在小节或拍上；Apple 约每分钟 24 个节拍点 |
| 留白开场，结果停够 | 开头 1–2 秒画面几乎空白（默认浅色底，深色片才是黑场）；结果画面停留时间比你觉得够的再长一倍 |
| 真实界面只作证据 | 整片最多 1–2 个真实界面镜头，正对镜头、平面、够大，不斜放、不旋转 |
| 声音标记事件 | 关键动作各配一个声音：转折有重击，到达有清亮的叮声，切换有气流声 |
| 片尾故意朴素 | Logo、名字、网址、一个行动按钮，停 3–4 秒 |
| 竖屏重新构图 | 不是横屏缩小：横向的路径在竖屏改成纵向，标题放上方，主体占满中间 |

文案规则：标题写结果，不写操作（「随时随地管理服务器」✓，「点击右上角按钮」✗）；不写空话（「重新定义」「赋能」「极致体验」），不加 emoji 和感叹号。

**不要做的事**（上一版的教训）：每个场景塞一台设备；为了用上各种画面而堆场景；设备斜着或转圈展示页面；按模板顺序填空；编造数字和支付方式。

### 6. 写 Film.tsx 和 score.json

`Film.tsx` 必须导出 `Film`（组件）、`TOTAL`（总帧数）、`title`（成片文件名）；可选 `FPS`（默认 30）和 `aspects`（默认 `['16:9', '9:16']`）。同一个组件渲染横竖两版，用 `useStage()` 拿到 `W`、`H`、`P`（是否竖屏）和 `u`（短边 1080 时为 1，所有尺寸乘 `u`）。素材放在 `studio/<片名>/public/`，用 `staticFile('名字')` 引用；`new` 已把品牌 Logo 转成 `logo.png`。

`kit.tsx` 里的零件（`import { ... } from './kit'`），按需用，不够就自己写：

| 零件 | 用途 |
|---|---|
| `prog(f, 开始, 时长, 缓动?)`、`out`、`inOut`、`lerp` | 0→1 进度，统一的缓动 |
| `Reveal` | 一行字从遮罩里升起 |
| `Rule` | 从中间向两边画出的线 |
| `catmull`、`arc`、`track` | 平滑曲线、弧线；`track(点).at(t)` 取路径上的点，`.d(t0, t1)` 画出一段路径 |
| `mapCam`、`mixCam`、`DOTS_W/H` | 点阵世界地图的镜头和推拉；先 `promo.sh studio <项目> <片名> map` 生成 `public/dots.png` |
| `BrowserFrame` | 正对镜头的平面浏览器窗口，放真实截图 |
| `DeviceClip` | 真实录屏放在它录制时的设备里（iPhone、安卓或浏览器窗口），正对镜头：`<DeviceClip name="<流程>" height={900} from={3} />`；镜头运动自己在外面包 transform |

需要真实录屏时，照样写 `flows/<片段>.mjs`，先 `promo.sh make <项目> <片段> preview` 录一次，然后在 Film.tsx 里写 `<DeviceClip name="<片段>" ... />`。渲染时会自动把录屏复制进来，没录过会报错并提示命令。

`score.json` 是配乐和音效的提示表，渲染前自动合成为 `public/score.wav`（Film.tsx 里放 `<Audio src={staticFile('score.wav')} />`）。用户给了音乐就用用户的音乐，不写 score.json。每条提示写 `f`（帧）或 `at`（秒）加 `sound`：

| `sound` | 用途和参数 |
|---|---|
| `drone` | 低频铺底，制造悬念；`dur` |
| `pulse` | 每拍一个闷鼓，到 `toF` 为止 |
| `unease` | 不和谐的长音；`dur` |
| `glitch` | 卡顿杂音（拥堵、报错、丢包），到 `toF` 为止 |
| `riser` | 推向下一个切点的气流；`dur` |
| `whoosh` | 短促的移动声；`dur`、`pan` |
| `hit` | 转折重击加和弦；`chord`，`size: "small"` 用于小强调 |
| `ping` | 清亮的叮声（到达、完成）；`note`（MIDI 音高）、`gain` |
| `pluck` | 拨弦，适合逐个亮起的元素；`note`、`pan` |
| `ticks` | 一串细小的叮声；`count`、`every`（秒） |
| `groove` | 音乐段落，到 `toF` 为止；`chords`（每小节一个，如 `["C","G","Am","F"]`）、`kickFromF`、`hatFromF`、`liftF`（从此加强鼓点） |
| `end` | 片尾和弦，自然消散；`chord` |

### 7–8. 检查和出片

```bash
promo.sh studio <项目> <片名> check                            # 文案事实检查（still/preview/final 前也会自动跑）
promo.sh studio <项目> <片名> still 30,150,240,400,600,900   # 半尺寸静帧，几十秒出图
promo.sh studio <项目> <片名> preview                          # 半尺寸视频，看节奏
promo.sh studio <项目> <片名> final                            # 1920×1080 和 1080×1920
```

`still` 生成 `check/<片名>-stills-H.png` 和 `-V.png`，**用 Read 打开看**：字有没有出画或互相压住、竖屏构图是否成立、主意象是否清楚、每帧是否只有一个主张。35 秒的片子在 8 核机器上每个比例约 2.5–3 分钟，**用后台运行并定期查看**。

**文案事实检查**：`check` 把 Film.tsx 里出现在画面上的数字、英文术语（价格、GHz、CN2、USDT）和 `facts.txt` 逐个比对。`WARNING factcheck` 列出的每一项都必须处理：改成网站上的说法，或者是从网站内容推算的（如数城市个数），就向用户确认。另一行列出查不到原文的短中文词组，标语和地名要特别看一眼，自己写的描述性文字可以忽略。

## 示例

[examples/juzi-launch/](examples/juzi-launch/) 是一支导演模式的成片（Film.tsx + score.json）：看不见的产品（网络线路）怎么画出来、一个主意象怎么贯穿全片、横竖屏怎么分别构图、声音怎么对齐画面。写第一支片子前读一遍，学方法，不要照搬它的创意。

[examples/mock-shop/](examples/mock-shop/) 是一个完整的项目包（mock 数据 + 一个购买流程）。写新的 mock 流程前先读它的 `setup.mjs` 和 `flows/buy.mjs`。它演示接口形状，不附带可访问的网站。
