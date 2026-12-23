from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.schemas.writing import WritingAnalysisPayload
from app.services.groq_client import GroqClient


class AdjustToneInput(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    target_tone: str = "professional"
    context_type: str = "professional_email"


async def adjust_tone(params: AdjustToneInput, client: GroqClient) -> WritingAnalysisPayload:
    """Adapt writing tone appropriately for the communication context."""
    system_prompt = (
        "You are a communication specialist. Adjust the text's tone to be "
        f"'{params.target_tone}' for a '{params.context_type}' context. "
        "Understand the situational context instead of mechanically swapping words. "
        "Preserve the sender's intent and key details."
    )
    user_prompt = (
        f"Adjust the tone to {params.target_tone} for {params.context_type}:\n"
        f"{wrap_untrusted_text('tone_input', params.text)}"
    )
    result = await client.complete_structured(system_prompt, user_prompt, WritingAnalysisPayload)
    result.original_text = params.text
    return result
