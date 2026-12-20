// Dependency-free local preview. Only public files are served. No credentials or cloud account needed.
import './build.mjs'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
import {handle} from './netlify/functions/evaluate.mjs'
const root=resolve('dist')
const types={'.html':'text/html; charset=utf-8','.woff2':'font/woff2','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.xml':'application/xml','.txt':'text/plain'}
const port=Number(process.env.PORT||8888)
const base='http://127.0.0.1:'+port
const server=createServer(async(req,res)=>{
  try{
    if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return res.writeHead(403).end()
    const url=new URL(req.url,base)
    if(url.origin!==base)return res.writeHead(403).end()
    if(url.pathname==='/evaluate'){
      const chunks=[]
      let size=0
      for await(const part of req){size+=part.length;if(size>2100000)return res.writeHead(413).end();chunks.push(part)}
      const response=await handle(new Request(url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined}),{NETLIFY_DEV:'true'})
      return res.writeHead(response.status,Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()))
    }
    if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,{'Content-Type':'text/plain'}).end('Local preview only. Service requests must be submitted on techcykel.com.')
    const path=resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''))
    if(!path.startsWith(root+sep))return res.writeHead(403).end()
    const data=await readFile(path)
    return res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-store'}).end(data)
  }catch{res.writeHead(404).end('Page unavailable')}
})
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port 8888 is busy. Close the first preview and try again.':e.message);process.exitCode=1})
server.listen(port,'127.0.0.1',()=>console.log('Open '+base+'/ in your browser. Press Ctrl+C to stop.'))
