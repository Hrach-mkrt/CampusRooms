import http from 'node:http'
import {readFileSync,existsSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {parse} from './model.js'

const data=JSON.parse(readFileSync('schedule.json'))
const {rooms,lessons}=data
const occupied=new Set(lessons.map(l=>[l.id,l.day,l.pair].join('/')))
const equipment=new Set(rooms.flatMap(r=>r.equipment))
const limits=new Map()
let net
try{net=JSON.parse(readFileSync('weights.json'))}catch{console.warn('Модель недоступна')}
const folder=process.env.DATA_DIR||'data'
mkdirSync(folder,{recursive:true})
const file=folder+'/favorites.json'
const favorites=existsSync(file)?JSON.parse(readFileSync(file)):{}
const assets={'/':'index.html','/app.js':'app.js','/style.css':'style.css'}
for(const name of ['react','react-dom']){
  const path='node_modules/'+name+'/umd/'+name+'.production.min.js'
  assets['/'+name+'.js']=existsSync(path)?'../'+path:'vendor/'+name+'.js'
}
export function search(q){
  const values={}
  for(const [key,max] of Object.entries({day:6,pair:7,building:3,capacity:500})){
    const n=Number(q.get(key)||0)
    if(!Number.isInteger(n)||n<(key==='pair'||key==='day'?1:0)||n>max)throw Error('Проверьте параметры поиска.')
    values[key]=n
  }
  const {day,pair,building,capacity}=values
  const required=q.getAll('equipment')
  if(required.some(v=>!equipment.has(v)))throw Error('Неизвестное оборудование.')
  return rooms.filter(r=>(!building||r.building===building)&&r.capacity>=capacity&&
    required.every(v=>r.equipment.includes(v))&&!occupied.has([r.id,day,pair].join('/')))
    .sort((a,b)=>a.capacity-b.capacity||a.id.localeCompare(b.id))
}
export function createServer(){
  return http.createServer(async(req,res)=>{
    const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value))}
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
    try{
      const {pathname,searchParams}=new URL(req.url,'http://localhost')
      const method=req.method
      if(method==='GET'&&pathname==='/api/health')return send(200,{ok:true,model:Boolean(net),rooms:rooms.length})
      if(method==='GET'&&Object.hasOwn(assets,pathname)){
        res.setHeader('Content-Type',pathname.endsWith('.js')?'text/javascript':pathname.endsWith('.css')?'text/css':'text/html; charset=utf-8')
        return res.end(readFileSync('public/'+assets[pathname]))
      }
      if(method==='GET'&&pathname==='/api/schedule')return send(200,data)
      if(method==='GET'&&pathname==='/api/search'){
        try{return send(200,search(searchParams))}catch(e){return send(400,{error:e.message})}
      }
      if(method==='POST'&&pathname==='/api/parse'){
        const now=Date.now()
        for(const [ip,item] of limits)if(item.until<=now)limits.delete(ip)
        const ip=process.env.TRUST_PROXY==='1'?req.headers['x-real-ip']||req.socket.remoteAddress:req.socket.remoteAddress
        if(!limits.has(ip))limits.set(ip,{count:0,until:now+60000})
        if(++limits.get(ip).count>20)return send(429,{error:'Лимит запросов. Повторите через минуту.'})
        if(!net)return send(503,{error:'Модель недоступна. Выберите фильтры вручную.'})
        let body=''
        req.setEncoding('utf8')
        for await(const chunk of req){body+=chunk;if(body.length>1024)return send(413,{error:'Слишком большой запрос.'})}
        let text
        try{text=JSON.parse(body)?.text}catch{}
        if(typeof text!=='string'||!text.trim()||text.length>200)return send(400,{error:'Введите от 1 до 200 символов.'})
        if(/воскресен|(?:^|\s)(вс|без|кроме|завтра|сегодня|послезавтра|не)(?:\s|$)/i.test(text))
          return send(422,{error:'Укажите день с понедельника по субботу и нужное оборудование без отрицаний.'})
        try{return send(200,parse(net,text))}catch(e){return send(422,{error:e instanceof TypeError?'Ошибка модели. Используйте ручной поиск.':e.message})}
      }
      if(pathname.startsWith('/api/favorites')){
        let sid=req.headers.cookie?.match(/(?:^|; *)campus=([a-f0-9-]{36})(?:;|$)/)?.[1]
        if(!sid){
          sid=randomUUID()
          res.setHeader('Set-Cookie','campus='+sid+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000'+(process.env.SECURE_COOKIE==='1'?'; Secure':''))
        }
        // После перезапуска на бесплатном хостинге восстанавливаем из cookie
        // только существующие номера комнат. Персональных данных здесь нет.
        const backup=req.headers.cookie?.match(/(?:^|; *)rooms=([0-9,-]*)(?:;|$)/)?.[1]||''
        const ids=new Set(favorites[sid]??backup.split(',').filter(id=>rooms.some(r=>r.id===id)))
        if(method==='GET'&&pathname==='/api/favorites')return send(200,[...ids])
        const id=pathname.match(/^\/api\/favorites\/([0-9-]+)$/)?.[1]
        if(['PUT','DELETE'].includes(method)&&rooms.some(r=>r.id===id)){
          if(method==='PUT')ids.add(id)
          else ids.delete(id)
          const next={...favorites,[sid]:[...ids]}
          if(!ids.size)delete next[sid]
          writeFileSync(file+'.tmp',JSON.stringify(next))
          renameSync(file+'.tmp',file)
          if(ids.size)favorites[sid]=[...ids]
          else delete favorites[sid]
          const attrs='; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000'+(process.env.SECURE_COOKIE==='1'?'; Secure':'')
          res.setHeader('Set-Cookie',['campus='+sid+attrs,'rooms='+[...ids].join(',')+attrs])
          return send(200,[...ids])
        }
      }
      send(404,{error:'Ресурс не найден.'})
    }catch(e){console.error(e);send(500,{error:'Ошибка сервера.'})}
  })
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||3000)
  createServer().listen(port,process.env.HOST||'127.0.0.1',()=>console.log('http://localhost:'+port))
}

