from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from api.references import app, WIKI
import httpx

client = TestClient(app)
assert client.get("/api/references").status_code == 200
for query in ["https://example.org/wiki/Foo", "x", "x" * 281]:
    assert client.post("/api/references", json={"query": query}).status_code == 422
mock = httpx.Response(
    200,
    request=httpx.Request("GET", WIKI),
    json={
        "query": {
            "pages": [
                {
                    "pageid": 123,
                    "title": "Water",
                    "ns": 0,
                    "extract": "Water is a liquid.",
                    "lastrevid": 32,
                }
            ]
        }
    },
)
with patch("httpx.AsyncClient.get", new=AsyncMock(return_value=mock)) as call:
    response = client.post(
        "/api/references", json={"query": "https://en.wikipedia.org/wiki/Water"}
    )
    assert (
        response.status_code == 200 and response.json()["sources"][0]["revision"] == 32
    )
    assert (
        call.call_args.args[0] == WIKI
        and call.call_args.kwargs["params"]["titles"] == "Water"
    )
    call.side_effect = httpx.ConnectTimeout("timeout")
    assert client.post("/api/references", json={"query": "Water"}).status_code == 502
print("Reference contract passed")
