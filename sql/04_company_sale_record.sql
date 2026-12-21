-- 第13组 智慧数字医疗信息管理系统
-- 04-孙智攀 负责表：drugcompany（建表顺序 4）、sale_record（建表顺序 10）
-- 依据：需求分析说明书 V1.0、docs/02-概要设计/00-全组接口与字段约定.md、
--       docs/02-概要设计/U+差异复核与交接.md、合稿 V0.9 sql/整合验证/
-- 口径：表名/主键对齐合稿 V0.9 —— company→drugcompany(company_id)、medicine→drug、
--       medical_insurance_policy→medical_policy；公司/医保政策/网点为有符号 BIGINT，
--       医师/药品为 BIGINT UNSIGNED，外键逐列匹配。
-- 索引状态（旧版差异已消除）：早期合稿 10-公司.sql 使用普通索引 ix_company_name，本稿曾改为
--       UNIQUE uk_company_name 以兜底并发重名（409）；合稿 4790df8 已同步为同一唯一索引，
--       当前两者列名、类型、CHECK 与索引完全一致，合库时无需再改索引。
-- 适用：MySQL 8.0（合稿空库验证 8.0.46），库名 smart_medical，
--       InnoDB / utf8mb4 / utf8mb4_0900_ai_ci
-- 用法：分表脚本。执行前须已有 city、account、doctor、company_policy、medical_policy、
--       drug、sale_location；drugcompany 无外键依赖，sale_record 须最后执行。

SET NAMES utf8mb4;

-- ---------------------------------------------------------------
-- 4. drugcompany 医药公司（UC-07；被 drug.company_id、company_policy.company_id 引用）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `drugcompany` (
  `company_id`   BIGINT       NOT NULL AUTO_INCREMENT COMMENT '公司主键',
  `company_name` VARCHAR(100) NOT NULL COMMENT '公司名称，唯一（uk_company_name）',
  `phone`        VARCHAR(32)  NOT NULL COMMENT '联系电话，必填',
  `address`      VARCHAR(255) NOT NULL COMMENT '公司地址，必填',
  `introduction` TEXT         NULL DEFAULT NULL COMMENT '公司简介，选填',
  PRIMARY KEY (`company_id`),
  UNIQUE KEY `uk_company_name` (`company_name`),
  CONSTRAINT `ck_company_text` CHECK (
    CHAR_LENGTH(TRIM(`company_name`)) > 0
    AND CHAR_LENGTH(TRIM(`phone`)) > 0
    AND CHAR_LENGTH(TRIM(`address`)) > 0
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='医药公司';

-- ---------------------------------------------------------------
-- 10. sale_record 销售记录（仅预置引用校验数据，不开放交易页面与写接口）
--     医师、药品、销售地点三项引用均 RESTRICT；location_id 有符号，与 sale_location.id 同型
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sale_record` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '记录编号',
  `doctor_id`   BIGINT UNSIGNED NOT NULL COMMENT '医师编号，引用 doctor.id',
  `drug_id`     BIGINT UNSIGNED NOT NULL COMMENT '药品编号，引用 drug.id',
  `location_id` BIGINT          NOT NULL COMMENT '销售地点编号，引用 sale_location.id（有符号）',
  PRIMARY KEY (`id`),
  KEY `ix_ref_doctor` (`doctor_id`),
  KEY `ix_ref_drug` (`drug_id`),
  KEY `ix_ref_loc` (`location_id`),
  CONSTRAINT `fk_record_doc` FOREIGN KEY (`doctor_id`)
    REFERENCES `doctor` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_record_drug` FOREIGN KEY (`drug_id`)
    REFERENCES `drug` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_record_loc` FOREIGN KEY (`location_id`)
    REFERENCES `sale_location` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='销售记录（仅预置引用数据）';
