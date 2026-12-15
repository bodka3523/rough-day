import {clubs, plan, resistance} from './course.js'
import {shortNames} from './bag.js'

// The native select remains authoritative for shots, auto-selection and Q/E.
// Only replace its visible control once the enhanced UI's styles are available.
export function installClubPicker(select,ground){
 const sheet=document.createElement('link')
 sheet.rel='stylesheet'
 sheet.href=new URL('./club-picker.css',import.meta.url).href
 let sync=()=>{}
 sheet.onload=()=>{
  const label=select.closest('label')
  const trigger=document.createElement('button')
  trigger.type='button'
  trigger.id='openBag'
  trigger.setAttribute('aria-haspopup','dialog')
  trigger.setAttribute('aria-controls','bagPicker')
  trigger.setAttribute('aria-expanded','false')
  trigger.append(label.querySelector('small'),label.querySelector('b'))
  select.tabIndex=-1
  select.setAttribute('aria-hidden','true')
  label.replaceWith(trigger)
  document.body.append(select)

  const dialog=document.createElement('dialog')
  dialog.id='bagPicker'
  dialog.setAttribute('aria-labelledby','bagTitle')
  dialog.innerHTML=`
   <div class="bagTop"><h2 id="bagTitle">Your bag</h2><span></span>
    <button type="button" aria-label="Close bag">×</button></div>
   <p>Full carry in still air · Putter shows flat roll</p>
   <div class="bagGroups"></div>
   <div class="bagNote">Changing clubs keeps your aim and target distance.</div>`
  document.body.append(dialog)
  const groups=['Woods & hybrids','Irons','Short game'].map(title=>{
   const group=document.createElement('div')
   group.innerHTML='<h3>'+title+'</h3>'
   dialog.querySelector('.bagGroups').append(group)
   return group
  })
  const dismiss=(pointer=false)=>{
   dialog.close()
   trigger.setAttribute('aria-expanded','false')
   if(pointer)trigger.blur()
   else trigger.focus({preventScroll:true})
  }
  const options=Array.from(select.options,({value:name})=>{
   const btn=document.createElement('button')
   btn.type='button'
   btn.value=name
   const putt=name==='Putter'
   const stock=putt?clubs[name]*3+' ft':clubs[name]+' yd'
   btn.innerHTML='<span>'+shortNames[name]+'</span><strong>'+name+'</strong><em>'+stock+'</em><small></small>'
   groups[/Iron/.test(name)?1:putt||/wedge/.test(name)?2:0].append(btn)
   btn.onclick=e=>{
    if(!select.disabled&&!btn.disabled&&select.value!==name){
     select.value=name
     select.dispatchEvent(new Event('change',{bubbles:true}))
    }
    dismiss(e.detail>0)
   }
   return btn
  })
  sync=()=>{
   trigger.disabled=select.disabled
   trigger.title=ground()==='Green'?'Putter only on the green':'Choose club'
   trigger.setAttribute('aria-label',ground()==='Green'?trigger.title:'Choose club: '+select.value)
   if(select.disabled&&dialog.open)dismiss()
  }
  sync()
  trigger.onclick=()=>{
   if(select.disabled||dialog.open)return
   const lie=ground()
   dialog.querySelector('.bagTop span').textContent=lie
   dialog.querySelector('.bagNote').textContent=lie==='Green'?'Putter only on the green':'Changing clubs keeps your aim and target distance.'
   for(const [index,btn] of options.entries()){
    btn.disabled=select.options[index].disabled
    const name=btn.value,putt=name==='Putter'
    const {d}=plan(name,1,0,{x:0,z:0},lie)
    const range=putt?d*1.05/resistance(lie):d
    btn.querySelector('small').textContent=range<clubs[name]-.01?
     'Here: '+Math.round(putt?range*3:range)+(putt?' ft':' yd'):''
    btn.setAttribute('aria-pressed',name===select.value)
    btn.autofocus=name===select.value
   }
   trigger.setAttribute('aria-expanded','true')
   dialog.showModal()
   options[select.selectedIndex].focus()
  }
  dialog.querySelector('.bagTop button').onclick=e=>dismiss(e.detail>0)
  dialog.oncancel=e=>{e.preventDefault();dismiss()}
  dialog.onclick=e=>{
   if(e.target!==dialog)return
   const r=dialog.getBoundingClientRect()
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss(true)
  }
  dialog.onkeydown=e=>{
   // Block course shortcuts even when focus is on the close button.
   e.stopPropagation()
   if(e.key==='Escape'){e.preventDefault();dismiss();return}
   const i=options.indexOf(e.target)
   if(i<0)return
   const group=e.target.parentElement
   const delta={ArrowUp:-1,ArrowDown:1,q:-1,e:1}[e.key]
   let next
   if(delta)next=options[(i+delta+options.length)%options.length]
   if(e.key==='Home')next=options[0]
   if(e.key==='End')next=options.at(-1)
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    const column=groups[(groups.indexOf(group)+(e.key==='ArrowLeft'?2:1))%3]
    const row=Array.from(group.children).indexOf(e.target)
    next=column.children[Math.min(row,column.children.length-1)]
   }
   if(next){e.preventDefault();if(!next.disabled)next.focus()}
  }
 }
 document.head.append(sheet)
 return ()=>sync()
}
