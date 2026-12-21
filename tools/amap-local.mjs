import {createServer} from 'node:http';
import {readFileSync, existsSync} from 'node:fs';
import {parseEnv} from 'node:util';

const page = new URL('../docs/03-详细设计/分模块/02-李添乐-03-04药品与06B地图原型.html',import.meta.url);
const settings = new URL('../.env.amap.local',import.meta.url);
const host='127.0.0.1:18706';
const origin='http://'+host;
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  function send(status,body='',type='text/plain'){
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8'});
    res.end(body);
  }
  try {
    if(req.headers.host!==host || req.method!=='GET' ||
       (req.headers.origin && req.headers.origin!==origin) ||
       ['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return send(403);
    const url=new URL(req.url,origin);
    const {AMAP_KEY:key,AMAP_JSCODE:secret}=existsSync(settings)?parseEnv(readFileSync(settings,'utf8')):{};
    const ready=[key,secret].every(v=>v && /^[a-z0-9]{16,64}$/i.test(v));
    if(url.pathname==='/'){
      const html=readFileSync(page,'utf8').replace('<head>', '<head><meta name="amap-local" content="'+(ready?key:'')+'">');
      return send(200,html,'text/html');
    }
    if(!ready || !url.pathname.startsWith('/_AMapService/'))return send(404);
    const path=url.pathname.slice('/_AMapService'.length);
    const upstream=path.startsWith('/v4/map/styles')?'webapi.amap.com':'restapi.amap.com';
    const target=new URL('https://'+upstream);
    target.pathname=path;
    target.search=url.search;
    target.searchParams.set('jscode',secret);
    const reply=await fetch(target,{redirect:'error',signal:AbortSignal.timeout(10000)});
    const body=Buffer.from(await reply.arrayBuffer());
    if(body.includes(secret))return send(502);
    res.writeHead(reply.status,{'Content-Type':reply.headers.get('content-type')||'application/octet-stream'});
    res.end(body);
  } catch {send(502,'地图服务不可用')}
}).listen(18706,'127.0.0.1',()=>console.log(origin+'/#map'));
