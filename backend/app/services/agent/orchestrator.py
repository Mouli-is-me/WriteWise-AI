import logging
from typing import Any, Dict, List, Optional

from app.core.sanitization import wrap_untrusted_text
from app.schemas.agent import (
    AgentExecuteRequest,
    AgentIntent,
    AgentPlan,
    QualityCheckResult,
)
from app.services.groq_client import GroqClient, groq_client
from app.services.tools.registry import (
    TOOL_REGISTRY,
    ToolExecutionError,
    execute_tool,
    list_tool_descriptions,
)

logger = logging.getLogger(__name__)

MAX_TOOL_ITERATIONS = 3
MAX_REFINEMENTS = 1


class WriteWiseAgent:
    """
    Single central AI agent for WriteWise AI.
    Pipeline: Intent Understanding -> Tool Planning -> Bounded Execution -> Quality Evaluation -> Assisted Response.
    """

    def __init__(self, client: GroqClient = groq_client) -> None:
        self.client = client

    async def understand_intent(
        self,
        request: AgentExecuteRequest,
        english_level: str = "intermediate",
    ) -> AgentIntent:
        has_text = bool((request.selected_text or request.document_text or "").strip())
        system_prompt = (
            "You are the intent analyzer for WriteWise AI, an English writing and learning agent. "
            "Classify the user's request accurately. Distinguish between a general English learning question "
            "(modifies_document=false) and a request to edit/improve/draft text (modifies_document=true). "
            f"User English level: {english_level}. Has attached text: {has_text}."
        )
        user_prompt = (
            f"Context hint: {request.context_type}, Target tone: {request.target_tone}\n"
            f"User message:\n{wrap_untrusted_text('agent_msg', request.message)}"
        )
        return await self.client.complete_structured(system_prompt, user_prompt, AgentIntent)

    async def plan_tools(
        self,
        request: AgentExecuteRequest,
        intent: AgentIntent,
        english_level: str = "intermediate",
    ) -> AgentPlan:
        if not intent.needs_tools or intent.category == "general_chat":
            return AgentPlan(steps=[])

        target_text = (request.selected_text or request.document_text or "").strip()
        system_prompt = (
            "You are the planner for WriteWise AI. Select ONLY the 1 to 3 most relevant tools "
            "needed to fulfill the user's request—never invoke every tool.\n"
            f"Available tools:\n{list_tool_descriptions()}\n"
            f"Context: {request.context_type}, Target tone: {request.target_tone}, English level: {english_level}.\n"
            "Rules:\n"
            "- If the user asks a vocabulary/usage question without text to edit, consider `generate_examples` or `explain_mistakes`.\n"
            "- If text is provided and they want corrections/improvements, pick 1-2 relevant tools (e.g. `grammar_check`, `improve_clarity`, `adjust_tone`, `rewrite_text`).\n"
            "- Every tool argument `text` must be populated with the user's text when required."
        )
        user_prompt = (
            f"Intent: {intent.model_dump_json()}\n"
            f"User request:\n{wrap_untrusted_text('plan_req', request.message)}\n"
            f"Target text:\n{wrap_untrusted_text('target_text', target_text)}"
        )
        plan = await self.client.complete_structured(system_prompt, user_prompt, AgentPlan)
        plan.steps = plan.steps[:MAX_TOOL_ITERATIONS]
        return plan

    async def execute_plan(
        self,
        plan: AgentPlan,
        request: AgentExecuteRequest,
        english_level: str = "intermediate",
    ) -> Dict[str, Any]:
        target_text = (request.selected_text or request.document_text or "").strip()
        outputs: Dict[str, Any] = {}

        for step in plan.steps[:MAX_TOOL_ITERATIONS]:
            if step.tool_name not in TOOL_REGISTRY:
                logger.warning("Planner selected unknown tool: %s", step.tool_name)
                continue

            args = dict(step.arguments)
            # Fill safe defaults if planner omitted required fields
            if step.tool_name != "generate_examples" and step.tool_name != "generate_writing_draft":
                if not args.get("text") and target_text:
                    args["text"] = target_text
            if step.tool_name == "generate_writing_draft" and not args.get("prompt"):
                args["prompt"] = request.message
            if step.tool_name == "generate_examples" and not args.get("topic_or_word"):
                args["topic_or_word"] = request.message

            args.setdefault("context_type", request.context_type)
            args.setdefault("target_tone", request.target_tone)
            args.setdefault("english_level", english_level)

            try:
                outputs[step.tool_name] = await execute_tool(step.tool_name, args, self.client)
            except ToolExecutionError as exc:
                logger.warning("Tool %s validation/execution error: %s", step.tool_name, exc)
                outputs[step.tool_name] = {"error": str(exc)}

        return outputs

    async def evaluate_quality(
        self,
        original_text: str,
        proposed_text: str,
        context_type: str,
        target_tone: str,
    ) -> QualityCheckResult:
        system_prompt = (
            "You are the quality reviewer for WriteWise AI. Verify that the proposed revision "
            "preserves the user's original meaning, fixes grammar, and fits the requested context/tone."
        )
        user_prompt = (
            f"Context: {context_type}, Target tone: {target_tone}\n"
            f"Original:\n{wrap_untrusted_text('orig', original_text)}\n"
            f"Proposed:\n{wrap_untrusted_text('prop', proposed_text)}"
        )
        return await self.client.complete_structured(system_prompt, user_prompt, QualityCheckResult)

    async def synthesize_response(
        self,
        request: AgentExecuteRequest,
        intent: AgentIntent,
        tool_outputs: Dict[str, Any],
        history: List[Dict[str, str]],
        english_level: str = "intermediate",
    ) -> str:
        system_prompt = (
            "You are WriteWise AI, a helpful, clear English writing & communication coach. "
            "Philosophy: 'Don't just improve the user's English. Help the user become better at English.' "
            f"Tailor explanations for an '{english_level}' learner. "
            "Never silently modify the user's document; present suggestions clearly for their approval."
        )
        messages: List[Dict[str, str]] = [{"role": "system", "content": system_prompt}]
        messages.extend(history[-8:])
        context_block = (
            f"User message:\n{wrap_untrusted_text('user_msg', request.message)}\n"
            f"Detected intent: {intent.summary}\n"
        )
        if tool_outputs:
            context_block += f"Tool findings (JSON): {tool_outputs}\n"
        context_block += (
            "Write a clear, structured, encouraging response explaining any corrections or answering the user's question."
        )
        messages.append({"role": "user", "content": context_block})
        return await self.client.complete_text(messages, temperature=0.35, max_tokens=1500)

    async def run(
        self,
        request: AgentExecuteRequest,
        history: Optional[List[Dict[str, str]]] = None,
        english_level: str = "intermediate",
    ) -> Dict[str, Any]:
        history = history or []
        intent = await self.understand_intent(request, english_level)
        plan = await self.plan_tools(request, intent, english_level)
        tool_outputs = await self.execute_plan(plan, request, english_level)

        proposed_text: Optional[str] = None
        for key in ("rewrite_text", "adjust_tone", "improve_clarity", "grammar_check", "enhance_vocabulary"):
            out = tool_outputs.get(key)
            if isinstance(out, dict) and out.get("improved_text"):
                proposed_text = out["improved_text"]
                break
        if not proposed_text and isinstance(tool_outputs.get("generate_writing_draft"), dict):
            proposed_text = tool_outputs["generate_writing_draft"].get("draft_text")
        if not proposed_text and isinstance(tool_outputs.get("thanglish_to_english"), dict):
            proposed_text = tool_outputs["thanglish_to_english"].get("natural_english")

        quality_check: Optional[QualityCheckResult] = None
        source_text = (request.selected_text or request.document_text or "").strip()
        if source_text and proposed_text:
            quality_check = await self.evaluate_quality(
                source_text, proposed_text, request.context_type, request.target_tone
            )
            # Bounded single refinement if meaning drifted
            if not quality_check.meaning_preserved and MAX_REFINEMENTS > 0:
                refined = await execute_tool(
                    "rewrite_text",
                    {
                        "text": source_text,
                        "context_type": request.context_type,
                        "target_tone": request.target_tone,
                        "instruction": f"Strictly preserve original meaning. Fix: {quality_check.notes}",
                    },
                    self.client,
                )
                if refined.get("improved_text"):
                    proposed_text = refined["improved_text"]
                    tool_outputs["refinement"] = refined
                    quality_check = await self.evaluate_quality(
                        source_text, proposed_text, request.context_type, request.target_tone
                    )

        assistant_message = await self.synthesize_response(
            request, intent, tool_outputs, history, english_level
        )

        return {
            "intent": intent,
            "tools_used": list(tool_outputs.keys()),
            "tool_outputs": tool_outputs,
            "quality_check": quality_check,
            "assistant_message": assistant_message,
            "proposed_text": proposed_text,
            "requires_user_approval": bool(proposed_text and intent.modifies_document),
        }


writewise_agent = WriteWiseAgent()
