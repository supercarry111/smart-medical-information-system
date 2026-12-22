package medical.identity;

import java.util.List;
import java.io.IOException;
import javax.servlet.*;
import javax.servlet.http.*;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
public class AccessPolicy {
    private static void deny(HttpServletResponse res,int code) throws IOException {
        res.setStatus(code);
        res.setContentType("application/json;charset=UTF-8");
        res.getWriter().write(code==401?"{\"message\":\"请重新登录\"}":"{\"message\":\"无权访问\"}");
    }
    @Bean
    public SecurityFilterChain access(HttpSecurity http,AuthService auth) throws Exception {
        // Bearer only: no browser-managed login cookie, session or basic authentication.
        http.csrf().disable().sessionManagement().sessionCreationPolicy(SessionCreationPolicy.STATELESS);
        http.exceptionHandling().authenticationEntryPoint((req,res,e)->deny(res,401))
            .accessDeniedHandler((req,res,e)->deny(res,403));
        http.addFilterBefore(new OncePerRequestFilter(){
            @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)
                    throws IOException,ServletException {
                auth.authenticate(req.getHeader("Authorization")).ifPresent(actor->{
                    var token=new UsernamePasswordAuthenticationToken(actor,null,
                        List.of(new SimpleGrantedAuthority("ROLE_"+actor.role())));
                    SecurityContextHolder.getContext().setAuthentication(token);
                });
                chain.doFilter(req,res);
            }
        },UsernamePasswordAuthenticationFilter.class);
        http.authorizeRequests()
            .antMatchers(HttpMethod.POST,"/api/auth/login").permitAll()
            .antMatchers(HttpMethod.GET,"/api/auth/menus","/api/drugs","/api/drugs/*","/api/materials",
                "/api/sale-locations","/api/cities","/api/company-policies","/api/insurance-policies",
                "/api/companies","/uploads/drugs/*").hasAnyRole("ADMIN","DOCTOR")
            .antMatchers("/api/**").hasRole("ADMIN").anyRequest().denyAll();
        return http.build();
    }
}
