def test_register(client):
    resp = client.post("/api/auth/register", json={
        "email": "new@ownit.app",
        "name": "New User",
        "password": "password123",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["access_token"]
    assert data["user"]["email"] == "new@ownit.app"
    assert data["user"]["name"] == "New User"


def test_register_duplicate(client):
    payload = {"email": "dup@ownit.app", "name": "Dup", "password": "pass123"}
    client.post("/api/auth/register", json=payload)
    resp = client.post("/api/auth/register", json=payload)
    assert resp.status_code == 400


def test_login_success(client):
    client.post("/api/auth/register", json={
        "email": "login@ownit.app",
        "name": "Login User",
        "password": "mypass",
    })
    resp = client.post("/api/auth/login", json={
        "email": "login@ownit.app",
        "password": "mypass",
    })
    assert resp.status_code == 200
    assert resp.json()["access_token"]


def test_login_wrong_password(client):
    client.post("/api/auth/register", json={
        "email": "wrong@ownit.app",
        "name": "Wrong",
        "password": "correct",
    })
    resp = client.post("/api/auth/login", json={
        "email": "wrong@ownit.app",
        "password": "incorrect",
    })
    assert resp.status_code == 401


def test_me_endpoint(client, auth_header):
    resp = client.get("/api/auth/me", headers=auth_header)
    assert resp.status_code == 200
    assert resp.json()["email"] == "test@ownit.app"


def test_me_no_token(client):
    resp = client.get("/api/auth/me")
    assert resp.status_code in (401, 403)
