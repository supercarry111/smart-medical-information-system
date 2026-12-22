package medical.catalog;

import org.apache.ibatis.annotations.*;
import java.util.*;

@Mapper
public interface CatalogMapper {
    String COLUMNS = "SELECT CAST(d.id AS CHAR) id, d.drug_name drugName,d.specification,d.price,"
        + "CAST(d.company_id AS CHAR) companyId, CAST(d.insurance_policy_id AS CHAR) insurancePolicyId,"
        + "c.company_name companyName,p.title insurancePolicyName,d.image_path imagePath ";
    String JOINS = " JOIN drugcompany c ON c.company_id=d.company_id "
        + "JOIN medical_policy p ON p.id=d.insurance_policy_id ";
    String MATCH = " <if test='keyword != null and keyword.length() > 0'>WHERE LOCATE(#{keyword},drug_name)>0</if> ";
    String DRUG = COLUMNS+"FROM drug d"+JOINS;
    String MATERIAL = "SELECT CAST(id AS CHAR) id,title,content FROM required_material ";
    String TITLE = " <if test='keyword != null and keyword.length() > 0'>WHERE LOCATE(#{keyword},title)>0</if> ";

    @Select("<script>SELECT COUNT(*) FROM drug"+MATCH+"</script>")
    long countDrugs(@Param("keyword") String keyword);
    // Both references are mandatory foreign keys. Join only the requested page.
    @Select("<script><choose><when test='keyword != null and keyword.length() > 0'>"
        +DRUG+"WHERE LOCATE(#{keyword},drug_name)>0 ORDER BY d.id DESC LIMIT #{offset},#{size}"
        +"</when><otherwise>"+COLUMNS+"FROM (SELECT * FROM drug"
        +" ORDER BY id DESC LIMIT #{offset},#{size}) d"+JOINS+" ORDER BY d.id DESC</otherwise></choose></script>")
    List<Map<String,Object>> drugs(@Param("keyword") String keyword,@Param("offset") long offset,@Param("size") int size);
    @Select(DRUG+"WHERE d.id=#{id}")
    Map<String,Object> drug(String id);
    @Select("SELECT id, image_path imagePath FROM drug WHERE id=#{id} FOR UPDATE")
    Map<String,Object> lockDrug(String id);
    @Insert("INSERT INTO drug(drug_name,specification,price,company_id,insurance_policy_id,image_path) "
          + "VALUES(#{drugName},#{specification},#{price},#{companyId},#{insurancePolicyId},#{imagePath})")
    @Options(useGeneratedKeys=true,keyProperty="id")
    void insertDrug(Map<String,Object> row);
    @Update("UPDATE drug SET drug_name=#{drugName},specification=#{specification},price=#{price},"
          + "company_id=#{companyId},insurance_policy_id=#{insurancePolicyId},image_path=#{imagePath} WHERE id=#{id}")
    void updateDrug(Map<String,Object> row);
    @Delete("DELETE FROM drug WHERE id=#{id}")
    void deleteDrug(String id);

    @Select("<script>SELECT COUNT(*) FROM required_material"+TITLE+"</script>")
    long countMaterials(@Param("keyword") String keyword);
    @Select("<script>"+MATERIAL+TITLE+" ORDER BY required_material.id DESC LIMIT #{offset},#{size}</script>")
    List<Map<String,Object>> materials(@Param("keyword") String keyword,@Param("offset") long offset,@Param("size") int size);
    @Select(MATERIAL+"WHERE id=#{id} FOR UPDATE")
    Map<String,Object> lockMaterial(String id);
    @Insert("INSERT INTO required_material(title,content) VALUES(#{title},#{content})")
    @Options(useGeneratedKeys=true,keyProperty="id")
    void insertMaterial(Map<String,Object> row);
    @Update("UPDATE required_material SET title=#{title},content=#{content} WHERE id=#{id}")
    void updateMaterial(Map<String,Object> row);
    @Delete("DELETE FROM required_material WHERE id=#{id}")
    int deleteMaterial(String id);

    @Select("SELECT CAST(id AS CHAR) id,pharmacy_name pharmacyName,longitude,latitude FROM sale_location "
          + "WHERE (#{city}='' OR city_code=#{city}) AND "
          + "(LOCATE(#{keyword},pharmacy_name)>0 OR LOCATE(#{keyword},address)>0) ORDER BY sale_location.id DESC")
    List<Map<String,Object>> markers(@Param("city") String city,@Param("keyword") String keyword);
}
