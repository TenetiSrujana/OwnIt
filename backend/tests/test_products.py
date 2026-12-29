def test_create_product(client, auth_header):
    resp = client.post("/api/products/", json={
        "name": "MacBook Pro",
        "brand": "Apple",
        "model": "M3 Pro",
        "category": "Laptop",
        "purchase_price": 189900,
    }, headers=auth_header)
    assert resp.status_code == 200
    data = resp.json()
    assert data["name"] == "MacBook Pro"
    assert data["brand"] == "Apple"
    assert data["warranty_status"] == "unknown"


def test_list_products(client, auth_header):
    client.post("/api/products/", json={"name": "Phone"}, headers=auth_header)
    client.post("/api/products/", json={"name": "Laptop"}, headers=auth_header)

    resp = client.get("/api/products/", headers=auth_header)
    assert resp.status_code == 200
    assert len(resp.json()) == 2


def test_get_product(client, auth_header):
    create = client.post("/api/products/", json={
        "name": "Test TV",
        "brand": "LG",
    }, headers=auth_header)
    pid = create.json()["id"]

    resp = client.get(f"/api/products/{pid}", headers=auth_header)
    assert resp.status_code == 200
    assert resp.json()["name"] == "Test TV"


def test_update_product(client, auth_header):
    create = client.post("/api/products/", json={"name": "Old Name"}, headers=auth_header)
    pid = create.json()["id"]

    resp = client.put(f"/api/products/{pid}", json={"name": "New Name"}, headers=auth_header)
    assert resp.status_code == 200
    assert resp.json()["name"] == "New Name"


def test_delete_product(client, auth_header):
    create = client.post("/api/products/", json={"name": "To Delete"}, headers=auth_header)
    pid = create.json()["id"]

    resp = client.delete(f"/api/products/{pid}", headers=auth_header)
    assert resp.status_code == 200

    resp = client.get(f"/api/products/{pid}", headers=auth_header)
    assert resp.status_code == 404


def test_dashboard(client, auth_header):
    client.post("/api/products/", json={
        "name": "Product 1",
        "purchase_price": 50000,
    }, headers=auth_header)

    resp = client.get("/api/products/dashboard", headers=auth_header)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_products"] == 1
    assert data["total_saved_value"] == 50000


def test_search_products(client, auth_header):
    client.post("/api/products/", json={"name": "Samsung Galaxy", "brand": "Samsung"}, headers=auth_header)
    client.post("/api/products/", json={"name": "iPhone", "brand": "Apple"}, headers=auth_header)

    resp = client.get("/api/products/?search=samsung", headers=auth_header)
    assert len(resp.json()) == 1
    assert resp.json()[0]["brand"] == "Samsung"


def test_products_require_auth(client):
    resp = client.get("/api/products/")
    assert resp.status_code in (401, 403)
