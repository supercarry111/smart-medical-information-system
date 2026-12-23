package medical.location.mapper;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import medical.location.entity.SaleLocation;
import medical.location.param.LocationQueryDTO;
import medical.location.vo.DoctorLocationVO;
import medical.location.vo.LocationVO;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class LocationMapper {
    private static final String PUBLIC_FIELDS = "SELECT s.pharmacy_name,s.address,c.city_name,s.phone";
    private static final String ADMIN_FIELDS = PUBLIC_FIELDS + ",s.id,s.city_code,s.longitude,s.latitude";
    private static final String FROM = " FROM sale_location s JOIN city c ON c.city_code=s.city_code ";
    private static final String FILTER = FROM + """
            WHERE (?='' OR s.city_code=?) AND (LOCATE(?,s.pharmacy_name)>0 OR LOCATE(?,s.address)>0)
            """;
    private static final String PAGE = FILTER + " ORDER BY s.id DESC LIMIT ? OFFSET ?";
    private final JdbcTemplate db;

    public LocationMapper(JdbcTemplate db) {
        this.db = db;
    }

    public long count(LocationQueryDTO q) {
        return db.queryForObject("SELECT COUNT(*)" + FILTER, Long.class,
                q.cityCode(), q.cityCode(), q.keyword(), q.keyword());
    }

    private static LocationVO read(ResultSet rs, int row) throws SQLException {
        return new LocationVO(rs.getString("id"), rs.getString("pharmacy_name"), rs.getString("address"),
                rs.getString("city_code"), rs.getString("city_name"), rs.getString("phone"),
                rs.getBigDecimal("longitude"), rs.getBigDecimal("latitude"));
    }

    public List<LocationVO> list(LocationQueryDTO q) {
        return db.query(ADMIN_FIELDS + PAGE, LocationMapper::read,
                q.cityCode(), q.cityCode(), q.keyword(), q.keyword(), q.pageSize(), q.offset());
    }

    public List<DoctorLocationVO> doctorList(LocationQueryDTO q) {
        return db.query(PUBLIC_FIELDS + PAGE, (rs, n) -> new DoctorLocationVO(rs.getString("pharmacy_name"),
                rs.getString("address"), rs.getString("city_name"), rs.getString("phone")),
                q.cityCode(), q.cityCode(), q.keyword(), q.keyword(), q.pageSize(), q.offset());
    }

    public Optional<LocationVO> detail(long id) {
        return db.query(ADMIN_FIELDS + FROM + "WHERE s.id=?", LocationMapper::read, id).stream().findFirst();
    }

    public boolean lock(long id) {
        return !db.queryForList("SELECT id FROM sale_location WHERE id=? FOR UPDATE", Long.class, id).isEmpty();
    }

    public boolean lockCity(String code) {
        return !db.queryForList("SELECT city_id FROM city WHERE city_code=? FOR SHARE", Long.class, code).isEmpty();
    }

    public String insert(SaleLocation row) {
        db.update("""
                INSERT INTO sale_location(pharmacy_name,address,city_code,phone,longitude,latitude)
                VALUES (?,?,?,?,?,?)
                """, row.pharmacyName(), row.address(), row.cityCode(), row.phone(), row.longitude(), row.latitude());
        return db.queryForObject("SELECT LAST_INSERT_ID()", String.class);
    }

    public void update(SaleLocation row) {
        db.update("""
                UPDATE sale_location SET pharmacy_name=?,address=?,city_code=?,phone=?,longitude=?,latitude=?
                WHERE id=?
                """, row.pharmacyName(), row.address(), row.cityCode(), row.phone(),
                row.longitude(), row.latitude(), row.id());
    }

    public boolean hasSales(long id) {
        return db.queryForObject("SELECT EXISTS(SELECT 1 FROM sale_record WHERE location_id=?)", Boolean.class, id);
    }

    public void delete(long id) {
        db.update("DELETE FROM sale_location WHERE id=?", id);
    }
}
