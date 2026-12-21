import {writeFileSync} from 'node:fs'
const rooms=[], lessons=[]
const subjects=['Интернет-программирование','Базы данных','Математический анализ','Компьютерные сети','Физика','Информатика','Экономика','Машинное обучение']
for(let building=1;building<=3;building++){
  for(let i=0;i<10;i++){
    const number=201+Math.floor(i/4)*100+i%4
    const id=building+'-'+number
    const equipment=['Проектор','Компьютеры','Доска','Микрофон'].filter((_,j)=>[i%4!==1,i%3===0,true,i>=7][j])
    rooms.push({id,building,number,capacity:[32,18,42,24,48,30,36,90,120,60][i],equipment})
    for(let day=1;day<=6;day++) for(let pair=1;pair<=7;pair++){
      const n=(building*31+i*19+day*11+pair*13+i*pair*day)
      if(n%17<9) lessons.push({id,day,pair,subject:subjects[n%8]})
    }
  }
}
writeFileSync('schedule.json',JSON.stringify({rooms,lessons},null,2))
console.log(rooms.length,lessons.length)
