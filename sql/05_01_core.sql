-- 尤天朗 | MySQL 8.0.45 | 目标结构，供空白测试库使用，不能直接迁移 bin_text。
-- 前置条件：当前库已有 drugcompany(company_id BIGINT 主键)，InnoDB。
-- 01 核心表
CREATE TABLE city (
 city_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '城市主键',
 city_number INT NULL COMMENT '旧库编号，供核对',
 city_code VARCHAR(12) NOT NULL COMMENT '行政区划代码',
 city_name VARCHAR(80) NOT NULL COMMENT '城市名称',
 remark VARCHAR(255) NULL COMMENT '城市备注',
 createtime DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
 updatetime DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最近修改时间',
 UNIQUE KEY uk_city_code(city_code),
 CONSTRAINT ck_city_code CHECK (city_code REGEXP '^[0-9]{1,12}$'),
 CONSTRAINT ck_city_name CHECK (CHAR_LENGTH(TRIM(city_name)) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE company_policy (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '政策主键',
 title VARCHAR(255) NOT NULL COMMENT '政策标题',
 message TEXT NOT NULL COMMENT '政策正文',
 company_id BIGINT NOT NULL COMMENT '所属公司主键',
 publish_date DATE NOT NULL COMMENT '资讯发布日期',
 create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '记录创建时间',
 update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最近修改时间',
 CONSTRAINT ck_cp_text CHECK (CHAR_LENGTH(TRIM(title))>0 AND CHAR_LENGTH(TRIM(message))>0),
 CONSTRAINT fk_cp_company FOREIGN KEY(company_id) REFERENCES drugcompany(company_id) ON DELETE RESTRICT,
 category VARCHAR(10) NOT NULL COMMENT '政策分类',
 CONSTRAINT ck_cp_category CHECK(category IN ('价格政策','合作政策','返利政策','其他')),
 KEY ix_cp_category(category,publish_date,id),
 KEY ix_cp_company(company_id,publish_date,id),
 KEY ix_cp_feed(publish_date,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE medical_policy (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '政策主键',
 title VARCHAR(255) NOT NULL COMMENT '政策标题',
 message TEXT NOT NULL COMMENT '政策正文',
 city_id BIGINT NULL COMMENT '适用城市主键，允许为空',
 category VARCHAR(10) NOT NULL COMMENT '医保类别',
 reimbursement_rate DECIMAL(5,2) NOT NULL COMMENT '百分数，范围0至100',
 publish_date DATE NOT NULL COMMENT '资讯发布日期',
 effective_date DATE NOT NULL COMMENT '政策生效日期',
 create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '记录创建时间',
 update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最近修改时间',
 CONSTRAINT ck_mp_text CHECK (CHAR_LENGTH(TRIM(title))>0 AND CHAR_LENGTH(TRIM(message))>0),
 CONSTRAINT ck_mp_category CHECK(category IN ('甲类','乙类','丙类','自费')),
 CONSTRAINT ck_mp_rate CHECK(reimbursement_rate BETWEEN 0 AND 100),
 CONSTRAINT fk_mp_city FOREIGN KEY(city_id) REFERENCES city(city_id) ON DELETE RESTRICT,
 KEY ix_mp_city(city_id),
 KEY ix_mp_category(category,publish_date,id),
 KEY ix_mp_feed(publish_date,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 02 首页资讯：由管理员面板调用，服务层校验身份。
SELECT source_type,id,title,publish_date FROM (
 SELECT 0 AS priority,'medical' AS source_type,id,title,publish_date
 FROM medical_policy WHERE publish_date<=CURRENT_DATE
 UNION ALL
 SELECT 1,'company',id,title,publish_date
 FROM company_policy WHERE publish_date<=CURRENT_DATE
) AS feed ORDER BY publish_date DESC,priority ASC,id DESC LIMIT 5;
