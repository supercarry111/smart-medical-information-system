package medical.location.param;

public record LocationQueryDTO(String cityCode, String keyword, int page, int pageSize) {
    public LocationQueryDTO {
        if (page < 1 || pageSize < 1 || pageSize > 100) {
            throw new IllegalArgumentException("分页参数不正确");
        }
        cityCode = cityCode.strip();
        keyword = keyword.strip();
    }

    public long offset() {
        return (page - 1L) * pageSize;
    }
}
