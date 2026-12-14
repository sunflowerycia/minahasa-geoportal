import {
    getDatasetSummary,
    getStoreSnapshot,
    loadAllData,
} from "../../core/dataStore.js";
import { amankan, teks } from "../../utils/dom.js";
import { animateNumbers, revealSections } from "../../utils/motion.js";
import { icon } from "../../utils/icons.js";

/**
 * Membangun pratinjau SVG siluet Kabupaten Minahasa dan sebaran titik aktual dari GeoJSON.
 */
function buildMinahasaPreviewSvg(snapshot) {
    const kabFeatures = snapshot?.kabupatenGeojson?.features || [];
    const points = snapshot?.titikFeatures || [];

    if (!kabFeatures.length) {
        return `<svg class="hero__map-preview" viewBox="0 0 360 220" role="img" aria-label="Ilustrasi grid koordinat Minahasa">
            <rect width="360" height="220" fill="rgba(255,255,255,0.04)"/>
            <g stroke="rgba(191,227,236,0.22)" stroke-width="1">
                <line x1="0" y1="55" x2="360" y2="55"/><line x1="0" y1="110" x2="360" y2="110"/><line x1="0" y1="165" x2="360" y2="165"/>
                <line x1="90" y1="0" x2="90" y2="220"/><line x1="180" y1="0" x2="180" y2="220"/><line x1="270" y1="0" x2="270" y2="220"/>
            </g>
        </svg>`;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    kabFeatures.forEach((ft) => {
        const rings = ft.geometry?.coordinates || [];
        rings.forEach((ring) => {
            ring.forEach(([x, y]) => {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            });
        });
    });

    const width = 360;
    const height = 320;
    const pad = 16;
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
    const offsetX = (width - spanX * scale) / 2;
    const offsetY = (height - spanY * scale) / 2;

    const project = ([lng, lat]) => [
        (offsetX + (lng - minX) * scale).toFixed(1),
        (height - offsetY - (lat - minY) * scale).toFixed(1),
    ];

    const polyPaths = kabFeatures
        .map((ft) => {
            const name = teks(ft.properties?.NAMOBJ).toLowerCase();
            const isDanau = name === "danau";
            const d = (ft.geometry?.coordinates || [])
                .map((ring) => {
                    return (
                        "M" +
                        ring.map((pt) => project(pt).join(",")).join("L") +
                        "Z"
                    );
                })
                .join(" ");
            return isDanau
                ? `<path d="${d}" fill="rgba(147,197,253,0.65)" stroke="rgba(191,227,236,0.9)" stroke-width="1"/>`
                : `<path d="${d}" fill="rgba(255,255,255,0.12)" fill-rule="evenodd" stroke="rgba(191,227,236,0.75)" stroke-width="1.2"/>`;
        })
        .join("");

    const districtPaths = (snapshot?.kecamatanGeojson?.features || []).map(ft => { const rings = ft.geometry?.type === "MultiPolygon" ? ft.geometry.coordinates.flat() : ft.geometry?.coordinates || []; return `<path d="${rings.map(r => "M"+r.map(pt=>project(pt).join(",")).join("L")+"Z").join(" ")}" fill="none" stroke="#79bdb9" stroke-width=".55" opacity=".65"/>`; }).join("");
    const dots = points
        .map((ft) => {
            const coords = ft.geometry?.coordinates;
            if (!coords) return "";
            const [cx, cy] = project(coords);
            const kat = teks(ft.properties?.KATEGORI);
            const fill = kat === "Sekolah" ? "#60a5fa" : "#fb923c";
            return `<circle cx="${cx}" cy="${cy}" r="2.6" fill="${fill}" stroke="#0d3b4c" stroke-width="0.6"/>`;
        })
        .join("");

    return `
        <svg class="hero__map-preview" viewBox="0 0 ${width} ${height}" role="img" aria-label="Peta mini sebaran 102 titik sekolah dan pariwisata di Kabupaten Minahasa">
            <g stroke="rgba(191,227,236,0.12)" stroke-width="1">
                <line x1="0" y1="55" x2="${width}" y2="55"/>
                <line x1="0" y1="110" x2="${width}" y2="110"/>
                <line x1="0" y1="165" x2="${width}" y2="165"/>
                <line x1="90" y1="0" x2="90" y2="${height}"/>
                <line x1="180" y1="0" x2="180" y2="${height}"/>
                <line x1="270" y1="0" x2="270" y2="${height}"/>
            </g>
            <g class="atlas-outline">${polyPaths}</g>
            <g class="atlas-districts">${districtPaths}</g>
            <g class="atlas-points">${dots}</g>
        </svg>
    `;
}

/**
 * Modul Beranda (#/beranda).
 */
export async function renderBeranda(outlet, signal) {
    let summary = null;
    let snapshot = null;
    let loadError = null;

    try {
        snapshot = await loadAllData();
        summary = getDatasetSummary();
    } catch (err) {
        loadError = err;
        snapshot = getStoreSnapshot();
    }

    if (signal?.aborted) return;

    const totalText = summary ? String(summary.total) : "102";
    const sekolahText = summary ? String(summary.sekolah) : "46";
    const wisataText = summary ? String(summary.pariwisata) : "56";
    const kecPoligonText = String(
        summary?.spatialSummary?.kecamatanTotalPoligon || 25,
    );
    const kecTerisiSpasial = String(
        summary?.spatialSummary?.kecamatanTerisiSpasialCount ?? "-",
    );
    const sumberText = summary?.sumber?.join(", ") || "Google Maps";
    const tahunText = summary?.tahun?.join(", ") || "2026";
    const sesuaiCount = summary?.spatialSummary?.sesuai ?? "-";
    const bedaCount = summary?.spatialSummary?.berbedaPoligon ?? "-";
    const lintasCount = summary?.spatialSummary?.lintasKecamatan ?? "-";

    const errorBanner = loadError
        ? `<div class="notice notice--error" role="alert">
                ${icon("info")}
                <div><strong>Peringatan pemuatan data:</strong> ${amankan(loadError.message)}</div>
           </div>`
        : "";

    const previewSvg = buildMinahasaPreviewSvg(snapshot);

    outlet.innerHTML = `
        <div class="page-container home-v9">
            <section class="hero" aria-labelledby="hero-title">
                <div>
                    <span class="hero__eyebrow">
                        ${icon("compass", "icon icon--sm")}
                        ATLAS DIGITAL KABUPATEN MINAHASA
                    </span>
                    <h1 id="hero-title" class="hero__title">Jelajahi <em>Minahasa.</em></h1>
                    <p class="hero__desc">
                        Telusuri sebaran sekolah dan destinasi wisata di Kabupaten Minahasa, Sulawesi Utara.
                    </p>
                    <p class="hero-coverage">
                        <span><strong>${amankan(totalText)}</strong> objek terpetakan</span>
                        <span><strong>${amankan(kecPoligonText)}</strong> kecamatan</span>
                    </p>
                    <div class="hero__actions">
                        <a class="hero__btn-primary" href="#/peta">
                            ${icon("map")}
                            <span>Jelajahi Peta Interaktif</span>
                        </a>
                        <a class="hero__btn-secondary" href="#/peta?mode=globe">
                            ${icon("globe")}
                            <span>Jelajahi Globe 3D</span>
                        </a>
                        <a class="hero-stat-link" href="#/statistik">
                            ${icon("chart")}
                            <span>Lihat Statistik</span>
                        </a>
                    </div>
                </div>

                <aside class="hero__visual" aria-label="Pratinjau geospasial Kabupaten Minahasa">
                    <div class="hero__visual-header">
                        <span>WGS84 • EPSG:4326</span>
                    </div>
                    <div class="hero-map-label">MINAHASA <span> / SULAWESI UTARA</span></div>${previewSvg}<div class="hero-map-caption">Sebaran objek berdasarkan dataset asli</div>
                    <div class="hero__visual-foot">
                        <span class="hero__legend-item"><i class="titik titik--sekolah" aria-hidden="true"></i>Sekolah (${amankan(sekolahText)})</span>
                        <span class="hero__legend-item"><i class="titik titik--wisata" aria-hidden="true"></i>Pariwisata (${amankan(wisataText)})</span>
                    </div>
                </aside>
            </section>

            ${errorBanner}

            <section class="section-block" aria-label="Ringkasan statistik dataset aktual">
                <div class="grid-cards">
                    <article class="card kpi-card">
                        <div class="kpi-card__icon">${icon("pin", "icon icon--lg")}</div>
                        <div>
                            <p class="card__label">Total Objek Terpetakan</p>
                            <p class="card__value">${amankan(totalText)}</p>
                            <p class="card__meta">Dataset titik GeoJSON asli</p>
                        </div>
                    </article>

                    <article class="card kpi-card">
                        <div class="kpi-card__icon kpi-card__icon--sekolah">${icon("school", "icon icon--lg")}</div>
                        <div>
                            <p class="card__label">Fasilitas Pendidikan</p>
                            <p class="card__value">${amankan(sekolahText)}</p>
                            <p class="card__meta">SD, SMP, SMA, SMK, SLB, LPK, Perguruan Tinggi</p>
                        </div>
                    </article>

                    <article class="card kpi-card">
                        <div class="kpi-card__icon kpi-card__icon--wisata">${icon("compass", "icon icon--lg")}</div>
                        <div>
                            <p class="card__label">Objek Pariwisata</p>
                            <p class="card__value">${amankan(wisataText)}</p>
                            <p class="card__meta">Alam, buatan, sejarah, kuliner, budaya, religi</p>
                        </div>
                    </article>

                    <article class="card kpi-card">
                        <div class="kpi-card__icon">${icon("layers", "icon icon--lg")}</div>
                        <div>
                            <p class="card__label">Kecamatan Administratif</p>
                            <p class="card__value">${amankan(kecPoligonText)}</p>
                            <p class="card__meta">${amankan(kecTerisiSpasial)} kecamatan memiliki titik objek di poligon</p>
                        </div>
                    </article>
                </div>
            </section>

            <section class="section-block" aria-labelledby="judul-navigasi-modul">
                <div class="section-heading">
                    <h2 id="judul-navigasi-modul">Jelajahi fitur unggulan</h2>
                    <p>Akses seluruh layanan pemetaan dan analisis melalui navigasi terintegrasi</p>
                </div>

                <div class="grid-modules">
                    <article class="card module-card">
                        <div>
                            <div class="module-card__top">
                                <span class="module-card__icon">${icon("map")}</span>
                                
                            </div>
                            <h3 class="card__title">Peta Interaktif</h3>
                            <p class="card__desc">
                                Peta Leaflet multi-basemap dengan klaster titik, filter kategori, subkategori, kecamatan, pengukuran jarak &amp; luas, koordinat kursor, serta mode atribut vs analisis spasial.
                            </p>
                        </div>
                        <a class="btn btn--primary" href="#/peta">
                            <span>Buka Peta Interaktif</span>
                            ${icon("arrowRight", "icon icon--sm")}
                        </a>
                    </article>

                    <article class="card module-card">
                        <div>
                            <div class="module-card__top">
                                <span class="module-card__icon">${icon("chart")}</span>
                                
                            </div>
                            <h3 class="card__title">Statistik</h3>
                            <p class="card__desc">
                                Grafik distribusi jenjang pendidikan, ragam wisata, dan perbandingan keterisian objek di 25 kecamatan Kabupaten Minahasa.
                            </p>
                        </div>
                        <a class="btn" href="#/statistik">
                            <span>Lihat Modul</span>
                            ${icon("arrowRight", "icon icon--sm")}
                        </a>
                    </article>

                    <article class="card module-card">
                        <div>
                            <div class="module-card__top">
                                <span class="module-card__icon">${icon("analysis")}</span>
                                
                            </div>
                            <h3 class="card__title">Analisis GIS</h3>
                            <p class="card__desc">
                                Analisis spasial di browser meliputi choropleth kepadatan, buffer jangkauan fasilitas, objek terdekat, serta inspeksi validasi spasial.
                            </p>
                        </div>
                        <a class="btn" href="#/analisis">
                            <span>Lihat Modul</span>
                            ${icon("arrowRight", "icon icon--sm")}
                        </a>
                    </article>

                    <article class="card module-card">
                        <div>
                            <div class="module-card__top">
                                <span class="module-card__icon">${icon("table")}</span>
                                
                            </div>
                            <h3 class="card__title">Data dan Laporan</h3>
                            <p class="card__desc">
                                Telusuri tabel atribut, unduh laporan dan data geospasial, dan baca informasi penelitian.
                            </p>
                        </div>
                        <a class="btn" href="#/data">
                            <span>Buka Data dan Laporan</span>
                            ${icon("arrowRight", "icon icon--sm")}
                        </a>
                    </article>
                </div>
            </section>

            <section class="section-block" aria-labelledby="judul-tentang-portal">
                <div class="section-heading">
                    <h2 id="judul-tentang-portal">Tentang Portal dan Sumber Data</h2>
                    <p>Transparansi metodologi pemetaan tanpa mengubah dataset asli</p>
                </div>

                <div class="grid-info">
                    <article class="card">
                        <h3 class="card__title">${icon("target")} Tujuan Aplikasi</h3>
                        <p class="card__desc" style="margin-bottom: 0;">
                            Menyediakan akses terbuka dan cepat terhadap sebaran spasial fasilitas pendidikan dan destinasi pariwisata di Kabupaten Minahasa untuk mendukung perencanaan wilayah, kajian akademik, dan informasi publik berbasis web statis.
                        </p>
                    </article>

                    <article class="card">
                        <h3 class="card__title">${icon("database")} Sumber &amp; Cakupan Data</h3>
                        <ul class="meta-list">
                            <li>${icon("check", "icon icon--sm")}<span><strong>Data titik:</strong> ${amankan(sumberText)} (tahun ${amankan(tahunText)}), berjumlah ${amankan(totalText)} titik dalam format GeoJSON WGS84.</span></li>
                            <li>${icon("check", "icon icon--sm")}<span><strong>Batas administrasi:</strong> 2 poligon kabupaten/danau dan ${amankan(kecPoligonText)} poligon kecamatan Kabupaten Minahasa.</span></li>
                            <li>${icon("check", "icon icon--sm")}<span><strong>Validasi spasial:</strong> ${amankan(String(sesuaiCount))} sesuai poligon, ${amankan(String(bedaCount))} berbeda poligon, ${amankan(String(lintasCount))} objek lintas kecamatan (Danau Tondano).</span></li>
                        </ul>
                    </article>

                    <article class="card">
                        <h3 class="card__title">${icon("info")} Manfaat Utama</h3>
                        <ul class="meta-list">
                            <li>${icon("check", "icon icon--sm")}<span>Mempermudah pencarian sekolah dan objek wisata berdasarkan kategori, subkategori, maupun kecamatan.</span></li>
                            <li>${icon("check", "icon icon--sm")}<span>Mendukung pengukuran jarak dan luas langsung di peta untuk kajian keterjangkauan awal.</span></li>
                            <li>${icon("check", "icon icon--sm")}<span>Menampilkan perbedaan antara label alamat dan posisi poligon secara transparan tanpa memodifikasi data sumber.</span></li>
                        </ul>
                    </article>
                </div>
            </section>
        </div>
    `;
    return revealSections(outlet.querySelectorAll(".home-v9 .section-block"), section => {
        animateNumbers(section.querySelectorAll(".card__value"));
    });
}
