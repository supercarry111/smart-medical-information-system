package medical.location.service;

import java.util.Map;
import medical.ApiErrors.InvalidField;
import medical.ApiErrors.SaleReference;
import medical.location.dto.LocationForm;
import medical.location.entity.SaleLocation;
import medical.location.mapper.LocationMapper;
import medical.location.param.LocationQueryDTO;
import medical.location.vo.LocationVO;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LocationService {
    private final LocationMapper mapper;

    public LocationService(LocationMapper mapper) {
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public Map<String,Object> page(boolean admin, LocationQueryDTO query) {
        return Map.of("total", mapper.count(query),
                "records", admin ? mapper.list(query) : mapper.doctorList(query));
    }

    private ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "网点不存在");
    }

    public LocationVO detail(long id) {
        return mapper.detail(id).orElseThrow(this::missing);
    }

    private void checkCity(String code) {
        if (!mapper.lockCity(code)) {
            throw new InvalidField("cityCode", "城市已失效");
        }
    }

    @Transactional
    public Map<String,String> create(LocationForm form) {
        checkCity(form.cityCode());
        return Map.of("id", mapper.insert(SaleLocation.from(null, form)));
    }

    @Transactional
    public LocationVO update(long id, LocationForm form) {
        if (!mapper.lock(id)) throw missing();
        checkCity(form.cityCode());
        mapper.update(SaleLocation.from(id, form));
        return detail(id);
    }

    @Transactional
    public void delete(long id) {
        if (!mapper.lock(id)) throw missing();
        if (mapper.hasSales(id)) {
            throw new SaleReference("网点仍被销售记录引用");
        }
        mapper.delete(id);
    }
}
