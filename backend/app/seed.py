"""Idempotent database seed script with sample Indian team members, projects, and tasks.

Usage:
    python -m app.seed
    python -m app.seed --include-existing-users
"""

import argparse
from datetime import date, timedelta
from typing import Dict, List

from app.authorization.pbac import get_pbac_engine
from app.core.security import hash_password
from app.domain.entities import TaskPriority, TaskStatus
from app.infrastructure.database import Base, SessionLocal, engine
from app.infrastructure.models import (
    NotificationModel,
    ProjectMembershipModel,
    ProjectModel,
    TaskAssigneeModel,
    TaskModel,
    UserModel,
)
from app.infrastructure.repositories import (
    SQLAlchemyActivityRepository,
    SQLAlchemyNotificationRepository,
    SQLAlchemyProjectRepository,
    SQLAlchemyTaskRepository,
    SQLAlchemyUserRepository,
)

DEMO_USERS = [
    ("aarav.sharma@pms.dev", "Aarav Sharma", "DemoPass123!"),
    ("priya.nair@pms.dev", "Priya Nair", "DemoPass123!"),
    ("rohan.verma@pms.dev", "Rohan Verma", "DemoPass123!"),
    ("ananya.iyer@pms.dev", "Ananya Iyer", "DemoPass123!"),
    ("karthik.reddy@pms.dev", "Karthik Reddy", "DemoPass123!"),
    ("sneha.kulkarni@pms.dev", "Sneha Kulkarni", "DemoPass123!"),
]

DEMO_PROJECTS = [
    {
        "key": "PAY",
        "name": "UPI Payment Gateway v2",
        "description": "High-throughput UPI collect flow, webhook reconciliation, and NPCI retry policies.",
        "owner_email": "aarav.sharma@pms.dev",
        "member_emails": [
            "priya.nair@pms.dev",
            "rohan.verma@pms.dev",
            "karthik.reddy@pms.dev",
        ],
        "tasks": [
            {
                "title": "Implement NPCI idempotency key guard",
                "description": "Reject duplicate UPI callback payloads within a 15-minute sliding window.",
                "status": TaskStatus.COMPLETED,
                "priority": TaskPriority.HIGH,
                "days_offset": -2,
                "assignee": "priya.nair@pms.dev",
                "creator": "aarav.sharma@pms.dev",
            },
            {
                "title": "Add Razorpay & PayU webhook signature verification",
                "description": "Validate HMAC-SHA256 headers before dispatching settlement events.",
                "status": TaskStatus.IN_PROGRESS,
                "priority": TaskPriority.HIGH,
                "days_offset": 3,
                "assignee": "rohan.verma@pms.dev",
                "creator": "aarav.sharma@pms.dev",
            },
            {
                "title": "Configure PostgreSQL read replica pooling",
                "description": "Tune SQLAlchemy pool_size and timeout for ledger reporting queries.",
                "status": TaskStatus.TODO,
                "priority": TaskPriority.MEDIUM,
                "days_offset": 6,
                "assignee": "karthik.reddy@pms.dev",
                "assignees": ["priya.nair@pms.dev", "karthik.reddy@pms.dev"],
                "creator": "aarav.sharma@pms.dev",
            },
            {
                "title": "Document UPI QR deep-link error codes",
                "description": "Publish merchant troubleshooting table for timeout and VPA mismatch codes.",
                "status": TaskStatus.TODO,
                "priority": TaskPriority.LOW,
                "days_offset": 10,
                "assignee": None,
                "creator": "aarav.sharma@pms.dev",
            },
        ],
    },
    {
        "key": "KYC",
        "name": "Digital Onboarding & KYC",
        "description": "PAN/GSTIN verification workflow, document audit trail, and merchant approval queue.",
        "owner_email": "priya.nair@pms.dev",
        "member_emails": [
            "ananya.iyer@pms.dev",
            "sneha.kulkarni@pms.dev",
            "aarav.sharma@pms.dev",
        ],
        "tasks": [
            {
                "title": "Integrate DigiLocker consent redirect flow",
                "description": "Handle OAuth state verification and encrypted token exchange.",
                "status": TaskStatus.COMPLETED,
                "priority": TaskPriority.HIGH,
                "days_offset": -1,
                "assignee": "ananya.iyer@pms.dev",
                "creator": "priya.nair@pms.dev",
            },
            {
                "title": "Build GSTIN checksum client validator",
                "description": "Validate 15-character state-code and PAN segment prior to API submission.",
                "status": TaskStatus.IN_PROGRESS,
                "priority": TaskPriority.MEDIUM,
                "days_offset": 4,
                "assignee": "sneha.kulkarni@pms.dev",
                "creator": "priya.nair@pms.dev",
            },
            {
                "title": "Review PBAC rules for compliance auditors",
                "description": "Ensure non-owners can inspect KYC tasks without project delete privileges.",
                "status": TaskStatus.TODO,
                "priority": TaskPriority.LOW,
                "days_offset": 8,
                "assignee": "aarav.sharma@pms.dev",
                "creator": "ananya.iyer@pms.dev",
            },
        ],
    },
    {
        "key": "INFRA",
        "name": "Mumbai Edge Telemetry",
        "description": "Latency dashboards, container health probes, and structured JSON log shipping.",
        "owner_email": "karthik.reddy@pms.dev",
        "member_emails": [
            "rohan.verma@pms.dev",
            "sneha.kulkarni@pms.dev",
        ],
        "tasks": [
            {
                "title": "Set up Prometheus metrics endpoint",
                "description": "Expose request latency histograms for /api/v1 routes.",
                "status": TaskStatus.IN_PROGRESS,
                "priority": TaskPriority.HIGH,
                "days_offset": 2,
                "assignee": "rohan.verma@pms.dev",
                "creator": "karthik.reddy@pms.dev",
            },
            {
                "title": "Verify Docker healthcheck backoff intervals",
                "description": "Test graceful startup ordering between Postgres and FastAPI containers.",
                "status": TaskStatus.COMPLETED,
                "priority": TaskPriority.MEDIUM,
                "days_offset": -3,
                "assignee": "sneha.kulkarni@pms.dev",
                "creator": "karthik.reddy@pms.dev",
            },
        ],
    },
]


def seed_database(include_existing_users: bool = False) -> None:
    Base.metadata.create_all(bind=engine)
    get_pbac_engine()
    db = SessionLocal()
    try:
        user_repo = SQLAlchemyUserRepository(db)
        project_repo = SQLAlchemyProjectRepository(db)
        task_repo = SQLAlchemyTaskRepository(db)
        activity_repo = SQLAlchemyActivityRepository(db)
        notification_repo = SQLAlchemyNotificationRepository(db)

        users_by_email: Dict[str, str] = {}
        for email, full_name, password in DEMO_USERS:
            existing = user_repo.get_by_email(email)
            if existing is None:
                created = user_repo.create(
                    email=email,
                    full_name=full_name,
                    password_hash=hash_password(password),
                )
                users_by_email[email] = created.id
            else:
                users_by_email[email] = existing.id

        all_existing_users = db.query(UserModel).all() if include_existing_users else []

        for proj_spec in DEMO_PROJECTS:
            if project_repo.key_exists(proj_spec["key"]):
                continue
            owner_id = users_by_email[proj_spec["owner_email"]]
            project = project_repo.create(
                key=proj_spec["key"],
                name=proj_spec["name"],
                description=proj_spec["description"],
                owner_id=owner_id,
            )
            activity_repo.log(
                actor_id=owner_id,
                action="project:create",
                summary=f"Created project {project.key} ({project.name})",
                project_id=project.id,
            )

            for m_email in proj_spec["member_emails"]:
                m_id = users_by_email[m_email]
                if m_id not in project.member_ids:
                    project = project_repo.add_member(project.id, m_id)

            if include_existing_users:
                for u in all_existing_users:
                    if u.id not in project.member_ids:
                        project = project_repo.add_member(project.id, u.id)

            for task_spec in proj_spec["tasks"]:
                seq = task_repo.next_task_number(project.id)
                task_key = f"{project.key}-{seq}"
                due = date.today() + timedelta(days=task_spec["days_offset"])
                assignee_emails = task_spec.get("assignees") or (
                    [task_spec["assignee"]] if task_spec.get("assignee") else []
                )
                assignee_ids = [users_by_email[e] for e in assignee_emails if e in users_by_email]
                assignee_id = assignee_ids[0] if assignee_ids else None
                creator_id = users_by_email[task_spec["creator"]]
                creator_user = user_repo.get_by_id(creator_id)
                creator_name = creator_user.full_name if creator_user else "Project Owner"
                task = task_repo.create(
                    project_id=project.id,
                    task_key=task_key,
                    title=task_spec["title"],
                    description=task_spec["description"],
                    status=task_spec["status"],
                    priority=task_spec["priority"],
                    due_date=due,
                    assignee_id=assignee_id,
                    created_by=creator_id,
                    assignee_ids=assignee_ids,
                )
                assignee_note = f" (assigned to {task.assignee_name})" if task.assignee_name else ""
                activity_repo.log(
                    actor_id=creator_id,
                    action="task:create",
                    summary=f"Created {task.task_key}: {task.title}{assignee_note}",
                    project_id=project.id,
                    task_id=task.id,
                )
                if task.status == TaskStatus.TODO and assignee_ids:
                    is_high = task.priority == TaskPriority.HIGH
                    for uid in assignee_ids:
                        if uid != creator_id:
                            notification_repo.create(
                                user_id=uid,
                                actor_id=creator_id,
                                title=(
                                    f"High Priority Assigned: {task.task_key}"
                                    if is_high
                                    else f"Assigned to {task.task_key}"
                                ),
                                message=(
                                    f"Urgent task from {creator_name}: {task.task_key} ({task.title})"
                                    if is_high
                                    else f"{creator_name} assigned you to {task.task_key}: {task.title}"
                                ),
                                project_id=project.id,
                                task_id=task.id,
                                priority=task.priority.value,
                            )

        # Idempotent upgrade for already-seeded databases (e.g. Render live DB):
        # Ensure PAY-3 includes multi-assignees and seed initial assignment notifications if empty.
        pay_proj = db.query(ProjectModel).filter(ProjectModel.key == "PAY").first()
        priya_id = users_by_email.get("priya.nair@pms.dev")
        karthik_id = users_by_email.get("karthik.reddy@pms.dev")
        aarav_id = users_by_email.get("aarav.sharma@pms.dev")
        if pay_proj and priya_id and karthik_id:
            pay3 = (
                db.query(TaskModel)
                .filter(
                    TaskModel.project_id == pay_proj.id,
                    TaskModel.title == "Configure PostgreSQL read replica pooling",
                )
                .first()
            )
            if pay3:
                existing_links = {
                    row.user_id
                    for row in db.query(TaskAssigneeModel).filter(TaskAssigneeModel.task_id == pay3.id).all()
                }
                for uid in (priya_id, karthik_id):
                    if uid not in existing_links:
                        db.add(TaskAssigneeModel(task_id=pay3.id, user_id=uid))
                if aarav_id:
                    pay3.created_by = aarav_id
                db.commit()

        if db.query(NotificationModel).count() == 0:
            todo_tasks = db.query(TaskModel).filter(TaskModel.status == TaskStatus.TODO.value).all()
            for t in todo_tasks:
                creator = user_repo.get_by_id(t.created_by)
                c_name = creator.full_name if creator else "Project Owner"
                links = [
                    r.user_id for r in db.query(TaskAssigneeModel).filter(TaskAssigneeModel.task_id == t.id).all()
                ]
                if not links and t.assignee_id:
                    links = [t.assignee_id]
                is_high = t.priority == TaskPriority.HIGH.value
                for uid in links:
                    if uid != t.created_by:
                        notification_repo.create(
                            user_id=uid,
                            actor_id=t.created_by,
                            title=(
                                f"High Priority Assigned: {t.task_key}"
                                if is_high
                                else f"Assigned to {t.task_key}"
                            ),
                            message=(
                                f"Urgent task from {c_name}: {t.task_key} ({t.title})"
                                if is_high
                                else f"{c_name} assigned you to {t.task_key}: {t.title}"
                            ),
                            project_id=t.project_id,
                            task_id=t.id,
                            priority=t.priority,
                        )

        # Also add sample Indian teammates + tasks into any pre-existing local projects if they have < 2 members
        if include_existing_users:
            sample_ids: List[str] = [
                users_by_email["aarav.sharma@pms.dev"],
                users_by_email["priya.nair@pms.dev"],
                users_by_email["rohan.verma@pms.dev"],
            ]
            for proj_row in db.query(ProjectModel).all():
                if proj_row.key in {"PAY", "KYC", "INFRA"}:
                    continue
                existing_members = {
                    m.user_id
                    for m in db.query(ProjectMembershipModel).filter_by(project_id=proj_row.id).all()
                }
                for sid in sample_ids:
                    if sid not in existing_members:
                        project_repo.add_member(proj_row.id, sid)

                if len(proj_row.tasks) <= 3:
                    extra_tasks = [
                        (
                            "Validate PBAC member visibility rules",
                            "Verify non-owner teammates can view and create tasks without delete rights.",
                            TaskStatus.IN_PROGRESS,
                            TaskPriority.HIGH,
                            users_by_email["priya.nair@pms.dev"],
                            2,
                        ),
                        (
                            "Add unit test coverage for task pagination",
                            "Ensure page_size and status filters combine cleanly.",
                            TaskStatus.TODO,
                            TaskPriority.MEDIUM,
                            users_by_email["rohan.verma@pms.dev"],
                            5,
                        ),
                        (
                            "Review responsive mobile table scrolling",
                            "Confirm zero horizontal overflow on 375px screens.",
                            TaskStatus.COMPLETED,
                            TaskPriority.LOW,
                            users_by_email["aarav.sharma@pms.dev"],
                            -1,
                        ),
                    ]
                    for title, desc, st, pr, assignee, offset in extra_tasks:
                        seq = task_repo.next_task_number(proj_row.id)
                        t = task_repo.create(
                            project_id=proj_row.id,
                            task_key=f"{proj_row.key}-{seq}",
                            title=title,
                            description=desc,
                            status=st,
                            priority=pr,
                            due_date=date.today() + timedelta(days=offset),
                            assignee_id=assignee,
                            created_by=proj_row.owner_id,
                        )
                        activity_repo.log(
                            actor_id=proj_row.owner_id,
                            action="task:create",
                            summary=f"Created {t.task_key}: {t.title}",
                            project_id=proj_row.id,
                            task_id=t.id,
                        )
        print("Seed completed successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed sample Indian users, projects, and tasks.")
    parser.add_argument(
        "--include-existing-users",
        action="store_true",
        help="Add existing local users to seeded projects and attach sample Indian teammates to existing projects.",
    )
    args = parser.parse_args()
    seed_database(include_existing_users=args.include_existing_users)
