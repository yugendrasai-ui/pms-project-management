from dataclasses import dataclass
from enum import Enum
from pathlib import Path
from typing import Any, Dict, Optional

from app.authorization.policy_loader import PolicyRule, PolicySet, load_policies
from app.core.config import get_settings
from app.core.exceptions import AuthorizationError


@dataclass(frozen=True)
class PolicyDecision:
    allowed: bool
    action: str
    rule_id: str
    reason: str


def _resolve_path(scope: Dict[str, Any], path: str) -> Any:
    """Resolve dot-notation attribute paths like 'user.id' or 'resource.status'."""
    parts = path.split(".")
    current: Any = scope
    for part in parts:
        if current is None:
            return None
        if isinstance(current, dict):
            current = current.get(part)
        else:
            current = getattr(current, part, None)
    if isinstance(current, Enum):
        return current.value
    return current


def _normalize(value: Any) -> Any:
    if isinstance(value, Enum):
        return value.value
    return value


def _evaluate_condition(node: Dict[str, Any], scope: Dict[str, Any]) -> bool:
    """Recursively evaluate declarative YAML condition trees (all/any/not/leaf ops)."""
    if "all" in node:
        return all(_evaluate_condition(child, scope) for child in node["all"])
    if "any" in node:
        return any(_evaluate_condition(child, scope) for child in node["any"])
    if "not" in node:
        return not _evaluate_condition(node["not"], scope)

    op = node.get("op")
    left_val = _resolve_path(scope, node["left"]) if "left" in node else node.get("left_literal")

    if "right" in node:
        right_val = _resolve_path(scope, node["right"])
    else:
        right_val = _normalize(node.get("right_literal"))

    if op == "eq":
        return left_val is not None and left_val == right_val
    if op == "neq":
        return left_val != right_val
    if op == "in":
        if right_val is None:
            return False
        return left_val in right_val
    if op == "not_in":
        if right_val is None:
            return True
        return left_val not in right_val
    if op == "truthy":
        return bool(left_val)
    if op == "falsy":
        return not bool(left_val)
    if op == "non_empty":
        if isinstance(left_val, str):
            return bool(left_val.strip())
        return bool(left_val)

    raise ValueError(f"Unsupported PBAC policy operator: {op}")


class PBACEngine:
    """Centralized Policy-Based Access Control (PBAC) evaluator."""

    def __init__(self, policy_set: PolicySet) -> None:
        self.policy_set = policy_set

    @classmethod
    def from_file(cls, policy_path: Optional[Path] = None) -> "PBACEngine":
        resolved = policy_path or get_settings().resolved_policy_path
        return cls(load_policies(resolved))

    def evaluate(
        self,
        user: Any,
        action: str,
        resource: Any,
        context: Optional[Dict[str, Any]] = None,
    ) -> PolicyDecision:
        rule: Optional[PolicyRule] = self.policy_set.rules_by_action.get(action)
        if rule is None:
            return PolicyDecision(
                allowed=False,
                action=action,
                rule_id="PBAC-DEFAULT-DENY",
                reason=f"No PBAC policy registered for action '{action}'.",
            )

        scope = {
            "user": user,
            "resource": resource,
            "context": context or {},
        }
        matched = _evaluate_condition(rule.condition, scope)
        allowed = matched if rule.effect == "allow" else not matched

        if allowed:
            return PolicyDecision(
                allowed=True,
                action=action,
                rule_id=rule.id,
                reason=rule.description,
            )
        return PolicyDecision(
            allowed=False,
            action=action,
            rule_id=rule.id,
            reason=rule.deny_reason,
        )

    def authorize(
        self,
        user: Any,
        action: str,
        resource: Any,
        context: Optional[Dict[str, Any]] = None,
    ) -> PolicyDecision:
        decision = self.evaluate(user=user, action=action, resource=resource, context=context)
        if not decision.allowed:
            raise AuthorizationError(
                message=decision.reason,
                rule_id=decision.rule_id,
                action=action,
            )
        return decision


_default_engine: Optional[PBACEngine] = None


def get_pbac_engine() -> PBACEngine:
    global _default_engine
    if _default_engine is None:
        _default_engine = PBACEngine.from_file()
    return _default_engine


def authorize(
    user: Any,
    action: str,
    resource: Any,
    context: Optional[Dict[str, Any]] = None,
) -> PolicyDecision:
    """Top-level PBAC authorization helper: authorize(user, action, resource)."""
    return get_pbac_engine().authorize(user=user, action=action, resource=resource, context=context)
