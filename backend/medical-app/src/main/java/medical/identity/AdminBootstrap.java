package medical.identity;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.JdbcTemplate;

@Component
@ConditionalOnProperty(name="medical.bootstrap", havingValue="true")
public class AdminBootstrap implements ApplicationRunner {
    private final JdbcTemplate db;
    private final AuthService auth;
    public AdminBootstrap(JdbcTemplate db, AuthService auth){this.db=db;this.auth=auth;}
    public void run(ApplicationArguments args){
        if (db.queryForObject("SELECT COUNT(*) FROM account WHERE role='ADMIN'",Integer.class)>0) return;
        String username=System.getenv("MED_ADMIN_NAME");
        if(username==null || username.isBlank() || username.length()>64)
            throw new IllegalArgumentException("Set MED_ADMIN_NAME before bootstrap");
        String hash=auth.hash(System.getenv("MED_ADMIN_PASSWORD"));
        db.update("INSERT INTO account(username,password_hash,role) VALUES(?,?,'ADMIN')",username.strip(),hash);
    }
}
