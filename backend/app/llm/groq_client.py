"""LLMClient adapter for Groq. This is the only module that imports the Groq SDK."""

import copy
from collections.abc import Sequence
from typing import Any

import groq
from pydantic import BaseModel, ValidationError

from app.llm.base import LLMResult, LLMUsage, StructuredResult
from app.llm.errors import LLMError, LLMNotSupportedError, LLMOutputError
from app.llm.pricing import cost_usd

DEFAULT_MODEL = "openai/gpt-oss-120b"


def strict_json_schema(schema: type[BaseModel]) -> dict[str, Any]:
    """Pydantic's JSON schema, adjusted for Groq strict mode.

    Strict mode needs every object to list all its properties as required and set
    additionalProperties to false. Optional fields stay nullable ("anyOf ... null"),
    so they must still appear but may be null. Defaults are dropped as unsupported.
    """
    result = copy.deepcopy(schema.model_json_schema())

    def fix(node: Any) -> None:
        if isinstance(node, dict):
            if node.get("type") == "object" and "properties" in node:
                node["additionalProperties"] = False
                node["required"] = list(node["properties"])
            node.pop("default", None)
            for value in node.values():
                fix(value)
        elif isinstance(node, list):
            for item in node:
                fix(item)

    fix(result)
    return result


class GroqLLMClient:
    def __init__(
        self,
        *,
        model: str = DEFAULT_MODEL,
        api_key: str | None = None,
        client: groq.AsyncGroq | None = None,
    ) -> None:
        self.model = model
        # api_key=None lets the SDK fall back to GROQ_API_KEY in the environment.
        self._sdk = client or groq.AsyncGroq(api_key=api_key)

    async def _complete(
        self, messages: list[dict[str, str]], max_tokens: int, **extra: Any
    ) -> tuple[str, LLMUsage]:
        try:
            response = await self._sdk.chat.completions.create(
                model=self.model,
                messages=messages,  # type: ignore[arg-type]
                max_completion_tokens=max_tokens,
                **extra,
            )
        except groq.GroqError as err:
            # Rate limits and server errors were already retried by the SDK (2 retries).
            raise LLMError(f"Groq request failed: {err}") from err

        tokens_in = response.usage.prompt_tokens if response.usage else 0
        tokens_out = response.usage.completion_tokens if response.usage else 0
        usage = LLMUsage(
            model=self.model,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            cost_usd=cost_usd(self.model, tokens_in, tokens_out),
        )
        choice = response.choices[0]
        if choice.finish_reason == "length":
            raise LLMOutputError("The model's answer was cut off at max_tokens")
        if not choice.message.content:
            raise LLMOutputError("The model returned an empty reply")
        return choice.message.content, usage

    async def generate(self, *, system: str, prompt: str, max_tokens: int = 4096) -> LLMResult:
        messages = [{"role": "system", "content": system}, {"role": "user", "content": prompt}]
        text, usage = await self._complete(messages, max_tokens)
        return LLMResult(text=text, usage=usage)

    async def generate_structured[T: BaseModel](
        self, *, system: str, prompt: str, schema: type[T], max_tokens: int = 4096
    ) -> StructuredResult[T]:
        """Ask for JSON matching `schema` (Groq strict mode), then validate it with Pydantic.

        On invalid output there is one repair attempt; both attempts count toward usage.
        """
        response_format = {
            "type": "json_schema",
            "json_schema": {
                "name": schema.__name__,
                "strict": True,
                "schema": strict_json_schema(schema),
            },
        }
        messages = [{"role": "system", "content": system}, {"role": "user", "content": prompt}]
        tokens_in = tokens_out = 0
        last_error: ValidationError | None = None
        for _attempt in range(2):
            text, usage = await self._complete(
                messages, max_tokens, response_format=response_format
            )
            tokens_in += usage.tokens_in
            tokens_out += usage.tokens_out
            try:
                parsed = schema.model_validate_json(text)
            except ValidationError as err:
                last_error = err
                messages = messages[:2] + [
                    {"role": "assistant", "content": text},
                    {
                        "role": "user",
                        "content": (
                            "Your previous reply did not match the required JSON schema:\n"
                            f"{err}\nReply again with JSON that fixes these problems."
                        ),
                    },
                ]
                continue
            total = LLMUsage(
                model=self.model,
                tokens_in=tokens_in,
                tokens_out=tokens_out,
                cost_usd=cost_usd(self.model, tokens_in, tokens_out),
            )
            return StructuredResult(parsed=parsed, usage=total)
        raise LLMOutputError(f"Output still invalid after one repair attempt: {last_error}")

    async def embed(self, texts: Sequence[str]) -> list[list[float]]:
        raise LLMNotSupportedError(
            "This Groq adapter has no embeddings; embeddings come from a separate model (week 2)"
        )
