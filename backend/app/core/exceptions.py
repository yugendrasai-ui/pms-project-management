from typing import Any, Dict, Optional


class AppError(Exception):
    """Base application exception handled by the centralized exception layer."""

    def __init__(
        self,
        message: str,
        status_code: int = 400,
        code: str = "APP_ERROR",
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details or {}


class AuthenticationError(AppError):
    def __init__(self, message: str = "Authentication required.", code: str = "UNAUTHORIZED") -> None:
        super().__init__(message=message, status_code=401, code=code)


class AuthorizationError(AppError):
    def __init__(
        self,
        message: str = "Action denied by access policy.",
        rule_id: Optional[str] = None,
        action: Optional[str] = None,
    ) -> None:
        details: Dict[str, Any] = {}
        if rule_id:
            details["rule_id"] = rule_id
        if action:
            details["action"] = action
        super().__init__(message=message, status_code=403, code="POLICY_DENIED", details=details)


class NotFoundError(AppError):
    def __init__(self, resource: str = "Resource") -> None:
        super().__init__(message=f"{resource} not found.", status_code=404, code="NOT_FOUND")


class ConflictError(AppError):
    def __init__(self, message: str) -> None:
        super().__init__(message=message, status_code=409, code="CONFLICT")


class ValidationAppError(AppError):
    def __init__(self, message: str, details: Optional[Dict[str, Any]] = None) -> None:
        super().__init__(message=message, status_code=422, code="VALIDATION_ERROR", details=details)
