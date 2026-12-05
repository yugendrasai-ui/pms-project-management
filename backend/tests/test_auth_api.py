from tests.conftest import auth_headers, register_user


def test_register_login_refresh_and_logout_flow(client):
    reg = register_user(client, "alice@docket.dev", "Alice Mercer")
    assert reg["user"]["email"] == "alice@docket.dev"
    assert reg["access_token"]
    assert reg["refresh_token"]

    # Duplicate registration fails with 409
    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "alice@docket.dev", "full_name": "Alice Two", "password": "StrongPass123!"},
    )
    assert dup.status_code == 409

    # Protected endpoint works with access token
    me = client.get("/api/v1/auth/me", headers=auth_headers(reg["access_token"]))
    assert me.status_code == 200
    assert me.json()["data"]["full_name"] == "Alice Mercer"

    # Refresh rotates tokens
    refreshed = client.post("/api/v1/auth/refresh", json={"refresh_token": reg["refresh_token"]})
    assert refreshed.status_code == 200
    new_tokens = refreshed.json()["data"]
    assert new_tokens["access_token"] != reg["access_token"]
    assert new_tokens["refresh_token"] != reg["refresh_token"]

    # Reusing rotated refresh token fails
    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": reg["refresh_token"]})
    assert reused.status_code == 401

    # Logout revokes current access token immediately
    logout_resp = client.post(
        "/api/v1/auth/logout",
        headers=auth_headers(new_tokens["access_token"]),
        json={"refresh_token": new_tokens["refresh_token"]},
    )
    assert logout_resp.status_code == 200

    revoked_me = client.get("/api/v1/auth/me", headers=auth_headers(new_tokens["access_token"]))
    assert revoked_me.status_code == 401
    assert revoked_me.json()["error"]["code"] == "TOKEN_REVOKED"


def test_protected_endpoint_rejects_unauthenticated_requests(client):
    resp = client.get("/api/v1/projects")
    assert resp.status_code == 401


def test_delete_own_account_revokes_session_and_removes_user(client):
    reg = register_user(client, "tempuser@docket.dev", "Temp User")
    token = reg["access_token"]

    del_resp = client.delete("/api/v1/auth/me", headers=auth_headers(token))
    assert del_resp.status_code == 200
    assert del_resp.json()["data"]["deleted"] is True

    after_me = client.get("/api/v1/auth/me", headers=auth_headers(token))
    assert after_me.status_code == 401

    login_after = client.post(
        "/api/v1/auth/login",
        json={"email": "tempuser@docket.dev", "password": "StrongPass123!"},
    )
    assert login_after.status_code == 401
