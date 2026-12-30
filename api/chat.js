// Vercel serverless endpoint. Keep OPENAI_API_KEY and RBX_CHAT_ACCESS_CODE in Vercel Environment Variables.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });

  const expectedCode = process.env.RBX_CHAT_ACCESS_CODE;
  const apiKey = process.env.OPENAI_API_KEY;
  if (!expectedCode || !apiKey) return res.status(503).json({ error: "RBX AI is not configured yet." });

  const suppliedCode = req.headers["x-rbx-access-code"];
  if (typeof suppliedCode !== "string" || suppliedCode.length !== expectedCode.length || suppliedCode !== expectedCode) {
    return res.status(401).json({ error: "Invalid access code." });
  }

  try {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ error: "Invalid request body." });
    }
    const bodySize = Buffer.byteLength(JSON.stringify(body), "utf8");
    if (bodySize > 120_000) return res.status(413).json({ error: "Request is too large." });

    const messages = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
    const collection = body.collection && typeof body.collection === "object" && !Array.isArray(body.collection) ? body.collection : {};
    const allowed = messages
      .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));

    if (!allowed.length || allowed[allowed.length - 1].role !== "user") {
      return res.status(400).json({ error: "Send a message first." });
    }

    const compactCollection = {};
    for (const key of ["watchedAnime", "watchedAnimeMovies", "animeToWatch", "animeMoviesToWatch", "animeDiscussed", "watchedAnimation", "animationToWatch", "watchedLiveActionMovies", "watchedLiveActionSeries", "liveActionToWatch"]) {
      if (Array.isArray(collection[key])) {
        compactCollection[key] = collection[key].slice(0, 100).filter(x => typeof x === "string").map(x => x.trim().slice(0, 120)).filter(Boolean);
      }
    }

    const instructions = [
      "You are RBX AI, the assistant inside the user's RBX ANIME website.",
      "Answer clearly and honestly. The user may write Bangla, Banglish, or English; respond in the same language.",
      "Use the supplied collection data as the current website collection. Do not claim you changed website data; this chat endpoint is read-only for now.",
      "Do not invent anime release dates or announcements. Say when information may need current verification.",
      "Website collection JSON: " + JSON.stringify(compactCollection)
    ].join("\n\n");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    let upstream;
    try {
      upstream = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
          instructions,
          input: allowed,
          max_output_tokens: 900
        }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(upstream.status >= 500 ? 502 : upstream.status).json({ error: "The AI provider could not complete the request. Check server configuration and provider quota." });
    }

    const reply = result.output_text || (result.output || [])
      .flatMap(x => x.content || [])
      .filter(x => x.type === "output_text")
      .map(x => x.text)
      .join("\n");

    return res.status(200).json({ reply: typeof reply === "string" ? reply.slice(0, 8000) : "I could not generate a text response." });
  } catch (error) {
    if (error && error.name === "AbortError") {
      return res.status(504).json({ error: "The AI provider took too long to respond. Try again." });
    }
    return res.status(500).json({ error: "Server error while contacting AI." });
  }
}
