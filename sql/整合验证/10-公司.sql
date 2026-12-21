-- 组长整合候选，依照需求表6和05_01_core.sql的有符号公司主键
CREATE TABLE drugcompany (
 company_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '公司主键',
 company_name VARCHAR(100) NOT NULL COMMENT '公司名称',
 phone VARCHAR(32) NOT NULL COMMENT '联系电话',
 address VARCHAR(255) NOT NULL COMMENT '经营地址',
 introduction TEXT NULL COMMENT '公司简介',
 UNIQUE KEY uk_company_name(company_name),
 CHECK (CHAR_LENGTH(TRIM(company_name))>0 AND CHAR_LENGTH(TRIM(phone))>0 AND CHAR_LENGTH(TRIM(address))>0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='医药公司';
