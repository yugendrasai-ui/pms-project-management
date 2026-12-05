from tests.conftest import auth_headers, register_user


def test_task_lifecycle_pbac_search_filter_and_pagination(client):
    owner = register_user(client, "owner@docket.dev", "Owner User")
    creator = register_user(client, "creator@docket.dev", "Creator User")
    assignee = register_user(client, "assignee@docket.dev", "Assignee User")
    outsider = register_user(client, "outsider@docket.dev", "Outsider User")

    proj_resp = client.post(
        "/api/v1/projects",
        headers=auth_headers(owner["access_token"]),
        json={"key": "API", "name": "API Gateway", "description": "Gateway tasks"},
    )
    pid = proj_resp.json()["data"]["id"]

    # Add creator & assignee
    client.post(f"/api/v1/projects/{pid}/members", headers=auth_headers(owner["access_token"]), json={"email": "creator@docket.dev"})
    client.post(f"/api/v1/projects/{pid}/members", headers=auth_headers(owner["access_token"]), json={"email": "assignee@docket.dev"})

    # Outsider cannot create task (PBAC-TASK-02)
    outsider_create = client.post(
        f"/api/v1/projects/{pid}/tasks",
        headers=auth_headers(outsider["access_token"]),
        json={"title": "Sneaky task"},
    )
    assert outsider_create.status_code == 403

    # Creator creates task without assignee or due date
    t1_resp = client.post(
        f"/api/v1/projects/{pid}/tasks",
        headers=auth_headers(creator["access_token"]),
        json={
            "title": "Configure rate limiter",
            "description": "Add token bucket per tenant",
            "priority": "High",
            "status": "Todo",
        },
    )
    assert t1_resp.status_code == 201
    t1_id = t1_resp.json()["data"]["id"]
    assert t1_resp.json()["data"]["task_key"] == "API-1"

    # Cannot mark Completed without assignee and due_date (PBAC-TASK-05)
    incomplete_complete = client.patch(
        f"/api/v1/tasks/{t1_id}",
        headers=auth_headers(creator["access_token"]),
        json={"status": "Completed"},
    )
    assert incomplete_complete.status_code == 403
    assert incomplete_complete.json()["error"]["details"]["rule_id"] == "PBAC-TASK-05"

    # Owner cannot update task they neither created nor are assigned to (PBAC-TASK-03)
    owner_update = client.patch(
        f"/api/v1/tasks/{t1_id}",
        headers=auth_headers(owner["access_token"]),
        json={"title": "Override title"},
    )
    assert owner_update.status_code == 403

    # Creator assigns to assignee, sets due_date, moves to In Progress
    assign_resp = client.patch(
        f"/api/v1/tasks/{t1_id}",
        headers=auth_headers(creator["access_token"]),
        json={
            "assignee_id": assignee["user"]["id"],
            "due_date": "2026-12-28",
            "status": "In Progress",
        },
    )
    assert assign_resp.status_code == 200

    # Owner CANNOT delete task when status is In Progress (PBAC-TASK-04)
    owner_del_in_progress = client.delete(f"/api/v1/tasks/{t1_id}", headers=auth_headers(owner["access_token"]))
    assert owner_del_in_progress.status_code == 403

    # Assignee CAN mark task Completed now that assignee + required info exist
    complete_resp = client.patch(
        f"/api/v1/tasks/{t1_id}",
        headers=auth_headers(assignee["access_token"]),
        json={"status": "Completed"},
    )
    assert complete_resp.status_code == 200
    assert complete_resp.json()["data"]["status"] == "Completed"

    # Create two more Todo tasks to test search, filter, pagination, and Todo deletion
    t2_resp = client.post(
        f"/api/v1/projects/{pid}/tasks",
        headers=auth_headers(owner["access_token"]),
        json={"title": "Write OpenAPI docs", "description": "Document v1 endpoints", "priority": "Low"},
    )
    t2_id = t2_resp.json()["data"]["id"]

    client.post(
        f"/api/v1/projects/{pid}/tasks",
        headers=auth_headers(owner["access_token"]),
        json={"title": "Audit JWT middleware", "description": "Check expiry handling", "priority": "High"},
    )

    # Search
    search_resp = client.get(f"/api/v1/projects/{pid}/tasks?search=OpenAPI", headers=auth_headers(owner["access_token"]))
    assert search_resp.status_code == 200
    assert search_resp.json()["data"]["total"] == 1

    # Filter by priority & status
    filter_resp = client.get(
        f"/api/v1/projects/{pid}/tasks?status=Todo&priority=High",
        headers=auth_headers(owner["access_token"]),
    )
    assert filter_resp.status_code == 200
    assert filter_resp.json()["data"]["total"] == 1

    # Pagination
    page2 = client.get(
        f"/api/v1/projects/{pid}/tasks?page=2&page_size=2",
        headers=auth_headers(owner["access_token"]),
    )
    assert page2.status_code == 200
    assert page2.json()["data"]["total"] == 3
    assert page2.json()["data"]["total_pages"] == 2
    assert len(page2.json()["data"]["items"]) == 1

    # Creator cannot delete Todo task (not project owner), Owner CAN delete Todo task
    creator_del = client.delete(f"/api/v1/tasks/{t2_id}", headers=auth_headers(creator["access_token"]))
    assert creator_del.status_code == 403
    owner_del = client.delete(f"/api/v1/tasks/{t2_id}", headers=auth_headers(owner["access_token"]))
    assert owner_del.status_code == 200

    # Dashboard reflects live DB totals
    dash = client.get("/api/v1/dashboard", headers=auth_headers(owner["access_token"]))
    assert dash.status_code == 200
    d_data = dash.json()["data"]
    assert d_data["total_projects"] == 1
    assert d_data["total_tasks"] == 2
    assert d_data["completed_tasks"] == 1
    assert d_data["pending_tasks"] == 1
    assert d_data["status_counts"]["Completed"] == 1
    assert d_data["status_counts"]["Todo"] == 1
    assert d_data["priority_counts"]["High"] == 2

    # Assignee received an assignment notification when creator assigned API-1
    notif_resp = client.get("/api/v1/notifications", headers=auth_headers(assignee["access_token"]))
    assert notif_resp.status_code == 200
    notif_data = notif_resp.json()["data"]
    assert notif_data["unread_count"] == 1
    assert len(notif_data["items"]) == 1
    assert "API-1" in notif_data["items"][0]["title"]

    # Another user cannot mark assignee's notification as read
    notif_id = notif_data["items"][0]["id"]
    forbidden_read = client.post(
        f"/api/v1/notifications/{notif_id}/read",
        headers=auth_headers(owner["access_token"]),
    )
    assert forbidden_read.status_code == 404

    # Assignee marks notification read
    mark_resp = client.post(
        f"/api/v1/notifications/{notif_id}/read",
        headers=auth_headers(assignee["access_token"]),
    )
    assert mark_resp.status_code == 200
    assert mark_resp.json()["data"]["is_read"] is True

    after_read = client.get("/api/v1/notifications", headers=auth_headers(assignee["access_token"]))
    assert after_read.json()["data"]["unread_count"] == 0

    # Multi-assignee task + scoped visibility + reassign with remarks + workspace activity log
    assignee2 = register_user(client, "assignee2@docket.dev", "Second Assignee")
    bystander = register_user(client, "bystander@docket.dev", "Bystander Member")
    client.post(f"/api/v1/projects/{pid}/members", headers=auth_headers(owner["access_token"]), json={"email": "assignee2@docket.dev"})
    client.post(f"/api/v1/projects/{pid}/members", headers=auth_headers(owner["access_token"]), json={"email": "bystander@docket.dev"})

    # Bystander has no allocated task -> project list excludes API project
    bystander_projects = client.get("/api/v1/projects", headers=auth_headers(bystander["access_token"]))
    assert bystander_projects.status_code == 200
    assert len(bystander_projects.json()["data"]) == 0

    # Creator creates a multi-assigned task for assignee & assignee2
    multi_resp = client.post(
        f"/api/v1/projects/{pid}/tasks",
        headers=auth_headers(creator["access_token"]),
        json={
            "title": "Dual-review auth audit",
            "description": "Verify token scoping across assignees",
            "priority": "High",
            "status": "Todo",
            "due_date": "2026-12-30",
            "assignee_ids": [assignee["user"]["id"], assignee2["user"]["id"]],
        },
    )
    assert multi_resp.status_code == 201
    multi_task = multi_resp.json()["data"]
    assert set(multi_task["assignee_ids"]) == {assignee["user"]["id"], assignee2["user"]["id"]}

    # Both assignees can start the task; bystander cannot view or update it
    bystander_get = client.get(f"/api/v1/tasks/{multi_task['id']}", headers=auth_headers(bystander["access_token"]))
    assert bystander_get.status_code == 403
    # Non-creator assignee cannot change priority or edit spec details
    denied_prio = client.patch(
        f"/api/v1/tasks/{multi_task['id']}",
        headers=auth_headers(assignee2["access_token"]),
        json={"priority": "Low"},
    )
    assert denied_prio.status_code == 403

    # High priority assignment notification carries High priority distinction
    a2_notif = client.get("/api/v1/notifications", headers=auth_headers(assignee2["access_token"]))
    assert a2_notif.status_code == 200
    assert a2_notif.json()["data"]["items"][0]["priority"] == "High"
    assert "High Priority" in a2_notif.json()["data"]["items"][0]["title"]

    start_multi = client.patch(
        f"/api/v1/tasks/{multi_task['id']}",
        headers=auth_headers(assignee2["access_token"]),
        json={"status": "In Progress"},
    )
    assert start_multi.status_code == 200

    # Bystander STILL sees workspace allocations in /api/v1/activity
    activity_resp = client.get("/api/v1/activity", headers=auth_headers(bystander["access_token"]))
    assert activity_resp.status_code == 200
    assert any("Dual-review auth audit" in item["summary"] for item in activity_resp.json()["data"])

    # Non-creator assignee cannot reassign (PBAC-TASK-06)
    denied_reassign = client.post(
        f"/api/v1/tasks/{multi_task['id']}/reassign",
        headers=auth_headers(assignee["access_token"]),
        json={"assignee_ids": [bystander["user"]["id"]], "remarks": "Try unauthorized handoff"},
    )
    assert denied_reassign.status_code == 403
    assert denied_reassign.json()["error"]["details"]["rule_id"] == "PBAC-TASK-06"

    # Creator reassigns task to bystander with remarks and resets to Todo (Yet to Do)
    ok_reassign = client.post(
        f"/api/v1/tasks/{multi_task['id']}/reassign",
        headers=auth_headers(creator["access_token"]),
        json={
            "assignee_ids": [bystander["user"]["id"]],
            "remarks": "Handing off final QA pass to Bystander",
            "reset_to_todo": True,
        },
    )
    assert ok_reassign.status_code == 200
    reassigned = ok_reassign.json()["data"]
    assert reassigned["assignee_ids"] == [bystander["user"]["id"]]
    assert reassigned["reassignment_remarks"] == "Handing off final QA pass to Bystander"
    assert reassigned["status"] == "Todo"

    # Now bystander sees the project and ONLY that 1 allocated task
    bystander_projects_after = client.get("/api/v1/projects", headers=auth_headers(bystander["access_token"]))
    assert len(bystander_projects_after.json()["data"]) == 1
    bystander_tasks = client.get(f"/api/v1/projects/{pid}/tasks", headers=auth_headers(bystander["access_token"]))
    assert bystander_tasks.status_code == 200
    assert bystander_tasks.json()["data"]["total"] == 1
    assert bystander_tasks.json()["data"]["items"][0]["id"] == multi_task["id"]

    # Bystander received notification with remarks
    b_notif = client.get("/api/v1/notifications", headers=auth_headers(bystander["access_token"]))
    assert b_notif.json()["data"]["unread_count"] == 1
    assert "Handing off final QA pass" in b_notif.json()["data"]["items"][0]["message"]
