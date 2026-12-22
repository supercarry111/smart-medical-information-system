"""Run with Python 3 and mysql 8 CLI from any directory. Supply credentials via mysql_config_editor login path, never in this file."""
from pathlib import Path
import os,sys,subprocess,time,uuid,json,datetime,statistics,re
root=Path(__file__).resolve().parent
db="ytl_e_"+uuid.uuid4().hex[:10]
base=["mysql","--login-path="+os.environ.get("YTL_LOGIN","g13check"),"-h","127.0.0.1","-BN","--raw","--unbuffered","--force","--default-character-set=utf8mb4"]
if os.environ.get('YTL_USER'):base+=['-u',os.environ['YTL_USER']]
class Session:
 def __init__(self):
  self.proc=subprocess.Popen(base,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
 def start(self,sql):
  self.proc.stdin.write((sql.rstrip().rstrip(';')+";\nSELECT 'end_of_batch';\n").encode())
  self.proc.stdin.flush()
 def finish(self,code=0):
  out=[]
  while True:
   line=self.proc.stdout.readline()
   if not line: raise RuntimeError(out)
   s=line.decode(errors='replace').rstrip()
   if s=='end_of_batch':break
   if s:out.append(s)
  errors=[t for t in out if t.startswith('ERROR')]
  if (code==0 and errors) or (code and (len(errors)!=1 or not errors[0].startswith('ERROR '+str(code)+' '))):raise RuntimeError(out)
  return out
 def q(self,s,code=0):self.start(s);return self.finish(code)
 def close(self):self.proc.stdin.close();self.proc.wait(timeout=8)
a=Session()
print('New isolated schema:',db,flush=True)
a.q("CREATE DATABASE "+db+" CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci")
sessions=[a]
try:
 b,c=Session(),Session()
 sessions.extend([b,c])
 for con in sessions:con.q("USE "+db+"; SET SESSION innodb_lock_wait_timeout=8")
 env=a.q("SELECT VERSION(),@@transaction_isolation,@@time_zone")[0]
 for f in ['整合验证/10-公司.sql','05_01_core.sql','01-account-doctor.sql','整合验证/40-业务关联.sql']:
  a.q((root/f).read_text(encoding='utf-8-sig'))
 a.q("INSERT INTO drugcompany(company_id,company_name,phone,address) VALUES "+','.join(f"({i},'模拟公司{i}','000','测试路')" for i in range(1,11)))
 a.q("INSERT INTO city(city_id,city_code,city_name) VALUES "+','.join(f"({i},'{i:06}','样例市{i}')" for i in range(1,101)))
 for table,fields in [('company_policy','company_id,category'),('medical_policy','city_id,category,reimbursement_rate,effective_date')]:
  def extra(i):
   if table=='company_policy':return f"{i%10+1},'{['价格政策','合作政策','返利政策','其他'][i%4]}'"
   return f"{i%100+1},'{['甲类','乙类','丙类','自费'][i%4]}',80,CURRENT_DATE+INTERVAL 1 DAY"
  a.q(f"INSERT INTO {table}(id,title,message,publish_date,{fields}) VALUES "+','.join(f"({i},'政策{i}','模拟正文{i}',CURRENT_DATE-INTERVAL {i%30} DAY,{extra(i)})" for i in range(1,501)))
 assert a.q('SELECT COUNT(DISTINCT category) FROM company_policy')==['4']
 a.q("UPDATE company_policy SET category='甲类' WHERE id=1",3819)
 assert a.q("SELECT id FROM company_policy WHERE company_id=2 AND category='合作政策' AND (title='政策1' OR message='模拟正文1')")==['1']
 a.q('ANALYZE TABLE city,company_policy,medical_policy')
 assert a.q('SELECT (SELECT COUNT(*) FROM city),(SELECT COUNT(*) FROM company_policy),(SELECT COUNT(*) FROM medical_policy)')==['100\t500\t500']
 feed=(root/'05_01_core.sql').read_text(encoding='utf8').split('SELECT source_type')[-1].strip().rstrip(';')
 feed='SELECT source_type'+feed
 fast=feed.replace(' SELECT 0',' (SELECT 0').replace(' SELECT 1',' (SELECT 1').replace('<=CURRENT_DATE','<=CURRENT_DATE ORDER BY publish_date DESC,id DESC LIMIT 5)')
 page="SELECT p.*,c.city_name,c.city_code FROM medical_policy p LEFT JOIN city c ON c.city_id=p.city_id "
 order=" ORDER BY p.publish_date DESC,p.id DESC LIMIT 10"
 queries=[
 ('E01 城市代码','SELECT city_code,city_name,remark FROM city WHERE city_code=\'000042\'',1),
 ('E04 公司筛选','SELECT p.*,c.company_name FROM company_policy p JOIN drugcompany c ON c.company_id=p.company_id WHERE p.company_id=2'+order,10),
 ('E04 分类组合',"SELECT p.* FROM company_policy p WHERE p.category='合作政策' AND p.company_id=2 AND (p.title LIKE '%政策%' OR p.message LIKE '%政策%')"+order,10),
 ('E08 首页',page+order,10),('E08 末页',page+order+' OFFSET 490',10),
 ('E08 城市及类别',page+"WHERE p.category='乙类' AND (c.city_name LIKE '%000042%' OR c.city_code LIKE '%000042%' OR p.title LIKE '%000042%' OR p.message LIKE '%000042%')"+order,5),
 ('E08 无匹配',page+"WHERE p.message LIKE '%无此正文%'"+order,0),
 ('D05 原查询',feed,5),('D05 分来源取五条',fast,5)]
 assert a.q(feed)==a.q(fast)
 results=[]
 for name,q,n in queries:
  ref=a.q(q);assert len(ref)==n,(name,ref)
  plan=a.q('EXPLAIN ANALYZE '+q)
  samples=[]
  for _ in range(5):
   start=time.perf_counter_ns();got=a.q(q);samples.append(round((time.perf_counter_ns()-start)/1e6,3));assert got==ref
  results.append(dict(name=name,sql=q,rows=n,samples=samples,maximum=max(samples),plan=plan))
  print(name,samples,flush=True)
 races=[]
 def race(label,first,second,err,verify,expected):
  a.q('START TRANSACTION');b.q('START TRANSACTION')
  aid=a.q('SELECT CONNECTION_ID()')[0];bid=b.q('SELECT CONNECTION_ID()')[0]
  a.q(first);start=time.perf_counter_ns();b.start(second)
  check=f"""SELECT COUNT(*) FROM performance_schema.data_lock_waits w
    JOIN performance_schema.data_locks l ON w.REQUESTING_ENGINE_LOCK_ID=l.ENGINE_LOCK_ID
    WHERE l.OBJECT_SCHEMA='{db}' AND l.LOCK_STATUS='WAITING' AND l.OBJECT_NAME='city'"""
  while c.q(check)==['0']:
   if time.perf_counter_ns()-start>3000000000:raise RuntimeError('no city lock wait observed')
   time.sleep(.01)
  time.sleep(.2);a.q('COMMIT');b.finish(err)
  elapsed=round((time.perf_counter_ns()-start)/1e6,2)
  b.q('ROLLBACK');actual=c.q(verify);assert actual==[expected],actual
  races.append(dict(name=label,first=first,second=second,lock_observed=True,elapsed_ms=elapsed,error=err,verify=verify,result=actual))
  print(label,err,elapsed,actual,flush=True)
 insert="INSERT INTO city(city_code,city_name) VALUES('990001','争用城市')"
 race('并发新增同码',insert,insert,1062,"SELECT COUNT(*) FROM city WHERE city_code='990001'",'1')
 a.q("INSERT INTO city(city_id,city_code,city_name) VALUES(901,'990002','测试甲'),(902,'990003','测试乙')")
 for i in (901,902):
  add=f"INSERT INTO medical_policy(title,message,city_id,category,reimbursement_rate,publish_date,effective_date) VALUES('并发测试','示例',{i},'甲类',100,CURRENT_DATE,CURRENT_DATE)"
  delete=f"DELETE FROM city WHERE city_id={i}"
  verify=f"SELECT (SELECT COUNT(*) FROM city WHERE city_id={i}),(SELECT COUNT(*) FROM medical_policy WHERE city_id={i})"
  if i==901:race('先绑定后删城',add,delete,1451,verify,'1\t1')
  else:race('先删城后绑定',delete,add,1452,verify,'0\t0')
 report=dict(date=str(datetime.datetime.now().replace(microsecond=0)),environment=env,queries=results,races=races)
 out=Path(sys.argv[1]) if len(sys.argv)>1 else Path('ytl-result.json')
 out.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
finally:
 for conn in sessions[1:]:conn.close()
 a.q('ROLLBACK')
 if re.fullmatch('ytl_e_[0-9a-f]{10}',db):a.q('DROP DATABASE '+db)
 a.close()
