import pytest
from pydantic import ValidationError

from app.schemas.agent import (
    AgentExecuteRequest,
    AgentIntent,
    AgentPlan,
    PlannedToolCall,
    QualityCheckResult,
)
from app.schemas.writing import WritingAnalysisPayload
from app.services.agent.orchestrator import MAX_TOOL_ITERATIONS, WriteWiseAgent
from app.services.tools.registry import TOOL_REGISTRY, ToolExecutionError, execute_tool


class FakeStructuredGroqClient:
    """Deterministic test double for verifying agent orchestration, bounds, and schemas."""

    def __init__(self, drift_first_check: bool = False):
        self.drift_first_check = drift_first_check
        self.quality_calls = 0

    async def complete_structured(self, system_prompt, user_prompt, response_model, **_kwargs):
        if response_model is AgentIntent:
            return AgentIntent(
                category="writing_improvement",
                summary="Improve grammar and professional tone of email",
                content_type="professional_email",
                intended_audience="manager",
                desired_tone="professional",
                modifies_document=True,
                needs_tools=True,
            )
        if response_model is AgentPlan:
            return AgentPlan(
                steps=[
                    PlannedToolCall(tool_name="grammar_check", reason="Fix grammar", arguments={}),
                    PlannedToolCall(tool_name="adjust_tone", reason="Set tone", arguments={}),
                    PlannedToolCall(tool_name="improve_clarity", reason="Clarify", arguments={}),
                ]
            )
        if response_model is WritingAnalysisPayload:
            return WritingAnalysisPayload(
                original_text="i wants to apply for internship",
                improved_text="I would like to apply for the internship.",
                overall_assessment="Corrected subject-verb agreement and phrasing.",
                issues=[
                    {
                        "original": "i wants",
                        "suggestion": "I would like",
                        "category": "grammar",
                        "explanation": "First-person singular 'I' takes 'want', and 'would like' is more professional.",
                        "severity": "high",
                    }
                ],
                alternative_expressions=["I am writing to express my interest in the internship."],
                learning_takeaways=["Capitalize 'I' and match verbs with singular first-person subjects."],
                confidence="high",
            )
        if response_model is QualityCheckResult:
            self.quality_calls += 1
            if self.drift_first_check and self.quality_calls == 1:
                return QualityCheckResult(
                    passed=False,
                    meaning_preserved=False,
                    tone_consistent=True,
                    notes="Missing internship mention",
                )
            return QualityCheckResult(
                passed=True,
                meaning_preserved=True,
                tone_consistent=True,
                notes="Meaning preserved and tone is professional.",
            )
        raise AssertionError(f"Unexpected model: {response_model}")

    async def complete_text(self, messages, **_kwargs):
        return "Here is a clearer, professional version with explanations."


def test_tool_registry_completeness_and_validation():
    expected = {
        "grammar_check",
        "rewrite_text",
        "improve_clarity",
        "adjust_tone",
        "enhance_vocabulary",
        "explain_mistakes",
        "evaluate_writing",
        "generate_examples",
        "analyze_document",
        "generate_writing_draft",
        "thanglish_to_english",
    }
    assert set(TOOL_REGISTRY.keys()) == expected


@pytest.mark.anyio
async def test_tool_execution_rejects_invalid_tool_and_empty_text():
    with pytest.raises(ToolExecutionError):
        await execute_tool("nonexistent_tool", {})
    with pytest.raises(ToolExecutionError):
        await execute_tool("grammar_check", {"text": ""})


def test_structured_response_schema_validation():
    with pytest.raises(ValidationError):
        WritingAnalysisPayload.model_validate({"original_text": "hi"})
    with pytest.raises(ValidationError):
        AgentPlan(
            steps=[
                PlannedToolCall(tool_name="grammar_check", reason="1", arguments={}),
                PlannedToolCall(tool_name="adjust_tone", reason="2", arguments={}),
                PlannedToolCall(tool_name="improve_clarity", reason="3", arguments={}),
                PlannedToolCall(tool_name="evaluate_writing", reason="4", arguments={}),
            ]
        )


@pytest.mark.anyio
async def test_agent_respects_iteration_limit_and_approval_flag():
    agent = WriteWiseAgent(client=FakeStructuredGroqClient(drift_first_check=True))
    req = AgentExecuteRequest(
        message="Please make this email professional",
        document_text="i wants to apply for internship",
        context_type="professional_email",
        target_tone="professional",
    )
    res = await agent.run(req)
    # 3 planned tools + 1 bounded refinement
    planned_count = len([k for k in res["tools_used"] if k != "refinement"])
    assert planned_count <= MAX_TOOL_ITERATIONS
    assert "refinement" in res["tools_used"]
    assert res["requires_user_approval"] is True
    assert res["proposed_text"] == "I would like to apply for the internship."


def test_vocabulary_progress_and_history_endpoints(client):
    reg = client.post(
        "/api/auth/register",
        json={"name": "Learner", "email": "vocab@example.com", "password": "StrongPassword123!"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    v = client.post(
        "/api/vocabulary",
        json={
            "word": "articulate",
            "definition": "Able to express ideas clearly and effectively.",
            "example": "She gave an articulate presentation.",
            "synonyms": ["eloquent", "clear"],
        },
        headers=headers,
    )
    assert v.status_code == 201
    vocab_id = v.json()["id"]

    patched = client.patch(
        f"/api/vocabulary/{vocab_id}",
        json={"mastery_level": 4},
        headers=headers,
    )
    assert patched.status_code == 200
    assert patched.json()["mastery_level"] == 4

    overview = client.get("/api/progress/overview", headers=headers)
    assert overview.status_code == 200
    assert overview.json()["total_vocabulary"] == 1
    assert overview.json()["mastered_vocabulary"] == 1

    history = client.get("/api/history", headers=headers)
    assert history.status_code == 200
