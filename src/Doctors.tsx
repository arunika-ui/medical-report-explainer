import { useState } from "react";
import { geocode, mapsLink, myLocation, nearbyDoctors, Place, searchNearMe } from "./lib/doctors";

export function Doctors({ wanted }: { wanted: string[] }) {
  const [place, setPlace] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const [list, setList] = useState<Place[]>([]);
  const searches = [...new Set([...wanted, "dietitian"])];

  async function run(get: () => Promise<{ lat: number; lon: number; label?: string }>) {
    setState("loading"); setMsg("Finding doctors near you…");
    try {
      const loc = await get();
      const found = await nearbyDoctors(loc.lat, loc.lon, searches);
      setList(found);
      setMsg(found.length ? `${found.length} places within about 5 km${loc.label ? ` of ${loc.label.split(",").slice(0, 2).join(",")}` : ""}. Matching specialists are shown first.` : "No clinics are listed on the map near you. Try the search links below.");
      setState("done");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setState("error");
    }
  }

  return (
    <div className="card doctors">
      <div className="loc">
        <button onClick={() => run(myLocation)} disabled={state === "loading"}>Use my location</button>
        <span className="muted">or</span>
        <form onSubmit={(e) => { e.preventDefault(); if (place.trim()) run(() => geocode(place)); }}>
          <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="City, area or PIN code" aria-label="City, area or PIN code" />
          <button className="secondary" disabled={state === "loading" || !place.trim()}>Search</button>
        </form>
      </div>
      {msg && <p className={state === "error" ? "error" : "muted small"}>{msg}</p>}
      {list.length > 0 && (
        <ul className="places">
          {list.map((p) => (
            <li key={p.name + p.lat}>
              <div>
                <b>{p.name}</b> {p.matches && <span className="pill routine">Matches</span>}
                <div className="muted small">{p.kind}{p.speciality ? ` · ${p.speciality}` : ""}{p.address ? ` · ${p.address}` : ""}</div>
                {p.phone && <div className="small"><a href={`tel:${p.phone}`}>{p.phone}</a></div>}
              </div>
              <div className="place-right">
                <span className="small">{p.distanceKm.toFixed(1)} km</span>
                <a href={mapsLink(p)} target="_blank" rel="noreferrer">Map</a>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="small search-links">Search on Google Maps: {searches.map((w, i) => (
        <span key={w}>{i > 0 && " · "}<a href={searchNearMe(w)} target="_blank" rel="noreferrer">{w}s near me</a></span>
      ))}</p>
      <p className="muted small">Places come from OpenStreetMap. Your location is only used for this search. Always check a doctor's details before visiting.</p>
    </div>
  );
}
