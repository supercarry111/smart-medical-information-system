"""D01–D05 through the unified UI against an isolated MySQL and real backend."""
import base64
import importlib.util
import shutil
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
sys.dont_write_bytecode = True
import tempfile
import time

root = Path(__file__).resolve().parents[2]
smoke_path = root / "backend" / "smoke.py"
smoke_spec = importlib.util.spec_from_file_location("g13_backend_smoke", smoke_path)
smoke = importlib.util.module_from_spec(smoke_spec)
smoke_spec.loader.exec_module(smoke)
database, free_port = smoke.database, smoke.free_port

java = shutil.which("java")
node = shutil.which("node")
if not java or not node:
    raise RuntimeError("Java and Node.js must be available on PATH")
java = str(Path(java).resolve())
node = str(Path(node).resolve())

with tempfile.TemporaryDirectory(prefix="g13_d_report_core_") as temp:
    folder = Path(temp)
    with database(folder) as (dbport, dbname, sql):
        sql("INSERT INTO city(city_code,city_name) VALUES ('210100','沈阳')")
        sql("INSERT INTO drugcompany(company_name,phone,address) VALUES " +
            ",".join(f"('分页公司{i:02d}','024-12345678','沈阳')" for i in range(1, 24)))
        password = secrets.token_hex(14)
        port = free_port()
        env = dict(os.environ,
                   MED_DB_URL=f"jdbc:mysql://127.0.0.1:{dbport}/{dbname}?serverTimezone=Asia/Shanghai",
                   MED_DB_USER="root", MED_DB_PASSWORD="",
                   MED_TOKEN_SECRET=base64.b64encode(os.urandom(32)).decode(),
                   MED_BIND="127.0.0.1", MED_PORT=port, MEDICAL_BOOTSTRAP="true",
                   MED_ADMIN_NAME="d_report_core", MED_ADMIN_PASSWORD=password,
                   MED_UPLOAD_ROOT=str(folder / "uploads"))
        with (folder / "app.log").open("wb") as log:
            app = subprocess.Popen([java, "-jar", str(root / "backend/medical-app/target/medical-app-1.0.jar")],
                                   env=env, stdout=log, stderr=log)
            try:
                for _ in range(90):
                    if app.poll() is not None:
                        raise RuntimeError("Backend startup failed. See temporary app log.")
                    try:
                        with socket.create_connection(("127.0.0.1", int(port)), timeout=1):
                            break
                    except OSError:
                        time.sleep(0.5)
                else:
                    raise RuntimeError("Backend startup timed out")
                subprocess.run([node, "tests/d-ui-core.cjs"],
                               cwd=root / "frontend", check=True, timeout=240,
                               env=dict(os.environ, MED_PORT=port, TEST_DB=dbname,
                                        TEST_PORT=dbport, TEST_PASSWORD=password))
            finally:
                app.terminate()
                app.wait(timeout=20)
