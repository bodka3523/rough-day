import {holes as course, hole} from './holes.js'
import {startClubhouseAudio} from './menu-audio.js'
import {quickHoles,quickPar,readQuickBest,saveQuickBest} from './quick-three.js'

const byId=id=>document.getElementById(id)
const total=list=>list.reduce((sum,n)=>sum+n,0)
const relative=n=>n===0?'E':n>0?'+'+n:String(n)
const params=new URLSearchParams(location.search)
const selection=params.get('round')
const format=['front','full','back','quick'].includes(selection)?selection:'back'
const roundName={full:'Full round',front:'Front nine',back:'Back nine',quick:'Quick Three'}[format]
const holes=format==='quick'?quickHoles.map(number=>course.find(h=>h.number===number)):
  course.filter(h=>format==='full'||(format==='front'?h.number<=9:h.number>=10))
const route=(number,round,completed=[],kind=format)=>{
  const query=new URLSearchParams({hole:number,mode:round?'round':'practice'})
  if(round&&kind!=='back')query.set('round',kind)
  if(completed.length)query.set('scores',completed.join(','))
  return '?'+query
}

// A round travels with its completed scorecard, so reloading, restarting
// or going back cannot duplicate the current hole or mix two tabs' scores.
const index=holes.findIndex(h=>h.number===hole?.number)
const scores=params.has('scores')?params.get('scores').split(',').map(Number):[]
const round=params.get('mode')==='round'&&index===scores.length&&scores.every(n=>Number.isSafeInteger(n)&&n>0)
export const isQuickThree=round&&format==='quick'
const through=count=>total(holes.slice(0,count).map(h=>h.par))

function label(score,par){
  if(score===1)return 'Hole in one'
  return ({'-3':'Albatross','-2':'Eagle','-1':'Birdie',0:'Par',1:'Bogey',2:'Double bogey',3:'Triple bogey'})[score-par]||relative(score-par)
}
export function finishHole(strokes){
  const completed=round?[...scores,strokes]:[strokes]
  const last=round&&index===holes.length-1
  const roundTotal=total(completed)
  const differential=roundTotal-(round?through(completed.length):hole.par)
  const result=label(strokes,hole.par)
  const done=byId('done')
  const card=byId('card')
  const next=byId('nextHole')
  const again=byId('again')
  const upcoming=round&&!last?holes[index+1]:null
  const strokesText=strokes+(strokes===1?' stroke':' strokes')
  done.dataset.mode=round?'round':'practice'
  done.setAttribute('aria-describedby','summary result')
  byId('summary').textContent=round?(roundName+' / '+(last?'Final':'Hole '+hole.number)):'Practice / Hole '+hole.number
  byId('finishHoleName').textContent=(last?hole.number+' · ':'')+hole.title
  byId('score').textContent=last?(isQuickThree?'Quick Three complete':'Round complete'):result
  byId('result').textContent=(last?result+' · ':'')+strokesText+' · Par '+hole.par+' · '+hole.yards+' yd'
  byId('roundRead').hidden=!round
  byId('roundReadTitle').textContent=last?'Final score':'Through '+hole.number
  byId('roundReadValue').textContent=relative(differential).replace('-', '−')
  byId('roundReadStrokes').textContent=roundTotal+' strokes'
  card.replaceChildren()
  if(round){
    const progress=document.createElement('div')
    progress.className='cardHeading'
    const heading=document.createElement('span')
    heading.textContent='Scorecard'
    progress.append(heading,completed.length+' / '+holes.length+' holes')
    card.append(progress)
    for(let offset=0;offset<completed.length;offset+=9){
      const nine=holes.slice(offset,offset+9)
      const played=completed.slice(offset,offset+9)
      const side=isQuickThree?'Total':nine[0].number===1?'OUT':'IN'
      const table=document.createElement('table')
      table.setAttribute('aria-label',(isQuickThree?roundName:side)+' scorecard')
      function row(heading,values,sum){
        const line=table.insertRow()
        for(const [i,value] of [heading,...values,sum].entries()){
          const cell=document.createElement(!i||heading==='Hole'?'th':'td')
          if(!i)cell.scope='row'
          else if(heading==='Hole')cell.scope='col'
          if(i>0&&i<=nine.length){
            if(offset+i===completed.length)cell.className='current'
            else if(i>played.length)cell.className='future'
          }
          if(heading==='Strokes'&&i>0&&i<=played.length){
            const par=nine[i-1].par,delta=value-par
            const mark=document.createElement('span')
            mark.className='strokeMark'+(delta===-1?' under':delta<=-2?' under double':delta===1?' over':delta>=2?' over double':'')
            mark.textContent=value
            cell.title=label(value,par)
            mark.setAttribute('aria-label',value+' strokes, '+cell.title)
            cell.append(mark)
          }else cell.textContent=value
          line.append(cell)
        }
      }
      row('Hole',nine.map(h=>h.number),side)
      row('Par',nine.map(h=>h.par),total(nine.slice(0,played.length).map(h=>h.par)))
      row('Strokes',nine.map((h,i)=>played[i]??'–'),total(played))
      card.append(table)
    }
    if(isQuickThree&&last){
      const best=saveQuickBest(roundTotal)
      const record=document.createElement('p')
      record.className='quickRecord'
      if(best!==null){
        record.textContent='Personal best · '+best+' strokes ('+relative(best-quickPar)+')'
        card.append(record)
      }
    }
    if(upcoming){
      const preview=document.createElement('div')
      preview.className='upNext'
      const title=document.createElement('span')
      title.textContent=upcoming.number+' · '+upcoming.title
      const eyebrow=document.createElement('small')
      eyebrow.textContent='Next tee'
      const info=document.createElement('div')
      info.append(eyebrow,title)
      preview.append(info,'Par '+upcoming.par+' · '+upcoming.yards+' yd')
      card.append(preview)
    }
  }
  next.hidden=!round
  next.textContent=last?(isQuickThree?'Replay Quick Three':'Play another round'):'Next hole'
  if(round)next.href=last?route(holes[0].number,true):route(upcoming.number,true,completed)
  again.textContent=round?'Restart hole':'Play again'
  done.hidden=false
  done.scrollTop=0
  ;(round?next:again).focus({focusVisible:false,preventScroll:true})
  // Keep Tab inside the result while it is open. R still reaches the game.
  done.onkeydown=event=>{
    if(event.key!=='Tab')return
    const first=byId('exitHole'),primary=round?next:again
    if(event.target===(event.shiftKey?first:primary)){
      event.preventDefault()
      ;(event.shiftKey?primary:first).focus()
    }
  }
}

export function renderRecovery(message){
  let notice=byId('renderRecovery')
  if(!notice){
    notice=document.createElement('div')
    notice.id='renderRecovery'
    notice.setAttribute('role','alert')
    const text=document.createElement('span')
    const link=document.createElement('a')
    link.href=location.href
    link.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
      event.preventDefault();location.reload()
    })
    link.textContent='Reload hole'
    notice.append(text,link)
    document.body.append(notice)
  }
  notice.firstElementChild.textContent=message
}
function gameView(){
  document.title='Rough Day · '+(isQuickThree?'Quick Three · ':'')+'Hole '+hole.number+' · '+hole.title
  byId('holeLabel').title=hole.tip
  byId('holeBadge').textContent=hole.number
  byId('holeLabel').textContent='Hole '+hole.number+'  ·  Par '+hole.par+'  ·  '+hole.yards+' yd'
  byId('playing').hidden=false
  const count=byId('count')
  const update=()=>{
    const strokes=total(scores)+Number(count.textContent)
    const finished=byId('done').hidden?index:index+1
    const diff=finished===index?total(scores)-through(index):strokes-through(finished)
    const running=byId('running')
    running.textContent=isQuickThree?(index+1)+'/3 · '+relative(diff):round?'Round '+strokes+'  ·  '+relative(diff):'Practice'
    running.title=isQuickThree?'Quick Three · '+strokes+' strokes · '+finished+' holes completed':
      round?'Total strokes and score to par through '+finished+' completed holes':'Individual hole practice'
  }
  update()
  new MutationObserver(update).observe(count,{childList:true})
  new MutationObserver(update).observe(byId('done'),{attributes:true,attributeFilter:['hidden']})
  byId('done').addEventListener('keydown',event=>{
    if(event.key.toLowerCase()!=='r')event.stopPropagation()
  })
  byId('toMenu').addEventListener('keydown',event=>event.stopPropagation())
  import('./game.js').catch(error=>{
    console.error('Rough Day could not start the course:',error)
    renderRecovery('The course could not load. Finished holes are saved.')
  })
}

function clubhouse(){
  byId('clubhouse').hidden=false
  const quick=byId('playQuick'),best=readQuickBest()
  quick.href=route(quickHoles[0],true,[],'quick')
  quick.title='Holes 4, 9 and 17 · Fixed pins and wind'+(best===null?'':' · Best '+best+' strokes')
  byId('quickDetails').textContent=best===null?'3 holes · Par '+quickPar:'Best '+best+' ('+relative(best-quickPar)+')'
  byId('playFull').href=route(1,true,[],'full')
  byId('playFront').href=route(1,true,[],'front')
  byId('playNine').href=route(10,true,[],'back')
  byId('parTotal').textContent='Par '+total(course.map(h=>h.par))
  byId('ydTotal').textContent=total(course.map(h=>h.yards)).toLocaleString('en-US')+' yd'
  byId('helpButton').onclick=()=>byId('instructions').showModal()
  // Only the clubhouse needs a full-size landscape. Gameplay has its own assets.
  const art=byId('courseArt')
  art.addEventListener('error',()=>{art.src='menu-course.jpg'},{once:true})
  art.src='menu-hero.webp'
  for(const h of course){
    const link=document.createElement('a')
    link.className='holeLink'
    link.href=route(h.number,false)
    link.title=h.tip||h.title
    link.setAttribute('aria-label','Practice hole '+h.number+', '+h.title+', par '+h.par+', '+h.yards+' yards')
    for(const text of [h.number,h.title,h.par,h.yards]){
      const cell=document.createElement('span')
      cell.textContent=text
      link.append(cell)
    }
    byId('holes').append(link)
  }
  const sheet=byId('practiceSheet')
  byId('practiceButton').onclick=()=>{
    sheet.showModal()
    sheet.scrollTop=0
  }
  // Both menus support a game-style arrow selector, while normal Tab
  // order, native links and the tutorial's own keyboard handling remain.
  const choices=[...document.querySelectorAll('.startChoices > *')]
  const practice=[...sheet.querySelectorAll('.holeLink')]
  const hoveredChoice=()=>choices.find(option=>option.matches(':hover'))||choices[0]
  document.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.defaultPrevented||byId('instructions').open)return
    const down=event.key==='ArrowDown'
    if(down||event.key==='ArrowUp'){
      event.preventDefault()
      const list=sheet.open?practice:choices
      const focused=list.indexOf(document.activeElement)
      const index=focused<0&&!sheet.open?choices.indexOf(hoveredChoice()):focused
      const next=index<0?(down?0:list.length-1):(index+(down?1:-1)+list.length)%list.length
      list[next].focus()
    }else if(event.key==='Enter'&&!sheet.open&&document.activeElement===document.body&&!event.repeat){
      event.preventDefault()
      hoveredChoice().click()
    }
  })
  startClubhouseAudio()
}

if(hole)gameView()
else clubhouse()
document.body.classList.remove('loading')
