'use strict'
const $=q=>document.querySelector(q), all=q=>Array.from(document.querySelectorAll(q))
const {templates,css,titles,items,tabs,tips}=guide
let timer,hideTip,clearHop,tipIndex=0,current,previous='',entry,bookmarks=[]
const positions = new Map()
const key='zijin-web-v1'
try {const stored=JSON.parse(localStorage.getItem(key)||'[]')
  if(Array.isArray(stored)) bookmarks=stored.filter(id=>items.some(item=>item.id===id))
} catch {}
function navigate(to,replace=false){
  if(replace) history.replaceState(null,'','#'+to)
  else history.pushState(null,'','#'+to)
  render()
}
function render(){
  clearTimeout(timer);clearTimeout(hideTip);clearTimeout(clearHop)
  if($('#lightbox').open)$('#lightbox').close()
  if(current)positions.set(current,window.scrollY)
  previous=current
  current=location.hash.slice(1)||'intro'
  if(!Object.prototype.hasOwnProperty.call(templates,current)||current==='empty')current='home'
  const [page,id]=current.split('/')
  entry=items.find(item=>item.id===id)

  document.body.dataset.page=page
  document.title=(titles[current]?titles[current]+' · ':'')+'紫禁漫游'
  $('#page-css').textContent=css.shared+'\n'+css[page]
  $('meta[name="theme-color"]').content=page==='intro'?'#751c1b':'#faf7f0'
  const tab=tabs.find(t=>t.name===page)
  $('header').hidden=page==='home'||page==='intro'
  $('header strong').textContent=titles[current]||''
  $('main').className=tab?'tabs':''
  $('main').innerHTML=templates[page==='saved'&&!bookmarks.length?'empty':current]
  $('nav').hidden=!tab
  $('nav').innerHTML=tabs.map(t=>'<a href="#'+t.name+'" '+(tab===t?'aria-current="page"':'')+'><img alt="" src="images/icons/'+t.name+(tab===t?'-on':'')+'.png">'+t.title+'</a>').join('')
  if(page==='intro')timer=setTimeout(enter,5000)
  if(page==='home'){
    const slider=$('.slides')
    const dots=all('.dot')
    dots.forEach((d,i)=>{
      d.title='切换到第'+(i+1)+'幅'
      d.onclick=()=>slider.scrollTo({left:slider.clientWidth*i,behavior:'smooth'})
    })
    slider.onscroll=()=>{
      const idx=Math.round(slider.scrollLeft/slider.clientWidth)
      dots.forEach((d,i)=>d.classList.toggle('lit',idx===i))
      $('.cloud').hidden=idx!==0
    }
  }
  if(page==='saved'&&bookmarks.length){
    $('.page>.sub').textContent='已在本机保存 '+bookmarks.length+' 项，最近收藏的排在前面。'
    const rows=all('.summary')
    rows.forEach(row=>row.remove())
    bookmarks.forEach(id=>$('.page').append(rows.find(row=>row.dataset.id===id)))
  }
  if(page==='detail')updateSave()
  if(page==='visit'){
    const date=$('#date')
    date.value=new Date(Date.now()+28800000).toISOString().slice(0,10)
    date.onchange=()=>plan(date.value)
    plan(date.value)
  }
  window.visitorFeatures?.render(page,entry)
  window.scrollTo(0,tab&&!previous?.startsWith('intro')?positions.get(current)||0:0)
}
function enter(){
  clearTimeout(timer)
  const intro=$('.intro')
  if(!intro||intro.classList.contains('leaving'))return
  intro.classList.add('leaving')
  timer=setTimeout(()=>navigate('home',true),280)
}
function plan(date){
  if(!date)return
  const [y,m,d]=date.split('-').map(Number),day=new Date(y,m-1,d).getDay(),peak=m>=4&&m<=10
  $('.date span').textContent=date+'　星期'+'日一二三四五六'[day]
  $('.alert').hidden=day!==1
  const times=all('.time')
  times[1].textContent=peak?'16:00':'15:30'; times[2].textContent=peak?'17:00':'16:30'
  $('.fare').innerHTML=(peak?'旺':'淡')+'季开放日 · 成人大门票 <span>¥'+(peak?60:40)+' / 人</span>'
}
function updateSave(){
  const saved=bookmarks.includes(entry.id)
  $('#save').innerHTML='<img alt="" src="images/icons/saved'+(saved?'-on':'')+'.png">'+(saved?'已收藏':'收藏')
  $('#save').setAttribute('aria-pressed',saved)
}
function talk(){
  clearTimeout(hideTip);clearTimeout(clearHop)
  $('.speech')?.remove()
  const bubble=document.createElement('button')
  bubble.className='speech';bubble.textContent=tips[tipIndex++%tips.length];bubble.onclick=()=>bubble.remove()
  $('.hero').append(bubble)
  $('.cat').classList.add('hop')
  clearHop=setTimeout(()=>$('.cat')?.classList.remove('hop'),490)
  hideTip=setTimeout(()=>bubble.remove(),5400)
}
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]')
  if(link&&!e.metaKey&&!e.ctrlKey){
    e.preventDefault()
    const to=link.hash.slice(1)
    if(to===current){window.scrollTo({top:0,behavior:'smooth'});return}
    navigate(to,link.hasAttribute('data-replace'))
    return
  }
  const btn=e.target.closest('[data-act]')
  if(!btn)return
  const {act,index,value}=btn.dataset
  if(act==='enter')enter()
  if(act==='talk')talk()
  if(act==='filter'){
    all('.option').forEach(v=>v.classList.toggle('active',v===btn))
    all('.piece,.stop').forEach(a=>{a.hidden=value!=='全部'&&items.find(i=>i.id===a.hash.split('/')[1]).category!==value})
  }
  if(act==='save'){
    bookmarks=bookmarks.includes(entry.id)?bookmarks.filter(id=>id!==entry.id):[entry.id,...bookmarks]
    try{localStorage.setItem(key,JSON.stringify(bookmarks))}catch{}
    updateSave()
  }
  if(act==='selectPoint'){
    const active=btn.classList.contains('marked')||btn.classList.contains('selected')
    all('[data-index]').forEach(b=>b.classList.toggle(b.classList.contains('hotspot')?'marked':'selected',!active&&b.dataset.index===index))
    $('.finding')?.remove()
    if(!active){
      const p=document.createElement('div');p.className='finding';p.textContent=entry.points[index].text
      $('.inspect').append(p)
    }
  }
  if(act==='preview'){
    const pic=$('dialog img')
    pic.src=entry.image;pic.alt=entry.name;pic.classList.remove('large')
    $('dialog').showModal()
  }
})
$('dialog button').onclick=()=>$('dialog').close()
$('dialog img').onclick=event=>event.target.classList.toggle('large')
$('#back').onclick=()=>previous&&history.length>1?history.back():navigate('home',true)
history.scrollRestoration='manual'
window.addEventListener('popstate',render)
render()

