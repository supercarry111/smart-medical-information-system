package medical.policy.mapper;

import java.util.List;
import java.util.Optional;
import medical.policy.dto.CityForm;
import medical.policy.entity.City;
import medical.policy.param.CityParam;
import medical.policy.vo.CityVO;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class CityMapper {
    private static final String FILTER = " FROM city WHERE LOCATE(?,city_name)>0 OR LOCATE(?,city_code)>0";
    private final JdbcTemplate db;

    public CityMapper(JdbcTemplate db) {
        this.db = db;
    }

    public long count(String keyword) {
        return db.queryForObject("SELECT COUNT(*)" + FILTER, Long.class, keyword, keyword);
    }

    public List<CityVO> list(CityParam query) {
        return db.query("SELECT city_code,city_name,remark" + FILTER + " ORDER BY city_id DESC LIMIT ? OFFSET ?",
                (rs, n) -> new CityVO(rs.getString("city_code"), rs.getString("city_name"), rs.getString("remark")),
                query.keyword(), query.keyword(), query.pageSize(), query.offset());
    }

    public void insert(CityForm form) {
        db.update("INSERT INTO city(city_code,city_name,remark) VALUES(?,?,?)",
                form.cityCode(), form.cityName().strip(), form.remark());
    }

    public Optional<City> lock(String code) {
        return db.query("""
                SELECT city_id,city_number,city_code,city_name,remark,createtime,updatetime
                FROM city WHERE city_code=? FOR UPDATE
                """, (rs, n) -> new City(rs.getLong("city_id"), rs.getObject("city_number", Integer.class),
                rs.getString("city_code"), rs.getString("city_name"), rs.getString("remark"),
                rs.getObject("createtime", java.time.LocalDateTime.class),
                rs.getObject("updatetime", java.time.LocalDateTime.class)), code).stream().findFirst();
    }

    public String firstReference(City city) {
        return db.queryForObject("""
                SELECT CASE
                    WHEN EXISTS(SELECT 1 FROM doctor WHERE city_code=?) THEN 'doctor'
                    WHEN EXISTS(SELECT 1 FROM sale_location WHERE city_code=?) THEN 'sale_location'
                    WHEN EXISTS(SELECT 1 FROM medical_policy WHERE city_id=?) THEN 'medical_policy'
                END
                """, String.class, city.cityCode(), city.cityCode(), city.cityId());
    }

    public void delete(long id) {
        db.update("DELETE FROM city WHERE city_id=?", id);
    }
}
