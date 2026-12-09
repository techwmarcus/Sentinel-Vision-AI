import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, Bell, Eye, Shield, ShieldCheck, Wifi } from "lucide-react";
import Analytics, { type AnalyticsCounts } from "../components/Analytics";
import EventHistory from "../components/EventHistory";
import LiveCamera from "../components/LiveCamera";
import SystemStatus, { type Readiness } from "../components/SystemStatus";
import { config } from "../services/config";
import type { ConnectionState, Detection } from "../types/detection";

const emptyCounts = (): AnalyticsCounts => ({
  people: 0, vehicles: 0, cars: 0, trucks: 0, motorcycles: 0, buses: 0,
});

export default function App() {
  const [counts, setCounts] = useState<AnalyticsCounts>(emptyCounts);
  const [events, setEvents] = useState<Detection[]>([]);
  const [fps, setFps] = useState(0);
  const [readiness, setReadiness] = useState<Readiness>({
    appReady: false, modelReady: false, modelName: "YOLO", faceBlurEnabled: false,
  });
  const seenTracks = useRef(new Set<string>());
  const frameTimes = useRef<number[]>([]);
  const [connection, setConnection] = useState<ConnectionState>("disconnected");
  const [cameraActive, setCameraActive] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadHealth = async () => {
      try {
        const response = await fetch(`${config.backendUrl}/health`);
        const body = await response.json();
        if (cancelled) return;
        setReadiness({
          appReady: response.ok && body.app_ready === true,
          modelReady: body.model_ready === true,
          modelName: body.model_name || "YOLO",
          faceBlurEnabled: body.face_blur_enabled === true,
        });
      } catch {
        if (!cancelled) setReadiness((state) => ({ ...state, appReady: false }));
      }
    };
    void loadHealth();
    const timer = window.setInterval(loadHealth, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);
  const onCameraChange = useCallback((active: boolean) => {
    setCameraActive(active);
    if (!active) {
      seenTracks.current.clear();
      frameTimes.current = [];
      setCounts(emptyCounts());
      setEvents([]);
      setFps(0);
    }
  }, []);

  const onDetections = useCallback((detections: Detection[]) => {
    const additions = emptyCounts();
    for (const detection of detections) {
      const track = detection.tracking_id === null
        ? `${detection.category}:${detection.timestamp}`
        : `${detection.category}:${detection.tracking_id}`;
      if (seenTracks.current.has(track)) continue;
      seenTracks.current.add(track);
      if (detection.category === "person") additions.people += 1;
      if (["car", "truck", "bus", "motorcycle"].includes(detection.category)) additions.vehicles += 1;
      if (detection.category === "car") additions.cars += 1;
      if (detection.category === "truck") additions.trucks += 1;
      if (detection.category === "motorcycle") additions.motorcycles += 1;
      if (detection.category === "bus") additions.buses += 1;
    }
    setCounts((current) => ({
      people: current.people + additions.people,
      vehicles: current.vehicles + additions.vehicles,
      cars: current.cars + additions.cars,
      trucks: current.trucks + additions.trucks,
      motorcycles: current.motorcycles + additions.motorcycles,
      buses: current.buses + additions.buses,
    }));
    if (detections.length) setEvents((current) => [...detections, ...current].slice(0, 40));
    const now = performance.now();
    frameTimes.current = [...frameTimes.current.filter((time) => now - time < 5000), now];
    setFps(frameTimes.current.length > 1
      ? (frameTimes.current.length - 1) / ((now - frameTimes.current[0]) / 1000)
      : 0);
  }, []);
  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Sentinel Vision home">
          <span className="brand-mark"><Eye size={21} /></span>
          <span><strong>sentinel</strong><small>VISION AI</small></span>
        </a>
        <nav className="top-nav" aria-label="Main navigation">
          <a className="nav-active" href="#overview">Overview</a>
          <a href="#history">Event history</a>
        </nav>
        <div className="topbar-right">
          <span className="privacy-topline"><Shield size={14} /> Privacy first</span>
          <button className="icon-button notification-button" aria-label="Notifications"><Bell size={17} /></button>
          <span className="avatar">SV</span>
        </div>
      </header>
      <main className="main-content" id="overview">
        <div className="page-intro">
          <div>
            <div className="eyebrow intro-eyebrow"><span className="tiny-status" /> VISION OPERATIONS</div>
            <h1>Good evening<span className="title-period">.</span></h1>
            <p>Monitor your scene with real-time, privacy-conscious intelligence.</p>
          </div>
          <div className="session-indicator">
            <span className={`session-light ${cameraActive ? "active" : ""}`} />
            {cameraActive ? "Session active" : "No active session"}
          </div>
        </div>
        <div className="dashboard-layout">
          <div className="primary-column">
            <LiveCamera
              onDetections={onDetections}
              onConnectionChange={setConnection}
              onCameraChange={onCameraChange}
            />
            <div className="section-title-row">
              <div><div className="eyebrow">SCENE INSIGHTS</div><h2>Detection analytics</h2></div>
              <span className="live-data"><Wifi size={13} /> Live session data</span>
            </div>
            <Analytics counts={counts} />
            <div id="history"><EventHistory events={events} /></div>
          </div>
          <aside className="side-column">
            <SystemStatus
              connection={connection}
              readiness={readiness}
              fps={fps}
              cameraActive={cameraActive}
            />
            <section className="card privacy-card">
              <div className="privacy-icon"><ShieldCheck size={19} /></div>
              <div className="eyebrow">BUILT FOR PRIVACY</div>
              <h3>Your video stays yours.</h3>
              <p>
                Frames are processed in memory. {readiness.faceBlurEnabled
                  ? "Detected faces are blurred before analysis."
                  : "Face blurring is disabled on the backend."} No video is stored.
              </p>
              <div className="privacy-divider" />
              <div className="privacy-detail"><span>Transport</span><strong>WebSocket</strong></div>
              <div className="privacy-detail"><span>Video retention</span><strong>None</strong></div>
            </section>
            <section className="card performance-card">
              <div className="performance-heading"><Activity size={16} /> Processing health</div>
              <div className="performance-number">{fps.toFixed(1)} <small>FPS</small></div>
              <div className="performance-caption">Live frames analyzed per second</div>
              <div className="performance-bar"><span style={{ width: `${Math.min(100, fps / 3 * 100)}%` }} /></div>
              <div className="performance-foot"><span>0</span><span>Target 3 FPS</span></div>
            </section>
          </aside>
        </div>
        <footer className="page-footer">
          <span>Sentinel Vision AI <span className="footer-separator">·</span> Local inference</span>
          <span><ShieldCheck size={13} /> Privacy-conscious by design</span>
        </footer>
      </main>
    </div>
  );
}
