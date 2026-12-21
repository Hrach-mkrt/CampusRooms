// Сеть классифицирует слова по контексту. Числа извлекаются без округления.
export function features(words,i){
  const token=j=>words[j]?.replace(/^\d+$/, '#')||'_'
  const w=token(i)
  const result=['w:'+w,'stem:'+w.slice(0,5)]
  if(w==='#') result.push('left:'+token(i-1),'right:'+token(i+1),'next:'+token(i+1).slice(0,3))
  return result
}
export function forward(net,keys){
  const hidden=net.bias.slice()
  for(const key of keys) net.input[key]?.forEach((v,j)=>hidden[j]+=v)
  const h=hidden.map(Math.tanh)
  const logits=net.output.map(row=>row.reduce((s,v,j)=>s+v*h[j],0))
  const exp=logits.map(x=>Math.exp(x-Math.max(...logits)))
  const sum=exp.reduce((a,b)=>a+b)
  return {h,p:exp.map(v=>v/sum)}
}
function ordinal(word){
  const roots=['перв','втор','трет','четверт','пят','шест','седьм']
  const index=roots.findIndex(root=>word.startsWith(root)&&/^(ая|ый|ой|ом|ую|ей|ьей|ье|ья|ью|ий|ьем|ого)$/.test(word.slice(root.length)))
  return index===-1?word:String(index+1)
}
export function parse(net,text){
  const words=text.toLowerCase().replaceAll('ё','е').replace(/(\d+)-?(?:й|я|ю|ую|ой|ом|ая|ей|ьей|ье|е)(?![а-я])/g,'$1').match(/[а-яa-z]+|\d+/g)||[]
  for(let i=0;i<words.length;i++)words[i]=ordinal(words[i])
  const filters={}
  for(const [i,w] of words.entries()){
    const {p}=forward(net,features(words,i))
    const score=Math.max(...p)
    if(score<0.7)continue
    const [field,value]=net.labels[p.indexOf(score)].split(':')
    if(field==='none')continue
    if(field==='equipment'){
      filters.equipment??=[]
      if(!filters.equipment.includes(value))filters.equipment.push(value)
    }else{
      const n=Number(value||w)
      if(!Number.isInteger(n)||n<1||n>({day:6,pair:7,building:3,capacity:500}[field]))throw Error('Проверьте номер корпуса, пары и количество мест.')
      if(filters[field]&&filters[field]!==n)throw Error('Укажите одно значение для каждого фильтра.')
      filters[field]=n
    }
  }
  if(!Object.keys(filters).length)throw Error('Не удалось выделить фильтры. Укажите день, пару или число мест.')
  return filters
}

