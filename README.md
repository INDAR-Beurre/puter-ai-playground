# Puter.js AI Sandbox & OpenAI-Compatible API Server

A premium, modern, serverless-capable AI Sandbox and hybrid backend server powered by **Puter.js** and the **Qwen** model family.

This workspace provides both:
1. An **Interactive Web Playground** supporting chat, deep reasoning (visualized step-by-step thinking for Qwen 3.7 Max), coding queries, vision/multimodal URL analysis, and image generation.
2. A **Standalone Single-File Client** (`standalone-playground.html`) that runs entirely client-side and can be hosted instantly on GitHub Pages or double-clicked locally.
3. An **OpenAI-Compatible API Server** implementing the `/v1/chat/completions`, `/v1/images/generations`, and `/v1/models` endpoints to integrate Puter.js directly into standard AI clients (like OpenWebUI, LibreChat, or the OpenAI SDK).

---

## Features

### 1. Interactive Playground
- **Obsidian Dark Theme**: Fluid glassmorphic cards, custom typography, and responsive sliding sidebars.
- **Model Selector**: Switch between general chat, fast translation/extraction, coding assistance, and reasoning models.
- **Real-Time Streaming**: Stream text and detailed reasoning steps (`qwen/qwen3.7-max`) dynamically.
- **Image Generation**: Render visual art using Qwen Image 2.0 with prompt presets (watercolor, retro poster, etc.) and direct download buttons.
- **Local Persistence**: Save conversations and image history automatically using `localStorage`.

### 2. Standalone Client (`standalone-playground.html`)
- Completely self-contained HTML page containing all stylesheet layouts, structures, and script logic.
- Built-in "User-Pays" architecture: requires zero server setup or developer API keys. Users' own client contexts process requests.

### 3. OpenAI-Compatible API (`server.js`)
- Exposes standard completion endpoints routeable by any OpenAI-compatible tool.
- Supports both standard JSON and real-time Server-Sent Events (SSE) streaming.
- **Token Delegation**: Accepts a client's Puter token in the `Authorization: Bearer <token>` header, or falls back to `PUTER_AUTH_TOKEN` defined in the server's `.env`.

---

## Setup & Installation

### Prerequisites
- Node.js (v24 or later recommended)
- npm or yarn

### Installation
1. Clone the repository and navigate to the directory:
   ```bash
   git clone https://github.com/INDAR-Beurre/puter-ai-playground.git
   cd puter-ai-playground
   ```
2. Install the server dependencies:
   ```bash
   npm install
   ```
3. Set up your environment variables and retrieve your Puter token automatically:
   ```bash
   cp .env.example .env
   node get-token.js
   ```
   *Note: Running `node get-token.js` will open your default browser, request a standard Puter authentication confirmation, and save the active session token directly into your `.env` file. Once set, the local proxy server uses this token for all requests, completely bypassing cross-origin browser popup blocks.*

---

## Running the Server

Start the hybrid Express server (which serves the Playground on port `3080` and powers the OpenAI API):
```bash
npm start
```
- **Playground UI**: [http://localhost:3080](http://localhost:3080)
- **API Models Endpoint**: [http://localhost:3080/v1/models](http://localhost:3080/v1/models)

---

## API Usage Examples

### 1. Chat Completion (Non-Streaming)
```bash
curl -X POST http://localhost:3080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_PUTER_TOKEN" \
  -d '{
    "model": "qwen/qwen3.6-plus",
    "messages": [{"role": "user", "content": "Explain gravity in one sentence."}]
  }'
```

### 2. Chat Completion (Streaming with Reasoning)
```bash
curl -N -X POST http://localhost:3080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_PUTER_TOKEN" \
  -d '{
    "model": "qwen/qwen3.7-max",
    "messages": [{"role": "user", "content": "Explain relativity"}],
    "stream": true
  }'
```

### 3. Image Generation
```bash
curl -X POST http://localhost:3080/v1/images/generations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_PUTER_TOKEN" \
  -d '{
    "prompt": "A futuristic city skyline, vaporwave style",
    "response_format": "url"
  }'
```
