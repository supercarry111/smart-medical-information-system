"""Capture the existing HTTP smoke run and reconcile 39 documented routes."""
import json,re,runpy,urllib.request
from pathlib import Path
root=Path(__file__).resolve().parents[2]
out=root/'docs/03-详细设计/联调记录/B组第四轮'
out.mkdir(parents=True,exist_ok=True)
events=[]
original=urllib.request.urlopen
def urlopen(request,*args,**kwargs):
    method=request.get_method() if isinstance(request,urllib.request.Request) else 'GET'
    url=request.full_url if isinstance(request,urllib.request.Request) else request
    from urllib.parse import urlsplit
    path=urlsplit(url).path
    try:
        response=original(request,*args,**kwargs)
        events.append(dict(order=len(events)+1,method=method,path=path,status=response.status))
        return response
    except urllib.error.HTTPError as e:
        events.append(dict(order=len(events)+1,method=method,path=path,status=e.code))
        raise
urllib.request.urlopen=urlopen
try:runpy.run_path(str(root/'backend/smoke.py'),run_name='__main__')
finally:urllib.request.urlopen=original
rows=[]
for line in (root/'docs/02-概要设计/合稿/接口总表.md').read_text(encoding='utf8').splitlines():
    parts=line.split('|')
    if len(parts)>6 and re.fullmatch('[A-E][0-9]{2}',parts[1]):
        code,name,method,path,role=parts[1:6]
        pattern=re.sub(r'\{[^}]+\}',r'[^/]+',path)
        matches=[x for x in events if x['method']==method and re.fullmatch(pattern,x['path'])]
        successes=[x for x in matches if 200<=x['status']<300]
        rows.append(dict(code=code,name=name,method=method,path=path,role=role,
                         statuses=sorted(set(x['status'] for x in matches)),success=bool(successes),requestOrders=[x['order'] for x in matches]))
assert len(rows)==39 and all(x['success'] for x in rows)
(out/'interface-results.json').write_text(json.dumps(dict(baseline='78f501e',environment='isolated MySQL8.0.18 and Spring Boot HTTP',routes=rows,requests=events),ensure_ascii=False,indent=2)+'\n',encoding='utf8')
lines=['# 附录 B 第四轮39项接口核对','',
       '基准为78f501e。按概要V1.2接口总表，逐项匹配本轮隔离MySQL8.0.18与真实Spring Boot服务的HTTP请求。此处是本地实测，没有代表云端部署验收。',
       '', '|编号|接口|角色约定|本轮HTTP状态|结果|','|---|---|---|---|---|']
for r in rows:lines.append(f"|{r['code']}|{r['method']} {r['path']}|{r['role']}|{', '.join(map(str,r['statuses']))}|成功路径通过|")
lines+=['','完整请求顺序见 interface-results.json。成功路径覆盖39项，不表示每项所有非法输入与全部角色矩阵均重测。B04图片成功替换、真实引用失败后保留旧图另见 catalog-results.json。',
        '', 'A08实测旧令牌失效401。医师读取医师管理、面板、B10及网点详情为403，写材料为403。C01医师返回四字段。城市与公司引用拒删409。C03/C04非法字段400及field、message，C05销售引用409及referenceType=sale_record。',
        '', 'D05缓存和超时503本轮仅检查实现与第三轮已有证据，没有在本轮另造数据库锁等待，不能登记为本轮动态验证。E组页面写操作由尤天朗负责，本轮仅通过HTTP核对接口成功路径。']
(out/'附录B-39项接口核对.md').write_text('\n'.join(lines)+'\n',encoding='utf8')
print('39 route success paths verified')
