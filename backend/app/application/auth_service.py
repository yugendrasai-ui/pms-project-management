from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Dict

from app.core.config import get_settings
from app.core.exceptions import AuthenticationError, ConflictError, ValidationAppError
from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.domain.entities import UserEntity
from app.domain.repositories import TokenRepository, UserRepository


@dataclass(frozen=True)
class AuthTokensResult:
    user: UserEntity
    access_token: str
    refresh_token: str
    expires_in: int


class AuthService:
    def __init__(self, user_repo: UserRepository, token_repo: TokenRepository) -> None:
        self.user_repo = user_repo
        self.token_repo = token_repo

    def register(self, email: str, full_name: str, password: str) -> AuthTokensResult:
        if len(password) < 8:
            raise ValidationAppError("Password must be at least 8 characters long.")
        if not full_name.strip():
            raise ValidationAppError("Full name is required.")

        existing = self.user_repo.get_by_email(email)
        if existing is not None:
            raise ConflictError("An account with this email already exists.")

        pw_hash = hash_password(password)
        user = self.user_repo.create(email=email, full_name=full_name, password_hash=pw_hash)
        return self._issue_tokens(user)

    def login(self, email: str, password: str) -> AuthTokensResult:
        user = self.user_repo.get_by_email(email)
        if user is None or not verify_password(password, user.password_hash):
            raise AuthenticationError("Invalid email or password.", code="INVALID_CREDENTIALS")
        if not user.is_active:
            raise AuthenticationError("Account is inactive.", code="INACTIVE_ACCOUNT")
        return self._issue_tokens(user)

    def refresh(self, raw_refresh_token: str) -> AuthTokensResult:
        token_hash = hash_token(raw_refresh_token)
        record = self.token_repo.get_valid_refresh_token(token_hash)
        if record is None:
            raise AuthenticationError("Refresh token is invalid or expired.", code="REFRESH_INVALID")
        _, user_id = record
        user = self.user_repo.get_by_id(user_id)
        if user is None or not user.is_active:
            raise AuthenticationError("Account is no longer active.", code="INACTIVE_ACCOUNT")

        # Rotate refresh token so stolen tokens cannot be reused
        self.token_repo.revoke_refresh_token(token_hash)
        return self._issue_tokens(user)

    def logout(self, access_token: str, raw_refresh_token: str | None = None) -> None:
        payload = decode_access_token(access_token)
        exp_ts = int(payload["exp"])
        expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc)
        self.token_repo.revoke_access_jti(payload["jti"], expires_at)
        if raw_refresh_token:
            self.token_repo.revoke_refresh_token(hash_token(raw_refresh_token))

    def delete_account(self, user: UserEntity, access_token: str) -> None:
        self.logout(access_token=access_token, raw_refresh_token=None)
        self.user_repo.delete(user.id)

    def validate_access_token(self, access_token: str) -> UserEntity:
        payload = decode_access_token(access_token)
        if self.token_repo.is_access_jti_revoked(payload["jti"]):
            raise AuthenticationError("Token has been revoked.", code="TOKEN_REVOKED")
        user = self.user_repo.get_by_id(payload["sub"])
        if user is None or not user.is_active:
            raise AuthenticationError("User account not found or inactive.", code="USER_INVALID")
        return user

    def _issue_tokens(self, user: UserEntity) -> AuthTokensResult:
        settings = get_settings()
        access: Dict = create_access_token(user_id=user.id, email=user.email)
        raw_refresh = generate_refresh_token()
        refresh_exp = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
        self.token_repo.store_refresh_token(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            expires_at=refresh_exp,
        )
        return AuthTokensResult(
            user=user,
            access_token=access["token"],
            refresh_token=raw_refresh,
            expires_in=settings.access_token_expire_minutes * 60,
        )
