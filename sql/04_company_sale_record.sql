-- 第13组 智慧数字医疗信息管理系统
-- 04-孙智攀 负责表：company（建表顺序 4）、sale_record（建表顺序 10）
-- 依据：docs/02-概要设计/00-全组接口与字段约定.md
--       docs/02-概要设计/分模块/04-孙智攀-主外键与建表顺序.md
-- 适用：MySQL 8.0（本地验证 8.0.26），库名 smart_medical，InnoDB / utf8mb4 / utf8mb4_0900_ai_ci
-- 用法：本文件为分表脚本，执行前需已建库并存在其引用的父表：
--       company      无外键依赖，可在 city、account、doctor 之后随时执行
--       sale_record  依赖 doctor(id)、medicine(id)、sale_location(id)，须最后执行
--       外键列与被引用列的类型、字符集、排序规则必须完全一致

SET NAMES utf8mb4;

-- ---------------------------------------------------------------
-- 4. company 医药公司（UC-07；被 medicine、company_policy 引用）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `company` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '公司编号',
  `name`        VARCHAR(100)    NOT NULL                COMMENT '公司名称，全局唯一（忽略大小写比较）',
  `phone`       VARCHAR(32)     DEFAULT NULL            COMMENT '联系电话，选填',
  `address`     VARCHAR(255)    DEFAULT NULL            COMMENT '公司地址，选填',
  `description` VARCHAR(500)    DEFAULT NULL            COMMENT '公司简介，选填',
  `created_at`  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at`  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_company_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='医药公司（UC-07）';

-- ---------------------------------------------------------------
-- 10. sale_record 销售记录（预置引用数据，不开放交易页面与写接口）
--     医师、药品、销售地点三项引用均受限，删除前按 BR-02 计数
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sale_record` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '记录编号',
  `doctor_id`   BIGINT UNSIGNED NOT NULL                COMMENT '医师编号，引用 doctor.id',
  `medicine_id` BIGINT UNSIGNED NOT NULL                COMMENT '药品编号，引用 medicine.id',
  `location_id` BIGINT UNSIGNED NOT NULL                COMMENT '销售地点编号，引用 sale_location.id',
  `sale_date`   DATE            NOT NULL                COMMENT '销售日期',
  `quantity`    INT UNSIGNED    NOT NULL DEFAULT 1      COMMENT '数量',
  `amount`      DECIMAL(10,2)   DEFAULT NULL            COMMENT '金额，选填',
  `remark`      VARCHAR(255)    DEFAULT NULL            COMMENT '备注，选填',
  `created_at`  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  KEY `idx_sale_record_doctor` (`doctor_id`),
  KEY `idx_sale_record_medicine` (`medicine_id`),
  KEY `idx_sale_record_location` (`location_id`),
  KEY `idx_sale_record_date` (`sale_date`),
  CONSTRAINT `fk_sale_record_doctor`   FOREIGN KEY (`doctor_id`)   REFERENCES `doctor` (`id`)         ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_sale_record_medicine` FOREIGN KEY (`medicine_id`) REFERENCES `medicine` (`id`)       ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_sale_record_location` FOREIGN KEY (`location_id`) REFERENCES `sale_location` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='销售记录（预置引用数据）';
