"""Python 3.10+ / MySQL 8. Use an isolated database only."""

import json
import os
import re
import sys
import subprocess
import time
import tempfile
import uuid
from pathlib import Path
from urllib import request, error, parse

env = os.environ


def need(value, msg):
    if not value:
        raise ValueError(msg)


def sql(s, load=False):
    db = env["BC_DB"]
    need(re.fullmatch("bc_it_[a-z0-9_]+", db), "isolated DB required")
    args = [
        env.get("BC_MYSQL", "mysql"),
        "--defaults-file=" + env["BC_CNF"],
        "--default-character-set=utf8mb4",
        "-BNr",
        db,
    ]
    r = subprocess.run(args, input=s.encode(), capture_output=True, timeout=12)
    need(r.returncode == 0, "SQL failed")
    if load:
        return
    return [json.loads(x) for x in r.stdout.decode().splitlines()]


def snapshot():
    data = sql("""SELECT JSON_OBJECT('id',CAST(s.id AS CHAR),'pharmacyName',s.pharmacy_name,
    'address',s.address,'phone',s.phone,'cityName',c.city_name,'cityCode',s.city_code,
    'longitude',s.longitude,'latitude',s.latitude)
    FROM sale_location s JOIN city c ON c.city_code=s.city_code ORDER BY s.id DESC""")
    return {x["id"]: x for x in data}


def baseline():
    a = snapshot()
    need(len(a) == 100 and list(a) == list(map(str, range(100, 0, -1))), "baseline ids")
    for i in range(11):
        need(
            a[str(i + 1)]
            == dict(
                id=str(i + 1),
                pharmacyName=f"清和药店 {i + 1} 店",
                address=f"示例路 {i + 1} 号",
                phone="0571-00000011" if i == 10 else None,
                cityCode="330100",
                cityName="杭州",
                longitude=round(120.12 + i % 4 * 0.025, 6),
                latitude=round(30.30 - i // 4 * 0.035, 6),
            ),
            "HZ row " + str(i + 1),
        )
    need(
        a["12"]
        == dict(
            id="12",
            pharmacyName="宁波示例药房",
            address="滨河路 1 号",
            phone=None,
            cityCode="330200",
            cityName="宁波",
            longitude=121.55,
            latitude=29.87,
        ),
        "NB row",
    )
    for i in range(13, 101):
        need(
            a[str(i)]
            == dict(
                id=str(i),
                pharmacyName=f"联调药房 {i}",
                address=f"联调路 {i} 号",
                phone=None,
                cityCode="210100",
                cityName="沈阳",
                longitude=round(123.385 + (i - 13) % 11 * 0.009, 6),
                latitude=round(41.76 + (i - 13) // 11 * 0.009, 6),
            ),
            f"SY row {i}",
        )
    n = sql("""SELECT JSON_ARRAY((SELECT COUNT(*) FROM doctor),(SELECT COUNT(*) FROM drug),
        (SELECT COUNT(*) FROM sale_record WHERE location_id=1),
        (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=database()
        AND table_name='sale_location' AND column_name IN ('latitude','longitude')
        AND data_type='decimal' AND numeric_precision=10 AND numeric_scale=6))""")[0]
    need(n[0] >= 100 and n[1] >= 500 and n[2:] == [1, 2], "size, FK or precision")
    print("DB OK", n, "HZ 11 NB 1 SY 88")
    return a


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


client = request.build_opener(NoRedirect)


def call(path="", status=200, role="ADMIN", verb="GET", body=None):
    headers = {"Content-Type": "application/json"}
    if role:
        headers["Authorization"] = "Bearer " + env["BC_" + role]
    req = request.Request(
        base + "/api/sale-locations" + path,
        method=verb,
        headers=headers,
        data=None if body is None else json.dumps(body).encode(),
    )
    t = time.perf_counter()
    try:
        r = client.open(req, timeout=10)
    except error.HTTPError as e:
        r = e
    with r:
        raw = r.read()
    ms = round((time.perf_counter() - t) * 1000, 1)
    tag = f"{role or 'ANON'} {verb} {path} {r.status} {ms} ms"
    print(tag, flush=True)
    with out.open("a", encoding="utf8") as f:
        print(tag, file=f)
    need(r.status == status, "HTTP " + tag)
    if status == 204:
        need(not raw, "204 body")
    return json.loads(raw) if raw else None


def verify(city, kw=""):
    selected = [
        x
        for x in snapshot().values()
        if (not city or x["cityCode"] == city)
        and (kw in x["pharmacyName"] or kw in x["address"])
    ]
    q = "?" + parse.urlencode(
        {k: v for k, v in dict(cityCode=city, keyword=kw).items() if v}
    )
    rows = []
    for i in range(max(1, (len(selected) + 9) // 10)):
        x = call(q + ("" if q == "?" else "&") + f"page={i + 1}&pageSize=10")
        expected = selected[i * 10 : i * 10 + 10]
        need(
            x["total"] == len(selected) and x["records"] == expected,
            "C01 fields/order/page",
        )
        rows += x["records"]
    points = call("/markers" + q)
    need(len(points) == len(rows), "marker count")
    need(
        {p["id"]: p for p in points}
        == {
            x["id"]: {k: x[k] for k in ["id", "pharmacyName", "longitude", "latitude"]}
            for x in rows
        },
        "B10 rows",
    )


def run():
    original = baseline()
    verify("")
    verify("330100")
    verify("330200")
    verify("210100")
    for word in ["清和药店 10 店", "示例路 1 号", "不存在BC"]:
        verify("330100", word)
    need(call("/1") == original["1"], "detail")
    for path in ("", "/markers", "/1"):
        call(path, 401, None)
    for path in ("/markers", "/1"):
        call(path, 403, "DOCTOR")
    for page in (1, 2):
        doc = call("?cityCode=330100&pageSize=10&page=" + str(page), role="DOCTOR")
        need(
            doc["total"] == 11
            and doc["records"]
            == [
                {k: v[k] for k in ["pharmacyName", "phone", "address", "cityName"]}
                for v in list(original.values())[-11:][(page - 1) * 10 : page * 10]
            ],
            "doctor fields",
        )
    need(snapshot() == original, "read changed data")
    if "--write" not in sys.argv:
        print("READ OK / writes pending")
        return
    need(env.get("BC_WRITE") == env["BC_DB"], "explicit target required")
    name = "BC-" + uuid.uuid4().hex[:12]
    form = dict(
        pharmacyName=name,
        address="联调路 21 号",
        cityCode="330100",
        phone="0571-00000021",
        longitude=120.178901,
        latitude=30.238765,
    )
    for field, value in [
        ("pharmacyName", " "), ("address", " "), ("phone", "1" * 33),
        ("longitude", 180.0000001),
        ("latitude", -90.0000001),
        ("latitude", None),
        ("cityCode", "999999"),
    ]:
        err = call("", 400, "ADMIN", "POST", {**form, field: value})
        need(
            err["field"] == field and snapshot() == original,
            "invalid input persisted or field missing",
        )
    result = call("", 201, "ADMIN", "POST", form)
    key = result["id"]
    need(
        isinstance(key, str)
        and re.fullmatch("[1-9][0-9]*", key)
        and key not in original,
        "new id",
    )
    print("created", key, name, flush=True)
    with out.open("a", encoding="utf8") as f:
        print("created", key, name, file=f)
    path = "/" + key

    def check(row, cityName):
        expected = dict(row, id=key, cityName=cityName)
        need(
            snapshot() == {**original, key: expected} and call(path) == expected,
            "write DB/detail",
        )
        verify("330100")
        verify("330200")

    check(form, "杭州")
    moved = dict(
        form,
        cityCode="330200",
        address="滨江路 10 号",
        longitude=121.52,
        latitude=29.85,
        phone=None,
    )
    for verb, url, payload in [
        ("POST", "", form),
        ("PUT", path, moved),
        ("DELETE", path, None),
    ]:
        call(url, 403, "DOCTOR", verb, payload)
        check(form, "杭州")
    before_edit = snapshot()
    for field, value in [
        ("pharmacyName", " "), ("address", " "), ("phone", "1" * 33),
        ("cityCode", "999999"), ("longitude", 180.0000001), ("latitude", -90.0000001),
    ]:
        err = call(path, 400, "ADMIN", "PUT", {**moved, field: value})
        need(err.get("field") == field and snapshot() == before_edit, "C04 " + field)
    need(
        call(path, 200, "ADMIN", "PUT", moved) == dict(moved, id=key, cityName="宁波"),
        "C04 response",
    )
    check(moved, "宁波")
    need(
        call("/1", 409, "ADMIN", "DELETE")["referenceType"] == "sale_record",
        "missing reference type",
    )
    check(moved, "宁波")
    need(call(path)["pharmacyName"] == name, "changed owner")
    call(path, 204, "ADMIN", "DELETE")
    call(path, 404)
    need(snapshot() == original, "baseline not restored")
    verify("330100")
    verify("330200")
    print("API + DB OK / UI pending")


if __name__ == "__main__":
    out = Path(tempfile.mkdtemp(prefix="bc-api-")) / "record.txt"
    print(out, flush=True)
    out.write_text(time.strftime("%Y-%m-%d %H:%M:%S %z") + "\n", encoding="utf8")
    try:
        need(
            sys.argv[1:] in ([], ["--init"], ["--db-only"], ["--write"]),
            "unknown options",
        )
        if sys.argv[1:] == ["--init"]:
            need(
                sql(
                    "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()"
                )
                == [0],
                "empty schema required",
            )
            folder = Path(__file__).resolve().parent
            scripts = [
                "../../sql/整合验证/10-公司.sql",
                "../../sql/05_01_core.sql",
                "../../sql/01-account-doctor.sql",
                "../../sql/整合验证/40-业务关联.sql",
                "seed.sql",
            ]
            sql(
                chr(10).join(
                    (folder / name).read_text("utf-8-sig") for name in scripts
                ),
                load=True,
            )
        if sys.argv[1:] in (["--db-only"], ["--init"]):
            rows = baseline()
            out.with_name("rows.json").write_text(
                json.dumps(list(rows.values())), encoding="utf8"
            )
        else:
            base = env["BC_BASE"].rstrip("/")
            u = parse.urlsplit(base)
            need(
                u.scheme == "https"
                and u.hostname
                and not (u.netloc.find("@") >= 0 or u.path or u.query or u.fragment)
                and u.port not in [18709, 18719],
                "formal HTTPS host required",
            )
            need(
                env["BC_ADMIN"]
                and env["BC_DOCTOR"]
                and env["BC_ADMIN"] != env["BC_DOCTOR"],
                "two roles required",
            )
            run()
        with out.open("a", encoding="utf8") as f:
            print("OK", sys.argv[1:] or ["read"], file=f)
    except Exception as ex:
        msg = str(ex) if type(ex) in [ValueError, KeyError] else type(ex).__name__
        print("STOP", msg, "核对数据库后再重试", file=sys.stderr)
        with out.open("a", encoding="utf8") as f:
            print("STOP", msg, file=f)
        sys.exit(1)
