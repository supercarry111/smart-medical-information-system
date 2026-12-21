-- 林岳韬 · 销售地点单表稿，依据 40-业务关联.sql 的 sale_location 定义。
-- 仅用于已有 city 表且尚未创建 sale_location 的独立测试库。
-- 整合验证只执行 README 中的四份脚本，请勿追加本文件。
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
