// Local stand-in for a site that reads /api and refreshes when a websocket event arrives.
// The page at project.origin must actually call these paths; this file only shows the shape.
export default async function setup({ context }) {
  const state = { balance: 128, paid: false }
  const sockets = new Set()

  function push(event, payload) {
    const data = JSON.stringify({ event, payload })
    for (const ws of sockets) ws.send(data)
  }

  await context.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/me') return route.fulfill({ json: { name: 'Demo', balance: state.balance } })
    if (path === '/api/order') return route.fulfill({ json: { paid: state.paid, total: 29 } })
    return route.fulfill({ status: 404, json: {} })
  })

  await context.routeWebSocket(/\/ws$/, (ws) => {
    sockets.add(ws)
    ws.onClose(() => sockets.delete(ws))
  })

  // A flow calls this after the pay tap. The page hears `order.paid` and re-reads /api/order.
  function completeOrder() {
    state.paid = true
    state.balance -= 29
    push('order.paid', { balance: state.balance })
  }

  return { state, push, completeOrder }
}
