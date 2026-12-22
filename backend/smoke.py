"""HTTP acceptance against an isolated, disposable local MySQL 8 instance only."""
from pathlib import Path
from contextlib import contextmanager
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import base64, json, os, secrets, socket, subprocess, tempfile, time

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1",0))
        return str(sock.getsockname()[1])


@contextmanager
def database(folder):
    port = free_port()
    data = folder / "data"
    base = ["mysqld","--no-defaults","--datadir="+str(data),"--console"]
    subprocess.run(base+["--initialize-insecure"],check=True,stderr=subprocess.PIPE)
    with (folder/"db.log").open("wb") as log:
        server=subprocess.Popen(base+["--bind-address=127.0.0.1","--port="+port,
            "--mysqlx=OFF","--skip-log-bin"],stdout=log,stderr=log)
        opts=["--no-defaults","--protocol=tcp","-h127.0.0.1","-P"+port,"-uroot"]
        ready=False
        try:
            for _ in range(30):
                if server.poll() is not None: raise RuntimeError("MySQL startup failed")
                result=subprocess.run(["mysql",*opts,"-rNse","select @@datadir"],capture_output=True)
                if result.returncode==0 and Path(result.stdout.decode().strip()).resolve()==data.resolve():
                    ready=True
                    break
                time.sleep(.25)
            if not ready: raise RuntimeError("Refusing to use any existing MySQL server")
            name="g13_smoke_"+secrets.token_hex(6)
            def sql(statement):
                raw=statement if isinstance(statement,bytes) else statement.encode()
                subprocess.run(["mysql",*opts,"--default-character-set=utf8mb4",name],input=raw,check=True)
            subprocess.run(["mysql",*opts,"-e","CREATE DATABASE "+name+" CHARACTER SET utf8mb4"],check=True)
            for f in ("整合验证/10-公司.sql","05_01_core.sql","01-account-doctor.sql","整合验证/40-业务关联.sql"):
                sql((ROOT/"sql"/f).read_bytes())
            yield port,name,sql
        finally:
            if server.poll() is None:
                if ready: subprocess.run(["mysqladmin",*opts,"shutdown"],timeout=30)
                else: server.terminate()
                server.wait(timeout=30)
            time.sleep(.5)


def run():
    with tempfile.TemporaryDirectory() as temp, database(Path(temp)) as (dbport,dbname,sql):
        port=free_port()
        password=secrets.token_hex(14)
        env=dict(os.environ,MED_DB_URL=f"jdbc:mysql://127.0.0.1:{dbport}/{dbname}?serverTimezone=Asia/Shanghai",
            MED_DB_USER="root",MED_DB_PASSWORD="",MED_TOKEN_SECRET=base64.b64encode(os.urandom(32)).decode(),
            MED_PORT=port,MED_BIND="127.0.0.1",MEDICAL_BOOTSTRAP="true",MED_ADMIN_NAME="smoke",
            MED_ADMIN_PASSWORD=password,MED_UPLOAD_ROOT=str(Path(temp)/"uploads"))
        jar=BACKEND/"medical-app/target/medical-app-1.0.jar"
        checks=[]
        def call(method,path,code,body=None,token=None):
            req=Request("http://127.0.0.1:"+port+"/api/"+path,
                data=None if body is None else body if isinstance(body,bytes) else json.dumps(body).encode(),method=method,
                headers={"Content-Type":"multipart/form-data; boundary=test13" if isinstance(body,bytes) else "application/json",**({"Authorization":"Bearer "+token} if token else {})})
            try: res=urlopen(req,timeout=10)
            except HTTPError as err: res=err
            raw=res.read()
            if res.status!=code: raise AssertionError((method,path,code,res.status,raw.decode()[:180]))
            checks.append((method,path))
            return json.loads(raw) if raw else None
        def login(name,pw):
            return call("POST","auth/login",200,dict(username=name,password=pw))["accessToken"]
        with (Path(temp)/"app.log").open("wb") as log:
            server=subprocess.Popen(["java","-jar",str(jar)],env=env,stdout=log,stderr=log)
            try:
                for _ in range(80):
                    if server.poll() is not None: raise RuntimeError("app startup failed")
                    time.sleep(.5)
                    try: admin=login("smoke",password);break
                    except (OSError,AssertionError): continue
                else: raise RuntimeError("app not ready")
                def api(method,path,code=200,body=None):return call(method,path,code,body,admin)
                call("GET","doctors",401)
                assert api("GET","auth/menus")["role"]=="ADMIN"
                sql("INSERT INTO city(city_code,city_name) VALUES ('001','示例市')")
                pw=secrets.token_hex(10)
                form=dict(doctorNo="G01",name="示例医师",gender="女",age=None,phone="13000000000",
                          title="医师",department="内科",cityCode="001")
                row=api("POST","doctors",201,dict(form,initialPassword=pw))
                uid=row["id"]
                assert isinstance(uid,str)
                doc=login(row["username"],pw)
                assert "dashboard" not in call("GET","auth/menus",200,token=doc)["menus"]
                for path in ("doctors","dashboard","sale-locations/markers","sale-locations/1"):
                    call("GET",path,403,token=doc)
                api("POST","doctors",409,dict(form,initialPassword=pw))
                api("POST","doctors",400,dict(form,age=-1,initialPassword=pw))
                assert api("GET","doctors?cityCode=001")["total"]==1
                assert api("GET","doctors/"+uid)["age"] is None
                api("PUT","doctors/"+uid,200,dict(form,age=0,doctorNo="G02"))
                newpw=secrets.token_hex(10)
                api("POST","doctors/"+uid+"/password-reset",204,dict(newPassword=newpw))
                call("GET","auth/menus",401,token=doc)
                doc=login(row["username"],newpw)
                call("GET","drugs",200,token=doc)
                call("POST","materials",403,{},doc)
                api("GET","sale-locations/markers")
                api("POST","cities",201,dict(cityCode="002",cityName="测试市"))
                api("GET","cities")
                co=dict(companyName="示例公司",phone="13000000000",address="测试路1号",introduction="样本")
                cid=api("POST","companies",201,co)["id"]
                api("POST","companies",409,co)
                api("GET","companies")
                api("PUT","companies/"+cid,200,co)
                cp=dict(title="示例",message="示例政策",category="价格政策",companyId=cid,publishDate="2026-01-01")
                ip=dict(title="示例",message="示例医保",category="甲类",cityCode="002",publishDate="2026-01-01",effectiveDate="2026-01-02",reimbursementRate=80)
                for path,obj in (("company-policies",cp),("insurance-policies",ip)):
                    objid=api("POST",path,201,obj)["id"]
                    assert api("GET",path)["total"]==1
                    api("PUT",path+"/"+objid,200,obj)
                api("DELETE","cities/002",409)
                api("DELETE","companies/"+cid,409)
                loc=dict(pharmacyName="示例药房",address="测试路1号",cityCode="002",phone="13000000000",longitude=120.1,latitude=30.2)
                lid=api("POST","sale-locations",201,loc)["id"]
                lp="sale-locations/"+lid
                for method,path in (("POST","sale-locations"),("PUT",lp)):
                    for field,value in (("pharmacyName"," "),("address",None),("cityCode","999999"),
                                        ("phone","1"*33),("longitude",180.0000001),("latitude",-91),
                                        ("longitude","bad"),("cityCode","abc")):
                        err=api(method,path,400,{**loc,field:value})
                        assert err["field"]==field and err["message"],err
                api("PUT",lp,200,loc)
                api("GET",lp)
                fields=call("GET","sale-locations",200,token=doc)["records"][0]
                assert len(fields)==4 and fields["phone"]==loc["phone"],fields
                api("GET","dashboard")
                mat=dict(title="材料",content="测试内容")
                mp="materials/"+api("POST","materials",201,mat)["id"]
                api("GET","materials")
                api("PUT",mp,200,mat)
                api("DELETE",mp,204)
                drug=dict(drugName="示例药品",specification="10mg",price=10,companyId=cid,insurancePolicyId=objid)
                part=('--test13\r\nContent-Disposition: form-data; name="drug"\r\nContent-Type: application/json\r\n\r\n'+json.dumps(drug)+'\r\n--test13--\r\n').encode()
                did=api("POST","drugs",201,part)["id"]
                dp="drugs/"+did
                api("GET",dp)
                api("PUT",dp,200,part)
                sql(f"INSERT INTO sale_record(doctor_id,drug_id,location_id) VALUES ({int(uid)},{int(did)},{int(lid)})")
                for path in (dp,lp,"doctors/"+uid,"insurance-policies/"+objid):
                    err=api("DELETE",path,409)
                    if path==lp:
                        assert err["referenceType"]=="sale_record" and err["message"],err
                        api("GET",lp)
                sql("DELETE FROM sale_record")
                for path in (dp,lp,"company-policies/1","insurance-policies/"+objid,"companies/"+cid,"cities/002"):
                    api("DELETE",path,204)
                api("DELETE","doctors/"+uid,204)
                call("GET","drugs",401,token=doc)
                api("GET","doctors/"+uid,404)
                print("HTTP smoke PASS:",len(checks),"checks")
            except Exception:
                print((Path(temp)/"app.log").read_text("utf8",errors="replace")[-1850:])
                raise
            finally:
                if server.poll() is None:server.terminate()
                server.wait(timeout=15)


if __name__=="__main__":
    run()
