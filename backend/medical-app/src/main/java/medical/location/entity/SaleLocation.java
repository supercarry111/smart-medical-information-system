package medical.location.entity;

import java.math.BigDecimal;
import medical.location.dto.LocationForm;

public record SaleLocation(Long id, String pharmacyName, String address, String cityCode, String phone,
                           BigDecimal longitude, BigDecimal latitude) {
    public static SaleLocation from(Long id, LocationForm form) {
        return new SaleLocation(id, form.pharmacyName(), form.address(), form.cityCode(), form.phone(),
                form.longitude(), form.latitude());
    }
}
