package medical.policy.param;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public record CityParam(String keyword, int page, int pageSize) {
    public CityParam {
        if (page < 1 || pageSize < 1 || pageSize > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "分页参数不正确");
        }
        keyword = keyword.strip();
    }

    public long offset() {
        return (page - 1L) * pageSize;
    }
}
