package medical.location;

import java.util.Map;
import medical.identity.AuthService.Actor;
import medical.location.dto.LocationForm;
import medical.location.param.LocationQueryDTO;
import medical.location.service.LocationService;
import medical.location.vo.LocationVO;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sale-locations")
public class LocationController {
    private final LocationService service;

    public LocationController(LocationService service) {
        this.service = service;
    }

    @GetMapping
    public Map<String,Object> page(@AuthenticationPrincipal Actor actor,
            @RequestParam(defaultValue="") String cityCode, @RequestParam(defaultValue="") String keyword,
            @RequestParam(defaultValue="1") int page, @RequestParam(defaultValue="10") int pageSize) {
        return service.page("ADMIN".equals(actor.role()), new LocationQueryDTO(cityCode, keyword, page, pageSize));
    }

    @GetMapping("/{id}")
    public LocationVO detail(@PathVariable long id) {
        return service.detail(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,String> create(@RequestBody LocationForm form) {
        return service.create(form);
    }

    @PutMapping("/{id}")
    public LocationVO update(@PathVariable long id, @RequestBody LocationForm form) {
        return service.update(id, form);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        service.delete(id);
    }
}
