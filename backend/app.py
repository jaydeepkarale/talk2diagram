import json
import os
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

load_dotenv()

app = FastAPI(title="Talk2Diagram API", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class DiagramRequest(BaseModel):
    transcript: str = Field(min_length=8, max_length=12000)

class Node(BaseModel):
    id: str
    label: str
    kind: Literal["service", "database", "queue", "cache", "user", "external", "other"] = "service"

class Edge(BaseModel):
    id: str
    source: str
    target: str
    label: str = ""

class Diagram(BaseModel):
    nodes: list[Node] = Field(default_factory=list)
    edges: list[Edge] = Field(default_factory=list)

SYSTEM_PROMPT = """
You convert spoken technical explanations into a concise software architecture or
system diagram.

Rules:
- Return the COMPLETE current diagram, not just the latest additions.
- Preserve stable IDs and existing concepts when the transcript expands or corrects itself.
- Incorporate explicit corrections (for example, "actually we use MongoDB" replaces the earlier database).
- Do not invent components or connections not supported by the transcript.
- Keep labels short. Avoid duplicate nodes.
- Every edge source and target must refer to a node in the returned nodes list.
- Prefer a clear, small diagram over excessive detail.
- If the transcript contains no technical architecture, return empty nodes and edges.
"""

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/api/diagram", response_model=Diagram)
def update_diagram(request: DiagramRequest):
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY is not configured")

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL", "gemini-3.8-flash"),
            contents=request.transcript,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                temperature=0.1,
                response_mime_type="application/json",
                response_schema=Diagram,
            ),
        )
        if not response.text:
            raise ValueError("Gemini returned an empty response")

        diagram = Diagram.model_validate(json.loads(response.text))
        node_ids = {node.id for node in diagram.nodes}
        diagram.edges = [
            edge for edge in diagram.edges
            if edge.source in node_ids and edge.target in node_ids
        ]
        return diagram
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Diagram generation failed: {exc}") from exc
