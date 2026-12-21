// Nginx принимает внешний трафик. Node.js доступен только внутри контейнера.
import {spawn,spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from './server.js'

const port=Number(process.env.PORT||10000)
if(!Number.isInteger(port)||port<1024||port>65535||port===3000)throw Error('Invalid PORT')
const render=process.env.RENDER==='true'
const conf=readFileSync('nginx.conf','utf8')
  .replace('__PORT__',String(port))
  .replace('__CLIENT_IP__',()=>render?'$http_cf_connecting_ip':'$remote_addr')
const path='/tmp/campus.conf'
writeFileSync(path,conf)
const args=['-e','stderr','-c',path]
if(process.argv.includes('--check')){
  const result=spawnSync('nginx',[...args,'-t'],{stdio:'inherit'})
  process.exit(result.status??1)
}
process.env.TRUST_PROXY='1'
if(render)process.env.SECURE_COOKIE='1'
const app=createServer()
app.listen(3000,'127.0.0.1',()=>{
  const nginx=spawn('nginx',[...args,'-g','daemon off;'],{stdio:'inherit'})
  let stopping=false
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{
    stopping=true
    nginx.kill('SIGQUIT')
  })
  nginx.on('exit',code=>{
    process.exitCode=stopping?0:code||1
    app.close()
  })
  console.log('Nginx :'+port+' -> Node.js 127.0.0.1:3000')
})
