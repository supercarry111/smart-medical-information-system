"""使用 mysql 客户端验证新建的独立临时库。不会复用或删除任何库。"""
import argparse
import secrets
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
FILES = (HERE / "10-公司.sql", HERE.parent / "05_01_core.sql",
         HERE.parent / "01-account-doctor.sql", HERE / "40-业务关联.sql")


def verify(client, cloud=True):
    scripts = [(f, f.read_bytes()) for f in FILES]
    db = "g13_check_" + secrets.token_hex(6)

    def sql(statement, expected=None, server=False):
        args = client + ["--default-character-set=utf8mb4", "-BN"]
        if not server:
            args.append("--database=" + db)
        data = statement if isinstance(statement, bytes) else statement.encode("utf8")
        proc = subprocess.run(args, input=data, capture_output=True, timeout=45)
        err = proc.stderr.decode("utf8", "replace")
        if expected:
            if not proc.returncode or "ERROR %s " % expected not in err:
                raise RuntimeError("未得到预期错误 %s。%s" % (expected, err))
        elif proc.returncode:
            raise RuntimeError(err)
        return proc.stdout.decode("utf8").strip()

    version, mode = sql("SELECT VERSION(), @@lower_case_table_names", server=True).split()
    print("MySQL", version, "lower_case_table_names =", mode, flush=True)
    if cloud and (not version.startswith("8.0.46") or mode != "0"):
        raise RuntimeError("实例参数与约定不符，停止建库")
    sql("CREATE DATABASE " + db + " CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci", server=True)
    print("本次专用测试库", db, flush=True)
    for path, data in scripts:
        sql(data)
        print("导入", path.relative_to(HERE.parent))
    tables = set(sql("SHOW TABLES").split())
    if tables != set("city drugcompany company_policy medical_policy account doctor drug required_material sale_location sale_record".split()):
        raise RuntimeError(str(tables))
    fk = sql("SELECT COUNT(*) FROM information_schema.referential_constraints WHERE constraint_schema=DATABASE()")
    idx = sql("""SELECT GROUP_CONCAT(column_name ORDER BY seq_in_index)
                 FROM information_schema.statistics WHERE table_schema=DATABASE()
                 AND table_name='drugcompany' AND index_name='uk_company_name'
                 AND non_unique=0""")
    if fk != "10" or idx != "company_name":
        raise RuntimeError((fk, idx))
    print("10 张表 / 10 个外键 / uk_company_name 通过")
    sql("""
    START TRANSACTION;
    INSERT INTO drugcompany(company_name,phone,address) VALUES ('样例甲','000','甲地'),('样例乙','001','乙地');
    INSERT INTO city(city_code,city_name) VALUES ('001','示例市');
    INSERT INTO account(username,password_hash,role) VALUES ('fixture','invalid','DOCTOR');
    INSERT INTO doctor(account_id,doctor_no,name,gender,phone,city_code) VALUES(1,'D001','示例','男','13000000000','001');
    INSERT INTO medical_policy(title,message,category,reimbursement_rate,publish_date,effective_date)
      VALUES ('测试','示例','甲类',50,CURRENT_DATE,CURRENT_DATE);
    INSERT INTO drug(drug_name,specification,price,company_id,insurance_policy_id) VALUES ('测试药品','盒',1,1,1);
    INSERT INTO sale_location(pharmacy_name,address,city_code,longitude,latitude) VALUES ('测试药店','甲地','001',123,42);
    INSERT INTO sale_record(doctor_id,drug_id,location_id) VALUES (1,1,1);
    COMMIT;
    """)
    sql("INSERT INTO drugcompany(company_name,phone,address) VALUES ('样例甲','002','丙地')", 1062)
    sql("UPDATE drugcompany SET company_name='样例甲' WHERE company_id=2", 1062)
    print("新增和改名冲突均为 1062")
    for table, key in [("drugcompany","company_id"), ("city","city_code"), ("medical_policy","id"),
                       ("doctor","id"), ("drug","id"), ("sale_location","id")]:
        value = "'001'" if key == "city_code" else "1"
        sql("DELETE FROM %s WHERE %s=%s" % (table, key, value), 1451)
        print(table, "引用拒删 1451")
    print("复验完成。仅保留本次测试库，按部署记录核对库名后另行清理。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--login-path", required=True, help="mysql_config_editor 配置的专用连接名")
    args = parser.parse_args()
    verify(["mysql", "--no-defaults", "--login-path=" + args.login_path])
