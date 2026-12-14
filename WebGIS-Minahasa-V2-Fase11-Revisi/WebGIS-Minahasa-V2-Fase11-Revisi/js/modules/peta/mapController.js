import { APP_CONFIG } from "../../config/appConfig.js";
import { amankan, teks } from "../../utils/dom.js";
import { icon } from "../../utils/icons.js";
import { createMeasureController } from "./measureControl.js";
import { fetchRoadRoute } from "./roadRoute.js";
import { objectSymbol, subcategorySymbols } from "./objectSymbols.js";
import { isiPopup } from "./popupBuilder.js";

/**
 * Pengontrol peta Leaflet untuk modul Peta Interaktif Lanjutan.
 * Mendukung multi-basemap, marker clustering, kontrol fullscreen & extent awal,
 * pengukuran jarak/luas, koordinat kursor, legenda anti-tumpuk, dan interaksi kecamatan.
 */
export function createMapController({
    layoutElement,
    mapElement,
    measurePanelElement,
    getSpatialInfo,
    onKecamatanClick,
    onShare,
}) {
    const L = window.L;
    if (!L) {
        throw new Error("Library Leaflet belum termuat.");
    }

    const mediaReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mediaSmallScreen = window.matchMedia("(max-width: 860px)");
    const supportsCluster = typeof L.markerClusterGroup === "function";

    const peta = L.map(mapElement).setView(
        APP_CONFIG.map.pusatAwal,
        APP_CONFIG.map.zoomAwal,
    );

    // Pilihan basemap
    const osmTiles = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
    const osmOptions = {
        maxZoom: 19,
        attribution: "&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a> contributors",
    };
    const osm = L.tileLayer(osmTiles, osmOptions);

    const satelit = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
            maxZoom: 19,
            attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics",
        },
    );

    const petaTerang = L.tileLayer(osmTiles, { ...osmOptions, className: "map-tiles--light" });

    const topografi = L.tileLayer(
        "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
        {
            maxZoom: 17,
            attribution:
                "Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap",
        },
    );

    const basemapChoices = {
        satelit: { label: "Citra Satelit (Esri)", layer: satelit },
        osm: { label: "OpenStreetMap", layer: osm },
        terang: { label: "Peta Terang (OpenStreetMap)", layer: petaTerang },
        topografi: { label: "Topografi (OpenTopoMap)", layer: topografi },
    };
    satelit.addTo(peta);

    peta.createPane("batas");
    peta.getPane("batas").style.zIndex = 380;
    const labelPane = peta.createPane("namaKecamatan");
    labelPane.style.zIndex = 440;
    labelPane.style.pointerEvents = "none";
    peta.createPane("titik");
    peta.getPane("titik").style.zIndex = 450;

    let useClustering = supportsCluster;
    let lapisTitik = createTitikContainer(useClustering);
    let lapisKabupaten = null;
    let lapisKecamatan = null;
    let layerControl = null;
    let batasAwal = null;
    let selectedKecamatan = "Semua";
    let lastFeatures = [];
    let isDestroyed = false;
    let isFallbackFullscreen = false;

    const kecLayersByName = new Map();
    const namaKecamatan = L.layerGroup();

    function createTitikContainer(clustered) {
        if (clustered && supportsCluster) {
            return L.markerClusterGroup({
                disableClusteringAtZoom: 15,
                maxClusterRadius: 48,
                spiderfyOnMaxZoom: true,
                showCoverageOnHover: false,
                iconCreateFunction: (cluster) => {
                    const count = cluster.getChildCount();
                    const size = count >= 30 ? 46 : count >= 10 ? 40 : 34;
                    const schools = cluster.getAllChildMarkers().filter(m => m.feature?.properties?.KATEGORI === "Sekolah").length;
                    const ratio = schools / count * 100;
                    const color = `conic-gradient(#2563eb 0% ${ratio}%, #f97316 ${ratio}% 100%)`;
                    return L.divIcon({
                        html: `<span style="--cluster-ring:${color}" title="${schools} sekolah, ${count-schools} pariwisata">${count}</span>`,
                        className: "minahasa-cluster",
                        iconSize: L.point(size, size),
                    });
                },
            });
        }
        return L.featureGroup();
    }

    // Kontrol pengukuran jarak & luas
    let btnDistance = null;
    let btnArea = null;
    let btnFullscreen = null;
    let userLocation = null;
    let routeOrigin = null, roadLayer = null, roadRequest = null;
    let pickingOrigin = false;
    let originLabel = "";
    function updateOriginStatus(message) {
        const status = layoutElement.querySelector(".popup-road-status");
        if (status) status.textContent = message;
    }
    function stopOriginPick() {
        pickingOrigin = false;
        mapElement.classList.remove("is-picking-origin");
        layoutElement.querySelector(".route-pick-hint").hidden = true;
    }
    function setOrigin(latlng, label, accuracy = 0) {
        clearRoad();
        if (userLocation) peta.removeLayer(userLocation);
        routeOrigin = latlng;
        originLabel = label;
        const marker = L.circleMarker(latlng, {
            radius: 8, color: "white", weight: 3, fillColor: "#2563eb", fillOpacity: 1,
        }).bindPopup(label);
        const layers = accuracy > 0
            ? [L.circle(latlng, { radius: accuracy, color: "#2563eb", fillOpacity: .1, interactive: false }), marker]
            : [marker];
        userLocation = L.layerGroup(layers).addTo(peta);
        updateOriginStatus(label + " siap dipakai untuk menghitung rute.");
    }
    function pickOrigin(event) {
        if (!pickingOrigin || event.target.closest(".leaflet-control, .leaflet-popup")) return;
        event.stopImmediatePropagation();
        const latlng = peta.mouseEventToLatLng(event);
        stopOriginPick();
        setOrigin(latlng, "Titik awal pilihanmu");
        layoutElement.dispatchEvent(new Event("routeoriginpicked"));
    }
    mapElement.addEventListener("click", pickOrigin, true);
    layoutElement.addEventListener("objectdetailclose", stopOriginPick);
    function clearRoad() {
        roadRequest?.abort(); roadRequest = null;
        if (roadLayer) { peta.removeLayer(roadLayer); roadLayer = null; }
    }
    async function showRoad(destination, status, button) {
        if (!routeOrigin) { status.textContent = 'Gunakan Lokasi saya atau pilih titik awal langsung di peta.'; return; }
        if (!window.confirm('Kirim koordinat titik awal dan tujuan ke layanan OSRM untuk menghitung rute mobil?')) return;
        clearRoad();
        const request = new AbortController(); roadRequest = request;
        const timer = setTimeout(() => request.abort(), 15000);
        button.disabled = true; status.textContent = 'Menghitung rute…';
        try {
            const route = await fetchRoadRoute(routeOrigin, destination, request.signal);
            if (roadRequest !== request || isDestroyed) return;
            roadLayer = L.geoJSON(route.geometry, {style:{color:'#087e91',weight:5,opacity:.9},interactive:false}).addTo(peta);
            peta.fitBounds(roadLayer.getBounds(), {padding:[35,35],animate:!mediaReducedMotion.matches});
            status.textContent = `${(route.distance/1000).toFixed(2)} km · sekitar ${Math.ceil(route.duration/60)} menit (mobil, tanpa lalu lintas langsung).`;
        } catch { if (roadRequest === request) status.textContent = 'Rute gagal dimuat. Coba lagi atau gunakan Google Maps.'; }
        finally { clearTimeout(timer); button.disabled = false; }
    }

    const measure = createMeasureController({
        peta,
        mapElement,
        panelEl: measurePanelElement,
        onModeChange: (activeMode) => {
            if (btnDistance) {
                btnDistance.classList.toggle(
                    "map-tool-btn--active",
                    activeMode === "distance",
                );
            }
            if (btnArea) {
                btnArea.classList.toggle(
                    "map-tool-btn--active",
                    activeMode === "area",
                );
            }
        },
    });

    function buatBatasKabupaten(data) {
        return L.geoJSON(data, {
            pane: "batas",
            interactive: false,
            style: (fitur) => {
                const danau =
                    teks(fitur.properties?.NAMOBJ).toLowerCase() === "danau";
                const satellite = peta.hasLayer(satelit);
                return danau
                    ? {
                          color: satellite ? "#a5e7ff" : "#1e293b",
                          weight: 1.5,
                          fillColor: "#93c5fd",
                          fillOpacity: satellite ? 0 : 0.45,
                      }
                    : { color: satellite ? "#ffe099" : "#1e293b", weight: satellite ? 3.3 : 2.5, fill: false };
            },
        });
    }

    function styleKecamatan(nama) {
        const satellite = peta.hasLayer(satelit);
        const isSelected =
            selectedKecamatan !== "Semua" && nama === selectedKecamatan;
        return isSelected
            ? {
                  color: satellite ? "#ffffff" : "#0e7490",
                  weight: satellite ? 3 : 2.5,
                  fillColor: "#0e7490",
                  fillOpacity: 0.14,
              }
            : {
                  color: satellite ? "#91eee0" : "#64748b",
                  weight: satellite ? 1.8 : 1,
                  fillColor: "#ffffff",
                  fillOpacity: 0,
              };
    }

    function buatBatasKecamatan(data) {
        kecLayersByName.clear();
        return L.geoJSON(data, {
            pane: "batas",
            style: (fitur) => styleKecamatan(teks(fitur.properties?.NAMOBJ)),
            onEachFeature: (fitur, lapisan) => {
                const nama = teks(fitur.properties?.NAMOBJ);
                if (!nama) return;

                kecLayersByName.set(nama, lapisan);
                lapisan.bindTooltip("Kecamatan " + amankan(nama), {
                    sticky: true,
                });

                lapisan.on("mouseover", () => {
                    if (measure.isActive()) return;
                    if (nama !== selectedKecamatan) {
                        lapisan.setStyle({ weight: 2.7, color: peta.hasLayer(satelit) ? "#ffffff" : "#0d3b4c" });
                    }
                });

                lapisan.on("mouseout", () => {
                    lapisan.setStyle(styleKecamatan(nama));
                });

                lapisan.on("click", () => {
                    if (measure.isActive()) return;
                    if (typeof onKecamatanClick === "function") {
                        onKecamatanClick(nama);
                    }
                });
            },
        });
    }

    function buatMarker(fitur, posisi) {
        const { KATEGORI, SUB_KAT, NAMA_OBJ } = fitur.properties || {};
        return L.marker(posisi, {
            pane: "titik",
            title: teks(NAMA_OBJ),
            icon: L.divIcon({
                className: "object-marker",
                html: objectSymbol(KATEGORI, SUB_KAT),
                iconSize: [32, 32],
                iconAnchor: [16, 16],
            }),
        });
    }

    function buatToolbarKontrol() {
        const toolbar = L.control({ position: "topleft" });

        toolbar.onAdd = () => {
            const wrap = L.DomUtil.create("div", "map-toolbar");
            const group = L.DomUtil.create("div", "map-toolbar__group", wrap);

            btnFullscreen = L.DomUtil.create("button", "map-tool-btn", group);
            btnFullscreen.type = "button";
            btnFullscreen.title = "Layar penuh";
            btnFullscreen.setAttribute("aria-label", "Mode layar penuh peta");
            btnFullscreen.innerHTML = icon("fullscreen", "icon icon--sm");

            const btnHome = L.DomUtil.create("button", "map-tool-btn", group);
            btnHome.type = "button";
            btnHome.title = "Kembali ke cakupan awal Kabupaten Minahasa";
            btnHome.setAttribute(
                "aria-label",
                "Kembali ke cakupan awal Kabupaten Minahasa",
            );
            btnHome.innerHTML = icon("homeExtent", "icon icon--sm");

            btnDistance = L.DomUtil.create("button", "map-tool-btn", group);
            btnDistance.type = "button";
            btnDistance.title = "Ukur jarak";
            btnDistance.setAttribute("aria-label", "Ukur jarak di peta");
            btnDistance.innerHTML = icon("ruler", "icon icon--sm");

            btnArea = L.DomUtil.create("button", "map-tool-btn", group);
            btnArea.type = "button";
            btnArea.title = "Ukur luas wilayah";
            btnArea.setAttribute("aria-label", "Ukur luas wilayah di peta");
            btnArea.innerHTML = icon("polygonArea", "icon icon--sm");

            const locate = L.DomUtil.create("button", "map-tool-btn", group);
            locate.type = "button"; locate.title = "Lokasi saya"; locate.setAttribute("aria-label", "Tampilkan lokasi saya");
            locate.innerHTML = icon("target", "icon icon--sm");
            locate.addEventListener("click", () => {
                locate.disabled = true;
                peta.locate({setView: false, timeout: 12000, enableHighAccuracy: true});
            });
            peta.on("locationfound", e => {
                locate.disabled = false;
                if (pickingOrigin) return;
                const center = batasAwal?.getCenter() || L.latLng(APP_CONFIG.map.pusatAwal);
                const message = e.latlng.distanceTo(center) > 150000
                    ? "Perkiraan lokasi perangkat terlalu jauh dari Minahasa."
                    : e.accuracy > 1000 ? "Perkiraan lokasi perangkat kurang akurat." : "";
                if (message) {
                    updateOriginStatus(message + " Gunakan Pilih titik awal di peta.");
                    L.popup().setLatLng(peta.getCenter()).setContent(message + " Kamu bisa memilih titik awal secara manual.").openOn(peta);
                    return;
                }
                setOrigin(e.latlng, "Lokasi perangkat (perkiraan)", e.accuracy);
                peta.setView(e.latlng, 15);
            });
            peta.on("locationerror", () => { locate.disabled = false; L.popup().setLatLng(peta.getCenter()).setContent("Lokasi tidak tersedia. Periksa izin lokasi browser dan koneksi.").openOn(peta); });
            const share = L.DomUtil.create("button", "map-tool-btn", group);
            share.type = "button";
            share.title = "Salin tautan peta";
            share.setAttribute("aria-label", share.title);
            share.innerHTML = icon("link", "icon icon--sm");
            share.addEventListener("click", onShare);
            L.DomEvent.disableClickPropagation(wrap);

            btnFullscreen.addEventListener("click", toggleFullscreen);
            btnHome.addEventListener("click", () => resetTampilan());
            btnDistance.addEventListener("click", () =>
                measure.setMode("distance"),
            );
            btnArea.addEventListener("click", () => measure.setMode("area"));

            return wrap;
        };

        toolbar.addTo(peta);
    }

    function syncFullscreenButton(isFs) {
        if (!btnFullscreen) return;
        btnFullscreen.innerHTML = icon(
            isFs ? "exitFullscreen" : "fullscreen",
            "icon icon--sm",
        );
        btnFullscreen.title = isFs ? "Keluar dari layar penuh" : "Layar penuh";
        btnFullscreen.classList.toggle("map-tool-btn--active", isFs);
        setTimeout(() => {
            if (!isDestroyed) peta.invalidateSize();
        }, 120);
    }

    function handleFullscreenChange() {
        if (isDestroyed) return;
        const active = document.fullscreenElement === layoutElement;
        syncFullscreenButton(active || isFallbackFullscreen);
    }

    async function toggleFullscreen() {
        if (document.fullscreenElement === layoutElement) {
            try {
                await document.exitFullscreen();
            } catch {
                layoutElement.classList.remove("layout--fullscreen");
                isFallbackFullscreen = false;
                syncFullscreenButton(false);
            }
            return;
        }

        if (isFallbackFullscreen) {
            layoutElement.classList.remove("layout--fullscreen");
            isFallbackFullscreen = false;
            syncFullscreenButton(false);
            return;
        }

        if (
            document.fullscreenEnabled &&
            typeof layoutElement.requestFullscreen === "function"
        ) {
            try {
                await layoutElement.requestFullscreen();
                if (document.fullscreenElement === layoutElement) {
                    syncFullscreenButton(true);
                    return;
                }
            } catch {
                // fallback jika Fullscreen API ditolak browser/iframe
            }
        }

        layoutElement.classList.add("layout--fullscreen");
        isFallbackFullscreen = true;
        syncFullscreenButton(true);
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    function buatKontrolKoordinat() {
        L.control.scale({ position: "bottomleft", imperial: false, metric: true }).addTo(peta);

        const coordControl = L.control({ position: "bottomleft" });
        let boxEl = null;

        coordControl.onAdd = () => {
            boxEl = L.DomUtil.create("div", "coord-box");
            boxEl.id = "cursor-coords";
            const [lat, lng] = APP_CONFIG.map.pusatAwal;
            boxEl.textContent = `Lat: ${lat.toFixed(5)} | Lng: ${lng.toFixed(5)}`;
            L.DomEvent.disableClickPropagation(boxEl);
            return boxEl;
        };

        coordControl.addTo(peta);

        peta.on("mousemove", (e) => {
            if (boxEl) {
                boxEl.textContent = `Lat: ${e.latlng.lat.toFixed(5)} | Lng: ${e.latlng.lng.toFixed(5)}`;
            }
        });
    }

    function buatLegenda(adaKabupaten, adaKecamatan) {
        const legenda = L.control({ position: "bottomright" });

        legenda.onAdd = () => {
            const div = L.DomUtil.create("div", "legenda");
            const startCollapsed = mediaSmallScreen.matches;
            if (startCollapsed) {
                div.classList.add("legenda--collapsed");
            }

            let rowsHtml =
                '<div class="legenda__baris"><span class="legenda__titik" style="background:' +
                APP_CONFIG.map.warna.Sekolah +
                '"></span>Sekolah</div>' +
                '<div class="legenda__baris"><span class="legenda__titik" style="background:' +
                APP_CONFIG.map.warna.Pariwisata +
                '"></span>Pariwisata</div>';

            if (adaKabupaten) {
                rowsHtml +=
                    '<div class="legenda__baris"><span class="legenda__garis legenda__garis--kabupaten"></span>Batas kabupaten</div>';
            }
            if (adaKecamatan) {
                rowsHtml +=
                    '<div class="legenda__baris"><span class="legenda__garis legenda__garis--kecamatan"></span>Batas kecamatan</div>';
            }

            div.innerHTML = `
                <div class="legenda__header">
                    <h4>Legenda</h4>
                    <button type="button" class="legenda__toggle" aria-expanded="${String(!startCollapsed)}">${startCollapsed ? "Buka" : "Tutup"}</button>
                </div>
                <div class="legenda__body">
                    ${rowsHtml}
                    <details class="legend-symbols">
                        <summary>Simbol subkategori</summary>
                        ${Object.entries(subcategorySymbols).map(([category, symbols]) =>
                            Object.keys(symbols).map(label =>
                                `<div class="legenda__baris">${objectSymbol(category, label)}${amankan(label)}</div>`
                            ).join("")
                        ).join("")}
                    </details>
                </div>
            `;

            const toggleBtn = div.querySelector(".legenda__toggle");
            toggleBtn.addEventListener("click", () => {
                const collapsed = div.classList.toggle("legenda--collapsed");
                toggleBtn.textContent = collapsed ? "Buka" : "Tutup";
                toggleBtn.setAttribute("aria-expanded", String(!collapsed));
            });

            L.DomEvent.disableClickPropagation(div);
            L.DomEvent.disableScrollPropagation(div);
            return div;
        };

        legenda.addTo(peta);
    }

    function buatKontrolLayer() {
        if (layerControl) {
            peta.removeControl(layerControl);
        }
        const basemaps = Object.fromEntries(Object.values(basemapChoices)
            .map(({ label, layer }) => [label, layer]));

        const overlay = { "Sekolah dan pariwisata": lapisTitik };
        if (lapisKabupaten) {
            overlay["Batas kabupaten"] = lapisKabupaten;
        }
        if (lapisKecamatan) {
            overlay["Batas kecamatan"] = lapisKecamatan;
        }

        layerControl = L.control
            .layers(basemaps, overlay, {
                position: "topright",
                collapsed: true,
            })
            .addTo(peta);
    }

    function rapikanLabelKecamatan() {
        if (!peta.hasLayer(namaKecamatan)) return;
        const occupied = [...mapElement.querySelectorAll(".minahasa-cluster, .object-marker")]
            .map(element => element.getBoundingClientRect());
        namaKecamatan.eachLayer(label => {
            const element = label.getElement();
            if (!element) return;
            element.style.translate = "";
            const box = element.getBoundingClientRect();
            const offset = [0, -16, 16, -26, 26].find(y => !occupied.some(other =>
                box.left < other.right + 3 && box.right > other.left - 3
                && box.top + y < other.bottom + 3 && box.bottom + y > other.top - 3));
            element.style.visibility = offset === undefined ? "hidden" : "";
            if (offset === undefined) return;
            if (offset) element.style.translate = "0 " + offset + "px";
            occupied.push({ left: box.left, right: box.right, top: box.top + offset, bottom: box.bottom + offset });
        });
    }

    function sinkronkanTampilanSatelit() {
        const satellite = peta.hasLayer(satelit);
        mapElement.classList.toggle("map--satellite", satellite);
        lapisKabupaten?.resetStyle();
        lapisKecamatan?.resetStyle();
        if (satellite && lapisKecamatan && peta.hasLayer(lapisKecamatan)) {
            namaKecamatan.addTo(peta);
            rapikanLabelKecamatan();
        } else {
            namaKecamatan.remove();
        }
    }

    function setBatasWilayah(kabupatenGeojson, kecamatanGeojson) {
        if (isDestroyed) return;

        if (kabupatenGeojson) {
            lapisKabupaten = buatBatasKabupaten(kabupatenGeojson).addTo(peta);
        }
        if (kecamatanGeojson) {
            lapisKecamatan = buatBatasKecamatan(kecamatanGeojson).addTo(peta);
            for (const [nama, polygon] of kecLayersByName) {
                L.tooltip({
                    pane: "namaKecamatan",
                    className: "satellite-district-label",
                    direction: "center",
                    permanent: true,
                }).setLatLng(polygon.getCenter()).setContent(amankan(nama)).addTo(namaKecamatan);
            }
        }

        lapisTitik.addTo(peta);

        buatToolbarKontrol();
        buatKontrolKoordinat();
        buatLegenda(Boolean(lapisKabupaten), Boolean(lapisKecamatan));
        sinkronkanTampilanSatelit();
        peta.on("layeradd layerremove", ({ layer }) => {
            if (layer === satelit || layer === lapisKecamatan) sinkronkanTampilanSatelit();
        });
        peta.on("moveend resize", rapikanLabelKecamatan);
        buatKontrolLayer();
    }

    function renderTitik(featuresTerpilih, sesuaikanPeta) {
        if (isDestroyed) return [];

        layoutElement.dispatchEvent(new Event("objectdetailclose"));
        lastFeatures = featuresTerpilih;
        lapisTitik.clearLayers();
        const itemDaftar = [];

        if (featuresTerpilih.length) {
            const geoLayer = L.geoJSON(
                { type: "FeatureCollection", features: featuresTerpilih },
                {
                    pointToLayer: buatMarker,
                    onEachFeature: (fitur, lapisan) => {
                        const p = fitur.properties || {};
                        const spatialInfo =
                            typeof getSpatialInfo === "function"
                                ? getSpatialInfo(p.ID)
                                : null;

                        lapisan.showObjectDetail = () => {
                            layoutElement.dispatchEvent(new CustomEvent('objectdetail', {detail: {
                                html: isiPopup(p, lapisan.getLatLng(), spatialInfo),
                                bind: root => {
                            const road = root?.querySelector('.popup-road-start');
                            const status = root?.querySelector('.popup-road-status');
                            if (road && status) {
                                if (routeOrigin) status.textContent = originLabel + " siap dipakai untuk menghitung rute.";
                                root.querySelector(".popup-road-origin").onclick = () => {
                                    if (measure.isActive()) measure.setMode(null);
                                    peta.closePopup();
                                    if (batasAwal && (peta.getZoom() > 12 || !batasAwal.pad(.5).contains(peta.getCenter()))) {
                                        peta.fitBounds(batasAwal, { animate: false });
                                    }
                                    pickingOrigin = true;
                                    mapElement.classList.add("is-picking-origin");
                                    layoutElement.querySelector(".route-pick-hint").hidden = false;
                                    status.textContent = "Klik titik awal pada peta, misalnya di sekitar kampus UNIMA.";
                                    layoutElement.dispatchEvent(new Event("routeoriginpicking"));
                                };
                                road.onclick = () => showRoad(lapisan.getLatLng(), status, road);
                                root.querySelector('.popup-road-clear').onclick = () => { clearRoad(); status.textContent = 'Rute dihapus.'; };
                            }
                            const preview = root.querySelector(".detail-satellite");
                            const previousLayer = [osm, petaTerang, topografi].find(layer => peta.hasLayer(layer));
                            const syncPreview = () => {
                                const active = peta.hasLayer(satelit);
                                preview.textContent = active ? "Kembali ke peta dasar" : "Lihat area pada citra satelit";
                                preview.setAttribute("aria-pressed", String(active));
                            };
                            preview.onclick = () => {
                                const active = peta.hasLayer(satelit);
                                [osm, satelit, petaTerang, topografi].forEach(layer => peta.removeLayer(layer));
                                (active ? previousLayer || osm : satelit).addTo(peta);
                                if (!active) {
                                    peta.setView(lapisan.getLatLng(), Math.max(peta.getZoom(), 15));
                                    layoutElement.dispatchEvent(new Event("satellitepreview"));
                                }
                                syncPreview();
                            };
                            syncPreview();
                            const copy = root?.querySelector(".popup-copy");
                            copy?.addEventListener("click", async () => {
                                try { await navigator.clipboard.writeText(copy.dataset.coords); copy.textContent = "Tersalin"; }
                                catch { copy.textContent = "Salin koordinat dari teks di atas"; }
                            });
                                }
                            }}));
                        };
                        if (teks(p.NAMA_OBJ)) {
                            lapisan.bindTooltip(amankan(teks(p.NAMA_OBJ)), {
                                direction: "top",
                                offset: [0, -6],
                            });
                        }

                        lapisan.on("click", (e) => {
                            if (measure.isActive()) {
                                L.DomEvent.stop(e);
                                peta.fire("click", { latlng: e.latlng });
                            } else {
                                lapisan.showObjectDetail();
                            }
                        });

                        itemDaftar.push({ fitur, lapisan, spatialInfo });
                    },
                },
            );

            lapisTitik.addLayer(geoLayer);
        }

        rapikanLabelKecamatan();

        if (sesuaikanPeta && featuresTerpilih.length) {
            const bounds = lapisTitik.getBounds();
            if (bounds && bounds.isValid()) {
                peta.fitBounds(bounds.pad(0.15), {
                    maxZoom: 15,
                    animate: !mediaReducedMotion.matches,
                });
            }
        }

        return itemDaftar;
    }

    function setClustering(enabled) {
        if (isDestroyed || !supportsCluster) return [];
        const next = Boolean(enabled);
        if (next === useClustering) return [];

        const wasOnMap = peta.hasLayer(lapisTitik);
        if (wasOnMap) {
            peta.removeLayer(lapisTitik);
        }
        useClustering = next;
        lapisTitik = createTitikContainer(useClustering);
        if (wasOnMap) {
            lapisTitik.addTo(peta);
        }
        buatKontrolLayer();
        return renderTitik(lastFeatures, false);
    }

    function highlightKecamatan(namaKecamatan) {
        selectedKecamatan = namaKecamatan || "Semua";
        kecLayersByName.forEach((layer, nama) => {
            layer.setStyle(styleKecamatan(nama));
        });
        if (
            selectedKecamatan !== "Semua" &&
            kecLayersByName.has(selectedKecamatan)
        ) {
            const target = kecLayersByName.get(selectedKecamatan);
            const bounds = target.getBounds();
            if (bounds && bounds.isValid()) {
                peta.fitBounds(bounds.pad(0.12), {
                    maxZoom: 13,
                    animate: !mediaReducedMotion.matches,
                });
            }
        }
    }

    function hitungBatasAwal() {
        if (isDestroyed) return;
        if (lapisKabupaten && lapisKabupaten.getBounds().isValid()) {
            batasAwal = lapisKabupaten.getBounds();
        } else if (lapisTitik.getLayers().length) {
            batasAwal = lapisTitik.getBounds().pad(0.1);
        }
        if (batasAwal) {
            peta.fitBounds(batasAwal);
        }
    }

    function resetTampilan() {
        if (isDestroyed) return;
        layoutElement.dispatchEvent(new Event("objectdetailclose"));
        peta.closePopup();
        stopOriginPick();
        clearRoad(); routeOrigin = null; originLabel = "";
        if (userLocation) { peta.removeLayer(userLocation); userLocation = null; }
        if (batasAwal) {
            peta.fitBounds(batasAwal, { animate: !mediaReducedMotion.matches });
        }
    }

    function fokusKe(item) {
        if (isDestroyed) return;
        layoutElement.dispatchEvent(new Event("objectfocus"));
        const posisi = item.lapisan.getLatLng();
        const zoomTujuan = Math.max(peta.getZoom(), 15);

        if (mediaSmallScreen.matches) {
            window.scrollTo(0, 0);
        }

        if (
            useClustering &&
            supportsCluster &&
            typeof lapisTitik.zoomToShowLayer === "function"
        ) {
            lapisTitik.zoomToShowLayer(item.lapisan, () => {
                if (!isDestroyed) {
                    item.lapisan.showObjectDetail();
                }
            });
            return;
        }

        let sudahBuka = false;
        function bukaPopup() {
            if (sudahBuka || isDestroyed) return;
            sudahBuka = true;
            item.lapisan.showObjectDetail();
        }

        if (mediaReducedMotion.matches) {
            peta.setView(posisi, zoomTujuan, { animate: false });
            bukaPopup();
        } else {
            peta.once("moveend", bukaPopup);
            setTimeout(bukaPopup, 1400);
            peta.flyTo(posisi, zoomTujuan, { duration: 0.8 });
        }
    }

    function invalidateSize() {
        if (!isDestroyed) {
            setTimeout(() => {
                if (!isDestroyed) peta.invalidateSize();
            }, 60);
        }
    }

    function destroy() {
        if (isDestroyed) return;
        isDestroyed = true;
        mapElement.removeEventListener("click", pickOrigin, true);
        clearRoad();
        document.removeEventListener("fullscreenchange", handleFullscreenChange);
        layoutElement.classList.remove("layout--fullscreen");
        measure.destroy();
        peta.stopLocate();
        peta.remove();
    }

    function getShareView() {
        const center = peta.getCenter().wrap();
        const basemap = Object.keys(basemapChoices).find(key => peta.hasLayer(basemapChoices[key].layer));
        return { lat: center.lat.toFixed(5), lng: center.lng.toFixed(5), zoom: String(peta.getZoom()), basemap };
    }

    function restoreShareView(params) {
        const basemap = params.get("basemap");
        if (Object.hasOwn(basemapChoices, basemap)) {
            const selected = basemapChoices[basemap].layer;
            if (!peta.hasLayer(selected)) {
                for (const { layer } of Object.values(basemapChoices)) peta.removeLayer(layer);
                selected.addTo(peta);
            }
        }
        const values = ["lat", "lng", "zoom"].map(key => params.get(key));
        if (!values.every(value => value?.trim())) return;
        const [lat, lng, zoom] = values.map(Number);
        if (![lat, lng, zoom].every(Number.isFinite) || Math.abs(lat) > 85 || Math.abs(lng) > 180 || zoom < 0 || zoom > 19) return;
        peta.setView([lat, lng], zoom, { animate: false });
    }

    return {
        getShareView,
        restoreShareView,
        setBatasWilayah,
        getDistrictLabelPositions: () => [...kecLayersByName].map(([name, polygon]) => {
            const { lng, lat } = polygon.getCenter();
            return { name, coordinates: [lng, lat] };
        }),
        renderTitik,
        setClustering,
        highlightKecamatan,
        hitungBatasAwal,
        resetTampilan,
        fokusKe,
        invalidateSize,
        destroy,
        supportsCluster,
    };
}
