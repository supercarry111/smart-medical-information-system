package medical;

import java.util.Map;
import org.slf4j.LoggerFactory;
import org.springframework.dao.*;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.bind.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class ApiErrors {
    private ResponseEntity<?> error(int code,String message){
        return ResponseEntity.status(code).body(Map.of("message",message));
    }
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<?> business(ResponseStatusException e){
        if ("医师仍被销售记录引用".equals(e.getReason()))
            return ResponseEntity.status(409).body(Map.of("message",e.getReason(),"referenceType","sale_record"));
        return error(e.getStatus().value(),e.getReason()==null?"操作失败":e.getReason());
    }
    @ExceptionHandler({IllegalArgumentException.class,MethodArgumentTypeMismatchException.class,
        HttpMessageNotReadableException.class,ServletRequestBindingException.class,MultipartException.class})
    public ResponseEntity<?> input(Exception ex){return error(400,"参数或文件格式不正确");}
    @ExceptionHandler(DuplicateKeyException.class)
    public ResponseEntity<?> duplicate(){return error(409,"编号或名称已存在");}
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<?> conflict(){return error(409,"请核对引用关系和字段约束");}
    @ExceptionHandler(Exception.class)
    public ResponseEntity<?> internal(Exception ex){
        LoggerFactory.getLogger(ApiErrors.class).error("Request failed: {}",ex.getClass().getName());
        return error(500,"操作失败，请稍后重试");
    }
}
