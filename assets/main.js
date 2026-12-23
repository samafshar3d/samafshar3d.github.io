const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const root = document.documentElement
const calm = () => root.classList.contains('calm')
const session = { get: (k) => { try { return sessionStorage[k] } catch { return '' } }, set: (k) => { try { sessionStorage[k] = '1' } catch {} } }

/* ---- Motion: one switch for the whole page */
function motion() {
  const b = $('[data-motion]'), label = b && $('span', b)
  if (!b || !label) return
  const text = () => { label.textContent = calm() ? 'Play motion' : 'Pause motion' }
  text()
  // phones: outside the header, so it stays in its corner when the header moves
  const small = matchMedia('(max-width: 899px)'), home = b.parentElement
  const place = () => (small.matches ? document.body : home).append(b)
  place(); small.addEventListener('change', place)
  b.onclick = () => {
    const on = calm()
    root.classList.toggle('move', on); root.classList.toggle('calm', !on)
    try { localStorage.motion = on ? 'on' : 'off' } catch {}
    text(); endIntro(); dispatchEvent(new Event('motionchange'))
  }
}

/* ---- Opening: only the laptop's screen glows. Then the camera pulls back, the light comes on
   and the work climbs out of the laptop. Any scroll, key or touch ends it.
   It plays on the first visit, and whenever motion is switched on at the top of the page:
   where the system has animations off, that button is the only way to see it. */
let shots = [], ended = false, opening = false, rested
const opened = new Promise((r) => { rested = r })   // over, skipped, or not played at all
const endIntro = () => { ended = true; shots.forEach((a) => a.playState !== 'finished' && a.finish()) }

function openingShot() {
  const hero = $('.hero'), scene = hero && $('.scene', hero)
  const plain = () => { opening = false; root.classList.remove('intro', 'asked'); drift(); rested() }
  if (scene) addEventListener('motionchange', () => { if (!calm() && scrollY < 10) { root.classList.add('intro', 'asked'); play() } })
  if (scene && root.classList.contains('intro') && !calm()) play()
  else plain()

  function play() {
    shots = []; ended = false; opening = true; session.set('opening')
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const ready = Promise.all([document.fonts.load('800 100px "Sofia Sans Extra Condensed"'), ...$$('img', scene).map((i) => i.decode())]).catch(() => {})
    for (const e of ['wheel', 'touchmove', 'keydown', 'pointerdown', 'resize']) addEventListener(e, endIntro, { once: true, passive: true })
    Promise.race([ready, wait(3000)]).then(() => {
      if (ended || calm() || scrollY > 10) return plain()
      const out = 'cubic-bezier(.16,1,.3,1)', camera = 'cubic-bezier(.7,0,.12,1)'
      const pace = .8   // of the times below: smaller is quicker
      const go = (el, frames, delay, duration, easing = out, more) => el && shots.push(el.animate(frames, { delay: delay * pace, duration: duration * pace, easing, fill: 'backwards', ...more }))
      const pick = (n) => $(`.bot.${n}`, scene)
      go($('.screen', scene), [{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }], 0, 750, camera)
      go(scene, [{ scale: 1.5 }, { scale: 1 }], 0, 2150, camera)
      go($('.laptop', scene), [{ opacity: .1 }, { opacity: 1 }], 520, 480, 'ease-in-out')     // solid before anything rises behind it
      go(hero, [{ opacity: 0 }, { opacity: 1 }], 850, 1000, 'ease-out', { pseudoElement: '::before' })
      const bots = [pick('mech'), pick('weird'), pick('tower'), pick('cyborg')]
      bots.forEach((el, i) => go(el, [{ opacity: 0, translate: '0 38%' }, { opacity: 1, offset: .22 }, { opacity: 1, translate: '0 0' }], 900 + i * 110, 1300))
      $$('.item', scene).forEach((el, i) => go(el, [{ opacity: 0, translate: '0 -60%' }, { opacity: 1, offset: .35 }, { opacity: 1, translate: '0 0' }], 1500 + i * 70, 620, 'cubic-bezier(.34,1.3,.5,1)'))
      $$('h1 .w', hero).forEach((el, i) => go(el, [{ opacity: 0, translate: '0 .3em', filter: 'blur(12px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0)' }], 1450 + i * 90, 800))
      const quiet = [...$$('.hero-side p', hero), ...(root.classList.contains('asked') ? [] : [$('.bar')])]
      quiet.forEach((el, i) => go(el, [{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], 1950 + i * 90, 600))
      root.classList.remove('intro', 'asked')
      Promise.allSettled(shots.map((a) => a.finished)).then(plain)
    })
  }
}

/* ---- Pointer: the laptop follows and turns towards the mouse, the robots behind it move the other way, the lamp follows most.
   Touch screens: the laptop follows the finger, and drifts to one side while the opening scrolls away. */
let drifting = false
function drift() {
  const hero = $('.hero'), lamp = $('.lamp'), touch = matchMedia('(pointer:coarse)').matches   // some phones claim they can hover
  if (drifting || (touch && !hero)) return
  drifting = true
  const items = hero ? $$('[data-cam]', hero).map((el) => ({ el, d: +el.dataset.cam })) : [], wires = hero && $('.xray img', hero), held = hero && $('.held', hero)
  const go = 44, robots = hero ? -$('.bots', hero).dataset.cam : 0   // pixels at the edge: the laptop's, and the robots' the other way
  let px = 0, py = 0, x = 0, y = 0, seen = !!hero, raf = 0, last = 0, k = 1, right = 1, finger = false
  // the wireframes move 60 px and have a spare edge of 12 of their 124 %: on small screens everything moves less, so they never run out
  const size = () => {
    if (!hero) return
    k = Math.min(1, wires.offsetWidth * .00148)
    // where the text stands beside the arm, the laptop only goes right until the arm is close to it (its edge is at .865 of the width, the turn included)
    const text = $('.hero-side', hero), w = held.offsetWidth, arm = $('.scene', hero).getBoundingClientRect().left + held.offsetLeft + w * .865
    right = getComputedStyle(text).position === 'absolute' ? Math.max(0, Math.min(1, (text.getBoundingClientRect().left - arm - 10) / (go * k))) : 1
  }
  const frame = (now) => {
    raf = 0
    if (calm() || opening) return
    // timed, so it is as quick at 60 pictures a second as at 144
    const step = 1 - Math.exp(-Math.min(50, Math.max(4, now - last)) / (touch ? (finger ? 140 : 320) : 90))
    last = now; x += (px - x) * step; y += (py - y) * step
    if (lamp && !touch) lamp.style.translate = `${(x * 9).toFixed(2)}vw ${(y * 9).toFixed(2)}vh`
    if (seen) {
      const put = (el, X, Y) => { el.style.translate = `${(X * k).toFixed(2)}px ${(Y * k * .45).toFixed(2)}px` }, X = x * go * (x > 0 ? right : 1), Y = y * go
      items.forEach(({ el, d }) => put(el, x * d, y * d))
      put(held, X, Y); put(wires, -X - x * robots, -Y - y * robots)   // the wireframes stay on the robots
      held.style.transform = `perspective(${Math.round(held.offsetWidth * 1.25)}px) rotateY(${(x * 5).toFixed(2)}deg) rotateX(${(y * -3).toFixed(2)}deg)`
    }
    if (Math.abs(px - x) + Math.abs(py - y) > .002) raf = requestAnimationFrame(frame)
  }
  const kick = () => { if (!raf && !calm()) { last = performance.now(); raf = requestAnimationFrame(frame) } }
  const aim = (X, Y) => { px = X / innerWidth * 2 - 1; py = Y / innerHeight * 2 - 1; kick() }
  if (touch) {
    const rest = () => { if (!finger && seen) { px = Math.min(1, scrollY / hero.offsetHeight * 1.6); py = -px; kick() } }
    const on = (e) => { if (seen) { finger = true; aim(e.touches[0].clientX, e.touches[0].clientY) } }
    const off = () => { finger = false; rest() }
    for (const e of ['touchstart', 'touchmove']) addEventListener(e, on, { passive: true })
    for (const e of ['touchend', 'touchcancel']) addEventListener(e, off, { passive: true })
    addEventListener('scroll', rest, { passive: true })
  } else addEventListener('pointermove', (e) => aim(e.clientX, e.clientY), { passive: true })
  size(); addEventListener('resize', size); document.fonts.ready.then(size)   // the text is wider or narrower in its own font
  addEventListener('motionchange', () => {
    if (!calm()) return kick()
    cancelAnimationFrame(raf); raf = 0
    for (const el of [lamp, held, wires, ...items.map((i) => i.el)]) if (el) el.style.translate = ''
    if (held) held.style.transform = ''
  })
  if (hero) new IntersectionObserver(([e]) => { seen = e.isIntersecting }).observe(hero)
}

/* ---- Portrait: black and white, in colour under the pointer */
function me(el) {
  const pic = $('.me-pic', el), color = pic && $('.me-color', pic)
  if (!color) return
  const move = (e) => {
    const r = pic.getBoundingClientRect()
    color.style.setProperty('--mx', `${e.clientX - r.left}px`)
    color.style.setProperty('--my', `${e.clientY - r.top}px`)
    pic.classList.add('on')
  }
  pic.addEventListener('pointermove', move)
  pic.addEventListener('pointerdown', move)
  for (const e of ['pointerleave', 'pointercancel']) pic.addEventListener(e, () => pic.classList.remove('on'))
}

/* ---- Headings settle into focus once */
function headings() {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -12% 0px' })
  $$('h2').forEach((h) => io.observe(h))
}

/* ---- Covers: the films' still pictures wait until the opening is over, or until they are half a screen away */
const loaded = Promise.all([opened, new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })))])
function covers() {
  const all = $$('video[data-poster]')
  const show = (v) => { near.unobserve(v); if (v.dataset.poster) { v.poster = v.dataset.poster; v.removeAttribute('data-poster') } }
  const near = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && show(e.target)), { rootMargin: '50% 0px' })
  all.forEach((v) => near.observe(v))
  loaded.then(() => all.forEach(show))
}

/* ---- Silent loops: fetched near the screen once the opening is over, playing only on it */
const loops = new Set()
function silentLoops() {
  const big = innerWidth * Math.min(devicePixelRatio, 2) > 1100 && !navigator.connection?.saveData
  const load = (v) => {
    if (v.src) return
    const wide = v.getBoundingClientRect().width * devicePixelRatio > 1000
    const phone = matchMedia('(max-width: 759px) and (orientation: portrait)').matches && v.dataset.phone
    v.src = phone || (big && wide ? v.dataset.src : v.dataset.small || v.dataset.src)
  }
  // with preload="none" an address alone fetches nothing before play()
  const ready = (v) => { if (v.src || calm()) return; if (!navigator.connection?.saveData) v.preload = 'auto'; load(v) }
  const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !calm()) { near.unobserve(e.target); loaded.then(() => ready(e.target)) } }), { rootMargin: '60% 0px' })
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target
    if (e.isIntersecting) { loops.add(v); if (!calm() && !$('.theatre[open]')) { load(v); v.play().catch(() => {}) } }
    else { loops.delete(v); v.pause() }
  }), { threshold: .25 })
  $$('video[data-src]').forEach((v) => { near.observe(v); seen.observe(v) })
  addEventListener('motionchange', () => loops.forEach((v) => {
    if (calm()) v.pause()
    else if (!$('.theatre[open]')) { load(v); v.play().catch(() => {}) }
  }))
}

/* ---- Films with sound open full screen, with the browser's own controls */
function theatre() {
  const box = $('.theatre'), v = box && $('video', box)
  if (!box?.showModal) return
  addEventListener('click', (e) => {
    const a = e.target.closest('a[data-film]')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    loops.forEach((l) => l.pause())
    $$('[data-snap]').forEach((sec) => {
      const sv = $('video', sec)
      if (!sv) return
      if (!sv.muted) $('[data-sound]', sec)?.click()
      sv.muted = true; sv.pause()
    })
    $('p', box).textContent = a.dataset.film
    v.src = a.href
    box.showModal()
    v.play().catch(() => {})
  })
  const close = $('[data-close]', box)
  if (close) close.onclick = () => box.close()
  box.addEventListener('close', () => { v.pause(); v.removeAttribute('src'); v.load(); if (!calm()) loops.forEach((l) => l.play().catch(() => {})) })
}

/* ---- Park: fly the camera to a zone */
function explorer(el) {
  const stage = $('.stage', el), cam = $('.cam', el), W = 2426, H = 1928
  const buttons = $$('.zones button', el), shapes = $$('polygon', el)
  let now = 'all'
  const aim = () => {
    const w = stage.clientWidth, h = stage.clientHeight, b = buttons.find((x) => x.dataset.zone === now)
    let s = Math.min((w * .95) / W, (h * .97) / H), cx = 50, cy = 50
    if (now !== 'all') { [cx, cy] = b.dataset.c.split(',').map(Number); s = Math.max(s * 1.6, Math.min(1.3, Math.min(w, h * 1.15) / (W * b.dataset.v / 100))) }
    cam.style.transform = `translate(${w / 2 - (cx / 100) * W * s}px, ${h / 2 - (cy / 100) * H * s}px) scale(${s})`
    buttons.forEach((x) => x.setAttribute('aria-pressed', x === b))
  }
  const go = (id) => { now = id === now && id !== 'all' ? 'all' : id; cam.classList.toggle('fly', !calm()); aim() }
  buttons.forEach((b) => {
    const s = shapes.find((x) => x.dataset.zone === b.dataset.zone)
    b.onclick = () => go(b.dataset.zone)
    b.onpointerenter = () => s?.classList.add('on')
    b.onpointerleave = () => s?.classList.remove('on')
  })
  shapes.forEach((s) => { s.onclick = () => go(s.dataset.zone) })
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && now !== 'all') go('all') })
  new ResizeObserver(() => { cam.classList.remove('fly'); aim() }).observe(stage)
}

/* ---- Hall: corner, front, top */
function views(el) {
  const imgs = $$('.views-stage img', el), btns = $$('.switch button', el)
  btns.forEach((b, i) => { b.onclick = () => { imgs.forEach((x, j) => x.classList.toggle('on', i === j)); btns.forEach((x, j) => x.setAttribute('aria-pressed', i === j)) } })
}

/* ---- Snap: the button jumps to his next finger snap, and the room takes the film's colours */
function snap(el) {
  const v = $('video', el), pen = $('canvas', el)?.getContext('2d'), list = $$('.worlds button', el), sound = $('[data-sound]', el)
  if (!v || !pen) return
  const from = list.map((b) => +b.dataset.from), at = list.map((b) => +b.dataset.at)
  const jump = (i) => {
    const go = () => { v.currentTime = from[i] }
    if (!v.src) v.src = v.dataset.src
    v.readyState ? go() : v.addEventListener('loadedmetadata', go, { once: true })
    v.play().catch(() => {})   // with motion off nothing is fetched yet, and only play() starts the download
  }
  const next = () => { const i = from.findIndex((t) => t > v.currentTime + .7); jump(i < 0 ? 0 : i) }
  $('[data-go]', el).onclick = v.onclick = next
  // motion off: get the film ready when the pointer comes near, so the first snap is quick too
  el.addEventListener('pointerenter', () => { if (!v.src) { v.preload = 'metadata'; v.src = v.dataset.src } }, { once: true })
  list.forEach((b, i) => { b.onclick = () => jump(i) })
  sound.onclick = () => { v.muted = !v.muted; sound.textContent = v.muted ? 'Unmute' : 'Mute'; if (!v.muted) v.play().catch(() => {}) }
  // the room is a lit copy of the page's wall: keep the two walls on the same joints
  new ResizeObserver(() => el.style.setProperty('--up', `${-Math.round(el.getBoundingClientRect().top + scrollY)}px`)).observe(document.body)
  const paint = () => {
    if (v.readyState > 1) {
      pen.drawImage(v, 0, 0, v.videoWidth, v.videoHeight * .42, 0, 0, 32, 20)
      const i = at.findLastIndex((t) => v.currentTime >= t)
      list.forEach((b, j) => (j === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')))
    }
    if (!v.paused) setTimeout(() => requestAnimationFrame(paint), 60)
  }
  // before the film runs, its still picture lights the room
  const first = new Image()
  first.onload = () => { if (v.readyState < 2) pen.drawImage(first, 0, 0, first.naturalWidth, first.naturalHeight * .42, 0, 0, 32, 20) }
  new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); first.src = v.dataset.poster || v.poster } }, { rootMargin: '100% 0px' }).observe(el)
  v.addEventListener('play', paint)
  v.addEventListener('seeked', paint)
}

/* ---- Wipe: wireframe, clay, final. The edge follows the pointer, a finger or the arrow keys.
   With motion on, the robot also gets painted while it scrolls into view. */
let mouseX = null
function wipe(el) {
  const band = $('.band', el), key = $('input', el)
  if (!band || !key) return
  const names = $$('span', band).map((s) => s.textContent.toLowerCase())
  let w = 1, half = 0, rest = 0, at = 0, to = 0, raf = 0, then = 0, seen = false, held = false, start = null
  const measure = () => { el.style.removeProperty('--at'); if (own) el.style.setProperty('--at', own); w = el.clientWidth; half = band.offsetWidth / 2; rest = band.offsetLeft + half }
  const own = el.style.getPropertyValue('--at')
  const set = (x) => { at = x; el.style.setProperty('--at', `${x.toFixed(1)}px`) }
  const say = () => {
    const pc = (x) => Math.round(Math.max(0, Math.min(1, x / w)) * 100), a = pc(to - (names[2] ? half : 0)), b = names[2] ? pc(to + half) : a
    if (document.activeElement !== key) key.value = to / w * 100
    key.setAttribute('aria-valuetext', [`${a}% ${names[0]}`, names[2] && `${b - a}% ${names[1]}`, `${100 - b}% ${names[2] || names[1]}`].filter(Boolean).join(', '))
  }
  const run = (now) => {
    raf = 0
    const d = to - at
    if (Math.abs(d) < .4) return set(to)
    set(at + d * (1 - Math.exp(-Math.min(50, now - then) / (held ? 55 : 170)))); then = now
    raf = requestAnimationFrame(run)
  }
  const go = (x) => {
    to = Math.max(-half - 2, Math.min(w + half + 2, x)); say()
    if (calm()) { cancelAnimationFrame(raf); raf = 0; set(to) } else if (!raf) { then = performance.now(); raf = requestAnimationFrame(run) }
  }
  const idle = () => {
    if (calm()) return rest
    const r = el.getBoundingClientRect(), t = Math.max(0, Math.min(1, ((innerHeight - r.top) / Math.min(innerHeight, r.height) - .3) / .7))
    return w + half + (rest - w - half) * t
  }
  const hold = (x) => { held = true; el.classList.add('on'); go(x) }
  const drop = () => { held = false; el.classList.remove('on'); go(idle()) }
  const x = (e) => e.clientX - el.getBoundingClientRect().left
  el.addEventListener('pointermove', (e) => {
    // a page scrolling under a resting mouse also sends this event: ignore it
    if (e.pointerType === 'mouse') { if (mouseX !== null && e.clientX !== mouseX) hold(x(e)) }
    else if (start !== null && (el.classList.contains('on') || Math.abs(e.clientX - start) > 6)) hold(x(e))
  })
  el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && held) drop() })
  el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') start = e.clientX })
  el.addEventListener('pointerup', (e) => { if (start !== null && !e.target.closest('a')) hold(x(e)); start = null; if (e.pointerType !== 'mouse') el.classList.remove('on') })
  el.addEventListener('pointercancel', () => { start = null; el.classList.remove('on') })
  key.oninput = () => hold(key.value / 100 * w)
  key.onblur = () => { if (held) drop() }
  addEventListener('scroll', () => { if (seen && !held && !calm()) go(idle()) }, { passive: true })
  addEventListener('motionchange', () => { if (!held) go(idle()) })
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) { held = false; el.classList.remove('on') } else if (!held) go(idle()) }, { rootMargin: '10% 0px' }).observe(el)
  // the browser skips a lazy picture while it is clipped away, so ask for all three looks before the robot is in view
  const soon = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return
    soon.disconnect(); $$('img', el).forEach((i) => { i.loading = 'eager'; i.decode().catch(() => {}) })
  }, { rootMargin: '200% 0px' })
  soon.observe(el)
  measure(); set(calm() ? rest : w + half); to = at; say()
  new ResizeObserver(() => { if (el.clientWidth === w) return; measure(); held = false; to = idle(); set(to); say() }).observe(el)
}
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mouseX = e.clientX }, { passive: true })

/* ---- Header, and the phone's motion button: out of the way going down, back when you scroll up */
function bar() {
  const el = $('.bar'), off = [el, $('.motion')]; let last = scrollY
  if (!el) return
  const top = () => el.classList.toggle('top', scrollY < 8)
  top()
  addEventListener('scroll', () => { const y = scrollY; top(); if (Math.abs(y - last) > 6) { off.forEach((x) => x?.classList.toggle('away', y > last && y > 160)); last = y } }, { passive: true })
}

function copy() {
  $$('[data-copy]').forEach((b) => { b.onclick = async () => {
    const was = b.textContent
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied' } catch { b.textContent = 'Press Ctrl+C on the address' }
    setTimeout(() => { b.textContent = was }, 1800)
  } })
}

/* ---- The pink tube: visitors type their product's name on the label. Long names get smaller to fit,
   and the name becomes the subject of the email. It is only sent if the visitor sends the contact form. */
function label(el) {
  const field = $('input', el), tube = field.parentElement, mail = $('.mail a'), to = mail.href
  const pen = document.createElement('canvas').getContext('2d')
  const fit = () => {
    const s = getComputedStyle(field), name = field.value.trim()
    pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
    const long = (pen.measureText(field.value).width + [...field.value].length * (parseFloat(s.letterSpacing) || 0)) * s.getPropertyValue('--x')
    field.style.setProperty('--s', Math.min(1, tube.offsetWidth * .715 / long).toFixed(3))
    mail.href = name ? `${to}?subject=${encodeURIComponent(`Visuals for ${name}`)}` : to
  }
  field.addEventListener('input', fit)
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); field.blur() } })
  el.addEventListener('mousedown', (e) => { if (e.target !== field) e.preventDefault() })   // pressing on the tube keeps the field active
  field.addEventListener('blur', () => { if (!field.value.trim()) { field.value = ''; fit() } })
  document.fonts.addEventListener('loadingdone', fit)   // the first letters may still be in another font
  fit()
}

/* ---- The contact form: sends without leaving the page. If that fails, the text stays in the fields.
   Without JavaScript the browser sends the form itself and shows Formspree's thank-you page. */
function ask(form) {
  const send = $('button', form), note = $('[role=status]', form), name = send.textContent; let busy = false
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (busy) return
    const data = new FormData(form); if (!data.get('product')?.trim()) data.delete('product')
    busy = true; send.setAttribute('aria-disabled', 'true'); send.textContent = 'Sending'; note.textContent = ''
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 20000)
    let sent = false
    try { sent = (await fetch(form.getAttribute('action'), { method: 'POST', body: data, headers: { Accept: 'application/json' }, signal: stop.signal })).ok } catch {}
    clearTimeout(late); busy = false; send.removeAttribute('aria-disabled'); send.textContent = name
    note.textContent = sent ? 'Sent, thank you. I’ll reply by email.' : 'That didn’t send. Your text is still here: try again, or email me.'
    if (sent) { form.reset(); $('[data-label] input')?.dispatchEvent(new Event('input')) }
  })
}

motion(); openingShot(); headings(); covers(); silentLoops(); theatre(); bar(); copy()
$$('[data-explorer]').forEach(explorer); $$('[data-views]').forEach(views); $$('[data-snap]').forEach(snap); $$('[data-wipe]').forEach(wipe); $$('[data-me]').forEach(me); $$('[data-label]').forEach(label); $$('[data-ask]').forEach(ask)
