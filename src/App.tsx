import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { readText, writeText } from "@tauri-apps/plugin-clipboard-manager";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { emitTo, listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";
import { disable as disableAutostart, enable as enableAutostart, isEnabled as isAutostartEnabled } from "@tauri-apps/plugin-autostart";
import { LogicalSize, PhysicalPosition } from "@tauri-apps/api/dpi";
import {
  Battery, Bell, Bluetooth, Check, ChevronDown, Clipboard, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Copy,
  Image as ImageIcon, MessageCircle, Mic, Moon, Music2, Pause, Play,
  Power, RotateCcw, Settings2, SkipBack, SkipForward, Sun,
  Wifi, X, StickyNote, Grip, Trash2, Plus, ExternalLink, Volume2, Pin, Crop, Monitor, QrCode
} from "lucide-react";

type MediaSession = { available: boolean; title: string; artist: string; album: string; appId: string; playbackState: string; thumbnail: string | null; positionSeconds: number; durationSeconds: number; positionUpdatedAtUnixMs: number };
type AccentColor = "violet" | "blue" | "teal" | "rose";
type ThemeId = "dark" | "light" | "winter" | "autumn" | "christmas" | "custom";
type TabId = "home" | "clipboard" | "chat" | "identify" | "notes" | "weather" | "system" | "appearance";
type Shortcut = { id: string; title: string; url: string; avatar?: string };
type WeatherEffect = "none" | "rain" | "autumn" | "snow" | "sakura";
type Preferences = { clock24Hour: boolean; expandOnHover: boolean; accentColor: AccentColor; wallpaper: string; wallpaperName: string; launchAtStartup: boolean; theme: ThemeId; snowEnabled: boolean; glass: boolean; blur: number; customAccent: string; customSurface: string; customBackground: string; customText: string; islandScale: number; pinned: boolean; weatherEffect: WeatherEffect; weatherDensity: number; weatherSpeed: number; weatherWind: number; trackCoverBackground: boolean; showCompanion: boolean; companionColor: string; fullscreenCompanion: boolean; companionSize: number; liquid: boolean };
type ChatMessage = { role: "user" | "assistant"; text: string };
type ScreenCapture = { dataUrl: string; width: number; height: number };
type ScreenshotMode = "full" | "region" | "qr";
type CaptureSelection = { x: number; y: number; width: number; height: number };
type RecognizedTrack = { found: boolean; title: string | null; artist: string | null; album: string | null; songLink: string | null; spotifyUrl: string | null; appleMusicUrl: string | null };
type CompanionMonitorBounds = { left: number; top: number; right: number; bottom: number; scaleFactor: number };

function audioBufferToWav16k(audio: AudioBuffer): Uint8Array {
  const targetRate = 16000;
  const sampleCount = Math.floor(audio.duration * targetRate);
  const left = audio.getChannelData(0);
  const right = audio.numberOfChannels > 1 ? audio.getChannelData(1) : left;
  const samples = new Int16Array(sampleCount);
  const ratio = audio.sampleRate / targetRate;

  for (let i = 0; i < sampleCount; i++) {
    const source = i * ratio;
    const index = Math.min(Math.floor(source), left.length - 1);
    const nextIndex = Math.min(index + 1, left.length - 1);
    const fraction = source - index;
    const l = left[index] + (left[nextIndex] - left[index]) * fraction;
    const r = right[index] + (right[nextIndex] - right[index]) * fraction;
    const mono = Math.max(-1, Math.min(1, (l + r) / 2));
    samples[i] = mono < 0 ? mono * 0x8000 : mono * 0x7fff;
  }

  const buffer = new ArrayBuffer(44 + samples.byteLength);
  const view = new DataView(buffer);
  const writeAscii = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + samples.byteLength, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, samples.byteLength, true);
  new Int16Array(buffer, 44).set(samples);
  return new Uint8Array(buffer);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}
const EMPTY_MEDIA: MediaSession = { available: false, title: "", artist: "", album: "", appId: "", playbackState: "Unavailable", thumbnail: null, positionSeconds: 0, durationSeconds: 0, positionUpdatedAtUnixMs: 0 };
const DEFAULT_PREFS: Preferences = { clock24Hour: true, expandOnHover: true, accentColor: "violet", wallpaper: "", wallpaperName: "", launchAtStartup: false, theme: "dark", snowEnabled: true, glass: true, blur: 24, customAccent: "#a78bfa", customSurface: "#292633", customBackground: "#111018", customText: "#f6f5fa", islandScale: 0.56, pinned: false, weatherEffect: "none", weatherDensity: 48, weatherSpeed: 1, weatherWind: 35, trackCoverBackground: false, showCompanion: true, companionColor: "#d88b4f", fullscreenCompanion: false, companionSize: 176, liquid: false };
function readStored(key: string): string | null {
  try { return localStorage.getItem(key); }
  catch { return null; }
}
function writeStored(key: string, value: string): boolean {
  try { localStorage.setItem(key, value); return true; }
  catch { return false; }
}
const TABS: { id: TabId; label: string; icon: typeof Music2 }[] = [
  { id: "home", label: "Медиа", icon: Music2 }, { id: "clipboard", label: "Буфер", icon: Clipboard },
  { id: "chat", label: "ИИ-чат", icon: MessageCircle }, { id: "identify", label: "Shazam", icon: Mic }, { id: "notes", label: "Блокнот", icon: StickyNote },
  { id: "weather", label: "Погода", icon: CloudSun },
  { id: "system", label: "Система", icon: Wifi }, { id: "appearance", label: "Оформление", icon: ImageIcon }
];
function readPrefs(): Preferences {
  try {
    const v = JSON.parse(readStored("winisland.preferences") || "{}") as Partial<Preferences>;
    const colors: AccentColor[] = ["violet", "blue", "teal", "rose"];
    const themes: ThemeId[] = ["dark", "light", "winter", "autumn", "christmas", "custom"];
    const storedVersion = Number(readStored("winisland.preferencesVersion") || "1");
    const migrateHoverDefault = !Number.isFinite(storedVersion) || storedVersion < 6;
    const expandOnHover = migrateHoverDefault
      ? true
      : typeof v.expandOnHover === "boolean" ? v.expandOnHover : DEFAULT_PREFS.expandOnHover;

    const prefs: Preferences = {
      ...DEFAULT_PREFS,
      ...v,
      expandOnHover,
      accentColor: colors.includes(v.accentColor as AccentColor) ? v.accentColor as AccentColor : "violet",
      theme: themes.includes(v.theme as ThemeId) ? v.theme as ThemeId : "dark",
      snowEnabled: typeof v.snowEnabled === "boolean" ? v.snowEnabled : true,
      glass: typeof v.glass === "boolean" ? v.glass : true,
      blur: typeof v.blur === "number" ? Math.max(0, Math.min(40, v.blur)) : 24,
      customAccent: typeof v.customAccent === "string" && /^#[0-9a-fA-F]{6}$/.test(v.customAccent) ? v.customAccent : "#a78bfa",
      customSurface: typeof v.customSurface === "string" && /^#[0-9a-fA-F]{6}$/.test(v.customSurface) ? v.customSurface : "#292633",
      customBackground: typeof v.customBackground === "string" && /^#[0-9a-fA-F]{6}$/.test(v.customBackground) ? v.customBackground : "#111018",
      customText: typeof v.customText === "string" && /^#[0-9a-fA-F]{6}$/.test(v.customText) ? v.customText : "#f6f5fa",
      wallpaper: typeof v.wallpaper === "string" ? v.wallpaper : "",
      islandScale: typeof v.islandScale === "number" ? Math.max(0.5, Math.min(0.72, v.islandScale)) : DEFAULT_PREFS.islandScale,
      pinned: typeof v.pinned === "boolean" ? v.pinned : false,
      weatherEffect: ["none", "rain", "autumn", "snow", "sakura"].includes(v.weatherEffect as string) ? v.weatherEffect as WeatherEffect : "none",
      showCompanion: typeof v.showCompanion === "boolean" ? v.showCompanion : true,
      companionColor: typeof v.companionColor === "string" && /^#[0-9a-fA-F]{6}$/.test(v.companionColor) ? v.companionColor : DEFAULT_PREFS.companionColor,
      liquid: typeof v.liquid === "boolean" ? v.liquid : false,
      weatherDensity: Number.isInteger(v.weatherDensity) ? Math.max(12, Math.min(240, Number(v.weatherDensity))) : 48,
      weatherSpeed: typeof v.weatherSpeed === "number" && Number.isFinite(v.weatherSpeed) ? Math.max(0.4, Math.min(2.5, v.weatherSpeed)) : 1,
      weatherWind: typeof v.weatherWind === "number" && Number.isFinite(v.weatherWind) ? Math.max(0, Math.min(100, v.weatherWind)) : 35,
      trackCoverBackground: typeof v.trackCoverBackground === "boolean" ? v.trackCoverBackground : false,
      fullscreenCompanion: typeof v.fullscreenCompanion === "boolean" ? v.fullscreenCompanion : false,
      companionSize: typeof v.companionSize === "number" && Number.isFinite(v.companionSize) ? Math.max(130, Math.min(250, Math.round(v.companionSize))) : DEFAULT_PREFS.companionSize
    };

    // Previous test builds could persist hover expansion as disabled. Re-enable it
    // once more after switching the native hit-test to matched Win32 coordinates.
    if (migrateHoverDefault) {
      writeStored("winisland.preferences", JSON.stringify({ ...v, expandOnHover: true }));
    }
    writeStored("winisland.preferencesVersion", "6");
    return prefs;
  } catch {
    writeStored("winisland.preferencesVersion", "6");
    return DEFAULT_PREFS;
  }
}
function resolveActivityName(available: boolean, appId: string, title: string, artist: string, album: string): string {
  if (!available) return "Нет активности";

  const id = appId.toLowerCase();
  const metadata = [title, artist, album].join(" ").toLowerCase();

  if (id.includes("spotify")) return "Spotify";
  if (id.includes("youtube") || /\byoutube(?:\.com|\s+music)?\b|\byoutu\.be\b/.test(metadata)) return "YouTube";
  if (id.includes("brave")) return "Brave";
  if (id.includes("msedge") || id.includes("microsoftedge")) return "Microsoft Edge";
  if (id.includes("chrome")) return "Chrome";
  if (id.includes("firefox")) return "Firefox";
  if (id.includes("vlc")) return "VLC";
  if (id.includes("music")) return "Музыка";

  const sourceName = appId.split(/[\\/!]/).pop()?.replace(/\.exe$/i, "").trim();
  return sourceName && sourceName.length <= 28 ? sourceName : "Медиаплеер";
}

function readTimerSeconds(): number {
  const stored = Number(readStored("winisland.timerSeconds"));
  return Number.isInteger(stored) && stored >= 60 && stored <= 10_800 ? stored : 300;
}
function readTimerCustomMinutes(): string {
  const stored = readStored("winisland.timerCustomMinutes");
  const minutes = Number(stored);
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 180 ? String(minutes) : "15";
}

type TimerSoundRecord = { name: string; blob: Blob };
function openTimerSoundDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("Локальное хранилище звуков недоступно"));
      return;
    }
    const request = window.indexedDB.open("winisland-local-assets", 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("assets")) database.createObjectStore("assets");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Не удалось открыть хранилище звука"));
  });
}
async function readTimerSoundAsset(): Promise<TimerSoundRecord | null> {
  const database = await openTimerSoundDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction("assets", "readonly").objectStore("assets").get("timer-complete");
      request.onsuccess = () => {
        const record = request.result as TimerSoundRecord | undefined;
        resolve(record && record.blob instanceof Blob && typeof record.name === "string" ? record : null);
      };
      request.onerror = () => reject(request.error || new Error("Не удалось прочитать звук таймера"));
    });
  } finally {
    database.close();
  }
}
async function saveTimerSoundAsset(record: TimerSoundRecord): Promise<void> {
  const database = await openTimerSoundDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction("assets", "readwrite");
      transaction.objectStore("assets").put(record, "timer-complete");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("Не удалось сохранить звук таймера"));
      transaction.onabort = () => reject(transaction.error || new Error("Сохранение звука отменено"));
    });
  } finally {
    database.close();
  }
}
async function deleteTimerSoundAsset(): Promise<void> {
  const database = await openTimerSoundDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction("assets", "readwrite");
      transaction.objectStore("assets").delete("timer-complete");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("Не удалось удалить звук таймера"));
      transaction.onabort = () => reject(transaction.error || new Error("Удаление звука отменено"));
    });
  } finally {
    database.close();
  }
}

function prefsTrackCoverUrl(value: string) { return value.replace(/"/g, "%22").replace(/\\/g, "%5C"); }
function hexToRgb(hex: string) { const value = Number.parseInt(hex.slice(1), 16); return [(value >> 16) & 255, (value >> 8) & 255, value & 255].join(","); }
function formatTime(seconds: number) {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const minutes = Math.floor(total / 60);
  const remainder = String(total % 60).padStart(2, "0");
  return minutes >= 60
    ? String(Math.floor(minutes / 60)) + ":" + String(minutes % 60).padStart(2, "0") + ":" + remainder
    : String(minutes) + ":" + remainder;
}
function weatherPresentation(code: number) {
  if (code === 0) return { label: "Ясно", icon: Sun };
  if ([1, 2].includes(code)) return { label: "Переменная облачность", icon: CloudSun };
  if (code === 3) return { label: "Пасмурно", icon: Cloud };
  if ([45, 48].includes(code)) return { label: "Туман", icon: CloudFog };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: "Морось", icon: CloudDrizzle };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: "Дождь", icon: CloudRain };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: "Снег", icon: CloudSnow };
  if ([95, 96, 99].includes(code)) return { label: "Гроза", icon: CloudLightning };
  return { label: "Погодные условия", icon: CloudSun };
}

function PixelCat({ mood, color }: { mood: string; color: string }) {
  return <svg className={"pixel-cat mood-" + mood} style={{ "--cat-color": color } as CSSProperties} viewBox="0 0 32 32" role="img" aria-label="Пиксельный кот-компаньон" shapeRendering="crispEdges">
    <rect x="4" y="8" width="24" height="19" fill="var(--cat-color)"/>
    <rect x="5" y="5" width="7" height="8" fill="var(--cat-color)"/><rect x="20" y="5" width="7" height="8" fill="var(--cat-color)"/>
    <rect x="7" y="7" width="3" height="4" fill="#f4b5b0"/><rect x="22" y="7" width="3" height="4" fill="#f4b5b0"/>
    <rect x="7" y="12" width="18" height="12" fill="color-mix(in srgb, var(--cat-color) 72%, white)"/>
    <rect x="10" y="15" width="3" height="3" fill="#302331"/><rect x="20" y="15" width="3" height="3" fill="#302331"/>
    <rect x="15" y="19" width="3" height="2" fill="#a95369"/>
    <rect x="11" y="21" width="4" height="2" fill="#fff0d8"/><rect x="17" y="21" width="4" height="2" fill="#fff0d8"/>
    <rect x="7" y="25" width="6" height="4" fill="color-mix(in srgb, var(--cat-color) 72%, white)"/><rect x="19" y="25" width="6" height="4" fill="color-mix(in srgb, var(--cat-color) 72%, white)"/>
    <rect x="2" y="22" width="4" height="3" fill="var(--cat-color)"/><rect x="0" y="19" width="3" height="4" fill="var(--cat-color)"/>
    <rect x="8" y="13" width="2" height="2" fill="#fff4dc"/><rect x="21" y="13" width="2" height="2" fill="#fff4dc"/>
  </svg>;
}


function FullscreenCatOverlay() {
  const params = new URLSearchParams(window.location.search);
  const rawSize = Number(params.get("size"));
  const [size, setSize] = useState(Number.isFinite(rawSize) ? Math.max(130, Math.min(250, Math.round(rawSize))) : 176);
  const initialColor = params.get("color") || "#d88b4f";
  const [color, setColor] = useState(/^#[0-9a-fA-F]{6}$/.test(initialColor) ? initialColor : "#d88b4f");
  const [mood, setMood] = useState<"walk" | "idle" | "drag">("idle");
  const [direction, setDirection] = useState(1);
  const [monitorError, setMonitorError] = useState("");
  const windowHandle = useMemo(() => getCurrentWindow(), []);
  const positionRef = useRef({ x: 0, y: 0 });
  const boundsRef = useRef({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, scale: 1 });
  const targetRef = useRef<{ x: number; y: number } | null>(null);
  const draggingRef = useRef(false);
  const directionRef = useRef(1);
  const dragStartRef = useRef<{ pointerX: number; pointerY: number; originX: number; originY: number } | null>(null);
  const pauseUntilRef = useRef(0);

  useEffect(() => {
    let active = true;
    let animationFrame = 0;
    let lastFrame = 0;
    let lastNativeMove = 0;
    const catWidth = size;
    const catHeight = size * (140 / 180);
    const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

    const readBounds = async () => {
      let lastError: unknown = null;
      // The companion WebView can mount a fraction before the main window has
      // finished showing. Retry instead of leaving the cat stranded at (0, 0).
      for (let attempt = 0; attempt < 12; attempt++) {
        try {
          const monitor = await invoke<CompanionMonitorBounds>("get_companion_monitor_bounds");
          const scale = monitor.scaleFactor || 1;
          const width = (monitor.right - monitor.left) / scale;
          const height = (monitor.bottom - monitor.top) / scale;
          if (width <= 0 || height <= 0) throw new Error("Размер монитора ещё не определён.");
          boundsRef.current = { ...monitor, width, height, scale };
          return;
        } catch (error) {
          lastError = error;
          if (!active) throw error;
          await new Promise(resolve => window.setTimeout(resolve, 120));
        }
      }
      throw lastError instanceof Error ? lastError : new Error("Не удалось определить монитор для котика.");
    };

    const clampPosition = (x: number, y: number) => {
      const bounds = boundsRef.current;
      return {
        x: clamp(x, 6, Math.max(6, bounds.width - catWidth - 6)),
        y: clamp(y, 6, Math.max(6, bounds.height - catHeight - 6))
      };
    };
    const positionNativeWindow = (position: { x: number; y: number }) => {
      const bounds = boundsRef.current;
      return windowHandle.setPosition(new PhysicalPosition(
        Math.round(bounds.left + position.x * bounds.scale),
        Math.round(bounds.top + position.y * bounds.scale)
      ));
    };
    const chooseTarget = () => {
      const bounds = boundsRef.current;
      const maxX = Math.max(12, bounds.width - catWidth - 12);
      const maxY = Math.max(12, bounds.height - catHeight - 12);
      targetRef.current = {
        x: 12 + Math.random() * Math.max(1, maxX - 12),
        y: 12 + Math.random() * Math.max(1, maxY - 12)
      };
    };
    const tick = (timestamp: number) => {
      if (!active) return;
      const bounds = boundsRef.current;
      const elapsed = lastFrame ? Math.min(0.06, (timestamp - lastFrame) / 1000) : 0.016;
      lastFrame = timestamp;

      if (!draggingRef.current && bounds.width > 0 && bounds.height > 0) {
        if (timestamp < pauseUntilRef.current) {
          setMood("idle");
        } else {
          if (!targetRef.current) chooseTarget();
          const target = targetRef.current!;
          const current = positionRef.current;
          const dx = target.x - current.x;
          const dy = target.y - current.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 3) {
            targetRef.current = null;
            pauseUntilRef.current = timestamp + 900 + Math.random() * 1700;
            setMood("idle");
          } else {
            const step = Math.min(distance, 64 * elapsed);
            const next = clampPosition(
              current.x + dx / distance * step,
              current.y + dy / distance * step
            );
            positionRef.current = next;
            const nextDirection = dx < 0 ? -1 : 1;
            if (nextDirection !== directionRef.current) {
              directionRef.current = nextDirection;
              setDirection(nextDirection);
            }
            setMood("walk");
            if (timestamp - lastNativeMove >= 45) {
              lastNativeMove = timestamp;
              void positionNativeWindow(next).catch(() => {});
            }
          }
        }
      }
      animationFrame = window.requestAnimationFrame(tick);
    };

    const initialise = async () => {
      try {
        await readBounds();
        if (!active) return;
        const bounds = boundsRef.current;
        let saved: { x?: number; y?: number } | null = null;
        try { saved = JSON.parse(readStored("winisland.companionPosition") || "null"); }
        catch { saved = null; }
        const defaultX = bounds.width - catWidth - 34;
        const defaultY = bounds.height - catHeight - 74;
        const initial = clampPosition(
          typeof saved?.x === "number" && Number.isFinite(saved.x) ? (saved.x - bounds.left) / bounds.scale : defaultX,
          typeof saved?.y === "number" && Number.isFinite(saved.y) ? (saved.y - bounds.top) / bounds.scale : defaultY
        );
        positionRef.current = initial;
        await windowHandle.setSize(new LogicalSize(catWidth, catHeight));
        await positionNativeWindow(initial);
        if (!active) return;
        setMonitorError("");
        chooseTarget();
        animationFrame = window.requestAnimationFrame(tick);
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : String(error);
        setMonitorError(message.slice(0, 140));
        void emitTo("main", "winisland-companion-error", { message }).catch(() => {});
      }
    };
    void initialise();

    return () => {
      active = false;
      window.cancelAnimationFrame(animationFrame);
    };
  }, [size, windowHandle]);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;
    void listen<{ size?: number; color?: string }>("winisland-companion-update", event => {
      if (!active) return;
      const nextSize = event.payload?.size;
      const nextColor = event.payload?.color;
      if (typeof nextSize === "number" && Number.isFinite(nextSize)) setSize(Math.max(130, Math.min(250, Math.round(nextSize))));
      if (typeof nextColor === "string" && /^#[0-9a-fA-F]{6}$/.test(nextColor)) setColor(nextColor);
    }).then(dispose => {
      if (active) unlisten = dispose;
      else dispose();
    }).catch(() => {});
    return () => { active = false; unlisten?.(); };
  }, []);

  useEffect(() => {
    const root = document.getElementById("root");
    document.documentElement.style.minWidth = "0";
    document.documentElement.style.height = "100%";
    document.body.style.minWidth = "0";
    document.body.style.height = "100%";
    if (root) { root.style.minWidth = "0"; root.style.height = "100%"; }
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !boundsRef.current.width) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    targetRef.current = null;
    dragStartRef.current = {
      pointerX: event.screenX,
      pointerY: event.screenY,
      originX: positionRef.current.x,
      originY: positionRef.current.y
    };
    setMood("drag");
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const start = dragStartRef.current;
    if (!draggingRef.current || !start) return;
    const bounds = boundsRef.current;
    const next = {
      x: Math.min(Math.max(start.originX + event.screenX - start.pointerX, 6), Math.max(6, bounds.width - size - 6)),
      y: Math.min(Math.max(start.originY + event.screenY - start.pointerY, 6), Math.max(6, bounds.height - size * (140 / 180) - 6))
    };
    positionRef.current = next;
    void windowHandle.setPosition(new PhysicalPosition(
      Math.round(bounds.left + next.x * bounds.scale),
      Math.round(bounds.top + next.y * bounds.scale)
    )).catch(() => {});
  };
  const onPointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    dragStartRef.current = null;
    const bounds = boundsRef.current;
    writeStored("winisland.companionPosition", JSON.stringify({
      x: Math.round(bounds.left + positionRef.current.x * bounds.scale),
      y: Math.round(bounds.top + positionRef.current.y * bounds.scale)
    }));
    pauseUntilRef.current = performance.now() + 700;
    targetRef.current = null;
    setMood("idle");
  };

  return <main
    className="companion-overlay-shell"
    aria-label="Большой котик на рабочем столе"
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    onPointerCancel={onPointerUp}
  >
    <div
      className={"companion-pet-hitbox pet-mood-" + mood}
      style={{
        "--companion-size": size + "px",
        "--companion-color": color,
        "--pet-direction": direction
      } as CSSProperties}
      aria-hidden="true"
    >
      <svg className="companion-pet-svg" viewBox="0 0 180 140" role="img" aria-label="Большой гуляющий котик">
        <path className="pet-tail" d="M48 99 C21 102 13 83 21 66 C25 57 33 54 41 56" fill="none" stroke="var(--companion-color)" strokeWidth="13" strokeLinecap="round"/>
        <path d="M48 99 C21 102 13 83 21 66" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="3" strokeLinecap="round"/>
        <g className="pet-legs">
          <path className="pet-leg pet-leg-back" d="M65 103 L61 124 Q60 130 69 130 L83 130 Q88 128 83 123 L78 103" fill="var(--companion-color)"/>
          <path className="pet-leg pet-leg-front" d="M112 103 L113 124 Q113 131 121 131 L136 131 Q142 128 136 123 L128 102" fill="var(--companion-color)"/>
          <path d="M62 124 Q70 128 84 125 M114 124 Q124 128 138 125" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="3" strokeLinecap="round"/>
        </g>
        <g className="pet-body">
          <ellipse cx="88" cy="94" rx="43" ry="31" fill="var(--companion-color)"/>
          <ellipse cx="86" cy="99" rx="24" ry="20" fill="rgba(255,241,222,.42)"/>
          <path d="M55 80 Q68 66 79 74 M95 72 Q110 68 123 82" fill="none" stroke="rgba(70,43,35,.28)" strokeWidth="5" strokeLinecap="round"/>
          <path d="M47 88 Q40 93 43 103 M50 96 Q46 104 51 110" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="3" strokeLinecap="round"/>
        </g>
        <g className="pet-head">
          <path d="M63 44 L57 13 Q56 7 62 12 L84 29 Q101 22 119 30 L137 12 Q142 8 141 17 L136 48" fill="var(--companion-color)" stroke="rgba(45,28,30,.24)" strokeWidth="3" strokeLinejoin="round"/>
          <path d="M67 36 L64 20 L78 31 Z M126 34 L137 19 L133 39 Z" fill="#f3a5a4"/>
          <ellipse cx="100" cy="52" rx="40" ry="34" fill="var(--companion-color)"/>
          <ellipse cx="101" cy="65" rx="24" ry="17" fill="#fff0df"/>
          <ellipse cx="85" cy="51" rx="5" ry="7" fill="#302331"/>
          <ellipse cx="116" cy="51" rx="5" ry="7" fill="#302331"/>
          <circle cx="87" cy="49" r="1.8" fill="#fff"/>
          <circle cx="118" cy="49" r="1.8" fill="#fff"/>
          <path d="M96 62 Q101 57 106 62 Q103 68 101 68 Z" fill="#c76e82"/>
          <path d="M101 68 Q97 73 93 70 M101 68 Q105 73 109 70" fill="none" stroke="#75505a" strokeWidth="2" strokeLinecap="round"/>
          <path d="M76 65 L57 61 M77 71 L57 74 M124 65 L145 61 M124 71 L145 74" stroke="#fff0df" strokeWidth="2" strokeLinecap="round"/>
          <path d="M80 35 Q88 29 94 32 M109 32 Q118 28 126 36" fill="none" stroke="rgba(255,255,255,.32)" strokeWidth="3" strokeLinecap="round"/>
        </g>
        <path className="pet-collar" d="M73 80 Q99 91 127 78 L132 86 Q102 104 68 89 Z" fill="#8d75d5"/>
        <circle cx="101" cy="91" r="5" fill="#f5d477" stroke="#8d75d5" strokeWidth="2"/>
        <path d="M153 28 Q158 20 163 28 M158 23 L163 18" fill="none" stroke="rgba(255,255,255,.8)" strokeWidth="3" strokeLinecap="round"/>
      </svg>
    </div>
    {monitorError && <span className="companion-overlay-error">{monitorError}</span>}
  </main>;
}

const CHATGPT_URL = "https://chatgpt.com/";

const AI_PROVIDER_CARDS = [
  { id: "qwen", name: "Qwen", note: "Требование сервиса: 18+", accessible: false },
  { id: "deepseek", name: "DeepSeek", note: "Несовершеннолетним — только с согласием законного представителя", accessible: false },
  { id: "chatgpt", name: "ChatGPT", note: "До 18 лет требуется разрешение родителя или опекуна", accessible: true },
  { id: "claude", name: "Claude", note: "Требование сервиса: 18+", accessible: false },
  { id: "gemini", name: "Gemini", note: "В Польше самостоятельный Google-аккаунт доступен с 16 лет", accessible: false }
] as const;

function AiProviderMark({ provider }: { provider: string }) {
  const mark = provider === "claude" ? "✳" : provider === "gemini" ? "✦" : provider.slice(0, 1).toUpperCase();
  return <span className={"ai-provider-mark ai-provider-mark-" + provider} aria-hidden="true">{mark}</span>;
}

function AiBrowserToolbar() {
  const [error, setError] = useState("");
  const returnToPicker = async () => {
    try {
      await invoke("close_ai_provider_view");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };
  const openInBrowser = () => {
    void openUrl(CHATGPT_URL).catch(reason => setError(reason instanceof Error ? reason.message : String(reason)));
  };
  return <main className="ai-browser-toolbar">
    <button className="ai-browser-back" type="button" onClick={() => void returnToPicker()}>← Вернуться к выбору ИИ</button>
    <strong>ChatGPT</strong>
    <button className="ai-browser-external" type="button" onClick={openInBrowser}>Открыть в браузере ↗</button>
    {error && <span className="ai-browser-error">{error}</span>}
  </main>;
}

function IslandApp() {
  const [expanded, setExpanded] = useState(false);
  const hoverLeaveTimeoutRef = useRef<number | null>(null);
  const expandInProgressRef = useRef(false);
  const [tab, setTab] = useState<TabId>("home");
  const [prefs, setPrefs] = useState<Preferences>(readPrefs);
  const [clock, setClock] = useState(() => new Date());
  const [media, setMedia] = useState<MediaSession>(EMPTY_MEDIA);
  const [mediaUpdatedAt, setMediaUpdatedAt] = useState(0);
  const [mediaBusy, setMediaBusy] = useState(false);
  const mediaRefreshInFlight = useRef(false);
  const mediaRefreshQueued = useRef(false);
  const pendingPlayback = useRef<{ state: string; positionSeconds: number; positionUpdatedAtUnixMs: number; expiresAt: number } | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [battery, setBattery] = useState("Проверка…");
  const [clipboardItems, setClipboardItems] = useState<string[]>(() => { try { const saved: unknown = JSON.parse(readStored("winisland.clipboard") || "[]"); return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === "string").slice(0, 30) : []; } catch { return []; } });
  const [clipboardStatus, setClipboardStatus] = useState("Нажми «Считать буфер», чтобы добавить текущий текст");
  const [clipboardAutoCapture, setClipboardAutoCapture] = useState(() => readStored("winisland.clipboardAutoCapture") === "true");
  const [note, setNote] = useState(() => readStored("winisland.note") || "");
  const [seconds, setSeconds] = useState(readTimerSeconds);
  const [remaining, setRemaining] = useState(readTimerSeconds);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerAlarmActive, setTimerAlarmActive] = useState(false);
  const [timerDeadline, setTimerDeadline] = useState<number | null>(null);
  const [customMinutes, setCustomMinutes] = useState(readTimerCustomMinutes);
  const [timerSoundName, setTimerSoundName] = useState("");
  const [timerSoundUrl, setTimerSoundUrl] = useState<string | null>(null);
  const [timerSoundVolume, setTimerSoundVolume] = useState(() => { const value = Number(readStored("winisland.timerSoundVolume")); return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 80; });
  const [timerNotificationEnabled, setTimerNotificationEnabled] = useState(() => readStored("winisland.timerNotificationEnabled") !== "false");
  const timerAudioRef = useRef<HTMLAudioElement | null>(null);
  const timerPreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const timerToneRef = useRef<{ context: AudioContext; oscillator: OscillatorNode } | null>(null);
  const timerToneIntervalRef = useRef<number | null>(null);
  const timerSoundSettingsRef = useRef({ url: timerSoundUrl, volume: timerSoundVolume, notifications: timerNotificationEnabled });
  const stopTimerSoundPreview = () => {
    const audio = timerPreviewAudioRef.current;
    timerPreviewAudioRef.current = null;
    if (!audio) return;
    audio.pause();
    audio.onended = null;
    audio.removeAttribute("src");
    audio.load();
  };
  const stopTimerTone = () => {
    const tone = timerToneRef.current;
    timerToneRef.current = null;
    if (!tone) return;
    try { tone.oscillator.stop(); } catch { /* It may already have ended. */ }
    void tone.context.close().catch(() => {});
  };
  const [shortcuts, setShortcuts] = useState<Shortcut[]>(() => { try { const v = JSON.parse(readStored("winisland.shortcuts") || "[]"); return Array.isArray(v) ? v.filter((x: any) => x && typeof x.title === "string" && typeof x.url === "string").map((x: any) => ({ ...x, avatar: typeof x.avatar === "string" && x.avatar.startsWith("data:image/") && x.avatar.length <= 90_000 ? x.avatar : undefined })).slice(0, 12) : []; } catch { return []; } });
  const [shortcutTitle, setShortcutTitle] = useState("");
  const [shortcutUrl, setShortcutUrl] = useState("");
  const [shortcutAvatar, setShortcutAvatar] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [, setQwenStopPending] = useState(false);
  const [, setQwenStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [, setQwenBackend] = useState<"GPU" | "CPU" | null>(null);
  const [, setQwenProgress] = useState(0);
  const [, setQwenProgressLabel] = useState("Ожидание загрузки");
  const [, setQwenError] = useState("");
  const qwenWorkerRef = useRef<Worker | null>(null);
  const qwenWorkerReadyRef = useRef(false);
  const qwenAutoLoadPausedRef = useRef(false);
  const qwenWorkerRequestIdRef = useRef(0);
  const qwenGeneratingRequestIdRef = useRef<number | null>(null);
  const qwenWorkerPendingRef = useRef(new Map<number, {
    resolve: (value: any) => void;
    reject: (error: Error) => void;
    timeoutId: number;
    timeoutMs: number;
    onTimeout: () => void;
  }>());
  const qwenLoadPromiseRef = useRef<Promise<void> | null>(null);
  const chatMessagesRef = useRef<HTMLDivElement | null>(null);
  const [auddToken, setAuddToken] = useState("");
  const [recognitionBusy, setRecognitionBusy] = useState(false);
  const [recognitionPhase, setRecognitionPhase] = useState<"idle" | "permission" | "recording" | "processing">("idle");
  const [recognitionCountdown, setRecognitionCountdown] = useState(0);
  const [recognitionStatus, setRecognitionStatus] = useState("Вставь токен AudD, затем нажми кнопку распознавания.");
  const recognitionAbortRef = useRef<AbortController | null>(null);
  const [recognizedTrack, setRecognizedTrack] = useState<RecognizedTrack | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = JSON.parse(readStored("winisland.chat") || "[]");
      if (Array.isArray(saved) && saved.every(item => item && (item.role === "user" || item.role === "assistant") && typeof item.text === "string")) return saved.slice(-100);
    } catch { /* Start with an empty chat if saved history is invalid. */ }
    return [{ role: "assistant", text: "Привет! Это Qwen — локальный ИИ WinIsland. Нажми «Загрузить Qwen», чтобы начать. API-ключ и аккаунт не нужны; первая загрузка модели выполняется один раз." }];
  });
  const [weather, setWeather] = useState("");
  const [weatherPlace, setWeatherPlace] = useState(() => readStored("winisland.weatherPlace") || "");
  const [weatherBusy, setWeatherBusy] = useState(false);
  const weatherRequest = useRef<AbortController | null>(null);
  const [bluetooth, setBluetooth] = useState("Проверка…");
  const [startup, setStartup] = useState(false);
  const [toast, setToast] = useState("");
  const [volume, setVolume] = useState(50);
  const [screenshot, setScreenshot] = useState<ScreenCapture | null>(null);
  const [screenshotMode, setScreenshotMode] = useState<ScreenshotMode>("full");
  const [screenshotBusy, setScreenshotBusy] = useState(false);
  const [captureSelection, setCaptureSelection] = useState<CaptureSelection | null>(null);
  const screenshotImageRef = useRef<HTMLImageElement | null>(null);
  const selectionStartRef = useRef<{ x: number; y: number } | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [qrStatus, setQrStatus] = useState("");
  const [qrResults, setQrResults] = useState<string[]>([]);
  const [appearanceTab, setAppearanceTab] = useState<"visual" | "effects">("visual");
  const [effectsFullscreen, setEffectsFullscreen] = useState(false);
  const effectsFullscreenRef = useRef(false);
  effectsFullscreenRef.current = effectsFullscreen;
  const identifyTrackRef = useRef<(() => Promise<void>) | null>(null);
  const recognitionShortcutAt = useRef(0);
  const triggerRecognitionShortcut = () => {
    const now = Date.now();
    // The global native hotkey and the focused WebView keydown can both fire
    // for the same press. Debounce them and keep the local handler as fallback.
    if (now - recognitionShortcutAt.current < 800) return;
    recognitionShortcutAt.current = now;
    setExpanded(true);
    setTab("identify");
    void identifyTrackRef.current?.();
  };
  const activeWeatherEffect: WeatherEffect = prefs.weatherEffect !== "none" ? prefs.weatherEffect : prefs.theme === "winter" && prefs.snowEnabled ? "snow" : "none";

  const refreshMedia = async () => {
    if (mediaRefreshInFlight.current) {
      mediaRefreshQueued.current = true;
      return;
    }
    mediaRefreshInFlight.current = true;
    try {
      const next = await invoke<MediaSession>("get_media_session");
      const pending = pendingPlayback.current;
      if (pending) {
        if (Date.now() < pending.expiresAt && next.playbackState !== pending.state) {
          next.playbackState = pending.state;
          next.positionSeconds = pending.positionSeconds;
          next.positionUpdatedAtUnixMs = pending.positionUpdatedAtUnixMs;
        } else {
          pendingPlayback.current = null;
        }
      }
      setMedia(next);
      setMediaUpdatedAt(Date.now());
    } catch {
      // A transient bridge timeout must not blank a still-valid media session.
      // A genuinely absent session is returned as EMPTY_MEDIA by the Rust command.
      setMedia(current => current.available ? current : EMPTY_MEDIA);
    } finally {
      mediaRefreshInFlight.current = false;
      if (mediaRefreshQueued.current) {
        mediaRefreshQueued.current = false;
        void refreshMedia();
      }
    }
  };
  const controlMedia = async (action: "toggle" | "next" | "previous") => {
    if (mediaBusy || !media.available) return;
    const previousState = media.playbackState;
    const positionBaseTimestamp = media.positionUpdatedAtUnixMs > 0 ? media.positionUpdatedAtUnixMs : mediaUpdatedAt;
    const positionAtCommand = previousState === "Playing"
      ? Math.min(media.durationSeconds > 0 ? media.durationSeconds : Number.POSITIVE_INFINITY, media.positionSeconds + Math.max(0, (Date.now() - positionBaseTimestamp) / 1000))
      : media.positionSeconds;
    const desired = action === "toggle" ? (previousState === "Playing" ? "Paused" : "Playing") : previousState;
    if (action === "toggle") {
      const commandTimestamp = Date.now();
      pendingPlayback.current = { state: desired, positionSeconds: positionAtCommand, positionUpdatedAtUnixMs: commandTimestamp, expiresAt: commandTimestamp + 2600 };
      setMedia(current => ({ ...current, playbackState: desired, positionSeconds: positionAtCommand, positionUpdatedAtUnixMs: commandTimestamp }));
    }
    setMediaBusy(true);
    try {
      const nativeAction = action === "toggle" ? (desired === "Playing" ? "play" : "pause") : action;
      const accepted = await invoke<boolean>("control_media", { action: nativeAction });
      if (!accepted) throw new Error("Media provider declined the command");
      window.setTimeout(() => void refreshMedia(), action === "toggle" ? 800 : 350);
    } catch {
      pendingPlayback.current = null;
      if (action === "toggle") setMedia(current => ({ ...current, playbackState: previousState, positionSeconds: media.positionSeconds, positionUpdatedAtUnixMs: media.positionUpdatedAtUnixMs }));
      setToast("Эта команда не поддерживается проигрывателем");
    } finally { setMediaBusy(false); }
  };
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let active = true;
    let overlayRepositionTimer: number | null = null;
    const windowHandle = getCurrentWindow();
    const restorePosition = async () => {
      try {
        const saved = JSON.parse(readStored("winisland.windowPosition") || "null") as { x?: unknown; y?: unknown } | null;
        if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
          await windowHandle.setPosition(new PhysicalPosition(Number(saved.x), Number(saved.y)));
        }
      } catch { /* Ignore unavailable or outdated saved window coordinates. */ }
    };
    void restorePosition();
    void windowHandle.onMoved(event => {
      if (!active) return;
      try {
        writeStored("winisland.windowPosition", JSON.stringify({
          x: event.payload.x,
          y: event.payload.y
        }));
      } catch { /* Position persistence is optional. */ }
      if (effectsFullscreenRef.current) {
        if (overlayRepositionTimer !== null) window.clearTimeout(overlayRepositionTimer);
        overlayRepositionTimer = window.setTimeout(() => {
          overlayRepositionTimer = null;
          void invoke("reposition_effects_overlay").catch(() => {});
        }, 110);
      }
    }).then(stop => {
      if (active) unlisten = stop;
      else stop();
    }).catch(() => { /* Window movement still works without persistence. */ });
    return () => {
      active = false;
      if (overlayRepositionTimer !== null) window.clearTimeout(overlayRepositionTimer);
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    let active = true;
    void invoke("set_companion_overlay", {
      enabled: prefs.fullscreenCompanion,
      size: prefs.companionSize,
      color: prefs.companionColor
    }).catch(error => {
      if (!active || !prefs.fullscreenCompanion) return;
      setPrefs(current => ({ ...current, fullscreenCompanion: false }));
      setToast("Не удалось открыть большого котика: " + (error instanceof Error ? error.message : String(error)).slice(0, 100));
    });
    return () => { active = false; };
  }, [prefs.fullscreenCompanion, prefs.companionSize, prefs.companionColor]);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;
    void listen<{ message?: string }>("winisland-companion-error", event => {
      if (!active) return;
      setToast("Большой котик: " + String(event.payload?.message || "Не удалось определить монитор.").slice(0, 130));
    }).then(dispose => {
      if (active) unlisten = dispose;
      else dispose();
    }).catch(() => {});
    return () => { active = false; unlisten?.(); };
  }, []);
  useEffect(() => { writeStored("winisland.preferences", JSON.stringify(prefs)); }, [prefs]);
  useEffect(() => { writeStored("winisland.shortcuts", JSON.stringify(shortcuts)); }, [shortcuts]);
  useEffect(() => { writeStored("winisland.note", note); }, [note]);
  useEffect(() => { writeStored("winisland.timerSeconds", String(seconds)); }, [seconds]);
  useEffect(() => { writeStored("winisland.timerCustomMinutes", customMinutes); }, [customMinutes]);
  useEffect(() => { writeStored("winisland.timerSoundVolume", String(timerSoundVolume)); }, [timerSoundVolume]);
  useEffect(() => { writeStored("winisland.timerNotificationEnabled", String(timerNotificationEnabled)); }, [timerNotificationEnabled]);
  useEffect(() => { timerSoundSettingsRef.current = { url: timerSoundUrl, volume: timerSoundVolume, notifications: timerNotificationEnabled }; }, [timerSoundUrl, timerSoundVolume, timerNotificationEnabled]);
  useEffect(() => {
    if (timerAudioRef.current) timerAudioRef.current.volume = timerSoundVolume / 100;
    if (timerPreviewAudioRef.current) timerPreviewAudioRef.current.volume = timerSoundVolume / 100;
  }, [timerSoundVolume]);
  useEffect(() => {
    let active = true;
    void readTimerSoundAsset().then(record => {
      if (!active || !record) return;
      setTimerSoundName(record.name);
      setTimerSoundUrl(URL.createObjectURL(record.blob));
    }).catch(() => { /* Timer uses its built-in tone when no saved audio is available. */ });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!timerSoundUrl) {
      timerAudioRef.current = null;
      return;
    }
    const audio = new Audio(timerSoundUrl);
    audio.preload = "auto";
    audio.loop = false;
    audio.volume = timerSoundSettingsRef.current.volume / 100;
    timerAudioRef.current = audio;
    return () => {
      stopTimerSoundPreview();
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      if (timerAudioRef.current === audio) timerAudioRef.current = null;
      URL.revokeObjectURL(timerSoundUrl);
    };
  }, [timerSoundUrl]);
  useEffect(() => () => {
    if (timerToneIntervalRef.current !== null) {
      window.clearInterval(timerToneIntervalRef.current);
      timerToneIntervalRef.current = null;
    }
    stopTimerTone();
    stopTimerSoundPreview();
    const audio = timerAudioRef.current;
    if (audio) { audio.pause(); audio.loop = false; }
  }, []);
  useEffect(() => { writeStored("winisland.chat", JSON.stringify(chatMessages.slice(-100))); }, [chatMessages]);
  useEffect(() => { writeStored("winisland.clipboard", JSON.stringify(clipboardItems.slice(0, 30))) }, [clipboardItems]);
  useEffect(() => { writeStored("winisland.clipboardAutoCapture", String(clipboardAutoCapture)); }, [clipboardAutoCapture]);
  useEffect(() => {
    if (!clipboardAutoCapture) return;
    let lastSeen = "";
    let active = true;
    let reading = false;
    const pollClipboard = async () => {
      if (reading) return;
      reading = true;
      try {
        const value = await readText();
        if (active && value && value !== lastSeen) {
          lastSeen = value;
          setClipboardItems(items => [value, ...items.filter(item => item !== value)].slice(0, 30));
        }
      } catch { /* Clipboard may be temporarily unavailable while Windows owns it. */ }
      finally { reading = false; }
    };
    void pollClipboard();
    const id = window.setInterval(() => void pollClipboard(), 1400);
    return () => { active = false; window.clearInterval(id); };
  }, [clipboardAutoCapture]);
  useEffect(() => {
    let mounted = true;
    let unlisten: (() => void) | undefined;
    void listen("winisland-recognize-shortcut", () => {
      triggerRecognitionShortcut();
    }).then(dispose => {
      if (mounted) unlisten = dispose;
      else dispose();
    }).catch(() => {});
    return () => {
      mounted = false;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    let active = true;
    let batteryReading = false;
    const timer = window.setInterval(() => setClock(new Date()), 250);
    const refresh = () => { void refreshMedia(); };
    refresh(); const mediaTimer = window.setInterval(refresh, 1000);
    const onlineOn = () => setOnline(true), onlineOff = () => setOnline(false);
    window.addEventListener("online", onlineOn); window.addEventListener("offline", onlineOff);
    const refreshBattery = () => {
      if (batteryReading) return;
      batteryReading = true;
      void invoke<{ percentage: number | null; state: string }>("get_battery_status")
        .then(v => { if (active) setBattery(v.percentage === null ? "Нет данных" : v.percentage + "% · " + v.state); })
        .catch(() => { if (active) setBattery("Недоступно"); })
        .finally(() => { batteryReading = false; });
    };
    refreshBattery();
    void invoke<number>("get_system_volume").then(value => { if (active && Number.isFinite(value)) setVolume(Math.round(value * 100)); }).catch(() => {});
    const batteryTimer = window.setInterval(refreshBattery, 30000);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (effectsFullscreenRef.current) setEffectsFullscreen(false);
        setScreenshot(null);
        setCaptureSelection(null);
        selectionStartRef.current = null;
        void invoke("set_capture_overlay", { enabled: false }).catch(() => {});
        setExpanded(false);
      }
      if (event.code === "F8" && !event.repeat) {
        event.preventDefault();
        triggerRecognitionShortcut();
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "ArrowDown") {
        event.preventDefault();
        setExpanded(value => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    void isAutostartEnabled().then(value => { if (active) setStartup(value); }).catch(() => { if (active) setStartup(false); });
    const api = (navigator as Navigator & { bluetooth?: { getAvailability: () => Promise<boolean> } }).bluetooth;
    if (api) void api.getAvailability().then(value => { if (active) setBluetooth(value ? "Адаптер доступен" : "Адаптер недоступен"); }).catch(() => { if (active) setBluetooth("Нет доступа"); });
    else setBluetooth("Нет данных Web Bluetooth");
    return () => { active = false; clearInterval(timer); clearInterval(mediaTimer); clearInterval(batteryTimer); window.removeEventListener("online", onlineOn); window.removeEventListener("offline", onlineOff); window.removeEventListener("keydown", onKeyDown); };
  }, []);
  useEffect(() => {
    if (!timerRunning || timerDeadline === null) return;
    const tick = () => {
      const next = Math.max(0, Math.ceil((timerDeadline - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0) {
        notifyTimerComplete();
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [timerRunning, timerDeadline]);
  useEffect(() => {
    let active = true;
    let resizeFrame = 0;
    const shell = document.querySelector<HTMLElement>(".desktop-shell");
    const island = shell?.querySelector<HTMLElement>(".island");
    const panel = island?.querySelector<HTMLElement>(".panel");

    const resize = async () => {
      if (!active || !shell || !island) return;
      try {
        // Measure the rendered (scaled) island rather than relying on stale
        // fixed dimensions. Include the shell's real CSS padding so neither
        // rounded border is clipped by the native transparent window.
        const bounds = island.getBoundingClientRect();
        const shellStyle = window.getComputedStyle(shell);
        const paddingLeft = Number.parseFloat(shellStyle.paddingLeft) || 0;
        const paddingRight = Number.parseFloat(shellStyle.paddingRight) || 0;
        const paddingTop = Number.parseFloat(shellStyle.paddingTop) || 0;
        const paddingBottom = Number.parseFloat(shellStyle.paddingBottom) || 0;
        const width = Math.max(320, Math.ceil(bounds.width + paddingLeft + paddingRight));
        const height = Math.max(44, Math.ceil(bounds.height + paddingTop + paddingBottom));
        await getCurrentWindow().setSize(new LogicalSize(width, height));
      } catch (error) {
        if (active) {
          setToast("Не удалось изменить размер острова: " + (error instanceof Error ? error.message : String(error)).slice(0, 100));
        }
      }
    };

    const scheduleResize = () => {
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(() => { void resize(); });
    };
    const onPanelTransitionEnd = (event: TransitionEvent) => {
      // max-height animates for 480 ms; resize once more at its final height
      // so the last part of the panel cannot remain clipped.
      if (event.propertyName === "max-height") scheduleResize();
    };

    panel?.addEventListener("transitionend", onPanelTransitionEnd);
    // Keep the native window large during the CSS transition. Resizing on the
    // first render frame would shrink it back before the panel has opened.
    const resizeFallback = window.setTimeout(scheduleResize, 520);
    return () => {
      active = false;
      window.clearTimeout(resizeFallback);
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
      panel?.removeEventListener("transitionend", onPanelTransitionEnd);
    };
  }, [expanded, prefs.islandScale]);
  useEffect(() => {
    void getCurrentWindow().setAlwaysOnTop(true).catch(() => {});
  }, [expanded, prefs.pinned, prefs.fullscreenCompanion, effectsFullscreen, screenshot, screenshotMode]);
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(""), 2600); return () => clearTimeout(id); }, [toast]);

  const clockText = useMemo(() => clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: !prefs.clock24Hour }), [clock, prefs.clock24Hour]);
  const addClipboard = async () => {
    try { const value = await readText(); if (!value.trim()) { setClipboardStatus("В буфере нет текста"); return; } setClipboardItems(items => [value, ...items.filter(x => x !== value)].slice(0, 30)); setClipboardStatus("Текст добавлен в историю"); }
    catch { setClipboardStatus("Windows не разрешил чтение буфера. Скопируй текст и попробуй снова."); }
  };
  const getQwenWorker = () => {
    if (qwenWorkerRef.current) return qwenWorkerRef.current;
    const worker = new Worker(new URL("./qwen.worker.ts", import.meta.url), { type: "module", name: "winisland-qwen" });
    worker.onmessage = (event: MessageEvent) => {
      const message = event.data as { type?: string; id?: number; status?: string; file?: string; progress?: number; answer?: string; text?: string; error?: string };
      if (!message || typeof message.id !== "number") return;
      const refreshPendingTimeout = () => {
        const pending = qwenWorkerPendingRef.current.get(message.id!);
        if (!pending) return;
        window.clearTimeout(pending.timeoutId);
        pending.timeoutId = window.setTimeout(pending.onTimeout, pending.timeoutMs);
      };
      if (message.type === "progress") {
        refreshPendingTimeout();
        if (typeof message.progress === "number" && Number.isFinite(message.progress)) {
          setQwenProgress(Math.max(0, Math.min(100, Math.round(message.progress))));
        }
        const fileName = typeof message.file === "string"
          ? message.file.split("/").pop()?.slice(0, 54)
          : "";
        if (message.status === "runtime-check") setQwenProgressLabel("Проверяю WebAssembly и ONNX Runtime…");
        else if (message.status === "model-config-ready") setQwenProgressLabel("Конфигурация Qwen получена · готовлю модель…");
        else if (message.status === "initiate") setQwenProgressLabel(fileName ? "Подготавливаю " + fileName : "Подготавливаю файл модели…");
        else if (message.status === "download") setQwenProgressLabel(fileName ? "Скачиваю " + fileName : "Скачиваю файлы модели…");
        else if (message.status === "progress") setQwenProgressLabel(fileName ? "Загружаю " + fileName : "Загружаю файлы модели…");
        else if (message.status === "progress_total") setQwenProgressLabel("Общая загрузка модели");
        else if (message.status === "done") setQwenProgressLabel(fileName ? "Загружен " + fileName : "Файл модели загружен");
        else if (message.status === "ready") setQwenProgressLabel("Файлы модели загружены · инициализирую ONNX…");
        return;
      }
      const pending = qwenWorkerPendingRef.current.get(message.id);
      if (!pending) return;
      if (message.type === "reset") {
        refreshPendingTimeout();
        setChatMessages(current => {
          const next = [...current];
          const last = next[next.length - 1];
          if (last?.role === "assistant") {
            next[next.length - 1] = { ...last, text: "" };
          }
          return next;
        });
        return;
      }
      if (message.type === "token") {
        refreshPendingTimeout();
        if (typeof message.text === "string" && message.text) {
          setChatMessages(current => {
            const next = [...current];
            const last = next[next.length - 1];
            if (last?.role === "assistant") {
              next[next.length - 1] = { ...last, text: last.text + message.text };
            }
            return next;
          });
        }
        return;
      }
      window.clearTimeout(pending.timeoutId);
      qwenWorkerPendingRef.current.delete(message.id);
      if (qwenGeneratingRequestIdRef.current === message.id) {
        qwenGeneratingRequestIdRef.current = null;
        setQwenStopPending(false);
      }
      if (message.type === "ready") {
        qwenWorkerReadyRef.current = true;
        setQwenProgress(100);
        pending.resolve(undefined);
      } else if (message.type === "complete") {
        pending.resolve(typeof message.answer === "string" ? message.answer : "");
      } else if (message.type === "cancelled") {
        const cancelled = new Error("Генерация Qwen остановлена пользователем.");
        cancelled.name = "AbortError";
        pending.reject(cancelled);
      } else if (message.type === "error") {
        pending.reject(new Error(message.error || "Фоновый поток Qwen вернул неизвестную ошибку."));
      } else {
        pending.reject(new Error("Фоновый поток Qwen вернул неподдерживаемый тип ответа."));
      }
    };
    const failWorker = (reason: string) => {
      const error = new Error(reason);
      worker.terminate();
      if (qwenWorkerRef.current === worker) qwenWorkerRef.current = null;
      qwenWorkerReadyRef.current = false;
      qwenLoadPromiseRef.current = null;
      qwenGeneratingRequestIdRef.current = null;
      setQwenStopPending(false);
      for (const pending of qwenWorkerPendingRef.current.values()) {
        window.clearTimeout(pending.timeoutId);
        pending.reject(error);
      }
      qwenWorkerPendingRef.current.clear();
      setQwenStatus("error");
      setQwenProgressLabel("Ошибка фонового потока");
      setQwenError(reason.slice(0, 260));
      setChatBusy(false);
    };
    worker.onerror = event => {
      event.preventDefault();
      failWorker(event.message || "Фоновый поток Qwen аварийно завершился. Попробуй загрузить модель ещё раз.");
    };
    worker.onmessageerror = () => failWorker("Не удалось прочитать ответ фонового потока Qwen.");
    qwenWorkerRef.current = worker;
    return worker;
  };
  const sendQwenWorkerRequest = (
    type: "load" | "generate",
    payload: Record<string, unknown> = {},
    timeoutMs = type === "load" ? 15 * 60_000 : 5 * 60_000
  ) => {
    const worker = getQwenWorker();
    const id = ++qwenWorkerRequestIdRef.current;
    return new Promise<any>((resolve, reject) => {
      if (type === "generate") qwenGeneratingRequestIdRef.current = id;
      const onTimeout = () => {
        if (!qwenWorkerPendingRef.current.has(id)) return;
        const reason = type === "load"
          ? "Qwen не сообщал о прогрессе загрузки в течение 15 минут. Проверь подключение и свободную память, затем попробуй ещё раз."
          : "Qwen не отправлял новые токены в течение 5 минут. Попробуй более короткий запрос или повтори после освобождения памяти.";
        const error = new Error(reason);
        worker.terminate();
        if (qwenWorkerRef.current === worker) qwenWorkerRef.current = null;
        qwenWorkerReadyRef.current = false;
        qwenLoadPromiseRef.current = null;
        qwenGeneratingRequestIdRef.current = null;
        setQwenStopPending(false);
        for (const pending of qwenWorkerPendingRef.current.values()) {
          window.clearTimeout(pending.timeoutId);
          pending.reject(error);
        }
        qwenWorkerPendingRef.current.clear();
        setQwenStatus("error");
        setQwenProgressLabel("Задача Qwen превысила лимит бездействия");
        setQwenError(reason);
        setChatBusy(false);
      };
      const timeoutId = window.setTimeout(onTimeout, timeoutMs);
      qwenWorkerPendingRef.current.set(id, { resolve, reject, timeoutId, timeoutMs, onTimeout });
      try {
        worker.postMessage({ type, id, ...payload });
      } catch (error) {
        window.clearTimeout(timeoutId);
        qwenWorkerPendingRef.current.delete(id);
        if (qwenGeneratingRequestIdRef.current === id) qwenGeneratingRequestIdRef.current = null;
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  };
  const cancelQwenTask = () => {
    const worker = qwenWorkerRef.current;
    if (!worker) return;

    if (qwenWorkerReadyRef.current) {
      const targetId = qwenGeneratingRequestIdRef.current;
      if (targetId === null) return;
      try {
        worker.postMessage({ type: "interrupt", targetId });
        setQwenStopPending(true);
        setToast("Останавливаю генерацию Qwen…");
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        setQwenError("Не удалось отправить команду остановки Qwen: " + reason.slice(0, 180));
      }
      return;
    }

    worker.terminate();
    qwenWorkerRef.current = null;
    qwenWorkerReadyRef.current = false;
    qwenLoadPromiseRef.current = null;
    qwenGeneratingRequestIdRef.current = null;
    const cancelled = new Error("Загрузка модели Qwen отменена пользователем.");
    cancelled.name = "AbortError";
    for (const pending of qwenWorkerPendingRef.current.values()) {
      window.clearTimeout(pending.timeoutId);
      pending.reject(cancelled);
    }
    qwenWorkerPendingRef.current.clear();
    qwenAutoLoadPausedRef.current = true;
    setQwenStatus("idle");
    setQwenBackend(null);
    setQwenProgress(0);
    setQwenProgressLabel("Загрузка отменена");
    setQwenError("");
  };
  const loadQwen = async () => {
    if (qwenWorkerReadyRef.current) return;
    if (qwenLoadPromiseRef.current) return qwenLoadPromiseRef.current;

    setQwenStatus("loading");
    setQwenProgress(0);
    setQwenProgressLabel("Запускаю фоновый поток Qwen…");
    setQwenBackend(null);
    setQwenError("");
    let loading: Promise<any> | null = null;
    try {
      // Worker construction can fail when the WebView blocks worker scripts.
      // Keep it inside the guarded path so the UI exits "loading" instead of
      // leaving the whole chat stuck without a visible error.
      loading = sendQwenWorkerRequest("load");
      qwenLoadPromiseRef.current = loading;
      await loading;
      setQwenBackend("CPU");
      setQwenProgress(100);
      setQwenProgressLabel("Модель готова");
      setQwenStatus("ready");
    } catch (error) {
      qwenWorkerReadyRef.current = false;
      if (error instanceof Error && error.name === "AbortError") {
        setQwenStatus("idle");
        setQwenProgressLabel("Загрузка отменена");
        setQwenError("");
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      setQwenProgressLabel("Ошибка загрузки модели");
      setQwenError(message.slice(0, 260));
      setQwenStatus("error");
      throw error;
    } finally {
      if (loading && qwenLoadPromiseRef.current === loading) qwenLoadPromiseRef.current = null;
    }
  };
  useEffect(() => () => {
    qwenWorkerRef.current?.terminate();
    qwenWorkerRef.current = null;
    qwenWorkerReadyRef.current = false;
    qwenGeneratingRequestIdRef.current = null;
    for (const pending of qwenWorkerPendingRef.current.values()) {
      window.clearTimeout(pending.timeoutId);
      pending.reject(new Error("WinIsland закрывается."));
    }
    qwenWorkerPendingRef.current.clear();
  }, []);

  const sendChat = async () => {
    const value = chatInput.trim();
    if (!value || chatBusy) return;
    const history = chatMessages
      .filter(message => message.text.trim() && !message.text.startsWith("Привет! Это Qwen — локальный ИИ"))
      .slice(-6)
      .map(message => ({ role: message.role, content: message.text.slice(-1200) }));
    setChatInput("");
    setChatBusy(true);
    const newMessages: ChatMessage[] = [{ role: "user", text: value }, { role: "assistant", text: "" }];
    setChatMessages(current => [...current, ...newMessages].slice(-100));

    try {
      await loadQwen();
      const messages = [
        { role: "system", content: "Ты — помощник WinIsland. Всегда отвечай именно на последнюю реплику пользователя, а не на предыдущий вопрос. Не используй заготовленные универсальные ответы: приводи конкретные детали, факты, шаги или примеры, относящиеся к текущему запросу. Не повторяй предыдущие ответы, если пользователь явно не просит повторить их. Используй историю только тогда, когда она помогает понять новый запрос. Отвечай на языке пользователя, ясно и по делу. Если данных недостаточно или ты не знаешь ответ, прямо скажи об этом. Не показывай внутренние рассуждения; сразу давай полезный ответ." },
        ...history,
        { role: "user", content: value.slice(0, 2000) }
      ];
      const answer = await sendQwenWorkerRequest("generate", { messages });
      setChatMessages(current => {
        const next = [...current];
        const last = next[next.length - 1];
        if (last?.role === "assistant") {
          next[next.length - 1] = {
            ...last,
            text: typeof answer === "string" && answer.trim()
              ? answer.trim()
              : "Qwen завершил генерацию без текста. Попробуй задать вопрос короче."
          };
        }
        return next;
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        const cancellationText = error.message.includes("Загрузка модели")
          ? "Загрузка модели Qwen отменена. Можно повторить загрузку или отправить новый запрос."
          : "Генерация остановлена кнопкой «Прервать». Можно отправить новый запрос.";
        setChatMessages(current => {
          const next = [...current];
          const last = next[next.length - 1];
          if (last?.role === "assistant") {
            next[next.length - 1] = {
              ...last,
              text: last.text ? last.text + "\n\n" + cancellationText : cancellationText
            };
          }
          return next;
        });
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      setQwenError(message.slice(0, 260));
      if (!qwenWorkerReadyRef.current) setQwenStatus("error");
      setChatMessages(current => {
        const next = [...current];
        const last = next[next.length - 1];
        if (last?.role === "assistant") {
          const errorText = (!qwenWorkerReadyRef.current ? "Не удалось загрузить Qwen: " : "Не удалось сгенерировать ответ: ") + message.slice(0, 180);
          next[next.length - 1] = {
            ...last,
            text: last.text ? last.text + "\n\n" + errorText : errorText
          };
        }
        return next;
      });
    } finally {
      setChatBusy(false);
    }
  };
  // Keep the dormant local Qwen worker routines available for future reuse;
  // the current AI tab is the external provider picker, not the old Qwen chat.
  void cancelQwenTask;
  void sendChat;

  useEffect(() => {
    const element = chatMessagesRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [chatMessages, chatBusy]);

  const cancelTrackRecognition = () => {
    if (recognitionPhase === "permission" || recognitionPhase === "recording") {
      recognitionAbortRef.current?.abort();
    }
  };

  const identifyTrack = async () => {
    const token = auddToken.trim();
    if (!token) {
      setRecognitionStatus("Сначала вставь токен AudD в поле выше. После этого F8 запустит запись с микрофона.");
      setToast("Для распознавания через F8 сначала нужен токен AudD");
      return;
    }
    if (recognitionAbortRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecognitionStatus("Запись с микрофона недоступна в этой среде Windows.");
      return;
    }

    const controller = new AbortController();
    recognitionAbortRef.current = controller;
    const createAbortError = () => new DOMException("Распознавание отменено пользователем.", "AbortError");
    const throwIfAborted = () => {
      if (controller.signal.aborted) throw createAbortError();
    };
    let stream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;
    let audioContext: AudioContext | null = null;
    setRecognitionBusy(true);
    setRecognitionPhase("permission");
    setRecognizedTrack(null);
    setRecognitionStatus("Запрашиваю доступ к микрофону…");

    try {
      const mediaRequest = navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      // Race the Windows permission prompt against cancellation. If permission
      // arrives after cancellation, immediately release the late media stream.
      stream = await new Promise<MediaStream>((resolve, reject) => {
        let settled = false;
        const cleanup = () => controller.signal.removeEventListener("abort", onAbort);
        const onAbort = () => {
          if (settled) return;
          settled = true;
          reject(createAbortError());
        };
        controller.signal.addEventListener("abort", onAbort, { once: true });
        mediaRequest.then(grantedStream => {
          if (settled || controller.signal.aborted) {
            grantedStream.getTracks().forEach(track => track.stop());
            if (!settled) {
              settled = true;
              cleanup();
              reject(createAbortError());
            }
            return;
          }
          settled = true;
          cleanup();
          resolve(grantedStream);
        }).catch(error => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(error);
        });
      });
      throwIfAborted();

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "";
      const recorderInstance = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorder = recorderInstance;
      const parts: BlobPart[] = [];
      const recording = new Promise<Blob>((resolve, reject) => {
        recorderInstance.ondataavailable = event => { if (event.data.size > 0) parts.push(event.data); };
        recorderInstance.onerror = () => reject(new Error("Ошибка записи с микрофона"));
        recorderInstance.onstop = () => resolve(new Blob(parts, { type: recorderInstance.mimeType || "audio/webm" }));
      });
      // A recorder error can arrive while the abortable countdown is active.
      void recording.catch(() => {});

      recorderInstance.start();
      setRecognitionPhase("recording");
      setRecognitionStatus("Слушаю музыку рядом с компьютером. Не говори прямо в микрофон.");
      const waitForRecordingSecond = () => new Promise<void>((resolve, reject) => {
        let timeout = 0;
        const cleanup = () => controller.signal.removeEventListener("abort", onAbort);
        const onAbort = () => {
          window.clearTimeout(timeout);
          cleanup();
          reject(createAbortError());
        };
        timeout = window.setTimeout(() => {
          cleanup();
          resolve();
        }, 1000);
        controller.signal.addEventListener("abort", onAbort, { once: true });
      });
      for (let left = 9; left > 0; left--) {
        throwIfAborted();
        setRecognitionCountdown(left);
        await waitForRecordingSecond();
      }
      throwIfAborted();
      if (recorderInstance.state === "recording") recorderInstance.stop();
      const recordedAudio = await recording;
      throwIfAborted();
      if (recordedAudio.size === 0) throw new Error("Микрофон не записал звук");

      setRecognitionCountdown(0);
      setRecognitionPhase("processing");
      setRecognitionStatus("Подготавливаю аудиофрагмент…");
      audioContext = new AudioContext();
      const decoded = await audioContext.decodeAudioData(await recordedAudio.arrayBuffer());
      const wav = audioBufferToWav16k(decoded);
      await audioContext.close();
      audioContext = null;

      setRecognitionStatus("Ищу совпадение в музыкальной базе AudD…");
      const result = await invoke<RecognizedTrack>("recognize_song", {
        apiToken: token,
        audioBase64: bytesToBase64(wav)
      });
      setRecognizedTrack(result);
      setRecognitionStatus(result.found ? "Трек найден" : "Совпадение не найдено. Попробуй записать фрагмент ближе к колонке.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const errorName = error && typeof error === "object" && "name" in error
        ? String((error as { name?: unknown }).name || "")
        : "";
      if (errorName === "AbortError") {
        setRecognitionStatus("Запись отменена. Аудиофрагмент не отправлялся в AudD.");
      } else if (
        errorName === "NotAllowedError" ||
        errorName === "SecurityError" ||
        /permission|denied|notallowed/i.test(message)
      ) {
        setRecognitionStatus("Нет доступа к микрофону. В Windows открой Параметры → Конфиденциальность и безопасность → Микрофон и включи доступ для классических приложений. Затем перезапусти WinIsland.");
      } else if (errorName === "NotFoundError" || /device.*not found/i.test(message)) {
        setRecognitionStatus("Микрофон не найден. Подключи или выбери устройство записи Windows.");
      } else {
        setRecognitionStatus(message || "Не удалось распознать музыку. Проверь токен AudD и подключение к интернету.");
      }
    } finally {
      if (recorder?.state === "recording") recorder.stop();
      stream?.getTracks().forEach(track => track.stop());
      if (audioContext && audioContext.state !== "closed") await audioContext.close().catch(() => {});
      if (recognitionAbortRef.current === controller) recognitionAbortRef.current = null;
      setRecognitionCountdown(0);
      setRecognitionPhase("idle");
      setRecognitionBusy(false);
    }
  };
  identifyTrackRef.current = identifyTrack;
  useEffect(() => () => {
    recognitionAbortRef.current?.abort();
    weatherRequest.current?.abort();
    weatherRequest.current = null;
  }, []);
  const loadWeather = async () => {
    const query = weatherPlace.trim();
    if (!query) { setWeather("Сначала введи город или населённый пункт."); return; }
    weatherRequest.current?.abort();
    const controller = new AbortController();
    weatherRequest.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    setWeatherBusy(true);
    setWeather("");
    try {
      const geoResponse = await fetch("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(query) + "&count=1&language=ru&format=json", { signal: controller.signal });
      if (!geoResponse.ok) throw new Error("Не удалось найти локацию");
      const geo: unknown = await geoResponse.json();
      const results = geo && typeof geo === "object" && "results" in geo ? (geo as { results?: unknown }).results : null;
      const place = Array.isArray(results) ? results[0] as { name?: unknown; admin1?: unknown; country?: unknown; latitude?: unknown; longitude?: unknown } | undefined : undefined;
      if (!place || typeof place.name !== "string" || typeof place.latitude !== "number" || !Number.isFinite(place.latitude) || typeof place.longitude !== "number" || !Number.isFinite(place.longitude)) {
        if (!controller.signal.aborted && weatherRequest.current === controller) setWeather("Место не найдено. Проверь название и попробуй ещё раз.");
        return;
      }
      const label = [place.name, place.admin1, place.country].filter((part): part is string => typeof part === "string" && part.length > 0).join(", ");
      const response = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude + "&longitude=" + place.longitude + "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto", { signal: controller.signal });
      if (!response.ok) throw new Error("Не удалось получить прогноз");
      const data: unknown = await response.json();
      const current = data && typeof data === "object" && "current" in data ? (data as { current?: Record<string, unknown> }).current : null;
      const daily = data && typeof data === "object" && "daily" in data ? (data as { daily?: Record<string, unknown> }).daily : null;
      const high = daily && Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max[0] : null;
      const low = daily && Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min[0] : null;
      const fields = current ? [current.temperature_2m, current.apparent_temperature, current.relative_humidity_2m, current.weather_code, current.wind_speed_10m] : [];
      if (!current || fields.some(value => typeof value !== "number" || !Number.isFinite(value)) ||
          typeof high !== "number" || !Number.isFinite(high) || typeof low !== "number" || !Number.isFinite(low)) {
        throw new Error("Сервис погоды вернул неполные данные");
      }
      if (controller.signal.aborted || weatherRequest.current !== controller) return;
      setWeather(JSON.stringify({ place: label, code: current.weather_code, temperature: current.temperature_2m, feels: current.apparent_temperature, humidity: current.relative_humidity_2m, wind: current.wind_speed_10m, high, low }));
      setWeatherPlace(label);
      writeStored("winisland.weatherPlace", label);
    } catch (error) {
      if (weatherRequest.current !== controller) return;
      setWeather(controller.signal.aborted
        ? "Запрос погоды превысил лимит времени. Проверь интернет и повтори попытку."
        : error instanceof Error ? error.message + ". Проверь интернет и повтори запрос." : "Не удалось загрузить прогноз.");
    } finally {
      window.clearTimeout(timeout);
      if (weatherRequest.current === controller) {
        weatherRequest.current = null;
        setWeatherBusy(false);
      }
    }
  };
  const setWallpaper = (file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) { setToast("Поддерживаются PNG, JPG, WEBP и GIF"); return; }
    if (file.size > 3 * 1024 * 1024) { setToast("Файл должен быть меньше 3 МБ"); return; }
    const reader = new FileReader();
    reader.onerror = () => setToast("Не удалось прочитать файл фона");
    reader.onload = () => {
      if (typeof reader.result !== "string" || !reader.result.startsWith("data:image/")) {
        setToast("Файл не удалось распознать как изображение");
        return;
      }
      setPrefs(p => ({ ...p, wallpaper: reader.result as string, wallpaperName: file.name }));
      setToast("Файл фона загружен");
    };
    reader.readAsDataURL(file);
  };
  const toggleStartup = async () => { try { if (startup) await disableAutostart(); else await enableAutostart(); setStartup(await isAutostartEnabled()); } catch { setToast("Не удалось изменить автозапуск"); } };
  const commitVolume = async (value: number) => {
    const next = Math.max(0, Math.min(100, Math.round(value)));
    setVolume(next);
    try {
      const applied = await invoke<number>("set_system_volume", { level: next / 100 });
      if (Number.isFinite(applied)) setVolume(Math.round(applied * 100));
    } catch {
      setToast("Не удалось изменить громкость");
      try {
        const actual = await invoke<number>("get_system_volume");
        if (Number.isFinite(actual)) setVolume(Math.round(actual * 100));
      } catch { /* Keep the current slider value if the device is unavailable. */ }
    }
  };

  const chooseTimerSound = async (file?: File) => {
    if (!file) return;
    const supportedMimeTypes = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/ogg", "audio/webm", "audio/mp4", "audio/aac"];
    const supportedExtension = /\.(mp3|wav|ogg|webm|m4a|aac)$/i.test(file.name);
    if (!supportedMimeTypes.includes(file.type) && !supportedExtension) {
      setToast("Выбери аудиофайл MP3, WAV, OGG, WEBM, M4A или AAC");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setToast("Звук таймера должен быть не больше 4 МБ");
      return;
    }
    try {
      const name = file.name.slice(0, 120);
      await saveTimerSoundAsset({ name, blob: file });
      stopTimerAlarm();
      setTimerSoundName(name);
      setTimerSoundUrl(URL.createObjectURL(file));
      setToast("Свой звук таймера сохранён");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Не удалось сохранить звук таймера");
    }
  };
  const clearTimerSound = async () => {
    try {
      await deleteTimerSoundAsset();
      stopTimerAlarm();
      setTimerSoundName("");
      setTimerSoundUrl(null);
      setToast("Для таймера снова используется стандартный сигнал");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Не удалось удалить звук таймера");
    }
  };
  const stopTimerAlarm = () => {
    setTimerAlarmActive(false);
    if (timerToneIntervalRef.current !== null) {
      window.clearInterval(timerToneIntervalRef.current);
      timerToneIntervalRef.current = null;
    }
    stopTimerTone();
    const audio = timerAudioRef.current;
    if (audio) {
      audio.pause();
      audio.loop = false;
      audio.currentTime = 0;
    }
  };
  const playBuiltInTimerTone = async (volume: number) => {
    stopTimerTone();
    if (volume <= 0) return;
    let context: AudioContext | null = null;
    let oscillator: OscillatorNode | null = null;
    try {
      context = new AudioContext();
      oscillator = context.createOscillator();
      const activeTone = { context, oscillator };
      timerToneRef.current = activeTone;
      await context.resume();
      if (timerToneRef.current !== activeTone) {
        try { oscillator.stop(); } catch { /* Stopped by the alarm control. */ }
        return;
      }
      const now = context.currentTime;
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, now);
      oscillator.frequency.setValueAtTime(660, now + 0.18);
      oscillator.frequency.setValueAtTime(880, now + 0.36);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.18 * volume / 100), now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.onended = () => {
        if (timerToneRef.current === activeTone) timerToneRef.current = null;
        void context?.close().catch(() => {});
      };
      oscillator.start(now);
      oscillator.stop(now + 0.8);
    } catch {
      if (context) void context.close().catch(() => {});
      if (timerToneRef.current?.context === context) timerToneRef.current = null;
      setToast("Не удалось воспроизвести звук таймера");
    }
  };
  const playTimerCompletionSound = async () => {
    stopTimerSoundPreview();
    stopTimerTone();
    const { url: soundUrl, volume } = timerSoundSettingsRef.current;
    if (volume <= 0) return;
    if (soundUrl) {
      const audio = new Audio(soundUrl);
      timerPreviewAudioRef.current = audio;
      audio.volume = volume / 100;
      audio.onended = () => {
        if (timerPreviewAudioRef.current === audio) timerPreviewAudioRef.current = null;
        audio.removeAttribute("src");
        audio.load();
      };
      try {
        await audio.play();
      } catch {
        if (timerPreviewAudioRef.current !== audio) return;
        timerPreviewAudioRef.current = null;
        audio.onended = null;
        audio.removeAttribute("src");
        audio.load();
        setToast("Браузерное аудио заблокировано. Нажми «Прослушать» для проверки звука.");
      }
      return;
    }
    await playBuiltInTimerTone(volume);
  };
  const startTimerAlarm = () => {
    stopTimerAlarm();
    stopTimerSoundPreview();
    const { url: soundUrl, volume } = timerSoundSettingsRef.current;
    if (volume <= 0) {
      setToast("Таймер завершён, но громкость сигнала установлена на 0%");
      return;
    }
    setTimerAlarmActive(true);
    if (soundUrl) {
      const audio = timerAudioRef.current || new Audio(soundUrl);
      timerAudioRef.current = audio;
      audio.loop = true;
      audio.volume = volume / 100;
      audio.currentTime = 0;
      void audio.play().catch(() => {
        stopTimerAlarm();
        setToast("Не удалось запустить повтор звука. Нажми «Прослушать» в настройках таймера.");
      });
      return;
    }
    void playBuiltInTimerTone(volume);
    timerToneIntervalRef.current = window.setInterval(() => {
      void playBuiltInTimerTone(timerSoundSettingsRef.current.volume);
    }, 1700);
  };
  const ensureTimerNotificationPermission = async () => {
    try {
      const granted = await isPermissionGranted() || (await requestPermission()) === "granted";
      if (!granted) setTimerNotificationEnabled(false);
      return granted;
    } catch {
      setTimerNotificationEnabled(false);
      return false;
    }
  };
  const enableTimerNotifications = async () => {
    const granted = await ensureTimerNotificationPermission();
    if (granted) {
      setTimerNotificationEnabled(true);
      setToast("Уведомления Windows включены");
    } else {
      setToast("Разреши уведомления WinIsland в Windows");
    }
  };
  const toggleTimerNotifications = () => {
    if (timerNotificationEnabled) {
      setTimerNotificationEnabled(false);
      setToast("Уведомления о таймере выключены");
    } else {
      void enableTimerNotifications();
    }
  };
  const testTimerNotification = async () => {
    const granted = await ensureTimerNotificationPermission();
    if (!granted) {
      setToast("Windows не разрешила уведомления WinIsland");
      return;
    }
    sendNotification({ title: "WinIsland · Таймер", body: "Тестовое уведомление работает." });
    setToast("Тестовое уведомление отправлено");
  };
  const notifyTimerComplete = () => {
    setTimerRunning(false);
    setTimerDeadline(null);
    setToast("Таймер завершён");
    const notificationEnabled = timerSoundSettingsRef.current.notifications;
    startTimerAlarm();
    if (notificationEnabled) {
      void isPermissionGranted().then(granted => {
        if (granted) sendNotification({ title: "WinIsland · Таймер", body: "Время вышло!" });
      }).catch(() => {});
    }
  };

  const openScreenshot = async (mode: ScreenshotMode) => {
    setScreenshotMode(mode);
    setCaptureSelection(null);
    selectionStartRef.current = null;
    setScreenshotBusy(true);
    try {
      const capture = await invoke<ScreenCapture>("capture_screen");
      if (mode === "full") {
        downloadPng(capture.dataUrl, "WinIsland-screen.png");
        setToast("Скриншот всего экрана сохранён");
        return;
      }
      setScreenshot(capture);
      // Expand the Tauri window to the monitor before showing the selection UI.
      // Previously the dialog was trapped inside the compact 330x46 island window.
      await invoke("set_capture_overlay", { enabled: true });
    } catch (error) {
      setScreenshot(null);
      void invoke("set_capture_overlay", { enabled: false }).catch(() => {});
      setToast("Не удалось открыть выделение: " + (error instanceof Error ? error.message : String(error)).slice(0, 150));
    } finally {
      setScreenshotBusy(false);
    }
  };
  const downloadPng = (dataUrl: string, fileName: string) => {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = fileName;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };
  const closeScreenSelection = () => {
    setScreenshot(null);
    setCaptureSelection(null);
    selectionStartRef.current = null;
    void invoke("set_capture_overlay", { enabled: false }).catch(() => {});
  };
  const saveSelectedRegion = async () => {
    const image = screenshotImageRef.current;
    if (!screenshot || !captureSelection || !image || image.clientWidth === 0 || image.clientHeight === 0) return;
    const scaleX = screenshot.width / image.clientWidth;
    const scaleY = screenshot.height / image.clientHeight;
    const left = Math.max(0, Math.min(screenshot.width - 1, Math.floor(captureSelection.x * scaleX)));
    const top = Math.max(0, Math.min(screenshot.height - 1, Math.floor(captureSelection.y * scaleY)));
    const width = Math.max(1, Math.min(screenshot.width - left, Math.round(captureSelection.width * scaleX)));
    const height = Math.max(1, Math.min(screenshot.height - top, Math.round(captureSelection.height * scaleY)));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      setToast("Не удалось подготовить изображение области");
      return;
    }
    context.drawImage(image, left, top, width, height, 0, 0, width, height);
    const croppedDataUrl = canvas.toDataURL("image/png");
    if (screenshotMode === "qr") {
      setQrBusy(true);
      setQrStatus("Сканирую выделенную область…");
      setQrResults([]);
      closeScreenSelection();
      try {
        const results = await invoke<string[]>("scan_qr_codes", { imageDataUrl: croppedDataUrl });
        setQrResults(results);
        setQrStatus(results.length ? "Найдено QR-кодов: " + results.length : "QR-код в выделенной области не найден");
      } catch (error) {
        setQrResults([]);
        setQrStatus("Не удалось прочитать QR-код: " + (error instanceof Error ? error.message : String(error)).slice(0, 140));
      } finally {
        setQrBusy(false);
      }
      return;
    }
    downloadPng(croppedDataUrl, "WinIsland-region.png");
    closeScreenSelection();
    setToast("Скриншот области сохранён");
  };
  const toggleEffectsFullscreen = () => {
    if (!effectsFullscreen && activeWeatherEffect === "none") {
      setToast("Сначала выбери природное явление");
      return;
    }
    setEffectsFullscreen(value => !value);
  };
  useEffect(() => {
    void invoke("set_effects_overlay", {
      enabled: effectsFullscreen && activeWeatherEffect !== "none",
      effect: activeWeatherEffect,
      density: prefs.weatherDensity,
      speed: prefs.weatherSpeed,
      wind: prefs.weatherWind
    }).catch(error => {
      if (effectsFullscreen) {
        setEffectsFullscreen(false);
        setToast("Не удалось открыть полноэкранный эффект: " + (error instanceof Error ? error.message : String(error)).slice(0, 110));
      }
    });
  }, [effectsFullscreen, activeWeatherEffect, prefs.weatherDensity, prefs.weatherSpeed, prefs.weatherWind]);
  const displayedPosition = media.playbackState === "Playing"
    ? Math.min(media.durationSeconds > 0 ? media.durationSeconds : Number.POSITIVE_INFINITY,
        media.positionSeconds + Math.max(0, (Date.now() - (media.positionUpdatedAtUnixMs > 0 ? media.positionUpdatedAtUnixMs : mediaUpdatedAt)) / 1000))
    : media.positionSeconds;
  const activityName = resolveActivityName(media.available, media.appId, media.title, media.artist, media.album);
  const readShortcutAvatar = (file: File | undefined, onReady: (avatar: string) => void) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) {
      setToast("Для аватарки выбери PNG, JPG, WEBP или GIF");
      return;
    }
    if (file.size > 48 * 1024) {
      setToast("Аватарка должна быть меньше 48 КБ");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setToast("Не удалось прочитать аватарку");
    reader.onload = () => {
      if (typeof reader.result === "string" && reader.result.startsWith("data:image/")) onReady(reader.result);
      else setToast("Файл не распознан как изображение");
    };
    reader.readAsDataURL(file);
  };
  const updateShortcutAvatar = (id: string, file?: File) => {
    readShortcutAvatar(file, avatar => setShortcuts(items => items.map(item => item.id === id ? { ...item, avatar } : item)));
  };
  const addShortcut = () => {
    const title = shortcutTitle.trim();
    let url = shortcutUrl.trim();
    if (!title || !url || shortcuts.length >= 12) return;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url;
    if (!/^(https?:|mailto:|spotify:)/i.test(url)) { setToast("Поддерживаются сайты и ссылки приложений"); return; }
    setShortcuts(items => [...items, { id: String(Date.now()), title, url, avatar: shortcutAvatar || undefined }]);
    setShortcutTitle("");
    setShortcutUrl("");
    setShortcutAvatar("");
    setToast("Ярлык добавлен");
  };
  const companionMood = timerRunning ? "focus" : tab === "notes" ? "writing" : media.playbackState === "Playing" ? "dance" : media.playbackState === "Paused" ? "sleep" : "idle";
  const openAiProvider = async (provider: string) => {
    try {
      await invoke("open_ai_provider_view", { provider });
    } catch (error) {
      setToast("Не удалось открыть ИИ: " + (error instanceof Error ? error.message : String(error)).slice(0, 140));
    }
  };
  // Change the React state immediately; native resizing runs alongside the
  // opening animation and must never block the visible expansion.
  const expandIsland = () => {
    if (expanded || expandInProgressRef.current) return;
    expandInProgressRef.current = true;
    if (hoverLeaveTimeoutRef.current !== null) {
      window.clearTimeout(hoverLeaveTimeoutRef.current);
      hoverLeaveTimeoutRef.current = null;
    }
    const scale = Math.max(0.5, Math.min(0.72, prefs.islandScale));
    const width = Math.ceil(640 * scale + 20);
    const height = Math.ceil(735 * scale + 11);
    setExpanded(true);
    void getCurrentWindow().setSize(new LogicalSize(width, height)).catch(error => {
      setToast("Не удалось подготовить размер острова: " + (error instanceof Error ? error.message : String(error)).slice(0, 100));
    });
    window.requestAnimationFrame(() => { expandInProgressRef.current = false; });
  };
  const collapseIsland = () => {
    if (hoverLeaveTimeoutRef.current !== null) {
      window.clearTimeout(hoverLeaveTimeoutRef.current);
      hoverLeaveTimeoutRef.current = null;
    }
    setExpanded(false);
  };

  // WebView hover events can be lost when a transparent native window changes
  // size. Poll a native hit-test that reads the cursor and window rectangle
  // through the same Win32 API, avoiding mixed DPI coordinate spaces.
  useEffect(() => {
    if (!prefs.expandOnHover) return;
    let active = true;
    let inFlight = false;
    let cursorErrorReported = false;
    const pollCursor = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        const cursorInside = await invoke<boolean>("is_cursor_over_main_window");
        if (!active) return;
        if (cursorInside) {
          if (hoverLeaveTimeoutRef.current !== null) {
            window.clearTimeout(hoverLeaveTimeoutRef.current);
            hoverLeaveTimeoutRef.current = null;
          }
          if (!expanded && !expandInProgressRef.current) void expandIsland();
        } else if (expanded && hoverLeaveTimeoutRef.current === null) {
          hoverLeaveTimeoutRef.current = window.setTimeout(() => {
            hoverLeaveTimeoutRef.current = null;
            void invoke<boolean>("is_cursor_over_main_window").then(stillInside => {
              if (active && !stillInside) collapseIsland();
            }).catch(() => {});
          }, 240);
        }
      } catch (error) {
        if (active && !cursorErrorReported) {
          cursorErrorReported = true;
          setToast("Не удалось определить наведение: " + (error instanceof Error ? error.message : String(error)).slice(0, 100));
        }
      } finally {
        inFlight = false;
      }
    };
    const timer = window.setInterval(() => { void pollCursor(); }, 120);
    void pollCursor();
    return () => {
      active = false;
      window.clearInterval(timer);
      if (hoverLeaveTimeoutRef.current !== null) {
        window.clearTimeout(hoverLeaveTimeoutRef.current);
        hoverLeaveTimeoutRef.current = null;
      }
    };
  }, [prefs.expandOnHover, expanded]);

  const quit = async () => { try { await invoke("quit_app"); } catch { await getCurrentWindow().close(); } };

  return <main
    onPointerEnter={() => {
      if (prefs.expandOnHover) void expandIsland();
    }}
    onMouseEnter={() => {
      if (prefs.expandOnHover) void expandIsland();
    }}
    onMouseMove={() => {
      // WebView2 can miss the initial enter notification after a native resize.
      // Mouse movement over the capsule is an independent, low-cost fallback.
      if (prefs.expandOnHover && !expanded && !expandInProgressRef.current) void expandIsland();
    }}
    className={"desktop-shell theme-" + prefs.theme + " accent-" + prefs.accentColor + (expanded ? " is-expanded" : "") + (prefs.glass ? " glass-enabled" : "") + (prefs.liquid ? " liquid-enabled" : "")} style={{ "--island-wallpaper": (prefs.trackCoverBackground && media.thumbnail) ? "url(" + prefsTrackCoverUrl(media.thumbnail) + ")" : (prefs.wallpaper ? "url(" + prefs.wallpaper + ")" : "none"), "--glass-blur": prefs.blur + "px", "--island-scale": String(prefs.islandScale), "--accent": prefs.theme === "custom" ? prefs.customAccent : undefined, "--accent-rgb": prefs.theme === "custom" ? hexToRgb(prefs.customAccent) : undefined, "--custom-surface": prefs.customSurface, "--custom-background": prefs.customBackground, "--custom-text": prefs.customText } as CSSProperties}>
    <svg className="liquid-filter-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="liquid-wave-edge" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.035" numOctaves="2" seed="8" result="liquid-noise">
            <animate attributeName="baseFrequency" values="0.012 0.035;0.018 0.026;0.012 0.035" dur="9s" repeatCount="indefinite"/>
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="liquid-noise" scale="3" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
      </defs>
    </svg>
    <section className="island">
      <header className="island-compact" onMouseEnter={() => { if (prefs.expandOnHover) void expandIsland(); }} onMouseMove={() => { if (prefs.expandOnHover && !expanded && !expandInProgressRef.current) void expandIsland(); }}>
        <div className="drag-grip" title="Перетащить остров" onMouseDown={event => { if (event.button !== 0) return; event.preventDefault(); void getCurrentWindow().startDragging().catch(() => {}); }}><Grip size={18}/></div>
        <button className="compact-cover" onClick={() => { setTab("home"); expandIsland(); }} aria-label="Открыть главную панель">{media.thumbnail ? <img src={media.thumbnail} alt="Обложка трека"/> : <img className="compact-brand-logo" src="/winisland-star.png" alt="WinIsland"/>}</button>
        <button className="compact-track" onClick={() => { setTab("home"); expandIsland(); }}>
          <strong>{media.available ? media.title || "Без названия" : "WinIsland"}</strong>
          <span>{media.available ? [media.artist || media.album, activityName].filter(Boolean).join(" · ") : "Открой панель · " + clockText}</span>
        </button>
        <span className="compact-live">{prefs.showCompanion && <PixelCat mood={companionMood} color={prefs.companionColor}/>}<span className="compact-clock">{clockText}</span></span>
        <button className={"always-on-top-toggle " + (prefs.pinned ? "active" : "")} type="button" onClick={() => setPrefs(p => ({ ...p, pinned: !p.pinned }))} aria-label={prefs.pinned ? "Отключить режим поверх всех окон" : "Включить режим поверх всех окон"} title={prefs.pinned ? "Поверх всех окон: включено" : "Поверх всех окон: выключено"} aria-pressed={prefs.pinned}><Pin size={13}/></button>
        {effectsFullscreen && <button className="effects-compact-exit" onClick={() => setEffectsFullscreen(false)} aria-label="Выключить полноэкранный эффект" title="Выключить полноэкранный эффект"><X size={13}/></button>}
        <button className="expand-button" onClick={expandIsland} aria-expanded={expanded} aria-label="Открыть остров"><ChevronDown className={expanded ? "turned" : ""} size={17}/></button>
      </header>
      <div className="panel">
        <div className="panel-heading"><div><span className="eyebrow panel-brand"><img src="/winisland-star.png" alt=""/> WINISLAND</span><strong>{clock.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</strong></div><div className="panel-heading-actions"><button className={"icon-button " + (prefs.pinned ? "pinned" : "")} onClick={() => setPrefs(p => ({ ...p, pinned: !p.pinned }))} aria-label={prefs.pinned ? "Открепить окно" : "Закрепить окно"} title={prefs.pinned ? "Открепить окно" : "Закрепить окно"} aria-pressed={prefs.pinned}><Pin size={16}/></button><button className="icon-button" onClick={collapseIsland} aria-label="Свернуть"><X size={16}/></button></div></div>
        <nav className="tab-row" aria-label="Разделы">{TABS.map(({ id, label, icon: Icon }) => <button key={id} className={"tab " + (tab === id ? "active" : "")} onClick={() => setTab(id)}><Icon size={15}/><span>{label}</span></button>)}</nav>
        <div className="page-content" key={tab}>
          {tab === "home" && <section className="home-page">
            <div className="player-hero">
              <div className="hero-art">{media.thumbnail ? <img src={media.thumbnail} alt="Обложка альбома"/> : <Music2 size={42}/>}</div>
              <div className="hero-info"><span className="eyebrow">{media.available ? activityName.toUpperCase() : "МЕДИАПЛЕЕР"}</span><h2>{media.available ? media.title || "Без названия" : "Ничего не воспроизводится"}</h2><p>{media.available ? [media.artist, media.album].filter(Boolean).join(" · ") : "Запусти музыку в поддерживаемом приложении"}</p><small>{media.available ? activityName : "Ожидание активности"}</small></div>
            </div>
            <div className="progress-wrap"><div className="progress-bar"><i style={{ width: (media.durationSeconds > 0 ? Math.min(100, displayedPosition / media.durationSeconds * 100) : 0) + "%" }}/></div><div className="progress-times"><span>{formatTime(displayedPosition)}</span><span>{formatTime(media.durationSeconds)}</span></div></div><div className="player-controls"><button onClick={() => void controlMedia("previous")} disabled={!media.available || mediaBusy} aria-label="Предыдущий"><SkipBack/></button><button className="play-button" onClick={() => void controlMedia("toggle")} disabled={!media.available || mediaBusy} aria-label="Пауза или воспроизведение">{media.playbackState === "Playing" ? <Pause/> : <Play/>}</button><button onClick={() => void controlMedia("next")} disabled={!media.available || mediaBusy} aria-label="Следующий"><SkipForward/></button></div>
            <div className="volume-control"><Volume2 size={16}/><input aria-label="Громкость Windows" type="range" min="0" max="100" value={volume} onChange={e=>setVolume(Number(e.target.value))} onPointerUp={e=>void commitVolume(Number(e.currentTarget.value))} onKeyUp={e=>void commitVolume(Number(e.currentTarget.value))}/><span>{volume}%</span></div>
            <div className="launcher-home"><div className="launcher-heading"><strong>Быстрый запуск</strong><span>{shortcuts.length}/12</span></div><form className="shortcut-form" onSubmit={e => { e.preventDefault(); addShortcut(); }}><input value={shortcutTitle} onChange={e => setShortcutTitle(e.target.value)} placeholder="Название"/><input value={shortcutUrl} onChange={e => setShortcutUrl(e.target.value)} placeholder="Сайт или ссылка приложения"/><button className="primary-button" type="submit" disabled={!shortcutTitle.trim() || !shortcutUrl.trim() || shortcuts.length >= 12}><Plus size={14}/></button><label className="shortcut-avatar-pick" title="Аватарка ярлыка">{shortcutAvatar ? <img src={shortcutAvatar} alt=""/> : <ImageIcon size={15}/>}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={event => { readShortcutAvatar(event.currentTarget.files?.[0], setShortcutAvatar); event.currentTarget.value = ""; }}/></label></form><div className="shortcut-grid">{shortcuts.map(item => <div className="shortcut-tile" key={item.id}><button onClick={() => void openUrl(item.url).catch(() => setToast("Не удалось открыть ссылку"))}>{item.avatar ? <img className="shortcut-avatar" src={item.avatar} alt=""/> : <ExternalLink size={16}/>}<span>{item.title}</span></button><label className="shortcut-avatar-edit" title="Изменить аватарку"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={event => { updateShortcutAvatar(item.id, event.currentTarget.files?.[0]); event.currentTarget.value = ""; }}/><ImageIcon size={11}/></label><button className="shortcut-remove" onClick={() => { setShortcuts(list => list.filter(x => x.id !== item.id)); setToast("Ярлык удалён"); }} aria-label="Удалить ярлык"><X size={12}/></button></div>)}{!shortcuts.length && <div className="shortcut-empty">Добавь YouTube, Spotify, Discord или любой нужный сайт</div>}</div></div><div className="player-foot"><span>{activityName}</span><span>{media.playbackState}</span></div>
          </section>}
{tab === "clipboard" && <section className="tool-page"><div className="section-title"><div><h2>Буфер обмена</h2><p>Недавно считанные фрагменты текста</p></div><div className="clipboard-actions"><button className="primary-button" onClick={() => void addClipboard()}><Copy size={15}/> Считать</button><button className="secondary-button" onClick={() => { setClipboardItems([]); setClipboardStatus("История очищена"); setToast("История удалена"); }} disabled={!clipboardItems.length} aria-label="Очистить историю"><Trash2 size={14}/></button></div></div><div className="clipboard-auto-row"><span><strong>Автосохранение</strong><small>{clipboardAutoCapture ? "Текст копируется в историю, пока WinIsland запущен" : "Выключено — буфер не считывается в фоне"}</small></span><button className={"setting-switch " + (clipboardAutoCapture ? "on" : "")} onClick={() => setClipboardAutoCapture(value => !value)} aria-label="Автосохранение буфера" aria-pressed={clipboardAutoCapture}><i/></button></div><p className="muted">{clipboardStatus}</p>{clipboardItems.length ? <div className="clip-list">{clipboardItems.map((item, i) => <article className="clip-item" key={i}><p>{item}</p><button className="icon-button" onClick={() => void writeText(item).then(() => setToast("Скопировано в буфер")).catch(() => setToast("Не удалось скопировать"))} aria-label="Скопировать"><Copy size={15}/></button></article>)}</div> : <div className="empty-state"><Clipboard size={28}/><strong>История пока пуста</strong><span>Нажми «Считать буфер» после копирования текста</span></div>}</section>}
          {tab === "chat" && <section className="tool-page ai-select-page">
            <div className="section-title"><div><h2>Выбор ИИ</h2><p>Выбери сервис, чтобы открыть его страницу в WinIsland</p></div></div>
            <div className="ai-provider-grid">
              {AI_PROVIDER_CARDS.map(provider => provider.accessible
                ? <button className={"ai-provider-card ai-provider-card-" + provider.id} key={provider.id} type="button" onClick={() => void openAiProvider(provider.id)}>
                    <AiProviderMark provider={provider.id}/>
                    <span className="ai-provider-copy"><strong>{provider.name}</strong><small>Открыть страницу и войти</small><em>{provider.note}</em></span>
                    <span className="ai-provider-arrow">↗</span>
                  </button>
                : <div className={"ai-provider-card ai-provider-card-" + provider.id + " is-unavailable"} key={provider.id} aria-disabled="true">
                    <AiProviderMark provider={provider.id}/>
                    <span className="ai-provider-copy"><strong>{provider.name}</strong><small>Сейчас недоступен</small><em>{provider.note}</em></span>
                    <span className="ai-provider-lock" aria-hidden="true">⌑</span>
                  </div>
              )}
            </div>
            <p className="ai-age-note">WinIsland не обходит возрастные ограничения и правила сервисов. ChatGPT требует согласия родителя или опекуна для пользователей младше 18 лет. Некоторые сайты могут попросить войти в аккаунт.</p>
          </section>}
          {tab === "identify" && <section className="tool-page identify-page"><div className="section-title"><div><h2>Узнать трек</h2><p>Распознавание музыки через микрофон</p></div><span className="status-pill">AudD</span></div><div className="identify-token-block"><label htmlFor="audd-api-token">Токен AudD</label><div className="identify-token-row"><input id="audd-api-token" type="password" autoComplete="off" spellCheck={false} value={auddToken} onChange={event => setAuddToken(event.target.value)} placeholder="Вставь API-токен"/><button className="secondary-button" type="button" onClick={() => void openUrl("https://dashboard.audd.io/").catch(() => setRecognitionStatus("Не удалось открыть сайт AudD."))}>Получить</button></div><small>Токен хранится только в памяти WinIsland до закрытия приложения.</small></div><div className="identify-action-card"><div className="identify-mic-icon"><Mic size={30}/></div><strong>{recognitionPhase === "permission" ? "Подключаю микрофон…" : recognitionPhase === "recording" ? "Слушаю фрагмент…" : recognitionPhase === "processing" ? "Распознаю трек…" : recognizedTrack?.found ? "Музыка распознана" : "Что сейчас играет?"}</strong><p>{recognitionPhase === "recording" && recognitionCountdown > 0 ? "Осталось записать: " + recognitionCountdown + " сек." : recognitionStatus}</p><div className="identify-action-buttons"><button className="primary-button identify-start-button" type="button" onClick={() => void identifyTrack()} disabled={!auddToken.trim() || recognitionBusy}>{recognitionBusy ? recognitionPhase === "processing" ? "Распознаю…" : "Запись…" : "Распознать песню · F8"}</button>{recognitionBusy && (recognitionPhase === "permission" || recognitionPhase === "recording") && <button className="secondary-button identify-cancel-button" type="button" onClick={cancelTrackRecognition}>Отменить</button>}</div></div>{recognizedTrack?.found && <div className="recognized-track"><span className="eyebrow">НАЙДЕННЫЙ ТРЕК</span><strong>{recognizedTrack.title || "Без названия"}</strong><span>{recognizedTrack.artist || "Исполнитель не указан"}{recognizedTrack.album ? " · " + recognizedTrack.album : ""}</span><div className="recognized-links">{recognizedTrack.spotifyUrl && <button className="secondary-button" type="button" onClick={() => void openUrl(recognizedTrack.spotifyUrl!).catch(() => {})}>Spotify <ExternalLink size={13}/></button>}{recognizedTrack.appleMusicUrl && <button className="secondary-button" type="button" onClick={() => void openUrl(recognizedTrack.appleMusicUrl!).catch(() => {})}>Apple Music <ExternalLink size={13}/></button>}{recognizedTrack.songLink && <button className="secondary-button" type="button" onClick={() => void openUrl(recognizedTrack.songLink!).catch(() => {})}>Открыть трек <ExternalLink size={13}/></button>}</div></div>}<p className="muted identify-privacy">Запись длится 9 секунд и запускается кнопкой или клавишей F8. Глобальная F8 открывает WinIsland, даже когда активно другое окно; если клавиша занята другой программой, можно воспользоваться кнопкой. Аудиофрагмент отправляется AudD для поиска совпадения; постоянного прослушивания нет.</p></section>}
          {tab === "notes" && <section className="tool-page notes-timer-page"><div className="notes-column"><div className="section-title"><div><h2>Блокнот</h2><p>Автосохранение на этом компьютере</p></div><span className="status-pill"><Check size={13}/></span></div><textarea className="notes-area" value={note} onChange={e => setNote(e.target.value)} placeholder="Запиши идею, список дел или важную мысль…"/></div><aside className="timer-column"><span className="eyebrow">ТАЙМЕР</span><div className="timer-display" role="timer" aria-live="off">{formatTime(remaining)}</div><div className="timer-presets">{[60,300,600,1500].map(v => <button key={v} className={seconds === v ? "selected" : ""} disabled={timerRunning} onClick={() => { stopTimerAlarm(); setSeconds(v); setRemaining(v); setTimerDeadline(null); }}>{v === 60 ? "1м" : v === 300 ? "5м" : v === 600 ? "10м" : "25м"}</button>)}</div><form className="timer-custom" onSubmit={event => { event.preventDefault(); const minutes = Number(customMinutes); if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180 || timerRunning) return; const value = minutes * 60; stopTimerAlarm(); setSeconds(value); setRemaining(value); setTimerDeadline(null); }}><label htmlFor="timer-custom-minutes">Минуты</label><div><input id="timer-custom-minutes" type="number" min="1" max="180" step="1" value={customMinutes} disabled={timerRunning} onChange={event => setCustomMinutes(event.target.value)}/></div></form><div className="timer-actions"><button className="primary-button" onClick={() => { if (timerRunning) { if (timerDeadline !== null) setRemaining(Math.max(0, Math.ceil((timerDeadline - Date.now()) / 1000))); setTimerRunning(false); setTimerDeadline(null); } else { stopTimerAlarm(); const value = remaining === 0 ? seconds : remaining; setRemaining(value); if (timerNotificationEnabled) void ensureTimerNotificationPermission(); setTimerDeadline(Date.now() + value * 1000); setTimerRunning(true); } }}>{timerRunning ? "Пауза" : remaining === 0 ? "Повтор" : "Старт"}</button><button className="secondary-button" onClick={() => { stopTimerAlarm(); setTimerRunning(false); setTimerDeadline(null); setRemaining(seconds); }}>Сброс</button></div>{timerAlarmActive && <button className="secondary-button timer-alarm-stop" type="button" onClick={stopTimerAlarm}>Отключить звук</button>}<details className="timer-sound-settings"><summary><Volume2 size={14}/> Звук и уведомления <ChevronDown size={13}/></summary><div className="timer-sound-controls"><div className="timer-sound-file-row"><label className="upload-button"><Music2 size={14}/><span>{timerSoundName || "Выбрать свой звук"}</span><input type="file" accept="audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/mp4,audio/aac,.mp3,.wav,.ogg,.webm,.m4a,.aac" onChange={event => { void chooseTimerSound(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }}/></label>{timerSoundName && <button className="icon-button" type="button" onClick={() => void clearTimerSound()} aria-label="Удалить свой звук" title="Удалить свой звук"><Trash2 size={13}/></button>}<button className="icon-button" type="button" onClick={() => void playTimerCompletionSound()} disabled={timerAlarmActive} aria-label="Прослушать звук таймера" title="Прослушать звук таймера"><Play size={13}/></button></div><div className="timer-volume-setting"><label htmlFor="timer-sound-volume">Громкость звука</label><input id="timer-sound-volume" type="range" min="0" max="100" value={timerSoundVolume} onChange={event => setTimerSoundVolume(Number(event.target.value))}/><b>{timerSoundVolume}%</b></div><div className="timer-notification-setting"><div><strong>Уведомление Windows</strong><small>{timerNotificationEnabled ? "Показывать при завершении таймера" : "Выключено"}</small></div><button className={"setting-switch " + (timerNotificationEnabled ? "on" : "")} type="button" onClick={toggleTimerNotifications} aria-label="Уведомление Windows" aria-pressed={timerNotificationEnabled}><i/></button></div><button className="secondary-button timer-notification-test" type="button" onClick={() => void testTimerNotification()}><Bell size={13}/> Проверить уведомление</button><p>Свой звук: MP3, WAV, OGG, WEBM, M4A или AAC до 4 МБ. Без выбранного файла используется стандартный сигнал.</p></div></details></aside></section>}
          
          {tab === "weather" && <section className="tool-page weather-page"><div className="section-title"><div><h2>Погода</h2><p>Выбери город или населённый пункт</p></div></div><form className="weather-search" onSubmit={event => { event.preventDefault(); void loadWeather(); }}><input aria-label="Город или населённый пункт" value={weatherPlace} onChange={event => setWeatherPlace(event.target.value)} placeholder="Например, Варшава или Гданьск"/><button className="primary-button" type="submit" disabled={weatherBusy}>{weatherBusy ? "Поиск…" : "Показать"}</button></form>{weather.startsWith("{") ? (() => { const w = JSON.parse(weather); const condition = weatherPresentation(Number(w.code)); const WeatherIcon = condition.icon; return <div className="weather-card"><div className="weather-location"><CloudSun size={14}/>{w.place}</div><WeatherIcon size={38}/><strong>{w.temperature}°C</strong><span>{condition.label} · ощущается как {w.feels}°C</span><div className="weather-stats"><span>Влажность <b>{w.humidity}%</b></span><span>Ветер <b>{w.wind} км/ч</b></span><span>Сегодня <b>{w.low}° / {w.high}°</b></span></div><button className="secondary-button weather-refresh" onClick={() => void loadWeather()} disabled={weatherBusy}><RotateCcw size={13}/> Обновить прогноз</button></div>; })() : <div className="empty-state"><CloudSun size={34}/><strong>{weather || "Укажи место для прогноза"}</strong><span>Локация сохраняется на этом устройстве. Геолокация Windows не используется.</span></div>}<p className="muted weather-attribution">Прогноз погоды: <button type="button" className="weather-attribution-link" onClick={() => void openUrl("https://open-meteo.com/").catch(() => setToast("Не удалось открыть Open-Meteo."))}>Open-Meteo</button>. Данные доступны по лицензии <button type="button" className="weather-attribution-link" onClick={() => void openUrl("https://creativecommons.org/licenses/by/4.0/").catch(() => setToast("Не удалось открыть лицензию CC BY 4.0."))}>CC BY 4.0</button>.</p></section>}
          {tab === "system" && <section className="tool-page">
            <div className="section-title"><div><h2>Система</h2><p>Состояние устройства, снимки экрана и системные инструменты</p></div></div>
            <div className="system-list">
              <div><Wifi/><span>Интернет</span><b>{online ? "Подключён" : "Нет подключения"}</b></div>
              <div><Bluetooth/><span>Bluetooth</span><b>{bluetooth}</b></div>
              <div><Battery/><span>Батарея</span><b>{battery}</b></div>
              <div><Moon/><span>Тема Windows</span><b>{window.matchMedia("(prefers-color-scheme: dark)").matches ? "Тёмная" : "Светлая"}</b></div>
              <div><Settings2/><span>Автозапуск</span><button className={"setting-switch " + (startup ? "on" : "")} onClick={() => void toggleStartup()} aria-label="Автозапуск" aria-pressed={startup}><i/></button></div>
              <div><Pin/><span>Поверх всех окон</span><button className={"setting-switch " + (prefs.pinned ? "on" : "")} onClick={() => setPrefs(p => ({ ...p, pinned: !p.pinned }))} aria-label="Поверх всех окон" aria-pressed={prefs.pinned}><i/></button></div>
            </div>
            <div className="system-tool-grid">
              <button className="system-tool-card" type="button" onClick={() => void openScreenshot("full")} disabled={screenshotBusy}>
                <Monitor size={20}/><strong>Скриншот экрана</strong><small>{screenshotBusy ? "Создаю снимок…" : "Сохранить весь основной монитор"}</small>
              </button>
              <button className="system-tool-card" type="button" onClick={() => void openScreenshot("region")} disabled={screenshotBusy}>
                <Crop size={20}/><strong>Скриншот по области</strong><small>Выделить нужный фрагмент экрана</small>
              </button>
              <button className="system-tool-card" type="button" onClick={() => void openScreenshot("qr")} disabled={screenshotBusy || qrBusy}>
                <QrCode size={20}/><strong>Сканировать QR-код</strong><small>{qrBusy ? "Читаю выделенную область…" : "Выделить QR-код рамкой, как в Win+Shift+S"}</small>
              </button>
            </div>
            {qrStatus && <div className="qr-results"><strong>{qrStatus}</strong>{qrResults.map((value, index) => <div className="qr-result-item" key={index}><span>{value}</span><button className="icon-button" type="button" onClick={() => void writeText(value).then(() => setToast("Содержимое QR-кода скопировано")).catch(() => setToast("Не удалось скопировать"))} aria-label="Скопировать результат QR-кода"><Copy size={14}/></button></div>)}</div>}
            <div className="system-actions"><button className="secondary-button" onClick={() => void invoke("restart_app").catch(() => setToast("Не удалось перезапустить остров"))}><RotateCcw size={15}/> Перезапустить остров</button><button className="danger-button" onClick={() => void quit()}><Power size={15}/> Выключить остров</button></div>
            <p className="muted">Скриншоты сохраняются как PNG. QR-содержимое показывается как текст и само по себе не открывает ссылки.</p>
          </section>}
          {tab === "appearance" && <section className="tool-page appearance-page">
            <div className="section-title"><div><h2>Оформление</h2><p>Настрой внешний вид и атмосферу острова</p></div></div>
            <div className="appearance-subtabs"><button className={appearanceTab === "visual" ? "selected" : ""} onClick={() => setAppearanceTab("visual")}>Внешний вид</button><button className={appearanceTab === "effects" ? "selected" : ""} onClick={() => setAppearanceTab("effects")}>Погодные явления</button></div>
            {appearanceTab === "visual" ? <>
              <div className="appearance-block"><strong>Тема</strong><div className="theme-options">{([{id:"dark",label:"Тёмная"},{id:"light",label:"Светлая"},{id:"winter",label:"Зима"},{id:"autumn",label:"Осень"},{id:"christmas",label:"Рождество"},{id:"custom",label:"Своя палитра"}] as {id:ThemeId;label:string}[]).map(t => <button key={t.id} className={"theme-choice theme-choice-"+t.id+(prefs.theme===t.id?" selected":"")} onClick={() => setPrefs(p => ({...p,theme:t.id,snowEnabled:t.id==="winter"?true:p.snowEnabled}))}>{t.label}</button>)}</div></div>
              {prefs.theme === "custom" && <div className="appearance-block"><strong>Своя палитра</strong><div className="custom-color-grid"><label>Акцент<input type="color" value={prefs.customAccent} onChange={e => setPrefs(p=>({...p,customAccent:e.target.value}))}/></label><label>Панели<input type="color" value={prefs.customSurface} onChange={e => setPrefs(p=>({...p,customSurface:e.target.value}))}/></label><label>Фон<input type="color" value={prefs.customBackground} onChange={e => setPrefs(p=>({...p,customBackground:e.target.value}))}/></label><label>Текст<input type="color" value={prefs.customText} onChange={e => setPrefs(p=>({...p,customText:e.target.value}))}/></label></div></div>}
              <div className="appearance-block"><strong>Размер острова: {Math.round(prefs.islandScale * 100)}%</strong><input className="range-control" type="range" min="0.5" max="0.72" step="0.02" value={prefs.islandScale} onChange={e => setPrefs(p => ({...p,islandScale:Number(e.target.value)}))}/><p className="muted">Меняет размер острова и открытой панели целиком</p></div>
              <div className="appearance-block setting-line"><div><strong>Пиксельный компаньон</strong><small>Кот меняет поведение во время музыки, работы и таймера</small></div><button className={"setting-switch "+(prefs.showCompanion?"on":"")} onClick={() => setPrefs(p=>({...p,showCompanion:!p.showCompanion}))}><i/></button></div>
              {(prefs.showCompanion || prefs.fullscreenCompanion) && <div className="appearance-block cat-colour-block"><strong>Цвет котика</strong><div className="cat-colour-row"><PixelCat mood="idle" color={prefs.companionColor}/><label>Свой цвет<input aria-label="Свой цвет котика" type="color" value={prefs.companionColor} onChange={event => setPrefs(p=>({...p,companionColor:event.target.value}))}/></label></div><div className="cat-colour-swatches">{(["#d88b4f","#8b7cff","#65c3a5","#f08aa8","#79aaff","#d6d9e2","#33333d"] as string[]).map(color => <button type="button" key={color} className={"cat-colour-swatch"+(prefs.companionColor.toLowerCase()===color?" selected":"")} style={{background:color}} onClick={()=>setPrefs(p=>({...p,companionColor:color}))} aria-label={"Цвет котика "+color} aria-pressed={prefs.companionColor.toLowerCase()===color}/>)}</div></div>}

              <div className="appearance-block setting-line">
                <div><strong>Большой котик на весь экран</strong><small>Отдельный кот будет гулять по рабочему столу. Перетащи его мышью, чтобы выбрать место.</small></div>
                <button className={"setting-switch " + (prefs.fullscreenCompanion ? "on" : "")} role="switch" aria-label="Большой котик на весь экран" aria-checked={prefs.fullscreenCompanion} onClick={() => setPrefs(p => ({ ...p, fullscreenCompanion: !p.fullscreenCompanion }))}><i/></button>
              </div>
              {prefs.fullscreenCompanion && <div className="appearance-block">
                <strong>Размер большого котика: {prefs.companionSize}px</strong>
                <input className="range-control" type="range" min="130" max="250" step="10" value={prefs.companionSize} onChange={event => setPrefs(p => ({ ...p, companionSize: Number(event.target.value) }))}/>
                <p className="muted">Размер не влияет на маленького кота возле часов. Положение большого котика сохраняется автоматически.</p>
              </div>}
              <div className="appearance-block setting-line"><div><strong>Эффект стекла</strong><small>Размытие фона острова</small></div><button className={"setting-switch "+(prefs.glass?"on":"")} onClick={() => setPrefs(p=>({...p,glass:!p.glass}))}><i/></button></div>
              <div className="appearance-block setting-line"><div><strong>Жидкий остров</strong><small>Переливы света, глубокое стекло и мягкая текучая анимация</small></div><button className={"setting-switch "+(prefs.liquid?"on":"")} onClick={() => setPrefs(p=>({...p,liquid:!p.liquid}))}><i/></button></div>
              {prefs.glass && <div className="appearance-block"><strong>Сила размытия: {prefs.blur}px</strong><input className="range-control" type="range" min="0" max="40" value={prefs.blur} onChange={e=>setPrefs(p=>({...p,blur:Number(e.target.value)}))}/></div>}
              <div className="appearance-block"><strong>Акцентный цвет</strong><div className="accent-options">{(["violet","blue","teal","rose"] as AccentColor[]).map(c => <button key={c} className={"accent-swatch " + c + (prefs.accentColor === c ? " selected" : "")} onClick={() => setPrefs(p => ({ ...p, accentColor: c }))} aria-label={c}/>)}</div></div>
              <div className="appearance-block setting-line"><div><strong>Обложка текущей активности на фон</strong><small>Использовать обложку текущего трека или медиаприложения, когда она доступна</small></div><button className={"setting-switch "+(prefs.trackCoverBackground?"on":"")} role="switch" aria-label="Обложка текущей активности на фон" aria-checked={prefs.trackCoverBackground} onClick={() => setPrefs(p=>({...p,trackCoverBackground:!p.trackCoverBackground}))}><i/></button></div>
              <div className="appearance-block"><strong>Фото или GIF для фона</strong><label className="upload-button"><ImageIcon size={16}/> Выбрать изображение<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e => { setWallpaper(e.target.files?.[0]); e.currentTarget.value = ""; }}/></label>{prefs.wallpaperName && <div className="wallpaper-current"><span>{prefs.wallpaperName}</span><button className="icon-button" onClick={() => { setPrefs(p => ({ ...p, wallpaper: "", wallpaperName: "" })); setToast("Файл фона удалён"); }}><X size={14}/></button></div>}<p className="muted">Поддерживаются PNG, JPG, WEBP и GIF до 3 МБ. Фон хранится локально.</p></div>
              <div className="appearance-block setting-line"><div><strong>Раскрывать при наведении</strong><small>Автоматически открывать панель</small></div><button className={"setting-switch " + (prefs.expandOnHover ? "on" : "")} onClick={() => setPrefs(p => ({ ...p, expandOnHover: !p.expandOnHover }))}><i/></button></div>
              <div className="appearance-block setting-line"><div><strong>24-часовой формат</strong><small>Например, 18:45</small></div><button className={"setting-switch " + (prefs.clock24Hour ? "on" : "")} onClick={() => setPrefs(p => ({ ...p, clock24Hour: !p.clock24Hour }))}><i/></button></div>
            </> : <>
              <div className="appearance-block"><strong>Выбери атмосферу</strong><p className="muted">В обычном режиме частицы видны в окне острова. В полноэкранном режиме используется отдельный прозрачный слой на мониторе.</p><div className="weather-effect-grid">
                {([{id:"none",label:"Выключено",symbol:"○"},{id:"rain",label:"Дождь",symbol:"🌧️"},{id:"autumn",label:"Листопад",symbol:"🍂"},{id:"snow",label:"Снег",symbol:"❄️"},{id:"sakura",label:"Сакура",symbol:"🌸"}] as {id:WeatherEffect;label:string;symbol:string}[]).map(effect => <button key={effect.id} className={"weather-effect-choice effect-"+effect.id+(prefs.weatherEffect===effect.id?" selected":"")} onClick={() => setPrefs(p=>({...p,weatherEffect:effect.id,snowEnabled:effect.id === "none" ? false : p.snowEnabled}))}><span>{effect.symbol}</span><strong>{effect.label}</strong></button>)}
              </div></div>
              <div className="appearance-block"><strong>Количество частиц: {prefs.weatherDensity}</strong><input className="range-control" type="range" min="12" max="240" step="4" value={prefs.weatherDensity} onChange={event => setPrefs(p => ({...p, weatherDensity: Number(event.target.value)}))}/><p className="muted">Больше частиц — более плотный эффект</p></div>
              <div className="appearance-block"><strong>Скорость: {prefs.weatherSpeed.toFixed(1)}×</strong><input className="range-control" type="range" min="0.4" max="2.5" step="0.1" value={prefs.weatherSpeed} onChange={event => setPrefs(p => ({...p, weatherSpeed: Number(event.target.value)}))}/></div>
              <div className="appearance-block"><strong>Ветер: {Math.round(prefs.weatherWind)}%</strong><input className="range-control" type="range" min="0" max="100" step="1" value={prefs.weatherWind} onChange={event => setPrefs(p => ({...p, weatherWind: Number(event.target.value)}))}/></div>
              <div className="appearance-block setting-line"><div><strong>Показать явление на весь монитор</strong><small>Прозрачный слой, остров остаётся доступным</small></div><button className={"setting-switch "+(effectsFullscreen?"on":"")} disabled={activeWeatherEffect === "none"} onClick={toggleEffectsFullscreen}><i/></button></div>
              <button className="secondary-button effects-fullscreen-button" disabled={activeWeatherEffect === "none"} onClick={toggleEffectsFullscreen}>{effectsFullscreen ? "Выключить полноэкранный эффект" : "Показать на весь монитор"}</button>
            </>}
          </section>}
        </div>
        <footer className="panel-footer"><span className="brand-lockup"><img src="/winisland-star.png" alt=""/> WINISLAND DESKTOP</span><span>0.2.8 PREVIEW</span></footer>
      </div>
    </section>
    {activeWeatherEffect !== "none" && !effectsFullscreen && <div className={"weather-overlay weather-" + activeWeatherEffect} style={{"--weather-wind": ((prefs.weatherWind - 50) * 0.3) + "vw"} as CSSProperties} aria-hidden="true">{Array.from({length: prefs.weatherDensity}, (_, i) => <span key={i} style={{ left: ((i * 37) % 101) + "%", animationDelay: (-((i * 7) % 31) / 10) + "s", animationDuration: ((activeWeatherEffect === "rain" ? 1.3 + (i % 5) * 0.22 : 5.5 + (i % 7) * 0.8) / prefs.weatherSpeed) + "s" }}/>)}</div>}
     {screenshot && <div className="screenshot-dialog-backdrop">
       <section className="screenshot-dialog capture-selection" role="dialog" aria-modal="true" aria-label={screenshotMode === "qr" ? "Выделение QR-кода" : "Скриншот по области"}>
         <div className="screenshot-dialog-heading"><div><strong>{screenshotMode === "qr" ? "Выдели QR-код рамкой" : "Выдели область экрана"}</strong><small>Перетащи мышью, как в Win+Shift+S · Esc — отмена</small></div><button className="icon-button" type="button" onClick={closeScreenSelection} aria-label="Закрыть"><X size={16}/></button></div>
         <div className="screenshot-preview-stage">
           <div className="screenshot-preview-frame"
             onPointerDown={event => {
               if (!event.isPrimary || event.button !== 0) return;
               event.preventDefault();
               const bounds = event.currentTarget.getBoundingClientRect();
               const point = { x: Math.max(0, Math.min(bounds.width, event.clientX - bounds.left)), y: Math.max(0, Math.min(bounds.height, event.clientY - bounds.top)) };
               selectionStartRef.current = point;
               setCaptureSelection({ ...point, width: 0, height: 0 });
               event.currentTarget.setPointerCapture(event.pointerId);
             }}
             onPointerMove={event => {
               if (!event.isPrimary) return;
               const start = selectionStartRef.current;
               if (!start) return;
               const bounds = event.currentTarget.getBoundingClientRect();
               const x = Math.max(0, Math.min(bounds.width, event.clientX - bounds.left));
               const y = Math.max(0, Math.min(bounds.height, event.clientY - bounds.top));
               setCaptureSelection({ x: Math.min(start.x, x), y: Math.min(start.y, y), width: Math.abs(x - start.x), height: Math.abs(y - start.y) });
             }}
             onPointerUp={event => {
               if (!event.isPrimary) return;
               const start = selectionStartRef.current;
               if (!start) return;
               const bounds = event.currentTarget.getBoundingClientRect();
               const x = Math.max(0, Math.min(bounds.width, event.clientX - bounds.left));
               const y = Math.max(0, Math.min(bounds.height, event.clientY - bounds.top));
               setCaptureSelection({ x: Math.min(start.x, x), y: Math.min(start.y, y), width: Math.abs(x - start.x), height: Math.abs(y - start.y) });
               selectionStartRef.current = null;
             }}
             onPointerCancel={() => {
               selectionStartRef.current = null;
               setCaptureSelection(null);
             }}>
             <img ref={screenshotImageRef} src={screenshot.dataUrl} alt="Рабочий стол для выделения области" draggable={false}/>
             {captureSelection && <div className="screenshot-region-selection" style={{ left: captureSelection.x, top: captureSelection.y, width: captureSelection.width, height: captureSelection.height }}/>}
           </div>
         </div>
         <div className="screenshot-dialog-actions"><button className="secondary-button" type="button" onClick={closeScreenSelection}>Отмена</button>
           <button className="primary-button" type="button" disabled={!captureSelection || captureSelection.width < 4 || captureSelection.height < 4} onClick={() => void saveSelectedRegion()}>{screenshotMode === "qr" ? "Прочитать QR-код" : "Сохранить область"}</button>
         </div>
       </section>
     </div>}
     {toast && <div className="toast">{toast}</div>}
  </main>;
}


export default function App() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("aiBrowserToolbar") === "1") return <AiBrowserToolbar />;
  if (params.get("companion") === "1") return <FullscreenCatOverlay />;
  return <IslandApp />;
}
