import { getSpatialInfo, loadAllData } from "../../core/dataStore.js";
import { icon } from "../../utils/icons.js";
import { mountGlobe } from "./globeView.js";
import { createFilterPanel } from "./filterPanel.js";
import { createMapController } from "./mapController.js";

/**
 * Modul Peta Interaktif Lanjutan (#/peta).
 */
export async function renderPeta(outlet, signal, params = new URLSearchParams()) {
    if (!window.L) throw new Error("Peta belum tersedia. Periksa koneksi internet, lalu muat ulang halaman.");
    outlet.innerHTML = `
        <div class="layout layout--sidebar-collapsed" id="peta-layout">
            <aside class="panel" id="peta-panel" inert aria-label="Filter dan informasi objek">
                <div class="panel__mobile-bar">
                    <strong>Panel Filter &amp; Data</strong>
                    <button
                        type="button"
                        class="panel__mobile-toggle"
                        id="mobile-filter-toggle"
                        aria-expanded="true"
                    >
                        ${icon("sliders", "icon icon--sm")}
                        <span>Sembunyikan filter</span>
                    </button>
                </div>

                <section class="panel__bagian panel__bagian--filter" aria-labelledby="judul-filter">
                    <h2 id="judul-filter">${icon("sliders", "icon icon--sm")} Filter objek <small id="active-count" aria-live="polite">Memuat…</small></h2>

                    <label class="kolom" for="cari">
                        <span>Cari objek</span>
                        <input type="search" id="cari" placeholder="Nama objek, desa, atau kecamatan" autocomplete="off">
                    </label>
                    <div id="search-suggestions" class="search-suggestions" aria-label="Saran objek" hidden></div>

                    <div class="segmen" role="radiogroup" aria-label="Kategori objek">
                        <label class="segmen__item">
                            <input type="radio" name="kategori" value="Semua" checked>
                            <span>Semua <b id="hitung-semua">0</b></span>
                        </label>
                        <label class="segmen__item segmen__item--sekolah">
                            <input type="radio" name="kategori" value="Sekolah">
                            <span><i class="titik titik--sekolah" aria-hidden="true"></i>Sekolah <b id="hitung-sekolah">0</b></span>
                        </label>
                        <label class="segmen__item segmen__item--wisata">
                            <input type="radio" name="kategori" value="Pariwisata">
                            <span><i class="titik titik--wisata" aria-hidden="true"></i>Pariwisata <b id="hitung-wisata">0</b></span>
                        </label>
                    </div>

                    <div class="filter-grid">
                        <label class="kolom" for="filter-subkat">
                            <span>Subkategori</span>
                            <select id="filter-subkat">
                                <option value="Semua">Semua subkategori</option>
                            </select>
                        </label>

                        <label class="kolom" for="filter-kecamatan">
                            <span>Kecamatan</span>
                            <select id="filter-kecamatan">
                                <option value="Semua">Semua kecamatan</option>
                            </select>
                        </label>
                    </div>

                    <div class="mode-box">
                        <div class="mode-box__header">
                            <span>Basis wilayah kecamatan</span>
                        </div>
                        <div class="mode-pills" role="radiogroup" aria-label="Basis wilayah kecamatan">
                            <label class="mode-pill">
                                <input type="radio" name="mode-wilayah" value="atribut" checked>
                                <span>Atribut Asli</span>
                            </label>
                            <label class="mode-pill">
                                <input type="radio" name="mode-wilayah" value="spasial">
                                <span>Poligon Spasial</span>
                            </label>
                        </div>
                        <p class="mode-box__note" id="mode-wilayah-note"></p>
                    </div>

                    <label class="check-row" for="toggle-cluster">
                        <span>Kelompokkan titik berdekatan (Cluster)</span>
                        <input type="checkbox" id="toggle-cluster" checked>
                    </label>

                    <button type="button" id="tombol-reset" class="tombol">Reset filter dan tampilan peta</button>
                </section>

                <section class="panel__bagian panel__bagian--ringkasan" aria-labelledby="judul-ringkasan">
                    <h2 id="judul-ringkasan">Ringkasan objek aktif</h2>
                    <dl class="ringkasan">
                        <div><dt>Tampil</dt><dd id="stat-total">0</dd></div>
                        <div><dt>Sekolah</dt><dd id="stat-sekolah">0</dd></div>
                        <div><dt>Pariwisata</dt><dd id="stat-wisata">0</dd></div>
                    </dl>
                    <p class="ringkasan__sub" id="ringkasan-sub"></p>
                    <p class="catatan" id="info-sumber"></p>
                </section>

                <section class="panel__bagian panel__bagian--daftar" aria-labelledby="judul-daftar">
                    <h2 id="judul-daftar">Daftar objek <span id="jumlah-tampil" class="jumlah"></span></h2>
                    <p id="status" class="status" role="status"></p>
                    <ul id="daftar-objek" class="hasil"></ul>
                </section>
                <section id="object-detail" class="object-detail" hidden></section>
            </aside>

            <div id="sidebar-resize" class="sidebar-resize" role="separator" tabindex="0" aria-label="Atur lebar panel filter" aria-orientation="vertical" aria-controls="peta-panel" aria-valuemin="250" aria-valuemax="600" aria-valuenow="360"></div>
            <div class="map-stage">
                <button
                    type="button"
                    class="sidebar-toggle"
                    id="sidebar-toggle"
                    aria-expanded="false" aria-controls="peta-panel"
                >
                    <span class="sidebar-toggle__arrow" aria-hidden="true">${icon("analysis")}</span>
                    <span class="sidebar-toggle__label">Cari &amp; filter</span>
                </button>
                <div class="map-view-switch" role="group" aria-label="Mode tampilan peta">
                    <button type="button" id="map-2d" aria-pressed="true" aria-controls="map">${icon("map")} Peta 2D</button>
                    <button type="button" id="globe-open" aria-pressed="false" aria-controls="minahasa-globe">${icon("globe")} Globe 3D</button>
                </div>
                <div class="map-share-feedback" hidden>
                    <p role="status"></p>
                    <input aria-label="Tautan peta" type="url" readonly hidden>
                </div>
                <p class="route-pick-hint" role="status" hidden>Klik lokasi awal perjalanan di peta.</p>
                <div class="measure-panel" id="measure-panel" hidden></div>
                <div id="map" role="region" aria-label="Peta interaktif sekolah dan pariwisata"></div>
            </div>
        </div>
    `;

    const layoutEl = outlet.querySelector("#peta-layout");
    const panelEl = outlet.querySelector("#peta-panel");
    const mapEl = outlet.querySelector("#map");
    const measurePanelEl = outlet.querySelector("#measure-panel");
    const sidebarToggleBtn = outlet.querySelector("#sidebar-toggle");
    const mobileFilterToggleBtn = outlet.querySelector("#mobile-filter-toggle");

    let filterPanel = null;
    let shareTimer;
    const shareFeedback = outlet.querySelector(".map-share-feedback");
    const detail = outlet.querySelector("#object-detail");
    const sections = [...panelEl.querySelectorAll(".panel__bagian")];
    let previousScroll = 0;
    layoutEl.addEventListener("objectdetail", e => {
        if (detail.hidden) previousScroll = panelEl.scrollTop;
        sections.forEach(el => el.hidden = true);
        detail.hidden = false;
        detail.innerHTML = '<button type="button" class="detail-back">← Kembali ke filter</button>' + e.detail.html;
        detail.querySelector('.detail-back').onclick = () => layoutEl.dispatchEvent(new Event('objectdetailclose'));
        e.detail.bind(detail);
        setCollapsed(false);
        panelEl.scrollTop = 0;
        detail.querySelector(".detail-back").focus({ preventScroll: true });
    });
    layoutEl.addEventListener('objectdetailclose', () => {
        if (detail.hidden) return;
        detail.hidden = true;
        detail.replaceChildren();
        sections.forEach(el => el.hidden = false);
        panelEl.scrollTop = previousScroll;
    });

    const mapController = createMapController({
        layoutElement: layoutEl,
        mapElement: mapEl,
        measurePanelElement: measurePanelEl,
        getSpatialInfo,
        onShare: shareMap,
        onKecamatanClick: (namaKecamatan) => {
            if (filterPanel) {
                filterPanel.selectKecamatanFromMap(namaKecamatan);
            }
        },
    });

    filterPanel = createFilterPanel({
        rootEl: outlet,
        mapController,
        getSpatialInfo,
    });

    async function shareMap() {
        const url = new URL(window.location.href);
        const { kecamatan, kategori, subkat, kata, modeWilayah } = filterPanel.getFilters();
        const view = mapController.getShareView();
        const query = new URLSearchParams({ ...view, basis: modeWilayah });
        for (const [key, value] of Object.entries({ kecamatan, kategori, subkat, cari: kata })) {
            if (value && value !== "Semua") query.set(key, value);
        }
        url.hash = "/peta?" + query;
        const status = shareFeedback.querySelector("p");
        const field = shareFeedback.querySelector("input");
        clearTimeout(shareTimer);
        field.hidden = true;
        try {
            await navigator.clipboard.writeText(url.href);
            status.textContent = "Tautan peta disalin.";
            shareFeedback.hidden = false;
            shareTimer = setTimeout(() => { shareFeedback.hidden = true; }, 3600);
        } catch {
            status.textContent = "Salin tautan peta dari kolom ini.";
            field.value = url.href;
            field.hidden = false;
            shareFeedback.hidden = false;
            field.focus();
            field.select();
        }
    }

    const divider = outlet.querySelector("#sidebar-resize");
    const mobile = window.matchMedia("(max-width: 860px)");
    let width = 320;
    try { width = Number(localStorage.getItem("minahasa-sidebar-width")) || 320; } catch {}
    let dragging = false;
    function setWidth(value) {
        const max = Math.max(250, Math.min(600, layoutEl.clientWidth - 320));
        width = Math.round(Math.max(250, Math.min(max, value)));
        layoutEl.style.setProperty("--sidebar-width", `${width}px`);
        divider.setAttribute("aria-valuemax", String(max));
        divider.setAttribute("aria-valuenow", String(width));
    }
    function setCollapsed(collapsed) {
        layoutEl.classList.toggle("layout--sidebar-collapsed", collapsed);
        panelEl.inert = collapsed;
        divider.inert = collapsed || mobile.matches;
        sidebarToggleBtn.setAttribute("aria-expanded", String(!collapsed));
        sidebarToggleBtn.querySelector(".sidebar-toggle__label").textContent = collapsed ? "Cari & filter" : "Tutup panel";
        mapController.invalidateSize();
    }
    function syncViewport() {
        setWidth(width);
        divider.inert = mobile.matches || panelEl.inert;
    }
    layoutEl.addEventListener("routeoriginpicking", () => {
        if (!mobile.matches) return;
        setCollapsed(true);
        window.scrollTo(0, 0);
    });
    layoutEl.addEventListener("routeoriginpicked", () => {
        if (detail.hidden) return;
        setCollapsed(false);
        detail.querySelector(".popup-road-start").focus();
    });
    layoutEl.addEventListener("satellitepreview", () => {
        if (!mobile.matches) return;
        setCollapsed(true);
        window.scrollTo(0, 0);
        sidebarToggleBtn.focus({ preventScroll: true });
    });
    sidebarToggleBtn.addEventListener("click", () => {
        const opening = panelEl.inert;
        setCollapsed(!opening);
        if (opening) (detail.hidden ? panelEl.querySelector("#cari") : detail.querySelector(".detail-back")).focus({ preventScroll: true });
    });
    mobileFilterToggleBtn.addEventListener("click", () => {
        setCollapsed(true);
        sidebarToggleBtn.focus();
    });
    panelEl.addEventListener("keydown", event => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        setCollapsed(true);
        sidebarToggleBtn.focus({ preventScroll: true });
    });
    divider.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        dragging = true;
        divider.setPointerCapture(event.pointerId);
        layoutEl.classList.add("layout--resizing");
        event.preventDefault();
    });
    divider.addEventListener("pointermove", (event) => {
        if (dragging) setWidth(event.clientX - layoutEl.getBoundingClientRect().left);
    });
    function endDrag() {
        dragging = false;
        try { localStorage.setItem("minahasa-sidebar-width", String(width)); } catch {}
        layoutEl.classList.remove("layout--resizing");
    }
    divider.addEventListener("pointerup", endDrag);
    divider.addEventListener("pointercancel", endDrag);
    divider.addEventListener("lostpointercapture", endDrag);
    divider.addEventListener("keydown", (event) => {
        const delta = {ArrowLeft: -20, ArrowRight: 20}[event.key];
        if (delta === undefined) return;
        event.preventDefault();
        setWidth(width + delta);
        try { localStorage.setItem("minahasa-sidebar-width", String(width)); } catch {}
    });
    mobile.addEventListener("change", syncViewport);
    const observer = new ResizeObserver(() => mapController.invalidateSize());
    observer.observe(mapEl);
    const layoutObserver = new ResizeObserver(() => setWidth(width));
    layoutObserver.observe(layoutEl);
    setCollapsed(true);
    syncViewport();

    layoutEl.addEventListener("globeopened", () => setCollapsed(true));
    const unmountGlobe = mountGlobe(outlet, loadAllData, mapController.getDistrictLabelPositions);

    function unmount() {
        clearTimeout(shareTimer);
        unmountGlobe();
        observer.disconnect();
        layoutObserver.disconnect();
        mobile.removeEventListener("change", syncViewport);
        mapController.destroy();
    }

    try {
        const snapshot = await loadAllData();
        if (signal?.aborted) return unmount;

        mapController.setBatasWilayah(
            snapshot.kabupatenGeojson,
            snapshot.kecamatanGeojson,
        );
        const kecamatan = filterPanel.init({
            initial: {
                kecamatan: params.get("kecamatan"),
                kategori: params.get("kategori"),
                modeWilayah: params.get("basis"),
                subkat: params.get("subkategori") || params.get("subkat"),
                kata: params.get("cari")?.slice(0, 200),
            },
            fiturTitik: snapshot.titikFeatures,
            kecamatanGeojson: snapshot.kecamatanGeojson,
            spatialSummary: snapshot.spatialSummary,
        });
        mapController.hitungBatasAwal();
        if (kecamatan !== "Semua") mapController.highlightKecamatan(kecamatan);
        mapController.restoreShareView(params);
        if (params.get("mode") === "globe") layoutEl.querySelector("#globe-open").click();
    } catch (err) {
        console.error(err);
        if (!signal?.aborted) {
            filterPanel.tampilkanGalat(err.message);
        }
    }

    return unmount;
}
