// Запуск: node smoke.mjs https://имя.onrender.com
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
process.env.DATA_DIR=mkdtempSync(join(tmpdir(),'campus-check-'))
const {createServer}=await import('./server.js')
const app=process.argv[2]?null:createServer()
if(app)await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
const base=process.argv[2]||'http://127.0.0.1:'+app.address().port
let jar={}
async function api(url,method='GET',text){
  const cookie=Object.entries(jar).map(([k,v])=>k+'='+v).join('; ')
  const res=await fetch(base+'/api/'+url,{method,headers:{cookie,'Content-Type':'application/json'},
    body:text?JSON.stringify({text}):undefined,signal:AbortSignal.timeout(90000)})
  if(!app)assert.equal(res.headers.get('x-campus-proxy'),'nginx')
  assert.equal(res.status,200,url)
  for(const line of res.headers.getSetCookie()){
    const [key,value]=line.split(';')[0].split('=')
    jar[key]=value
  }
  return res.json()
}
try{
  assert.equal((await api('health')).ok,true)
  assert.equal((await api('schedule')).lessons.length,684)
  const f=await api('parse','POST','Свободная аудитория в среду на 3 паре на 30 мест')
  assert.deepEqual(f,{day:3,pair:3,capacity:30})
  const rooms=await api('search?'+new URLSearchParams(f))
  assert.equal(rooms.length,12)
  await api('favorites')
  const id=rooms[0].id
  assert.deepEqual(await api('favorites/'+id,'PUT'),[id])
  assert.deepEqual(await api('favorites'),[id])
  const backup=jar.rooms
  await api('favorites/'+id,'DELETE')
  jar={}
  assert.deepEqual(await api('favorites'),[])
  jar.rooms=backup
  assert.deepEqual(await api('favorites'),[id])
  assert.deepEqual(await api('favorites/'+id,'DELETE'),[])
  console.log('OK: HTTP, AI, schedule, 12 rooms, favorites and recovery',app?'Node.js':'Nginx + Node.js')
}finally{app?.close()}
