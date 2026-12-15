# Talk2Diagram

A lean voice-to-diagram MVP. Speak into your browser, and the app incrementally builds an editable architecture diagram.

## Stack
- React + TypeScript + Vite
- React Flow (`@xyflow/react`)
- Browser Web Speech API (Chrome/Edge)
- FastAPI
- Google Gemini API (official `google-genai` Python SDK)

## Requirements
- Node.js 20+
- Python 3.11+
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

> A Google AI Pro/Ultra app subscription does not include Gemini Developer API usage. API access and any free-tier eligibility are managed separately in Google AI Studio.

## Run locally

### 1. Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
cp .env.example .env
# Add GEMINI_API_KEY to backend/.env
uvicorn app:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. Allow microphone access. The speech recognition API works best in Chrome or Edge.

## How to use
1. Click **Start listening** and explain a system.
2. Pause naturally. The app sends new transcript text to the API.
3. Gemini returns a complete graph state; the canvas updates.
4. Use **Stop listening** when finished.
5. Export the graph as JSON.

## Notes / MVP limitations
- Browser speech recognition availability and accuracy vary by browser and locale.
- Audio is handled by the browser speech-recognition service; this app does not record or store raw audio.
- Each update sends the accumulated transcript to the backend. This is intentionally simple for the MVP.
- Keep your API key only in `backend/.env`; never put it in frontend code.
- Free API access, model availability and rate limits depend on your Google AI Studio project. Check the project's rate-limit page.
- This is a prototype, not a production meeting recorder. Get participant consent before capturing meeting audio.

## API
`POST /api/diagram`

Request:
```json
{"transcript":"An API gateway routes requests to the user and order services."}
```

Response:
```json
{
  "nodes": [{"id":"api-gateway","label":"API Gateway","kind":"service"}],
  "edges": [{"id":"e1","source":"api-gateway","target":"user-service","label":"routes to"}]
}
```
