from typing import List
from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.services.groq_client import GroqClient


class AnalyzeDocumentInput(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    context_type: str = "general"


class AnalyzeDocumentPayload(BaseModel):
    detected_purpose: str
    detected_tone: str
    target_audience: str
    strengths: List[str] = Field(default_factory=list)
    key_weaknesses: List[str] = Field(default_factory=list)
    recommended_actions: List[str] = Field(default_factory=list)


async def analyze_document(
    params: AnalyzeDocumentInput, client: GroqClient
) -> AnalyzeDocumentPayload:
    """Analyze overall document purpose, audience, tone, strengths, and priorities."""
    system_prompt = (
        "You are a senior writing editor. Analyze the document's purpose, current tone, "
        "intended audience, strengths, weaknesses, and prioritized improvement actions."
    )
    user_prompt = (
        f"Context hint: {params.context_type}\n"
        f"Analyze this document:\n{wrap_untrusted_text('doc_input', params.text)}"
    )
    return await client.complete_structured(system_prompt, user_prompt, AnalyzeDocumentPayload)
