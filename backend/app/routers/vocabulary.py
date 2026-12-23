from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.base import get_db
from app.db.models import LearningActivity, User, Vocabulary

router = APIRouter(prefix="/api/vocabulary", tags=["Vocabulary"])


class VocabularyCreate(BaseModel):
    word: str = Field(min_length=1, max_length=120)
    definition: str = Field(min_length=1, max_length=2000)
    example: str = Field(default="", max_length=2000)
    synonyms: List[str] = Field(default_factory=list, max_length=15)


class VocabularyUpdate(BaseModel):
    definition: Optional[str] = Field(default=None, min_length=1, max_length=2000)
    example: Optional[str] = Field(default=None, max_length=2000)
    synonyms: Optional[List[str]] = None
    mastery_level: Optional[int] = Field(default=None, ge=1, le=5)


class VocabularyResponse(BaseModel):
    id: str
    word: str
    definition: str
    example: str
    synonyms: List[str]
    mastery_level: int
    created_at: datetime

    model_config = {"from_attributes": True}


@router.get("", response_model=List[VocabularyResponse])
def list_vocabulary(
    q: Optional[str] = Query(default=None, max_length=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Vocabulary).filter(Vocabulary.user_id == current_user.id)
    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            Vocabulary.word.ilike(term) | Vocabulary.definition.ilike(term)
        )
    return query.order_by(Vocabulary.created_at.desc()).all()


@router.post("", response_model=VocabularyResponse, status_code=status.HTTP_201_CREATED)
def add_vocabulary(
    payload: VocabularyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = Vocabulary(
        user_id=current_user.id,
        word=payload.word.strip(),
        definition=payload.definition.strip(),
        example=payload.example.strip(),
        synonyms=[s.strip() for s in payload.synonyms if s.strip()],
        mastery_level=1,
    )
    db.add(item)
    db.add(
        LearningActivity(
            user_id=current_user.id,
            activity_type="vocabulary_added",
            activity_data={"word": item.word},
        )
    )
    db.commit()
    db.refresh(item)
    return item


@router.patch("/{vocab_id}", response_model=VocabularyResponse)
def update_vocabulary(
    vocab_id: str,
    payload: VocabularyUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(Vocabulary)
        .filter(Vocabulary.id == vocab_id, Vocabulary.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vocabulary item not found")

    if payload.definition is not None:
        item.definition = payload.definition.strip()
    if payload.example is not None:
        item.example = payload.example.strip()
    if payload.synonyms is not None:
        item.synonyms = [s.strip() for s in payload.synonyms if s.strip()]
    if payload.mastery_level is not None:
        item.mastery_level = payload.mastery_level
        db.add(
            LearningActivity(
                user_id=current_user.id,
                activity_type="vocabulary_reviewed",
                activity_data={"word": item.word, "mastery_level": item.mastery_level},
            )
        )

    db.commit()
    db.refresh(item)
    return item


@router.delete("/{vocab_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vocabulary(
    vocab_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(Vocabulary)
        .filter(Vocabulary.id == vocab_id, Vocabulary.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vocabulary item not found")
    db.delete(item)
    db.commit()
