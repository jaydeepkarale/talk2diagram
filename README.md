# Talk2Diagram

A lean voice-to-diagram MVP. Speak into your browser, and the app incrementally builds an editable architecture diagram.

## Stack
- React + TypeScript + Vite
- React Flow (`@xyflow/react`)
- Browser Web Speech API (Chrome/Edge)
- FastAPI
- OpenAI API

## Requirements
- Node.js 20+
- Python 3.11+
- An OpenAI API key

## Run locally

### 1. Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
cp .env.example .env
# Add OPENAI_API_KEY to backend/.env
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
3. The model returns a complete graph state; the canvas updates.
4. Use **Stop listening** when finished.
5. Export the graph as JSON.

## Notes / MVP limitations
- Browser speech recognition availability and accuracy vary by browser and locale.
- Audio is handled by the browser speech-recognition service; this app does not record or store raw audio.
- Each update sends the accumulated transcript to the backend. This is intentionally simple for the MVP.
- Keep your API key only in `backend/.env`; never put it in frontend code.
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
