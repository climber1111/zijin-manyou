'use strict'

;(() => {
  const base = location.hostname === '127.0.0.1' ? 'http://127.0.0.1:8787' : 'https://zijin-manyou-api.pages.dev'
  if (!base) return
  const key = 'zijin.visitor.v1'
  let visitor
  function visitorId() {
    if (visitor) return visitor
    try {
      const value = localStorage.getItem(key)
      if (/^[a-f0-9]{32}$/.test(value || '')) return visitor = value
    } catch {}
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    visitor = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
    try { localStorage.setItem(key, visitor) } catch {}
    return visitor
  }

  async function request(action, payload) {
    const headers = { 'X-Visitor-Id': visitorId() }
    if (payload) headers['Content-Type'] = 'application/json'
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    try {
      const response = await fetch(base + '/api/' + action, {
        method: payload ? 'POST' : 'GET', headers, credentials: 'omit',
        referrerPolicy: 'no-referrer', redirect: 'error', signal: controller.signal,
        body: payload ? JSON.stringify(payload) : undefined
      })
      if (!response.ok) throw new Error('暂时无法连接导览服务')
      const data = await response.json()
      if (!data || !Array.isArray(data.items)) throw new Error('导览数据暂不可用')
      return data
    } finally { clearTimeout(timer) }
  }

  window.palaceApi = {
    summary: () => request('summary'),
    visit: () => request('visit', {}),
    view: id => request('view', { id }),
    like: (id, liked) => request('like', { id, liked })
  }
})()
