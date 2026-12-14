import { animateNumbers, revealSections } from "../../utils/motion.js";
import { loadAllData } from "../../core/dataStore.js";
import { amankan } from "../../utils/dom.js";
import { icon } from "../../utils/icons.js";

const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
const share = (n, total) => percent.format(total ? n / total : 0);

function subcategoryChart(features, category, color) {
    const counts = new Map();
    features.forEach(({ properties }) => {
        if (properties.KATEGORI !== category) return;
        const name = properties.SUB_KAT || "Tidak diketahui";
        counts.set(name, (counts.get(name) || 0) + 1);
    });
    const rows = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "id"));
    if (!rows.length) return "<p>Tidak ada objek dalam pilihan.</p>";
    const total = rows.reduce((sum, [, count]) => sum + count, 0);
    return rows.map(([name, count], index) => `
        <button type="button" class="stats-bar-row" aria-expanded="false"
            aria-label="${amankan(name)}, ${count} objek, ${share(count, total)} dari kategori">
            <span>${amankan(name)}</span>
            <span class="stats-track" style="--chart-delay:${index * 35}ms"><span class="stats-fill ${color}"
                style="width:${100 * count / rows[0][1]}%"></span></span>
            <strong>${count}</strong>
            <span class="stats-chart-tip" aria-hidden="true">${count} objek · ${share(count, total)} dari kategori</span>
        </button>`).join("");
}

export async function renderStatistik(outlet) {
    const host = document.createElement("div");
    host.className = "page-container stats-page";
    host.textContent = "Memuat statistik…";
    outlet.append(host);

    const dataset = await loadAllData();
    if (host.parentElement !== outlet) return;

    const { titikFeatures, kecamatanGeojson, spatialById } = dataset;
    const districts = (kecamatanGeojson?.features || []).map(f => f.properties.NAMOBJ).filter(Boolean);
    host.innerHTML = `
        <header class="page-intro">
            <span class="page-intro__label">Distribusi objek</span>
            <h1>Dashboard Statistik</h1>
            <p>Bandingkan sebaran fasilitas pendidikan dan destinasi wisata menurut wilayah.</p>
        </header>
        <section class="card stats-controls">
            <label>Dasar wilayah <select id="stats-mode"><option value="atribut">Atribut asli</option><option value="spasial">Poligon spasial</option></select></label>
            <label>Kecamatan <select id="stats-district"></select></label>
            <button type="button" class="btn" id="stats-reset">Reset</button>
            <a class="btn" href="#/peta">${icon("map")} Buka peta interaktif</a>
        </section>
        <div id="stats-content"></div>`;

    const mode = host.querySelector("#stats-mode");
    const district = host.querySelector("#stats-district");
    const content = host.querySelector("#stats-content");
    let stopObserving;
    let category = "";

    function region({ properties }) {
        if (mode.value === "atribut") return properties.KECAMATAN || "Tidak diketahui";
        const spatial = spatialById.get(String(properties.ID));
        if (spatial?.adalahLintasKecamatan) return "Lintas Kecamatan";
        return spatial?.kecamatanSpasial || "Di luar poligon / belum terpetakan";
    }

    function regions() {
        return [...new Set([...districts, ...titikFeatures.map(region)])].sort((a, b) => a.localeCompare(b, "id"));
    }

    function updateOptions() {
        district.innerHTML = '<option value="">Semua kecamatan</option>' + regions()
            .map(name => `<option value="${amankan(name)}">${amankan(name)}</option>`).join("");
    }

    function draw() {
        stopObserving?.();
        const inRegion = titikFeatures.filter(f => !district.value || region(f) === district.value);
        const features = inRegion.filter(f => !category || f.properties.KATEGORI === category);
        const cards = [
            ["", "Total objek", inRegion.length],
            ["Sekolah", "Pendidikan", inRegion.filter(f => f.properties.KATEGORI === "Sekolah").length],
            ["Pariwisata", "Pariwisata", inRegion.filter(f => f.properties.KATEGORI === "Pariwisata").length],
        ];
        const total = features.length;
        const schools = features.filter(f => f.properties.KATEGORI === "Sekolah").length;
        const tourism = features.filter(f => f.properties.KATEGORI === "Pariwisata").length;
        const rows = regions().filter(name => !district.value || name === district.value).map(name => {
            const matches = features.filter(f => region(f) === name);
            return {
                name, total: matches.length,
                school: matches.filter(f => f.properties.KATEGORI === "Sekolah").length,
                tour: matches.filter(f => f.properties.KATEGORI === "Pariwisata").length,
            };
        }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "id"));
        const peak = rows[0]?.total || 0;
        const leading = rows.filter(row => row.total === peak).map(row => amankan(row.name));
        const finding = total
            ? `${rows.filter(row => row.total > 0).length} dari ${rows.length} wilayah yang ditampilkan memiliki objek tercatat. ${leading.join(", ")} memiliki jumlah terbanyak (${peak} objek per wilayah).`
            : "Tidak ada objek tercatat untuk pilihan ini.";

        const mapParams = new URLSearchParams({ kecamatan: district.value, basis: mode.value });
        if (category) mapParams.set("kategori", category);
        const mapLink = districts.includes(district.value)
            ? `<a class="btn stats-map-link" href="#/peta?${amankan(mapParams.toString())}">${icon("map")} Lihat di Peta</a>`
            : "";

        content.innerHTML = `
            <section class="grid-cards stats-category-cards" aria-label="Filter kategori objek">
                ${cards.map(([value, label, count]) => `
                    <button type="button" class="card" data-category="${value}" aria-pressed="${value === category}"
                        aria-label="${label}, ${count} objek">
                        <span class="card__label">${label}</span><span class="card__value">${count}</span>
                        <span class="card__meta">${value ? share(count, inRegion.length) : "Semua kategori"}</span>
                    </button>`).join("")}
            </section>
            <section class="stats-story">
                <article class="card stats-ranking" aria-labelledby="stats-ranking-title">
                    <h2 id="stats-ranking-title">${district.value ? "Profil wilayah" : "Sebaran menurut wilayah"}</h2>
                    <p>${district.value ? "Komposisi objek di wilayah terpilih." : "Delapan wilayah dengan jumlah objek terbanyak. Pilih wilayah untuk melihat rinciannya."}</p>
                    <div class="stats-ranking__legend"><span><i class="titik titik--sekolah" aria-hidden="true"></i> Pendidikan</span><span><i class="titik titik--wisata" aria-hidden="true"></i> Pariwisata</span></div>
                    ${rows.filter(row => row.total > 0).slice(0, 8).map(({ name, school, tour, total }, index) => `
                        <button type="button" class="stats-rank" data-region="${amankan(name)}" aria-label="${amankan(name)}, ${school} pendidikan, ${tour} pariwisata. ${district.value ? "Tampilkan semua wilayah" : "Lihat profil wilayah"}">
                            <span>${amankan(name)}</span><span class="stats-track stacked" style="--chart-delay:${index * 35}ms" aria-hidden="true"><i class="stats-fill school" style="width:${100 * school / (peak || 1)}%"></i><i class="stats-fill tour" style="width:${100 * tour / (peak || 1)}%"></i></span><strong>${total}</strong>
                        </button>`).join("")}
                    ${!total ? '<p class="card__meta">Belum ada objek tercatat untuk filter ini.</p>' : ""}
                    ${mapLink}
                    ${district.value && total ? '<p class="card__meta">Pilih batang untuk kembali ke semua wilayah.</p>' : ""}
                </article>
                <section class="card stats-overview">
                <div>
                    <h2>Komposisi kategori</h2>
                    <div class="stats-composition">
                        <div class="stats-donut${total ? "" : " stats-donut--empty"}" style="--share:${total ? 100 * schools / total : 0}%"><strong>${total}</strong></div>
                        <div>
                            <p><i class="titik titik--sekolah" aria-hidden="true"></i> Pendidikan · ${schools} (${share(schools, total)})</p>
                            <p><i class="titik titik--wisata" aria-hidden="true"></i> Pariwisata · ${tourism} (${share(tourism, total)})</p>
                        </div>
                    </div>
                </div>
                <aside class="stats-finding"><h2>${icon("analysis")} Ringkasan temuan</h2><p>${finding}</p></aside>
                </section>
            </section>
            <div class="stats-pair">
                <section class="card"><h2>Jenjang pendidikan</h2>${subcategoryChart(features, "Sekolah", "school")}</section>
                <section class="card"><h2>Jenis pariwisata</h2>${subcategoryChart(features, "Pariwisata", "tour")}</section>
            </div>
            <section class="card"><h2 id="distribution-title">Distribusi per wilayah</h2><p>Biru untuk pendidikan · Oranye untuk pariwisata</p>
                <div class="stats-table" tabindex="0" role="region" aria-labelledby="distribution-title">
                    <table><thead><tr><th>Wilayah</th><th>Pendidikan</th><th>Pariwisata</th><th>Total</th><th>Distribusi</th></tr></thead>
                    <tbody>${rows.map(({ name, school, tour, total }) => `<tr><th scope="row">${amankan(name)}</th><td>${school}</td><td>${tour}</td><td>${total}</td>
                        <td>${total ? `<div class="stats-track stacked" aria-hidden="true">
                            <span class="stats-fill school" style="width:${100 * school / (peak || 1)}%"></span>
                            <span class="stats-fill tour" style="width:${100 * tour / (peak || 1)}%"></span>
                        </div>` : '<span class="stats-no-data">Belum ada objek tercatat</span>'}</td></tr>`).join("")}</tbody></table>
                </div>
                <p class="card__meta">Nilai nol berarti belum ada objek yang terhitung pada kategori dan basis wilayah yang dipilih. Objek lintas kecamatan dihitung terpisah pada basis poligon.</p>
                <p class="card__meta">Penelitian memetakan ${titikFeatures.length} titik yang dipilih bebas, dengan target minimal 100 titik secara keseluruhan. Peta mencakup ${districts.length} kecamatan.</p>
            </section>
            <section class="card"><h2>Validasi spasial dataset</h2><p>Tinjau kecocokan atribut wilayah dan hasil overlay di <a href="#/analisis">Analisis GIS</a>.</p></section>`;
        const animated = content.querySelectorAll(".card__value, .stats-donut, .stats-track");
        stopObserving = revealSections(animated, element => {
            if (element.matches(".card__value")) animateNumbers([element]);
            else if (element.matches(".stats-donut")) animateNumbers(element.querySelectorAll("strong"));
        });
    }

    content.addEventListener("click", (event) => {
        const card = event.target.closest("[data-category]");
        if (card) {
            category = card.dataset.category === category ? "" : card.dataset.category;
            draw();
            [...content.querySelectorAll("[data-category]")].find(button => button.dataset.category === category)?.focus({ preventScroll: true });
            return;
        }
        const rank = event.target.closest(".stats-rank");
        if (rank) {
            district.value = district.value ? "" : rank.dataset.region;
            draw();
            district.focus({ preventScroll: true });
            return;
        }
        const bar = event.target.closest(".stats-bar-row");
        if (!bar) return;
        const open = bar.getAttribute("aria-expanded") === "true";
        content.querySelector('.stats-bar-row[aria-expanded="true"]')?.setAttribute("aria-expanded", "false");
        bar.setAttribute("aria-expanded", String(!open));
    });
    content.addEventListener("keydown", (event) => {
        if (event.key === "Escape") event.target.closest(".stats-bar-row")?.setAttribute("aria-expanded", "false");
    });
    mode.onchange = () => { updateOptions(); draw(); };
    district.onchange = draw;
    host.querySelector("#stats-reset").onclick = () => { mode.value = "atribut"; category = ""; updateOptions(); draw(); };
    updateOptions();
    draw();
    return () => stopObserving?.();
}
