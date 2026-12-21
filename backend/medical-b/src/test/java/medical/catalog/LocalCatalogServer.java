package medical.catalog;

import org.apache.catalina.startup.Tomcat;
import org.apache.ibatis.mapping.Environment;
import org.apache.ibatis.session.SqlSessionFactoryBuilder;
import org.mybatis.spring.SqlSessionTemplate;
import org.mybatis.spring.transaction.SpringManagedTransactionFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.*;
import org.springframework.web.context.support.GenericWebApplicationContext;
import org.springframework.web.multipart.support.StandardServletMultipartResolver;
import org.springframework.web.servlet.DispatcherServlet;
import javax.servlet.*;
import javax.servlet.http.*;
import java.io.*;
import java.net.InetAddress;
import java.nio.file.*;
import java.security.Principal;
import java.util.*;

// Local integration fixture only. No test credentials or extra routes in the application jar.
public class LocalCatalogServer {
    @org.springframework.web.servlet.config.annotation.EnableWebMvc
    static class WebConfig {}
    public static void main(String[] args) throws Exception {
        String db=System.getenv("MED_TEST_DB"), token=System.getenv("MED_LOCAL_SESSION");
        if(db==null || !db.matches("ltl_check_[a-f0-9]{12}") || token==null || token.length()<32)
            throw new IllegalStateException("Use an isolated test schema and a temporary session");
        var ds=new DriverManagerDataSource("jdbc:mysql://127.0.0.1:3318/"+db+"?serverTimezone=Asia/Shanghai",
            System.getenv("MED_TEST_USER"),System.getenv("MED_TEST_PASS"));
        var cfg=new org.apache.ibatis.session.Configuration(new Environment("local",new SpringManagedTransactionFactory(),ds));
        cfg.addMapper(CatalogMapper.class);
        var factory=new SqlSessionFactoryBuilder().build(cfg);
        var mapper=new SqlSessionTemplate(factory).getMapper(CatalogMapper.class);
        var root=Files.createTempDirectory("medical-local-");
        var spring=new GenericWebApplicationContext();
        new org.springframework.context.annotation.AnnotatedBeanDefinitionReader(spring).register(WebConfig.class);
        var beans=spring.getBeanFactory();
        beans.registerSingleton("catalog",new CatalogController(mapper,new DataSourceTransactionManager(ds),root.toString()));
        beans.registerSingleton("otherModules",new LocalReferences(new JdbcTemplate(ds)));
        beans.registerSingleton("images",new ImageController(root.toString()));
        beans.registerSingleton("multipartResolver",new StandardServletMultipartResolver());
        var server=new Tomcat();
        server.setBaseDir(root.toString());
        server.setPort("1".equals(System.getenv("MED_SCALE")) ? 18718 : 18708);
        server.getConnector().setProperty("address","127.0.0.1");
        var context=server.addContext("",root.toString());
        var servlet=Tomcat.addServlet(context,"mvc",new DispatcherServlet(spring){
            protected void service(HttpServletRequest req,HttpServletResponse res) throws ServletException,IOException {
                if(!token.equals(req.getHeader("X-Local-Session"))){res.sendError(403);return;}
                req.setCharacterEncoding("UTF-8");
                res.setHeader("Cache-Control","no-store");
                String role="DOCTOR".equals(System.getenv("MED_LOCAL_ROLE"))?"DOCTOR":"ADMIN";
                super.service(new HttpServletRequestWrapper(req){
                    public Principal getUserPrincipal(){return ()->"local";}
                    public boolean isUserInRole(String r){return role.equals(r);}
                },res);
            }
        });
        servlet.setMultipartConfigElement(new MultipartConfigElement(root.toString(),6291456,7340032,0));
        servlet.setLoadOnStartup(1);
        context.addServletMappingDecoded("/","mvc");
        server.start();
        server.getServer().await();
    }
}
