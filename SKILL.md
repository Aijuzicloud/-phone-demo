---
name: phone-demo
description: >-
  Turn any website or web app into a phone tutorial video (iPhone frame, touch points,
  push-ins, brand outro), a product promo film, or a new-feature launch video in
  landscape and portrait. Films mix kinetic type, 3D globe with routes, icon selling
  points, comparison bars, charts, steps, quotes, logo walls, flat screenshot close-ups,
  the user's own photos/footage and 3D phone/laptop/browser models, cut on the music beat.
  Use when the user asks for a promo video, product film, launch video, feature intro,
  product demo, tutorial video, 教程视频, 宣传视频, 宣传片, 产品片, 新功能介绍, 功能介绍视频, or 演示视频.
---

# 教程 / 宣传片 / 新功能介绍

三种视频，适用于任何网站：

| | 使用教程（`promo.sh make`） | 宣传片（`promo.sh film`） | 新功能介绍（`promo.sh film`） |
|---|---|---|---|
| 目的 | 教会用户一步步操作 | 让人记住这个产品、想去用 | 让老用户知道多了什么、马上去试 |
| 画面 | 竖屏 iPhone 外框录屏，触摸点，点击推近 | 横屏 + 竖屏；文字、地球、图标卖点、对比、数据、评价、素材，设备只是其中一种 | 同宣传片，以截图特写 + 标注、步骤为主 |
| 声音 | 无 | 背景音乐，剪辑点卡在节拍上 | 同左 |

用户说「教程」「怎么操作」→ 教程；说「宣传片」「产品片」「品牌」→ 宣传片；说「新功能」「上新」「更新介绍」「发布」→ 新功能介绍。后两种走文末的[宣传片和新功能介绍](#宣传片和新功能介绍)。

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
- `css`：页面顶部要给 iPhone 状态栏留 47px，底部要给 Home 条留 34px。先 probe 看截图，被挡住了再加。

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
  await tap(page.getByRole('link', { name: '产品', exact: true }), { after: 900 })
  await page.getByRole('heading', { name: '选择套餐' }).waitFor()   // 换页后等标题
  await tap(page.getByRole('button', { name: /^基础版/ }), { zoom: true })  // 关键选择才推近
  await type(page.getByPlaceholder('邮箱'), 'demo@example.com')
  await tap(page.getByRole('button', { name: '提交', exact: true }))
  await page.getByText('提交成功').waitFor()
  mark('success', { x: 195, y: 300, s: 1.3, hold: 'end' })        // 结果画面推近并停到片尾
  await sleep(2000)                                                // 结尾留 2 秒
}
```

规则：
- 只用 probe 给出的定位写法；每次换页后先 `waitFor` 一个标题或文字，再点下一个。
- `tap()` 会自动滚动到元素、画触摸点，**不要自己写 `page.click`**。镜头默认不动，按下面的镜头规则决定是否加 `{ zoom: true }`。
- 每个关键结果（支付成功、部署完成、详情页）加一个 `mark(名字, 焦点)`，镜头会推近；最后一个用 `hold: 'end'`。

### 镜头规则（推近 = 重要）

每次点击都推近会让画面来回晃，只在观众**必须看清**的时候推近：

| 推近 | 不推近 |
|---|---|
| 教程要教的关键选择：选地区、套餐、系统，打开关键开关 → `tap(..., { zoom: true })` | 导航：底部 tab、返回、「下一步」「去开通」「确认」等流程按钮 |
| 需要看清的信息：收款地址、价格、节点链接、二维码 → `mark` 带焦点 | 点输入框、关闭弹窗、滚动 |
| 结果画面：支付成功、开通完成、运行中 → `mark` 带焦点 | 同一页面里的次要点击 |

- 整片 3–6 次推近，平均每 6–8 秒最多一次。`make` 时会打印 `camera: N push-ins`，太密或为 0 会出现 `WARNING camera`，**看到警告就回去删减或补充**。
- 倍数：点击 `zoom: true`（1.3）；结果画面 `s: 1.25–1.35`；不要超过 1.4。
- 两次推近相隔不到 1.6 秒时，镜头会直接平移过去，不会先拉远再拉近。
- mock 模式下改了 `state` 后，页面不会自己刷新，要用 `push(事件)` 通知页面（如扣款后 `push('order.paid')`）。项目包的 `setup.mjs` 可以封装辅助函数（如 [examples/mock-shop](examples/mock-shop/setup.mjs) 的 `completeOrder`），在里面改状态并推送。
- 全部 API 见 [reference.md](reference.md#流程-api)。

### 4–5. 预览 → 成片

```bash
promo.sh make <项目> <流程> preview   # 540×960 30fps；30 秒视频约 3 分钟（8 核）
promo.sh make <项目> <流程> final     # 1080×1920 60fps；50 秒视频约 13 分钟（8 核）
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

录制失败会打印 `FAILED at url`、页面上的文字，并保存 `check/error-<流程>.png`。**先看截图**，再对照 [reference.md](reference.md#常见错误) 修改流程。同一个错误改两次仍失败，就重新 probe 那个页面。

## 宣传片和新功能介绍

**先想清楚这是一支什么片子，再想画面。** 宣传片卖的是用了之后的结果和感受，不是界面；新功能介绍讲的是「以前麻烦，现在一步搞定」。产品页面只是画面素材的一种，**每句文案配最能表达它的画面**，不要每个场景都塞一台设备。

复制并逐项勾选：

```
- [ ] 1. 读网站，写简报：产品一句话定位、目标用户、3 个核心卖点、可公开的真实数据、品牌色；问用户要音乐和素材
- [ ] 2. 写文案：先只写每个场景的一句话，按下面的叙事模板
- [ ] 3. 给每句文案挑画面（见「文案配画面」），再选节奏和视觉方向
- [ ] 4. 把分镜（场景、画面、标题、副标题、所有数据）列成表给用户确认
- [ ] 5. 写 films/<片名>.json；用到录屏的，每个片段写一个短流程 flows/<片段>.mjs
- [ ] 6. promo.sh film <项目> <片名> preview，看两张缩略图
- [ ] 7. 有问题改分镜/流程；没问题 promo.sh film <项目> <片名> final，把成片和缩略图发给用户
```

**1. 简报，不准编造任何事实。** 卖点、支付方式、地区、数字、客户名、评价，只能来自网站页面上真实能看到的内容（probe 截图、录屏）或用户的回答。拿不准就问，宁可不写。`compare`、`chart`、`quotes`、`logos` 尤其如此：没有真实数据和授权素材就不用这几种画面。音乐、照片、视频素材、客户 Logo 必须由用户提供并有使用权；引擎不附带任何素材，没有音乐也能做。

**2. 叙事模板。** 整片 6–9 个场景，20–40 秒。

宣传片：
1. 钩子：说用户的痛点或愿望（「海外服务器，回国总是卡？」）
2. 品牌亮相：Logo + 产品名 + 一句话定位
3. 核心价值 ×2–4：每个一句结果，各配一种不同的画面
4. 信任：真实数字、评价、客户 Logo（有才用）
5. 产品一瞥：一个设备场景，让人看到真实产品
6. 行动：价格或「三步开通」，然后片尾网址

新功能介绍：
1. 标签开场：`"badge": "NEW"` + 功能名
2. 以前的麻烦（一句）
3. 功能本身：截图特写 + 标注，或设备录屏
4. 怎么用：`steps` 三步
5. 带来的变化：对比或数字（有真实数据才用）
6. 片尾：去哪里试

文案规则：
- 标题写结果，不写操作：「随时随地管理服务器」✓，「点击右上角充值按钮」✗
- 标题 4–12 个字；副标题一行，给证据（数字、支持的方式、地区）
- 不写空话（「重新定义」「赋能」「极致体验」），不加 emoji 和感叹号

**3. 文案配画面。** 场景里写哪个字段就是哪种画面（字段见 [reference.md](reference.md#宣传片分镜-filmsjson)）：

| 文案在说什么 | 画面 | 字段 |
|---|---|---|
| 痛点、情绪、口号 | 大字动态排版 + 背景图案 | 只写 `title`，可加 `motif` |
| 品牌 | Logo 转入 + 名字 + 定位 | `brand: true` |
| 全球、跨境、多地区、物流、节点 | 3D 地球，从中心城市飞线到各地 | `globe` |
| 几个卖点并列（安全、快、省心） | 图标卖点卡片 | `features` |
| 比别人快/便宜/稳 | 对比条，你的那条高亮 | `compare` |
| 增长、趋势 | 折线上涨 | `chart` |
| 价格、规模、数量 | 数字滚动 | `stats` |
| 口碑 | 用户评价卡片 | `quotes` |
| 谁在用 | 客户/合作方 Logo 墙 | `logos` |
| 怎么开始、怎么用 | 1-2-3 步骤 | `steps` |
| 某个功能、某处信息 | 平面截图，裁切推近 + 高亮框 + 标注 | `callout` |
| 产品整体长什么样 | 3D 手机/笔记本/浏览器播放录屏 | `clip` |
| 场景、氛围、真人 | 用户自己的照片或视频，缓慢推拉 | `media` |

原则：相邻场景用不同的画面；设备场景整片最多三分之一；同一种画面最多用两次。

**节奏。** `rhythm` 决定场景长短、转场、入场动作和标题速度，按产品选：

| `rhythm` | 感觉 | 适合 | 音乐速度 |
|---|---|---|---|
| `calm` | 慢入场、淡入淡出 | 高端品牌、企业服务、金融、硬件 | 70–100 BPM |
| `steady`（默认） | 硬切、侧滑和转身入场 | 工具、SaaS、云服务、效率类 | 95–125 BPM |
| `punchy` | 短促、旋转/翻转入场、随拍子轻跳 | 消费类 App、电商、游戏、年轻用户 | 118–160 BPM |
| `build` | 前半段沉稳，过半后加速 | 新品发布、版本更新、里程碑 | 105–135 BPM |

音乐速度和节奏不匹配时，换节奏或换音乐（`promo.sh` 会打印检测到的 BPM）。

**视觉方向。** 给用户 2–3 个选，每个一行：名字 + `backdrop` + `motif` + `finish`，例如：
- 「午夜发布会」：`midnight` + `particles` + `graphite`
- 「明亮棚拍」：`studio` + `none` + `silver`
- 「科技网格」：`aurora` + `grid` + `midnight`

`motif` 是整片的背景图案（`particles` 粒子、`grid` 透视网格、`lines` 流动线条、`none`），单个场景可以用 `motif` 覆盖。

**设备动作**（只对 `clip` 场景）。设备展示页面时始终正对镜头，动作只发生在入场、离场和中段点缀：
- `enter`：`rise` 升起、`drop` 落下、`left`/`right` 侧滑、`turn` 侧身转正、`spin` 转一圈（露出印着 Logo 的背面）、`flip` 翻转、`zoom` 从远处飞来、`none`
- `move`（中段一次）：`spin`、`flip`、`peek` 侧身露出厚度再转回、`nod` 轻点头；默认 `none`
- `exit`：`fall`、`lift`、`left`、`right`、`spin`、`zoom`（冲进屏幕，后面接硬切）、`none`

`spin`/`flip` 每片最多 2 次；`move` 只给最想强调的 1–2 个场景。

**录片段。** `clip` 和 `callout` 可以用录屏。每个片段只录 5–10 秒，不需要 `zoom`/`mark`。同一段录屏可以在多个场景里用，用 `from` 指定从第几秒开始，选**内容已加载好**的时间点。手机片段只能放进手机；桌面片段（`export const device = 'laptop'` 或 `'browser'`，视口 1440×900）可以放进笔记本或浏览器窗口，场景里用 `device` 选。桌面页面先 `promo.sh probe <项目> / --device laptop`。`callout` 也可以直接用项目包里的一张截图（`callout.image`）。

**预览 → 成片。**

```bash
promo.sh film <项目> <片名> preview   # 半尺寸、低码率，只看节奏和构图（画面会偏糊，正常）
promo.sh film <项目> <片名> final     # 1920×1080 和 1080×1920，30fps，清晰
RERECORD=1 promo.sh film <项目> <片名> preview   # 强制重录所有片段
```

片段已录过且流程没改时会跳过录制。地球和设备是 3D，在没有显卡的服务器上约 1 秒/帧，其余画面快得多；**用后台运行并定期查看**。有显卡的机器加 `PROMO_GL=angle`。

检查两张 `*-缩略图.png`：标题没有被挡住、录屏画面是加载好的内容、竖屏里没有东西出画、地球上的城市名没有互相重叠（重叠就删掉一两个城市）。

## 示例

[examples/mock-shop/](examples/mock-shop/) 是一个完整的项目包（mock 数据 + 一个购买流程）。写新的 mock 流程前先读它的 `setup.mjs` 和 `flows/buy.mjs`。它演示接口形状，不附带可访问的网站。
