export const title = 'Buy a plan'

export default async function ({ page, start, tap, mark, sleep, completeOrder }) {
  await start()
  await page.getByRole('heading', { name: 'Choose a plan' }).waitFor()
  await tap(page.getByRole('button', { name: 'Starter' }), { zoom: true })
  await tap(page.getByRole('button', { name: 'Pay now' }))
  completeOrder()
  await page.getByText('Payment received').waitFor()
  mark('paid', { x: 195, y: 360, hold: 'end', say: 'Paid: the order is ready' })
  await sleep(2000)
}
