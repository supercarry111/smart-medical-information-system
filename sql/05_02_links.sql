-- 尤天朗 | 跨组联调建议，仅在空白联调库中执行一次。
-- 先执行 05_01_core.sql。要求 doctor、sale、drug 已存在且为空、没有下列列。
-- 在存量库中须先核实映射、回填并检查孤立记录，不可直接运行。
ALTER TABLE doctor
 ADD COLUMN city_code VARCHAR(12) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
 ADD CONSTRAINT fk_doctor_city FOREIGN KEY(city_code) REFERENCES city(city_code) ON DELETE RESTRICT;
ALTER TABLE sale
 ADD COLUMN city_code VARCHAR(12) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
 ADD CONSTRAINT fk_sale_city FOREIGN KEY(city_code) REFERENCES city(city_code) ON DELETE RESTRICT;
ALTER TABLE drug
 ADD COLUMN medical_policy_id BIGINT NOT NULL,
 ADD COLUMN company_id BIGINT NOT NULL,
 ADD CONSTRAINT fk_drug_policy FOREIGN KEY(medical_policy_id) REFERENCES medical_policy(id) ON DELETE RESTRICT,
 ADD CONSTRAINT fk_drug_company FOREIGN KEY(company_id) REFERENCES drugcompany(company_id) ON DELETE RESTRICT;
