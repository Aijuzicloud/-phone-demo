export const title = '示例教程'

export default async function ({ page, start, tap, type, scroll, mark, sleep }) {
  await start()
  await tap(page.getByRole('link', { name: '登录', exact: true }), { after: 900, say: '点右上角「登录」' })
  await page.getByRole('heading', { name: '登录' }).waitFor()
  await type(page.getByPlaceholder('邮箱'), 'demo@example.com', { say: '填写邮箱' })
  mark('form', { x: 195, y: 300, hold: 'end' })
  await sleep(2000)
}
