// ─────────────────────────────────────────────────────────────────
//  AI Prompt Web Application
//  Module 7 Assignment — Node.js HTTP Server + Groq AI API
// ─────────────────────────────────────────────────────────────────

const http = require("http");
const fs   = require("fs");
const path = require("path");

// ── Configuration ─────────────────────────────────────────────────
const PORT        = process.env.PORT || 3000;
const GROQ_API_KEY = process.env.GROQ_API_KEY || "YOUR_GROQ_API_KEY_HERE"; // <-- replace or set env var
const HTML_FILE   = path.join(__dirname, "random.html");

// ── Helper: Read HTML File ─────────────────────────────────────────
/**
 * Reads random.html from disk using the fs module.
 * Returns a Promise that resolves with the file's UTF-8 content.
 */
function readHTMLFile() {
  return new Promise((resolve, reject) => {
    fs.readFile(HTML_FILE, "utf8", (err, data) => {
      if (err) reject(err);
      else resolve(data);
    });
  });
}

// ── Helper: Parse POST Body ────────────────────────────────────────
/**
 * Collects all incoming data chunks from the request stream
 * and returns the full body as a string.
 */
function parseRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
      // Guard against extremely large payloads (>1 MB)
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error("Request body too large"));
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

// ── Helper: URL-decode form data ───────────────────────────────────
/**
 * Parses application/x-www-form-urlencoded body into a plain object.
 */
function parseFormData(body) {
  const params = new URLSearchParams(body);
  const result = {};
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result;
}

// ── Helper: Escape HTML special characters ─────────────────────────
function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ── Core: Call Groq AI API ─────────────────────────────────────────
/**
 * Sends the user's prompt to the Groq Chat Completions API
 * using the built-in fetch() available in Node.js 18+.
 * Returns the AI-generated text string.
 */
async function callGroqAPI(prompt, model = "llama-3.3-70b-versatile") {
  const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

  const requestBody = {
    model: model,
    messages: [
      {
        role: "system",
        content:
          "You are a helpful, knowledgeable, and friendly AI assistant. Provide clear, accurate, and well-structured responses.",
      },
      {
        role: "user",
        content: prompt,
      },
    ],
    temperature: 0.7,
    max_tokens: 1024,
  };

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type":  "application/json",
      Authorization:   `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify(requestBody),
  });

  // Handle non-2xx HTTP responses from the API
  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `Groq API error ${response.status}: ${errorBody}`
    );
  }

  const data = await response.json();

  // Safely extract the generated text from the response payload
  const generatedText =
    data?.choices?.[0]?.message?.content;

  if (!generatedText) {
    throw new Error("Invalid response structure from Groq API");
  }

  return generatedText;
}

// ── Route: GET / ───────────────────────────────────────────────────
/**
 * Serves the HTML page with the placeholder intact so the user
 * sees the empty form on first load.
 */
async function handleHome(req, res) {
  try {
    let html = await readHTMLFile();

    // Replace the placeholder with the initial placeholder UI
    const placeholder = `
      <div class="result-placeholder">
        <div class="result-placeholder-icon">✦</div>
        <p>Your AI-generated response will appear here…</p>
      </div>`;
    html = html.replace("__RESULT__", placeholder);

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  } catch (err) {
    console.error("[GET /] Error reading HTML file:", err.message);
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("500 Internal Server Error: Could not load the page.");
  }
}

// ── Route: POST /ai ────────────────────────────────────────────────
/**
 * Handles the form submission:
 *  1. Parses the POST body to extract the prompt and model.
 *  2. Calls the Groq AI API.
 *  3. Injects the AI response into the HTML template.
 *  4. Returns the full rendered page to the browser.
 */
async function handleAIRequest(req, res) {
  try {
    // 1. Collect and parse the request body
    const rawBody = await parseRequestBody(req);
    const formData = parseFormData(rawBody);
    const userPrompt = (formData.prompt || "").trim();
    const selectedModel = formData.model || "llama-3.3-70b-versatile";

    // Validate prompt
    if (!userPrompt) {
      res.writeHead(400, { "Content-Type": "text/plain" });
      res.end("400 Bad Request: Prompt cannot be empty.");
      return;
    }

    console.log(`[POST /ai] Prompt received (${userPrompt.length} chars), model: ${selectedModel}`);

    // 2. Call the Groq AI API
    const aiResponse = await callGroqAPI(userPrompt, selectedModel);

    console.log(`[POST /ai] AI responded successfully (${aiResponse.length} chars)`);

    // 3. Build the result HTML to inject
    const escapedPrompt   = escapeHTML(userPrompt);
    const escapedResponse = escapeHTML(aiResponse);

    const resultHTML = `
      <div class="result-box">
        <p class="result-text">${escapedResponse}</p>
      </div>
      <p style="margin-top:12px; font-size:0.82rem; color:var(--text-muted);">
        Prompt: <em>${escapedPrompt.substring(0, 120)}${userPrompt.length > 120 ? "…" : ""}</em>
      </p>`;

    // Update the response meta label via a small inline script
    const metaScript = `
      <script>
        (function() {
          var meta = document.getElementById('responseMeta');
          if (meta) meta.textContent = 'Generated just now';
        })();
      </script>`;

    // 4. Read the HTML template and inject the result
    let html = await readHTMLFile();
    html = html.replace("__RESULT__", resultHTML + metaScript);

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  } catch (err) {
    console.error("[POST /ai] Error:", err.message);

    // Try to render the error inside the page for a better UX
    try {
      let html = await readHTMLFile();
      const errorHTML = `
        <div class="error-box">
          <span class="error-box-icon">⚠️</span>
          <div>
            <strong>Something went wrong</strong><br/>
            ${escapeHTML(err.message)}
          </div>
        </div>`;
      html = html.replace("__RESULT__", errorHTML);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    } catch (htmlErr) {
      // Fallback: plain text error
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end(`500 Internal Server Error: ${err.message}`);
    }
  }
}

// ── HTTP Server ────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  const { method, url } = req;

  console.log(`[${new Date().toISOString()}] ${method} ${url}`);

  // Route: Home page
  if (method === "GET" && url === "/") {
    return handleHome(req, res);
  }

  // Route: AI prompt handler
  if (method === "POST" && url === "/ai") {
    return handleAIRequest(req, res);
  }

  // 404 — Not Found
  res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>404 — Not Found</title>
        <style>
          body { font-family: sans-serif; background:#060b18; color:#f0f4ff;
                 display:flex; align-items:center; justify-content:center;
                 height:100vh; margin:0; text-align:center; }
          h1   { font-size:4rem; color:#63b3ed; }
          a    { color:#76e4f7; }
        </style>
      </head>
      <body>
        <div>
          <h1>404</h1>
          <p>Page not found.</p>
          <a href="/">← Back to Home</a>
        </div>
      </body>
    </html>
  `);
});

// ── Start Server ───────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log("─────────────────────────────────────────────");
  console.log("  🚀  AI Prompt Studio is running!");
  console.log(`  🌐  http://localhost:${PORT}`);
  console.log("─────────────────────────────────────────────");
  console.log("  Press Ctrl+C to stop the server.");

  if (GROQ_API_KEY === "YOUR_GROQ_API_KEY_HERE") {
    console.warn("\n  ⚠️  WARNING: GROQ_API_KEY is not set!");
    console.warn("  Set it via environment variable:");
    console.warn("  $env:GROQ_API_KEY='your-key-here'  (PowerShell)");
    console.warn("  export GROQ_API_KEY='your-key-here' (Bash)\n");
  }
});

// ── Graceful Shutdown ──────────────────────────────────────────────
process.on("SIGINT", () => {
  console.log("\n  Server shutting down gracefully…");
  server.close(() => {
    console.log("  Server closed. Goodbye! 👋");
    process.exit(0);
  });
});
