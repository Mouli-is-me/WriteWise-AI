from typing import Optional
from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.schemas.writing import WritingAnalysisPayload
from app.services.groq_client import GroqClient


class RewriteTextInput(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    context_type: str = "general"
    target_tone: str = "natural"
    instruction: Optional[str] = Field(default=None, max_length=500)


async def rewrite_text(params: RewriteTextInput, client: GroqClient) -> WritingAnalysisPayload:
    """Rewrite text for naturalness and fluency while preserving core intent."""
    extra = f" Specific user instruction: {params.instruction}." if params.instruction else ""
    system_prompt = (
        "You are WriteWise AI, an intelligent English writing coach. "
        f"Improve the text for a '{params.context_type}' context with a '{params.target_tone}' tone.{extra} "
        "Preserve the user's original meaning and facts—never invent new facts or commitments. "
        "Provide clear explanations and alternative expressions."
    )
    user_prompt = (
        "Improve and rewrite the following text while preserving meaning:\n"
        f"{wrap_untrusted_text('rewrite_input', params.text)}"
    )
    result = await client.complete_structured(system_prompt, user_prompt, WritingAnalysisPayload)
    result.original_text = params.text
    return result
