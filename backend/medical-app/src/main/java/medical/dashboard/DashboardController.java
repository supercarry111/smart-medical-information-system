package medical.dashboard;

import java.util.*;
import java.time.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.transaction.TransactionTimedOutException;
import org.springframework.transaction.TransactionSystemException;
import org.springframework.stereotype.Service;
import medical.identity.AuthService.Actor;

@RestController
public class DashboardController {
    private final DashboardService dashboardService;
    public DashboardController(DashboardService service){dashboardService=service;}
    @GetMapping("/api/dashboard")
    public DashboardVO overview(@AuthenticationPrincipal Actor actor){return dashboardService.overview(actor);}
}

interface DashboardService { DashboardVO overview(Actor actor); }
record DashboardVO(Map<String,Long> counts,List<Map<String,Object>> titles,
                   List<Map<String,Object>> departments,List<Map<String,Object>> news,
                   String snapshotTime,boolean cached,String message) {}
@Service
class DashboardServiceImpl implements DashboardService {
    private final JdbcTemplate db;
    private final TransactionTemplate tx;
    private final Map<Actor,DashboardVO> cache=Collections.synchronizedMap(new LinkedHashMap<>(){
        protected boolean removeEldestEntry(Map.Entry<Actor,DashboardVO> e){return size()>64;}
    });
    DashboardServiceImpl(JdbcTemplate db,PlatformTransactionManager tm){
        this.db=db;tx=new TransactionTemplate(tm);tx.setReadOnly(true);tx.setTimeout(2);
        tx.setIsolationLevel(TransactionTemplate.ISOLATION_REPEATABLE_READ);
    }
    private Long count(String table){return db.queryForObject("SELECT COUNT(*) FROM "+table,Long.class);}
    private List<Map<String,Object>> group(String field){
        return db.queryForList("SELECT COALESCE(NULLIF("+field+",''),'未填写') label,COUNT(*) count FROM doctor GROUP BY 1 ORDER BY 2 DESC,1");
    }
    private List<Map<String,Object>> news(){
        return db.queryForList("SELECT kind sourceType,CAST(id AS CHAR) id,title,DATE_FORMAT(publish_date,'%Y-%m-%d') publishDate FROM ("
            +"SELECT 'insurancePolicy' kind,0 rank_no,id,title,publish_date FROM medical_policy WHERE publish_date<=CURRENT_DATE "
            +"UNION ALL SELECT 'companyPolicy',1,id,title,publish_date FROM company_policy WHERE publish_date<=CURRENT_DATE"
            +") AS feed ORDER BY publish_date DESC,rank_no,feed.id DESC LIMIT 5");
    }
    public DashboardVO overview(Actor actor){
        try{
            DashboardVO result=tx.execute(status->new DashboardVO(Map.of("doctor",count("doctor"),"drug",count("drug"),
                "company",count("drugcompany"),"saleLocation",count("sale_location")),group("title"),group("department"),
                news(),OffsetDateTime.now(ZoneId.of("Asia/Shanghai")).toString(),false,null));
            cache.put(actor,result);
            return result;
        }catch(RuntimeException failure){
            // A timed-out JDBC connection can fail rollback and wrap the query timeout.
            Throwable original=failure;
            while(original instanceof TransactionSystemException system
                    && system.getOriginalException()!=null && system.getOriginalException()!=original){
                original=system.getOriginalException();
            }
            Throwable cause=original;
            while(cause!=null && !(cause instanceof QueryTimeoutException)
                    && !(cause instanceof TransactionTimedOutException)
                    && !(cause instanceof java.sql.SQLTimeoutException)){
                cause=cause.getCause();
            }
            if(cause==null)throw failure;
            var old=cache.get(actor);
            if(old==null)throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"统计超时，请稍后重试");
            return new DashboardVO(old.counts(),old.titles(),old.departments(),old.news(),old.snapshotTime(),true,"数据可能存在延迟");
        }
    }
}
