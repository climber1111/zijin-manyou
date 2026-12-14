'use strict'

// The guide remains usable even when the interaction service is unreachable.
;(() => {
  const api = window.palaceApi
  const catalog = new Map(guide.items.map(item => [item.id, item]))
  const artworks = ['jiangshan', 'pillow', 'jinou', 'qingming', 'crown', 'vase'].map(id => catalog.get(id))
  const count = value => Number.isSafeInteger(value) && value >= 0
  const format = value => value.toLocaleString('zh-CN')
  const message = value => typeof value === 'string' ? value.trim() : ''
  let data = null, refresh = null, firstPage = true, lastVisit = ''
  const todayInBeijing = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10)
  const pendingLikes = new Set()

  function dailyGuide() {
    const today = todayInBeijing()
    const day = /^\d{4}-\d{2}-\d{2}$/.test(data?.day) && Number.isFinite(Date.parse(data.day)) ? data.day : today
    const offset = Math.floor(Date.parse(day) / 86400000) % artworks.length
    const pick = catalog.get(data?.featured) || artworks[offset]
    const notice = message(data?.notice)
    const reminder = message(data?.reminder) || '出发前，请在故宫博物院官网确认开放安排与预约信息。'
    const date = Number(day.slice(5, 7)) + '月' + Number(day.slice(8)) + '日'
    return { pick, day, date, notice, reminder }
  }

  function records() {
    if (data?.offline || !Array.isArray(data?.items)) return []
    return data.items.filter(row => catalog.has(row?.id) && count(row.likes) && count(row.views))
  }

  // Each response is a complete snapshot. Serialise writes and refreshes so a
  // slow read cannot undo a later like, including during back navigation.
  let queued = Promise.resolve()
  function request(method, ...args) {
    if (!api) return
    queued = queued.then(async () => {
      let failedId = null
      try {
        data = await api[method](...args)
        if (method === 'visit') lastVisit = data.day
      } catch {
        data = data?.day === todayInBeijing() ? { ...data, offline: true } : { offline: true }
        if (method !== 'summary') {
          try { data = await api.summary() } catch { /* Keep the guide, hide old counters. */ }
        }
        if (method === 'like') failedId = args[0]
      }
      if (method === 'like') pendingLikes.delete(args[0])
      refresh?.(failedId)
    })
  }

  function mountHome() {
    const daily = document.createElement('section')
    daily.className = 'daily'
    daily.setAttribute('aria-label', '今日导览')
    daily.innerHTML = `
      <a class="daily-pick">
        <img alt="">
        <span class="daily-label">今日推荐<time></time></span>
        <span class="daily-name serif"></span>
        <span class="arrow"></span>
      </a>
      <a class="daily-news" href="#visit">
        <b></b><span class="daily-text"></span><span class="arrow"></span>
      </a>`
    document.querySelector('.main').prepend(daily)

    const popular = document.createElement('section')
    popular.className = 'popular'
    popular.innerHTML = `
      <div class="section">
        <h2 class="section-name serif"><img alt="" src="images/icons/flower.png">人气榜<img class="mirror" alt="" src="images/icons/flower.png"></h2>
        <span>先看点赞，再看浏览</span>
      </div>
      <ol></ol>`
    document.querySelector('.replay').before(popular)
    const visits = document.createElement('div')
    visits.className = 'visit-tally'
    document.querySelector('.foot').prepend(visits)

    return () => {
      const { pick, day, date, notice, reminder } = dailyGuide()
      const link = daily.querySelector('.daily-pick')
      link.href = '#detail/' + pick.id
      link.querySelector('img').src = pick.image
      const time = link.querySelector('time')
      time.dateTime = day
      time.textContent = date
      link.querySelector('.daily-name').textContent = pick.name
      daily.querySelector('b').textContent = notice ? '导览公告' : '参观提醒'
      daily.querySelector('.daily-text').textContent = notice || reminder

      const top = records().filter(row => row.likes || row.views)
        .sort((a, b) => b.likes - a.likes || b.views - a.views).slice(0, 3)
      popular.hidden = !top.length
      const list = popular.querySelector('ol')
      list.replaceChildren()
      top.forEach((row, index) => {
        const item = catalog.get(row.id)
        const li = document.createElement('li')
        li.innerHTML = `<a><span class="rank-no serif" aria-hidden="true"></span>
          <img loading="lazy" alt=""><div><div class="rank-name serif"></div>
          <div class="rank-info"></div></div><span class="arrow"></span></a>`
        li.querySelector('a').href = '#detail/' + item.id
        li.querySelector('.rank-no').textContent = '0' + (index + 1)
        li.querySelector('img').src = item.image
        li.querySelector('.rank-name').textContent = item.name
        li.querySelector('.rank-info').textContent = format(row.likes) + ' 赞 · ' + format(row.views) + ' 次浏览'
        list.append(li)
      })
      visits.hidden = data?.offline || !count(data?.todayVisits) || !count(data?.visits)
      if (!visits.hidden) {
        visits.textContent = '今日访问 ' + format(data.todayVisits) + ' 次　·　累计 ' + format(data.visits) + ' 次'
        const note = document.createElement('div')
        note.textContent = '使用本机匿名标识，访问和条目浏览每日去重'
        visits.append(note)
      }
    }
  }

  function mountVisit() {
    const board = document.createElement('aside')
    board.className = 'visit-news'
    board.innerHTML = '<strong></strong><p></p><p></p>'
    document.querySelector('.sheet').before(board)
    return () => {
      const { date, notice, reminder } = dailyGuide()
      board.querySelector('strong').textContent = date + ' · ' + (notice ? '导览公告与提醒' : '参观提醒')
      const [first, second] = board.querySelectorAll('p')
      first.hidden = !notice
      first.textContent = notice
      second.textContent = reminder
    }
  }

  function mountDetail({ id }) {
    const bar = document.createElement('div')
    bar.className = 'reactions'
    bar.innerHTML = `<span role="status"></span>
      <button type="button" class="like" hidden>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
          <path d="M12 21C10 19 2 14 2 8.5A5.5 5.5 0 0 1 12 5a5.5 5.5 0 0 1 10 3.5C22 14 14 19 12 21Z"/>
        </svg><span></span>
      </button>`
    document.querySelector('.title-row').after(bar)
    const status = bar.querySelector('[role=status]')
    const button = bar.querySelector('button')
    return failedId => {
      const row = records().find(item => item.id === id)
      const failed = failedId === id
      bar.hidden = !api || (!failed && !!data && !row)
      button.hidden = typeof row?.liked !== 'boolean'
      status.textContent = failed ? '未能确认点赞状态，请稍后重试' : '正在读取热度…'
      if (!row) {
        return
      }
      if (!failed) status.textContent = format(row.views) + ' 次浏览'
      button.disabled = pendingLikes.has(id)
      button.setAttribute('aria-pressed', row.liked)
      button.querySelector('span').textContent = (row.liked ? '已赞 ' : '点赞 ') + format(row.likes)
      button.onclick = () => {
        button.disabled = true
        pendingLikes.add(id)
        request('like', id, !row.liked)
      }
    }
  }

  window.visitorFeatures = {
    render(page, item) {
      refresh = null
      if (page === 'home') refresh = mountHome()
      if (page === 'visit') refresh = mountVisit()
      if (page === 'detail' && item) refresh = mountDetail(item)
      refresh?.()
      const newDay = lastVisit && lastVisit !== todayInBeijing()
      if (firstPage || newDay) request('visit')
      if (page === 'detail' && item) request('view', item.id)
      else if (refresh && !firstPage && !newDay) request('summary')
      firstPage = false
    }
  }
  function resume() {
    if (refresh && !document.hidden) request(lastVisit === todayInBeijing() ? 'summary' : 'visit')
  }
  document.addEventListener('visibilitychange', resume)
  window.addEventListener('online', resume)
})()
