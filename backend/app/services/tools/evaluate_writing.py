from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.schemas.writing import WritingEvaluationPayload
from app.services.groq_client import GroqClient


class EvaluateWritingInput(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    context_type: str = "general"
    target_tone: str = "natural"


async def evaluate_writing(
    params: EvaluateWritingInput, client: GroqClient
) -> WritingEvaluationPayload:
    """Assess grammar, vocabulary, clarity, sentence structure, readability, and tone consistency."""
    system_prompt = (
        "You are an educational English writing evaluator. Assess the text across all 6 dimensions: "
        "grammar, vocabulary, clarity, sentence_structure, readability, tone_consistency. "
        f"Context: '{params.context_type}', target tone: '{params.target_tone}'. "
        "Never present feedback as a scientifically validated or standardized proficiency score; "
        "keep ratings qualitative and actionable."
    )
    user_prompt = (
        "Evaluate the following text across all 6 dimensions:\n"
        f"{wrap_untrusted_text('eval_input', params.text)}"
    )
    return await client.complete_structured(system_prompt, user_prompt, WritingEvaluationPayload)
