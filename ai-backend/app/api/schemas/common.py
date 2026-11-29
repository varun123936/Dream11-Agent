from typing import Generic, Literal, TypeVar

from pydantic import BaseModel


T = TypeVar("T")


class ErrorDetail(BaseModel):
    code: Literal["VALIDATION_ERROR", "NOT_FOUND", "INTERNAL_ERROR"]
    message: str


class SuccessResponse(BaseModel, Generic[T]):
    success: bool = True
    data: T
    message: str


class ErrorResponse(BaseModel):
    success: bool = False
    data: None = None
    error: ErrorDetail
