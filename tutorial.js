import { Meter, formatPower } from './meter.js'

const guide = document.getElementById('instructions')
const steps = [...guide.querySelectorAll('.lessonSteps button')]
const pages = [...guide.querySelectorAll('.drill')]
const next = guide.querySelector('#advanceLesson')
const pad = guide.querySelector('#rehearse')
const canvas = pad.querySelector('canvas')
const ctx = canvas.getContext('2d')
const message = pages[1].querySelector('.answer')
let page, frame, meter, lastPress

function show(index) {
  cancelAnimationFrame(frame)
  page = index
  steps.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === page))
    pages[i].hidden = i !== page
  })
  next.textContent = page === pages.length - 1 ? 'Finish' : 'Next →'
  if (page === 1) reset()
  guide.scrollTop = 0
  ;(page === 1 ? pad : steps[page]).focus({preventScroll:true})
}
steps.forEach((button, i) => button.onclick = () => show(i))
next.onclick = () => page === pages.length - 1 ? guide.close() : show(page + 1)
new MutationObserver(() => {
  if (guide.open) show(0)
  else cancelAnimationFrame(frame)
}).observe(guide, {attributes:true, attributeFilter:['open']})

function quiz(i, correct, hint, feedback, draw) {
  const buttons = pages[i].querySelectorAll('.choices button')
  const answer = pages[i].querySelector('.answer')
  answer.textContent = hint
  buttons.forEach((button, j) => button.onclick = () => {
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)))
    answer.textContent = (j === correct ? 'Correct. ' : 'Not quite. ') + feedback
    draw?.(j)
  })
}
quiz(0,0,'Choose a direction to check your aim.', 'Aim left so the wind brings the ball back toward the pin.',
  j => guide.querySelector('#windAim').setAttribute('d', 'M100 92L' + (80 + j*20) + ' 30'))
quiz(2,1,'Out of bounds: add one stroke and replay from the previous spot.', 'Two shots plus one penalty means you play your fourth from the previous spot.')
quiz(3,2,'Choose a line to see how the ball turns.', 'Start right, on the high side. Gravity brings the ball left.',
  j => guide.querySelector('#puttAim').setAttribute('d', 'M100 90q' + (j-1)*20 + ' -40 ' + (j-2)*40 + ' -80'))

// Same sweep, power curve and return window as the live Meter. Draw at
// a fixed tutorial size so the bands remain visible even on small screens.
function paint(now) {
  const returning = meter.stage === 'strike'
  const elapsed = meter.stage === 'ready' ? 0 : meter.progress(now)
  const cursor = returning ? 1 - elapsed*.79 : Math.min(1,elapsed)
  const target = returning ? .21 : meter.band
  const zone = returning ? meter.window / meter.back * .79 : .017
  const angle = n => .68 - n*1.36
  ctx.clearRect(0,0,canvas.width,canvas.height)
  function arc(a,b,width,color) {
    ctx.beginPath()
    ctx.arc(-123,174,232,angle(b),angle(a))
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  function tickAt(n,size,width,color) {
    ctx.beginPath()
    ctx.moveTo(-123+(232-size)*Math.cos(angle(n)),174+(232-size)*Math.sin(angle(n)))
    ctx.lineTo(-123+(232+size)*Math.cos(angle(n)),174+(232+size)*Math.sin(angle(n)))
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  arc(0,1,5,'#bdd4c4')
  for (let i=0;i<=10;i++) tickAt(i/10,i%5 ? 6 : 12,2,'#fff')
  arc(target-zone,target+zone,22,'#e6ff76')
  tickAt(target,14,3,'#18362b')
  tickAt(cursor,24,7,'#fff')
  ctx.fillStyle = '#fff'
  ctx.font = '600 26px system-ui'
  ctx.fillText(returning ? 'Strike' : formatPower(meter.target),-123+270*Math.cos(angle(target)),182+232*Math.sin(angle(target)))
}
function label(title, detail) {
  pad.querySelector('strong').textContent = title
  pad.querySelector('span span').textContent = detail
}
function reset() {
  meter = new Meter(false,128/146)
  lastPress = -Infinity
  label('1 · Start','9 iron · 128 yd')
  message.textContent = 'Practice only. No strokes count.'
  paint(performance.now())
}
function tick(now) {
  if (meter.expired(now)) {
    reset()
    message.textContent = 'Time ran out. Press Space or tap to restart.'
    return
  }
  paint(now)
  frame = requestAnimationFrame(tick)
}
function tap() {
  const now = performance.now()
  if (now-lastPress < 160 && ['power','strike'].includes(meter.stage)) return
  cancelAnimationFrame(frame)
  if (meter.expired(now) || !['ready','power','strike'].includes(meter.stage)) reset()
  lastPress = now
  if (meter.press(now)) {
    const difference = Math.round(meter.power*146)-128
    label('Try again', formatPower(meter.power) + ' · ' + meter.stage)
    message.textContent = (difference ? Math.abs(difference) + ' yd ' + (difference < 0 ? 'short' : 'long') : 'On distance') +
      '. ' + ({Clean:'Clean strike!', Early:'Early. Wait a little longer.', Late:'Late. Strike a little sooner.'})[meter.stage]
    return
  }
  if (meter.stage === 'power') label('2 · Lock power', 'Target ' + formatPower(meter.target))
  else label('3 · Strike', 'Locked ' + formatPower(meter.power))
  message.textContent = meter.stage === 'power' ? 'Tap at the upper band.' : 'Tap at the lower band.'
  tick(now)
}
pad.onclick = tap
guide.addEventListener('keydown', e => {
  e.stopPropagation()
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (page === 1 && e.code === 'Space' && (e.target === pad || e.target === guide)) {
    e.preventDefault()
    if (!e.repeat) tap()
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    if (!e.repeat) show(Math.max(0,Math.min(pages.length-1,page+(e.key==='ArrowLeft'?-1:1))))
  }
})
