-- MySQL 8.0.18+ | 先创建 city(city_id 主键，city_code VARCHAR(12) UNIQUE KEY)，字符集与下表一致
-- 销售记录由数据库统稿人建表，doctor_id BIGINT UNSIGNED REFERENCES doctor(id) ON DELETE RESTRICT
CREATE TABLE account (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '账号主键',
  username VARCHAR(64) NOT NULL COMMENT '登录名，独立于可修改的医师编号',
  password_hash VARCHAR(255) NOT NULL COMMENT '加盐哈希，不存明文',
  role ENUM('ADMIN','DOCTOR') NOT NULL COMMENT '管理或只读角色',
  status ENUM('ENABLED','DISABLED') NOT NULL DEFAULT 'ENABLED' COMMENT '停用后拒绝访问',
  token_version INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '改密或停用时递增，撤销旧凭证',
  PRIMARY KEY(id), UNIQUE KEY uk_account_username(username),
  CONSTRAINT ck_account_username CHECK (CHAR_LENGTH(TRIM(username)) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='登录账号';

CREATE TABLE doctor (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '医师主键，供销售记录引用',
  account_id BIGINT UNSIGNED NOT NULL COMMENT '一人一账号',
  doctor_no VARCHAR(32) NOT NULL COMMENT '业务编号，写入前去首尾空格',
  name VARCHAR(64) NOT NULL COMMENT '姓名',
  gender VARCHAR(12) NOT NULL COMMENT '性别',
  phone VARCHAR(11) NOT NULL COMMENT '手机号，服务端校验格式',
  age INT UNSIGNED NULL DEFAULT NULL COMMENT '年龄，未知时为空',
  city_code VARCHAR(12) NOT NULL COMMENT '所属城市代码',
  title VARCHAR(16) NULL DEFAULT NULL COMMENT '职称，新建必选，允许存量缺失',
  department VARCHAR(16) NULL DEFAULT NULL COMMENT '科室，其他与空值分开统计',
  PRIMARY KEY(id), UNIQUE KEY uk_doctor_no(doctor_no), UNIQUE KEY uk_doctor_account(account_id),
  KEY ix_doctor_city(city_code,id), KEY ix_doctor_title_dept(title,department),
  CONSTRAINT fk_doctor_account FOREIGN KEY(account_id) REFERENCES account(id) ON DELETE RESTRICT,
  CONSTRAINT fk_doctor_city FOREIGN KEY(city_code) REFERENCES city(city_code) ON DELETE RESTRICT,
  CONSTRAINT ck_doctor_no CHECK (CHAR_LENGTH(doctor_no)>0 AND CHAR_LENGTH(doctor_no)=CHAR_LENGTH(TRIM(doctor_no))),
  CONSTRAINT ck_doctor_text CHECK (CHAR_LENGTH(TRIM(name))>0 AND CHAR_LENGTH(TRIM(gender))>0),
  CONSTRAINT ck_doctor_title CHECK (title IN ('主任医师','副主任医师','主治医师','住院医师','医师')),
  CONSTRAINT ck_doctor_dept CHECK (department IN ('内科','外科','儿科','妇产科','急诊科','口腔科','眼科','其他'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='医师档案';
