from typing import List
from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.services.groq_client import GroqClient


class ThanglishInput(BaseModel):
    text: str = Field(min_length=1, max_length=10000)
    target_tone: str = "natural"
    context_type: str = "general"


class ThanglishPhraseNote(BaseModel):
    thanglish_phrase: str
    english_meaning: str
    explanation: str


class ThanglishConversionPayload(BaseModel):
    original_thanglish: str
    natural_english: str
    formal_english: str
    casual_english: str
    phrase_breakdown: List[ThanglishPhraseNote] = Field(default_factory=list)
    learning_notes: List[str] = Field(default_factory=list)


async def thanglish_to_english(
    params: ThanglishInput, client: GroqClient
) -> ThanglishConversionPayload:
    """Convert Thanglish (Tamil written in Latin script / Tamil-English mix) to natural English."""
    system_prompt = (
        "You are a bilingual Tamil-English communication coach. "
        "The user will provide 'Thanglish' (Tamil words written in English letters, or a mix of Tamil and English). "
        "Accurately understand the cultural idioms, tone, and intended meaning, and convert it into: "
        "1) natural_english (best fit for the requested tone/context), "
        "2) formal_english (polite/professional version), and "
        "3) casual_english (friendly/everyday version). "
        f"Context: '{params.context_type}', Preferred tone: '{params.target_tone}'. "
        "Also break down key Thanglish phrases and provide helpful English learning notes."
    )
    user_prompt = (
        "Convert this Thanglish text into natural, accurate English:\n"
        f"{wrap_untrusted_text('thanglish_input', params.text)}"
    )
    result = await client.complete_structured(
        system_prompt, user_prompt, ThanglishConversionPayload
    )
    result.original_thanglish = params.text
    return result
