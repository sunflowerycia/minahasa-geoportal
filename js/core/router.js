import { APP_CONFIG } from "../config/appConfig.js";
import { amankan } from "../utils/dom.js";

/**
 * Hash Router SPA untuk 5 modul Minahasa GeoPortal.
 * Aman di-reload di GitHub Pages tanpa konfigurasi server.
 */
export function createRouter({ rootShell, outlet, routesMap, onRouteChange }) {
    let activeUnmount = null;
    let renderToken = 0;
    let routeAbort;

    function normalizeHash(rawHash) {
        const cleaned = (rawHash || "").trim();
        if (!cleaned || cleaned === "#" || cleaned === "#/") {
            return APP_CONFIG.defaultRoute;
        }
        return cleaned.replace(/\/+$/, "");
    }

    function renderNotFound(hash) {
        outlet.innerHTML = `
            <div class="page-container">
                <section class="card" aria-labelledby="judul-404">
                    <span class="badge">Rute tidak ditemukan</span>
                    <h1 id="judul-404" style="margin-top: 10px; margin-bottom: 8px;">Halaman tidak tersedia</h1>
                    <p class="card__desc">
                        Alamat <code>${amankan(hash)}</code> tidak terdaftar pada navigasi Minahasa GeoPortal.
                    </p>
                    <a class="btn btn--primary" href="#/beranda">Kembali ke Beranda</a>
                </section>
            </div>
        `;
        document.title = APP_CONFIG.appName;
        rootShell.classList.remove("app-shell--map");
    }

    async function handleRoute() {
        const currentToken = ++renderToken;
        routeAbort?.abort();
        routeAbort = new AbortController();
        const { signal } = routeAbort;
        const hash = normalizeHash(window.location.hash);

        if (window.location.hash !== hash && (!window.location.hash || window.location.hash === "#" || window.location.hash === "#/")) {
            window.history.replaceState(null, "", hash);
        }

        if (typeof activeUnmount === "function") {
            try {
                activeUnmount();
            } catch (err) {
                console.warn("Gagal membersihkan tampilan sebelumnya:", err);
            }
            activeUnmount = null;
        }

        const [path, query = ""] = hash.split(/\?(.*)/s, 2);
        const params = new URLSearchParams(query);
        const routeMeta = APP_CONFIG.routes.find((r) => r.path === path);
        const handler = routesMap[path];

        if (typeof onRouteChange === "function") {
            onRouteChange(path, routeMeta || null);
        }

        if (!handler) {
            renderNotFound(hash);
            return;
        }

        const isMapRoute = path === "#/peta";
        rootShell.classList.toggle("app-shell--map", isMapRoute);
        document.title = routeMeta ? routeMeta.title : APP_CONFIG.appName;

        outlet.innerHTML = "";
        window.scrollTo(0, 0);
        let result;
        try {
            result = await handler(outlet, signal, params);
        } catch (error) {
            if (signal.aborted) return;
            outlet.innerHTML = `<div class="page-container"><p class="notice notice--error" role="alert">${amankan(error.message)}</p></div>`;
            console.error(error);
            return;
        }

        // Cegah race condition jika pengguna berpindah rute cepat sebelum mount selesai
        if (currentToken !== renderToken) {
            if (typeof result === "function") {
                result();
            } else if (result && typeof result.unmount === "function") {
                result.unmount();
            }
            return;
        }

        if (typeof result === "function") {
            activeUnmount = result;
        } else if (result && typeof result.unmount === "function") {
            activeUnmount = result.unmount;
        }
    }

    function start() {
        window.addEventListener("hashchange", handleRoute);
        handleRoute();
    }

    return { start, handleRoute };
}
