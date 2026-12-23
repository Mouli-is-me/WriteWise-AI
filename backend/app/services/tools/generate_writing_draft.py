from typing import List, Literal, Optional
from pydantic import BaseModel, Field

from app.core.sanitization import wrap_untrusted_text
from app.services.groq_client import GroqClient

ContentKind = Literal[
    "prompt",
    "essay",
    "email",
    "instagram_caption",
    "whatsapp_message",
    "report",
    "formal_request",
    "general",
]


class GenerateDraftInput(BaseModel):
    prompt: str = Field(min_length=3, max_length=5000)
    content_kind: ContentKind = "email"
    context_type: str = "general"
    target_tone: str = "professional"
    key_points: Optional[str] = Field(default=None, max_length=2000)


class GenerateDraftPayload(BaseModel):
    suggested_title: str
    draft_text: str
    structure_notes: List[str] = Field(default_factory=list)
    placeholders_to_fill: List[str] = Field(default_factory=list)


_KIND_GUIDANCE = {
    "prompt": "Craft a clear, well-structured, high-impact AI or writing prompt with explicit role, context, constraints, and output format.",
    "essay": "Write a cohesive essay with a clear thesis, structured body paragraphs, transitions, and a strong conclusion.",
    "email": "Write a clear, well-formatted email with a Subject line, greeting, concise body, and appropriate sign-off.",
    "instagram_caption": "Write an engaging Instagram caption with a strong hook, natural voice, optional call-to-action, and relevant hashtags.",
    "whatsapp_message": "Write a concise, natural, easy-to-read WhatsApp message appropriate for the relationship and context.",
    "report": "Write a structured, objective report with clear headings and actionable takeaways.",
    "formal_request": "Write a respectful, clear formal request stating the purpose, reason, and requested action.",
    "general": "Write a clear, natural, well-structured draft.",
}


async def generate_writing_draft(
    params: GenerateDraftInput, client: GroqClient
) -> GenerateDraftPayload:
    """Generate a structured, editable first draft for prompts, essays, emails, captions, or messages."""
    points = (
        f"\nKey points to include:\n{wrap_untrusted_text('points', params.key_points)}"
        if params.key_points
        else ""
    )
    guidance = _KIND_GUIDANCE.get(params.content_kind, _KIND_GUIDANCE["general"])
    system_prompt = (
        "You are WriteWise AI. Generate a clear, natural, editable draft for the user to review. "
        f"Content type: '{params.content_kind}'. Guidance: {guidance} "
        f"Context: '{params.context_type}', Tone: '{params.target_tone}'. "
        "Never invent fake personal details or commitments; use bracketed placeholders like [Recipient Name] where needed."
    )
    user_prompt = (
        f"Generate a {params.content_kind.replace('_', ' ')} for:\n"
        f"{wrap_untrusted_text('draft_prompt', params.prompt)}{points}"
    )
    return await client.complete_structured(system_prompt, user_prompt, GenerateDraftPayload)
