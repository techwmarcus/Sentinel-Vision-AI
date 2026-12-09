import { Clock3 } from "lucide-react";
import type { Detection } from "../types/detection";

export default function EventHistory({ events }: { events: Detection[] }) {
  return (
    <section className="card history-card">
      <div className="card-heading">
        <div>
          <div className="eyebrow">RECENT ACTIVITY</div>
          <h2>Event history</h2>
        </div>
        <span className="event-total">{events.length} events</span>
      </div>
      {events.length === 0 ? (
        <div className="history-empty">
          <Clock3 size={20} />
          <span>Detections will appear here when the camera is live.</span>
        </div>
      ) : (
        <div className="history-table-wrap">
          <table>
            <thead>
              <tr><th>Object</th><th>Confidence</th><th>Track ID</th><th>Detected</th></tr>
            </thead>
            <tbody>
              {events.map((event, index) => (
                <tr key={`${event.timestamp}-${event.tracking_id}-${index}`}>
                  <td><span className={`category-dot ${event.category}`} />{event.category}</td>
                  <td>{(event.confidence * 100).toFixed(1)}%</td>
                  <td>{event.tracking_id ?? "—"}</td>
                  <td>{new Date(event.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
