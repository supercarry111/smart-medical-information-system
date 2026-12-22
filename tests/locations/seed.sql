-- MySQL 8.0.18+，仅用于新建的 bc_it_ 前缀独立库。先执行团队四份建表脚本。
CREATE TEMPORARY TABLE bc_guard(ok INT NOT NULL CHECK(ok=1));
INSERT INTO bc_guard SELECT DATABASE() REGEXP '^bc_it_[a-z0-9_]+$'
 AND NOT EXISTS(SELECT 1 FROM sale_location) AND NOT EXISTS(SELECT 1 FROM city)
 AND NOT EXISTS(SELECT 1 FROM drug) AND NOT EXISTS(SELECT 1 FROM account)
 AND NOT EXISTS(SELECT 1 FROM medical_policy) AND NOT EXISTS(SELECT 1 FROM drugcompany);
CREATE TEMPORARY TABLE bc_n(n INT PRIMARY KEY);
INSERT INTO bc_n WITH RECURSIVE ns AS (SELECT 1 n UNION ALL SELECT n+1 FROM ns WHERE n<500) SELECT n FROM ns JOIN bc_guard ON ok=1;
START TRANSACTION;
INSERT INTO city(city_code,city_name) SELECT '330100','杭州' FROM bc_guard;
INSERT INTO city(city_code,city_name) SELECT '330200','宁波' FROM bc_guard;
INSERT INTO city(city_code,city_name) SELECT '210100','沈阳' FROM bc_guard;
INSERT INTO sale_location(id,pharmacy_name,address,city_code,phone,longitude,latitude)
SELECT n,concat('清和药店 ',n,' 店'),concat('示例路 ',n,' 号'),'330100',if(n=11,'0571-00000011',NULL),
120.12+mod(n-1,4)*0.025,30.30-floor((n-1)/4)*0.035 FROM bc_n WHERE n<=11
UNION ALL SELECT 12,'宁波示例药房','滨河路 1 号','330200',NULL,121.55,29.87 FROM bc_guard;
INSERT INTO sale_location(id,pharmacy_name,address,city_code,phone,longitude,latitude) SELECT n,concat('联调药房 ',n),concat('联调路 ',n,' 号'),'210100',NULL,
123.385+mod(n-13,11)*0.009,41.76+floor((n-13)/11)*0.009 FROM bc_n WHERE n BETWEEN 13 AND 100;
-- 仅作规模统计，不作为登录凭证。测试管理员与医师由主工程按真实登录流程另行提供。
INSERT INTO account(id,username,password_hash,role,status) SELECT n,concat('bc_it_',n),'!','DOCTOR','DISABLED' FROM bc_n WHERE n<=100;
INSERT INTO doctor(id,account_id,doctor_no,name,gender,phone,city_code)
SELECT n,n,concat('BC',n),concat('联调医师',n),'男',concat('130',lpad(n,8,'0')),'330100' FROM bc_n WHERE n<=100;
INSERT INTO drugcompany(company_id,company_name,phone,address) SELECT 1,'联调公司','0571-00000001','联调路' FROM bc_guard;
INSERT INTO medical_policy(id,title,message,category,reimbursement_rate,publish_date,effective_date)
SELECT 1,'联调政策','仅限测试','甲类',50,'2026-12-01','2026-12-01' FROM bc_guard;
INSERT INTO drug(drug_name,specification,price,company_id,insurance_policy_id) SELECT concat('联调药品',n),'10片',10,1,1 FROM bc_n ORDER BY n;
INSERT INTO sale_record(doctor_id,drug_id,location_id) SELECT 1,1,1 FROM bc_guard;
COMMIT;
SELECT city_code,COUNT(*) FROM sale_location GROUP BY city_code;
SELECT (SELECT COUNT(*) FROM doctor),(SELECT COUNT(*) FROM drug),(SELECT COUNT(*) FROM sale_location);
