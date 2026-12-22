package medical;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.context.annotation.Bean;
import org.apache.ibatis.session.SqlSessionFactory;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.mybatis.spring.annotation.MapperScan;
import javax.sql.DataSource;

@SpringBootApplication(exclude=UserDetailsServiceAutoConfiguration.class)
@MapperScan(basePackages="medical",annotationClass=org.apache.ibatis.annotations.Mapper.class)
public class MedicalApplication {
    public static void main(String[] args){SpringApplication.run(MedicalApplication.class,args);}
    @Bean public SqlSessionFactory sqlSessionFactory(DataSource ds) throws Exception {
        SqlSessionFactoryBean factory=new SqlSessionFactoryBean();
        factory.setDataSource(ds);
        return factory.getObject();
    }
}
