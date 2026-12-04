from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List

import yaml


@dataclass(frozen=True)
class PolicyRule:
    id: str
    action: str
    resource_type: str
    effect: str
    description: str
    deny_reason: str
    condition: Dict[str, Any]


@dataclass(frozen=True)
class PolicySet:
    version: str
    model: str
    description: str
    rules_by_action: Dict[str, PolicyRule]
    rules: List[PolicyRule]


def load_policies(policy_path: Path) -> PolicySet:
    """Load and validate PBAC policy rules from YAML configuration."""
    if not policy_path.exists():
        raise FileNotFoundError(f"PBAC policy configuration not found: {policy_path}")

    with policy_path.open("r", encoding="utf-8") as handle:
        raw = yaml.safe_load(handle)

    if not isinstance(raw, dict) or "policies" not in raw:
        raise ValueError("Invalid PBAC policy YAML: missing top-level 'policies' key.")

    rules: List[PolicyRule] = []
    rules_by_action: Dict[str, PolicyRule] = {}

    for item in raw["policies"]:
        rule = PolicyRule(
            id=str(item["id"]),
            action=str(item["action"]),
            resource_type=str(item["resource_type"]),
            effect=str(item.get("effect", "allow")),
            description=str(item.get("description", "")),
            deny_reason=str(item.get("deny_reason", "Action denied by access policy.")),
            condition=dict(item["condition"]),
        )
        rules.append(rule)
        rules_by_action[rule.action] = rule

    return PolicySet(
        version=str(raw.get("version", "1.0")),
        model=str(raw.get("model", "policy-based-access-control")),
        description=str(raw.get("description", "")).strip(),
        rules_by_action=rules_by_action,
        rules=rules,
    )
