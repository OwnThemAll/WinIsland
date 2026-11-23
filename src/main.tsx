import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import WeatherEffectsOverlay from "./WeatherEffectsOverlay";
import "./styles.css";

const isWeatherOverlay = new URLSearchParams(window.location.search).get("overlay") === "1";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {isWeatherOverlay ? <WeatherEffectsOverlay /> : <App />}
  </React.StrictMode>
);
