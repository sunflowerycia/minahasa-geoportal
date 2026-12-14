import { APP_CONFIG } from "./config/appConfig.js";
import { loadAllData } from "./core/dataStore.js";
import { createRouter } from "./core/router.js";
import { mountFooter } from "./components/footer.js";
import { mountHeader } from "./components/header.js";
import { renderAnalisis } from "./modules/analisis/analisisView.js";
import { renderBeranda } from "./modules/beranda/berandaView.js";
import { renderDataLaporan } from "./modules/data/dataView.js";
import { renderPeta } from "./modules/peta/petaView.js";
import { renderStatistik } from "./modules/statistik/statistikView.js";

/**
 * Entry point Minahasa GeoPortal (Native ES Module SPA).
 */
function bootstrap() {
    // Sinkronkan warna kategori ke CSS variables
    document.documentElement.style.setProperty(
        "--warna-sekolah",
        APP_CONFIG.map.warna.Sekolah,
    );
    document.documentElement.style.setProperty(
        "--warna-wisata",
        APP_CONFIG.map.warna.Pariwisata,
    );

    const appShell = document.getElementById("app-shell");
    const headerHost = document.getElementById("app-header");
    const mainHost = document.getElementById("app-main");
    const footerHost = document.getElementById("app-footer");

    document.querySelector(".lewati").addEventListener("click", (event) => {
        event.preventDefault();
        mainHost.focus();
    });
    const header = mountHeader(headerHost);
    mountFooter(footerHost);

    // Preload seluruh GeoJSON sekali di latar belakang
    loadAllData().catch((err) => {
        console.error("Gagal memuat dataset awal:", err);
    });

    const router = createRouter({
        rootShell: appShell,
        outlet: mainHost,
        routesMap: {
            "#/beranda": renderBeranda,
            "#/peta": renderPeta,
            "#/statistik": renderStatistik,
            "#/analisis": renderAnalisis,
            "#/data": renderDataLaporan,
        },
        onRouteChange: (activePath) => {
            header.setActiveRoute(activePath);
        },
    });

    router.start();
}

bootstrap();
