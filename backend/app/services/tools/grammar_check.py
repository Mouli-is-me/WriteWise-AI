from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.schemas.writing import WritingAnalysisPayload
from app.services.groq_client import GroqClient


class GrammarCheckInput(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    english_level: str = "intermediate"


async def grammar_check(params: GrammarCheckInput, client: GroqClient) -> WritingAnalysisPayload:
    """Check grammar, spelling, and punctuation while preserving original meaning."""
    system_prompt = (
        "You are an expert English grammar analyst and teacher. "
        "Detect grammar, spelling, and punctuation errors in the user's text. "
        "Preserve the user's exact original meaning and voice. Do not over-rewrite correct sentences. "
        f"Tailor explanations for an {params.english_level} English learner."
    )
    user_prompt = (
        "Analyze the following text for grammar, spelling, and punctuation issues.\n"
        f"{wrap_untrusted_text('grammar_input', params.text)}"
    )
    result = await client.complete_structured(system_prompt, user_prompt, WritingAnalysisPayload)
    result.original_text = params.text
    return result
