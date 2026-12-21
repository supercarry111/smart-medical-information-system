package medical.catalog;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.transaction.support.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import javax.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Path;
import java.util.*;

@RestController
@RequestMapping("/api")
public class CatalogController {
    private final CatalogMapper db;
    private final TransactionTemplate tx;
    private final DrugImages images;

    public CatalogController(CatalogMapper db, org.springframework.transaction.PlatformTransactionManager manager,
                             @Value("${medical.upload-root}") String root) {
        this.db=db;
        tx=new TransactionTemplate(manager);
        images=new DrugImages(Path.of(root));
    }

    public record Drug(String drugName,String specification,BigDecimal price,String companyId,String insurancePolicyId){}
    public record Material(String title,String content){}
    private static class Problem extends RuntimeException {
        final int status;
        Problem(int status,String message){super(message);this.status=status;}
    }
    @ExceptionHandler(Problem.class)
    ResponseEntity<?> error(Problem e){
        return ResponseEntity.status(e.status).body(Map.of("message",e.getMessage()));
    }
    private static void authorize(HttpServletRequest request,boolean write){
        if(request.getUserPrincipal()==null) throw new Problem(401,"请登录");
        if(!request.isUserInRole("ADMIN") && (write || !request.isUserInRole("DOCTOR")))
            throw new Problem(403,"无权访问");
    }
    private static String text(String s,int limit){
        if(s==null || s.isBlank() || s.strip().codePointCount(0,s.strip().length())>limit)
            throw new Problem(400,"请核对必填项及长度");
        return s.strip();
    }
    private static String id(String s){
        if(s==null || !s.matches("[1-9][0-9]{0,19}") ||
           (s.length()==20 && s.compareTo("18446744073709551615")>0)) throw new Problem(400,"编号无效");
        return s;
    }
    private static <T> T found(T value){
        if(value==null) throw new Problem(404,"记录不存在");
        return value;
    }

    @GetMapping({"/drugs","/materials"})
    public Object page(HttpServletRequest req,@RequestParam(defaultValue="1") int page,
                       @RequestParam(defaultValue="10") int pageSize,@RequestParam(defaultValue="") String keyword){
        authorize(req,false);
        if(page<1 || pageSize<1 || pageSize>100) throw new Problem(400,"分页参数无效");
        long offset=(page-1L)*pageSize;
        String k=keyword.strip();
        boolean drugs=req.getRequestURI().endsWith("/drugs");
        return tx.execute(status->{
            if(!drugs) return Map.of("total",db.countMaterials(k),"records",db.materials(k,offset,pageSize));
            var rows=db.drugs(k,offset,pageSize);
            rows.forEach(row->row.putIfAbsent("imagePath",null));
            return Map.of("total",db.countDrugs(k),"records",rows);
        });
    }
    @GetMapping("/drugs/{id}")
    public Object detail(HttpServletRequest req,@PathVariable String id){
        authorize(req,false);
        var row=found(db.drug(id(id)));
        row.putIfAbsent("imagePath",null);
        return row;
    }
    @GetMapping("/sale-locations/markers")
    public Object markers(HttpServletRequest req,@RequestParam(defaultValue="") String cityCode,
                          @RequestParam(defaultValue="") String keyword){
        authorize(req,true);
        return db.markers(cityCode.strip(),keyword.strip());
    }

    @PostMapping("/materials")
    @ResponseStatus(HttpStatus.CREATED)
    public Object addMaterial(HttpServletRequest req,@RequestBody Material form){
        return saveMaterial(req,null,form);
    }
    @PutMapping("/materials/{id}")
    public Object editMaterial(HttpServletRequest req,@PathVariable String id,@RequestBody Material form){
        return saveMaterial(req,id,form);
    }
    private Object saveMaterial(HttpServletRequest req,String key,Material form){
        authorize(req,true);
        Map<String,Object> row=new HashMap<>();
        row.put("title",text(form.title(),100));
        row.put("content",text(form.content(),4000));
        return tx.execute(status->{
            if(key==null){
                db.insertMaterial(row);
                return Map.of("id",row.get("id").toString());
            }
            found(db.lockMaterial(id(key)));
            row.put("id",key);
            db.updateMaterial(row);
            return row;
        });
    }
    @DeleteMapping("/materials/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMaterial(HttpServletRequest req,@PathVariable String id){
        authorize(req,true);
        if(db.deleteMaterial(id(id))==0) throw new Problem(404,"材料不存在");
    }

    @PostMapping("/drugs")
    @ResponseStatus(HttpStatus.CREATED)
    public Object addDrug(HttpServletRequest req,@RequestPart Drug drug,
                          @RequestPart(required=false) MultipartFile file){
        return saveDrug(req,null,drug,file);
    }
    @PutMapping("/drugs/{id}")
    public Object editDrug(HttpServletRequest req,@PathVariable String id,@RequestPart Drug drug,
                           @RequestPart(required=false) MultipartFile file){
        return saveDrug(req,id,drug,file);
    }
    private Object saveDrug(HttpServletRequest req,String key,Drug drug,MultipartFile file){
        authorize(req,true);
        Map<String,Object> row=new HashMap<>();
        row.put("drugName",text(drug.drugName(),100));
        row.put("specification",text(drug.specification(),100));
        if(drug.price()==null || drug.price().signum()<0 || drug.price().scale()>2 ||
            drug.price().compareTo(new BigDecimal("99999999.99"))>0) throw new Problem(400,"价格无效");
        row.put("price",drug.price());
        row.put("companyId",id(drug.companyId()));
        row.put("insurancePolicyId",id(drug.insurancePolicyId()));
        try {
            return tx.execute(status->{
                String old=key==null?null:(String)found(db.lockDrug(id(key))).get("imagePath");
                String path=old;
                if(file!=null){
                    try {path=images.write(file);}
                    catch(IllegalArgumentException e){throw new Problem(400,"请上传有效的 JPG 或 PNG 图片，最大 5 MiB");}
                    catch(IOException e){throw new Problem(500,"图片保存失败");}
                    cleanup(old,path);
                }
                row.put("imagePath",path);
                if(key==null){
                    db.insertDrug(row);
                    return Map.of("id",row.get("id").toString());
                }
                row.put("id",key);
                db.updateDrug(row);
                return detail(req,key);
            });
        } catch(DataIntegrityViolationException ex){throw new Problem(400,"请检查公司和医保政策关联");}
    }
    @DeleteMapping("/drugs/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDrug(HttpServletRequest req,@PathVariable String id){
        authorize(req,true);
        try {
            tx.executeWithoutResult(status->{
                var row=found(db.lockDrug(id(id)));
                db.deleteDrug(id);
                cleanup((String)row.get("imagePath"),null);
            });
        } catch(DataIntegrityViolationException ex){throw new Problem(409,"存在销售引用，不能删除");}
    }

    // Only remove files for a known outcome. An uncertain commit requires reconciliation.
    private void cleanup(String old,String fresh){
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){
            public void afterCompletion(int status){
                if(status==STATUS_COMMITTED) images.remove(old);
                if(status==STATUS_ROLLED_BACK) images.remove(fresh);
            }
        });
    }
}
