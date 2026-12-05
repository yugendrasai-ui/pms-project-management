from fastapi import APIRouter, Body, Depends, status

from app.api.deps import get_auth_service, get_current_token, get_current_user
from app.api.mappers import to_user_out
from app.api.schemas import (
    ApiResponse,
    AuthOut,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    RegisterRequest,
    UserOut,
)
from app.application.auth_service import AuthService
from app.domain.entities import UserEntity

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=ApiResponse[AuthOut], status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[AuthOut]:
    result = auth_service.register(
        email=payload.email,
        full_name=payload.full_name,
        password=payload.password,
    )
    return ApiResponse(
        data=AuthOut(
            user=to_user_out(result.user),
            access_token=result.access_token,
            refresh_token=result.refresh_token,
            expires_in=result.expires_in,
        ),
        message="Account created successfully",
    )


@router.post("/login", response_model=ApiResponse[AuthOut])
def login(
    payload: LoginRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[AuthOut]:
    result = auth_service.login(email=payload.email, password=payload.password)
    return ApiResponse(
        data=AuthOut(
            user=to_user_out(result.user),
            access_token=result.access_token,
            refresh_token=result.refresh_token,
            expires_in=result.expires_in,
        ),
        message="Signed in successfully",
    )


@router.post("/refresh", response_model=ApiResponse[AuthOut])
def refresh(
    payload: RefreshRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[AuthOut]:
    result = auth_service.refresh(payload.refresh_token)
    return ApiResponse(
        data=AuthOut(
            user=to_user_out(result.user),
            access_token=result.access_token,
            refresh_token=result.refresh_token,
            expires_in=result.expires_in,
        ),
        message="Token refreshed",
    )


@router.post("/logout", response_model=ApiResponse[dict])
def logout(
    payload: LogoutRequest | None = Body(default=None),
    token: str = Depends(get_current_token),
    current_user: UserEntity = Depends(get_current_user),
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[dict]:
    refresh_token = payload.refresh_token if payload else None
    auth_service.logout(access_token=token, raw_refresh_token=refresh_token)
    return ApiResponse(data={"revoked": True, "user_id": current_user.id}, message="Logged out")


@router.get("/me", response_model=ApiResponse[UserOut])
def me(current_user: UserEntity = Depends(get_current_user)) -> ApiResponse[UserOut]:
    return ApiResponse(data=to_user_out(current_user))


@router.delete("/me", response_model=ApiResponse[dict])
def delete_me(
    token: str = Depends(get_current_token),
    current_user: UserEntity = Depends(get_current_user),
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[dict]:
    auth_service.delete_account(user=current_user, access_token=token)
    return ApiResponse(data={"deleted": True, "user_id": current_user.id}, message="Account deleted")
