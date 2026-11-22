import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { disable as disableAutostart, enable as enableAutostart, isEnabled as isAutostartEnabled } from "@tauri-apps/plugin-autostart";
import { LogicalPosition, LogicalSize } from "@tauri-apps/api/dpi";
import winislandLogo from "/winisland-logo.png";
import { Battery, Bell, CalendarDays, ChevronDown, Command, Moon, Music2, Pause, Play, Settings2, SkipBack, SkipForward, Wifi, X } from "lucide-react";

type ClockParts = { time: string; date: string };
type BatteryStatus = { percentage: number | null; state: string };
type MediaSession = { available: boolean; title: string; artist: string; album: string; appId: string; playbackState: string; thumbnail: string | null };
type AccentColor = "violet" | "blue" | "teal" | "rose";
type Preferences = { clock24Hour: boolean; expandOnHover: boolean; showShortcutHint: boolean; accentColor: AccentColor };
const DEFAULT_PREFERENCES: Preferences = { clock24Hour: true, expandOnHover: true, showShortcutHint: true, accentColor: "violet" };
const emptyMedia: MediaSession = { available: false, title: "", artist: "", album: "", appId: "", playbackState: "Unavailable", thumbnail: null };

function loadPreferences(): Preferences {
  try {
    const saved = localStorage.getItem("winisland.preferences");
    if (!saved) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(saved) as Partial<Preferences>;
    const accentColor = (["violet", "blue", "teal", "rose"] as const).includes(parsed.accentColor as AccentColor)
      ? parsed.accentColor as AccentColor
      : DEFAULT_PREFERENCES.accentColor;
    return { ...DEFAULT_PREFERENCES, ...parsed, accentColor };
  } catch { return DEFAULT_PREFERENCES; }
}

function getClock(clock24Hour: boolean): ClockParts {
  const now = new Date();
  return {
    time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: !clock24Hour }),
    date: now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })
  };
}

export default function App() {
  const [expanded, setExpanded] = useState(false);
  const [preferences, setPreferences] = useState<Preferences>(loadPreferences);
  const [clock, setClock] = useState(() => getClock(preferences.clock24Hour));
  const [activeTab, setActiveTab] = useState<"overview" | "tools" | "settings">("overview");
  const [battery, setBattery] = useState<BatteryStatus>({ percentage: null, state: "Unavailable" });
  const [online, setOnline] = useState(navigator.onLine);
  const [notificationStatus, setNotificationStatus] = useState("Enable Windows notifications");
  const [launchAtStartup, setLaunchAtStartup] = useState(false);
  const [startupStatus, setStartupStatus] = useState("Checking startup setting");
  const [media, setMedia] = useState<MediaSession>(emptyMedia);
  const [mediaBusy, setMediaBusy] = useState(false);

  const refreshMedia = async () => {
    try { setMedia(await invoke<MediaSession>("get_media_session")); }
    catch { setMedia(emptyMedia); }
  };

  const controlMedia = async (action: "toggle" | "next" | "previous") => {
    if (mediaBusy || !media.available) return;
    setMediaBusy(true);
    try { await invoke<boolean>("control_media", { action }); await refreshMedia(); }
    catch { /* The active media app may not support every transport command. */ }
    finally { setMediaBusy(false); }
  };

  useEffect(() => {
    void isAutostartEnabled()
      .then(enabled => { setLaunchAtStartup(enabled); setStartupStatus(enabled ? "Enabled" : "Disabled"); })
      .catch(() => setStartupStatus("Unavailable"));
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(getClock(preferences.clock24Hour)), 1000);
    return () => window.clearInterval(timer);
  }, [preferences.clock24Hour]);

  useEffect(() => {
    localStorage.setItem("winisland.preferences", JSON.stringify(preferences));
  }, [preferences]);

  useEffect(() => {
    const refreshBattery = () => {
      void invoke<BatteryStatus>("get_battery_status")
        .then(setBattery)
        .catch(() => setBattery({ percentage: null, state: "Unavailable" }));
    };
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    refreshBattery();
    const timer = window.setInterval(refreshBattery, 30000);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    void refreshMedia();
    const timer = window.setInterval(() => void refreshMedia(), 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const resizeIsland = async () => {
      const window = getCurrentWindow();
      await window.setSize(new LogicalSize(564, expanded ? 560 : 104));
      const x = Math.max(0, Math.round((screen.width - 564) / 2));
      await window.setPosition(new LogicalPosition(x, 8));
    };
    void resizeIsland();
  }, [expanded]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
      if ((event.ctrlKey || event.metaKey) && event.key === "ArrowDown") setExpanded(value => !value);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleStartup = async () => {
    const next = !launchAtStartup;
    setStartupStatus("Saving setting…");
    try {
      if (next) await enableAutostart();
      else await disableAutostart();
      const enabled = await isAutostartEnabled();
      setLaunchAtStartup(enabled);
      setStartupStatus(enabled ? "Enabled" : "Disabled");
    } catch {
      setStartupStatus("Could not update startup setting");
    }
  };

  const enableNotifications = async () => {
    if (!("Notification" in window)) {
      setNotificationStatus("Not supported on this system");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        setNotificationStatus("Enabled");
        try {
          new Notification("WinIsland", { body: "Desktop notifications are enabled." });
        } catch {
          // Permission can be granted even when the WebView cannot show this test notification.
        }
      } else {
        setNotificationStatus(permission === "denied" ? "Blocked in Windows settings" : "Not enabled");
      }
    } catch {
      setNotificationStatus("Permission request failed");
    }
  };
  return (
    <main className={`desktop-shell accent-${preferences.accentColor} ${expanded ? "is-expanded" : ""}`}>
      <section
        className="island"
        onMouseEnter={() => { if (preferences.expandOnHover) setExpanded(true); }}
        onMouseLeave={() => { if (preferences.expandOnHover) setExpanded(false); }}
        aria-label="WinIsland"
      >
        <button className="island-compact" onClick={() => setExpanded(value => !value)} aria-expanded={expanded}>
          <span className="brand-mark"><img src={winislandLogo} alt="" /></span>
          <span className="compact-center">
            <span className="compact-title">WinIsland</span>
            <span className="compact-subtitle">Your desktop, in focus</span>
          </span>
          <span className="compact-right"><span className="live-dot" />{clock.time}</span>
          <ChevronDown className={`expand-chevron ${expanded ? "turned" : ""}`} size={15} />
        </button>

        <div className="panel" aria-hidden={!expanded}>
          <div className="panel-topline">
            <div>
              <div className="eyebrow">WINISLAND DESKTOP</div>
              <div className="panel-date">{clock.date}</div>
            </div>
            <button className="icon-button close-button" onClick={() => setExpanded(false)} aria-label="Close panel"><X size={16} /></button>
          </div>

          <div className="tab-row">
            <button className={activeTab === "overview" ? "tab active" : "tab"} onClick={() => setActiveTab("overview")}>Overview</button>
            <button className={activeTab === "tools" ? "tab active" : "tab"} onClick={() => setActiveTab("tools")}>Quick tools</button>
            <button className={activeTab === "settings" ? "tab active" : "tab"} onClick={() => setActiveTab("settings")}>Settings</button>
          </div>

          {activeTab === "overview" ? (
            <>
              <div className="welcome-card">
                <div className="welcome-copy">
                  <span className="eyebrow">A LITTLE MORE ROOM</span>
                  <strong>Everything at a glance.</strong>
                  <span>Your new desktop companion is ready.</span>
                </div>
                <div className="orbital-art"><span /><i /><b /></div>
              </div>
              <div className="widget-grid">
                <div className="widget-card">
                  <div className="widget-icon purple"><CalendarDays size={17} /></div>
                  <span className="widget-label">TODAY</span>
                  <strong>{new Date().getDate()}</strong>
                  <small>{new Date().toLocaleDateString([], { month: "long" })}</small>
                </div>
                <div className="widget-card">
                  <div className="widget-icon green"><Wifi size={17} /></div>
                  <span className="widget-label">CONNECTION</span>
                  <strong>{online ? "Online" : "Offline"}</strong>
                  <small>Network connection</small>
                </div>
                <div className="widget-card">
                  <div className="widget-icon blue"><Battery size={17} /></div>
                  <span className="widget-label">POWER</span>
                  <strong>{battery.percentage === null ? "—" : String(battery.percentage) + "%"}</strong>
                  <small>{battery.state === "Unavailable" ? "Battery unavailable" : battery.state}</small>
                </div>
              </div>
              <div className="now-playing">
                <div className="album-art">{media.thumbnail ? <img src={media.thumbnail} alt="" /> : <Music2 size={19} />}</div>
                <div className="track-copy">
                  <strong>{media.available ? (media.title || "Unknown track") : "Nothing playing"}</strong>
                  <span>{media.available ? [media.artist, media.appId].filter(Boolean).join(" · ") : "Start playback in a media app"}</span>
                </div>
                {media.available ? (
                  <div className="media-controls">
                    <button onClick={() => void controlMedia("previous")} disabled={mediaBusy} aria-label="Previous track"><SkipBack size={14} /></button>
                    <button onClick={() => void controlMedia("toggle")} disabled={mediaBusy} aria-label={media.playbackState === "Playing" ? "Pause" : "Play"}>{media.playbackState === "Playing" ? <Pause size={14} /> : <Play size={14} />}</button>
                    <button onClick={() => void controlMedia("next")} disabled={mediaBusy} aria-label="Next track"><SkipForward size={14} /></button>
                  </div>
                ) : <span className="coming-pill">MEDIA</span>}
              </div>
            </>
          ) : activeTab === "tools" ? (
            <div className="tools-grid">
              <button className="tool-tile" disabled><Command size={19} /><span>Command bar</span><small>Coming soon</small></button>
              <button className="tool-tile" onClick={() => void enableNotifications()}><Bell size={19} /><span>Notifications</span><small>{notificationStatus}</small></button>
              <button className="tool-tile" disabled><Moon size={19} /><span>Focus mode</span><small>Coming soon</small></button>
              <button className="tool-tile" onClick={() => setActiveTab("settings")}><Settings2 size={19} /><span>Preferences</span><small>Configure island</small></button>
            </div>
          ) : (
            <div className="settings-list">
              <div className="settings-row accent-picker-row"><div className="settings-copy"><strong>Accent color</strong><span>Choose the island highlight color</span></div><div className="accent-options" role="radiogroup" aria-label="Accent color">{(["violet", "blue", "teal", "rose"] as const).map(color => <button key={color} className={`accent-swatch ${color} ${preferences.accentColor === color ? "selected" : ""}`} role="radio" aria-checked={preferences.accentColor === color} aria-label={`${color} accent`} title={`${color} accent`} onClick={() => setPreferences(value => ({ ...value, accentColor: color }))} />)}</div></div>
              <div className="settings-row"><div className="settings-copy"><strong>24-hour clock</strong><span>Use 14:30 instead of 2:30 PM</span></div><button className={`setting-switch ${preferences.clock24Hour ? "on" : ""}`} role="switch" aria-label="24-hour clock" aria-checked={preferences.clock24Hour} onClick={() => setPreferences(value => ({ ...value, clock24Hour: !value.clock24Hour }))}><span /></button></div>
              <div className="settings-row"><div className="settings-copy"><strong>Expand on hover</strong><span>Open the island when the pointer enters it</span></div><button className={`setting-switch ${preferences.expandOnHover ? "on" : ""}`} role="switch" aria-label="Expand on hover" aria-checked={preferences.expandOnHover} onClick={() => setPreferences(value => ({ ...value, expandOnHover: !value.expandOnHover }))}><span /></button></div>
              <div className="settings-row"><div className="settings-copy"><strong>Keyboard hint</strong><span>Show the Ctrl + ↓ shortcut hint</span></div><button className={`setting-switch ${preferences.showShortcutHint ? "on" : ""}`} role="switch" aria-label="Keyboard shortcut hint" aria-checked={preferences.showShortcutHint} onClick={() => setPreferences(value => ({ ...value, showShortcutHint: !value.showShortcutHint }))}><span /></button></div>
              <div className="settings-row"><div className="settings-copy"><strong>Launch at Windows startup</strong><span>{startupStatus === "Enabled" ? "WinIsland starts when you sign in" : startupStatus === "Disabled" ? "Start WinIsland manually" : startupStatus}</span></div><button className={`setting-switch ${launchAtStartup ? "on" : ""}`} role="switch" aria-label="Launch at Windows startup" aria-checked={launchAtStartup} aria-busy={startupStatus === "Saving setting…"} disabled={startupStatus === "Checking startup setting" || startupStatus === "Saving setting…" || startupStatus === "Unavailable"} onClick={() => void toggleStartup()}><span /></button></div>
              <div className="settings-note">Preferences are saved automatically on this device.</div>
            </div>
          )}

          <div className="panel-footer"><span><span className="footer-dot" /> PREVIEW BUILD</span><span>WINISLAND 0.1.0</span></div>
        </div>
      </section>
      {preferences.showShortcutHint && <div className="keyboard-hint">CTRL + ↓ <span>to toggle island</span></div>}
    </main>
  );
}
