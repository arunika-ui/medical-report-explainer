// Finds doctors, clinics and hospitals near the user with OpenStreetMap data (Nominatim search).
// Runs in the browser only when the user asks; their location goes to OpenStreetMap and nowhere else.

export interface Place {
  name: string;
  kind: string;
  speciality?: string;
  address?: string;
  phone?: string;
  lat: number;
  lon: number;
  distanceKm: number;
  matches: boolean;
}

// OpenStreetMap "healthcare:speciality" values for each kind of doctor we suggest
const SPECIALITY: Record<string, string[]> = {
  "general physician": ["general", "internal", "family"],
  diabetologist: ["diabetology", "endocrinology"],
  endocrinologist: ["endocrinology"],
  cardiologist: ["cardiology"],
  gastroenterologist: ["gastroenterology", "hepatology"],
  nephrologist: ["nephrology"],
  hematologist: ["haematology", "hematology"],
  dietitian: ["dietetics", "nutrition"],
};

export async function geocode(query: string): Promise<{ lat: number; lon: number; label: string }> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const data = await res.json();
  if (!data.length) throw new Error("We could not find that place. Try a city name or PIN code.");
  return { lat: +data[0].lat, lon: +data[0].lon, label: data[0].display_name };
}

export function myLocation(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Your browser cannot share location. Type your city instead."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => reject(new Error("Location permission was not given. Type your city or PIN code instead.")),
      { timeout: 15000 },
    );
  });
}

function km(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371, d = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * d) / 2) ** 2 + Math.cos(lat1 * d) * Math.cos(lat2 * d) * Math.sin(((lon2 - lon1) * d) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Words used to look up specialist places by name (for example "Diabetes Centre", "Heart Institute")
const KEYWORD: Record<string, string> = {
  diabetologist: "diabetes",
  endocrinologist: "endocrinology",
  cardiologist: "heart",
  gastroenterologist: "liver",
  nephrologist: "kidney",
  hematologist: "blood",
  dietitian: "dietitian",
};

interface NominatimHit {
  name?: string; lat: string; lon: string; category?: string; type?: string; display_name?: string;
  extratags?: Record<string, string> | null;
  address?: Record<string, string>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// OpenStreetMap's Nominatim search, limited to a box around the person (about 5–6 km each way).
// Nominatim asks for at most one request per second, so the searches run one after another.
async function searchBox(q: string, lat: number, lon: number, d = 0.05): Promise<NominatimHit[]> {
  const vb = [lon - d, lat + d, lon + d, lat - d].join(",");
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&viewbox=${vb}&bounded=1&limit=40&extratags=1&addressdetails=1`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("The map service is busy right now. Please try again in a minute, or use the Google Maps links below.");
  return res.json();
}

export async function nearbyDoctors(lat: number, lon: number, wanted: string[]): Promise<Place[]> {
  const want = new Set(wanted.flatMap((w) => SPECIALITY[w] ?? []));
  const queries: [string, boolean][] = [["hospital", false], ["clinic", false], ["doctors", false]];
  for (const w of wanted) if (KEYWORD[w]) queries.push([KEYWORD[w], true]);
  const seen = new Set<string>();
  const places: Place[] = [];
  for (let i = 0; i < queries.length; i++) {
    if (i > 0) await sleep(1100);
    const [q, specialistSearch] = queries[i];
    let hits: NominatimHit[] = [];
    try { hits = await searchBox(q, lat, lon); } catch (e) { if (i === 0) throw e; continue; }
    for (const h of hits) {
      const isHealth = h.category === "amenity" && ["hospital", "clinic", "doctors"].includes(h.type ?? "") || h.category === "healthcare";
      if (!h.name || !isHealth) continue;
      const key = h.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const t = h.extratags ?? {};
      const spec = t["healthcare:speciality"];
      const ad = h.address ?? {};
      const address = [ad.house_number, ad.road, ad.suburb ?? ad.neighbourhood, ad.city ?? ad.town, ad.postcode].filter(Boolean).join(", ") || undefined;
      const pLat = +h.lat, pLon = +h.lon;
      places.push({
        name: h.name, kind: h.type === "doctors" || h.type === "doctor" ? "Doctor" : h.type === "hospital" ? "Hospital" : "Clinic",
        speciality: spec?.replace(/;/g, ", "), address, phone: t.phone ?? t["contact:phone"],
        lat: pLat, lon: pLon, distanceKm: km(lat, lon, pLat, pLon),
        matches: specialistSearch || (!!spec && spec.split(";").some((x) => want.has(x.trim()))),
      });
    }
  }
  // matching specialists first, then by distance
  return places.sort((a, b) => Number(b.matches) - Number(a.matches) || a.distanceKm - b.distanceKm).slice(0, 25);
}

export const mapsLink = (p: Place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} ${p.lat},${p.lon}`)}`;
export const searchNearMe = (who: string) => `https://www.google.com/maps/search/${encodeURIComponent(who + " near me")}`;
