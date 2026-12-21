"""Invite, verify, join and appoint the manual's people in the manual's copy (:8102)."""
import re, time, httpx
API, PW = "http://localhost:8102", "GarageDesk#2026"
PEOPLE = [("kumari@nissan.example", "Service Advisor — Colombo"), ("kamal@nissan.example", "Mechanic — Colombo")]
c = httpx.Client(base_url=API, timeout=60)
def login(email):
    return {"Authorization": "Bearer " + c.post("/api/login", json={"email": email, "password": PW}).json()["token"]}
ceo = login("ceo@nissan.example")
chart = c.get("/api/org/chart", headers=ceo).json()
positions = chart if isinstance(chart, list) else chart.get("positions", chart)
for email, title in PEOPLE:
    r = c.post("/api/admin/invitations", headers=ceo, json={"email": email}); print("invite", email, r.status_code)
    r = c.post("/api/register", json={"email": email, "password": PW}); print("register", r.status_code)
    uid = r.json()["user_id"]
    h = login(email)
    r = c.post("/api/me/verify-email", headers=h); print("verify link", r.status_code)
    token = None
    for _ in range(20):
        found = httpx.get("http://localhost:8025/api/v1/search", params={"query": f"to:{email}"}).json()["messages"]
        if found:
            body = httpx.get(f"http://localhost:8025/api/v1/message/{found[0]['ID']}").json()["Text"]
            token = re.search(r"token=([A-Za-z0-9_\-]+)", body).group(1); break
        time.sleep(1)
    print("confirm", c.post("/api/verify-email", json={"token": token}).status_code)
    h = login(email)
    print("join", c.post("/api/me/invitation", headers=h).status_code)
    matches = [p for p in positions if p.get("title") == title]
    pos = matches[0]
    r = c.put(f"/api/org/positions/{pos['id']}/holders/{uid}", headers=ceo); print("appoint", title, r.status_code, r.text[:120])
