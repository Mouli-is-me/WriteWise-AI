from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.schemas.writing import VocabularyEnhancementPayload
from app.services.groq_client import GroqClient


class EnhanceVocabularyInput(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    context_type: str = "general"
    english_level: str = "intermediate"


async def enhance_vocabulary(
    params: EnhanceVocabularyInput, client: GroqClient
) -> VocabularyEnhancementPayload:
    """Suggest precise, natural vocabulary upgrades with nuance explanations."""
    system_prompt = (
        "You are an English vocabulary coach. Suggest natural, context-appropriate word upgrades "
        f"for a '{params.context_type}' context and '{params.english_level}' learner. "
        "Avoid overly archaic or unnatural thesaurus swaps; explain subtle nuance differences."
    )
    user_prompt = (
        "Enhance vocabulary in the following text and explain each upgrade:\n"
        f"{wrap_untrusted_text('vocab_input', params.text)}"
    )
    return await client.complete_structured(system_prompt, user_prompt, VocabularyEnhancementPayload)
