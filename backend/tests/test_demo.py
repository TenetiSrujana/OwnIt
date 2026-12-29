def test_demo_login_creates_account(client):
    resp = client.post("/api/demo/login")
    assert resp.status_code == 200
    data = resp.json()
    assert data["access_token"]
    assert data["user"]["name"] == "Alex Demo"


def test_demo_login_seeds_products(client):
    resp = client.post("/api/demo/login")
    token = resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    products = client.get("/api/products/", headers=headers)
    assert products.status_code == 200
    assert len(products.json()) == 6


def test_demo_login_idempotent(client):
    client.post("/api/demo/login")
    resp = client.post("/api/demo/login")
    token = resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    products = client.get("/api/products/", headers=headers)
    assert len(products.json()) == 6


def test_demo_products_have_warranties(client):
    resp = client.post("/api/demo/login")
    token = resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    products = client.get("/api/products/", headers=headers)
    for p in products.json():
        assert len(p["warranties"]) >= 1


def test_demo_has_mixed_statuses(client):
    resp = client.post("/api/demo/login")
    token = resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    products = client.get("/api/products/", headers=headers)
    statuses = {p["warranty_status"] for p in products.json()}
    assert "active" in statuses
    assert "expired" in statuses or "expiring" in statuses
