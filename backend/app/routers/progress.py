from collections import Counter, defaultdict
from typing import Any, Dict, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.base import get_db
from app.db.models import (
    Conversation,
    Document,
    LearningActivity,
    User,
    Vocabulary,
    WritingAnalysis,
)

router = APIRouter(prefix="/api/progress", tags=["Progress"])


def _build_recommendations(
    total_docs: int,
    total_analyses: int,
    total_vocab: int,
    top_categories: List[Dict[str, Any]],
) -> List[str]:
    recs: List[str] = []
    if total_docs == 0:
        recs.append("Create your first document in the Writing Workspace to start tracking progress.")
    if total_analyses == 0:
        recs.append("Run a Grammar Check or Rewrite on a paragraph to identify your writing patterns.")
    if top_categories:
        top = top_categories[0]["category"]
        recs.append(
            f"Your most frequent feedback category is '{top}'. Use AI Coach to practice '{top}' rules with examples."
        )
    if total_vocab < 5:
        recs.append("Save unfamiliar words and synonyms to your Vocabulary Bank to build active recall.")
    else:
        recs.append("Review your saved Vocabulary Bank items to reinforce mastery.")
    return recs


@router.get("/overview")
def get_progress_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    docs = db.query(Document).filter(Document.user_id == current_user.id).all()
    analyses = db.query(WritingAnalysis).filter(WritingAnalysis.user_id == current_user.id).all()
    vocab = db.query(Vocabulary).filter(Vocabulary.user_id == current_user.id).all()
    conversations = db.query(Conversation).filter(Conversation.user_id == current_user.id).all()
    activities = (
        db.query(LearningActivity)
        .filter(LearningActivity.user_id == current_user.id)
        .order_by(LearningActivity.created_at.desc())
        .all()
    )

    category_counts: Counter[str] = Counter()
    for a in analyses:
        issues = (a.analysis_result or {}).get("issues", [])
        for issue in issues:
            cat = issue.get("category")
            if cat:
                category_counts[cat] += 1

    common_mistakes = [
        {"category": cat, "count": count}
        for cat, count in category_counts.most_common(8)
    ]

    daily_activity: Dict[str, int] = defaultdict(int)
    for act in activities:
        day_key = act.created_at.strftime("%Y-%m-%d")
        daily_activity[day_key] += 1

    activity_trend = [
        {"date": day, "count": count}
        for day, count in sorted(daily_activity.items())[-14:]
    ]

    accepted_count = sum(1 for a in analyses if a.status in ("accepted", "partial"))

    return {
        "total_documents": len(docs),
        "total_words": sum(d.word_count for d in docs),
        "total_analyses": len(analyses),
        "accepted_suggestions": accepted_count,
        "total_vocabulary": len(vocab),
        "mastered_vocabulary": sum(1 for v in vocab if v.mastery_level >= 4),
        "total_conversations": len(conversations),
        "common_mistakes": common_mistakes,
        "activity_trend": activity_trend,
        "recommendations": _build_recommendations(
            len(docs), len(analyses), len(vocab), common_mistakes
        ),
    }


@router.get("/history")
def get_learning_activity_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(LearningActivity)
        .filter(LearningActivity.user_id == current_user.id)
        .order_by(LearningActivity.created_at.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": r.id,
            "activity_type": r.activity_type,
            "activity_data": r.activity_data,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
