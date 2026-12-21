-- 仅在已建表且无记录的独立测试库执行
INSERT INTO city(city_code,city_name) VALUES('330100','杭州');
INSERT INTO account(username,password_hash,role) VALUES('sample','disabled','DOCTOR');
INSERT INTO doctor(account_id,doctor_no,name,gender,phone,city_code) VALUES(1,'D1','测试','男','13000000000','330100');
INSERT INTO sale_location(pharmacy_name,address,city_code,longitude,latitude) VALUES('测试店','示例路','330100',120.155070,30.274085);
INSERT INTO drugcompany(company_name,phone,address) VALUES('测试公司','123','示例路');
INSERT INTO medical_policy(title,message,category,reimbursement_rate,publish_date,effective_date) VALUES('测试政策','示例','甲类',50,CURRENT_DATE,CURRENT_DATE);
INSERT INTO drug(drug_name,specification,price,company_id,insurance_policy_id) VALUES('药品','10片',0,1,1);
INSERT INTO required_material(title,content) VALUES('材料',repeat('甲',4000));
INSERT INTO sale_record(doctor_id,drug_id,location_id) VALUES(1,1,1);
