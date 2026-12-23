import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.sanitization import wrap_untrusted_text
from app.core.security import get_current_user
from app.db.base import get_db
from app.db.models import Conversation, Document, LearningActivity, Message, User
from app.schemas.agent import (
    AgentChatRequest,
    AgentExecuteRequest,
    AgentExecuteResponse,
    ConversationResponse,
)
from app.services.agent.orchestrator import writewise_agent
from app.services.groq_client import GroqServiceError, groq_client

router = APIRouter(prefix="/api/agent", tags=["Agent"])
limiter = Limiter(key_func=get_remote_address)
settings = get_settings()


def _get_or_create_conversation(
    db: Session,
    user: User,
    conversation_id: str | None,
    document_id: str | None,
    first_message: str,
) -> Conversation:
    if conversation_id:
        conv = (
            db.query(Conversation)
            .filter(Conversation.id == conversation_id, Conversation.user_id == user.id)
            .first()
        )
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
        return conv

    if document_id:
        doc = (
            db.query(Document)
            .filter(Document.id == document_id, Document.user_id == user.id)
            .first()
        )
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    title = first_message.strip()[:60] or "New Conversation"
    conv = Conversation(user_id=user.id, document_id=document_id, title=title)
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv


def _load_history(conv: Conversation) -> List[dict]:
    return [{"role": m.role, "content": m.content} for m in conv.messages if m.role in ("user", "assistant")]


@router.get("/conversations", response_model=List[ConversationResponse])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Conversation)
        .filter(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
        .limit(50)
        .all()
    )


@router.get("/conversations/{conversation_id}", response_model=ConversationResponse)
def get_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == current_user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return conv


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == current_user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    db.delete(conv)
    db.commit()


@router.post("/execute", response_model=AgentExecuteResponse)
@limiter.limit(settings.rate_limit_ai_per_minute)
async def execute_agent(
    request: Request,
    payload: AgentExecuteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = _get_or_create_conversation(
        db, current_user, payload.conversation_id, payload.document_id, payload.message
    )
    history = _load_history(conv)
    level = current_user.preferences.english_level if current_user.preferences else "intermediate"

    try:
        result = await writewise_agent.run(payload, history=history, english_level=level)
    except GroqServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    db.add(Message(conversation_id=conv.id, role="user", content=payload.message))
    db.add(
        Message(
            conversation_id=conv.id,
            role="assistant",
            content=result["assistant_message"],
            metadata_json={
                "tools_used": result["tools_used"],
                "proposed_text": result["proposed_text"],
                "requires_user_approval": result["requires_user_approval"],
            },
        )
    )
    db.add(
        LearningActivity(
            user_id=current_user.id,
            activity_type="agent_execute",
            activity_data={"tools_used": result["tools_used"], "intent": result["intent"].category},
        )
    )
    db.commit()

    return AgentExecuteResponse(
        conversation_id=conv.id,
        intent=result["intent"],
        tools_used=result["tools_used"],
        tool_outputs=result["tool_outputs"],
        quality_check=result["quality_check"],
        assistant_message=result["assistant_message"],
        proposed_text=result["proposed_text"],
        requires_user_approval=result["requires_user_approval"],
    )


@router.post("/chat", response_model=AgentExecuteResponse)
@limiter.limit(settings.rate_limit_ai_per_minute)
async def chat_with_agent(
    request: Request,
    payload: AgentChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    exec_req = AgentExecuteRequest(
        message=payload.message,
        conversation_id=payload.conversation_id,
        document_id=payload.document_id,
        document_text=payload.document_text,
    )
    return await execute_agent(request, exec_req, current_user, db)


@router.post("/stream")
@limiter.limit(settings.rate_limit_ai_per_minute)
async def stream_agent_chat(
    request: Request,
    payload: AgentChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = _get_or_create_conversation(
        db, current_user, payload.conversation_id, payload.document_id, payload.message
    )
    history = _load_history(conv)
    level = current_user.preferences.english_level if current_user.preferences else "intermediate"

    db.add(Message(conversation_id=conv.id, role="user", content=payload.message))
    db.add(
        LearningActivity(
            user_id=current_user.id,
            activity_type="coach_chat",
            activity_data={"conversation_id": conv.id},
        )
    )
    db.commit()

    system_prompt = (
        "You are WriteWise AI Coach, an expert, encouraging English communication teacher. "
        f"Adapt your explanations to an '{level}' English learner. "
        "Answer grammar, vocabulary, usage, and phrasing questions clearly with practical examples. "
        "Distinguish between general English questions and document edits."
    )
    messages = [{"role": "system", "content": system_prompt}]
    messages.extend(history[-10:])
    user_content = wrap_untrusted_text("chat_msg", payload.message)
    if payload.document_text:
        user_content += f"\nOptional document context:\n{wrap_untrusted_text('doc_ctx', payload.document_text)}"
    messages.append({"role": "user", "content": user_content})

    async def event_generator():
        yield f"data: {json.dumps({'type': 'meta', 'conversation_id': conv.id})}\n\n"
        full_reply: List[str] = []
        try:
            async for delta in groq_client.stream_text(messages):
                full_reply.append(delta)
                yield f"data: {json.dumps({'type': 'token', 'content': delta})}\n\n"
            final_text = "".join(full_reply).strip()
            db.add(Message(conversation_id=conv.id, role="assistant", content=final_text))
            db.commit()
            yield f"data: {json.dumps({'type': 'done', 'conversation_id': conv.id})}\n\n"
        except GroqServiceError as exc:
            yield f"data: {json.dumps({'type': 'error', 'detail': str(exc)})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
