from dataclasses import dataclass
from typing import Any, Awaitable, Callable, Dict, Type
from pydantic import BaseModel, ValidationError

from app.services.groq_client import GroqClient, groq_client
from app.services.tools.adjust_tone import AdjustToneInput, adjust_tone
from app.services.tools.analyze_document import AnalyzeDocumentInput, analyze_document
from app.services.tools.enhance_vocabulary import EnhanceVocabularyInput, enhance_vocabulary
from app.services.tools.evaluate_writing import EvaluateWritingInput, evaluate_writing
from app.services.tools.explain_mistakes import ExplainMistakesInput, explain_mistakes
from app.services.tools.generate_examples import GenerateExamplesInput, generate_examples
from app.services.tools.generate_writing_draft import GenerateDraftInput, generate_writing_draft
from app.services.tools.grammar_check import GrammarCheckInput, grammar_check
from app.services.tools.improve_clarity import ImproveClarityInput, improve_clarity
from app.services.tools.rewrite_text import RewriteTextInput, rewrite_text
from app.services.tools.thanglish_to_english import ThanglishInput, thanglish_to_english


@dataclass(frozen=True)
class ToolSpec:
    name: str
    description: str
    input_model: Type[BaseModel]
    handler: Callable[[Any, GroqClient], Awaitable[BaseModel]]


TOOL_REGISTRY: Dict[str, ToolSpec] = {
    "grammar_check": ToolSpec(
        name="grammar_check",
        description="Check grammar, spelling, and punctuation errors with explanations.",
        input_model=GrammarCheckInput,
        handler=grammar_check,
    ),
    "rewrite_text": ToolSpec(
        name="rewrite_text",
        description="Rewrite text for naturalness and fluency while preserving meaning.",
        input_model=RewriteTextInput,
        handler=rewrite_text,
    ),
    "improve_clarity": ToolSpec(
        name="improve_clarity",
        description="Improve clarity, conciseness, and readability; remove redundancy.",
        input_model=ImproveClarityInput,
        handler=improve_clarity,
    ),
    "adjust_tone": ToolSpec(
        name="adjust_tone",
        description="Adapt writing tone to match context and audience.",
        input_model=AdjustToneInput,
        handler=adjust_tone,
    ),
    "enhance_vocabulary": ToolSpec(
        name="enhance_vocabulary",
        description="Suggest stronger, context-appropriate vocabulary and nuance notes.",
        input_model=EnhanceVocabularyInput,
        handler=enhance_vocabulary,
    ),
    "explain_mistakes": ToolSpec(
        name="explain_mistakes",
        description="Explain grammatical mistakes, sentence structure, and recommend exercises.",
        input_model=ExplainMistakesInput,
        handler=explain_mistakes,
    ),
    "evaluate_writing": ToolSpec(
        name="evaluate_writing",
        description="Evaluate writing across grammar, vocabulary, clarity, structure, readability, and tone.",
        input_model=EvaluateWritingInput,
        handler=evaluate_writing,
    ),
    "generate_examples": ToolSpec(
        name="generate_examples",
        description="Generate practical English usage examples for a word, phrase, or rule.",
        input_model=GenerateExamplesInput,
        handler=generate_examples,
    ),
    "analyze_document": ToolSpec(
        name="analyze_document",
        description="Analyze document purpose, audience, tone, strengths, and weaknesses.",
        input_model=AnalyzeDocumentInput,
        handler=analyze_document,
    ),
    "generate_writing_draft": ToolSpec(
        name="generate_writing_draft",
        description="Generate a structured, editable first draft (prompt, essay, email, Instagram caption, WhatsApp message).",
        input_model=GenerateDraftInput,
        handler=generate_writing_draft,
    ),
    "thanglish_to_english": ToolSpec(
        name="thanglish_to_english",
        description="Convert Thanglish (Tamil-English transliterated text) into natural, formal, and casual English.",
        input_model=ThanglishInput,
        handler=thanglish_to_english,
    ),
}


class ToolExecutionError(Exception):
    pass


async def execute_tool(
    tool_name: str,
    raw_args: Dict[str, Any],
    client: GroqClient = groq_client,
) -> Dict[str, Any]:
    """Validate inputs and execute a registered WriteWise tool."""
    spec = TOOL_REGISTRY.get(tool_name)
    if not spec:
        raise ToolExecutionError(f"Unknown tool: {tool_name}")

    try:
        validated = spec.input_model.model_validate(raw_args)
    except ValidationError as exc:
        raise ToolExecutionError(f"Invalid arguments for {tool_name}: {exc}") from exc

    result = await spec.handler(validated, client)
    return result.model_dump()


def list_tool_descriptions() -> str:
    return "\n".join(
        f"- {spec.name}: {spec.description}" for spec in TOOL_REGISTRY.values()
    )
