package medical.catalog;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import javax.servlet.http.HttpServletRequest;
import java.util.*;
import java.math.BigDecimal;

@RestController
public class LocalReferences {
    private final JdbcTemplate db;
    LocalReferences(JdbcTemplate db){this.db=db;}

    @GetMapping({"/api/companies","/api/insurance-policies","/api/cities"})
    public Object choices(HttpServletRequest req){
        var rows=db.queryForList(switch(req.getRequestURI()){
            case "/api/companies" -> "SELECT CAST(company_id AS CHAR) id,company_name companyName FROM drugcompany";
            case "/api/insurance-policies" -> "SELECT CAST(id AS CHAR) id,title FROM medical_policy";
            default -> "SELECT city_code cityCode,city_name cityName FROM city";
        });
        return Map.of("total",rows.size(),"records",rows);
    }
    private static final String BASE=" FROM sale_location s JOIN city c ON c.city_code=s.city_code ";
    private static final String PUBLIC="s.pharmacy_name pharmacyName,s.address,c.city_name cityName,s.phone";
    private static final String FULL="SELECT CAST(s.id AS CHAR) id,s.city_code cityCode,s.longitude,s.latitude,"+PUBLIC+BASE;
    @GetMapping("/api/sale-locations")
    public Object locations(HttpServletRequest req,@RequestParam(defaultValue="") String cityCode,
            @RequestParam(defaultValue="") String keyword,@RequestParam(defaultValue="1") int page){
        String select=req.isUserInRole("ADMIN")?FULL:"SELECT "+PUBLIC+BASE;
        String filter="WHERE (?='' OR s.city_code=?) AND (LOCATE(?,s.pharmacy_name)>0 OR LOCATE(?,s.address)>0)";
        var rows=db.queryForList(select+filter+" ORDER BY s.id DESC LIMIT ?,10",cityCode,cityCode,keyword,keyword,(page-1)*10);
        return Map.of("records",rows,"total",db.queryForObject("SELECT COUNT(*)"+BASE+filter,Integer.class,cityCode,cityCode,keyword,keyword));
    }
    @GetMapping("/api/sale-locations/{id:[0-9]+}")
    public ResponseEntity<?> location(HttpServletRequest req,@PathVariable String id){
        if(!req.isUserInRole("ADMIN")) return ResponseEntity.status(403).build();
        var rows=db.queryForList(FULL+" WHERE s.id=?",id);
        return rows.isEmpty()?ResponseEntity.notFound().build():ResponseEntity.ok(rows.get(0));
    }
    public record Point(String pharmacyName,String cityCode,String address,String phone,BigDecimal longitude,BigDecimal latitude){}
    @RequestMapping(path={"/api/sale-locations","/api/sale-locations/{id:[0-9]+}"},method={RequestMethod.PUT,RequestMethod.POST})
    public ResponseEntity<?> save(HttpServletRequest req,@PathVariable(required=false) String id,@RequestBody Point p){
        if(!req.isUserInRole("ADMIN")) return ResponseEntity.status(403).build();
        if((id==null)!=req.getMethod().equals("POST") || p.longitude()==null || p.latitude()==null ||
           p.longitude().abs().compareTo(BigDecimal.valueOf(180))>0 || p.latitude().abs().compareTo(BigDecimal.valueOf(90))>0)
            return ResponseEntity.badRequest().build();
        if(id==null){
            var keys=new org.springframework.jdbc.support.GeneratedKeyHolder();
            db.update(connection -> {
                var stmt=connection.prepareStatement(
                    "INSERT INTO sale_location(pharmacy_name,city_code,address,phone,longitude,latitude) VALUES(?,?,?,?,?,?)",
                    java.sql.Statement.RETURN_GENERATED_KEYS);
                stmt.setString(1,p.pharmacyName());
                stmt.setString(2,p.cityCode());
                stmt.setString(3,p.address());
                stmt.setString(4,p.phone());
                stmt.setBigDecimal(5,p.longitude());
                stmt.setBigDecimal(6,p.latitude());
                return stmt;
            },keys);
            return ResponseEntity.status(201).body(Map.of("id",keys.getKey().toString()));
        }
        db.update("UPDATE sale_location SET pharmacy_name=?,city_code=?,address=?,phone=?,longitude=?,latitude=? WHERE id=?",
            p.pharmacyName(),p.cityCode(),p.address(),p.phone(),p.longitude(),p.latitude(),id);
        return location(req,id);
    }
}
