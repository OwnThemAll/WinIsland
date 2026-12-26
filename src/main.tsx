import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import WeatherEffectsOverlay from "./WeatherEffectsOverlay";
import "./styles.css";

const params = new URLSearchParams(window.location.search);
const isWeatherOverlay = params.get("overlay") === "1";
const isCompanionWindow = params.get("companion") === "1";
const isAiBrowserToolbar = params.get("aiBrowserToolbar") === "1";
const isDesktopOverlay = isWeatherOverlay || isCompanionWindow || isAiBrowserToolbar;

// Full-screen transparent windows must never display the opaque startup splash.
// The splash belongs only to the compact main island; on desktop overlay windows
// it would cover the weather particles, the companion, or the AI browser toolbar before they become visible.
if (isDesktopOverlay) {
  document.getElementById("boot-screen")?.remove();
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {isWeatherOverlay ? <WeatherEffectsOverlay /> : <App />}
  </React.StrictMode>
);

if (!isDesktopOverlay) {
  requestAnimationFrame(() => {
    const bootScreen = document.getElementById("boot-screen");
    if (!bootScreen) return;
    window.setTimeout(() => {
      bootScreen.classList.add("boot-screen-hidden");
      window.setTimeout(() => bootScreen.remove(), 260);
    }, 850);
  });
}
