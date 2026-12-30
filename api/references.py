"""Opt-in reference lookup. No article text or user-controlled hosts are fetched."""

from datetime import datetime, timezone
import re
from urllib.parse import unquote, urlsplit

import httpx
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel, Field

app = FastAPI(
    title="ContextLedger references", docs_url=None, redoc_url=None, openapi_url=None
)
WIKI = "https://en.wikipedia.org/w/api.php"


class Lookup(BaseModel):
    query: str = Field(min_length=3, max_length=280)


@app.get("/api/references")
def health():
    return {"service": "references", "provider": "en.wikipedia.org"}


def parameters(query):
    common = dict(
        action="query",
        format="json",
        formatversion=2,
        prop="extracts|info",
        explaintext=1,
        exchars=3600,
        exlimit=4,
        inprop="url",
        redirects=1,
    )
    if "://" in query:
        parsed = urlsplit(query)
        if (
            parsed.scheme != "https"
            or parsed.netloc != "en.wikipedia.org"
            or not parsed.path.startswith("/wiki/")
        ):
            raise ValueError("Only English Wikipedia article links are supported.")
        title = unquote(parsed.path[6:]).replace("_", " ")
        if not title or any(c in title for c in "|:\n"):
            raise ValueError("Enter an article link.")
        return {**common, "titles": title}
    query = " ".join(re.findall(r"[\w'-]+", query))[:230]
    if len(query) < 3:
        raise ValueError("Provide a topic or title.")
    return {
        **common,
        "generator": "search",
        "gsrsearch": query,
        "gsrnamespace": 0,
        "gsrlimit": 4,
    }


@app.post("/api/references")
async def references(request: Lookup, response: Response):
    response.headers["Cache-Control"] = "no-store"
    try:
        params = parameters(request.query.strip())
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    try:
        async with httpx.AsyncClient(timeout=6, follow_redirects=False) as client:
            upstream = await client.get(
                WIKI,
                params=params,
                headers={
                    "User-Agent": "ContextLedger/2.0 (https://github.com/OMDATTA/fake-news-misinformation-detector)"
                },
            )
            upstream.raise_for_status()
            data = upstream.json()
            if "error" in data:
                raise ValueError("Upstream error")
            pages = data.get("query", {}).get("pages", [])
    except (ValueError, httpx.HTTPError) as exc:
        raise HTTPException(
            502, "Reference search unavailable. Paste a source excerpt instead."
        ) from exc
    return {
        "retrieved": datetime.now(timezone.utc).isoformat(),
        "sources": [
            {
                "title": p["title"],
                "url": "https://en.wikipedia.org/?curid=" + str(int(p["pageid"])),
                "revision": p.get("lastrevid"),
                "excerpt": p["extract"][:3600],
            }
            for p in sorted(pages, key=lambda x: x.get("index", 0))
            if p.get("pageid") and p.get("extract") and p.get("ns") == 0
        ][:4],
    }
