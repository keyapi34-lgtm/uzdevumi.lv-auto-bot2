const DEFAULT_API_KEY = "";
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

const STORAGE_KEYS = {
  apiKey: "uzdevumi_ap_api_key",
  model: "uzdevumi_ap_model",
  autoSubmit: "uzdevumi_ap_auto_submit",
  pace: "uzdevumi_ap_pace",
  minimized: "uzdevumi_ap_minimized",
  neonTheme: "uzdevumi_ap_neon_theme"
};

const NEON_THEMES = {
  cyan: {
    label: "Cyan",
    primary: "#00f5ff",
    secondary: "#a855f7",
    primaryRgb: "0, 245, 255",
    secondaryRgb: "168, 85, 247",
    textTint: "#99f6ff"
  },
  synth: {
    label: "Synth",
    primary: "#ff2a85",
    secondary: "#38bdf8",
    primaryRgb: "255, 42, 133",
    secondaryRgb: "56, 189, 248",
    textTint: "#ff9ec7"
  },
  matrix: {
    label: "Matrix",
    primary: "#00ff9d",
    secondary: "#00d8ff",
    primaryRgb: "0, 255, 157",
    secondaryRgb: "0, 216, 255",
    textTint: "#9effd8"
  }
};

const PACE_CONFIG = {
  fast: { label: "Ātri", observerCooldown: 2200, scheduleDelay: 900, nextPollInterval: 500 },
  safe: { label: "Droši", observerCooldown: 4500, scheduleDelay: 2200, nextPollInterval: 750 },
  slow: { label: "Lēni", observerCooldown: 8000, scheduleDelay: 4200, nextPollInterval: 1000 }
};

function getActiveApiKey() {
  try {
    const saved = (localStorage.getItem(STORAGE_KEYS.apiKey) || "").trim();
    return saved || DEFAULT_API_KEY;
  } catch (_) {
    return DEFAULT_API_KEY;
  }
}

function getActiveModel() {
  try {
    const saved = (localStorage.getItem(STORAGE_KEYS.model) || "").trim();
    return saved || DEFAULT_MODEL;
  } catch (_) {
    return DEFAULT_MODEL;
  }
}

function getAutoSubmit() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.autoSubmit);
    return raw === null ? true : raw === "true";
  } catch (_) {
    return true;
  }
}

function getPace() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.pace);
    return PACE_CONFIG[raw] ? raw : "safe";
  } catch (_) {
    return "safe";
  }
}

function getMinimized() {
  try {
    return localStorage.getItem(STORAGE_KEYS.minimized) === "true";
  } catch (_) {
    return false;
  }
}

function getNeonTheme() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.neonTheme);
    return NEON_THEMES[raw] ? raw : "cyan";
  } catch (_) {
    return "cyan";
  }
}

let autoEnabled = true;
let autoSubmitEnabled = getAutoSubmit();
let currentPace = getPace();
let isMinimized = getMinimized();
let currentNeon = getNeonTheme();
let solvedCount = 0;
let lastSignature = "";
let isRunning = false;
let observer = null;
let lastTriggerTime = 0;

function getTheme() {
  return NEON_THEMES[currentNeon] || NEON_THEMES.cyan;
}

function getPaceSettings() {
  return PACE_CONFIG[currentPace] || PACE_CONFIG.safe;
}

function injectFuturisticStyles() {
  if (document.getElementById("ap-neon-styles")) return;
  const style = document.createElement("style");
  style.id = "ap-neon-styles";
  style.textContent = `
    @keyframes apPulseGlow {
      0%, 100% {
        box-shadow:
          0 0 22px rgba(var(--ap-pri-rgb), 0.24),
          0 0 46px rgba(var(--ap-sec-rgb), 0.14),
          0 20px 50px rgba(0, 0, 0, 0.72),
          inset 0 0 0 1px rgba(255, 255, 255, 0.05);
      }
      50% {
        box-shadow:
          0 0 30px rgba(var(--ap-pri-rgb), 0.42),
          0 0 60px rgba(var(--ap-sec-rgb), 0.24),
          0 20px 50px rgba(0, 0, 0, 0.75),
          inset 0 0 14px rgba(var(--ap-pri-rgb), 0.08);
      }
    }

    @keyframes apBeaconPulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.35); opacity: 0.65; }
    }

    #autopilot-widget {
      --ap-pri: #00f5ff;
      --ap-sec: #a855f7;
      --ap-pri-rgb: 0, 245, 255;
      --ap-sec-rgb: 168, 85, 247;
      --ap-tint: #99f6ff;
      background:
        linear-gradient(160deg, rgba(12, 16, 29, 0.92), rgba(7, 10, 20, 0.95));
      backdrop-filter: blur(16px) saturate(150%);
      -webkit-backdrop-filter: blur(16px) saturate(150%);
      border: 1px solid rgba(var(--ap-pri-rgb), 0.55);
      animation: apPulseGlow 3.2s ease-in-out infinite;
    }

    #autopilot-widget::before {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      background: repeating-linear-gradient(
        to bottom,
        rgba(255, 255, 255, 0.025) 0px,
        rgba(255, 255, 255, 0.025) 1px,
        transparent 1px,
        transparent 4px
      );
      opacity: 0.45;
    }

    #autopilot-widget button {
      transition: transform 0.12s ease, filter 0.15s ease, box-shadow 0.15s ease;
    }

    #autopilot-widget button:hover {
      transform: translateY(-1px);
      filter: brightness(1.15);
      box-shadow: 0 0 12px rgba(var(--ap-pri-rgb), 0.25);
    }

    #autopilot-widget button:active {
      transform: translateY(0);
    }

    #ap-beacon {
      animation: apBeaconPulse 1.8s ease-in-out infinite;
    }
  `;
  document.head.appendChild(style);
}

function applyNeonThemeVars() {
  const box = document.getElementById("autopilot-widget");
  if (!box) return;
  const t = getTheme();
  box.style.setProperty("--ap-pri", t.primary);
  box.style.setProperty("--ap-sec", t.secondary);
  box.style.setProperty("--ap-pri-rgb", t.primaryRgb);
  box.style.setProperty("--ap-sec-rgb", t.secondaryRgb);
  box.style.setProperty("--ap-tint", t.textTint);

  const beacon = document.getElementById("ap-beacon");
  if (beacon) {
    beacon.style.background = autoEnabled ? t.primary : "#64748b";
    beacon.style.boxShadow = autoEnabled ? `0 0 12px ${t.primary}, 0 0 22px ${t.secondary}` : "none";
  }

  const titleEl = document.getElementById("ap-title");
  if (titleEl) {
    titleEl.style.color = autoEnabled ? "#f8fafc" : "#94a3b8";
    titleEl.style.textShadow = autoEnabled ? `0 0 12px rgba(${t.primaryRgb}, 0.55)` : "none";
  }
}

function setStatus(msg, badgeText = null) {
  const el = document.getElementById("ap-body");
  if (el) el.textContent = msg;

  const badge = document.getElementById("ap-badge");
  if (badge && badgeText) {
    badge.textContent = badgeText;
    const t = getTheme();
    if (badgeText === "IESNIEGTS" || badgeText === "AIZPILDĪTS") {
      badge.style.background = "rgba(0, 255, 157, 0.16)";
      badge.style.color = "#00ff9d";
      badge.style.borderColor = "rgba(0, 255, 157, 0.45)";
    } else if (badgeText === "KĻŪDA") {
      badge.style.background = "rgba(255, 42, 133, 0.2)";
      badge.style.color = "#ff7ab3";
      badge.style.borderColor = "rgba(255, 42, 133, 0.5)";
    } else if (badgeText === "RUN" || badgeText === "NEXT") {
      badge.style.background = `rgba(${t.primaryRgb}, 0.18)`;
      badge.style.color = t.primary;
      badge.style.borderColor = `rgba(${t.primaryRgb}, 0.5)`;
    }
  }
}

function updateStats() {
  const statEl = document.getElementById("ap-solved");
  if (statEl) statEl.textContent = `SOLVED // ${solvedCount}`;
}

function clearAllTimers() {
  clearTimeout(window.__apScheduleTimer);
  clearTimeout(window.__apSubmitTimer);
  clearTimeout(window.__apPostSubmitTimer);
  clearInterval(window.__apNextPoll);
  window.__apScheduleTimer = null;
  window.__apSubmitTimer = null;
  window.__apPostSubmitTimer = null;
  window.__apNextPoll = null;
}

function stopObserver() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
}

function startObserver() {
  stopObserver();
  if (!autoEnabled || !document.body) return;

  const { observerCooldown, scheduleDelay } = getPaceSettings();

  observer = new MutationObserver((mutations) => {
    if (!autoEnabled || isRunning) return;
    const meaningful = mutations.some((m) => {
      const target = m.target;
      if (!target || (target.nodeType === 1 && target.closest("#autopilot-widget"))) {
        return false;
      }
      return m.addedNodes.length > 0 || m.type === "characterData";
    });
    if (!meaningful) return;

    const now = Date.now();
    if (now - lastTriggerTime < observerCooldown) return;
    lastTriggerTime = now;
    scheduleRun(scheduleDelay);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });
}

function updateToggleUI() {
  const box = document.getElementById("autopilot-widget");
  const titleEl = document.getElementById("ap-title");
  const toggleBtn = document.getElementById("ap-toggle");
  const badge = document.getElementById("ap-badge");
  const bodyWrap = document.getElementById("ap-content-wrap");
  const minBtn = document.getElementById("ap-min");
  const t = getTheme();

  if (box) {
    box.style.borderColor = autoEnabled
      ? `rgba(${t.primaryRgb}, 0.65)`
      : "rgba(148, 163, 184, 0.25)";
  }

  if (bodyWrap) {
    bodyWrap.style.display = isMinimized ? "none" : "block";
  }

  if (minBtn) {
    minBtn.textContent = isMinimized ? "+" : "—";
    minBtn.title = isMinimized ? "Izvērst" : "Sakļaut";
  }

  applyNeonThemeVars();

  if (!titleEl || !toggleBtn) return;

  if (autoEnabled) {
    titleEl.textContent = "UZDEVUMI // NEON HUD";
    toggleBtn.textContent = "Izslēgt";
    toggleBtn.style.background = "rgba(255, 42, 133, 0.18)";
    toggleBtn.style.color = "#ff85b8";
    toggleBtn.style.borderColor = "rgba(255, 42, 133, 0.45)";
    if (badge && !isRunning) {
      badge.textContent = "ONLINE";
      badge.style.background = `rgba(${t.primaryRgb}, 0.16)`;
      badge.style.color = t.primary;
      badge.style.borderColor = `rgba(${t.primaryRgb}, 0.45)`;
    }
  } else {
    clearAllTimers();
    stopObserver();
    isRunning = false;
    titleEl.textContent = "UZDEVUMI // STANDBY";
    toggleBtn.textContent = "Ieslēgt";
    toggleBtn.style.background = "rgba(0, 255, 157, 0.16)";
    toggleBtn.style.color = "#00ff9d";
    toggleBtn.style.borderColor = "rgba(0, 255, 157, 0.42)";
    if (badge) {
      badge.textContent = "OFFLINE";
      badge.style.background = "rgba(148, 163, 184, 0.14)";
      badge.style.color = "#cbd5e1";
      badge.style.borderColor = "rgba(148, 163, 184, 0.3)";
    }
    setStatus("Autopilots izslēgts.");
  }
}

function makeDraggable(box, handle) {
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  handle.addEventListener("mousedown", (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
    const rect = box.getBoundingClientRect();
    box.style.left = `${rect.left}px`;
    box.style.top = `${rect.top}px`;
    box.style.right = "auto";
    box.style.bottom = "auto";
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    e.preventDefault();
  });

  document.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const maxX = window.innerWidth - box.offsetWidth - 8;
    const maxY = window.innerHeight - box.offsetHeight - 8;
    const x = Math.max(8, Math.min(maxX, e.clientX - offsetX));
    const y = Math.max(8, Math.min(maxY, e.clientY - offsetY));
    box.style.left = `${x}px`;
    box.style.top = `${y}px`;
  });

  document.addEventListener("mouseup", () => {
    dragging = false;
  });
}

function ensureWidget() {
  if (window.top !== window || !document.body) return;
  injectFuturisticStyles();

  if (document.getElementById("autopilot-widget")) {
    updateToggleUI();
    updateStats();
    return;
  }

  const box = document.createElement("div");
  box.id = "autopilot-widget";
  box.style.cssText =
    "position:fixed;right:18px;bottom:18px;width:372px;max-height:74vh;overflow-y:auto;" +
    "color:#f8fafc;border-radius:16px;padding:12px 14px;" +
    "font:12.5px/1.45 'JetBrains Mono','Fira Code',ui-monospace,system-ui,sans-serif;" +
    "z-index:2147483647;";

  box.innerHTML =
    '<div id="ap-header" style="position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:grab;user-select:none;padding-bottom:9px;border-bottom:1px solid rgba(var(--ap-pri-rgb),0.24);">' +
      '<div style="display:flex;align-items:center;gap:8px;min-width:0;">' +
        '<span id="ap-beacon" style="width:9px;height:9px;border-radius:999px;background:var(--ap-pri);flex-shrink:0;display:inline-block;"></span>' +
        '<strong id="ap-title" style="font-size:11.5px;letter-spacing:0.08em;text-transform:uppercase;white-space:nowrap;">UZDEVUMI // NEON HUD</strong>' +
        '<span id="ap-badge" style="font-size:10px;font-weight:700;letter-spacing:0.06em;padding:2px 7px;border-radius:999px;border:1px solid rgba(var(--ap-pri-rgb),0.4);background:rgba(var(--ap-pri-rgb),0.14);color:var(--ap-pri);">ONLINE</span>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">' +
        '<button id="ap-min" type="button" style="background:rgba(255,255,255,0.05);color:#e2e8f0;border:1px solid rgba(255,255,255,0.14);border-radius:8px;width:24px;height:24px;font-size:12px;cursor:pointer;line-height:1;">—</button>' +
        '<button id="ap-refresh" type="button" style="background:rgba(var(--ap-pri-rgb),0.16);color:var(--ap-tint);border:1px solid rgba(var(--ap-pri-rgb),0.45);border-radius:8px;padding:4px 8px;font-size:10.5px;font-weight:700;cursor:pointer;">Atkārtot</button>' +
        '<button id="ap-toggle" type="button" style="background:rgba(255,42,133,0.18);color:#ff85b8;border:1px solid rgba(255,42,133,0.45);border-radius:8px;padding:4px 8px;font-size:10.5px;font-weight:700;cursor:pointer;">Izslēgt</button>' +
      '</div>' +
    '</div>' +

    '<div id="ap-content-wrap" style="position:relative;margin-top:10px;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;font-size:11px;">' +
        '<span id="ap-solved" style="font-weight:700;letter-spacing:0.05em;color:var(--ap-pri);text-shadow:0 0 10px rgba(var(--ap-pri-rgb),0.35);">SOLVED // 0</span>' +
        '<div style="display:flex;align-items:center;gap:6px;">' +
          '<button id="ap-autosubmit" type="button" style="border-radius:7px;padding:3px 7px;font-size:10.5px;font-weight:600;cursor:pointer;"></button>' +
          '<button id="ap-settings-btn" type="button" style="background:rgba(var(--ap-sec-rgb),0.18);color:#f3e8ff;border:1px solid rgba(var(--ap-sec-rgb),0.48);border-radius:7px;padding:3px 8px;font-size:10.5px;font-weight:600;cursor:pointer;">Iestatījumi</button>' +
        '</div>' +
      '</div>' +

      '<div style="display:flex;align-items:center;gap:6px;margin-bottom:7px;">' +
        '<span style="font-size:10.5px;letter-spacing:0.05em;color:#94a3b8;width:54px;">ĀTRUMS</span>' +
        '<button data-pace="fast" class="ap-pace-btn" type="button" style="flex:1;padding:4px 6px;font-size:10.5px;font-weight:600;border-radius:7px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.04);color:#cbd5e1;cursor:pointer;">Ātri</button>' +
        '<button data-pace="safe" class="ap-pace-btn" type="button" style="flex:1;padding:4px 6px;font-size:10.5px;font-weight:600;border-radius:7px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.04);color:#cbd5e1;cursor:pointer;">Droši</button>' +
        '<button data-pace="slow" class="ap-pace-btn" type="button" style="flex:1;padding:4px 6px;font-size:10.5px;font-weight:600;border-radius:7px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.04);color:#cbd5e1;cursor:pointer;">Lēni</button>' +
      '</div>' +

      '<div style="display:flex;align-items:center;gap:6px;margin-bottom:10px;">' +
        '<span style="font-size:10.5px;letter-spacing:0.05em;color:#94a3b8;width:54px;">NEONS</span>' +
        '<button data-neon="cyan" class="ap-neon-btn" type="button" style="flex:1;padding:4px 6px;font-size:10.5px;font-weight:700;border-radius:7px;border:1px solid rgba(0,245,255,0.35);background:rgba(0,245,255,0.12);color:#99f6ff;cursor:pointer;">Cyan</button>' +
        '<button data-neon="synth" class="ap-neon-btn" type="button" style="flex:1;padding:4px 6px;font-size:10.5px;font-weight:700;border-radius:7px;border:1px solid rgba(255,42,133,0.35);background:rgba(255,42,133,0.12);color:#ff9ec7;cursor:pointer;">Synth</button>' +
        '<button data-neon="matrix" class="ap-neon-btn" type="button" style="flex:1;padding:4px 6px;font-size:10.5px;font-weight:700;border-radius:7px;border:1px solid rgba(0,255,157,0.35);background:rgba(0,255,157,0.12);color:#9effd8;cursor:pointer;">Matrix</button>' +
      '</div>' +

      '<div id="ap-settings-panel" style="display:none;background:rgba(6,9,18,0.88);border:1px solid rgba(var(--ap-sec-rgb),0.42);border-radius:11px;padding:9px;margin-bottom:10px;">' +
        '<div style="font-size:10.5px;color:#94a3b8;margin-bottom:4px;">MODELIS</div>' +
        '<input id="ap-model-input" type="text" style="width:100%;box-sizing:border-box;background:#0d1322;color:#f8fafc;border:1px solid rgba(var(--ap-pri-rgb),0.35);border-radius:7px;padding:5px 8px;font-size:11px;margin-bottom:8px;" />' +
        '<div style="font-size:10.5px;color:#94a3b8;margin-bottom:4px;">API ATSLĒGA (TUKŠS = NOKLUSĒTĀ)</div>' +
        '<input id="ap-key-input" type="password" placeholder="Noklusētā atslēga aktīva" style="width:100%;box-sizing:border-box;background:#0d1322;color:#f8fafc;border:1px solid rgba(var(--ap-pri-rgb),0.35);border-radius:7px;padding:5px 8px;font-size:11px;margin-bottom:8px;" />' +
        '<div style="display:flex;justify-content:flex-end;gap:6px;">' +
          '<button id="ap-reset-cfg" type="button" style="background:rgba(255,255,255,0.06);color:#cbd5e1;border:1px solid rgba(255,255,255,0.14);border-radius:7px;padding:4px 8px;font-size:10.5px;cursor:pointer;">Atiestatīt</button>' +
          '<button id="ap-save-cfg" type="button" style="background:rgba(var(--ap-pri-rgb),0.22);color:#ffffff;border:1px solid rgba(var(--ap-pri-rgb),0.55);border-radius:7px;padding:4px 10px;font-size:10.5px;font-weight:700;cursor:pointer;">Saglabāt</button>' +
        '</div>' +
      '</div>' +

      '<div id="ap-body" style="white-space:pre-wrap;background:rgba(5,8,16,0.78);border:1px solid rgba(var(--ap-pri-rgb),0.28);border-radius:11px;padding:9px 10px;color:#e2e8f0;font-size:11.5px;box-shadow:inset 0 0 16px rgba(var(--ap-pri-rgb),0.06);">Gatavs.</div>' +
    '</div>';

  document.body.appendChild(box);
  makeDraggable(box, document.getElementById("ap-header"));

  const syncControlButtons = () => {
    const t = getTheme();
    applyNeonThemeVars();

    const autoBtn = document.getElementById("ap-autosubmit");
    if (autoBtn) {
      autoBtn.textContent = autoSubmitEnabled ? "Auto-iesniegt: ON" : "Auto-iesniegt: OFF";
      autoBtn.style.background = autoSubmitEnabled
        ? `rgba(${t.primaryRgb}, 0.16)`
        : "rgba(255, 255, 255, 0.05)";
      autoBtn.style.color = autoSubmitEnabled ? t.primary : "#94a3b8";
      autoBtn.style.border = autoSubmitEnabled
        ? `1px solid rgba(${t.primaryRgb}, 0.45)`
        : "1px solid rgba(255, 255, 255, 0.12)";
    }

    document.querySelectorAll(".ap-pace-btn").forEach((btn) => {
      const active = btn.getAttribute("data-pace") === currentPace;
      btn.style.background = active ? `rgba(${t.primaryRgb}, 0.22)` : "rgba(255, 255, 255, 0.04)";
      btn.style.color = active ? "#ffffff" : "#94a3b8";
      btn.style.borderColor = active
        ? `rgba(${t.primaryRgb}, 0.6)`
        : "rgba(255, 255, 255, 0.1)";
      btn.style.boxShadow = active ? `0 0 10px rgba(${t.primaryRgb}, 0.28)` : "none";
    });

    document.querySelectorAll(".ap-neon-btn").forEach((btn) => {
      const key = btn.getAttribute("data-neon");
      const active = key === currentNeon;
      const nt = NEON_THEMES[key] || NEON_THEMES.cyan;
      btn.style.background = active ? `rgba(${nt.primaryRgb}, 0.25)` : `rgba(${nt.primaryRgb}, 0.08)`;
      btn.style.color = active ? "#ffffff" : nt.textTint;
      btn.style.borderColor = active ? nt.primary : `rgba(${nt.primaryRgb}, 0.35)`;
      btn.style.boxShadow = active ? `0 0 12px rgba(${nt.primaryRgb}, 0.45)` : "none";
    });

    const modelInput = document.getElementById("ap-model-input");
    const keyInput = document.getElementById("ap-key-input");
    if (modelInput) modelInput.value = getActiveModel();
    if (keyInput) {
      try {
        keyInput.value = localStorage.getItem(STORAGE_KEYS.apiKey) || "";
      } catch (_) {
        keyInput.value = "";
      }
    }
  };

  document.getElementById("ap-min").addEventListener("click", () => {
    isMinimized = !isMinimized;
    try {
      localStorage.setItem(STORAGE_KEYS.minimized, String(isMinimized));
    } catch (_) {}
    updateToggleUI();
  });

  document.getElementById("ap-refresh").addEventListener("click", () => {
    clearAllTimers();
    autoEnabled = true;
    lastSignature = "";
    isRunning = false;
    updateToggleUI();
    startObserver();
    runAutopilot();
  });

  document.getElementById("ap-toggle").addEventListener("click", () => {
    autoEnabled = !autoEnabled;
    updateToggleUI();
    if (autoEnabled) {
      lastSignature = "";
      startObserver();
      runAutopilot();
    }
  });

  document.getElementById("ap-autosubmit").addEventListener("click", () => {
    autoSubmitEnabled = !autoSubmitEnabled;
    try {
      localStorage.setItem(STORAGE_KEYS.autoSubmit, String(autoSubmitEnabled));
    } catch (_) {}
    syncControlButtons();
  });

  document.querySelectorAll(".ap-pace-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextPace = btn.getAttribute("data-pace");
      if (!PACE_CONFIG[nextPace]) return;
      currentPace = nextPace;
      try {
        localStorage.setItem(STORAGE_KEYS.pace, currentPace);
      } catch (_) {}
      syncControlButtons();
      if (autoEnabled) startObserver();
      setStatus(`Ātrums iestatīts: ${PACE_CONFIG[currentPace].label}.`);
    });
  });

  document.querySelectorAll(".ap-neon-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextNeon = btn.getAttribute("data-neon");
      if (!NEON_THEMES[nextNeon]) return;
      currentNeon = nextNeon;
      try {
        localStorage.setItem(STORAGE_KEYS.neonTheme, currentNeon);
      } catch (_) {}
      syncControlButtons();
      updateToggleUI();
      setStatus(`Neona režīms: ${NEON_THEMES[currentNeon].label}.`);
    });
  });

  document.getElementById("ap-settings-btn").addEventListener("click", () => {
    const panel = document.getElementById("ap-settings-panel");
    if (!panel) return;
    panel.style.display = panel.style.display === "none" ? "block" : "none";
    syncControlButtons();
  });

  document.getElementById("ap-save-cfg").addEventListener("click", () => {
    const modelVal = (document.getElementById("ap-model-input")?.value || "").trim() || DEFAULT_MODEL;
    const keyVal = (document.getElementById("ap-key-input")?.value || "").trim();
    try {
      localStorage.setItem(STORAGE_KEYS.model, modelVal);
      if (keyVal) {
        localStorage.setItem(STORAGE_KEYS.apiKey, keyVal);
      } else {
        localStorage.removeItem(STORAGE_KEYS.apiKey);
      }
    } catch (_) {}
    lastSignature = "";
    document.getElementById("ap-settings-panel").style.display = "none";
    setStatus(`Saglabāts (${modelVal}).`);
  });

  document.getElementById("ap-reset-cfg").addEventListener("click", () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.model);
      localStorage.removeItem(STORAGE_KEYS.apiKey);
    } catch (_) {}
    lastSignature = "";
    syncControlButtons();
    setStatus(`Atiestatīts uz noklusēto (${DEFAULT_MODEL}).`);
  });

  syncControlButtons();
  updateStats();
  updateToggleUI();
}

function norm(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-zāčēģīķļņšūž0-9'\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isVisible(el) {
  if (!el || el.disabled) return false;
  const cs = getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function getDescriptor(el) {
  return norm(
    [
      el.innerText,
      el.value,
      el.getAttribute("aria-label"),
      el.getAttribute("title"),
      el.className
    ]
      .filter(Boolean)
      .join(" ")
  );
}

function findAudioUrl() {
  const audioEl = document.querySelector("audio[src], audio source[src]");
  if (audioEl) {
    const src = audioEl.getAttribute("src") || audioEl.src;
    if (src) return new URL(src, location.href).href;
  }
  const audioTag = document.querySelector("audio");
  if (audioTag && audioTag.currentSrc) {
    return new URL(audioTag.currentSrc, location.href).href;
  }
  const mediaLink = Array.from(document.querySelectorAll("a[href], [data-src], [data-audio]")).find(
    (el) => {
      const raw =
        el.getAttribute("href") || el.getAttribute("data-src") || el.getAttribute("data-audio") || "";
      return /\.(mp3|ogg|wav|m4a|webm)(\?|$)/i.test(raw);
    }
  );
  if (mediaLink) {
    const raw =
      mediaLink.getAttribute("href") ||
      mediaLink.getAttribute("data-src") ||
      mediaLink.getAttribute("data-audio");
    return new URL(raw, location.href).href;
  }
  return null;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Neizdevās nolasīt audio failu."));
    reader.readAsDataURL(blob);
  });
}

async function fetchAudioInlineData(audioUrl) {
  if (!audioUrl) return null;
  try {
    const res = await fetch(audioUrl, { credentials: "include" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob || blob.size === 0 || blob.size > 6 * 1024 * 1024) return null;
    const mimeType = (blob.type || "").split(";")[0] || "audio/mpeg";
    const base64 = await blobToBase64(blob);
    return { inlineData: { mimeType, data: base64 } };
  } catch (_) {
    return null;
  }
}

function getExerciseData() {
  const main = document.querySelector("main, form, .content, #content") || document.body;
  const selects = Array.from(document.querySelectorAll("select")).slice(0, 25);
  const selectHints = selects.map((sel, idx) => {
    const opts = Array.from(sel.options)
      .map((o) => (o.textContent || "").trim())
      .filter((t) => t && !/^-+$|^izvēl/i.test(t));
    return `Dropdown #${idx + 1}: [${opts.join(" | ")}]`;
  });

  const inputs = Array.from(
    document.querySelectorAll('input[type="text"], input[type="number"], input:not([type]), textarea')
  ).filter((el) => !el.closest("#autopilot-widget") && !el.disabled && !el.readOnly && isVisible(el));

  const choiceLabels = Array.from(
    document.querySelectorAll('input[type="checkbox"], input[type="radio"]')
  )
    .filter((el) => !el.closest("#autopilot-widget") && !el.disabled)
    .map((el) => {
      const row = el.closest("label, li, tr, div") || el.parentElement;
      const lbl =
        el.closest("label") ||
        (el.id ? document.querySelector(`label[for="${el.id}"]`) : null) ||
        row;
      return (lbl?.innerText || row?.innerText || "").trim();
    })
    .filter(Boolean);

  const audioUrl = findAudioUrl();
  const baseText = (main.innerText || document.body.innerText || "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const fieldSummary = [
    inputs.length ? `Teksta lauku skaits: ${inputs.length}` : "",
    choiceLabels.length ? `Izvēles varianti: [${choiceLabels.slice(0, 20).join(" | ")}]` : "",
    selectHints.length ? selectHints.join("\n") : "",
    audioUrl ? "[Ir pievienots audio ieraksts — noklausies un aizpildi uzdevumu]" : ""
  ]
    .filter(Boolean)
    .join("\n");

  const fullText = `${baseText}\n\n${fieldSummary}`.trim();
  return { text: fullText.slice(0, 2600), audioUrl };
}

function triggerInputEvents(el, value) {
  const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  el.focus();
  if (nativeSetter) {
    nativeSetter.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.blur();
}

function applySelects(lines) {
  const selects = Array.from(document.querySelectorAll("select")).filter(
    (s) => !s.closest("#autopilot-widget") && !s.disabled && isVisible(s)
  );
  if (!selects.length) return { note: null, applied: 0, total: 0 };

  let applied = 0;
  selects.forEach((sel, idx) => {
    const cand = norm(lines[idx] || lines[0] || "");
    const opt = Array.from(sel.options).find((o) => {
      const t = norm(o.textContent);
      return (
        t &&
        o.value &&
        !t.startsWith("izvelet") &&
        (t === cand ||
          (t.length > 1 && cand.includes(t)) ||
          (cand.length > 1 && t.includes(cand)))
      );
    });
    if (opt) {
      if (sel.value !== opt.value) {
        sel.value = opt.value;
        sel.dispatchEvent(new Event("input", { bubbles: true }));
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      }
      applied++;
    }
  });

  return { note: `Saraksti: ${applied}/${selects.length}`, applied, total: selects.length };
}

function applyChoices(lines) {
  const choices = Array.from(
    document.querySelectorAll('input[type="checkbox"], input[type="radio"]')
  ).filter((el) => !el.closest("#autopilot-widget") && !el.disabled);
  if (!choices.length) return { note: null, applied: 0, total: 0 };

  let applied = 0;
  for (const input of choices) {
    const row = input.closest("label, li, tr, div") || input.parentElement;
    const label =
      input.closest("label") ||
      (input.id ? document.querySelector(`label[for="${input.id}"]`) : null) ||
      row;
    const optionText = norm(label?.innerText || row?.innerText || "");
    if (!optionText || optionText.length < 1) continue;

    const match = lines.some((line) => {
      const nLine = norm(line);
      return (
        nLine &&
        (optionText === nLine || optionText.includes(nLine) || nLine.includes(optionText))
      );
    });

    if (match && !input.checked) {
      (label || input).click();
      applied++;
    }
  }

  return { note: `Rūtiņas/izvēles: ${applied}/${choices.length}`, applied, total: choices.length };
}

function applyTextInputs(lines) {
  const inputs = Array.from(
    document.querySelectorAll('input[type="text"], input[type="number"], input:not([type]), textarea')
  ).filter((el) => !el.closest("#autopilot-widget") && !el.disabled && !el.readOnly && isVisible(el));
  if (!inputs.length) return { note: null, applied: 0, total: 0 };

  let applied = 0;
  inputs.forEach((input, idx) => {
    const raw = lines[idx] || lines[0] || "";
    const cleaned = raw
      .replace(/^(atbilde|rezultāts|rezultats|lauks\s*\d*|jautājums\s*\d*)\s*[:\-–]\s*/i, "")
      .trim();
    if (cleaned) {
      triggerInputEvents(input, cleaned);
      applied++;
    }
  });

  return { note: `Teksta lauki: ${applied}/${inputs.length}`, applied, total: inputs.length };
}

function applyAnswers(answerText) {
  const lines = String(answerText || "")
    .split("\n")
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter(Boolean);

  const sel = applySelects(lines);
  const ch = applyChoices(lines);
  const txt = applyTextInputs(lines);
  const notes = [sel.note, ch.note, txt.note].filter(Boolean);
  const totalControls = sel.total + ch.total + txt.total;
  const anyApplied = sel.applied > 0 || ch.applied > 0 || txt.applied > 0;

  return {
    status: notes.length ? `[${notes.join(" | ")}]` : "[Nav atrasti aizpildāmi lauki]",
    anyApplied,
    totalControls
  };
}

function clickSubmit() {
  const btn = Array.from(
    document.querySelectorAll(
      'button, input[type="submit"], input[type="button"], a.btn, [role="button"]'
    )
  ).find((el) => {
    if (!el || el.closest("#autopilot-widget") || !isVisible(el)) return false;
    const d = getDescriptor(el);
    return (
      d.includes("iesniegt") ||
      d.includes("parbaudit") ||
      d.includes("pārbaudīt") ||
      d.includes("atbild") ||
      d.includes("submit")
    );
  });
  if (btn) {
    btn.click();
    return true;
  }
  return false;
}

function isSubmitOrRetryEl(el) {
  const d = getDescriptor(el);
  return (
    d.includes("iesniegt") ||
    d.includes("parbaudit") ||
    d.includes("pārbaudīt") ||
    d.includes("atkartot") ||
    d.includes("atkārtot") ||
    d.includes("velreiz") ||
    d.includes("vēlreiz") ||
    d.includes("submit") ||
    d.includes("retry")
  );
}

function findNextElement() {
  const all = Array.from(
    document.querySelectorAll('a[href], button, input[type="button"], [role="button"]')
  ).filter((el) => !el.closest("#autopilot-widget") && isVisible(el));

  const byText = all.find((el) => {
    if (isSubmitOrRetryEl(el)) return false;
    const d = getDescriptor(el);
    return (
      d.includes("nakam") ||
      d.includes("nākam") ||
      d.includes("talak") ||
      d.includes("tālāk") ||
      d.includes("turpin") ||
      d.includes("next") ||
      d.includes("limen") ||
      d.includes("līmen")
    );
  });
  if (byText) return byText;

  const byArrowButton = all.find((el) => {
    if (isSubmitOrRetryEl(el)) return false;
    if (el.closest("nav, header, footer, .breadcrumb")) return false;
    const txt = (el.innerText || "").trim();
    const cls = String(el.className || "").toLowerCase();
    const hasArrow =
      txt === ">" ||
      txt === "›" ||
      txt === "→" ||
      txt === "»" ||
      txt.includes("→") ||
      Boolean(el.querySelector('[class*="right"], [class*="next"], [class*="arrow"]'));
    const nextClass =
      cls.includes("next") || cls.includes("forward") || cls.includes("arrow-right");
    return (hasArrow || nextClass) && el.tagName === "BUTTON";
  });
  return byArrowButton || null;
}

function triggerNextAction(el) {
  if (!el) return;
  const rawHref = el.getAttribute("href");
  const href = typeof rawHref === "string" ? rawHref.trim() : "";

  try {
    el.click();
  } catch (_) {}

  if (href && href !== "#" && !href.toLowerCase().startsWith("javascript:")) {
    setTimeout(() => {
      try {
        const targetUrl = new URL(href, location.href).href;
        if (targetUrl !== location.href) {
          location.href = targetUrl;
        }
      } catch (_) {}
    }, 400);
  }
}

function waitAndGoNext(baseText, maxAttempts = 18) {
  let attempts = 0;
  clearInterval(window.__apNextPoll);
  const { nextPollInterval, scheduleDelay } = getPaceSettings();

  window.__apNextPoll = setInterval(() => {
    if (!autoEnabled) {
      clearInterval(window.__apNextPoll);
      return;
    }

    attempts++;
    const nextEl = findNextElement();
    if (nextEl) {
      clearInterval(window.__apNextPoll);
      const label = (
        nextEl.innerText ||
        nextEl.getAttribute("title") ||
        nextEl.getAttribute("aria-label") ||
        "Tālāk"
      ).trim();
      lastSignature = "";
      isRunning = false;
      setStatus(`${baseText}\n\n[Eju tālāk: "${label}"]`, "NEXT");
      triggerNextAction(nextEl);
      scheduleRun(scheduleDelay + 400);
      return;
    }

    if (attempts >= maxAttempts) {
      clearInterval(window.__apNextPoll);
      setStatus(`${baseText}\n\n[Nākamā poga/līmenis nav atrasts]`, "DONE");
    }
  }, nextPollInterval);
}

async function solveExercise(taskText, audioUrl) {
  const apiKey = getActiveApiKey();
  const model = getActiveModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const instruction =
    "Atbildi īsi un precīzi latviešu valodā. Ja ir audio ieraksts, vispirms uzklausīto saturu izmanto atbildē. Norādi katra jautājuma/lauka pareizo atbildi pa rindām bez liekiem paskaidrojumiem.\n\n" +
    taskText;

  const parts = [{ text: instruction }];
  const audioPart = await fetchAudioInlineData(audioUrl);
  if (audioPart) {
    parts.push(audioPart);
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      generationConfig: { temperature: 0.1 },
      contents: [{ parts }]
    })
  });

  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error?.message || `HTTP ${res.status}`);
  }
  return (data.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
}

async function runAutopilot() {
  ensureWidget();
  if (!autoEnabled || isRunning) return;

  const { text, audioUrl } = getExerciseData();
  if (!text || text.length < 20) {
    setStatus("Gaidu uzdevumu...", "GAIDA");
    return;
  }

  const sig = `${location.href}|${audioUrl || ""}|${text.slice(0, 500)}`;
  if (sig === lastSignature) return;

  isRunning = true;
  lastSignature = sig;
  stopObserver();
  setStatus(audioUrl ? "Klausos audio un rēķinu..." : "Rēķinu...", "RUN");

  try {
    const answer = await solveExercise(text, audioUrl);
    if (!autoEnabled) return;

    const { status, anyApplied, totalControls } = applyAnswers(answer);
    if (anyApplied) {
      solvedCount++;
      updateStats();
    }

    const baseDisplay = `${answer || "Nav atbildes."}\n\n${status}`;
    setStatus(baseDisplay, anyApplied ? "AIZPILDĪTS" : "GATAVS");

    if (anyApplied || totalControls > 0) {
      if (!autoSubmitEnabled) {
        setStatus(`${baseDisplay}\n\n[Auto-iesniegt izslēgts — pārbaudi pats]`, "PAUZE");
        return;
      }

      clearTimeout(window.__apSubmitTimer);
      window.__apSubmitTimer = setTimeout(() => {
        if (!autoEnabled) return;
        const submitted = clickSubmit();
        setStatus(
          `${baseDisplay} -> ${submitted ? "Iesniegts, gaidu nākamo..." : "Nav iesniegšanas pogas, meklēju tālāk..."}`,
          "IESNIEGTS"
        );
        clearTimeout(window.__apPostSubmitTimer);
        window.__apPostSubmitTimer = setTimeout(() => {
          if (!autoEnabled) return;
          waitAndGoNext(baseDisplay);
        }, submitted ? 900 : 400);
      }, 500);
    } else {
      waitAndGoNext(baseDisplay);
    }
  } catch (err) {
    lastSignature = "";
    if (autoEnabled) setStatus("Kļūda: " + err.message, "KĻŪDA");
  } finally {
    isRunning = false;
    if (autoEnabled) startObserver();
  }
}

function scheduleRun(delay = 1200) {
  clearTimeout(window.__apScheduleTimer);
  if (!autoEnabled) return;
  window.__apScheduleTimer = setTimeout(() => {
    ensureWidget();
    if (autoEnabled) runAutopilot();
  }, delay);
}

function init() {
  ensureWidget();
  if (autoEnabled) {
    startObserver();
    scheduleRun(500);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}