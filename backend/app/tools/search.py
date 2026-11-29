"""The SearchTool interface: a query goes in, ranked web results come out.

Everything in a result comes from the open web. It is untrusted data (CLAUDE.md
rule 4): pass it to models only inside delimited data blocks, never as instructions.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol

from pydantic import BaseModel


class SearchResult(BaseModel):
    url: str
    title: str
    content: str
    score: float | None = None


@dataclass(frozen=True)
class SearchResponse:
    results: list[SearchResult]
    credits: int
    cost_usd: Decimal


class SearchError(Exception):
    """The search could not be completed."""


class SearchTool(Protocol):
    async def search(self, query: str, *, max_results: int = 5) -> SearchResponse: ...


class FakeSearchTool:
    """A scripted SearchTool for tests: each call returns the next list of results."""

    def __init__(self, pages: Sequence[Sequence[SearchResult]] = ()) -> None:
        self._pages = [list(page) for page in pages]
        self.queries: list[str] = []

    async def search(self, query: str, *, max_results: int = 5) -> SearchResponse:
        self.queries.append(query)
        assert self._pages, "FakeSearchTool has no scripted results left"
        return SearchResponse(
            results=self._pages.pop(0)[:max_results], credits=0, cost_usd=Decimal(0)
        )
