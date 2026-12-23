from datetime import datetime
from pydantic import BaseModel, Field


class DocumentCreate(BaseModel):
    title: str = Field(default="Untitled Document", min_length=1, max_length=255)
    content: str = Field(default="", max_length=100000)


class DocumentUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    content: str | None = Field(default=None, max_length=100000)


class DocumentResponse(BaseModel):
    id: str
    user_id: str
    title: str
    content: str
    plain_text: str
    word_count: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
