package medical.policy;

import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RestController
@RequestMapping("/api")
public class PolicyController {
    private final PolicyService service;
    public PolicyController(PolicyService service){this.service=service;}
    @GetMapping("/{type:cities|company-policies|insurance-policies}")
    public Map<String,Object> page(@PathVariable String type,@RequestParam(defaultValue="") String keyword,
        @RequestParam(defaultValue="") String companyId,@RequestParam(defaultValue="") String category,
        @RequestParam(defaultValue="1") int page,@RequestParam(defaultValue="10") int pageSize){
        return service.page(type,keyword.strip(),companyId,category,page,pageSize);
    }
    @PostMapping("/cities") @ResponseStatus(HttpStatus.CREATED)
    public Map<String,String> city(@RequestBody CityForm form){return service.city(form);}
    @DeleteMapping("/cities/{code}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeCity(@PathVariable String code){service.removeCity(code);}

    @PostMapping("/{type:company-policies|insurance-policies}") @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> add(@PathVariable String type,@RequestBody PolicyForm form){return service.save(type,null,form);}
    @PutMapping("/{type:company-policies|insurance-policies}/{id}")
    public Map<String,Object> update(@PathVariable String type,@PathVariable long id,@RequestBody PolicyForm form){return service.save(type,id,form);}
    @DeleteMapping("/{type:company-policies|insurance-policies}/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String type,@PathVariable long id){service.delete(type,id);}
}
record CityForm(String cityCode,String cityName,String remark){}
record PolicyForm(String title,String message,String category,LocalDate publishDate,String companyId,
                  String cityCode,BigDecimal reimbursementRate,LocalDate effectiveDate){}

@Service
class PolicyService {
    private final JdbcTemplate db;
    PolicyService(JdbcTemplate db){this.db=db;}
    private static final String CITY="c.city_code cityCode,c.city_name cityName,c.remark";
    private static final String COMMON="CAST(p.id AS CHAR) id,p.title,p.message,p.category,DATE_FORMAT(p.publish_date,'%Y-%m-%d') publishDate,";
    private static final String COMPANY=COMMON+"CAST(p.company_id AS CHAR) companyId,c.company_name companyName";
    private static final String MED=COMMON+"c.city_code cityCode,c.city_name cityName,p.reimbursement_rate reimbursementRate,DATE_FORMAT(p.effective_date,'%Y-%m-%d') effectiveDate";
    private static final String CP=" FROM company_policy p JOIN drugcompany c ON p.company_id=c.company_id ";
    private static final String MP=" FROM medical_policy p LEFT JOIN city c ON p.city_id=c.city_id ";
    private static final Set<String> CATEGORIES=Set.of("价格政策","合作政策","返利政策","其他");
    private static final Set<String> INSURANCE=Set.of("甲类","乙类","丙类","自费");

    private static void check(boolean yes,String reason){
        if(!yes)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,reason);
    }
    private static void found(boolean yes){
        if(!yes)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"记录不存在");
    }
    private static boolean code(String s){return s!=null && s.matches("[0-9]{1,12}");}
    private static boolean valid(String s,int n){return s!=null && !s.isBlank() && s.strip().length()<=n;}

    @Transactional(readOnly=true)
    public Map<String,Object> page(String type,String k,String company,String category,int page,int size){
        check(page>0 && size>0 && size<=100,"分页参数不正确");
        List<Object> args=new ArrayList<>();
        String fields,from,order;
        if(type.equals("cities")){
            fields=CITY;from=" FROM city c WHERE (LOCATE(?,c.city_name)>0 OR LOCATE(?,c.city_code)>0)";
            order="c.city_id DESC";Collections.addAll(args,k,k);
        }else{
            boolean cp=type.equals("company-policies");
            fields=cp?COMPANY:MED;order="p.publish_date DESC,p.id DESC";
            from=(cp?CP:MP)+"WHERE (LOCATE(?,p.title)>0 OR LOCATE(?,p.message)>0";
            Collections.addAll(args,k,k);
            if(!cp){
                from+=" OR LOCATE(?,c.city_code)>0 OR LOCATE(?,c.city_name)>0";
                Collections.addAll(args,k,k);
            }
            from+=")";
            if(cp && !company.isEmpty()){
                check(company.matches("[1-9][0-9]{0,18}"),"公司编号无效");
                from+=" AND p.company_id=?";args.add(company);
            }
            if(!category.isEmpty()){
                check((cp?CATEGORIES:INSURANCE).contains(category),"分类无效");
                from+=" AND p.category=?";args.add(category);
            }
        }
        var total=db.queryForObject("SELECT COUNT(*)"+from,Long.class,args.toArray());
        Collections.addAll(args,size,(page-1L)*size);
        var rows=db.queryForList("SELECT "+fields+from+" ORDER BY "+order+" LIMIT ? OFFSET ?",args.toArray());
        return Map.of("total",total,"records",rows);
    }
    public Map<String,String> city(CityForm city){
        check(code(city.cityCode()) && valid(city.cityName(),80) && (city.remark()==null || city.remark().length()<=255),"城市字段无效");
        db.update("INSERT INTO city(city_code,city_name,remark) VALUES(?,?,?)",city.cityCode(),city.cityName().strip(),city.remark());
        return Map.of("cityCode",city.cityCode());
    }
    @Transactional
    public void removeCity(String key){
        check(code(key),"城市代码无效");
        var rows=db.queryForList("SELECT city_id FROM city WHERE city_code=? FOR UPDATE",Long.class,key);
        found(!rows.isEmpty());
        for(String table:List.of("doctor","sale_location","medical_policy")){
            boolean policy=table.equals("medical_policy");
            if(db.queryForObject("SELECT EXISTS(SELECT 1 FROM "+table+" WHERE "+(policy?"city_id":"city_code")+"=?)",
                    Boolean.class,policy?rows.get(0):key))
                throw new ResponseStatusException(HttpStatus.CONFLICT,"城市仍被引用："+table);
        }
        db.update("DELETE FROM city WHERE city_code=?",key);
    }
    @Transactional
    public Map<String,Object> save(String type,Long id,PolicyForm f){
        boolean cp=type.equals("company-policies");
        check(valid(f.title(),255) && valid(f.message(),65535) && f.message().getBytes(java.nio.charset.StandardCharsets.UTF_8).length<=65535 &&
            f.publishDate()!=null,"请核对标题、正文与发布日期");
        check(f.category()!=null && (cp?CATEGORIES:INSURANCE).contains(f.category()),"分类无效");
        String table=cp?"company_policy":"medical_policy";
        if(id!=null)found(!db.queryForList("SELECT id FROM "+table+" WHERE id=? FOR UPDATE",id).isEmpty());
        String assignments="title=?,message=?,category=?,publish_date=?";
        var args=new ArrayList<Object>(List.of(f.title().strip(),f.message().strip(),f.category(),f.publishDate()));
        if(cp){
            check(f.companyId()!=null && f.companyId().matches("[1-9][0-9]{0,18}") &&
                !db.queryForList("SELECT company_id FROM drugcompany WHERE company_id=? FOR SHARE",f.companyId()).isEmpty(),"公司无效");
            assignments+=",company_id=?";args.add(f.companyId());
        }else{
            BigDecimal rate=f.reimbursementRate();
            check(rate!=null && rate.signum()>=0 && rate.compareTo(BigDecimal.valueOf(100))<=0 && rate.scale()<=2 &&
                f.effectiveDate()!=null,"报销比例或生效日期无效");
            Long city=null;
            if(f.cityCode()!=null){
                check(code(f.cityCode()),"城市代码无效");
                var ids=db.queryForList("SELECT city_id FROM city WHERE city_code=? FOR SHARE",Long.class,f.cityCode());
                check(!ids.isEmpty(),"城市无效");city=ids.get(0);
            }
            assignments+=",reimbursement_rate=?,effective_date=?,city_id=?";
            Collections.addAll(args,rate,f.effectiveDate(),city);
        }
        if(id==null){
            db.update("INSERT INTO "+table+" SET "+assignments,args.toArray());
            return Map.of("id",db.queryForObject("SELECT LAST_INSERT_ID()",String.class));
        }
        args.add(id);
        db.update("UPDATE "+table+" SET "+assignments+" WHERE id=?",args.toArray());
        return db.queryForMap("SELECT "+(cp?COMPANY+CP:MED+MP)+"WHERE p.id=?",id);
    }
    public void delete(String type,long id){
        String table=type.equals("company-policies")?"company_policy":"medical_policy";
        found(db.update("DELETE FROM "+table+" WHERE id=?",id)==1);
    }
}
