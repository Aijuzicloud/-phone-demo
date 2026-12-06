---
name: phone-demo
description: >-
  Record any website or web app into a vertical phone demo: iPhone-style frame,
  white background, touch points, camera push-in on key taps, and a brand outro.
  Real 60fps screen capture, composed with Remotion, one command.
  Use when the user asks for a promo video, product demo, tutorial video,
  feature walkthrough, 教程视频, 宣传视频, 功能介绍视频, or 演示视频.
---

# 教程 / 宣传视频（竖屏手机演示）

引擎在 `engine/`，**不要修改引擎来适配某个项目**。每个项目一个「项目包」：`~/promo-projects/<名字>/`。
所有命令通过 `engine/promo.sh` 运行（下文写作 `promo.sh`，实际路径 `~/.cursor/skills/phone-demo/engine/promo.sh`）。

**绝不修改用户的项目代码。** 页面样式修正只写在项目包的 `project.json` 的 `css` 里（仅录制时注入）。

## 流程清单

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

## 示例

[examples/mock-shop/](examples/mock-shop/) 是一个完整的项目包（mock 数据 + 一个购买流程）。写新的 mock 流程前先读它的 `setup.mjs` 和 `flows/buy.mjs`。它演示接口形状，不附带可访问的网站。
