from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field

from app.schemas.auth import ToneType


ContextType = Literal[
    "general",
    "professional_email",
    "academic_assignment",
    "report",
    "essay",
    "internship_application",
    "formal_request",
    "presentation",
    "casual_conversation",
    "social_media",
]

IssueCategory = Literal[
    "grammar",
    "spelling",
    "punctuation",
    "clarity",
    "redundancy",
    "vocabulary",
    "tone",
    "structure",
    "naturalness",
]

SeverityLevel = Literal["low", "medium", "high"]
ConfidenceLevel = Literal["low", "medium", "high"]
AnalysisDecision = Literal["pending", "accepted", "rejected", "partial"]


class WritingIssue(BaseModel):
    original: str = Field(min_length=1)
    suggestion: str = Field(min_length=1)
    category: IssueCategory = "grammar"
    explanation: str = Field(min_length=1)
    severity: SeverityLevel = "medium"


class WritingAnalysisPayload(BaseModel):
    original_text: str
    improved_text: str
    overall_assessment: str
    issues: List[WritingIssue] = Field(default_factory=list)
    alternative_expressions: List[str] = Field(default_factory=list)
    learning_takeaways: List[str] = Field(default_factory=list)
    confidence: ConfidenceLevel = "medium"


class EvaluationDimension(BaseModel):
    dimension: Literal[
        "grammar",
        "vocabulary",
        "clarity",
        "sentence_structure",
        "readability",
        "tone_consistency",
    ]
    rating: Literal["needs_work", "developing", "solid", "strong"]
    feedback: str
    recommendation: str


class WritingEvaluationPayload(BaseModel):
    summary: str
    disclaimer: str = (
        "AI-generated feedback is an educational guide, not a formal or standardized proficiency score."
    )
    dimensions: List[EvaluationDimension] = Field(default_factory=list)
    priority_next_steps: List[str] = Field(default_factory=list)
    confidence: ConfidenceLevel = "medium"


class VocabularyEnhancementItem(BaseModel):
    original_phrase: str
    upgraded_options: List[str] = Field(default_factory=list)
    nuance_difference: str
    example_sentence: str


class VocabularyEnhancementPayload(BaseModel):
    improved_text: str
    suggestions: List[VocabularyEnhancementItem] = Field(default_factory=list)
    learning_takeaways: List[str] = Field(default_factory=list)


class MistakeExplanationItem(BaseModel):
    mistake: str
    correction: str
    rule_summary: str
    why_it_matters: str
    practice_tip: str


class ExplainMistakesPayload(BaseModel):
    summary: str
    explanations: List[MistakeExplanationItem] = Field(default_factory=list)
    recommended_exercise: str = ""


class WritingAnalyzeRequest(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    document_id: Optional[str] = None
    context_type: ContextType = "general"
    target_tone: ToneType = "natural"


class WritingRewriteRequest(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    document_id: Optional[str] = None
    context_type: ContextType = "general"
    target_tone: ToneType = "professional"
    instruction: Optional[str] = Field(default=None, max_length=500)


class WritingExplainRequest(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    focus_question: Optional[str] = Field(default=None, max_length=500)


class WritingEvaluateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    context_type: ContextType = "general"
    target_tone: ToneType = "natural"


class DecisionRequest(BaseModel):
    decision: Literal["accepted", "rejected", "partial"]


class WritingAnalysisRecord(BaseModel):
    id: str
    document_id: Optional[str]
    context_type: str
    target_tone: str
    original_text: str
    improved_text: str
    analysis_result: WritingAnalysisPayload
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}
