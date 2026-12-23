from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.sanitization import count_words, html_to_plain_text, sanitize_html
from app.core.security import get_current_user
from app.db.base import get_db
from app.db.models import Document, User
from app.schemas.document import DocumentCreate, DocumentResponse, DocumentUpdate

router = APIRouter(prefix="/api/documents", tags=["Documents"])


def _get_owned_document(doc_id: str, user_id: str, db: Session) -> Document:
    doc = db.query(Document).filter(Document.id == doc_id, Document.user_id == user_id).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
    return doc


@router.get("", response_model=List[DocumentResponse])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.updated_at.desc())
        .all()
    )


@router.post("", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
def create_document(
    payload: DocumentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean_html = sanitize_html(payload.content)
    plain = html_to_plain_text(clean_html)
    doc = Document(
        user_id=current_user.id,
        title=payload.title.strip() or "Untitled Document",
        content=clean_html,
        plain_text=plain,
        word_count=count_words(plain),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


@router.get("/{doc_id}", response_model=DocumentResponse)
def get_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_owned_document(doc_id, current_user.id, db)


@router.put("/{doc_id}", response_model=DocumentResponse)
def update_document(
    doc_id: str,
    payload: DocumentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = _get_owned_document(doc_id, current_user.id, db)
    if payload.title is not None:
        doc.title = payload.title.strip() or "Untitled Document"
    if payload.content is not None:
        clean_html = sanitize_html(payload.content)
        plain = html_to_plain_text(clean_html)
        doc.content = clean_html
        doc.plain_text = plain
        doc.word_count = count_words(plain)

    db.commit()
    db.refresh(doc)
    return doc


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = _get_owned_document(doc_id, current_user.id, db)
    db.delete(doc)
    db.commit()
