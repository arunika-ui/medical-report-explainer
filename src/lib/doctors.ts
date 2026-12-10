// Finds doctors, clinics and hospitals near the user with OpenStreetMap data.
// Runs in the browser only when the user asks; their location goes to the OpenStreetMap services
// (Nominatim for typed places, Overpass for the search) and nowhere else.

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

// Public Overpass servers. Any one of them can be down, overloaded or blocking a user, so try them in turn.
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

async function overpass(query: string): Promise<{ elements: unknown[] }> {
  for (const url of OVERPASS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    try {
      const res = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(query), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ctrl.signal });
      if (!res.ok) continue;
      const data = await res.json().catch(() => null);
      if (data && Array.isArray(data.elements)) return data;
    } catch {
      // try the next server
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("The map service is busy right now. Please try again in a minute, or use the Google Maps links below.");
}

export async function nearbyDoctors(lat: number, lon: number, wanted: string[], radiusM = 6000): Promise<Place[]> {
  const q = `[out:json][timeout:25];
(
  nwr(around:${radiusM},${lat},${lon})["amenity"~"^(doctors|clinic|hospital)$"];
  nwr(around:${radiusM},${lat},${lon})["healthcare"~"^(doctor|clinic|hospital|nutrition_counselling)$"];
);
out center tags 150;`;
  const data = await overpass(q);
  const want = new Set(wanted.flatMap((w) => SPECIALITY[w] ?? []));
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const el of data.elements as { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[]) {
    const t = el.tags ?? {};
    const pLat = el.lat ?? el.center?.lat, pLon = el.lon ?? el.center?.lon;
    if (!t.name || pLat === undefined || pLon === undefined) continue;
    const key = t.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const spec = t["healthcare:speciality"];
    const kind = t.amenity ?? t.healthcare ?? "clinic";
    const address = [t["addr:housenumber"], t["addr:street"], t["addr:suburb"], t["addr:city"], t["addr:postcode"]].filter(Boolean).join(", ") || undefined;
    places.push({
      name: t.name, kind: kind === "doctors" || kind === "doctor" ? "Doctor" : kind === "hospital" ? "Hospital" : kind === "nutrition_counselling" ? "Dietitian" : "Clinic",
      speciality: spec?.replace(/;/g, ", "), address, phone: t.phone ?? t["contact:phone"],
      lat: pLat, lon: pLon, distanceKm: km(lat, lon, pLat, pLon),
      matches: !!spec && spec.split(";").some((s) => want.has(s.trim())),
    });
  }
  // matching speciality first, then by distance
  return places.sort((a, b) => Number(b.matches) - Number(a.matches) || a.distanceKm - b.distanceKm).slice(0, 25);
}

export const mapsLink = (p: Place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} ${p.lat},${p.lon}`)}`;
export const searchNearMe = (who: string) => `https://www.google.com/maps/search/${encodeURIComponent(who + " near me")}`;
