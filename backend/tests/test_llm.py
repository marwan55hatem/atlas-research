"""Tests for the LLMClient interface, FakeLLMClient and the Groq adapter.

Only fakes are used here: no network, no API key, no money spent.
"""

import json
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import groq
import httpx
import pytest
from pydantic import BaseModel

from app.llm import (
    FakeLLMClient,
    GroqLLMClient,
    LLMError,
    LLMNotSupportedError,
    LLMOutputError,
)
from app.llm.groq_client import strict_json_schema
from app.llm.pricing import cost_usd

MODEL = "openai/gpt-oss-120b"


class Source(BaseModel):
    url: str
    title: str | None = None


class Answer(BaseModel):
    answer: str
    evidence_ids: list[str]


class Nested(BaseModel):
    answer: str
    sources: list[Source]


# ---------- pricing ----------


def test_cost_is_computed_per_million_tokens() -> None:
    # openai/gpt-oss-120b on Groq: $0.15 in / $0.60 out per 1M tokens
    assert cost_usd(MODEL, 1_000_000, 1_000_000) == Decimal("0.75")
    assert cost_usd(MODEL, 10_000, 1_000) == Decimal("0.0021")


def test_unknown_model_has_no_price() -> None:
    with pytest.raises(KeyError):
        cost_usd("some-other-model", 1, 1)


# ---------- FakeLLMClient ----------


async def test_fake_generate_returns_scripted_text_and_records_call() -> None:
    fake = FakeLLMClient(texts=["hello"])
    result = await fake.generate(system="sys", prompt="hi")
    assert result.text == "hello"
    assert fake.calls[0].prompt == "hi" and fake.calls[0].system == "sys"


async def test_fake_structured_validates_dicts_into_the_schema() -> None:
    fake = FakeLLMClient(structured=[{"answer": "42", "evidence_ids": ["e1"]}])
    result = await fake.generate_structured(system="s", prompt="p", schema=Answer)
    assert result.parsed == Answer(answer="42", evidence_ids=["e1"])


async def test_fake_structured_rejects_output_that_breaks_the_schema() -> None:
    fake = FakeLLMClient(structured=[{"answer": "42"}])  # evidence_ids missing
    with pytest.raises(LLMOutputError):
        await fake.generate_structured(system="s", prompt="p", schema=Answer)


async def test_fake_fails_loudly_when_the_script_runs_out() -> None:
    fake = FakeLLMClient()
    with pytest.raises(AssertionError, match="no scripted"):
        await fake.generate(system="s", prompt="p")


async def test_fake_embed_gives_stable_vectors() -> None:
    fake = FakeLLMClient()
    first = await fake.embed(["a", "b"])
    assert len(first) == 2 and first == await fake.embed(["a", "b"])
    assert first[0] != first[1]


# ---------- strict JSON schema for Groq ----------


def test_strict_schema_requires_every_field_and_forbids_extras() -> None:
    schema = strict_json_schema(Nested)
    assert schema["additionalProperties"] is False
    assert sorted(schema["required"]) == ["answer", "sources"]
    source = schema["$defs"]["Source"]
    assert source["additionalProperties"] is False
    # Optional fields must still be listed as required (they may be null).
    assert sorted(source["required"]) == ["title", "url"]
    assert "default" not in source["properties"]["title"]


# ---------- Groq adapter (with a fake SDK client) ----------


def sdk_response(
    content: str | None = "ok",
    finish_reason: str = "stop",
    tokens_in: int = 10_000,
    tokens_out: int = 1_000,
) -> SimpleNamespace:
    return SimpleNamespace(
        choices=[
            SimpleNamespace(message=SimpleNamespace(content=content), finish_reason=finish_reason)
        ],
        usage=SimpleNamespace(prompt_tokens=tokens_in, completion_tokens=tokens_out),
    )


class FakeSDK:
    """Stands in for groq.AsyncGroq. Each call pops the next scripted item."""

    def __init__(self, script: list[Any]) -> None:
        self.script = list(script)
        self.calls: list[dict[str, Any]] = []
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

    async def _create(self, **kwargs: Any) -> Any:
        self.calls.append(kwargs)
        item = self.script.pop(0)
        if isinstance(item, Exception):
            raise item
        return item


def adapter(sdk: FakeSDK) -> GroqLLMClient:
    return GroqLLMClient(model=MODEL, client=sdk)  # type: ignore[arg-type]


GOOD = json.dumps({"answer": "A", "evidence_ids": ["e1"]})


async def test_generate_returns_text_usage_and_cost() -> None:
    sdk = FakeSDK([sdk_response(content="Paris")])
    result = await adapter(sdk).generate(system="sys", prompt="Capital of France?")
    assert result.text == "Paris"
    assert (result.usage.tokens_in, result.usage.tokens_out) == (10_000, 1_000)
    assert result.usage.cost_usd == Decimal("0.0021")
    assert result.usage.model == MODEL
    call = sdk.calls[0]
    assert call["model"] == MODEL
    assert call["messages"][0] == {"role": "system", "content": "sys"}
    assert call["messages"][1] == {"role": "user", "content": "Capital of France?"}
    assert "max_completion_tokens" in call


async def test_structured_sends_strict_schema_and_validates_with_pydantic() -> None:
    sdk = FakeSDK([sdk_response(content=GOOD)])
    result = await adapter(sdk).generate_structured(system="s", prompt="p", schema=Answer)
    assert result.parsed == Answer(answer="A", evidence_ids=["e1"])
    fmt = sdk.calls[0]["response_format"]
    assert fmt["type"] == "json_schema"
    assert fmt["json_schema"]["strict"] is True
    assert fmt["json_schema"]["name"] == "Answer"
    assert fmt["json_schema"]["schema"]["additionalProperties"] is False


async def test_structured_gets_one_repair_attempt_and_counts_both_attempts() -> None:
    bad = json.dumps({"answer": "A"})  # evidence_ids missing
    sdk = FakeSDK(
        [
            sdk_response(content=bad, tokens_in=1000, tokens_out=100),
            sdk_response(content=GOOD, tokens_in=2000, tokens_out=200),
        ]
    )
    result = await adapter(sdk).generate_structured(system="s", prompt="p", schema=Answer)
    assert result.parsed.evidence_ids == ["e1"]
    assert len(sdk.calls) == 2
    repair_messages = sdk.calls[1]["messages"]
    assert repair_messages[2] == {"role": "assistant", "content": bad}
    assert "evidence_ids" in repair_messages[3]["content"]  # the error is shown to the model
    # Both attempts cost money, so both are counted for the budget.
    assert (result.usage.tokens_in, result.usage.tokens_out) == (3000, 300)


async def test_structured_gives_up_after_one_repair() -> None:
    sdk = FakeSDK([sdk_response(content="not json"), sdk_response(content="{}")])
    with pytest.raises(LLMOutputError):
        await adapter(sdk).generate_structured(system="s", prompt="p", schema=Answer)
    assert len(sdk.calls) == 2


async def test_truncated_output_is_an_error_not_a_silent_partial() -> None:
    sdk = FakeSDK([sdk_response(finish_reason="length")])
    with pytest.raises(LLMOutputError):
        await adapter(sdk).generate(system="s", prompt="p")


async def test_truncated_structured_output_is_not_retried() -> None:
    sdk = FakeSDK([sdk_response(content='{"answer": "A', finish_reason="length")])
    with pytest.raises(LLMOutputError, match="cut off"):
        await adapter(sdk).generate_structured(system="s", prompt="p", schema=Answer)
    assert len(sdk.calls) == 1


async def test_empty_reply_is_an_error() -> None:
    sdk = FakeSDK([sdk_response(content=None)])
    with pytest.raises(LLMOutputError):
        await adapter(sdk).generate(system="s", prompt="p")


async def test_provider_errors_become_llm_errors() -> None:
    request = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    sdk = FakeSDK([groq.APIConnectionError(request=request)])
    with pytest.raises(LLMError):
        await adapter(sdk).generate(system="s", prompt="p")


async def test_groq_has_no_embeddings() -> None:
    with pytest.raises(LLMNotSupportedError):
        await adapter(FakeSDK([])).embed(["x"])


# ---------- rule 3: provider SDKs only inside app/llm ----------


def test_no_provider_sdk_is_imported_outside_app_llm() -> None:
    app_dir = Path(__file__).resolve().parents[1] / "app"
    offenders = []
    for path in app_dir.rglob("*.py"):
        if path.relative_to(app_dir).parts[0] == "llm":
            continue
        text = path.read_text(encoding="utf-8")
        for provider in ("groq", "anthropic", "openai"):
            if f"import {provider}" in text or f"from {provider}" in text:
                offenders.append(f"{path.name}: {provider}")
    assert offenders == []
