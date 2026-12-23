from typing import List
from fastapi import APIRouter, Depends, HTTPException, Request, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.db.base import get_db
from app.db.models import Document, LearningActivity, User, WritingAnalysis
from app.schemas.writing import (
    DecisionRequest,
    ExplainMistakesPayload,
    WritingAnalysisPayload,
    WritingAnalysisRecord,
    WritingAnalyzeRequest,
    WritingEvaluateRequest,
    WritingEvaluationPayload,
    WritingExplainRequest,
    WritingRewriteRequest,
)
from app.services.groq_client import GroqServiceError, groq_client
from app.services.tools.evaluate_writing import EvaluateWritingInput, evaluate_writing
from app.services.tools.explain_mistakes import ExplainMistakesInput, explain_mistakes
from app.services.tools.generate_writing_draft import (
    GenerateDraftInput,
    GenerateDraftPayload,
    generate_writing_draft,
)
from app.services.tools.grammar_check import GrammarCheckInput, grammar_check
from app.services.tools.rewrite_text import RewriteTextInput, rewrite_text
from app.services.tools.thanglish_to_english import (
    ThanglishConversionPayload,
    ThanglishInput,
    thanglish_to_english,
)

router = APIRouter(prefix="/api/writing", tags=["Writing"])
limiter = Limiter(key_func=get_remote_address)
settings = get_settings()


def _verify_doc_ownership(doc_id: str | None, user_id: str, db: Session) -> None:
    if not doc_id:
        return
    doc = db.query(Document).filter(Document.id == doc_id, Document.user_id == user_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")


def _record_analysis(
    db: Session,
    user: User,
    document_id: str | None,
    context_type: str,
    target_tone: str,
    payload: WritingAnalysisPayload,
) -> WritingAnalysis:
    record = WritingAnalysis(
        user_id=user.id,
        document_id=document_id,
        context_type=context_type,
        target_tone=target_tone,
        original_text=payload.original_text,
        improved_text=payload.improved_text,
        analysis_result=payload.model_dump(),
        status="pending",
    )
    db.add(record)

    categories = [issue.category for issue in payload.issues]
    db.add(
        LearningActivity(
            user_id=user.id,
            activity_type="analysis",
            activity_data={
                "context_type": context_type,
                "target_tone": target_tone,
                "issue_count": len(payload.issues),
                "categories": categories,
            },
        )
    )
    db.commit()
    db.refresh(record)
    return record


@router.post("/analyze", response_model=WritingAnalysisRecord)
@limiter.limit(settings.rate_limit_ai_per_minute)
async def analyze_writing(
    request: Request,
    payload: WritingAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _verify_doc_ownership(payload.document_id, current_user.id, db)
    level = current_user.preferences.english_level if current_user.preferences else "intermediate"
    try:
        result = await grammar_check(
            GrammarCheckInput(text=payload.text, english_level=level),
            groq_client,
        )
    except GroqServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    return _record_analysis(
        db, current_user, payload.document_id, payload.context_type, payload.target_tone, result
    )


@router.post("/rewrite", response_model=WritingAnalysisRecord)
@limiter.limit(settings.rate_limit_ai_per_minute)
async def rewrite_writing(
    request: Request,
    payload: WritingRewriteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _verify_doc_ownership(payload.document_id, current_user.id, db)
    try:
        result = await rewrite_text(
            RewriteTextInput(
                text=payload.text,
                context_type=payload.context_type,
                target_tone=payload.target_tone,
                instruction=payload.instruction,
            ),
            groq_client,
        )
    except GroqServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    return _record_analysis(
        db, current_user, payload.document_id, payload.context_type, payload.target_tone, result
    )


@router.post("/explain", response_model=ExplainMistakesPayload)
@limiter.limit(settings.rate_limit_ai_per_minute)
async def explain_writing(
    request: Request,
    payload: WritingExplainRequest,
    current_user: User = Depends(get_current_user),
):
    level = current_user.preferences.english_level if current_user.preferences else "intermediate"
    try:
        return await explain_mistakes(
            ExplainMistakesInput(
                text=payload.text,
                focus_question=payload.focus_question,
                english_level=level,
            ),
            groq_client,
        )
    except GroqServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@router.post("/evaluate", response_model=WritingEvaluationPayload)
@limiter.limit(settings.rate_limit_ai_per_minute)
async def evaluate_user_writing(
    request: Request,
    payload: WritingEvaluateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        result = await evaluate_writing(
            EvaluateWritingInput(
                text=payload.text,
                context_type=payload.context_type,
                target_tone=payload.target_tone,
            ),
            groq_client,
        )
    except GroqServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    db.add(
        LearningActivity(
            user_id=current_user.id,
            activity_type="evaluation",
            activity_data={"context_type": payload.context_type, "target_tone": payload.target_tone},
        )
    )
    db.commit()
    return result


@router.get("/analyses", response_model=List[WritingAnalysisRecord])
def list_analyses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(WritingAnalysis)
        .filter(WritingAnalysis.user_id == current_user.id)
        .order_by(WritingAnalysis.created_at.desc())
        .limit(50)
        .all()
    )


@router.post("/analyses/{analysis_id}/decision", response_model=WritingAnalysisRecord)
def record_analysis_decision(
    analysis_id: str,
    payload: DecisionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = (
        db.query(WritingAnalysis)
        .filter(WritingAnalysis.id == analysis_id, WritingAnalysis.user_id == current_user.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")

    record.status = payload.decision
    db.add(
        LearningActivity(
            user_id=current_user.id,
            activity_type=f"suggestion_{payload.decision}",
            activity_data={"analysis_id": record.id},
        )
    )
    db.commit()
    db.refresh(record)
    return record


@router.post("/generate", response_model=GenerateDraftPayload)
@limiter.limit(settings.rate_limit_ai_per_minute)
async def generate_content(
    request: Request,
    payload: GenerateDraftInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        result = await generate_writing_draft(payload, groq_client)
    except GroqServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    db.add(
        LearningActivity(
            user_id=current_user.id,
            activity_type="content_generated",
            activity_data={"content_kind": payload.content_kind, "target_tone": payload.target_tone},
        )
    )
    db.commit()
    return result


@router.post("/thanglish", response_model=ThanglishConversionPayload)
@limiter.limit(settings.rate_limit_ai_per_minute)
async def convert_thanglish(
    request: Request,
    payload: ThanglishInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        result = await thanglish_to_english(payload, groq_client)
    except GroqServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    db.add(
        LearningActivity(
            user_id=current_user.id,
            activity_type="thanglish_conversion",
            activity_data={"target_tone": payload.target_tone},
        )
    )
    db.commit()
    return result
