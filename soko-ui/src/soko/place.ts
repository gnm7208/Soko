export interface Place { lat: number; lng: number }

/** Straight-line distance in km. */
export function distanceKm(a: Place, b: Partial<Place>): number | undefined {
  if (b.lat === undefined || b.lng === undefined) return undefined;
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export const findMe = () =>
  new Promise<Place>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("no geolocation"));
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }), reject, { timeout: 15_000, maximumAge: 300_000 });
  });

/** Google Maps works out the way from wherever the person is. */
export function directionsUrl({ address, lat, lng }: { address: string } & Partial<Place>): string | undefined {
  const to = lat !== undefined && lng !== undefined ? `${lat},${lng}` : address;
  return to ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(to)}` : undefined;
}
