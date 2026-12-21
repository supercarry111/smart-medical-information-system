"""Start an isolated loopback-only MySQL integration session from the repository root."""
from pathlib import Path
import configparser, os, secrets, subprocess, time, urllib.request, uuid

root = Path(__file__).resolve().parents[1]
backend = root / 'backend/medical-b'
sql = root / 'sql'
home = Path(os.environ.get('MED_HOME', 'E:/MedLab02'))
client = home / 'private/client.ini'
db = 'ltl_check_' + uuid.uuid4().hex[:12]
cfg = configparser.ConfigParser(interpolation=None)
cfg.read(client, encoding='utf-8-sig')
session = secrets.token_hex(24)
local = dict(os.environ, MED_LOCAL_SESSION=session)
java_env = dict(local, MED_TEST_DB=db, MED_TEST_USER=cfg['client']['user'].strip('"'),
                MED_TEST_PASS=cfg['client']['password'].strip('"'))
def query(statement):
    subprocess.run([home/'mysql-8.0.18-winx64/bin/mysql.exe','--defaults-file='+str(client),
                    '--host=127.0.0.1','-P3318','--default-character-set=utf8mb4','-BN'],
                   input=statement.encode(),check=True)
def read(path):
    return path.read_text('utf-8-sig')
def stop(proc):
    if proc and proc.poll() is None:
        proc.terminate()
        proc.wait(timeout=10)

scale = os.getenv('MED_SCALE') == '1'
origin = 'http://127.0.0.1:' + ('18719' if scale else '18709') + '/'
java = web = None
classpath = os.pathsep.join(['target/classes','target/test-classes',read(backend/'target/cp.txt').strip()])
query('CREATE DATABASE '+db+' CHARACTER SET utf8mb4')
try:
    setup = [read(sql/name) for name in ['整合验证/10-公司.sql','05_01_core.sql','01-account-doctor.sql',
                                          '02-drug-material.sql']]
    links = read(sql/'整合验证/40-业务关联.sql')
    setup.extend([links[links.index('CREATE TABLE sale_location'):], read(backend/'src/test/resources/seed.sql')])
    setup.append("""
    UPDATE required_material SET content='示例材料一、示例材料二',title='门诊报销示例';
    UPDATE drug SET drug_name='示例药品',price=12.50;
    INSERT INTO city(city_code,city_name) VALUES('330200','宁波');
    INSERT INTO sale_location(pharmacy_name,address,city_code,longitude,latitude)
      VALUES('宁波示例店','示例街','330200',121.55,29.87);
    """)
    for n in range(10):
        setup.append(f"""INSERT INTO sale_location(pharmacy_name,address,city_code,longitude,latitude)
            VALUES('杭州示例店{n+1}','示例路{n+1}号','330100',{120.12+n%5*.018},{30.25+n//5*.04});""")
    if scale:
        setup.append("START TRANSACTION;")
        for i in range(2,501):
            setup.append(f"INSERT INTO drug(drug_name,specification,price,company_id,insurance_policy_id) VALUES('样本药品{i:03}','{i%30+1}片/盒',{i/10},1,1);")
        for i in range(2,101):
            setup.append(f"""INSERT INTO account(username,password_hash,role) VALUES('fixture{i}','disabled','DOCTOR');
            INSERT INTO doctor(account_id,doctor_no,name,gender,phone,city_code) VALUES(LAST_INSERT_ID(),'D{i}','样本医师{i}','女','00000000{i:03}','330100');
            INSERT INTO required_material(title,content) VALUES('材料样本{i:03}','示例凭证与清单 {i}');""")
        for i in range(88):
            setup.append(f"""INSERT INTO sale_location(pharmacy_name,address,city_code,longitude,latitude)
            VALUES('宁波样本店{i+1}','样本街{i+1}号','330200',{121.42+i%11*.014},{29.81+i//11*.014});""")
        setup.append("COMMIT; SELECT (SELECT COUNT(*) FROM drug),(SELECT COUNT(*) FROM doctor),(SELECT COUNT(*) FROM sale_location),(SELECT COUNT(*) FROM required_material);")
    query('USE '+db+';\n'+'\n'.join(setup))
    java=subprocess.Popen([home/'jdk17.0.21_1/bin/java.exe','-cp',classpath,'medical.catalog.LocalCatalogServer'],
                          cwd=backend,env=java_env)
    web=subprocess.Popen(['node','local.mjs'],cwd=root/'frontend',env=local)
    for _ in range(50):
        if java.poll() is not None or web.poll() is not None:
            raise RuntimeError('Local server exited')
        try:
            with urllib.request.urlopen(origin+'api/drugs',timeout=2) as result:
                if b'records' in result.read(): break
        except OSError:
            time.sleep(.4)
    else:
        raise RuntimeError('Local API unavailable')
    print(db,'ready',origin,'Ctrl+C to stop',flush=True)
    if os.getenv('MED_OPEN')=='1':
        import webbrowser
        webbrowser.open(origin)
    while java.poll() is None and web.poll() is None:
        time.sleep(1)
except KeyboardInterrupt:
    pass
finally:
    stop(web)
    stop(java)
    query('DROP DATABASE '+db)
