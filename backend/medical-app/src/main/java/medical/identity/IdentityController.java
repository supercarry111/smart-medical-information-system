package medical.identity;

import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;

@RestController
@RequestMapping("/api")
public class IdentityController {
    public record Login(String username, String password) {}
    public record Password(String newPassword) {}
    private final AuthService auth;
    private final DoctorService doctors;
    public IdentityController(AuthService auth, DoctorService doctors){this.auth=auth;this.doctors=doctors;}

    @PostMapping("/auth/login")
    public Map<String,Object> login(@RequestBody Login login){return auth.login(login.username(),login.password());}

    @GetMapping("/auth/menus")
    public Map<String,Object> menus(Authentication user){
        String role=((AuthService.Actor) user.getPrincipal()).role();
        List<String> menus=new ArrayList<>(List.of("drugs","materials","companies","companyPolicies","cities","medicalPolicies","locations"));
        if("ADMIN".equals(role)) menus.addAll(0,List.of("dashboard","doctors"));
        return Map.of("role",role,"menus",menus);
    }

    @GetMapping("/doctors")
    public Map<String,Object> page(@RequestParam Map<String,String> args,
            @RequestParam(defaultValue="1") int page,@RequestParam(defaultValue="10") int pageSize){
        return doctors.page(args,page,pageSize);
    }
    @GetMapping("/doctors/{id}")
    public Map<String,Object> detail(@PathVariable String id){return doctors.detail(id);}

    @PostMapping("/doctors")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> create(@RequestBody DoctorService.Form form){return doctors.create(form);}

    @PutMapping("/doctors/{id}")
    public Map<String,Object> update(@PathVariable String id,@RequestBody DoctorService.Form form){return doctors.update(id,form);}

    @DeleteMapping("/doctors/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id){doctors.delete(id);}

    @PostMapping("/doctors/{id}/password-reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@PathVariable String id,@RequestBody Password password){
        doctors.resetPassword(id,password.newPassword());
    }
}
