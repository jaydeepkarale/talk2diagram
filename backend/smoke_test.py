import os
import sys

from fastapi.testclient import TestClient

from app import app

def main() -> None:
    if not os.getenv("GEMINI_API_KEY"):
        print("GEMINI_API_KEY is missing. Add it as a GitHub Actions repository secret.")
        sys.exit(2)

    client = TestClient(app)

    health = client.get("/health")
    assert health.status_code == 200, health.text
    assert health.json().get("status") == "ok"

    response = client.post(
        "/api/diagram",
        json={
            "transcript": (
                "A customer sends a request to an API Gateway. The gateway calls "
                "an Order Service. The Order Service reads and writes orders in "
                "a PostgreSQL database."
            )
        },
    )
    assert response.status_code == 200, response.text
    payload = response.json()
    nodes = payload.get("nodes", [])
    edges = payload.get("edges", [])
    assert nodes, f"Gemini returned no diagram nodes: {payload}"
    assert edges, f"Gemini returned no diagram connections: {payload}"

    node_ids = {node["id"] for node in nodes}
    assert all(edge["source"] in node_ids and edge["target"] in node_ids for edge in edges), (
        f"Diagram contains an edge pointing to a missing node: {payload}"
    )
    print(f"Gemini smoke test passed: {len(nodes)} nodes, {len(edges)} edges.")
    print("Health endpoint, FastAPI route, Gemini authentication, structured output, and graph references passed.")

if __name__ == "__main__":
    main()
