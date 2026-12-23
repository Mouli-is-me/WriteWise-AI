from datetime import datetime
from typing import Any, Dict, Literal
from pydantic import BaseModel, EmailStr, Field


ToneType = Literal[
    "professional", "formal", "casual", "friendly",
    "academic", "persuasive", "concise", "natural",
]
EnglishLevel = Literal["beginner", "intermediate", "upper-intermediate", "advanced"]


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserPreferencesResponse(BaseModel):
    preferred_tone: str
    english_level: str
    writing_preferences: Dict[str, Any] = Field(default_factory=dict)

    model_config = {"from_attributes": True}


class UpdatePreferencesRequest(BaseModel):
    preferred_tone: ToneType | None = None
    english_level: EnglishLevel | None = None
    writing_preferences: Dict[str, Any] | None = None


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    created_at: datetime
    preferences: UserPreferencesResponse | None = None

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
