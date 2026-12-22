import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {parseEnv} from 'node:util'
const file=new URL('../.env.amap.local',import.meta.url)
const config=existsSync(file)?parseEnv(readFileSync(file,'utf8')):{}
const scale=process.env.MED_SCALE==='1'
const port=scale?18719:18709
const build=scale?'./target/scale':'./dist'
const host='127.0.0.1:'+port
const origin='http://'+host
// A single in-memory representation for this local key. Revalidate on every load.
const mapEnabled=config.AMAP_KEY && config.AMAP_JSCODE && process.env.MED_LOCAL_ROLE!=='DOCTOR'
let sdk
async function validatedSdk(){
  const previous=sdk
  const url=new URL('https://webapi.amap.com/maps')
  url.searchParams.set('v','2.0')
  url.searchParams.set('plugin','WebGLRender')
  url.searchParams.set('key',config.AMAP_KEY)
  const response=await fetch(url,{
    headers:previous?{'If-None-Match':previous.tag}:{},
    redirect:'error',signal:AbortSignal.timeout(11000)
  })
  if(response.status===304 && previous)return previous.bytes
  if(response.status!==200 || !/javascript/i.test(response.headers.get('content-type')||''))throw Error('SDK unavailable')
  const bytes=Buffer.from(await response.arrayBuffer())
  if(bytes.includes(config.AMAP_JSCODE))throw Error('Invalid SDK')
  const tag=response.headers.get('etag')
  sdk=tag && !/no-store/i.test(response.headers.get('cache-control')||'')?{tag,bytes}:undefined
  return bytes
}
// Start concurrently with the local Java test service. Never serve a stale copy on error.
const bootstrap=mapEnabled?validatedSdk().then(()=>{},()=>{}):Promise.resolve()
const session=process.env.MED_LOCAL_SESSION
if(!session) throw Error('Start with the local test session')
createServer(async(req,res)=>{
  const end=(status,body='',type='text/plain')=>{
    res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin'})
    res.end(body)
  }
  try{
    if(req.headers.host!==host || (req.headers.origin && req.headers.origin!==origin) ||
        (req.url!=='/' && ['cross-site','same-site'].includes(req.headers['sec-fetch-site'])))return end(403)
    const url=new URL(req.url,origin)
    if(url.origin!==origin)return end(403)
    const path=url.pathname
    if(path==='/map-sdk.js' && req.method==='GET' && mapEnabled){
      await bootstrap
      const bytes=await validatedSdk()
      return end(200,bytes,'application/javascript; charset=utf-8')
    }
    if(path==='/' && req.method==='GET'){
      const key=/^[a-z0-9]+$/i.test(config.AMAP_KEY||'') && config.AMAP_JSCODE?config.AMAP_KEY:''
      const role=process.env.MED_LOCAL_ROLE==='DOCTOR'?'DOCTOR':'ADMIN'
      const preload=role==='ADMIN' && key
        ? '<link rel="preload" as="script" href="/map-sdk.js">'
          + '<link rel="preconnect" href="https://jsapi.amap.com">'
          + '<link rel="preconnect" href="https://jsapi.amap.com" crossorigin>'
          + [1,2,3,4].map(n=>'<link rel="preconnect" href="https://webrd0'+n+'.is.autonavi.com" crossorigin>').join('')
        : ''
      return end(200,readFileSync(new URL(build+'/index.html',import.meta.url),'utf8')
        .replace('<head>','<head>'+preload+'<meta name="map-sdk" content="/map-sdk.js"><meta name="amap-key" content="'+key+'"><meta name="catalog-role" content="'+role+'">'),'text/html; charset=utf-8')
    }
    if(/^\/assets\/[\w-]+\.(js|css|woff2?|ttf)$/.test(path)){
      const type={js:'text/javascript',css:'text/css',ttf:'font/ttf',woff:'font/woff',woff2:'font/woff2'}[path.split('.').pop()]
      return end(200,readFileSync(new URL(build+path,import.meta.url)),type)
    }
    let response
    if(path.startsWith('/_AMapService/') && config.AMAP_JSCODE && req.method==='GET'){
      const dest=new URL(path.startsWith('/_AMapService/v4/map/styles')?'https://webapi.amap.com':'https://restapi.amap.com')
      dest.pathname=path.slice('/_AMapService'.length)
      dest.search=url.search
      dest.searchParams.set('jscode',config.AMAP_JSCODE)
      response=await fetch(dest,{redirect:'error',signal:AbortSignal.timeout(10000)})
    }else if(path.startsWith('/api/') || path.startsWith('/uploads/drugs/')){
      if(req.method!=='GET' && req.headers.origin!==origin)return end(403)
      response=await fetch('http://127.0.0.1:'+(port-1)+path+url.search,{
        method:req.method,redirect:'error',headers:{'X-Local-Session':session,'Content-Type':req.headers['content-type']||'application/json'},
        body:['POST','PUT'].includes(req.method)?req:undefined,duplex:'half',signal:AbortSignal.timeout(20000)})
    }else return end(404)
    const data=Buffer.from(await response.arrayBuffer())
    if(config.AMAP_JSCODE && data.includes(config.AMAP_JSCODE))return end(502)
    end(response.status,data,response.headers.get('content-type')||'application/octet-stream')
  }catch{end(502)}
}).listen(port,'127.0.0.1',()=>console.log(origin))
