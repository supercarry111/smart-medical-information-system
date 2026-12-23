"""Local-only acceptance. Start an isolated MySQL process and the packaged medical-app."""
import base64
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'backend'))
from smoke import database, free_port
import verify


def check_cities(token):
    def api(method, path, status, body=None):
        req = urllib.request.Request(verify.base + '/api/' + path, method=method,
            headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'},
            data=json.dumps(body).encode() if body else None)
        try:
            response = verify.client.open(req, timeout=8)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            assert response.status == status, (method, path, response.status)
            return json.load(response) if status != 204 else None

    city = dict(cityCode='000123', cityName='联调市', remark=None)
    assert api('POST', 'cities', 201, city) == {'cityCode': '000123'}
    api('POST', 'cities', 409, city)
    api('POST', 'cities', 400, dict(city, cityCode='01x'))
    api('GET', 'cities?pageSize=101', 400)
    for keyword in ('000123', '联调市'):
        query = urllib.parse.urlencode(dict(keyword=keyword, pageSize=1))
        assert api('GET', 'cities?' + query, 200) == {'total': 1, 'records': [city]}
        assert api('GET', 'cities?' + query + '&page=2', 200) == {'total': 1, 'records': []}

    policy = dict(title='城市引用', message='仅限测试', category='甲类', cityCode='000123',
                  publishDate='2026-01-01', effectiveDate='2026-01-02', reimbursementRate=80)
    key = api('POST', 'insurance-policies', 201, policy)['id']
    for code, source in [('330100', 'doctor'), ('330200', 'sale_location'), ('000123', 'medical_policy')]:
        assert api('DELETE', 'cities/' + code, 409)['message'] == '城市仍被引用：' + source
    api('DELETE', 'insurance-policies/' + key, 204)
    api('DELETE', 'cities/000123', 204)
    api('DELETE', 'cities/000123', 404)
    print('PASS: E01-E03, leading zeros, pagination, duplicate and three references')


def check_components(folder, app):
    env = dict(os.environ, MED_PORT=app)
    target = ROOT / 'backend/medical-app/target'
    # 使用当前应用打包的 Jackson，避免另装测试依赖。
    with zipfile.ZipFile(target / 'medical-app-1.0.jar') as jar:
        for entry in jar.namelist():
            if entry.startswith('BOOT-INF/lib/jackson-') and entry.endswith('.jar'):
                jar.extract(entry, folder)
    cp = os.pathsep.join(map(str, [target / 'test-classes', folder / 'BOOT-INF/lib/*']))
    subprocess.run(['java', '-cp', cp, 'medical.location.LocationTest'], check=True, env=env, timeout=60)
    subprocess.run(['node', 'tests/location.cjs'], cwd=ROOT / 'frontend', check=True, env=env, timeout=120)


def test(folder, port, name, sql):
    # smoke.database verified @@datadir against the fresh temporary directory.
    if not name.startswith('g13_smoke_'):
        raise ValueError('unexpected temporary database')
    db = 'bc_it_' + secrets.token_hex(6)
    sql('CREATE DATABASE ' + db + ' CHARACTER SET utf8mb4')
    cfg = folder / 'local.cnf'
    cfg.write_text(f'[client]\nhost=127.0.0.1\nport={port}\nprotocol=tcp\nuser=root\n', encoding='ascii')
    os.environ.update(BC_DB=db, BC_CNF=str(cfg), BC_MYSQL='mysql', BC_WRITE=db)
    for filename in ('整合验证/10-公司.sql','05_01_core.sql','01-account-doctor.sql','整合验证/40-业务关联.sql'):
        verify.sql((ROOT/'sql'/filename).read_text('utf-8-sig'), True)
    verify.sql(Path(__file__).with_name('seed.sql').read_text('utf-8-sig'), True)
    sql(f"""USE {db};
    SELECT VERSION(),@@lower_case_table_names;
    SELECT COUNT(*) AS tables_count FROM information_schema.tables WHERE table_schema=database();
    SELECT COUNT(*) AS foreign_keys_count FROM information_schema.referential_constraints WHERE constraint_schema=database();
    SHOW COLUMNS FROM company_policy LIKE 'category';
    """)
    assert verify.sql("""SELECT JSON_ARRAY(
    (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=database()),
    (SELECT COUNT(*) FROM information_schema.referential_constraints WHERE constraint_schema=database()),
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=database() AND table_name='company_policy'
    AND column_name='category' AND is_nullable='NO' AND column_type='varchar(10)'))""")==[[10,10,1]]
    app = free_port()
    password = secrets.token_hex(12)
    env = dict(os.environ,MED_DB_URL=f'jdbc:mysql://127.0.0.1:{port}/{db}?serverTimezone=Asia/Shanghai',
               MED_DB_USER='root',MED_DB_PASSWORD='',MED_TOKEN_SECRET=base64.b64encode(os.urandom(32)).decode(),
               MED_PORT=app,MED_BIND='127.0.0.1',MEDICAL_BOOTSTRAP='true',MED_ADMIN_NAME='locadmin',
               MED_ADMIN_PASSWORD=password, MED_UPLOAD_ROOT=str(folder/'uploads'))
    verify.base = 'http://127.0.0.1:'+app
    verify.out = folder/'record.txt'
    def post(path, data, token=None):
        headers={'Content-Type':'application/json'}
        if token:
            headers['Authorization']='Bearer '+token
        req=urllib.request.Request(verify.base+'/api/'+path,json.dumps(data).encode(),headers)
        with verify.client.open(req,timeout=8) as resp:
            return json.load(resp)
    with (folder/'app.log').open('wb') as log:
        proc=subprocess.Popen(['java','-jar',str(ROOT/'backend/medical-app/target/medical-app-1.0.jar')],
                              env=env,stdout=log,stderr=log)
        try:
            for _ in range(90):
                if proc.poll() is not None:
                    raise RuntimeError('medical-app exited')
                if not verify.sql("SELECT COUNT(*) FROM account WHERE username='locadmin' AND role='ADMIN'")[0]:
                    time.sleep(.5)
                    continue
                try:
                    admin=post('auth/login',dict(username='locadmin',password=password))['accessToken']
                    break
                except urllib.error.HTTPError:
                    raise
                except OSError:
                    time.sleep(.5)
            else:
                raise TimeoutError('medical-app')
            pw=secrets.token_hex(12)
            doctor=post('doctors',dict(doctorNo='XC01',name='验收医师',gender='女',phone='13900000001',
                        title='医师',department='内科',cityCode='330100',initialPassword=pw),admin)['username']
            os.environ.update(BC_ADMIN=admin,BC_DOCTOR=post('auth/login',dict(username=doctor,password=pw))['accessToken'])
            check_cities(admin)
            verify.run()
            sys.stdout.flush()
            subprocess.run(['node','tests/location-ui.cjs'],cwd=ROOT/'frontend',timeout=110,check=True,
                           env=dict(os.environ,MED_PORT=app,TEST_PASSWORD=password,TEST_DOCTOR=doctor,TEST_PW=pw))
            if '--components' in sys.argv:
                check_components(folder, app)
            verify.baseline()
            print('PASS: API + DB + browser, baseline restored')
        finally:
            proc.terminate()
            proc.wait(timeout=20)


if __name__=='__main__':
    if not __debug__ or sys.argv[1:] not in (['--write'], ['--write', '--components']):
        sys.exit('Run python -B tests/locations/local.py --write [--components]')
    with tempfile.TemporaryDirectory() as temp, database(Path(temp)) as args:
        test(Path(temp),*args)
