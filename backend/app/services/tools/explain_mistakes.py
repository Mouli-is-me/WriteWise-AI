from typing import Optional
from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.schemas.writing import ExplainMistakesPayload
from app.services.groq_client import GroqClient


class ExplainMistakesInput(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    focus_question: Optional[str] = Field(default=None, max_length=500)
    english_level: str = "intermediate"


async def explain_mistakes(
    params: ExplainMistakesInput, client: GroqClient
) -> ExplainMistakesPayload:
    """Explain grammatical mistakes, sentence construction, and recommend a practice exercise."""
    question_part = f" User's specific question: {params.focus_question}" if params.focus_question else ""
    system_prompt = (
        "You are an encouraging English learning coach. Explain mistakes and sentence construction clearly "
        f"for an '{params.english_level}' learner without oversimplifying advanced concepts.{question_part}"
    )
    user_prompt = (
        "Explain the grammatical/usage issues in this text and provide a practical exercise:\n"
        f"{wrap_untrusted_text('explain_input', params.text)}"
    )
    return await client.complete_structured(system_prompt, user_prompt, ExplainMistakesPayload)
