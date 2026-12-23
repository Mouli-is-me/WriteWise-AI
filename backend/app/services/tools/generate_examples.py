from typing import List
from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.services.groq_client import GroqClient


class GenerateExamplesInput(BaseModel):
    topic_or_word: str = Field(min_length=1, max_length=500)
    context_type: str = "general"
    count: int = Field(default=3, ge=1, le=6)


class ExampleItem(BaseModel):
    sentence: str
    explanation: str
    register_note: str


class GenerateExamplesPayload(BaseModel):
    topic_or_word: str
    examples: List[ExampleItem] = Field(default_factory=list)
    usage_tip: str = ""


async def generate_examples(
    params: GenerateExamplesInput, client: GroqClient
) -> GenerateExamplesPayload:
    """Generate practical English usage examples for a word, phrase, or grammar pattern."""
    system_prompt = (
        "You are an English usage coach. Generate practical, natural example sentences "
        f"for the '{params.context_type}' context, noting register and subtle usage tips."
    )
    user_prompt = (
        f"Generate {params.count} practical examples for:\n"
        f"{wrap_untrusted_text('examples_input', params.topic_or_word)}"
    )
    return await client.complete_structured(system_prompt, user_prompt, GenerateExamplesPayload)
