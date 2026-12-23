from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

from app.schemas.writing import ContextType
from app.schemas.auth import ToneType


IntentCategory = Literal[
    "writing_improvement",
    "learning_question",
    "document_analysis",
    "draft_generation",
    "general_chat",
]


class AgentIntent(BaseModel):
    category: IntentCategory
    summary: str
    content_type: str = "general"
    intended_audience: str = "general reader"
    desired_tone: str = "natural"
    modifies_document: bool = False
    needs_tools: bool = True


class PlannedToolCall(BaseModel):
    tool_name: str
    reason: str
    arguments: Dict[str, Any] = Field(default_factory=dict)


class AgentPlan(BaseModel):
    steps: List[PlannedToolCall] = Field(default_factory=list, max_length=3)


class QualityCheckResult(BaseModel):
    passed: bool
    meaning_preserved: bool
    tone_consistent: bool
    notes: str
    disclaimer: str = (
        "AI quality checks assist review and do not guarantee perfection; please review before applying."
    )


class AgentExecuteRequest(BaseModel):
    message: str = Field(min_length=1, max_length=10000)
    document_text: Optional[str] = Field(default=None, max_length=25000)
    selected_text: Optional[str] = Field(default=None, max_length=10000)
    document_id: Optional[str] = None
    context_type: ContextType = "general"
    target_tone: ToneType = "natural"
    conversation_id: Optional[str] = None


class AgentExecuteResponse(BaseModel):
    conversation_id: str
    intent: AgentIntent
    tools_used: List[str] = Field(default_factory=list)
    tool_outputs: Dict[str, Any] = Field(default_factory=dict)
    quality_check: Optional[QualityCheckResult] = None
    assistant_message: str
    proposed_text: Optional[str] = None
    requires_user_approval: bool = False


class AgentChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=10000)
    conversation_id: Optional[str] = None
    document_id: Optional[str] = None
    document_text: Optional[str] = Field(default=None, max_length=25000)


class MessageResponse(BaseModel):
    id: str
    role: str
    content: str
    metadata_json: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime

    model_config = {"from_attributes": True}


class ConversationResponse(BaseModel):
    id: str
    title: str
    document_id: Optional[str]
    created_at: datetime
    updated_at: datetime
    messages: List[MessageResponse] = Field(default_factory=list)

    model_config = {"from_attributes": True}
