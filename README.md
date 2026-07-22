# AI Prompt Studio — Module 7 Assignment

A **Node.js HTTP Server** based AI Prompt Web Application that lets users submit prompts and receive intelligent responses powered by **Groq AI**.

## ✨ Features

- ⚡ Pure Node.js — no Express, uses built-in `http`, `fs`, and `path` modules
- 🤖 Groq AI integration via `fetch()` (Llama 3.3 70B, Mixtral 8x7B, Gemma2 9B)
- 🎨 Beautiful dark glassmorphism UI with animations
- 🔒 Error handling for API errors and invalid responses
- 🌐 POST `/ai` route with form body parsing

## 📁 Project Structure

```
assignment/
├── server.js       ← Main HTTP server (http, fs, path modules)
├── random.html     ← HTML template with __RESULT__ placeholder
├── package.json    ← Project metadata
└── .gitignore
```

## 🚀 Getting Started

### 1. Get a Groq API Key
Sign up at [https://console.groq.com](https://console.groq.com) and create a free API key.

### 2. Set Your API Key

**PowerShell (Windows):**
```powershell
$env:GROQ_API_KEY="your-api-key-here"
```

**Bash / macOS / Linux:**
```bash
export GROQ_API_KEY="your-api-key-here"
```

### 3. Run the Server

```bash
node server.js
```

Open your browser at **http://localhost:3000**

## 🛠️ How It Works

| Step | What happens |
|------|-------------|
| `GET /` | `fs.readFile` reads `random.html`, renders the empty form |
| User submits prompt | Browser sends `POST /ai` with form-encoded body |
| `POST /ai` | Parses body → calls Groq API via `fetch()` → injects result into HTML template |
| Result | AI response replaces `__RESULT__` placeholder and is rendered in the browser |

## 📦 Requirements

- Node.js v18+ (for built-in `fetch()`)
- A valid [Groq API Key](https://console.groq.com)
