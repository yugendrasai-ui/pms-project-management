from tests.conftest import auth_headers, register_user


def test_project_crud_visibility_and_member_management_pbac(client):
    alice = register_user(client, "owner@docket.dev", "Alice Owner")
    bob = register_user(client, "member@docket.dev", "Bob Member")
    eve = register_user(client, "outsider@docket.dev", "Eve Outsider")

    # Owner creates project
    create_resp = client.post(
        "/api/v1/projects",
        headers=auth_headers(alice["access_token"]),
        json={"key": "ENG", "name": "Engineering Core", "description": "Platform architecture"},
    )
    assert create_resp.status_code == 201
    project = create_resp.json()["data"]
    pid = project["id"]

    # Outsider cannot view project (PBAC-PROJ-01)
    outsider_view = client.get(f"/api/v1/projects/{pid}", headers=auth_headers(eve["access_token"]))
    assert outsider_view.status_code == 403
    assert outsider_view.json()["error"]["details"]["rule_id"] == "PBAC-PROJ-01"

    # Owner adds Bob as a member
    add_resp = client.post(
        f"/api/v1/projects/{pid}/members",
        headers=auth_headers(alice["access_token"]),
        json={"email": "member@docket.dev"},
    )
    assert add_resp.status_code == 200
    assert len(add_resp.json()["data"]["members"]) == 2

    # Bob can now view the project
    bob_view = client.get(f"/api/v1/projects/{pid}", headers=auth_headers(bob["access_token"]))
    assert bob_view.status_code == 200

    # Bob cannot update or delete the project (PBAC-PROJ-02 / 03)
    bob_update = client.patch(
        f"/api/v1/projects/{pid}",
        headers=auth_headers(bob["access_token"]),
        json={"name": "Hijacked Name"},
    )
    assert bob_update.status_code == 403
    bob_delete = client.delete(f"/api/v1/projects/{pid}", headers=auth_headers(bob["access_token"]))
    assert bob_delete.status_code == 403

    # Owner updates project
    owner_update = client.patch(
        f"/api/v1/projects/{pid}",
        headers=auth_headers(alice["access_token"]),
        json={"name": "Engineering Platform", "status": "Active"},
    )
    assert owner_update.status_code == 200
    assert owner_update.json()["data"]["name"] == "Engineering Platform"

    # Owner removes Bob, then Bob loses visibility
    rem_resp = client.delete(
        f"/api/v1/projects/{pid}/members/{bob['user']['id']}",
        headers=auth_headers(alice["access_token"]),
    )
    assert rem_resp.status_code == 200
    bob_after = client.get(f"/api/v1/projects/{pid}", headers=auth_headers(bob["access_token"]))
    assert bob_after.status_code == 403

    # Owner deletes project
    del_resp = client.delete(f"/api/v1/projects/{pid}", headers=auth_headers(alice["access_token"]))
    assert del_resp.status_code == 200
