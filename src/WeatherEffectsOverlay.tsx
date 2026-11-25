import { useEffect, useState, type CSSProperties } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";

type EffectKind = "rain" | "autumn" | "snow" | "sakura";
type EffectConfig = { effect: EffectKind; density: number; speed: number; wind: number };

function readConfig(): EffectConfig {
  const params = new URLSearchParams(window.location.search);
  const effect = params.get("effect");
  const density = Number(params.get("density"));
  const speed = Number(params.get("speed"));
  const wind = Number(params.get("wind"));
  return {
    effect: effect === "autumn" || effect === "snow" || effect === "sakura" ? effect : "rain",
    density: Number.isFinite(density) ? Math.max(12, Math.min(240, Math.round(density))) : 48,
    speed: Number.isFinite(speed) ? Math.max(0.4, Math.min(2.5, speed)) : 1,
    wind: Number.isFinite(wind) ? Math.max(0, Math.min(100, wind)) : 35
  };
}

export default function WeatherEffectsOverlay() {
  const [config, setConfig] = useState<EffectConfig>(readConfig);
  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;
    const overlayWindow = getCurrentWindow();
    const registerListenerAndShow = async () => {
      try {
        // Await registration: invoking listen() and show() side by side still
        // allows the first native update to arrive before the listener exists.
        const stop = await listen<Partial<EffectConfig>>("winisland-effects-update", event => {
          const detail = event.payload;
          if (!detail || !["rain", "autumn", "snow", "sakura"].includes(String(detail.effect))) return;
          setConfig(current => ({
            effect: detail.effect as EffectKind,
            density: Number.isFinite(detail.density) ? Math.max(12, Math.min(240, Math.round(Number(detail.density)))) : current.density,
            speed: Number.isFinite(detail.speed) ? Math.max(0.4, Math.min(2.5, Number(detail.speed))) : current.speed,
            wind: Number.isFinite(detail.wind) ? Math.max(0, Math.min(100, Number(detail.wind))) : current.wind
          }));
        });
        if (!active) {
          stop();
          return;
        }
        unlisten = stop;
        // The native window is created hidden. Do not wait for requestAnimationFrame:
        // hidden WebViews may throttle animation frames before they are shown.
        await overlayWindow.show();
      } catch {
        // The overlay can still render its initial query-string configuration.
      }
    };
    void registerListenerAndShow();
    return () => {
      active = false;
      unlisten?.();
    };
  }, []);
  const wind = ((config.wind - 50) * 0.3).toFixed(2) + "vw";
  return (
    <main className={"weather-overlay-page weather-overlay weather-" + config.effect}
      style={{ "--weather-wind": wind } as CSSProperties} aria-hidden="true">
      {Array.from({ length: config.density }, (_, index) => {
        const baseDuration = config.effect === "rain" ? 1.3 + (index % 5) * 0.22 : 5.5 + (index % 7) * 0.8;
        return <span key={index} style={{ left: ((index * 37) % 101) + "%", animationDelay: (-((index * 7) % 31) / 10) + "s", animationDuration: (baseDuration / config.speed) + "s" }}/>;
      })}
    </main>
  );
}
