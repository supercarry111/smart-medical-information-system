package medical.policy.entity;

import java.time.LocalDateTime;

public record City(long cityId, Integer cityNumber, String cityCode, String cityName,
                   String remark, LocalDateTime createtime, LocalDateTime updatetime) {}
