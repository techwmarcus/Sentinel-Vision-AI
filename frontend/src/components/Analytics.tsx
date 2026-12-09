import { CarFront, PersonStanding, Truck, Bike, BusFront, Activity } from "lucide-react";

export interface AnalyticsCounts {
  people: number;
  vehicles: number;
  cars: number;
  trucks: number;
  motorcycles: number;
  buses: number;
}

const cards: Array<{ key: keyof AnalyticsCounts; title: string; icon: typeof CarFront; tone: string }> = [
  { key: "people", title: "People", icon: PersonStanding, tone: "lime" },
  { key: "vehicles", title: "Vehicles", icon: CarFront, tone: "teal" },
  { key: "cars", title: "Cars", icon: CarFront, tone: "blue" },
  { key: "trucks", title: "Trucks", icon: Truck, tone: "amber" },
  { key: "motorcycles", title: "Motorcycles", icon: Bike, tone: "purple" },
  { key: "buses", title: "Buses", icon: BusFront, tone: "rose" },
];

export default function Analytics({ counts }: { counts: AnalyticsCounts }) {
  return (
    <section className="analytics-grid" aria-label="Detection analytics">
      {cards.map(({ key, title, icon: Icon, tone }) => (
        <article className="card metric-card" key={key}>
          <div className={`metric-icon ${tone}`}><Icon size={18} /></div>
          <div className="metric-label">{title} detected</div>
          <div className="metric-value">{counts[key]}</div>
          <div className="metric-note"><Activity size={12} /> Unique tracked objects</div>
        </article>
      ))}
    </section>
  );
}
