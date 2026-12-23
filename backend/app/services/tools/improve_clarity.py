from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.schemas.writing import WritingAnalysisPayload
from app.services.groq_client import GroqClient


class ImproveClarityInput(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    context_type: str = "general"


async def improve_clarity(params: ImproveClarityInput, client: GroqClient) -> WritingAnalysisPayload:
    """Reduce redundancy, simplify convoluted sentences, and improve readability."""
    system_prompt = (
        "You are an English clarity and readability specialist. "
        f"For a '{params.context_type}' context, eliminate redundancy, untangle run-on or ambiguous sentences, "
        "and improve flow while keeping every intended meaning intact."
    )
    user_prompt = (
        "Improve clarity, readability, and conciseness of:\n"
        f"{wrap_untrusted_text('clarity_input', params.text)}"
    )
    result = await client.complete_structured(system_prompt, user_prompt, WritingAnalysisPayload)
    result.original_text = params.text
    return result
