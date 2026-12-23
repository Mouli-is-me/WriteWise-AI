from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.base import get_db
from app.db.models import Conversation, Document, User, WritingAnalysis

router = APIRouter(prefix="/api/history", tags=["History"])


@router.get("")
def get_unified_history(
    q: Optional[str] = Query(default=None, max_length=100),
    kind: Optional[str] = Query(default="all"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    term = q.strip().lower() if q else ""
    items = []

    if kind in ("all", "document"):
        docs = (
            db.query(Document)
            .filter(Document.user_id == current_user.id)
            .order_by(Document.updated_at.desc())
            .limit(50)
            .all()
        )
        for d in docs:
            if term and term not in d.title.lower() and term not in d.plain_text.lower():
                continue
            items.append(
                {
                    "id": d.id,
                    "kind": "document",
                    "title": d.title,
                    "preview": d.plain_text[:180],
                    "timestamp": d.updated_at.isoformat(),
                    "meta": {"word_count": d.word_count},
                }
            )

    if kind in ("all", "analysis"):
        analyses = (
            db.query(WritingAnalysis)
            .filter(WritingAnalysis.user_id == current_user.id)
            .order_by(WritingAnalysis.created_at.desc())
            .limit(50)
            .all()
        )
        for a in analyses:
            if term and term not in a.original_text.lower() and term not in a.improved_text.lower():
                continue
            items.append(
                {
                    "id": a.id,
                    "kind": "analysis",
                    "title": f"{a.context_type.replace('_', ' ').title()} ({a.target_tone})",
                    "preview": a.original_text[:180],
                    "timestamp": a.created_at.isoformat(),
                    "meta": {"status": a.status, "document_id": a.document_id},
                }
            )

    if kind in ("all", "conversation"):
        convs = (
            db.query(Conversation)
            .filter(Conversation.user_id == current_user.id)
            .order_by(Conversation.updated_at.desc())
            .limit(50)
            .all()
        )
        for c in convs:
            if term and term not in c.title.lower():
                continue
            items.append(
                {
                    "id": c.id,
                    "kind": "conversation",
                    "title": c.title,
                    "preview": f"{len(c.messages)} messages",
                    "timestamp": c.updated_at.isoformat(),
                    "meta": {"document_id": c.document_id},
                }
            )

    items.sort(key=lambda x: x["timestamp"], reverse=True)
    return items
