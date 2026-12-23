package medical.policy.service;

import java.util.Map;
import medical.policy.dto.CityForm;
import medical.policy.entity.City;
import medical.policy.mapper.CityMapper;
import medical.policy.param.CityParam;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CityService {
    private final CityMapper mapper;

    public CityService(CityMapper mapper) {
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public Map<String,Object> page(CityParam query) {
        return Map.of("total", mapper.count(query.keyword()), "records", mapper.list(query));
    }

    public Map<String,String> create(CityForm form) {
        if (!form.valid()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "城市字段无效");
        }
        mapper.insert(form);
        return Map.of("cityCode", form.cityCode());
    }

    @Transactional
    public void delete(String code) {
        if (!code.matches("[0-9]{1,12}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "城市代码无效");
        }
        City city = mapper.lock(code).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "记录不存在"));
        String source = mapper.firstReference(city);
        if (source != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "城市仍被引用：" + source);
        }
        mapper.delete(city.cityId());
    }
}
