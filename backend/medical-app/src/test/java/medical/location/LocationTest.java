package medical.location;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

// 由 tests/locations/local.py 在临时库中运行，账号和端口只在本轮有效。
public final class LocationTest {
    private final HttpClient client = HttpClient.newHttpClient();
    private final ObjectMapper json = new ObjectMapper();
    private final String base = "http://127.0.0.1:" + System.getenv("MED_PORT") + "/api/sale-locations";
    private final String admin = System.getenv("BC_ADMIN");
    private final String doctor = System.getenv("BC_DOCTOR");

    private static void check(boolean ok, String reason) {
        if (!ok) throw new AssertionError(reason);
    }

    private JsonNode call(String token, String method, String path, Object body, int expected) throws Exception {
        var payload = body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body));
        var req = HttpRequest.newBuilder(URI.create(base + path)).timeout(Duration.ofSeconds(10))
                .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
                .method(method, payload).build();
        var response = client.send(req, HttpResponse.BodyHandlers.ofString());
        check(response.statusCode() == expected, method + " " + path + " HTTP " + response.statusCode());
        return json.readTree(response.body());
    }

    private Set<String> compare(String city, int count) throws Exception {
        String filter = "?cityCode=" + city;
        Map<String, JsonNode> records = new HashMap<>();
        for (int page = 1; page <= Math.max(1, (count + 9) / 10); page++) {
            var result = call(admin, "GET", filter + "&page=" + page, null, 200);
            check(result.path("total").asInt() == count, city + " 列表总数");
            for (var row : result.get("records")) {
                check(row.path("id").isTextual() && city.equals(row.path("cityCode").asText()), "编号或城市错误");
                check(records.put(row.get("id").asText(), row) == null, "跨页重复");
            }
        }
        var points = call(admin, "GET", "/markers" + filter, null, 200);
        Set<String> ids = new HashSet<>();
        for (var point : points) {
            String id = point.get("id").asText();
            var row = records.get(id);
            check(ids.add(id) && row != null, "地图多出或重复点位 " + id);
            for (String field : Set.of("longitude", "latitude", "pharmacyName")) {
                check(row.get(field).equals(point.get(field)), id + " " + field);
            }
        }
        check(ids.size() == count && ids.equals(records.keySet()), city + " 地图缺少点位");
        return ids;
    }

    private void run() throws Exception {
        var original = compare("330100", 11);
        compare("330200", 1);
        var rows = call(doctor, "GET", "?cityCode=330100", null, 200).get("records");
        check(rows.size() == 10, "医师分页");
        for (var row : rows) {
            check(row.size() == 4 && row.has("pharmacyName") && row.has("cityName")
                    && row.has("address") && row.has("phone"), "医师字段");
        }
        for (String path : Set.of("/1", "/markers")) call(doctor, "GET", path, null, 403);
        var refusal = call(admin, "DELETE", "/1", null, 409);
        check("sale_record".equals(refusal.path("referenceType").asText()), "销售记录引用类型");

        var form = json.createObjectNode().put("pharmacyName", "跨城复测药店").put("address", "杭州测试路")
                .put("cityCode", "330100").put("longitude", 120.1234567).put("latitude", 30.25).put("phone", "0571");
        String id = call(admin, "POST", "", form, 201).get("id").asText();
        try {
            check(compare("330100", 12).contains(id), "新增点位缺失");
            check(call(admin, "GET", "/" + id, null, 200).get("longitude").asDouble() == 120.123457, "经度舍入");
            form.put("cityCode", "330200").put("address", "宁波测试路")
                    .put("longitude", 121.55).put("latitude", 29.87).putNull("phone");
            check(call(admin, "PUT", "/" + id, form, 200).get("phone").isNull(), "电话未清空");
            check(compare("330100", 11).equals(original), "旧城市仍有点位");
            check(compare("330200", 2).contains(id), "新城市缺少点位");
        } finally {
            call(admin, "DELETE", "/" + id, null, 204);
        }
        compare("330200", 1);
        System.out.println("LocationTest PASS: C01-C05, B10, doctor, 409");
    }

    public static void main(String[] args) throws Exception {
        String db = System.getenv("BC_DB");
        check(db != null && db.matches("bc_it_[a-f0-9]{12}") && db.equals(System.getenv("BC_WRITE"))
                && System.getenv("MED_PORT").matches("[0-9]{1,5}"), "只允许本地临时测试库");
        new LocationTest().run();
    }
}
