'use strict'
const {createElement:h,useState,useEffect}=React
const days=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота']
const times=['08:30–10:00','10:10–11:40','11:50–13:20','13:50–15:20','15:30–17:00','17:10–18:40','18:50–20:20']
const gear=['Проектор','Компьютеры','Доска','Микрофон']
const initial={day:3,pair:3,building:0,capacity:'',equipment:[]}
const example='Свободная аудитория в среду на 3 паре на 30 мест'
const paths={
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6',
  grid:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M9 10v11m6-11v11M3 15h18',
  save:'M6 3h12v18l-6-4-6 4z',
  star:'M10 3Q10 12 2 13Q10 13 10 22Q11 13 19 13Q11 12 10 3ZM19 2v6m-3-3h6',
  users:'M14 21v-2a6 5 0 0 0-12 0v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4q6 3 0 7m1 4q5 1 5 6',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  back:'M20 12H4m6-6-6 6 6 6',
  building:'M3 21h18M5 21V4h10v17m0-12h5v12M8 8h1m2 0h1M8 12h1m2 0h1M9 21v-5h2v5'
}
function icon(name,fill=false){
  return h('svg',{width:19,height:19,viewBox:'0 0 24 24',fill:fill?'currentColor':'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:paths[name]}))
}
function campus(){
  return h('svg',{className:'campus',viewBox:'0 0 360 170','aria-hidden':true},
    h('circle',{cx:216,cy:103,r:90,fill:'#c6cffd'}),
    h('path',{fill:'#a6b6f9',d:'M23 170V96L140 69v101M250 170V55l95 26v89'}),
    h('path',{fill:'#6278de',d:'M23 96l62 11v63H23M250 55l-45 21v94h45'}),
    h('path',{fill:'#f9faff',d:'M85 170V71l102-42 101 42v99'}),
    h('path',{fill:'#415ccd',d:'M74 75l113-50 112 50v7H74zM81 91h210v6H81zM79 158h215v12H79z'}),
    h('circle',{cx:187,cy:58,r:12,fill:'#e5eaff'}),
    h('path',{stroke:'#415ccd',strokeWidth:2,fill:'none',d:'M187 49v9l6 3'}),
    ...Array.from({length:6},(_,i)=>h('rect',{key:i,x:99+i*31,y:100,width:19,height:56,fill:'#8196ed'})),
    ...[34,54,300,322].map(x=>h('path',{key:x,d:'M'+x+' 114v12m0 9v12',stroke:'#edf1ff',strokeWidth:10})),
    h('path',{fill:'#3953bc',d:'M0 170q8-30 30-19 8-63 30-7 32-18 40 26M270 170q5-34 25-16 17-70 34-6 23-8 31 22'}),
    h('path',{stroke:'#667ee0',strokeWidth:2,fill:'none',d:'M57 44q8-2 14 5 5-9 13-9M103 24q6-1 10 4 5-7 12-6'}))
}
async function api(url,options={}){
  const ctrl=new AbortController()
  const timer=setTimeout(()=>ctrl.abort(),8000)
  try{
    const response=await fetch('/api/'+url,{...options,signal:ctrl.signal})
    const data=await response.json()
    if(!response.ok)throw Error(data.error||'Ошибка запроса')
    return data
  }catch(e){
    if(e.name==='AbortError')throw Error('Сервер долго отвечает. Попробуйте ещё раз.')
    if(e instanceof TypeError)throw Error('Нет связи с сервером.')
    throw e
  }finally{clearTimeout(timer)}
}
function App(){
  const [data,setData]=useState(null), [ids,setIds]=useState([])
  const [page,go]=useState('search'), [f,set]=useState(initial)
  const [text,write]=useState(''), [message,say]=useState(''), [busy,wait]=useState(false)
  const [result,show]=useState(null), [error,fail]=useState(''), [saving,lock]=useState(false)
  const [origin,remember]=useState('search')
  useEffect(()=>{
    Promise.all([api('schedule'),api('favorites')]).then(([d,i])=>{setData(d);setIds(i)}).catch(e=>fail(e.message))
  },[])
  useEffect(()=>{
    let active=true
    const params=new URLSearchParams({day:f.day,pair:f.pair,building:f.building,capacity:f.capacity})
    f.equipment.forEach(v=>params.append('equipment',v))
    show(null);fail('')
    api('search?'+params).then(v=>{if(active)show(v)}).catch(e=>{if(active)fail(e.message)})
    return ()=>{active=false}
  },[f])
  useEffect(()=>{window.scrollTo(0,0)},[page])
  async function interpret(e){
    e.preventDefault()
    wait(true);say('')
    try{
      const filters=await api('parse',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})})
      set({...initial,day:f.day,pair:f.pair,...filters})
      say('Распознано · '+[filters.day&&days[filters.day-1],filters.pair&&filters.pair+' пара',filters.building&&'корпус '+filters.building,filters.capacity&&'от '+filters.capacity+' мест',...filters.equipment||[]].filter(Boolean).join(' · '))
    }catch(e){say(e.message)}finally{wait(false)}
  }
  async function toggle(id){
    lock(true)
    try{setIds(await api('favorites/'+id,{method:ids.includes(id)?'DELETE':'PUT'}))}
    catch(e){fail(e.message)}finally{lock(false)}
  }
  if(!data)return h('main',null,error||'Загружаем расписание…')
  const lesson=(id,d,p)=>data.lessons.find(l=>l.id===id&&l.day===d&&l.pair===p)
  const rooms=data.rooms.filter(r=>(!f.building||r.building===f.building)&&r.capacity>=Number(f.capacity)&&f.equipment.every(v=>r.equipment.includes(v)))
  const room=data.rooms.find(r=>r.id===page)
  const change=part=>{set({...f,...part});say('')}
  const open=id=>{remember(page);go(id)}
  function bookmark(id){
    const saved=ids.includes(id)
    return h('button',{className:'bookmark '+(saved?'selected':''),disabled:saving,onClick:()=>toggle(id),title:saved?'Убрать из избранного':'В избранное','aria-pressed':saved},icon('save',saved))
  }
  function select(label,key,options,offset=1){
    return h('label',null,label,h('select',{value:f[key],onChange:e=>change({[key]:Number(e.target.value)})},
      options.map((v,i)=>h('option',{key:i,value:i+offset},v))))
  }
  const filters=h('section',{className:'filters'},
    h('div',{className:'fields'},
      select('День недели','day',days),
      select('Пара','pair',times.map((t,i)=>i+1+' · '+t)),
      select('Корпус','building',['Все корпуса','Корпус 1','Корпус 2','Корпус 3'],0),
      h('label',null,'Минимум мест',h('input',{type:'number',min:1,max:500,placeholder:'Любое',value:f.capacity,onChange:e=>change({capacity:e.target.value})}))),
    h('div',{className:'chips'},gear.map(g=>{
      const on=f.equipment.includes(g)
      return h('button',{key:g,'aria-pressed':on,className:on?'chosen':'',onClick:()=>change({equipment:on?f.equipment.filter(v=>v!==g):[...f.equipment,g]})},on?'✓ '+g:g)
    }),h('button',{className:'reset',onClick:()=>{set(initial);write('');say('')}},'Сбросить')))
  function cards(list){
    if(!list)return h('p',null,error?'Поиск приостановлен':'Ищем аудитории…')
    if(!list.length)return h('section',{className:'empty'},page==='save'?'Нажмите на закладку в карточке аудитории.':'Ничего не найдено. Выберите другую пару или уберите часть фильтров.',
      h('button',{className:'primary',onClick:()=>{if(page!=='save'){set(initial);say('');write('')}go('search')}},page==='save'?'Перейти к поиску':'Сбросить фильтры'))
    return h('div',{className:'cards'},list.map(r=>{
      const taken=lesson(r.id,f.day,f.pair)
      return h('article',{key:r.id},h('div',{className:'line'},h('span',{className:taken?'taken':'free'},taken?'Занята':'Свободна'),bookmark(r.id)),
        h('button',{className:'title',onClick:()=>open(r.id)},'Аудитория '+r.number),
        h('div',{className:'meta'},icon('building'),'Корпус '+r.building,icon('users'),r.capacity+' мест'),
        h('div',{className:'tags'},r.equipment.map(v=>h('span',{key:v},v))),
        h('button',{className:'link',onClick:()=>open(r.id)},'Расписание',icon('arrow')))
    }))
  }
  function table(r){
    const rows=r?days:rooms
    if(!rows.length)return h('p',null,'Нет аудиторий с такими параметрами.')
    return h('div',{className:'scroll'},h('table',null,
      h('thead',null,h('tr',null,h('th',null,r?'День':'Корпус · Ауд.'),times.map((t,i)=>h('th',{key:i},i+1+' пара',h('small',null,t))))),
      h('tbody',null,rows.map((row,i)=>{
        const id=r?r.id:row.id,d=r?i+1:f.day
        return h('tr',{key:i},h('th',null,r?row:h('button',{className:'reset',onClick:()=>open(id)},row.building+' · '+row.number)),
          times.map((_,j)=>{
            const item=lesson(id,d,j+1)
            return h('td',{key:j,className:f.day===d&&f.pair===j+1?'focus':''},
              h('button',{title:item?.subject||'Показать свободные аудитории',className:item?'taken':'free',onClick:()=>{
                if(item&&!r){change({day:d,pair:j+1});open(id)}
                else if(!item){change({day:d,pair:j+1,...(r?{building:r.building,capacity:'',equipment:[]}: {})});go('search')}
              }},item?(r?item.subject:'Занята'):'Свободна'))
          }))
      }))))
  }
  function chart(){
    if(!rooms.length)return null
    return h('section',{className:'chart'},h('strong',null,'Свободно по парам · из '+rooms.length),
      h('div',null,times.map((time,i)=>{
        const n=rooms.filter(r=>!lesson(r.id,f.day,i+1)).length
        const height=n/rooms.length*78
        return h('button',{key:i,onClick:()=>change({pair:i+1}),title:time,'aria-pressed':f.pair===i+1},
          n,h('svg',{viewBox:'0 0 56 80',preserveAspectRatio:'none','aria-hidden':true},
            h('rect',{x:0,y:80-height,width:56,height,rx:4})),(i+1)+' п.')
      })))
  }
  const period=days[f.day-1]+' · '+f.pair+' пара · '+times[f.pair-1]
  return h(React.Fragment,null,
    h('header',null,h('div',{className:'bar'},
      h('button',{className:'brand',onClick:()=>go('search')},h('i'),'Окно'),
      h('nav',null,[['search','Поиск'],['grid','Расписание'],['save','Избранное']].map(([key,title])=>
        h('button',{className:page===key?'active':'',key,onClick:()=>go(key)},icon(key),title))),
      h('span',{className:'demo'},'РЭУ · Демо'))),
    h('main',null,error&&h('p',{role:'alert'},error),
      page==='search'&&h(React.Fragment,null,
        h('section',{className:'hero'},campus(),h('h1',null,'Найти свободную аудиторию'),
          h('form',{onSubmit:interpret},icon('star'),h('input',{'aria-label':'Запрос на русском языке',required:true,maxLength:200,value:text,placeholder:example,onChange:e=>{write(e.target.value);say('')}}),
            h('button',{className:'primary',disabled:busy},busy?'Разбираем…':'Найти',icon('search'))),
          h('div',{className:'hint',role:'status'},message||h('button',{onClick:()=>write(example)},'Попробовать пример ↗'))),
        filters,h('div',{className:'heading'},h('h2',null,'Свободные аудитории ',h('b',null,result?.length)),h('span',null,period)),cards(result)),
      page==='grid'&&h(React.Fragment,null,h('h1',null,'Расписание'),filters,h('h2',null,days[f.day-1]),chart(),h('p',null,'Выберите свободную пару для поиска или занятую для просмотра расписания аудитории.'),table()),
      page==='save'&&h(React.Fragment,null,h('h1',null,'Избранное'),h('p',null,period),cards(data.rooms.filter(r=>ids.includes(r.id)))),
      room&&h(React.Fragment,null,h('button',{className:'link',onClick:()=>go(origin)},icon('back'),'Назад'),
        h('div',{className:'line'},h('h1',null,'Аудитория '+room.number),bookmark(room.id)),
        h('p',null,['Корпус '+room.building,room.capacity+' мест',...room.equipment].join(' · ')),
        h('h2',null,'Занятость за неделю'),table(room)),
      h('footer',null,'РЭУ им. Г. В. Плеханова · ВШКМиС · Учебный проект',h('span',null,'Синтетическое расписание · Время московское'))))
}
ReactDOM.render(h(App),document.getElementById('root'))
