from datetime import date, datetime, timezone
from pathlib import Path

import pytest

from app.authorization.pbac import PBACEngine
from app.authorization.policy_loader import load_policies
from app.core.exceptions import AuthorizationError
from app.domain.entities import ProjectEntity, ProjectStatus, TaskEntity, TaskPriority, TaskStatus, UserEntity


def _make_user(user_id: str, email: str = "u@example.com") -> UserEntity:
    return UserEntity(
        id=user_id,
        email=email,
        full_name=f"User {user_id}",
        password_hash="hash",
        is_active=True,
        created_at=datetime.now(timezone.utc),
    )


def _make_project(owner_id: str = "owner-1", member_ids=None) -> ProjectEntity:
    return ProjectEntity(
        id="proj-1",
        key="DOC",
        name="Docket Core",
        description="Core roadmap",
        status=ProjectStatus.ACTIVE,
        owner_id=owner_id,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
        member_ids=member_ids if member_ids is not None else [owner_id, "member-2"],
    )


def _make_task(
    status: TaskStatus = TaskStatus.TODO,
    created_by: str = "member-2",
    assignee_id: str | None = "member-3",
    due_date: date | None = date(2026, 12, 20),
    description: str = "Detailed acceptance criteria",
) -> TaskEntity:
    return TaskEntity(
        id="task-1",
        task_key="DOC-1",
        project_id="proj-1",
        project_name="Docket Core",
        project_owner_id="owner-1",
        project_member_ids=["owner-1", "member-2", "member-3"],
        title="Implement PBAC evaluator",
        description=description,
        status=status,
        priority=TaskPriority.HIGH,
        due_date=due_date,
        assignee_id=assignee_id,
        assignee_name="Assignee" if assignee_id else None,
        created_by=created_by,
        creator_name="Creator",
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )


def test_project_policies():
    engine = PBACEngine.from_file()
    owner = _make_user("owner-1")
    member = _make_user("member-2")
    outsider = _make_user("outsider-9")
    project = _make_project()

    assert engine.authorize(owner, "project:view", project).allowed
    assert engine.authorize(member, "project:view", project).allowed
    with pytest.raises(AuthorizationError) as exc:
        engine.authorize(outsider, "project:view", project)
    assert exc.value.details["rule_id"] == "PBAC-PROJ-01"

    assert engine.authorize(owner, "project:update", project).allowed
    with pytest.raises(AuthorizationError):
        engine.authorize(member, "project:update", project)

    assert engine.authorize(owner, "project:delete", project).allowed
    with pytest.raises(AuthorizationError):
        engine.authorize(member, "project:delete", project)


def test_task_update_delete_and_complete_policies():
    engine = PBACEngine.from_file()
    owner = _make_user("owner-1")
    creator = _make_user("member-2")
    assignee = _make_user("member-3")
    bystander = _make_user("member-4")

    task = _make_task(status=TaskStatus.TODO)
    task.project_member_ids.append("member-4")

    # Task update: creator or assignee allowed; non-creator/non-assignee member denied
    assert engine.authorize(creator, "task:update", task).allowed
    assert engine.authorize(assignee, "task:update", task).allowed
    with pytest.raises(AuthorizationError) as exc:
        engine.authorize(bystander, "task:update", task)
    assert exc.value.details["rule_id"] == "PBAC-TASK-03"

    # Task delete: only project owner AND status == Todo
    assert engine.authorize(owner, "task:delete", task).allowed
    with pytest.raises(AuthorizationError):
        engine.authorize(creator, "task:delete", task)

    in_progress_task = _make_task(status=TaskStatus.IN_PROGRESS)
    with pytest.raises(AuthorizationError) as exc_del:
        engine.authorize(owner, "task:delete", in_progress_task)
    assert exc_del.value.details["rule_id"] == "PBAC-TASK-04"

    # Task completion: requires assignee + all required info
    assert engine.authorize(assignee, "task:complete", task).allowed

    unassigned = _make_task(assignee_id=None)
    with pytest.raises(AuthorizationError) as exc_comp:
        engine.authorize(creator, "task:complete", unassigned)
    assert exc_comp.value.details["rule_id"] == "PBAC-TASK-05"

    missing_due = _make_task(due_date=None)
    with pytest.raises(AuthorizationError):
        engine.authorize(creator, "task:complete", missing_due)


def test_yaml_policy_config_is_dynamically_loaded(tmp_path: Path):
    custom_yaml = tmp_path / "custom_policies.yaml"
    custom_yaml.write_text(
        """
version: "2.0"
model: "policy-based-access-control"
policies:
  - id: "CUSTOM-01"
    action: "project:view"
    resource_type: "project"
    effect: "allow"
    description: "Owner only override"
    deny_reason: "Custom deny"
    condition:
      op: "eq"
      left: "user.id"
      right: "resource.owner_id"
""",
        encoding="utf-8",
    )
    engine = PBACEngine(load_policies(custom_yaml))
    project = _make_project()
    assert engine.evaluate(_make_user("owner-1"), "project:view", project).allowed is True
    decision = engine.evaluate(_make_user("member-2"), "project:view", project)
    assert decision.allowed is False
    assert decision.rule_id == "CUSTOM-01"
