package medical.location.vo;

import java.math.BigDecimal;

public record LocationVO(String id, String pharmacyName, String address, String cityCode, String cityName,
                         String phone, BigDecimal longitude, BigDecimal latitude) {}
