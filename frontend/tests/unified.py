"""Run from frontend after packaging backend. Requires MySQL 8 CLI, JDK 17, Node, Playwright and Edge."""

import time, socket
import base64, os, secrets, subprocess, sys, tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "backend"))
from smoke import database, free_port

with tempfile.TemporaryDirectory() as temp, database(Path(temp)) as (port, db, sql):
    sql("""INSERT INTO city(city_code,city_name) VALUES ('210100','沈阳');
        INSERT INTO drugcompany(company_id,company_name,phone,address)
        VALUES (1,'联调公司','024-00000000','测试地址');
        INSERT INTO medical_policy(id,title,message,category,reimbursement_rate,publish_date,effective_date)
        VALUES (1,'联调政策','测试','甲类',50,'2026-01-01','2026-01-01');""")
    maps = sys.argv[1:] == ["--shenyang"]
    if maps:
        sql("""CREATE TEMPORARY TABLE bc_n(n INT PRIMARY KEY);
        INSERT INTO bc_n WITH RECURSIVE seq AS (SELECT 1 n UNION ALL SELECT n+1 FROM seq WHERE n<500) SELECT n FROM seq;
        INSERT INTO account(id,username,password_hash,role,status)
        SELECT n,concat('bc_it_',n),'!','DOCTOR','DISABLED' FROM bc_n WHERE n<=100;
        INSERT INTO doctor(id,account_id,doctor_no,name,gender,phone,city_code)
        SELECT n,n,concat('BC',n),concat('联调医师',n),'男',concat('130',lpad(n,8,'0')),'210100' FROM bc_n WHERE n<=100;
        INSERT INTO drug(drug_name,specification,price,company_id,insurance_policy_id)
        SELECT concat('联调药品',n),'10片',10,1,1 FROM bc_n;""")
    password = secrets.token_hex(14)
    app = free_port()
    env = dict(
        os.environ,
        MED_DB_URL=f"jdbc:mysql://127.0.0.1:{port}/{db}?serverTimezone=Asia/Shanghai",
        MED_DB_USER="root",
        MED_DB_PASSWORD="",
        MED_TOKEN_SECRET=base64.b64encode(os.urandom(32)).decode(),
        MED_PORT=app,
        MED_BIND="127.0.0.1",
        MEDICAL_BOOTSTRAP="true",
        MED_ADMIN_NAME="catalogtest",
        MED_ADMIN_PASSWORD=password,
        MED_UPLOAD_ROOT=str(Path(temp) / "uploads"),
    )
    jar = root / "backend/medical-app/target/medical-app-1.0.jar"
    with (Path(temp) / "app.log").open("wb") as log:
        server = subprocess.Popen(
            ["java", "-jar", str(jar)], env=env, stdout=log, stderr=log
        )
        try:
            for _ in range(90):
                if server.poll() is not None:
                    print(
                        [
                            x[:190]
                            for x in (Path(temp) / "app.log")
                            .read_text("utf8", errors="replace")
                            .splitlines()
                            if "Caused by" in x or "ERROR" in x
                        ][-5:]
                    )
                    raise RuntimeError("boot failed")
                try:
                    with socket.create_connection(("127.0.0.1", int(app)), timeout=1):
                        break
                except OSError:
                    time.sleep(0.5)
            else:
                raise RuntimeError("startup timeout")
            subprocess.run(
                ["node", "tests/shenyang.cjs" if maps else "tests/session-regression.cjs" if "--session" in sys.argv else "tests/unified.cjs"],
                cwd=root / "frontend",
                check=True,
                timeout=480 if maps else 110,
                env=dict(
                    os.environ,
                    MED_PORT=app,
                    TEST_DB=db,
                    TEST_PORT=port,
                    TEST_PASSWORD=password,
                ),
            )
        finally:
            server.terminate()
            server.wait(timeout=20)
