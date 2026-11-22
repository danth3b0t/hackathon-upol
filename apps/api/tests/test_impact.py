import json
import time

from conftest import by_title, login


def wait_done(client, job_id, timeout=5.0):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        job = client.get(f"/api/impact-jobs/{job_id}").json()
        if job["status"] in ("done", "error", "cancelled"):
            return job
        time.sleep(0.02)
    raise AssertionError("job did not finish")


def test_tylova_day_groups_and_results(client, runner):
    login(client, "jana-dvorakova")
    ids = {c["title"].split("– ")[1]: c["id"] for c in client.get("/api/closures").json()["items"]}
    tylova = by_title(client, "Hodolanská")
    r = client.post(f"/api/closures/{tylova['id']}/impact", json={"focus_date": "2027-05-10"})
    assert r.status_code == 202
    job = r.json()
    # 3.–28. 5. 2027 daily: Holická (approved) until 7. 5., Velkomoravská (approved) from 10. 5.;
    # Sat 8. 5. is a public holiday (Den vítězství) → Sunday profile; pending Jeremenkova closures are not simulated.
    groups = [(g["day_type"], [d[8:] for d in g["dates"]], g["other_closure_ids"]) for g in job["groups"]]
    v, h = ids["Velkomoravská"], ids["Holická"]
    assert groups == [
        ("weekday", ["10", "11", "12", "13", "14", "17", "18", "19", "20", "21", "24", "25", "26", "27", "28"], [v]),
        ("weekday", ["03", "04", "05", "06", "07"], [h]),
        ("sunday", ["08", "09"], []),
        ("saturday", ["15", "22"], [v]),
        ("sunday", ["16", "23"], [v]),
    ]
    done = wait_done(client, job["id"])
    assert done["status"] == "done" and done["groups_done"] == 5
    summary = done["groups"][0]["summary"]
    assert summary["veh_hours_delta"] == 40.0 and summary["calibrated"] is False
    assert summary["streets"] == [{"name": "Švermova", "d_flow": 140}]
    assert summary["lost_trips"] is False and summary["exposure_vehicles"] == 100
    assert runner.started[0] == job["groups"][0]["key"]  # focus date first
    spec_holiday = client.get(done["groups"][2]["result_url"])
    assert spec_holiday.status_code == 200
    assert spec_holiday.headers["cache-control"].endswith("immutable")
    res = spec_holiday.json()
    assert res["meta"]["dayType"] == "sun"
    assert res["closures"]["subject"]["window"] == [7 * 3600, 18 * 3600]
    assert res["closures"]["background"] == []

    # same closure again: shared runs, nothing recomputed, reported as cached
    again = client.post(f"/api/closures/{tylova['id']}/impact", json={}).json()
    assert again["status"] == "done" and len(runner.started) == 5
    assert all(g["cached"] for g in again["groups"]) and not any(g["cached"] for g in done["groups"])

    strip = client.get(f"/api/closures/{tylova['id']}/impact/days", params={"from": "2027-05-07", "to": "2027-05-10"})
    days = strip.json()
    assert [(d["date"][8:], d["day_type"], d["status"]) for d in days] == [
        ("07", "weekday", "done"),
        ("08", "sunday", "done"),
        ("09", "sunday", "done"),
        ("10", "weekday", "done"),
    ]
    assert days[1]["holiday"] and days[0]["other_closure_ids"] == [h] and days[0]["summary"]["veh_hours_delta"] == 40.0


def test_sse_stream_ends_with_terminal_snapshot(client):
    login(client, "jana-dvorakova")
    cid = by_title(client, "Hodolanská")["id"]
    job = client.post(f"/api/closures/{cid}/impact", json={}).json()
    with client.stream("GET", f"/api/impact-jobs/{job['id']}/events") as s:
        assert s.headers["content-type"].startswith("text/event-stream")
        data = [json.loads(line[5:]) for line in s.iter_lines() if line.startswith("data:")]
    assert data[-1]["status"] == "done" and data[-1]["id"] == job["id"]


def test_cancel_and_errors_are_not_cached(client, runner):
    runner.step_s = 0.5
    login(client, "jana-dvorakova")
    cid = by_title(client, "Hodolanská")["id"]
    job = client.post(f"/api/closures/{cid}/impact", json={}).json()
    cancelled = client.delete(f"/api/impact-jobs/{job['id']}").json()
    assert cancelled["status"] == "cancelled"
    assert wait_done(client, job["id"])["status"] == "cancelled"
    runner.step_s = 0.0
    runner.fail_keys = {job["groups"][0]["key"]}
    failed = wait_done(client, client.post(f"/api/closures/{cid}/impact", json={}).json()["id"])
    assert failed["status"] == "error" and failed["error"]
    runner.fail_keys = set()
    retried = wait_done(client, client.post(f"/api/closures/{cid}/impact", json={}).json()["id"])
    assert retried["status"] == "done"


def test_impact_permissions(client):
    login(client, "jana-dvorakova")
    palackeho = by_title(client, "Palackého")
    assert client.post(f"/api/closures/{palackeho['id']}/impact", json={}).status_code == 403
    job = client.post(f"/api/closures/{by_title(client, 'Hodolanská')['id']}/impact", json={}).json()
    login(client, "petr-novak")
    assert client.get(f"/api/impact-jobs/{job['id']}").status_code == 404


def test_day_state(client):
    s = client.get("/api/day-state", params={"date": "2027-05-03", "hour": 8}).json()
    assert s["day_type"] == "weekday" and s["snapshot"] == "scenario"
    assert [c["title"] for c in s["closures_in_force"]] == ["Oprava povrchu vozovky – Holická"]
    assert s["run_status"] == "missing"
    hol = client.get("/api/day-state", params={"date": "2027-05-08"}).json()
    assert hol["day_type"] == "sunday" and hol["holiday"] and hol["snapshot"] == "base" and hol["run_key"] is None
    pal = client.get("/api/day-state", params={"date": "2027-06-14", "hour": 15}).json()
    assert pal["closures_at_hour"] == [] and len(pal["closures_in_force"]) == 1  # Palackého 9–15
    assert len(client.get("/api/day-state", params={"date": "2027-06-14", "hour": 14}).json()["closures_at_hour"]) == 1


def test_day_run_for_approved_closures_in_force(client):
    started = client.post("/api/day-runs", json={"date": "2027-05-03"})
    assert started.status_code == 202 and started.json()["run_status"] in ("queued", "running")
    end = time.monotonic() + 5
    while (s := client.get("/api/day-state", params={"date": "2027-05-03"}).json())["run_status"] != "done":
        assert time.monotonic() < end
        time.sleep(0.02)
    res = client.get(s["result_url"]).json()
    assert res["kind"] == "day" and len(res["closures"]["background"]) == 1
    # nothing in force → plain base, nothing to run
    assert client.post("/api/day-runs", json={"date": "2027-05-08"}).json()["snapshot"] == "base"


def test_missing_base_is_unavailable_not_error(client, runner):
    runner.missing_bases = {"sat", "sun"}
    login(client, "jana-dvorakova")
    cid = by_title(client, "Hodolanská")["id"]
    job = wait_done(client, client.post(f"/api/closures/{cid}/impact", json={}).json()["id"])
    assert job["status"] == "done" and job["error"] is None
    by_type = {g["day_type"]: g for g in job["groups"]}
    assert by_type["saturday"]["status"] == "unavailable" and "není k dispozici" in by_type["saturday"]["error"]
    assert by_type["weekday"]["status"] == "done"
    strip = client.get(f"/api/closures/{cid}/impact/days").json()
    assert {d["status"] for d in strip if d["day_type"] != "weekday"} == {"unavailable"}
    # retried once the base exists
    runner.missing_bases = set()
    again = wait_done(client, client.post(f"/api/closures/{cid}/impact", json={}).json()["id"])
    assert {g["status"] for g in again["groups"]} == {"done"}
