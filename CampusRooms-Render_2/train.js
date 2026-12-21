import {features,forward} from './model.js'
import {writeFileSync} from 'node:fs'
let seed=123
const random=()=> (seed=seed*16807%2147483647)/2147483647
const vector=()=>Array.from({length:32},()=>random()*.4-.2)
const net={labels:[],input:{},bias:vector(),output:[]}
const samples=[]
function add(label,wordList){
  if(!net.labels.includes(label)){net.labels.push(label);net.output.push(vector())}
  for(const phrase of wordList.split('|')){
    const words=phrase.split(' ')
    const keys=features(words,words.includes('3')?words.indexOf('3'):0)
    for(const k of keys)net.input[k]??=vector()
    samples.push([keys,net.labels.indexOf(label)])
  }
}
;['понедельник|пн|понедельника','вторник|вт|вторника','среда|среду|ср|среды','четверг|чт|четверга','пятница|пятницу|пт|пятницы','суббота|субботу|сб|субботы'].forEach((w,i)=>add('day:'+(i+1),w))
add('equipment:Проектор','проектор|проектором|проектора|проекцией|проекционное')
add('equipment:Компьютеры','компьютеры|компьютерами|компьютерный|компьютерная|пк|ноутбуками|компы|компами')
add('equipment:Доска','доска|доской|доску')
add('equipment:Микрофон','микрофон|микрофоном|микрофоны')
add('none','в|на|для|аудитория|с|нужна|пара|пару|паре|корпус|корпусе|человек|мест|свободная|найди|хочу|зал|где|есть|и|класс|людей|подбери|студентов|кабинет|покажи|надо|группы|3|в 3|номер 3')
for(const word of ['паре','пару','пара','пары','п'])add('pair','на 3 '+word+'|3 '+word+'|в 3 '+word)
add('pair','пара 3|пару 3|паре 3|пара 3 на|пара 3 корпус|пара 3 в')
add('building','корпус 3|корпусе 3|корп 3|к 3|в 3 корпусе|3 корпус|3 корпусе|корпус 3 на|корпус 3 в|корпус 3 пара|корпус 3 с')
for(const w of ['мест','места','человек','человека','чел','студентов','студента','людей','участников','персон','слушателей'])add('capacity','на 3 '+w+'|3 '+w+'|для 3 '+w)
add('capacity','от 3|на 3|вместимость 3|минимум 3|для 3|на 3 с')
for(const left of ['пара','паре','корпус','корпусе']){
  add('capacity',left+' 3 мест|'+left+' 3 человек|'+left+' 3 студентов')
}
for(let epoch=0;epoch<240;epoch++){
  for(let i=samples.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[samples[i],samples[j]]=[samples[j],samples[i]]
  }
  for(const [keys,y] of samples){
    const {h,p}=forward(net,keys)
    const grad=h.map(()=>0)
    net.output.forEach((row,k)=>{
      const delta=.065*((k===y?1:0)-p[k])
      row.forEach((v,j)=>{grad[j]+=delta*v;row[j]+=delta*h[j]})
    })
    grad.forEach((g,j)=>{
      const d=g*(1-h[j]**2)
      net.bias[j]+=d
      for(const key of keys)net.input[key][j]+=d
    })
  }
}
writeFileSync('weights.json',JSON.stringify(net,(_,v)=>typeof v==='number'?+v.toFixed(7):v))
