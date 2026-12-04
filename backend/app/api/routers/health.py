from fastapi import APIRouter

from app.api.schemas import ApiResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=ApiResponse[dict])
def health_check() -> ApiResponse[dict]:
    return ApiResponse(data={"status": "ok"}, message="Service healthy")
