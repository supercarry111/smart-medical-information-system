package medical.identity;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import java.time.Instant;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service
public class AuthService {
    public record Actor(String id, String role, long version) {}
    private final JdbcTemplate db;
    private final SecretKeySpec key;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(11);
    private final String dummy = encoder.encode(UUID.randomUUID().toString());
    private static final int TTL = 1800;

    public AuthService(JdbcTemplate db, @Value("${medical.token-secret}") String secret) {
        this.db = db;
        byte[] bytes = Base64.getDecoder().decode(secret);
        if (bytes.length < 32) throw new IllegalArgumentException("Token key must contain at least 32 random bytes");
        key = new SecretKeySpec(bytes,"HmacSHA256");
    }

    String hash(String password) {
        if (password == null || password.isBlank() || password.length()<12 || password.length()>64 ||
                password.getBytes(StandardCharsets.UTF_8).length>72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"密码须为12到64个字符，最多72字节");
        return encoder.encode(password);
    }

    private byte[] sign(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) { throw new IllegalStateException(e); }
    }

    public Map<String,Object> login(String username,String password) {
        var error = new ResponseStatusException(HttpStatus.UNAUTHORIZED,"账号或密码错误");
        if (username==null || password==null || password.getBytes(StandardCharsets.UTF_8).length>72) throw error;
        var rows=db.queryForList("SELECT id,password_hash,token_version FROM account WHERE username=? AND status='ENABLED'",username.strip());
        var row=rows.isEmpty()?null:rows.get(0);
        if (!encoder.matches(password, row==null?dummy:row.get("password_hash").toString()) || row==null) throw error;
        String data=row.get("id")+"."+row.get("token_version")+"."+(Instant.now().getEpochSecond()+TTL)+"."+UUID.randomUUID();
        return Map.of("accessToken", data+"."+Base64.getUrlEncoder().withoutPadding().encodeToString(sign(data)), "expiresIn", TTL);
    }

    public Optional<Actor> authenticate(String header) {
        if(header==null || !header.startsWith("Bearer ") || header.length()>300) return Optional.empty();
        String token=header.substring(7);
        String[] fields=token.split("\\.",-1);
        if(fields.length!=5)return Optional.empty();
        try {
            String payload=token.substring(0,token.lastIndexOf('.'));
            if(!MessageDigest.isEqual(sign(payload),Base64.getUrlDecoder().decode(fields[4])) ||
               Long.parseLong(fields[2])<=Instant.now().getEpochSecond()) return Optional.empty();
        } catch(IllegalArgumentException invalid){return Optional.empty();}
        return db.query("SELECT id,role,token_version FROM account WHERE id=? AND token_version=? AND status='ENABLED'",
            (r,i)->new Actor(r.getString(1),r.getString(2),r.getLong(3)),fields[0],fields[1]).stream().findFirst();
    }
}
