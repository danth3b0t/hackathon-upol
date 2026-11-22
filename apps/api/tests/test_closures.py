from conftest import by_title, login

HODOLANSKA = ["1036680350", "1036680351", "1036596968#0", "1036596968#1"]
PALACKEHO = ["1417870030", "1417870032"]


def draft(client, **over):
    body = {
        "title": "Test – Palackého",
        "edges": PALACKEHO,
        "date_from": "2027-06-20",
        "date_to": "2027-06-25",
        "days": [1, 2, 3, 4, 5],
        "hour_from": 7,
        "hour_to": 18,
        **over,
    }
    return client.post("/api/closures", json=body)


def test_anonymous_sees_no_drafts_and_no_contacts(client):
    approved = client.get("/api/closures", params={"status": "approved,rejected"}).json()["items"]
    assert {c["status"] for c in approved} == {"approved"} and len(approved) == 3
    assert client.get("/api/closures", params={"status": "nope"}).status_code == 422
    data = client.get("/api/closures").json()
    assert {c["status"] for c in data["items"]} == {"pending", "approved"}
    assert data["counts"]["draft"] == 0
    assert all(c["applicant"]["contact"] is None and c["applicant"]["contact_locked"] for c in data["items"])
    assert all(e["actor"]["name"] is None for c in data["items"] for e in [*c["history"]])
    holicka = by_title(client, "Holická")
    assert client.get(f"/api/closures/{holicka['id']}").json()["decision"]["recorded_by"]["name"] is None
    assert draft(client).status_code == 401


def test_draft_only_visible_to_its_org(client):
    login(client, "jana-dvorakova")
    tylova = by_title(client, "Hodolanská")
    assert tylova["status"] == "draft"
    assert tylova["applicant"]["contact"]["email"] == "jana.dvorakova@stavbyhana.example"
    login(client, "petr-novak")
    assert client.get(f"/api/closures/{tylova['id']}").status_code == 404
    client.delete("/api/session")
    assert client.get(f"/api/closures/{tylova['id']}").status_code == 404


def test_lifecycle_submit_decide_withdraw(client):
    login(client, "jana-dvorakova")
    tylova = by_title(client, "Hodolanská")
    cid = tylova["id"]
    stale = client.patch(f"/api/closures/{cid}", json={"revision": tylova["revision"] + 1, "title": "X"})
    assert stale.status_code == 409 and stale.json()["code"] == "stale_revision"
    ok = client.patch(f"/api/closures/{cid}", json={"revision": tylova["revision"], "hour_to": 17})
    assert ok.status_code == 200 and ok.json()["hour_to"] == 17 and ok.json()["revision"] == tylova["revision"] + 1
    bad = client.patch(f"/api/closures/{cid}", json={"revision": tylova["revision"] + 1, "hour_from": 17})
    assert bad.status_code == 422
    assert client.patch(f"/api/closures/{cid}", json={"title": "X"}).status_code == 428
    header = client.patch(f"/api/closures/{cid}", json={"title": "X"}, headers={"If-Match": '"1"'})
    assert header.status_code == 409
    header = client.patch(f"/api/closures/{cid}", json={"hour_to": 18}, headers={"If-Match": '"2"'})
    assert header.status_code == 200 and header.json()["revision"] == 3

    sub = client.post(f"/api/closures/{cid}/submit", json={"note": "Podklady zaslány."}).json()
    assert sub["status"] == "pending"
    assert sub["ref_no"] == "VZOR-2027/0142"
    assert sub["reviewer"]["name"] == "Ředitelství silnic a dálnic"  # Hodolanská is a class I road (Stát)
    assert sub["multi_owner"] is False
    assert client.patch(f"/api/closures/{cid}", json={"revision": sub["revision"], "title": "X"}).status_code == 409

    for other in ("petr-novak", "lucie-horakova"):  # not the reviewer of this closure
        login(client, other)
        assert client.post(f"/api/closures/{cid}/decision", json={"result": "approved"}).status_code == 403
        queue = client.get("/api/closures", params={"reviewer": "me", "status": "pending"}).json()["items"]
        assert cid not in [c["id"] for c in queue]

    login(client, "tomas-kriz")
    queue = client.get("/api/closures", params={"reviewer": "me", "status": "pending"}).json()["items"]
    assert [c["title"] for c in queue] == [tylova["title"]]
    dec = client.post(
        f"/api/closures/{cid}/decision",
        # provenance fields in the body are ignored
        json={"result": "approved", "comment": "Souhlas.", "recorded_by": {"role": "applicant"}},
    )
    assert dec.status_code == 200, dec.text
    body = dec.json()
    assert body["status"] == "approved"
    assert body["time_label"] == "planned"
    assert body["decision"]["recorded_by"]["role"] == "reviewer"
    assert body["decision"]["recorded_by"]["org"]["id"] == "rsd"
    assert body["decision"]["decided_on"] == "2027-04-12"
    assert [e["kind"] for e in body["history"]] == ["created", "submitted", "decided"]

    login(client, "jana-dvorakova")
    again = client.post(
        f"/api/closures/{cid}/decision", json={"result": "rejected", "reference": "X", "decided_on": "2027-04-12"}
    )
    assert again.status_code == 409 and again.json()["code"] == "already_decided"
    assert again.json()["closure"]["decision"]["result"] == "approved"

    w = client.post(f"/api/closures/{cid}/withdraw", json={})
    assert w.json()["status"] == "withdrawn" and w.json()["time_label"] is None
    assert client.post(f"/api/closures/{cid}/withdraw", json={}).status_code == 409


def test_applicant_decision_needs_reference_and_past_date(client):
    login(client, "jana-dvorakova")
    cid = by_title(client, "Hodolanská")["id"]
    client.post(f"/api/closures/{cid}/submit", json={})
    no_ref = client.post(f"/api/closures/{cid}/decision", json={"result": "approved", "decided_on": "2027-04-10"})
    assert no_ref.status_code == 422 and no_ref.json()["code"] == "reference_required"
    future = {"result": "approved", "decided_on": "2027-04-13", "reference": "MMOL/1"}
    assert client.post(f"/api/closures/{cid}/decision", json=future).status_code == 422
    ok = client.post(f"/api/closures/{cid}/decision", json={**future, "decided_on": "2027-04-12"}).json()
    assert ok["decision"]["recorded_by"]["role"] == "applicant" and ok["decision"]["reference"] == "MMOL/1"


def test_reviewer_cannot_create_and_unknown_edges_rejected(client):
    login(client, "petr-novak")
    assert draft(client).status_code == 403
    login(client, "jana-dvorakova")
    r = draft(client, edges=["no-such-edge"])
    assert r.status_code == 422 and r.json()["code"] == "unknown_edges"
    assert draft(client, date_to="2027-06-19").status_code == 422
    assert draft(client, days=[]).status_code == 422


def test_delete_only_own_draft(client):
    login(client, "jana-dvorakova")
    cid = draft(client).json()["id"]
    login(client, "petr-novak")
    assert client.delete(f"/api/closures/{cid}").status_code == 404
    login(client, "jana-dvorakova")
    assert client.delete(f"/api/closures/{cid}").status_code == 204
    assert client.get(f"/api/closures/{cid}").status_code == 404


def test_conflicts_need_time_and_distance_overlap(client):
    q = {
        "edges": PALACKEHO,
        "date_from": "2027-06-20",
        "date_to": "2027-06-25",
        "days": [6, 7],
        "hour_from": 7,
        "hour_to": 18,
    }
    found = client.post("/api/conflicts", json=q).json()
    assert found == []  # the only weekend day in range is Ne 20. 6.; Palackého runs Po–Pá
    found = client.post("/api/conflicts", json={**q, "days": [1, 2, 3, 4, 5]}).json()
    assert [c["closure"]["title"] for c in found] == ["Oprava chodníku a obrubníků – Palackého"]
    assert found[0]["distance_m"] == 0 and found[0]["overlap_days"] == 5 and found[0]["first_overlap"] == "2027-06-21"
    # Palackého works 9–15: a window starting at 15 doesn't overlap, one starting at 14 does
    assert client.post("/api/conflicts", json={**q, "days": [1], "hour_from": 15, "hour_to": 18}).json() == []
    assert len(client.post("/api/conflicts", json={**q, "days": [1], "hour_from": 14, "hour_to": 18}).json()) == 1
    far = client.post("/api/conflicts", json={**q, "days": [1, 2, 3, 4, 5], "edges": HODOLANSKA}).json()
    assert far == []  # Hodolanská is ~2.3 km from Palackého


def test_demo_draft_conflicts_with_pending_jeremenkova(client):
    """D-13: the demo draft (3.–28. 5., Po–Ne, 7–18) overlaps only the pending Jeremenkova closure ≤ 500 m away;
    the approved Holická overlaps in time (3.–7. 5.) but is ~1.4 km away."""
    q = {"edges": HODOLANSKA, "date_from": "2027-05-03", "date_to": "2027-05-28", "hour_from": 7, "hour_to": 18}
    found = client.post("/api/conflicts", json=q).json()
    assert [(c["closure"]["title"], c["closure"]["status"]) for c in found] == [
        ("Oprava kanalizace – Jeremenkova", "pending")
    ]
    assert 300 < found[0]["distance_m"] < 350
    assert found[0]["overlap_days"] == 10 and found[0]["first_overlap"] == "2027-05-10"
    assert client.post("/api/conflicts", json={**q, "days": [6, 7]}).json() == []


def test_seeded_reviewers_follow_road_owner(client):
    reviewers = {c["title"]: c["reviewer"]["short"] for c in client.get("/api/closures").json()["items"]}
    assert reviewers == {
        "Oprava povrchu vozovky – Holická": "SSOK",
        "Výměna kabelového vedení – Velkomoravská": "ŘSD",
        "Oprava chodníku a obrubníků – Palackého": "Město Olomouc",
        "Oprava kanalizace – Jeremenkova": "Město Olomouc",
        "Rekonstrukce plynovodu – Jeremenkova": "Město Olomouc",
    }


def test_describe_segments_reviewer_and_multi_owner(client, network):
    def describe(edges):
        return client.post("/api/segments/describe", json={"edges": edges}).json()

    by_owner: dict[str, str] = {}
    for e in network.edges.values():
        by_owner.setdefault(e.owner, e.id)
    stat, kraj, mesto, unknown = by_owner["stat"], by_owner["kraj"], by_owner["mesto"], by_owner["nezjisteno"]
    assert describe([kraj, unknown])["reviewer"]["short"] == "SSOK"  # unknown owner ignored
    assert describe([stat])["reviewer"]["short"] == "ŘSD"
    assert describe([unknown])["reviewer"]["short"] == "Město Olomouc"
    multi = describe([stat, mesto, unknown])
    assert multi["multi_owner"] is True and multi["reviewer"]["short"] == "Město Olomouc"
    assert describe([mesto, unknown])["multi_owner"] is False


def test_multi_owner_closure_is_not_blocked(client, network):
    by_owner: dict[str, str] = {}
    for e in network.edges.values():
        if e.road_class != "tram":
            by_owner.setdefault(e.owner, e.id)
    login(client, "jana-dvorakova")
    body = {
        "title": "Test – více vlastníků",
        "edges": [by_owner["kraj"], by_owner["stat"]],
        "date_from": "2027-06-01",
        "date_to": "2027-06-02",
        "hour_from": 8,
        "hour_to": 16,
    }
    cid = client.post("/api/closures", json=body).json()["id"]
    sub = client.post(f"/api/closures/{cid}/submit", json={})
    assert sub.status_code == 200 and sub.json()["multi_owner"] is True
    assert sub.json()["reviewer"]["short"] == "Město Olomouc"
