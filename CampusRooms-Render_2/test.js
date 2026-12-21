import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Readable} from 'node:stream'
process.env.DATA_DIR=mkdtempSync(join(tmpdir(),'rooms-'))
const {createServer,search}=await import('./server.js')
const server=createServer()
function request(method,url,body,cookie=''){
  return new Promise(resolve=>{
    const stream=Readable.from([JSON.stringify(body||{})])
    Object.assign(stream,{method,url,headers:{cookie},socket:{remoteAddress:'demo'}})
    const headers={}
    server.emit('request',stream,{
      setHeader(k,v){headers[k]=v},writeHead(status){this.status=status},
      end(value){resolve({status:this.status,data:JSON.parse(value),cookie:[headers['Set-Cookie']].flat()[0]?.split(';')[0]})}
    })
  })
}
const examples=[
 ['Свободная аудитория в среду на 3 паре на 30 мест',{day:3,pair:3,capacity:30}],
 ['Компьютерный класс во вторник на 2 пару',{equipment:['Компьютеры'],day:2,pair:2}],
 ['В пятницу в 1 корпусе с проектором',{day:5,building:1,equipment:['Проектор']}],
 ['Чт 4 пара 40 мест',{day:4,pair:4,capacity:40}],
 ['Нужен зал в субботу для 60 человек с микрофоном',{day:6,capacity:60,equipment:['Микрофон']}],
 ['В понедельник на 1-й паре с доской',{day:1,pair:1,equipment:['Доска']}],
 ['Корпус 2 на 6 пару в среду',{building:2,pair:6,day:3}],
 ['Пт 7 пара с компьютерами и проектором',{day:5,pair:7,equipment:['Компьютеры','Проектор']}],
 ['На 25 студентов во вторник в 3 корпусе',{capacity:25,day:2,building:3}],
 ['В четверг на 5 паре с проектором на 42 места',{day:4,pair:5,equipment:['Проектор'],capacity:42}],
 ['В среду на третьей паре в первом корпусе',{day:3,pair:3,building:1}],
 ['Во вторник во втором корпусе на первую пару',{day:2,building:2,pair:1}]
]
for(const [text,expected] of examples)test(text,async()=>{
  const r=await request('POST','/api/parse',{text})
  assert.deepEqual(r.data,expected)
})
test('Свободные слоты совпадают с исходным JSON для всей недели',()=>{
  const {rooms,lessons}=JSON.parse(readFileSync('schedule.json'))
  assert.equal(new Set(lessons.map(l=>[l.id,l.day,l.pair].join('/'))).size,lessons.length)
  for(let day=1;day<=6;day++)for(let pair=1;pair<=7;pair++){
    const result=search(new URLSearchParams({day,pair}))
    for(const room of rooms)assert.equal(result.some(r=>r.id===room.id),!lessons.some(l=>l.id===room.id&&l.day===day&&l.pair===pair))
  }
})
test('Корпус, вместимость, два вида оборудования',()=>{
  const results=search(new URLSearchParams('day=3&pair=3&building=2&capacity=30&equipment=Проектор&equipment=Компьютеры'))
  assert.ok(results.length)
  for(const r of results)assert.ok(r.building===2&&r.capacity>=30&&r.equipment.includes('Проектор')&&r.equipment.includes('Компьютеры'))
})
test('Добавление и удаление, изоляция избранного',async()=>{
  const {cookie}=await request('GET','/api/favorites')
  const call=(method,path='')=>request(method,'/api/favorites'+path,null,cookie)
  assert.deepEqual((await call('PUT','/1-201')).data,['1-201'])
  assert.deepEqual((await call('GET')).data,['1-201'])
  assert.deepEqual((await request('GET','/api/favorites')).data,[])
  assert.deepEqual((await call('DELETE','/1-201')).data,[])
})
test('Ошибки и ограничение запросов',async()=>{
  assert.equal((await request('GET','/api/search?day=7&pair=2')).status,400)
  const ask=text=>request('POST','/api/parse',{text})
  assert.equal((await ask('x'.repeat(201))).status,400)
  assert.equal((await ask('что-нибудь')).status,422)
  for(let i=0;i<20;i++)await ask('среда')
  assert.equal((await ask('среда')).status,429)
})

