package medical.policy.dto;

public record CityForm(String cityCode, String cityName, String remark) {
    public boolean valid() {
        return cityCode != null && cityCode.matches("[0-9]{1,12}")
                && cityName != null && !cityName.isBlank() && cityName.strip().length() <= 80
                && (remark == null || remark.length() <= 255);
    }
}
