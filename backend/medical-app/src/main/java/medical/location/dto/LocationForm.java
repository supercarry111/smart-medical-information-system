package medical.location.dto;

import java.math.BigDecimal;
import java.math.RoundingMode;
import medical.ApiErrors.InvalidField;

public record LocationForm(String pharmacyName,String address,String cityCode,String phone,BigDecimal longitude,BigDecimal latitude){
    public LocationForm {
        if (pharmacyName==null || pharmacyName.isBlank() || pharmacyName.strip().length()>100)
            throw new InvalidField("pharmacyName","药店名称应为 1 至 100 个字符");
        if (address==null || address.isBlank() || address.strip().length()>255)
            throw new InvalidField("address","地址应为 1 至 255 个字符");
        if (cityCode==null || !cityCode.matches("[0-9]{1,12}"))
            throw new InvalidField("cityCode","城市代码格式无效");
        if (phone!=null && phone.strip().length()>32)
            throw new InvalidField("phone","联系电话最多 32 个字符");
        pharmacyName=pharmacyName.strip();
        address=address.strip();
        phone=phone==null||phone.isBlank()?null:phone.strip();
        longitude=coordinate("longitude",longitude,180);
        latitude=coordinate("latitude",latitude,90);
    }
    private static BigDecimal coordinate(String field,BigDecimal value,int limit){
        if(value==null || value.abs().compareTo(BigDecimal.valueOf(limit))>0 || Math.abs((long)value.scale())>100)
            throw new InvalidField(field,"坐标无效");
        return value.setScale(6,RoundingMode.HALF_UP);
    }
}
