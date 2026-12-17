const http = require("http");
const fs = require("fs");
const path = require("path");

function loadEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnv();

const PORT = Number(process.env.PORT) || 8765;
const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
];
const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODELS = [
  "llama-3.1-8b-instant",
  "llama-3.3-70b-versatile",
  "llama3-70b-8192",
  "llama3-8b-8192",
  "mixtral-8x7b-32768",
  "gemma2-9b-it",
];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1e6) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

async function callGemini(prompt, jsonMode = false) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set in .env");

  let lastError = "Gemini models unavailable";
  for (const model of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const generationConfig = { temperature: 0.7 };
    if (jsonMode) generationConfig.responseMimeType = "application/json";

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        lastError = `Gemini ${model} (${response.status}): ${errText}`;
        console.warn(lastError);
        continue;
      }

      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        lastError = `Empty response from Gemini ${model}`;
        continue;
      }
      return { text: text.trim(), model };
    } catch (err) {
      lastError = err.message || `Error calling Gemini ${model}`;
      console.warn(lastError);
    }
  }
  throw new Error(lastError);
}

async function callGroq(prompt, jsonMode = false) {
  const apiKey = (process.env.GROQ_API_KEY || "").trim();
  if (!apiKey) throw new Error("GROQ_API_KEY is not set in .env");

  let lastError = "Groq models unavailable";
  for (const model of GROQ_MODELS) {
    const payload = {
      model,
      temperature: 0.7,
      messages: [{ role: "user", content: prompt }],
    };
    if (jsonMode) {
      payload.response_format = { type: "json_object" };
    }

    try {
      const response = await fetch(GROQ_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text();
        lastError = `Groq ${model} (${response.status}): ${errText}`;
        console.warn(lastError);
        continue;
      }

      const data = await response.json();
      const text = data?.choices?.[0]?.message?.content;
      if (!text) {
        lastError = `Empty response from Groq ${model}`;
        continue;
      }
      return { text: text.trim(), model };
    } catch (err) {
      lastError = err.message || `Error calling Groq ${model}`;
      console.warn(lastError);
    }
  }
  throw new Error(lastError);
}

async function handleGenerate(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err.message });
  }

  const { destination, originCity, days, fromDate, toDate, travelers, budget, vibe, refinement } = body;
  if (!destination) {
    return sendJson(res, 400, { error: "Destination is required." });
  }

  const dateInfo = fromDate && toDate ? ` from ${fromDate} to ${toDate}` : "";
  const originInfo = originCity ? ` departing from ${originCity}` : "";
  const groupInfo = travelers || "Couple (2 People)";
  const extraInstruction =
    refinement === "cheaper"
      ? "Focus heavily on free attractions, public transport, street food, and budget stays to minimize costs."
      : refinement === "foodie"
      ? "Prioritize famous local eateries, street food markets, cafes, and culinary experiences in every day."
      : "";

  const prompt = `
Create a ${days || 3}-day travel itinerary for ${destination}${originInfo}${dateInfo} for ${groupInfo} with a ${budget || "Moderate"} budget and a ${vibe || "Balanced"} travel vibe.
Take ALL inputs into consideration: tailor activities, pacing, room/transport style, packing items, and total estimated cost specifically for ${groupInfo} on a ${budget || "Moderate"} budget.
${extraInstruction}

Return ONLY valid JSON with this exact schema:
{
  "tripTitle": "Short catchy title for the trip",
  "summary": "2-sentence overview tailored to the destination, dates, budget, and vibe",
  "estimatedTotalCost": "Estimated total cost range in local or INR/USD currency",
  "budgetBreakdown": { "stay": 40, "food": 25, "activities": 20, "transport": 15 },
  "days": [
    {
      "day": 1,
      "theme": "Short day theme",
      "imageQuery": "Famous landmark or place name in ${destination} for day 1",
      "morning": { "title": "Activity name", "description": "1-2 concise sentences", "cost": "Est. cost" },
      "afternoon": { "title": "Activity name", "description": "1-2 concise sentences", "cost": "Est. cost" },
      "evening": { "title": "Activity name", "description": "1-2 concise sentences", "cost": "Est. cost" }
    }
  ],
  "packingList": ["6 concise essential items tailored to the destination"],
  "localFoods": [
    { "name": "Dish 1", "description": "Short 1-sentence description" },
    { "name": "Dish 2", "description": "Short 1-sentence description" },
    { "name": "Dish 3", "description": "Short 1-sentence description" }
  ],
  "proTip": "One practical insider tip for visiting ${destination}"
}
`.trim();

  // Primary: Gemini models for itinerary generation, Fallback: Groq models
  try {
    const { text, model } = await callGemini(prompt, true);
    const parsed = JSON.parse(text);
    parsed._provider = `gemini:${model}`;
    return sendJson(res, 200, parsed);
  } catch (geminiErr) {
    console.warn("All Gemini models failed, falling back to Groq:", geminiErr.message);
    try {
      const { text, model } = await callGroq(prompt, true);
      const parsed = JSON.parse(text);
      parsed._provider = `groq:${model}`;
      return sendJson(res, 200, parsed);
    } catch (groqErr) {
      console.error("Both Gemini and Groq failed:", groqErr.message);
      return sendJson(res, 503, {
        error: "Our AI travel planners are temporarily busy. Please try again in a few seconds!",
      });
    }
  }
}

async function handleChat(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err.message });
  }

  const { message, tripContext, history } = body;
  if (!message || !String(message).trim()) {
    return sendJson(res, 400, { error: "Message is required." });
  }

  const contextText = tripContext
    ? `Current user trip context:\n${JSON.stringify(tripContext).slice(0, 3500)}`
    : "No itinerary generated yet; answer general travel planning questions.";

  const recentHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .map((h) => `${h.role === "user" ? "User" : "Assistant"}: ${h.text}`)
        .join("\n")
    : "";

  const prompt = `
You are WanderAI, a helpful, concise AI travel concierge.
${contextText}

${recentHistory ? `Recent conversation:\n${recentHistory}\n` : ""}
User question: ${message}

Reply in 2-4 concise, practical sentences. Use bullet points only if listing 2-3 specific recommendations.
`.trim();

  // Dedicated: Groq models for chat assistant (preserves Gemini quota), Fallback: Gemini models
  try {
    const { text, model } = await callGroq(prompt, false);
    return sendJson(res, 200, { reply: text, provider: `groq:${model}` });
  } catch (groqErr) {
    console.warn("All Groq chat models failed, falling back to Gemini:", groqErr.message);
    try {
      const { text, model } = await callGemini(prompt, false);
      return sendJson(res, 200, { reply: text, provider: `gemini:${model}` });
    } catch (geminiErr) {
      console.error("Both Groq and Gemini chat failed:", geminiErr.message);
      return sendJson(res, 503, {
        error: "I'm having trouble connecting right now due to high demand. Please try asking again in a moment!",
      });
    }
  }
}

async function geocodePlace(place) {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place)}&format=json&limit=1`;
  const res = await fetch(url, {
    headers: { "User-Agent": "WanderAI-TravelPlanner/1.0" },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data) || !data.length) return null;
  return {
    lat: Number(data[0].lat),
    lon: Number(data[0].lon),
    displayName: data[0].display_name,
  };
}

function formatDuration(minutes) {
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs <= 0) return `${mins} mins`;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

async function handleTravelOptions(req, res) {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  const origin = (urlObj.searchParams.get("origin") || "").trim();
  const destination = (urlObj.searchParams.get("destination") || "").trim();

  if (!destination) {
    return sendJson(res, 400, { error: "Destination is required." });
  }

  let distanceKm = null;
  let driveMinutes = null;
  let sourceLabel = "Estimated";

  if (origin) {
    try {
      const [origCoords, destCoords] = await Promise.all([
        geocodePlace(origin),
        geocodePlace(destination),
      ]);

      if (origCoords && destCoords) {
        const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${origCoords.lon},${origCoords.lat};${destCoords.lon},${destCoords.lat}?overview=false`;
        const osrmRes = await fetch(osrmUrl);
        if (osrmRes.ok) {
          const osrmData = await osrmRes.json();
          const route = osrmData?.routes?.[0];
          if (route) {
            distanceKm = Math.round(route.distance / 1000);
            driveMinutes = Math.round(route.duration / 60);
            sourceLabel = "OpenStreetMap + OSRM Live Route";
          }
        }
      }
    } catch (err) {
      console.warn("OSRM/Nominatim lookup failed:", err.message);
    }
  }

  const originText = origin || "Your City";
  const mapsUrl = origin
    ? `https://www.google.com/maps/dir/${encodeURIComponent(origin)}/${encodeURIComponent(destination)}`
    : `https://www.google.com/maps/search/${encodeURIComponent(destination)}`;
  const flightsUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(
    origin ? `Flights from ${origin} to ${destination}` : `Flights to ${destination}`
  )}`;
  const trainUrl = `https://www.google.com/search?q=${encodeURIComponent(
    origin ? `trains from ${origin} to ${destination}` : `nearest railway station to ${destination}`
  )}`;
  const busUrl = `https://www.redbus.in/bus-tickets/${encodeURIComponent(
    (origin || "india").toLowerCase().replace(/\s+/g, "-")
  )}-to-${encodeURIComponent(destination.toLowerCase().replace(/\s+/g, "-"))}`;

  const options = [];

  if (distanceKm !== null) {
    const trainMins = Math.round((distanceKm / 58) * 60);
    const busMins = Math.round((distanceKm / 44) * 60);
    const trainFare = `₹${Math.max(180, Math.round(distanceKm * 0.85))} – ₹${Math.max(450, Math.round(distanceKm * 2.4))}`;
    const busFare = `₹${Math.max(250, Math.round(distanceKm * 1.4))} – ₹${Math.max(600, Math.round(distanceKm * 2.8))}`;

    options.push({
      mode: "Train",
      icon: "🚆",
      duration: formatDuration(trainMins),
      estCost: trainFare,
      detail: `Approx. ${distanceKm} km rail corridor from ${originText} (Sleeper / 3AC / Chair Car).`,
      link: trainUrl,
      linkLabel: "Check Trains",
    });

    if (distanceKm <= 1200) {
      options.push({
        mode: "Bus",
        icon: "🚌",
        duration: formatDuration(busMins),
        estCost: busFare,
        detail: `Overnight Volvo / AC sleeper & state buses along the ${distanceKm} km route.`,
        link: busUrl,
        linkLabel: "Search Buses",
      });
    }

    if (distanceKm >= 300) {
      const flightMins = Math.round((distanceKm / 680) * 60 + 90);
      options.push({
        mode: "Flight",
        icon: "✈️",
        duration: formatDuration(flightMins),
        estCost: "₹3,500 – ₹8,500",
        detail: `Fastest option to ${destination}'s nearest airport (includes airport buffer).`,
        link: flightsUrl,
        linkLabel: "Check Flights",
      });
    }

    options.push({
      mode: "Road / Cab",
      icon: "🚗",
      duration: formatDuration(driveMinutes),
      estCost: `~₹${Math.round(distanceKm * 11)} fuel/cab`,
      detail: `Live OSRM driving route: ${distanceKm} km via highways.`,
      link: mapsUrl,
      linkLabel: "View Route",
    });
  } else {
    options.push(
      {
        mode: "Train",
        icon: "🚆",
        duration: "Varies by origin",
        estCost: "Budget – Moderate",
        detail: `Check express & superfast trains connecting ${originText} to ${destination}.`,
        link: trainUrl,
        linkLabel: "Check Trains",
      },
      {
        mode: "Bus",
        icon: "🚌",
        duration: "Varies by origin",
        estCost: "Budget-Friendly",
        detail: `Intercity AC sleeper, Volvo, and state transport buses to ${destination}.`,
        link: busUrl,
        linkLabel: "Search Buses",
      },
      {
        mode: "Flight",
        icon: "✈️",
        duration: "Fastest",
        estCost: "Moderate – Luxury",
        detail: `Compare direct & connecting flights to ${destination}'s nearest airport.`,
        link: flightsUrl,
        linkLabel: "Check Flights",
      },
      {
        mode: "Road / Maps",
        icon: "🚗",
        duration: "Flexible",
        estCost: "Self-drive / Cab",
        detail: `Explore highway routes and driving directions to ${destination}.`,
        link: mapsUrl,
        linkLabel: "View Route",
      }
    );
  }

  return sendJson(res, 200, {
    origin: originText,
    destination,
    distanceKm,
    sourceLabel,
    options,
  });
}

const server = http.createServer((req, res) => {
  const urlPath = req.url.split("?")[0];

  if (req.method === "GET" && urlPath === "/api/config") {
    return sendJson(res, 200, {
      googleClientId: (process.env.GOOGLE_CLIENT_ID || "").trim(),
    });
  }

  if (req.method === "GET" && urlPath === "/api/travel-options") {
    return handleTravelOptions(req, res);
  }

  if (req.method === "POST" && urlPath === "/api/generate") {
    return handleGenerate(req, res);
  }

  if (req.method === "POST" && urlPath === "/api/chat") {
    return handleChat(req, res);
  }

  const safePath = path.normalize(urlPath === "/" ? "/index.html" : urlPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(__dirname, safePath);

  if (path.basename(filePath) === ".env" || path.basename(filePath) === "server.js") {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      return res.end("Not found");
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`WanderAI server running at http://localhost:${PORT}`);
});
