-- 李添乐 | MySQL 8.0.18+，仅用独立空库。先建 drugcompany、medical_policy。
-- 与整合稿 40 中同名两表二选一。使用本文件后仅接续 40 的 sale_location 和 sale_record。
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
