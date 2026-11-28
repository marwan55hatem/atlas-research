"""Prices in USD per 1M tokens (input, output), from console.groq.com/docs/models (2026-11-28).

Cached-input discounts are not modelled yet, so costs may be slightly overstated.
"""

from decimal import Decimal

PRICES_PER_MILLION: dict[str, tuple[Decimal, Decimal]] = {
    "openai/gpt-oss-120b": (Decimal("0.15"), Decimal("0.60")),
    "openai/gpt-oss-20b": (Decimal("0.075"), Decimal("0.30")),
}


def cost_usd(model: str, tokens_in: int, tokens_out: int) -> Decimal:
    """Raises KeyError for a model without a known price, so spend is never silently zero."""
    price_in, price_out = PRICES_PER_MILLION[model]
    return (price_in * tokens_in + price_out * tokens_out) / Decimal(1_000_000)
