(() => {
  "use strict";

  const STORAGE_KEY = "uzdevumi_autopilot_prefs_v1";
  const MODEL_ECO = "gemini-3.5-flash-lite";
  const MODEL_STD = "gemini-3.8-flash";

  const DEFAULT_PREFS = {
    ultraEco: true,
    autoFlow: true,
    pointsToday: 0,
    pointsTotal: 0,
    tokensToday: 0,
    wastedCalls: 0,
    lastStatus: "OFF (Ready)",
    cache: {}
  };

  function getPrefs() {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], (data) => {
        resolve({ ...DEFAULT_PREFS, ...(data?.[STORAGE_KEY] || {}) });
      });
    });
  }

  function savePrefs(nextPrefs) {
    const merged = { ...DEFAULT_PREFS, ...(nextPrefs || {}) };
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: merged }, () => {
        resolve(merged);
      });
    });
  }

  function parseJsonResponse(text) {
    const raw = String(text || "").trim();
    try {
      return JSON.parse(raw);
    } catch (_) {
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("Model did not return valid JSON");
      return JSON.parse(match[0]);
    }
  }

  async function callGemini({ apiKey, ultraEco, promptText, schema }) {
    if (!apiKey || !String(apiKey).trim()) {
      throw new Error("Missing BYOK_KEY");
    }

    const current = await getPrefs();
    const model = ultraEco ? MODEL_ECO : MODEL_STD;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const generationConfig = {
      temperature: 0.1,
      responseMimeType: "application/json"
    };
    if (schema) {
      generationConfig.responseSchema = schema;
    }

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: promptText }]
          }
        ],
        generationConfig
      })
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      await savePrefs({
        ...current,
        wastedCalls: (current.wastedCalls || 0) + 1
      });
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 80)}`);
    }

    const data = await res.json();
    const candidateText =
      data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || "").join("") || "";
    const parsed = parseJsonResponse(candidateText);

    const burned = Number(data?.usageMetadata?.totalTokenCount || 0) || Math.ceil(promptText.length / 4);
    const updated = await savePrefs({
      ...current,
      tokensToday: (current.tokensToday || 0) + burned,
      pointsToday: (current.pointsToday || 0) + 1,
      pointsTotal: (current.pointsTotal || 0) + 1
    });

    return {
      ok: true,
      model,
      burned,
      parsed,
      prefs: updated
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    (async () => {
      try {
        if (!message || typeof message !== "object") {
          sendResponse({ ok: false, error: "Invalid message" });
          return;
        }

        if (message.type === "GET_PREFS") {
          const prefs = await getPrefs();
          sendResponse({ ok: true, prefs });
          return;
        }

        if (message.type === "SAVE_PREFS") {
          const prefs = await savePrefs(message.prefs);
          sendResponse({ ok: true, prefs });
          return;
        }

        if (message.type === "SOLVE_BATCH") {
          const result = await callGemini(message.payload || {});
          sendResponse(result);
          return;
        }

        sendResponse({ ok: false, error: `Unknown message type: ${message.type}` });
      } catch (err) {
        sendResponse({ ok: false, error: String(err?.message || err) });
      }
    })();
    return true;
  });
})();