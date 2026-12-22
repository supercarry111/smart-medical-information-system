package medical.location;

import medical.ApiErrors.InvalidField;
import medical.ApiErrors.SaleReference;
import java.math.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import medical.identity.AuthService.Actor;

@RestController
@RequestMapping("/api/sale-locations")
public class LocationController {
    private final LocationService service;
    public LocationController(LocationService service){this.service=service;}
    @GetMapping
    public Map<String,Object> page(@AuthenticationPrincipal Actor actor,
            @RequestParam(defaultValue="") String cityCode,@RequestParam(defaultValue="") String keyword,
            @RequestParam(defaultValue="1") int page,@RequestParam(defaultValue="10") int pageSize){
        return service.page(actor.role().equals("ADMIN"),cityCode.strip(),keyword.strip(),page,pageSize);
    }
    @GetMapping("/{id}") public Map<String,Object> detail(@PathVariable long id){return service.detail(id);}
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public Map<String,String> create(@RequestBody LocationForm form){return service.create(form);}
    @PutMapping("/{id}")
    public Map<String,Object> update(@PathVariable long id,@RequestBody LocationForm form){return service.update(id,form);}
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id){service.delete(id);}
}

record LocationForm(String pharmacyName,String address,String cityCode,String phone,BigDecimal longitude,BigDecimal latitude){
    LocationForm{
        if (pharmacyName==null || pharmacyName.isBlank() || pharmacyName.strip().length()>100)
            throw new InvalidField("pharmacyName","药店名称应为 1 至 100 个字符");
        if (address==null || address.isBlank() || address.strip().length()>255)
            throw new InvalidField("address","地址应为 1 至 255 个字符");
        if (cityCode==null || !cityCode.matches("[0-9]{1,12}"))
            throw new InvalidField("cityCode","城市代码格式无效");
        if (phone!=null && phone.strip().length()>32)
            throw new InvalidField("phone","联系电话最多 32 个字符");
        pharmacyName=pharmacyName.strip();address=address.strip();
        phone=phone==null||phone.isBlank()?null:phone.strip();
        longitude=coordinate("longitude",longitude,180);latitude=coordinate("latitude",latitude,90);
    }
    private static BigDecimal coordinate(String field,BigDecimal value,int limit){
        if(value==null || value.abs().compareTo(BigDecimal.valueOf(limit))>0 || Math.abs((long)value.scale())>100)
            throw new InvalidField(field,"坐标无效");
        return value.setScale(6,RoundingMode.HALF_UP);
    }
}

@Service
class LocationService {
    private final JdbcTemplate db;
    LocationService(JdbcTemplate db){this.db=db;}
    private static final String READ="s.pharmacy_name pharmacyName,s.address,c.city_name cityName,s.phone";
    private static final String ADMIN=READ+",CAST(s.id AS CHAR) id,s.city_code cityCode,s.longitude,s.latitude";
    private static final String FROM=" FROM sale_location s JOIN city c ON c.city_code=s.city_code ";
    @Transactional(readOnly=true)
    public Map<String,Object> page(boolean admin,String city,String keyword,int page,int size){
        if(page<1 || size<1 || size>100)throw new IllegalArgumentException();
        String filter=FROM+"WHERE (?='' OR s.city_code=?) AND (LOCATE(?,s.pharmacy_name)>0 OR LOCATE(?,s.address)>0)";
        var total=db.queryForObject("SELECT COUNT(*)"+filter,Long.class,city,city,keyword,keyword);
        return Map.of("total",total,"records",db.queryForList("SELECT "+(admin?ADMIN:READ)+filter+" ORDER BY s.id DESC LIMIT ? OFFSET ?",
            city,city,keyword,keyword,size,(page-1L)*size));
    }
    private ResponseStatusException missing(){return new ResponseStatusException(HttpStatus.NOT_FOUND,"网点不存在");}
    public Map<String,Object> detail(long id){
        var rows=db.queryForList("SELECT "+ADMIN+FROM+"WHERE s.id=?",id);
        if(rows.isEmpty())throw missing();
        return rows.get(0);
    }
    private void lock(long id){
        if(db.queryForList("SELECT id FROM sale_location WHERE id=? FOR UPDATE",id).isEmpty())throw missing();
    }
    private void check(LocationForm f){
        if(db.queryForList("SELECT city_id FROM city WHERE city_code=? FOR SHARE",f.cityCode()).isEmpty())
            throw new InvalidField("cityCode","城市已失效");
    }
    @Transactional
    public Map<String,String> create(LocationForm f){
        check(f);
        db.update("INSERT INTO sale_location(pharmacy_name,address,city_code,phone,longitude,latitude) VALUES (?,?,?,?,?,?)",
            f.pharmacyName(),f.address(),f.cityCode(),f.phone(),f.longitude(),f.latitude());
        return Map.of("id",db.queryForObject("SELECT LAST_INSERT_ID()",String.class));
    }
    @Transactional
    public Map<String,Object> update(long id,LocationForm f){
        lock(id);check(f);
        db.update("UPDATE sale_location SET pharmacy_name=?,address=?,city_code=?,phone=?,longitude=?,latitude=? WHERE id=?",
            f.pharmacyName(),f.address(),f.cityCode(),f.phone(),f.longitude(),f.latitude(),id);
        return detail(id);
    }
    @Transactional
    public void delete(long id){
        lock(id);
        if(db.queryForObject("SELECT EXISTS(SELECT 1 FROM sale_record WHERE location_id=?)",Boolean.class,id))
            throw new SaleReference("网点仍被销售记录引用");
        db.update("DELETE FROM sale_location WHERE id=?",id);
    }
}
