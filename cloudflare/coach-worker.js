const ALLOWED_ORIGIN = "https://darialftr.github.io";
const MODEL = "gemini-3.8-flash";
const recent = new Map();

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) }
  });
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      if (origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    if (origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed." }, 403, origin);
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
    if (!env.GEMINI_API_KEY) return json({ error: "API key is not configured." }, 503, origin);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const now = Date.now();
    const bucket = recent.get(ip) || { start: now, count: 0 };
    if (now - bucket.start > 60000) { bucket.start = now; bucket.count = 0; }
    bucket.count += 1;
    recent.set(ip, bucket);
    if (bucket.count > 12) return json({ error: "Ai trimis prea multe mesaje. Încearcă peste un minut." }, 429, origin);

    let body;
    try {
      const raw = await request.text();
      if (raw.length > 28000) return json({ error: "Mesajele sunt prea lungi." }, 413, origin);
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Cerere invalidă." }, 400, origin);
    }
    const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
    if (!history.length || !history.some(m => m && m.role === "user")) {
      return json({ error: "Lipsește mesajul utilizatorului." }, 400, origin);
    }
    const system = String(body.system || "").slice(0, 5000);
    const context = String(body.context || "").slice(0, 3000);
    const mode = body.mode === "nudge" ? "nudge" : "chat";
    const systemInstruction = [
      system,
      "Contextul curent al plannerului: " + context,
      mode === "nudge"
        ? "Oferă un singur sfat scurt și concret pentru azi. Nu crea taskuri; câmpul tasks trebuie să fie o listă goală."
        : "Răspunde în română, natural și concret. Dacă utilizatoarea cere explicit să planifici activități sau îi propui un plan concret, poți crea taskuri. Nu inventa date sau ore: dacă nu sunt precizate, folosește data de azi doar pentru un task clar pentru azi; altfel lasă tasks gol. Mesajul trebuie să fie scurt și util."
    ].join("\n\n");
    const contents = history
      .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map(m => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content.slice(0, 2000) }]
      }));
    const payload = {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: {
        temperature: 0.65,
        maxOutputTokens: 900,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            message: { type: "STRING" },
            tasks: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  title: { type: "STRING" },
                  date: { type: "STRING" },
                  time: { type: "STRING" }
                },
                required: ["title", "date", "time"]
              }
            }
          },
          required: ["message", "tasks"]
        }
      }
    };
    try {
      const upstream = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
          body: JSON.stringify(payload)
        }
      );
      const result = await upstream.json();
      if (!upstream.ok) {
        const message = result && result.error && result.error.message
          ? result.error.message : "Serviciul AI nu a putut răspunde.";
        return json({ error: message }, upstream.status === 429 ? 429 : 502, origin);
      }
      const text = result?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("");
      if (!text) return json({ error: "Modelul nu a returnat un răspuns." }, 502, origin);
      let parsed;
      try { parsed = JSON.parse(text); }
      catch { return json({ error: "Răspunsul AI nu a avut formatul așteptat." }, 502, origin); }
      const tasks = mode === "nudge" ? [] : (Array.isArray(parsed.tasks) ? parsed.tasks : [])
        .slice(0, 5)
        .filter(t => t && typeof t.title === "string" && t.title.trim())
        .map(t => ({
          title: t.title.trim().slice(0, 90),
          date: /^\d{4}-\d{2}-\d{2}$/.test(t.date || "") ? t.date : "",
          time: /^\d{2}:\d{2}$/.test(t.time || "") ? t.time : ""
        }));
      return json({ message: String(parsed.message || "").slice(0, 1800), tasks }, 200, origin);
    } catch {
      return json({ error: "Nu am putut contacta serviciul AI. Încearcă din nou." }, 502, origin);
    }
  }
};
