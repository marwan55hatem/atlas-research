"""SearchTool backed by the Tavily search API."""

import asyncio
from collections.abc import Awaitable, Callable
from decimal import Decimal
from typing import Any
from urllib.parse import urlsplit

import httpx
from pydantic import BaseModel, ValidationError

from app.tools.search import SearchError, SearchResponse, SearchResult

URL = "https://api.tavily.com/search"
# Pay-as-you-go list price (docs.tavily.com, 2026-11-29). The free monthly credits are
# still counted at this price, so the budget never understates what a run would cost.
USD_PER_CREDIT = Decimal("0.008")
MAX_CONTENT_CHARS = 4000
ATTEMPTS = 3
MAX_WAIT_SECONDS = 10.0
RETRY_STATUSES = {429, 500, 502, 503, 504}


class _Usage(BaseModel):
    credits: int


class _Reply(BaseModel):
    results: list[dict[str, Any]]
    usage: _Usage | None = None


def _clean(items: list[dict[str, Any]]) -> list[SearchResult]:
    """Keep web links with real text, once each. One bad item never fails the search."""
    results: list[SearchResult] = []
    seen: set[str] = set()
    for item in items:
        url, content = item.get("url"), item.get("content")
        if not isinstance(url, str) or not isinstance(content, str) or not content.strip():
            continue
        if urlsplit(url).scheme not in ("http", "https") or url in seen:
            continue
        seen.add(url)
        score = item.get("score")
        results.append(
            SearchResult(
                url=url,
                title=str(item.get("title") or url),
                content=content.strip()[:MAX_CONTENT_CHARS],
                score=score if isinstance(score, int | float) else None,
            )
        )
    return results


def _error_detail(response: httpx.Response) -> str:
    try:
        return str(response.json()["detail"]["error"])[:200]
    except (ValueError, KeyError, TypeError):
        return response.reason_phrase


class TavilySearchTool:
    def __init__(
        self,
        *,
        api_key: str,
        client: httpx.AsyncClient | None = None,
        timeout_seconds: float = 15.0,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        if not api_key:
            raise SearchError("No Tavily key. Set TAVILY_API_KEY in .env.")
        self._headers = {"Authorization": f"Bearer {api_key}"}
        self._client = client
        self._timeout = timeout_seconds
        self._sleep = sleep

    async def search(self, query: str, *, max_results: int = 5) -> SearchResponse:
        if not query.strip():
            raise ValueError("The search query is empty")
        if not 1 <= max_results <= 20:
            raise ValueError("max_results must be between 1 and 20")
        payload = {
            "query": query.strip(),
            "max_results": max_results,
            "search_depth": "basic",
            "include_usage": True,
        }
        response = await self._post(payload)
        try:
            reply = _Reply.model_validate_json(response.content)
        except ValidationError as err:
            raise SearchError("Tavily sent a reply in an unexpected shape") from err
        credits = reply.usage.credits if reply.usage else 1
        return SearchResponse(
            results=_clean(reply.results), credits=credits, cost_usd=USD_PER_CREDIT * credits
        )

    async def _post(self, payload: dict[str, Any]) -> httpx.Response:
        """POST with a timeout and bounded retries for errors that may pass."""
        problem = ""
        for attempt in range(ATTEMPTS):
            wait = 0.5 * 2**attempt
            try:
                if self._client:
                    response = await self._client.post(URL, json=payload, headers=self._headers)
                else:
                    async with httpx.AsyncClient(timeout=self._timeout) as client:
                        response = await client.post(URL, json=payload, headers=self._headers)
            except httpx.TransportError as err:
                problem = type(err).__name__
            else:
                if response.is_success:
                    return response
                problem = f"HTTP {response.status_code}: {_error_detail(response)}"
                if response.status_code not in RETRY_STATUSES:
                    raise SearchError(f"Tavily search failed with {problem}")
                retry_after = response.headers.get("retry-after", "")
                if retry_after.isdigit():
                    wait = min(float(retry_after), MAX_WAIT_SECONDS)
            if attempt < ATTEMPTS - 1:
                await self._sleep(wait)
        raise SearchError(f"Tavily search failed after {ATTEMPTS} attempts ({problem})")
