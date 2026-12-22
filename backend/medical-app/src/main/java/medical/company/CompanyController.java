package medical.company;

import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.dao.DuplicateKeyException;

@RestController
@RequestMapping("/api/companies")
public class CompanyController {
    private final CompanyService companyService;
    public CompanyController(CompanyService service){this.companyService=service;}
    @ExceptionHandler(CompanyConflict.class) @ResponseStatus(HttpStatus.CONFLICT)
    public Map<String,Object> conflict(CompanyConflict ex){
        return Map.of("message","公司仍被药品或公司政策引用","referenceType",ex.references.get(0),"references",ex.references);
    }
    @ExceptionHandler(DuplicateKeyException.class) @ResponseStatus(HttpStatus.CONFLICT)
    public Map<String,String> duplicate(){return Map.of("message","公司名称已存在","field","companyName");}
    @GetMapping
    public Map<String,Object> list(@RequestParam(defaultValue="") String keyword,
            @RequestParam(defaultValue="1") int page,@RequestParam(defaultValue="10") int pageSize){
        return companyService.list(keyword.strip(),page,pageSize);
    }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public Map<String,String> add(@RequestBody CompanyDTO dto){return companyService.add(dto);}
    @PutMapping("/{id}")
    public Map<String,Object> update(@PathVariable long id,@RequestBody CompanyDTO dto){return companyService.update(id,dto);}
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id){companyService.delete(id);}
}

record CompanyDTO(String companyName,String phone,String address,String introduction){
    private static String valid(String text,int max){
        if(text==null || text.isBlank() || text.strip().length()>max)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"公司名称、电话或地址无效");
        return text.strip();
    }
    CompanyDTO {
        companyName=valid(companyName,100);phone=valid(phone,32);address=valid(address,255);
    }
}
interface CompanyService {
    Map<String,Object> list(String keyword,int page,int pageSize);
    Map<String,String> add(CompanyDTO dto);
    Map<String,Object> update(long id,CompanyDTO dto);
    void delete(long id);
}
@Service
class CompanyServiceImpl implements CompanyService {
    private final JdbcTemplate db;
    private static final String SELECT="SELECT CAST(company_id AS CHAR) id,company_name companyName,phone,address,introduction FROM drugcompany ";
    CompanyServiceImpl(JdbcTemplate db){this.db=db;}
    @Transactional(readOnly=true)
    public Map<String,Object> list(String keyword,int page,int pageSize){
        if(keyword.length()>100 || page<1 || pageSize<1 || pageSize>100)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"查询条件无效");
        String filter=" WHERE LOCATE(?,company_name)>0 OR LOCATE(?,CAST(company_id AS CHAR))>0";
        var total=db.queryForObject("SELECT COUNT(*) FROM drugcompany"+filter,Long.class,keyword,keyword);
        return Map.of("total",total,"records",db.queryForList(SELECT+filter+" ORDER BY company_id DESC LIMIT ? OFFSET ?",keyword,keyword,pageSize,(page-1L)*pageSize));
    }
    private void lock(long id){
        if(db.queryForList("SELECT company_id FROM drugcompany WHERE company_id=? FOR UPDATE",id).isEmpty())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"医药公司不存在");
    }
    @Transactional
    public Map<String,String> add(CompanyDTO dto){
        db.update("INSERT INTO drugcompany(company_name,phone,address,introduction) VALUES(?,?,?,?)",dto.companyName(),dto.phone(),dto.address(),dto.introduction());
        return Map.of("id",db.queryForObject("SELECT LAST_INSERT_ID()",String.class));
    }
    @Transactional
    public Map<String,Object> update(long id,CompanyDTO dto){
        lock(id);
        db.update("UPDATE drugcompany SET company_name=?,phone=?,address=?,introduction=? WHERE company_id=?",dto.companyName(),dto.phone(),dto.address(),dto.introduction(),id);
        return db.queryForMap(SELECT+" WHERE company_id=?",id);
    }
    @Transactional
    public void delete(long id){
        lock(id);
        var refs=new ArrayList<String>();
        for(String table:List.of("drug","company_policy")){
            if(db.queryForObject("SELECT EXISTS(SELECT 1 FROM "+table+" WHERE company_id=?)",Boolean.class,id))refs.add(table);
        }
        if(!refs.isEmpty())throw new CompanyConflict(refs);
        db.update("DELETE FROM drugcompany WHERE company_id=?",id);
    }
}
class CompanyConflict extends RuntimeException {
    final List<String> references;
    CompanyConflict(List<String> refs){references=refs;}
}
