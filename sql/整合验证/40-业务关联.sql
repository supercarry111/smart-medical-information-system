-- 组长整合候选。使用 05_01_core 和 01-account-doctor 已经建立的表。
CREATE TABLE drug (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '药品主键',
 drug_name VARCHAR(100) NOT NULL COMMENT '药品名称',
 specification VARCHAR(100) NOT NULL COMMENT '规格',
 price DECIMAL(10,2) NOT NULL COMMENT '单价（元）',
 company_id BIGINT NOT NULL COMMENT '所属公司',
 insurance_policy_id BIGINT NOT NULL COMMENT '医保政策',
 image_path VARCHAR(255) NULL DEFAULT NULL COMMENT '可选图片相对路径',
 KEY ix_drug_name(drug_name),
 KEY ix_drug_company(company_id), KEY ix_drug_policy(insurance_policy_id),
 CONSTRAINT fk_drug_company FOREIGN KEY(company_id) REFERENCES drugcompany(company_id) ON DELETE RESTRICT,
 CONSTRAINT fk_drug_policy FOREIGN KEY(insurance_policy_id) REFERENCES medical_policy(id) ON DELETE RESTRICT,
 CHECK (price>=0 AND CHAR_LENGTH(TRIM(drug_name))>0 AND CHAR_LENGTH(TRIM(specification))>0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='药品';
CREATE TABLE required_material (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '独立编号',
 title VARCHAR(100) NOT NULL COMMENT '报销事项',
 content TEXT NOT NULL COMMENT '材料清单',
 KEY ix_material_title(title),
 CHECK (CHAR_LENGTH(TRIM(title))>0 AND CHAR_LENGTH(TRIM(content)) BETWEEN 1 AND 4000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='报销必备材料';
CREATE TABLE sale_location (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '网点主键',
 pharmacy_name VARCHAR(100) NOT NULL COMMENT '药店名称',
 phone VARCHAR(32) NULL DEFAULT NULL COMMENT '选填电话',
 address VARCHAR(255) NOT NULL COMMENT '详细地址',
 city_code VARCHAR(12) NOT NULL COMMENT '城市行政代码',
 longitude DECIMAL(10,6) NOT NULL COMMENT '经度',
 latitude DECIMAL(10,6) NOT NULL COMMENT '纬度',
 KEY ix_location_city(city_code,id),
 CONSTRAINT fk_loc_city FOREIGN KEY(city_code) REFERENCES city(city_code) ON DELETE RESTRICT,
 CHECK (longitude BETWEEN -180 AND 180 AND latitude BETWEEN -90 AND 90),
 CHECK (CHAR_LENGTH(TRIM(pharmacy_name))>0 AND CHAR_LENGTH(TRIM(address))>0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='网点及地图点位';
CREATE TABLE sale_record (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '预置记录编号',
 doctor_id BIGINT UNSIGNED NOT NULL COMMENT '医师稳定主键',
 drug_id BIGINT UNSIGNED NOT NULL COMMENT '药品主键',
 location_id BIGINT NOT NULL COMMENT '网点主键',
 KEY ix_ref_doctor(doctor_id), KEY ix_ref_drug(drug_id), KEY ix_ref_loc(location_id),
 CONSTRAINT fk_record_doc FOREIGN KEY(doctor_id) REFERENCES doctor(id) ON DELETE RESTRICT,
 CONSTRAINT fk_record_drug FOREIGN KEY(drug_id) REFERENCES drug(id) ON DELETE RESTRICT,
 CONSTRAINT fk_record_loc FOREIGN KEY(location_id) REFERENCES sale_location(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='仅作引用校验，不提供交易入口';
