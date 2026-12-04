from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.api.schemas import ApiResponse, PolicyRuleOut, PolicySetOut
from app.authorization.pbac import PBACEngine, get_pbac_engine
from app.domain.entities import UserEntity

router = APIRouter(prefix="/policies", tags=["Authorization Policies (PBAC)"])


@router.get("", response_model=ApiResponse[PolicySetOut])
def list_policies(
    _current_user: UserEntity = Depends(get_current_user),
    pbac: PBACEngine = Depends(get_pbac_engine),
) -> ApiResponse[PolicySetOut]:
    ps = pbac.policy_set
    return ApiResponse(
        data=PolicySetOut(
            version=ps.version,
            model=ps.model,
            description=ps.description,
            policies=[
                PolicyRuleOut(
                    id=rule.id,
                    action=rule.action,
                    resource_type=rule.resource_type,
                    effect=rule.effect,
                    description=rule.description,
                    deny_reason=rule.deny_reason,
                    condition=rule.condition,
                )
                for rule in ps.rules
            ],
        )
    )
