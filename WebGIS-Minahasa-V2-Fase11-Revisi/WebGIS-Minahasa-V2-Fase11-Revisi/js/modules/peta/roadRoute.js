// Rute mobil melalui layanan demo OSRM; tidak mengirim GPS tanpa persetujuan.
export async function fetchRoadRoute(origin, destination, signal, fetcher = fetch) {
    const coords = [origin, destination].map(p => `${p.lng},${p.lat}`).join(';');
    const response = await fetcher(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`, {signal});
    if (!response.ok) throw new Error('Layanan rute tidak tersedia.');
    const data = await response.json();
    const route = data.routes?.[0];
    if (data.code !== 'Ok' || !route || !Number.isFinite(route.distance) || !Number.isFinite(route.duration) || route.geometry?.type !== 'LineString' || !Array.isArray(route.geometry.coordinates) || route.geometry.coordinates.length < 2) throw new Error('Rute jalan tidak ditemukan.');
    return route;
}
