/**
 * Konfigurasi pusat Minahasa GeoPortal.
 * Path data relatif terhadap root index.html agar kompatibel dengan GitHub Pages.
 */
export const APP_CONFIG = {
    appName: "Minahasa GeoPortal",
    appSubtitle: "Kabupaten Minahasa, Sulawesi Utara",
    defaultRoute: "#/beranda",

    dataPaths: {
        titik: "data/sekolah_pariwisata.geojson",
        kabupaten: "data/batas_kabupaten.geojson",
        kecamatan: "data/batas_kecamatan.geojson",
    },

    map: {
        pusatAwal: [1.25, 124.85],
        zoomAwal: 10,
        warna: {
            Sekolah: "#2563eb",
            Pariwisata: "#f97316",
            lainnya: "#6b7280",
        },
    },

    routes: [
        { path: "#/beranda", label: "Beranda", title: "Beranda — Minahasa GeoPortal" },
        { path: "#/peta", label: "Peta Interaktif", title: "Peta Interaktif — Minahasa GeoPortal" },
        { path: "#/statistik", label: "Statistik", title: "Statistik — Minahasa GeoPortal" },
        { path: "#/analisis", label: "Analisis GIS", title: "Analisis GIS — Minahasa GeoPortal" },
        { path: "#/data", label: "Data dan Laporan", title: "Data dan Laporan — Minahasa GeoPortal" },
    ],
};
