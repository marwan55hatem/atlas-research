"""Tests for the SearchTool interface and the Tavily adapter.

All HTTP is mocked with respx: no network, no API key, no credits spent.
"""

import json
from collections.abc import Iterator
from decimal import Decimal
from typing import Any

import httpx
import pytest
import respx

from app.tools import FakeSearchTool, SearchError, SearchResult, TavilySearchTool

URL = "https://api.tavily.com/search"
KEY = "tvly-test-not-a-real-key"


def body(*results: dict[str, Any], credits: int | None = 1) -> dict[str, Any]:
    data: dict[str, Any] = {"query": "q", "results": list(results), "response_time": 0.5}
    if credits is not None:
        data["usage"] = {"credits": credits}
    return data


def hit(url: str = "https://example.org/a", **extra: Any) -> dict[str, Any]:
    return {"url": url, "title": "A page", "content": "Some passage.", "score": 0.9, **extra}


@pytest.fixture
def api() -> Iterator[respx.MockRouter]:
    with respx.mock(assert_all_called=False) as router:
        yield router


class Sleeps:
    def __init__(self) -> None:
        self.waited: list[float] = []

    async def __call__(self, seconds: float) -> None:
        self.waited.append(seconds)


def tool(sleeps: Sleeps | None = None) -> TavilySearchTool:
    return TavilySearchTool(api_key=KEY, sleep=sleeps or Sleeps())


async def test_sends_the_key_in_the_header_and_a_basic_search(api: respx.MockRouter) -> None:
    route = api.post(URL).respond(json=body(hit()))
    await tool().search("arabic llm support", max_results=3)
    request = route.calls.last.request
    assert request.headers["authorization"] == f"Bearer {KEY}"
    sent = json.loads(request.content)
    assert sent["query"] == "arabic llm support"
    assert sent["max_results"] == 3
    assert sent["search_depth"] == "basic"
    assert sent["include_usage"] is True
    assert KEY not in request.content.decode()


async def test_returns_results_with_the_credit_cost(api: respx.MockRouter) -> None:
    api.post(URL).respond(json=body(hit(), hit("https://example.org/b"), credits=1))
    response = await tool().search("q")
    assert [r.url for r in response.results] == ["https://example.org/a", "https://example.org/b"]
    assert response.results[0] == SearchResult(
        url="https://example.org/a", title="A page", content="Some passage.", score=0.9
    )
    assert response.credits == 1
    assert response.cost_usd == Decimal("0.008")


async def test_counts_one_credit_when_usage_is_missing(api: respx.MockRouter) -> None:
    api.post(URL).respond(json=body(hit(), credits=None))
    response = await tool().search("q")
    assert (response.credits, response.cost_usd) == (1, Decimal("0.008"))


async def test_drops_unsafe_empty_and_duplicate_results(api: respx.MockRouter) -> None:
    api.post(URL).respond(
        json=body(
            hit("javascript:alert(1)"),
            hit("file:///etc/passwd"),
            hit("https://example.org/empty", content="   "),
            {"title": "no url", "content": "x"},
            hit("https://example.org/a"),
            hit("https://example.org/a"),
        )
    )
    response = await tool().search("q")
    assert [r.url for r in response.results] == ["https://example.org/a"]


async def test_long_content_is_cut_and_a_missing_title_uses_the_url(
    api: respx.MockRouter,
) -> None:
    api.post(URL).respond(json=body(hit(content="x" * 10_000, title=None)))
    result = (await tool().search("q")).results[0]
    assert len(result.content) == 4000
    assert result.title == result.url


@pytest.mark.parametrize("status", [429, 500, 503])
async def test_retries_temporary_errors_with_backoff(api: respx.MockRouter, status: int) -> None:
    route = api.post(URL).mock(
        side_effect=[httpx.Response(status), httpx.Response(200, json=body(hit()))]
    )
    sleeps = Sleeps()
    response = await tool(sleeps).search("q")
    assert len(response.results) == 1
    assert route.call_count == 2
    assert sleeps.waited == [0.5]


async def test_honours_retry_after_but_not_for_too_long(api: respx.MockRouter) -> None:
    api.post(URL).mock(
        side_effect=[
            httpx.Response(429, headers={"Retry-After": "3"}),
            httpx.Response(429, headers={"Retry-After": "600"}),
            httpx.Response(200, json=body(hit())),
        ]
    )
    sleeps = Sleeps()
    await tool(sleeps).search("q")
    assert sleeps.waited == [3.0, 10.0]


async def test_gives_up_after_three_attempts(api: respx.MockRouter) -> None:
    route = api.post(URL).mock(side_effect=httpx.ConnectTimeout("slow"))
    sleeps = Sleeps()
    with pytest.raises(SearchError, match="3 attempts"):
        await tool(sleeps).search("q")
    assert route.call_count == 3
    assert sleeps.waited == [0.5, 1.0]


@pytest.mark.parametrize("status", [400, 401, 432, 433])
async def test_does_not_retry_errors_that_will_not_fix_themselves(
    api: respx.MockRouter, status: int
) -> None:
    route = api.post(URL).respond(status, json={"detail": {"error": "nope, sorry"}})
    with pytest.raises(SearchError, match=f"{status}.*nope, sorry") as error:
        await tool().search("q")
    assert route.call_count == 1
    assert KEY not in str(error.value)


@pytest.mark.parametrize("reply", [b"<html>gateway</html>", b'{"unexpected": true}'])
async def test_an_unreadable_reply_is_a_search_error(api: respx.MockRouter, reply: bytes) -> None:
    api.post(URL).respond(200, content=reply)
    with pytest.raises(SearchError):
        await tool().search("q")


@pytest.mark.parametrize(("query", "max_results"), [("   ", 5), ("q", 0), ("q", 21)])
async def test_rejects_bad_input_before_calling_the_api(
    api: respx.MockRouter, query: str, max_results: int
) -> None:
    route = api.post(URL)
    with pytest.raises(ValueError):
        await tool().search(query, max_results=max_results)
    assert route.call_count == 0


def test_a_missing_key_is_reported_clearly() -> None:
    with pytest.raises(SearchError, match="TAVILY_API_KEY"):
        TavilySearchTool(api_key="")


async def test_fake_search_tool_replays_results_and_records_queries() -> None:
    result = SearchResult(url="https://example.org/a", title="A", content="c", score=1.0)
    fake = FakeSearchTool([[result]])
    response = await fake.search("first", max_results=2)
    assert response.results == [result]
    assert fake.queries == ["first"]
    with pytest.raises(AssertionError, match="no scripted"):
        await fake.search("second")
