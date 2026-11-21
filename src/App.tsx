import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { LogicalPosition, LogicalSize } from "@tauri-apps/api/dpi";
import { Battery, Bell, CalendarDays, ChevronDown, Command, Moon, Music2, Pause, Play, Settings2, SkipBack, SkipForward, Wifi, X } from "lucide-react";

type ClockParts = { time: string; date: string };
type BatteryStatus = { percentage: number | null; state: string };
type MediaSession = {
  available: boolean;
  title: string;
  artist: string;
  album: string;
  appId: string;
  playbackState: string;
  thumbnail: string | null;
};

function getClock(): ClockParts {
  const now = new Date();
  return {
    time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    date: now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })
  };
}

const emptyMedia: MediaSession = {
  available: false, title: "", artist: "", album: "", appId: "",
  playbackState: "Unavailable", thumbnail: null
};

export default function App() {
  const [expanded, setExpanded] = useState(false);
  const [clock, setClock] = useState(getClock);
  const [activeTab, setActiveTab] = useState<"overview" | "tools">("overview");
  const [battery, setBattery] = useState<BatteryStatus>({ percentage: null, state: "Unavailable" });
  const [online, setOnline] = useState(navigator.onLine);
  const [focusMode, setFocusMode] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState("Enable Windows notifications");
  const [media, setMedia] = useState<MediaSession>(emptyMedia);
  const [mediaBusy, setMediaBusy] = useState(false);

  const refreshMedia = async () => {
    try {
      const current = await invoke<MediaSession>("get_media_session");
      setMedia(current);
    } catch {
      setMedia(emptyMedia);
    }
  };

  const controlMedia = async (action: "toggle" | "next" | "previous") => {
    if (mediaBusy || !media.available) return;
    setMediaBusy(true);
    try {
      await invoke<boolean>("control_media", { action });
      await refreshMedia();
    } catch {
      // The active media app may not support every transport command.
    } finally {
      setMediaBusy(false);
    }
  };

  useEffect(() => {
    const timer = window.setInterval(() => setClock(getClock()), 1000);
    return () => window.clearInterval(timer);
  }, []);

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
      await window.setSize(new LogicalSize(564, expanded ? 520 : 104));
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

  const enableNotifications = async () => {
    if (!("Notification" in window)) {
      setNotificationStatus("Not supported on this system");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      setNotificationStatus("Enabled");
      new Notification("WinIsland", { body: "Desktop notifications are enabled." });
    } else {
      setNotificationStatus(permission === "denied" ? "Blocked in Windows settings" : "Not enabled");
    }
  };
  return (
    <main className={`desktop-shell ${expanded ? "is-expanded" : ""}`}>
      <section
        className="island"
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        aria-label="WinIsland"
      >
        <button className="island-compact" onClick={() => setExpanded(value => !value)} aria-expanded={expanded}>
          <span className="brand-mark"><span /></span>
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
                <div className="album-art">
                  {media.thumbnail ? <img src={media.thumbnail} alt="" /> : <Music2 size={19} />}
                </div>
                <div className="track-copy">
                  <strong>{media.available ? (media.title || "Unknown track") : "Nothing playing"}</strong>
                  <span>{media.available ? [media.artist, media.appId].filter(Boolean).join(" · ") : "Start playback in a media app"}</span>
                </div>
                {media.available ? (
                  <div className="media-controls">
                    <button onClick={() => void controlMedia("previous")} disabled={mediaBusy} aria-label="Previous track"><SkipBack size={14} /></button>
                    <button onClick={() => void controlMedia("toggle")} disabled={mediaBusy} aria-label={media.playbackState === "Playing" ? "Pause" : "Play"}>
                      {media.playbackState === "Playing" ? <Pause size={14} /> : <Play size={14} />}
                    </button>
                    <button onClick={() => void controlMedia("next")} disabled={mediaBusy} aria-label="Next track"><SkipForward size={14} /></button>
                  </div>
                ) : <span className="coming-pill">MEDIA</span>}
              </div>
            </>
          ) : (
            <div className="tools-grid">
              <button className="tool-tile"><Command size={19} /><span>Command bar</span><small>Coming soon</small></button>
              <button className="tool-tile" onClick={() => void enableNotifications()}><Bell size={19} /><span>Notifications</span><small>{notificationStatus}</small></button>
              <button className={`tool-tile ${focusMode ? "enabled" : ""}`} onClick={() => setFocusMode(value => !value)}><Moon size={19} /><span>Focus mode</span><small>{focusMode ? "Enabled" : "Disabled"}</small></button>
              <button className="tool-tile"><Settings2 size={19} /><span>Preferences</span><small>Coming soon</small></button>
            </div>
          )}

          <div className="panel-footer"><span><span className="footer-dot" /> ALL SYSTEMS READY</span><span>WINISLAND 0.1.0</span></div>
        </div>
      </section>
      <div className="keyboard-hint">CTRL + ↓ <span>to toggle island</span></div>
    </main>
  );
}
