import { APP_CONFIG } from "../config/appConfig.js";
import { amankan } from "../utils/dom.js";
import { icon } from "../utils/icons.js";

/**
 * Komponen Header + Navigasi 5 Modul yang dapat digunakan kembali.
 */
export function mountHeader(container) {
    const navLinksHtml = APP_CONFIG.routes.map((route) => {
        return `<a class="nav__link" href="${amankan(route.path)}" data-route="${amankan(route.path)}">${amankan(route.label)}</a>`;
    }).join("");

    container.innerHTML = `
        <header class="topbar">
            <div class="topbar__inner">
                <a class="topbar__brand" href="#/beranda">
                    <img class="topbar__logo" src="assets/icons/minahasa-logo.png" alt="" width="34" height="34">
                    <div>
                        <div class="topbar__title">${amankan(APP_CONFIG.appName)}</div>
                        <p class="topbar__subtitle">${amankan(APP_CONFIG.appSubtitle)}</p>
                    </div>
                </a>

                <button
                    type="button"
                    class="nav-toggle"
                    id="nav-toggle"
                    aria-expanded="false"
                    aria-controls="primary-nav"
                >
                    Menu
                </button>

                <nav class="nav" id="primary-nav" aria-label="Navigasi utama">
                    ${navLinksHtml}
                </nav>
                <div class="topbar-actions">
                    <button type="button" class="theme-toggle" aria-label="Mode gelap" aria-pressed="false">${icon("sun")} ${icon("moon")}</button>
                    <button type="button" class="portal-info-toggle" aria-label="Informasi dan Sumber Data"
                        aria-haspopup="dialog" aria-controls="portal-info" title="Informasi &amp; Sumber Data">${icon("info")}</button>
                </div>
            </div>
        </header>
        <dialog class="portal-info" id="portal-info" aria-labelledby="portal-info-title">
            <form method="dialog" class="portal-info__close">
                <button class="btn" type="submit" aria-label="Tutup informasi" autofocus>×</button>
            </form>
            <header class="portal-info__intro">
                ${icon("database")}
                <h2 id="portal-info-title">Informasi &amp; Sumber Data</h2>
                <p>Kabupaten Minahasa, Sulawesi Utara</p>
            </header>
            <ul class="portal-info__stats" aria-label="Cakupan pemetaan">
                <li><strong>46</strong><span>Fasilitas pendidikan</span></li>
                <li><strong>56</strong><span>Objek pariwisata</span></li>
                <li><strong>25</strong><span>Kecamatan</span></li>
            </ul>
            <dl>
                <div><dt>Titik sekolah dan pariwisata</dt>
                <dd>102 titik hasil pengumpulan Kelompok 2. Atribut sumber mencantumkan Google Maps (2026).</dd></div>
                <div><dt>Batas administrasi</dt>
                <dd>GeoJSON proyek memuat batas kabupaten dan kecamatan. Nama 25 kecamatan telah dicocokkan dengan daftar BPS. Penerbit dan tahun geometri batas belum terdokumentasi.</dd></div>
                <div><dt>Kontributor</dt>
                <dd>Kelompok 2 · PTIK, Fakultas Teknik, Universitas Negeri Manado.</dd></div>
                <div><dt>Referensi koordinat</dt>
                <dd>WGS 84 (EPSG:4326) · GeoJSON.</dd></div>
                <div><dt>Teknologi</dt>
                <dd>Leaflet, MarkerCluster, SheetJS, jsPDF, dan JavaScript.</dd></div>
            </dl>
            <a class="btn btn--primary" href="#/data">Buka Data dan Laporan</a>
        </dialog>
    `;

    const infoDialog = container.querySelector("#portal-info");
    container.querySelector(".portal-info-toggle").addEventListener("click", () => infoDialog.showModal());
    infoDialog.querySelector("a").addEventListener("click", () => infoDialog.close());

    const themeBtn = container.querySelector('.theme-toggle');
    function applyTheme(dark) {
        document.documentElement.dataset.theme = dark ? "dark" : "light";
        themeBtn.title = dark ? "Beralih ke mode terang" : "Beralih ke mode gelap";
        themeBtn.setAttribute("aria-pressed", String(dark));
    }
    let dark = matchMedia("(prefers-color-scheme: dark)").matches;
    try {
        const saved = localStorage.getItem("minahasa-theme");
        if (saved) dark = saved === "dark";
    } catch {}
    applyTheme(dark); themeBtn.addEventListener('click', () => { dark = !dark; applyTheme(dark); try { localStorage.setItem('minahasa-theme', dark ? 'dark' : 'light'); } catch {} });
    const toggleBtn = container.querySelector("#nav-toggle");
    const navEl = container.querySelector("#primary-nav");
    const links = Array.from(container.querySelectorAll(".nav__link"));

    function closeMobileNav() {
        navEl.classList.remove("nav--open");
        toggleBtn.setAttribute("aria-expanded", "false");
    }

    toggleBtn.addEventListener("click", () => {
        const isOpen = navEl.classList.toggle("nav--open");
        toggleBtn.setAttribute("aria-expanded", String(isOpen));
    });

    links.forEach((link) => {
        link.addEventListener("click", closeMobileNav);
    });

    function setActiveRoute(activePath) {
        links.forEach((link) => {
            const isActive = link.dataset.route === activePath;
            link.classList.toggle("nav__link--active", isActive);
            if (isActive) {
                link.setAttribute("aria-current", "page");
            } else {
                link.removeAttribute("aria-current");
            }
        });
        closeMobileNav();
    }

    return { setActiveRoute };
}
