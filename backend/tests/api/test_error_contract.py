from fastapi import APIRouter
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.core.exceptions import AppError
from app.main import create_app


class _SamplePayload(BaseModel):
    count: int


def test_error_handlers_return_uniform_contract() -> None:
    app = create_app()
    test_router = APIRouter()

    @test_router.post("/api/_test/validate")
    def _validate(payload: _SamplePayload) -> dict[str, int]:
        return {"count": payload.count}

    @test_router.get("/api/_test/domain-error")
    def _domain_error() -> None:
        raise AppError(
            status_code=409,
            code="CONFLICT_SAMPLE",
            message="Resource already exists",
            details=[{"field": "code", "reason": "duplicate"}],
        )

    app.include_router(test_router)
    client = TestClient(app)

    validation_resp = client.post("/api/_test/validate", json={"count": "not-an-int"})
    assert validation_resp.status_code == 422
    val_body = validation_resp.json()
    assert val_body["error"]["code"] == "VALIDATION_ERROR"
    assert isinstance(val_body["error"]["message"], str)
    assert isinstance(val_body["error"]["details"], list)
    assert len(val_body["error"]["details"]) >= 1

    domain_resp = client.get("/api/_test/domain-error")
    assert domain_resp.status_code == 409
    assert domain_resp.json() == {
        "error": {
            "code": "CONFLICT_SAMPLE",
            "message": "Resource already exists",
            "details": [{"field": "code", "reason": "duplicate"}],
        }
    }

    not_found_resp = client.get("/api/does-not-exist")
    assert not_found_resp.status_code == 404
    nf_body = not_found_resp.json()
    assert nf_body["error"]["code"] == "NOT_FOUND"
    assert isinstance(nf_body["error"]["message"], str)
    assert isinstance(nf_body["error"]["details"], list)

