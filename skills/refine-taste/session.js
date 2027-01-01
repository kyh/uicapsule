// Injected by session.mjs into every served page. Canvas pages get Send next to Comment and a note
// box for the agent's questions and typed notes; the tab jumps to a new version once it is published.
;(() => {
  const parts = location.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  const slug = parts[0]
  const file = parts[1] || 'index.html'
  if (!slug) return
  const q = '?slug=' + encodeURIComponent(slug)
  const get = () => fetch('/__state' + q).then((r) => r.json())
  let send = null
  let box = null
  let start = null
  let shownReply = null

  const CSS = `
.tc-note{position:fixed;right:12px;bottom:50px;z-index:3;width:300px;padding:10px;box-sizing:border-box;border-radius:8px;background:var(--canvas-panel,rgba(255,255,255,.96));box-shadow:0 0 0 1px var(--canvas-line,rgba(0,0,0,.08)),0 8px 24px rgba(0,0,0,.08);font:12px/1.45 ui-sans-serif,system-ui,sans-serif;color:var(--canvas-ink-strong,#1f1f1e)}
.tc-note[hidden]{display:none}
.tc-note p{margin:0 0 8px;white-space:pre-wrap}
.tc-note p:empty{display:none}
.tc-note .tc-field{position:relative}
.tc-note textarea{all:unset;display:block;width:100%;min-height:56px;box-sizing:border-box;padding:6px 8px 30px;border-radius:5px;background:rgba(0,0,0,.04);white-space:pre-wrap}
.tc-note-send{all:unset;position:absolute;right:5px;bottom:5px;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--canvas-ink-strong,#1f1f1e);color:var(--canvas,#fff);cursor:default}
.tc-note-send:disabled{opacity:.3}
.tc-send{min-width:64px!important}
.tc-send:disabled{opacity:.5}`

  const area = () => box.querySelector('textarea')
  const post = async (text) => {
    send.disabled = true
    send.textContent = 'Sending…'
    const r = await fetch('/__feedback' + q, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ file, text }) })
    box.hidden = true
    area().value = ''
    box.querySelector('.tc-note-send').disabled = true
    // sent comments are delivered: resolved, so the count and pins start over for the next round
    if (r.ok) for (const t of open()) window.annotate.store.setStatus(t.id, 'resolved')
    show(r.ok ? await r.json() : { working: false })
  }
  const open = () => window.annotate?.getComments().filter((t) => t.status === 'open') || []
  // comments on elements and/or a typed note, in one message
  const submit = () => {
    const note = area().value.trim()
    const comments = open().length ? window.annotate.format() : ''
    if (!note && !comments) return openBox()
    post([note && 'Note: ' + note, comments].filter(Boolean).join('\n\n'))
  }
  const openBox = (msg = '') => {
    box.querySelector('p').textContent = msg
    box.hidden = false
    area().focus()
  }
  const show = (s) => {
    if (!send) return
    send.disabled = s.working
    send.textContent = s.working ? 'Working…' : 'Send'
    if (s.reply && s.reply !== shownReply) openBox(s.reply)
    shownReply = s.reply
  }
  const tick = async () => {
    try {
      const s = await get()
      if (start == null) start = s.count
      show(s)
      if (window.top === window && s.count > start) {
        const shell = document.getElementById('view') || file === 'index.html'
        location.href = '/' + encodeURIComponent(slug) + '/' + (shell ? '' : s.latest)
      }
    } catch {}
  }

  const addSend = () => {
    const bar = document.querySelector('.tc-controls')
    if (!bar) return setTimeout(addSend, 200)
    const style = document.createElement('style')
    style.textContent = CSS
    document.head.append(style)
    box = document.createElement('div')
    box.className = 'tc-note'
    box.hidden = true
    box.innerHTML = '<p></p><div class="tc-field"><textarea placeholder="Note for the agent" aria-label="Note for the agent"></textarea><button type="button" class="tc-note-send" aria-label="Send note" title="Send (Enter)" disabled><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V3M4.3 6.7 8 3l3.7 3.7"/></svg></button></div>'
    box.addEventListener('input', () => (box.querySelector('.tc-note-send').disabled = !area().value.trim()))
    box.addEventListener('keydown', (e) => {
      e.stopPropagation() // typing here is not a canvas or annotate shortcut
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (area().value.trim()) submit() }
      if (e.key === 'Escape') box.hidden = true
    })
    send = document.createElement('button')
    send.type = 'button'
    send.className = 'tc-send'
    send.textContent = 'Send'
    send.title = 'Send comments, or a note, to the agent'
    bar.append(send)
    document.body.append(box)
    tick()
  }

  if (document.querySelector('template[data-name]')) {
    // a canvas page (script is deferred). Registered before annotate loads: presses on Send and the
    // note box never reach it, so they are not "picked" and comment mode (with its pins) stays on
    const ours = (e) => e.composedPath().some((n) => n.classList?.contains('tc-send') || n.classList?.contains('tc-note'))
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'])
      addEventListener(type, (e) => {
        if (!ours(e)) return
        e.stopImmediatePropagation()
        if (type === 'click' && e.target.closest('.tc-note-send') && area().value.trim()) return submit()
        if (type === 'click' && e.target.closest('.tc-send') && !send.disabled) box.hidden || area().value.trim() || open().length ? submit() : (box.hidden = true)
      }, true)
    // canvas.js builds the toolbar on DOMContentLoaded and its listener comes first (this script is
    // deferred), so Send is there in the same frame: never added after the page shows
    document.querySelector('.tc-controls') ? addSend() : document.addEventListener('DOMContentLoaded', addSend, { once: true })
  }
  setInterval(tick, 1500)
  tick()
})()
