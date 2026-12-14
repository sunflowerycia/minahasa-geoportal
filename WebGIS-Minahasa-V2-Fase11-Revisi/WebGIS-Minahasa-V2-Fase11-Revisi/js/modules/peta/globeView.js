import { icon } from "../../utils/icons.js";
import { objectSymbol } from "./objectSymbols.js";

const cdn = "https://unpkg.com/maplibre-gl@6.22.0/dist/";
const minahasa = { center: [124.85, 1.24], zoom: 9.35, pitch: 52, bearing: -14 };
const earth = { ...minahasa, zoom: 1.2, pitch: 0, bearing: 0 };
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const mapStyle = {
    version: 8,
    projection: { type: "globe" },
    sky: {
        "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, .75, 2, .75, 5, 0],
    },
    light: { anchor: "viewport", position: [1.5, 305, 66] },
    sources: {
        imagery: {
            type: "raster",
            tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
            tileSize: 256,
            maxzoom: 19,
            attribution: "Citra © Esri, Maxar, Earthstar Geographics",
        },
    },
    layers: [{ id: "imagery", type: "raster", source: "imagery" }],
};

let library;
function loadMapLibre() {
    if (library) return library;
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = cdn + "maplibre-gl.css";
    const cssReady = new Promise((resolve, reject) => {
        stylesheet.onload = resolve;
        stylesheet.onerror = reject;
    });
    document.head.append(stylesheet);
    library = Promise.all([import(cdn + "maplibre-gl.mjs"), cssReady])
        .then(([maplibre]) => maplibre)
        .catch(error => {
            stylesheet.remove();
            library = undefined;
            throw error;
        });
    return library;
}

export function mountGlobe(outlet, loadData, getDistrictLabelPositions) {
    const toggle = outlet.querySelector("#globe-open");
    const stage = toggle.closest(".map-stage");
    const map2d = stage.querySelector("#map-2d");
    const dialog = document.createElement("section");
    dialog.hidden = true;
    dialog.className = "minahasa-globe";
    dialog.id = "minahasa-globe";
    dialog.setAttribute("aria-labelledby", "globe-title");
    dialog.innerHTML = `
        <header class="globe-header">
            <h2 id="globe-title">${icon("globe")} Minahasa 3D</h2>
        </header>
        <div class="globe-tools">
            <button type="button" class="btn" data-camera="minahasa">Fokus Minahasa</button>
            <button type="button" class="btn" data-camera="earth">Lihat bumi</button>
            <button type="button" class="btn" data-globe-action="tilt" aria-pressed="true">Kemiringan</button>
            <button type="button" class="btn" data-globe-action="terrain" aria-pressed="false">Relief</button>
            <button type="button" class="btn" data-globe-action="orbit" aria-pressed="false">Orbit</button>
            <form class="globe-search"><input type="search" aria-label="Cari objek di globe" placeholder="Cari sekolah atau wisata" list="globe-locations"><datalist id="globe-locations"></datalist><button class="btn">Cari</button></form>
            <label>Kategori <select id="globe-category"><option value="">Semua objek</option><option value="Sekolah">Pendidikan</option><option value="Pariwisata">Pariwisata</option></select></label>
        </div>
        <div class="globe-stage">
            <div class="globe-canvas" role="region" aria-label="Globe interaktif Minahasa"></div>
            <p class="globe-status" role="status" hidden></p>
        </div>`;
    stage.append(dialog);
    const canvas = dialog.querySelector(".globe-canvas");
    const earthCamera = () => ({ ...earth, zoom: earth.zoom + Math.log2(Math.min(1, Math.max(canvas.clientHeight, 1) / 320)) });
    const category = dialog.querySelector("select");
    const status = dialog.querySelector(".globe-status");
    const tools = dialog.querySelector(".globe-tools");
    const search = tools.querySelector(".globe-search");
    const orbitButton = tools.querySelector('[data-globe-action="orbit"]');
    const tiltButton = tools.querySelector('[data-globe-action="tilt"]');
    const terrainButton = tools.querySelector('[data-globe-action="terrain"]');
    let orbitFrame;
    let features = [];
    let markers = [];
    let districtLabels = [];
    let renderedFilter;
    let openPopup;
    let popup;
    let introTimer;
    let map;
    let session = 0;
    let timer;
    let ready = false;
    let labelLifecycle;

    function setStatus(message = "") {
        status.textContent = message;
        status.hidden = !message;
    }

    function disposeMap() {
        session++;
        ready = false;
        labelLifecycle?.abort();
        clearTimeout(timer);
        clearTimeout(introTimer);
        stopOrbit();
        popup?.remove();
        popup = undefined;
        for (const { marker } of markers) marker.remove();
        markers = [];
        for (const label of districtLabels) label.remove();
        districtLabels = [];
        renderedFilter = undefined;
        map?.remove();
        map = undefined;
    }

    function applyCategory() {
        if (!ready) return;
        const zoom = map.getZoom();
        canvas.classList.toggle("globe-canvas--world", zoom < 8);
        const filter = zoom >= 6 ? category.value : null;
        if (renderedFilter === filter) return;
        renderedFilter = filter;
        for (const entry of markers) {
            const show = filter !== null && (!filter || filter === entry.category);
            if (show === entry.visible) continue;
            if (show) entry.marker.addTo(map);
            else entry.marker.remove();
            entry.visible = show;
        }
    }

    function stopOrbit() {
        cancelAnimationFrame(orbitFrame);
        orbitFrame = undefined;
        orbitButton.setAttribute("aria-pressed", "false");
    }

    function startOrbit() {
        orbitButton.setAttribute("aria-pressed", "true");
        const origin = map.getCenter();
        const bearing = map.getBearing();
        const wholeEarth = map.getZoom() < 4;
        let degrees = 0;
        let lastTime = performance.now();
        function spin(now) {
            degrees = (degrees + Math.min(now - lastTime, 60) * .004) % 360;
            lastTime = now;
            if (wholeEarth) {
                const lng = ((origin.lng + degrees + 540) % 360) - 180;
                map.jumpTo({ center: [lng, origin.lat] });
            } else {
                map.jumpTo({ center: origin, bearing: bearing + degrees });
            }
            orbitFrame = requestAnimationFrame(spin);
        }
        orbitFrame = requestAnimationFrame(spin);
    }

    function moveCamera(target) {
        if (reducedMotion()) map.jumpTo(target);
        else map.flyTo({ ...target, duration: 1600 });
    }

    function useCamera(event) {
        if (!ready) return;
        const { camera, globeAction } = event.target.dataset;
        if (!camera && !globeAction) return;
        clearTimeout(introTimer);
        if (camera) {
            stopOrbit();
            tiltButton.setAttribute("aria-pressed", String(camera !== "earth"));
            moveCamera(camera === "earth" ? earthCamera() : minahasa);
        } else if (globeAction === "tilt") {
            stopOrbit();
            const tilt = tiltButton.getAttribute("aria-pressed") !== "true";
            tiltButton.setAttribute("aria-pressed", String(tilt));
            map.easeTo({ pitch: tilt ? minahasa.pitch : 0, duration: reducedMotion() ? 0 : 450 });
        } else if (globeAction === "terrain") {
            const enabled = terrainButton.getAttribute("aria-pressed") !== "true";
            map.setTerrain(enabled ? { source: "terrain", exaggeration: 1.45 } : null);
            terrainButton.setAttribute("aria-pressed", String(enabled));
        } else if (orbitFrame) {
            stopOrbit();
        } else {
            map.stop();
            startOrbit();
        }
    }

    toggle.addEventListener("click", async () => {
        if (!dialog.hidden) return;
        dialog.hidden = false;
        stage.classList.add("map-stage--globe");
        toggle.setAttribute("aria-pressed", "true");
        map2d.setAttribute("aria-pressed", "false");
        stage.dispatchEvent(new Event("globeopened", { bubbles: true }));
        tools.inert = true;
        setStatus("Memuat globe Minahasa…");
        const current = ++session;
        timer = setTimeout(() => {
            disposeMap();
            setStatus("Globe belum dapat dimuat. Kembali ke Peta 2D atau coba buka lagi.");
        }, 15000);

        try {
            const [lib, data] = await Promise.all([loadMapLibre(), loadData()]);
            if (current !== session || dialog.hidden) return;
            map = new lib.Map({
                container: canvas,
                style: mapStyle,
                ...(reducedMotion() ? minahasa : earthCamera()),
                maxPitch: 70,
            });
            map.addControl(new lib.NavigationControl({ visualizePitch: true }), "top-right");

            map.once("load", () => {
                if (current !== session) return;
                clearTimeout(timer);
                map.setProjection({ type: "globe" });
                map.addSource("terrain", {
                    type: "raster-dem",
                    tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
                    encoding: "terrarium", tileSize: 256, maxzoom: 14,
                    attribution: "Elevasi © AWS Terrain Tiles",
                });
                map.setTerrain({ source: "terrain", exaggeration: 1.45 });
                terrainButton.setAttribute("aria-pressed", "true");
                tiltButton.setAttribute("aria-pressed", "true");
                map.on("dragstart", () => { clearTimeout(introTimer); stopOrbit(); });
                if (data.kecamatanGeojson?.features.length) {
                    map.addSource("districts", { type: "geojson", data: data.kecamatanGeojson });
                    map.addLayer({ id: "district-fill", type: "fill", source: "districts",
                        paint: { "fill-color": "#55dbc6", "fill-opacity": .1 } });
                    map.addLayer({
                        id: "district-outline", type: "line", source: "districts", minzoom: 6,
                        paint: { "line-color": "#10363d", "line-width": 4, "line-opacity": .82 },
                    });
                    map.addLayer({
                        id: "district-border", type: "line", source: "districts", minzoom: 6,
                        paint: { "line-color": "#91eee0", "line-width": 2, "line-opacity": .95 },
                    });
                }
                if (data.kabupatenGeojson?.features.length) {
                    map.addSource("regency", { type: "geojson", data: data.kabupatenGeojson });
                    map.addLayer({
                        id: "regency-border", type: "line", source: "regency", minzoom: 6,
                        filter: ["!=", ["downcase", ["get", "NAMOBJ"]], "danau"],
                        paint: { "line-color": "#ffe099", "line-width": 3.3 },
                    });
                }
                labelLifecycle = new AbortController();
                districtLabels = getDistrictLabelPositions().map(({ name, coordinates }) => {
                    const element = document.createElement("span");
                    element.className = "satellite-district-label globe-district-label";
                    element.textContent = name;
                    return new lib.Marker({ element, offset: [0, -14] }).setLngLat(coordinates).addTo(map);
                });
                const updateDistrictLabels = () => {
                    const show = map.getZoom() >= 8;
                    const occupied = [...canvas.querySelectorAll(".globe-marker:not(.maplibregl-marker-covered)")]
                        .map(element => element.getBoundingClientRect());
                    for (const label of districtLabels) {
                        const element = label.getElement();
                        element.style.translate = "";
                        const box = element.getBoundingClientRect();
                        const offset = [0, -15, 15, -24, 24].find(y => !occupied.some(other =>
                            box.left < other.right + 3 && box.right > other.left - 3
                            && box.top + y < other.bottom + 3 && box.bottom + y > other.top - 3));
                        const visible = show && offset !== undefined
                            && !element.classList.contains("maplibregl-marker-covered");
                        element.style.visibility = visible ? "" : "hidden";
                        if (!visible) continue;
                        if (offset) element.style.translate = "0 " + offset + "px";
                        occupied.push({ left: box.left, right: box.right, top: box.top + offset, bottom: box.bottom + offset });
                    }
                };
                map.on("moveend", updateDistrictLabels);
                map.on("resize", updateDistrictLabels);
                category.addEventListener("change", updateDistrictLabels, { signal: labelLifecycle.signal });
                updateDistrictLabels();
                features = data.titikFeatures;
                dialog.querySelector("datalist").replaceChildren(...features.map(feature => new Option(feature.properties.NAMA_OBJ)));
                openPopup = feature => {
                    const detail = document.createElement("div");
                    const title = document.createElement("strong");
                    title.textContent = feature.properties.NAMA_OBJ;
                    const subtitle = document.createElement("p");
                    subtitle.textContent = [feature.properties.SUB_KAT, feature.properties.KECAMATAN].filter(Boolean).join(" · ");
                    detail.append(title, subtitle);
                    popup?.remove();
                    popup = new lib.Popup({ maxWidth: "240px" }).setLngLat(feature.geometry.coordinates).setDOMContent(detail).addTo(map);
                };
                markers = features.map(feature => {
                    const { KATEGORI, SUB_KAT, NAMA_OBJ } = feature.properties;
                    const element = document.createElement("button");
                    element.type = "button";
                    element.className = "object-marker globe-marker";
                    element.title = NAMA_OBJ;
                    element.setAttribute("aria-label", NAMA_OBJ + " · " + SUB_KAT);
                    element.innerHTML = objectSymbol(KATEGORI, SUB_KAT);
                    element.addEventListener("click", event => {
                        event.stopPropagation();
                        openPopup(feature);
                    });
                    const marker = new lib.Marker({ element }).setLngLat(feature.geometry.coordinates);
                    return { marker, category: KATEGORI, visible: false };
                });
                map.on("zoom", applyCategory);
                ready = true;
                applyCategory();
                tools.inert = false;
                setStatus();
                if (!reducedMotion()) introTimer = setTimeout(() => moveCamera(minahasa), 650);
            });
        } catch {
            if (current !== session) return;
            disposeMap();
            setStatus("Globe tidak dapat dibuka. Periksa koneksi dan dukungan WebGL, atau kembali ke Peta 2D.");
        }
    });
    tools.addEventListener("click", useCamera);
    category.addEventListener("change", applyCategory);
    search.addEventListener("submit", event => {
        event.preventDefault();
        if (!ready) return;
        const query = search.querySelector("input").value.trim().toLocaleLowerCase("id");
        if (!query) return;
        const lowerName = feature => feature.properties.NAMA_OBJ.toLocaleLowerCase("id");
        const match = features.find(feature => lowerName(feature) === query)
            || features.find(feature => lowerName(feature).includes(query));
        if (!match) {
            setStatus("Objek tidak ditemukan.");
            return;
        }
        clearTimeout(introTimer);
        stopOrbit();
        if (category.value && category.value !== match.properties.KATEGORI) {
            category.value = match.properties.KATEGORI;
            applyCategory();
        }
        moveCamera({ center: match.geometry.coordinates, zoom: 14 });
        openPopup(match);
        setStatus();
    });

    function closeGlobe() {
        if (dialog.hidden) return;
        disposeMap();
        dialog.hidden = true;
        stage.classList.remove("map-stage--globe");
        toggle.setAttribute("aria-pressed", "false");
        map2d.setAttribute("aria-pressed", "true");
        map2d.focus({ preventScroll: true });
    }
    map2d.addEventListener("click", closeGlobe);
    stage.addEventListener("keydown", event => {
        if (event.key === "Escape") closeGlobe();
    });
    return () => {
        disposeMap();
        dialog.remove();
    };
}
