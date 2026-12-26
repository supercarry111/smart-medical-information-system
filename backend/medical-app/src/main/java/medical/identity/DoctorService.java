package medical.identity;

import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
public class DoctorService {
    public record Form(String doctorNo,String name,String gender,String phone,
                       @com.fasterxml.jackson.databind.annotation.JsonDeserialize(using=AgeDeserializer.class) Integer age,
                       String cityCode,String title,String department,String initialPassword) {}
    public static class AgeDeserializer extends com.fasterxml.jackson.databind.JsonDeserializer<Integer> {
        @Override
        public Integer deserialize(com.fasterxml.jackson.core.JsonParser parser,
                                   com.fasterxml.jackson.databind.DeserializationContext context)
                throws java.io.IOException {
            if (!parser.hasToken(com.fasterxml.jackson.core.JsonToken.VALUE_NUMBER_INT)) {
                throw com.fasterxml.jackson.databind.JsonMappingException.from(parser, "年龄必须为整数");
            }
            return parser.getIntValue();
        }
    }
    private final JdbcTemplate db;
    private final AuthService auth;
    public DoctorService(JdbcTemplate db,AuthService auth){this.db=db;this.auth=auth;}
    private static final String FROM=" FROM doctor d JOIN city c ON d.city_code=c.city_code ";
    private static final String SELECT="SELECT CAST(d.id AS CHAR) id,d.doctor_no doctorNo,d.name,d.gender,d.phone,d.age,d.city_code cityCode,c.city_name cityName,d.title,d.department"+FROM;
    private static final Map<String,String> FILTER=Map.of("name","name","doctorNo","doctor_no","title","title","department","department","cityCode","city_code");
    private static final Set<String> TITLES=Set.of("主任医师","副主任医师","主治医师","住院医师","医师");
    private static final Set<String> DEPTS=Set.of("内科","外科","儿科","妇产科","急诊科","口腔科","眼科","其他");

    private static void require(boolean ok,String message){
        if(!ok)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,message);
    }
    private static String text(String s,int length,String field){
        require(s!=null && !s.isBlank() && s.strip().length()<=length,field+"格式错误");
        return s.strip();
    }
    private static String id(String id){
        require(id.matches("[1-9][0-9]{0,19}"),"编号格式错误");return id;
    }

    @Transactional(readOnly=true)
    public Map<String,Object> page(Map<String,String> args,int page,int size){
        require(page>=1 && size>=1 && size<=100,"分页参数无效");
        var where=new StringBuilder(" WHERE 1=1");
        var values=new ArrayList<Object>();
        FILTER.forEach((key,column)->{
            String value=args.getOrDefault(key,"").strip();
            if(value.isEmpty())return;
            if(("title".equals(key)||"department".equals(key)) && "未填写".equals(value)){
                where.append(" AND d.").append(column).append(" IS NULL");return;
            }
            where.append("name".equals(key)?" AND LOCATE(?,d.name)>0":" AND d."+column+"=?");
            values.add(value);
        });
        Long total=db.queryForObject("SELECT COUNT(*)"+FROM+where,Long.class,values.toArray());
        values.add(size);values.add((page-1L)*size);
        return Map.of("total",total,"records",db.queryForList(SELECT+where+" ORDER BY d.id DESC LIMIT ? OFFSET ?",values.toArray()));
    }
    public Map<String,Object> detail(String id){
        var rows=db.queryForList(SELECT+" WHERE d.id=?",id(id));
        if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"医师不存在");
        return rows.get(0);
    }
    private List<Object> fields(Form f){
        String no=text(f.doctorNo(),32,"医师编号");
        require(f.age()==null || (f.age()>=0 && f.age()<=120),"年龄须为0到120之间的整数");
        require(f.phone()!=null && f.phone().matches("1[3-9][0-9]{9}"),"手机号无效");
        require(f.title()!=null && TITLES.contains(f.title()) && f.department()!=null && DEPTS.contains(f.department()),"请选择有效职称和科室");
        require(f.cityCode()!=null && f.cityCode().matches("[0-9]{1,12}") &&
            db.queryForObject("SELECT COUNT(*) FROM city WHERE city_code=?",Integer.class,f.cityCode())==1,"城市无效");
        return new ArrayList<>(Arrays.asList(no,text(f.name(),64,"姓名"),text(f.gender(),12,"性别"),f.phone(),f.age(),f.cityCode(),f.title(),f.department()));
    }
    @Transactional
    public Map<String,Object> create(Form f){
        var vals=fields(f);
        String username=(String)vals.get(0);
        if(db.queryForObject("SELECT COUNT(*) FROM account WHERE username=?",Integer.class,username)>0)
            username+="_"+UUID.randomUUID().toString().substring(0,12);
        db.update("INSERT INTO account(username,password_hash,role) VALUES (?,?,'DOCTOR')",username,auth.hash(f.initialPassword()));
        vals.add(db.queryForObject("SELECT LAST_INSERT_ID()",String.class));
        db.update("INSERT INTO doctor(doctor_no,name,gender,phone,age,city_code,title,department,account_id) VALUES(?,?,?,?,?,?,?,?,?)",vals.toArray());
        return Map.of("id",db.queryForObject("SELECT LAST_INSERT_ID()",String.class),"username",username);
    }
    private String lock(String id){
        var list=db.queryForList("SELECT account_id FROM doctor WHERE id=? FOR UPDATE",String.class,id(id));
        if(list.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"医师不存在");
        return list.get(0);
    }
    @Transactional
    public Map<String,Object> update(String id,Form f){
        lock(id);require(f.initialPassword()==null,"编辑资料不能改密码");
        var vals=fields(f);vals.add(id);
        db.update("UPDATE doctor SET doctor_no=?,name=?,gender=?,phone=?,age=?,city_code=?,title=?,department=? WHERE id=?",vals.toArray());
        return detail(id);
    }
    @Transactional
    public void delete(String id){
        String account=lock(id);
        if(db.queryForObject("SELECT EXISTS(SELECT 1 FROM sale_record WHERE doctor_id=?)",Boolean.class,id))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"医师仍被销售记录引用");
        if(db.update("DELETE FROM doctor WHERE id=?",id)!=1 ||
            db.update("UPDATE account SET status='DISABLED',token_version=token_version+1 WHERE id=? AND role='DOCTOR'",account)!=1)
            throw new IllegalStateException("账号停用失败");
    }
    @Transactional
    public void resetPassword(String id,String password){
        String account=lock(id);
        if(db.update("UPDATE account SET password_hash=?,token_version=token_version+1 WHERE id=? AND role='DOCTOR' AND status='ENABLED'",auth.hash(password),account)!=1)
            throw new IllegalStateException("密码更新失败");
    }
}
