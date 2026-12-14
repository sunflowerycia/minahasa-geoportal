import { loadAllData } from "../../core/dataStore.js";
import { amankan as escape } from "../../utils/dom.js";
import { warnaKategori } from "../../utils/format.js";
import { icon } from "../../utils/icons.js";

const earthRadius = 6371.0088;
const radians = degrees => degrees * Math.PI / 180;
const format = (value, digits = 0) => value.toLocaleString("id-ID", { maximumFractionDigits: digits });
const position = ({ geometry }) => [geometry.coordinates[1], geometry.coordinates[0]];
const name = feature => feature.properties.NAMA_OBJ;
const densityColors = ["#eff6f4", "#b5ded5", "#71b9ae", "#288278", "#134f54"];
const comparisonRadii = [1, 3, 5];
const modes = [
    ["density", "Persebaran wilayah", "Bandingkan jumlah atau kepadatan objek per kecamatan.", "layers"],
    ["buffer", "Jangkauan radius", "Temukan objek di sekitar satu titik awal.", "target"],
    ["nearest", "Objek terdekat", "Cari hingga lima objek dari titik awal.", "pin"],
    ["validation", "Validasi spasial", "Tinjau hasil pencocokan atribut dengan batas kecamatan.", "check"],
];
const statuses = {
    sesuai: "Sesuai atribut",
    berbeda_poligon: "Perlu verifikasi wilayah",
    lintas_kecamatan: "Lintas kecamatan",
    luar_batas: "Di luar batas",
    batas_tidak_tersedia: "Batas tidak tersedia",
};

export function distance(a, b) {
    const d = Math.sin(radians(b[0] - a[0]) / 2) ** 2
        + Math.cos(radians(a[0])) * Math.cos(radians(b[0])) * Math.sin(radians(b[1] - a[1]) / 2) ** 2;
    return 2 * earthRadius * Math.asin(Math.sqrt(Math.min(1, d)));
}

function ringArea(ring) {
    let sum = 0;
    for (let i = 0; i < ring.length; i++) {
        const [x1, y1] = ring[i];
        const [x2, y2] = ring[(i + 1) % ring.length];
        sum += radians(x2 - x1) * (Math.sin(radians(y1)) + Math.sin(radians(y2)));
    }
    return Math.abs(sum) * earthRadius ** 2 / 2;
}

export function area(geometry) {
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates]
        : geometry.type === "MultiPolygon" ? geometry.coordinates : [];
    return polygons.reduce((sum, [outer, ...holes]) =>
        sum + Math.max(0, ringArea(outer) - holes.reduce((a, ring) => a + ringArea(ring), 0)), 0);
}

function facts(items) {
    return `<dl class="gis-facts">${items.map(([label, value]) =>
        `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join("")}</dl>`;
}

function resultsTable(headers, rows) {
    if (!rows.length) return "<p>Tidak ada hasil untuk pilihan ini.</p>";
    return `<div class="stats-table" role="region" aria-label="Tabel hasil analisis" tabindex="0">
        <table><thead><tr>${headers.map(header => `<th scope="col">${escape(header)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map(([first, ...cells], index) => `<tr><th scope="row">
            <button class="gis-result-link" type="button" data-result="${index}">${escape(first)}</button>
        </th>${cells.map(cell => `<td>${escape(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>
    </div>`;
}

export async function renderAnalisis(outlet) {
    const host = document.createElement("div");
    host.className = "page-container gis-analysis";
    host.textContent = "Memuat analisis…";
    outlet.append(host);
    const dataset = await loadAllData();
    if (host.parentElement !== outlet) return;
    const L = window.L;
    if (!L) throw new Error("Leaflet belum tersedia. Periksa koneksi internet.");

    host.innerHTML = `
        <header class="page-intro">
            <span class="page-intro__label">Analisis spasial</span>
            <h1>Analisis GIS</h1>
            <p>Jelajahi pola wilayah dan jangkauan objek langsung dari peta.</p>
        </header>
        <div class="gis-workspace gis-workspace--studio">
            <aside class="card gis-controls" aria-labelledby="gis-settings">
                <h2 id="gis-settings">Alat analisis</h2>
                <div class="gis-mode-list" role="group" aria-label="Jenis analisis">
                    ${modes.map(([id, title, description, symbol]) => `
                        <button type="button" data-mode="${id}" aria-pressed="${id === "density"}">
                            ${icon(symbol)}<span><strong>${title}</strong><small>${description}</small></span>
                        </button>`).join("")}
                </div>
                <div class="gis-parameters">
                    <label>Kategori<select id="ga-cat"><option value="">Semua objek</option><option>Sekolah</option><option>Pariwisata</option></select></label>
                    <label id="ga-metric-label">Isi peta<select id="ga-metric"><option value="rate">Objek per km²</option><option value="count">Jumlah objek</option></select></label>
                    <label id="ga-radius-label" hidden>Radius (km)<select id="ga-radius"><option>1</option><option selected>3</option><option>5</option><option>10</option></select></label>
                    <button class="btn" type="button" id="ga-reset">Reset analisis</button>
                </div>
            </aside>
            <div class="gis-stage">
                <section class="card gis-map-card" aria-labelledby="gis-current-mode">
                    <div class="gis-map-heading"><h2 id="gis-current-mode"></h2><p id="ga-help" aria-live="polite"></p></div>
                    <div id="ga-map" role="region" aria-label="Peta analisis spasial"></div>
                    <div id="ga-legend"></div>
                </section>
                <section class="card gis-results" aria-labelledby="gis-results-title">
                    <h2 id="gis-results-title">Hasil analisis</h2>
                    <div id="ga-summary" aria-live="polite"></div>
                    <section id="ga-comparison" aria-labelledby="ga-comparison-title" hidden>
                        <h3 id="ga-comparison-title">Perbandingan radius</h3>
                        <p class="card__meta">Pilih radius untuk menyorot jangkauannya di peta. Perbandingan mengikuti filter kategori.</p>
                        <div class="gis-radius-options">${comparisonRadii.map(km => `
                            <button class="btn" type="button" data-radius="${km}" aria-pressed="false">
                                <strong>${km} km</strong><span></span>
                            </button>`).join("")}</div>
                    </section>
                    <div id="ga-results"></div>
                </section>
            </div>
        </div>`;
    const q = selector => host.querySelector(selector);
    const category = q("#ga-cat");
    const metric = q("#ga-metric");
    const radius = q("#ga-radius");
    const results = q("#ga-results");
    const summary = q("#ga-summary");
    const comparison = q("#ga-comparison");
    const radiusButtons = [...comparison.querySelectorAll("[data-radius]")];
    const help = q("#ga-help");
    const legend = q("#ga-legend");
    const modeButtons = [...host.querySelectorAll("[data-mode]")];
    const map = L.map(q("#ga-map"), { scrollWheelZoom: false }).setView([1.22, 124.85], 10);
    try {
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(map);
        const districts = dataset.kecamatanGeojson?.features || [];
        const areas = districts.map(feature => area(feature.geometry));
        const borders = L.geoJSON(districts, {
            style: { color: "#64748b", weight: 1, fillOpacity: 0 }, interactive: false,
        }).addTo(map);
        const extent = borders.getBounds();
        if (extent.isValid()) map.fitBounds(extent, { padding: [14, 14] });

        const layer = L.layerGroup().addTo(map);
        const spatial = feature => dataset.spatialById.get(String(feature.properties.ID));
        let mode = "density";
        let origin = null;
        let bufferCircle;
        let resultActions = [];

        function highlightPoint(feature, color, label = name(feature)) {
            return L.circleMarker(position(feature), {
                radius: 7, color: "#fff", weight: 1.5, fillColor: color, fillOpacity: .95,
                bubblingMouseEvents: false,
            }).bindPopup(escape(label)).addTo(layer);
        }

        function jumpTo(action) {
            q("#ga-map").scrollIntoView({ block: "nearest" });
            action();
        }

        function showRows(headers, rows, actions) {
            resultActions = actions;
            results.innerHTML = resultsTable(headers, rows);
        }

        function drawDensity(selected) {
            help.textContent = "Titik dihitung berdasarkan poligon kecamatan. Objek lintas kecamatan dihitung terpisah.";
            if (!districts.length) {
                summary.textContent = "Batas kecamatan belum tersedia.";
                return;
            }
            const counts = new Map();
            for (const feature of selected) {
                const info = spatial(feature);
                if (!info?.kecamatanSpasial || info.adalahLintasKecamatan) continue;
                counts.set(info.kecamatanSpasial, (counts.get(info.kecamatanSpasial) || 0) + 1);
            }
            const useRate = metric.value === "rate";
            const unit = useRate ? "objek/km²" : "objek";
            const rows = districts.map((feature, i) => {
                const label = feature.properties.NAMOBJ;
                const count = counts.get(label) || 0;
                const rate = areas[i] ? count / areas[i] : 0;
                return { feature, label, count, rate, area: areas[i], score: useRate ? rate : count };
            }).sort((a, b) => b.score - a.score || a.label.localeCompare(b.label, "id"));
            const max = rows[0].score;
            const places = rows.filter(row => row.score === max).map(row => row.label);
            summary.innerHTML = facts([
                ["Kecamatan berisi objek", `${rows.filter(row => row.count > 0).length} / ${rows.length}`],
                ["Nilai tertinggi", `${format(max, 3)} ${unit}`],
                ["Wilayah teratas", max ? (places.length === 1 ? places[0] : `${places.length} wilayah setara`) : "—"],
            ]);
            legend.innerHTML = `<div class="gis-scale" aria-hidden="true">${densityColors.map(color =>
                `<i style="background:${color}"></i>`).join("")}</div><p>0–${format(max, 3)} ${unit} · warna lebih gelap menunjukkan nilai lebih tinggi.</p>`;
            const actions = rows.map(row => {
                const index = row.score ? Math.min(4, Math.ceil(4 * row.score / max)) : 0;
                const polygon = L.geoJSON(row.feature, {
                    style: { color: "#415e68", weight: 1, fillColor: densityColors[index], fillOpacity: .84 },
                }).addTo(layer);
                const center = polygon.getBounds().getCenter();
                const popup = `${escape(row.label)} · ${format(row.score, 3)} ${unit}`;
                polygon.bindPopup(popup);
                return () => {
                    map.fitBounds(polygon.getBounds(), { padding: [22, 22], maxZoom: 14 });
                    polygon.openPopup(center);
                };
            });
            showRows(["Kecamatan", "Luas (km²)", "Objek", "Objek/km²"],
                rows.map(row => [row.label, format(row.area, 2), row.count, format(row.rate, 3)]), actions);
        }

        function drawValidation(selected) {
            help.textContent = "Bandingkan kecamatan pada atribut asli dengan kecamatan hasil overlay.";
            const count = status => selected.filter(feature => spatial(feature)?.statusSpasial === status).length;
            summary.innerHTML = facts([
                ["Sesuai atribut", count("sesuai")],
                ["Perlu verifikasi wilayah", count("berbeda_poligon")],
                ["Lintas kecamatan", count("lintas_kecamatan")],
            ]) + "<p class='card__meta'>Penyebab perbedaan wilayah belum diverifikasi. Tabel menampilkan objek dengan status selain sesuai atribut.</p>";
            legend.textContent = "Biru untuk objek lintas kecamatan · Oranye untuk status lain yang perlu ditinjau.";
            const rows = selected.filter(feature => spatial(feature)?.statusSpasial !== "sesuai");
            const actions = rows.map(feature => {
                const marker = highlightPoint(feature, spatial(feature)?.adalahLintasKecamatan ? "#2563eb" : "#c45a16");
                return () => { map.setView(marker.getLatLng(), 15); marker.openPopup(); };
            });
            showRows(["Objek", "Atribut asli", "Hasil overlay", "Status"], rows.map(feature => {
                const info = spatial(feature);
                return [name(feature), feature.properties.KECAMATAN, info?.labelWilayahSpasial || "—",
                    statuses[info?.statusSpasial] || "Belum dievaluasi"];
            }), actions);
        }

        function drawProximity(selected) {
            const buffer = mode === "buffer";
            help.textContent = "Klik peta untuk memilih titik awal. Jarak dihitung sebagai garis lurus.";
            if (!origin) {
                summary.textContent = "Pilih titik awal pada peta untuk memulai analisis.";
                return;
            }
            const km = Number(radius.value);
            const all = selected.map(feature => ({ feature, km: distance(origin, position(feature)) }))
                .sort((a, b) => a.km - b.km);
            const rows = buffer ? all.filter(item => item.km <= km) : all.slice(0, 5);
            L.circleMarker(origin, { radius: 8, color: "#113c45", fillColor: "#fff", fillOpacity: 1 }).addTo(layer);
            if (buffer) {
                bufferCircle = L.circle(origin, { radius: km * 1000, color: "#087a77", fillOpacity: .15 }).addTo(layer);
            } else {
                rows.forEach(({ feature }) => L.polyline([origin, position(feature)], {
                    dashArray: "5 6", color: "#087a77", weight: 2, interactive: false,
                }).addTo(layer));
            }
            summary.innerHTML = facts([
                ["Objek ditemukan", rows.length],
                [buffer ? "Radius" : "Jarak terdekat", buffer ? `${km} km` : rows.length ? `${format(rows[0].km, 3)} km` : "—"],
                ["Titik awal", origin.map(value => value.toFixed(5)).join(", ")],
            ]);
            if (buffer) {
                const describeCounts = items => {
                    const schools = items.filter(item => item.feature.properties.KATEGORI === "Sekolah").length;
                    const tourism = items.filter(item => item.feature.properties.KATEGORI === "Pariwisata").length;
                    if (category.value === "Sekolah") return `${schools} sekolah`;
                    if (category.value === "Pariwisata") return `${tourism} destinasi wisata`;
                    return `${schools} sekolah dan ${tourism} destinasi wisata`;
                };
                const finding = document.createElement("p");
                finding.className = "gis-radius-finding";
                finding.textContent = rows.length
                    ? `Dalam radius ${km} km dari titik awal, tercatat ${describeCounts(rows)}.`
                    : `Dalam radius ${km} km dari titik awal, belum ada objek tercatat di dataset untuk kategori yang dipilih.`;
                summary.append(finding);
                comparison.hidden = false;
                for (const button of radiusButtons) {
                    const cutoff = Number(button.dataset.radius);
                    button.setAttribute("aria-pressed", String(cutoff === km));
                    button.querySelector("span").textContent = describeCounts(all.filter(item => item.km <= cutoff));
                }
            }
            legend.textContent = buffer ? "Lingkaran menunjukkan batas radius dari titik awal." : "Garis putus-putus menunjukkan hubungan ke objek terdekat.";
            const actions = rows.map(({ feature }) => {
                const marker = highlightPoint(feature, warnaKategori(feature.properties.KATEGORI));
                return () => { map.setView(marker.getLatLng(), 15); marker.openPopup(); };
            });
            showRows(["Objek", "Kategori", "Jarak (km)"], rows.map(row =>
                [name(row.feature), row.feature.properties.KATEGORI, format(row.km, 3)]), actions);
        }

        function draw() {
            layer.clearLayers();
            legend.replaceChildren();
            results.replaceChildren();
            comparison.hidden = true;
            resultActions = [];
            const selected = dataset.titikFeatures.filter(feature =>
                !category.value || feature.properties.KATEGORI === category.value);
            q("#gis-current-mode").textContent = modes.find(([id]) => id === mode)[1];
            q("#ga-metric-label").hidden = mode !== "density";
            q("#ga-radius-label").hidden = mode !== "buffer";
            q("#ga-map").classList.toggle("gis-map--pick", mode === "buffer" || mode === "nearest");
            modeButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.mode === mode)));
            if (mode === "density") drawDensity(selected);
            else if (mode === "validation") drawValidation(selected);
            else drawProximity(selected);
        }

        map.on("click", ({ latlng }) => {
            if (mode !== "buffer" && mode !== "nearest") return;
            origin = [latlng.lat, latlng.lng];
            draw();
        });
        modeButtons.forEach(button => button.addEventListener("click", () => {
            mode = button.dataset.mode;
            draw();
        }));
        for (const input of [category, metric, radius]) input.addEventListener("change", draw);
        for (const button of radiusButtons) button.addEventListener("click", () => {
            radius.value = button.dataset.radius;
            draw();
            jumpTo(() => map.fitBounds(bufferCircle.getBounds(), { padding: [24, 24], maxZoom: 15 }));
        });
        results.addEventListener("click", event => {
            const button = event.target.closest("[data-result]");
            if (button) jumpTo(resultActions[Number(button.dataset.result)]);
        });
        q("#ga-reset").addEventListener("click", () => {
            origin = null;
            mode = "density";
            category.value = "";
            metric.value = "rate";
            radius.value = "3";
            if (extent.isValid()) map.fitBounds(extent, { padding: [14, 14] });
            draw();
        });
        draw();
        return () => map.remove();
    } catch (error) {
        map.remove();
        throw error;
    }
}
