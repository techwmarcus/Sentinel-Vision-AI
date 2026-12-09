import { Activity, Camera, CircleCheck, CircleX, Cpu } from "lucide-react";
import type { ConnectionState } from "../types/detection";

export interface Readiness {
  appReady: boolean;
  modelReady: boolean;
  modelName: string;
  faceBlurEnabled: boolean;
}

export default function SystemStatus({
  connection,
  readiness,
  fps,
  cameraActive,
}: {
  connection: ConnectionState;
  readiness: Readiness;
  fps: number;
  cameraActive: boolean;
}) {
  const items = [
    { label: "Backend API", value: readiness.appReady ? "Operational" : "Unavailable", good: readiness.appReady, icon: Activity },
    { label: "AI model", value: readiness.modelReady ? readiness.modelName : "Not ready", good: readiness.modelReady, icon: Cpu },
    { label: "Face blurring", value: readiness.faceBlurEnabled ? "Enabled" : "Disabled", good: readiness.faceBlurEnabled, icon: CircleCheck },
    { label: "WebSocket", value: connection === "connected" ? "Connected" : connection === "connecting" ? "Connecting" : "Offline", good: connection === "connected", icon: CircleCheck },
    { label: "Camera session", value: cameraActive ? "Active" : "Inactive", good: cameraActive, icon: Camera },
  ];
  return (
    <section className="card system-card">
      <div className="card-heading">
        <div><div className="eyebrow">SYSTEM</div><h2>Service status</h2></div>
        <div className="fps-readout"><Activity size={14} /> {fps.toFixed(1)} FPS</div>
      </div>
      <div className="status-list">
        {items.map(({ label, value, good, icon: Icon }) => (
          <div className="status-row" key={label}>
            <span className="status-label"><Icon size={15} />{label}</span>
            <span className={`status-value ${good ? "good" : "muted"}`}>
              {good ? <CircleCheck size={14} /> : <CircleX size={14} />}{value}
            </span>
          </div>
        ))}
      </div>
      <div className="status-note">Inference runs locally on the connected backend.</div>
    </section>
  );
}
