package medical.catalog;

import org.apache.ibatis.session.SqlSessionFactoryBuilder;
import org.apache.ibatis.mapping.Environment;
import org.mybatis.spring.*;
import org.mybatis.spring.transaction.SpringManagedTransactionFactory;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.datasource.*;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.junit.jupiter.api.Assertions.*;
import java.nio.file.*;
import java.util.*;
import com.fasterxml.jackson.databind.*;

class CatalogTest {
    @TempDir Path dir;
    MockMvc mvc;
    ObjectMapper json=new ObjectMapper();
    @Test void formats() throws Exception {
        var store=new DrugImages(dir);
        assertThrows(IllegalArgumentException.class,()->store.write(new MockMultipartFile("file",new byte[5242881])));
        assertThrows(IllegalArgumentException.class,()->store.write(new MockMultipartFile("file","x.jpg","image/jpeg",new byte[100])));
        assertThrows(IllegalArgumentException.class,()->store.write(new MockMultipartFile("file",new byte[0])));
        for(String format:List.of("jpg","png")){
            var out=new java.io.ByteArrayOutputStream();
            javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(4,4,1),format,out);
            byte[] bytes=out.toByteArray();
            String wrong=format.equals("png")?"image/jpeg":"image/png";
            assertThrows(IllegalArgumentException.class,()->store.write(new MockMultipartFile("file","test",wrong,bytes)));
            assertThrows(IllegalArgumentException.class,()->store.write(new MockMultipartFile("file",Arrays.copyOf(bytes,12))));
            String path=store.write(new MockMultipartFile("file",Arrays.copyOf(out.toByteArray(),5242880)));
            assertTrue(Files.exists(dir.resolve(path)));
            store.remove(path);
            assertFalse(Files.exists(dir.resolve(path)));
        }
    }
    JsonNode invoke(MockHttpServletRequestBuilder request,int code,String role) throws Exception {
        if(role!=null) request.principal(()->"demo").with(r->{r.addUserRole(role);return r;});
        var result=mvc.perform(request).andReturn().getResponse();
        assertEquals(code,result.getStatus(),result.getContentAsString());
        return json.readTree(result.getContentAsByteArray());
    }
    JsonNode admin(MockHttpServletRequestBuilder request,int code) throws Exception{
        return invoke(request,code,"ADMIN");
    }
    MockMultipartFile drug(int company){
        return new MockMultipartFile("drug","drug.json","application/json",
            ("{\"drugName\":\"Demo\",\"specification\":\"10\",\"companyId\":\""+company+
             "\",\"insurancePolicyId\":\"1\",\"price\":20.50}").getBytes());
    }
    @Test @EnabledIfEnvironmentVariable(named="MED_TEST_DB",matches="ltl_check_[a-f0-9]{12}")
    void routes() throws Exception {
        var ds=new DriverManagerDataSource("jdbc:mysql://127.0.0.1:3318/"+System.getenv("MED_TEST_DB")
            +"?serverTimezone=Asia/Shanghai",System.getenv("MED_TEST_USER"),System.getenv("MED_TEST_PASS"));
        var cfg=new org.apache.ibatis.session.Configuration(new Environment("local",new SpringManagedTransactionFactory(),ds));
        cfg.addMapper(CatalogMapper.class);
        var session=new SqlSessionTemplate(new SqlSessionFactoryBuilder().build(cfg));
        mvc=MockMvcBuilders.standaloneSetup(new CatalogController(session.getMapper(CatalogMapper.class),
            new DataSourceTransactionManager(ds),dir.toString())).build();
        String d="/api/drugs",m="/api/materials",points="/api/sale-locations/markers";
        invoke(get(d),401,null);
        invoke(get(points),403,"DOCTOR");
        invoke(delete(m+"/1"),403,"DOCTOR");
        admin(get(d+"?pageSize=101"),400);
        assertEquals(1,invoke(get(d),200,"DOCTOR").get("total").asInt());
        assertTrue(admin(get(d+"/1"),200).get("imagePath").isNull());
        admin(delete(d+"/1"),409);
        var out=new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(5,5,1),"png",out);
        var file=new MockMultipartFile("file",out.toByteArray());
        var newId=admin(multipart(d).file(drug(1)).file(file),201).get("id");
        assertTrue(newId.isTextual());
        var path=d+"/"+newId.asText();
        assertEquals(1,admin(get(d+"?keyword=Demo"),200).get("total").asInt());
        String image=admin(get(path),200).get("imagePath").asText();
        assertTrue(Files.exists(dir.resolve(image)));
        admin(multipart(path).file(drug(99)).file(file).with(r->{r.setMethod("PUT");return r;}),400);
        try(var files=Files.list(dir.resolve("drugs"))){assertEquals(1,files.count());}
        assertEquals(image,admin(multipart(path).file(drug(1)).with(r->{r.setMethod("PUT");return r;}),200).get("imagePath").asText());
        assertTrue(Files.exists(dir.resolve(image)), "Rollback must keep the old file");
        String replacement=admin(multipart(path).file(drug(1)).file(file)
            .with(r->{r.setMethod("PUT");return r;}),200).get("imagePath").asText();
        assertNotEquals(image,replacement);
        assertFalse(Files.exists(dir.resolve(image)));
        assertTrue(Files.exists(dir.resolve(replacement)));
        assertEquals(replacement,admin(get(path),200).get("imagePath").asText());
        admin(delete(path),204);
        assertFalse(Files.exists(dir.resolve(replacement)));
        admin(get(path),404);
        String body="{\"title\":\"Example\",\"content\":\"Receipt\"}";
        var mid=admin(post(m).contentType("application/json").content(body),201).get("id").asText();
        assertEquals(1,invoke(get(m+"?keyword=Example"),200,"DOCTOR").get("total").asInt());
        assertEquals("Updated",admin(put(m+"/"+mid).contentType("application/json")
            .content(body.replace("Receipt","Updated")),200).get("content").asText());
        admin(delete(m+"/"+mid),204);
        admin(delete(m+"/"+mid),404);
        assertEquals(1,admin(get(points+"?cityCode=330100"),200).size());
        assertEquals(0,admin(get(points+"?cityCode=330200"),200).size());

        // B10 must return all matching markers even across a ten-row list boundary.
        var jdbc=new org.springframework.jdbc.core.JdbcTemplate(ds);
        for(int i=1;i<=10;i++){
            jdbc.update("INSERT INTO sale_location(pharmacy_name,address,city_code,longitude,latitude) "
                + "VALUES(?,?,'330100',?,30.2)", "Demo "+i, "Sample Road",120+i/100.0);
        }
        var all=admin(get(points).param("cityCode","330100"),200);
        assertEquals(11,all.size());
        Set<String> ids=new HashSet<>();
        for(var marker:all){
            assertTrue(marker.path("id").isTextual());
            assertTrue(ids.add(marker.get("id").asText()));
        }
        assertEquals(10,admin(get(points).param("cityCode","330100").param("keyword","Road"),200).size());
        assertEquals(0,admin(get(points).param("cityCode","330200").param("keyword","Road"),200).size());
    }
}
