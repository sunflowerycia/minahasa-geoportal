import { getDatasetSummary, loadAllData } from "../../core/dataStore.js";
import { amankan } from "../../utils/dom.js";
import { icon } from "../../utils/icons.js";
import { mountTabel, renderTabel } from "./dataTable.js";

const petaTematik = [
    { judul: "Peta pendidikan", url: "assets/peta-tematik/pendidikan.png" },
    { judul: "Peta pariwisata", url: "assets/peta-tematik/pariwisata.png" },
    { judul: "Peta gabungan", url: "assets/peta-tematik/gabungan.png" },
];

function renderLaporan(summary) {
    const sumber = summary ? amankan(summary.sumber.join(", ") || "Tidak tercantum") : "Tidak tersedia";
    const tahun = summary ? amankan(summary.tahun.join(", ") || "Tidak tercantum") : "Tidak tersedia";
    const spasial = summary?.spatialSummary;
    const validasi = spasial?.tersediaBatasKecamatan
        ? `Pemeriksaan menemukan ${spasial.berbedaPoligon} perbedaan antara atribut kecamatan dan posisi titik di dalam poligon, ${spasial.luarBatas} titik di luar poligon kecamatan, serta ${spasial.lintasKecamatan} objek berlabel lintas kecamatan.`
        : "";

    return `
        <section class="section-block" aria-labelledby="judul-galeri">
            <div class="section-heading"><h2 id="judul-galeri">Galeri peta tematik ArcGIS</h2></div>
            <div class="grid-info data-grid">
                ${petaTematik.map(({ judul }) => `
                    <article class="card" data-peta-tematik>
                        <h3 class="card__title">${judul}</h3>
                        <p class="card__desc">Berkas peta hasil ArcGIS belum tersedia.</p>
                    </article>`).join("")}
            </div>
        </section>
        <section class="section-block" aria-labelledby="judul-laporan">
            <div class="section-heading"><h2 id="judul-laporan">Informasi penelitian</h2></div>
            <div class="grid-info data-grid research-grid">
                <article class="card data-report">
                    <h3 class="card__title">Sumber data</h3>
                    <p>Data titik mencantumkan ${sumber} sebagai sumber dan ${tahun} pada atribut tahun.</p>
                    <p>Batas kabupaten dan kecamatan berasal dari berkas GeoJSON proyek. Instansi penerbit dan tahun batas administrasi belum terdokumentasi.</p>
                </article>
                <article class="card data-report">
                    <h3 class="card__title">Metodologi pengolahan</h3>
                    <p>Portal memuat titik objek dan poligon administrasi dalam GeoJSON. Untuk memeriksa kecamatan, portal menguji posisi tiap titik terhadap poligon kecamatan dan menampilkan hasilnya berdampingan dengan atribut asli.</p>
                    <p>Data CSV dimasukkan ke ArcMap melalui Display XY Data (X: longitude, Y: latitude) dengan sistem koordinat GCS WGS 1984. Objek disimbolkan menurut kategori, dipadukan dengan batas administrasi, dan diekspor ke Shapefile. Peta tematik disusun di ArcMap; data GeoJSON digunakan untuk visualisasi pada portal.</p>
                </article>
                <article class="card data-report">
                    <h3 class="card__title">Keterbatasan data</h3>
                    <p>Cakupan laporan terbatas pada titik yang tercatat di dataset. Kelengkapan inventaris, ketelitian koordinat, dan kebaruan informasi di lapangan belum terdokumentasi.</p>
                    <p>${validasi} Untuk objek yang mencakup suatu area, geometri titik hanya mewakili satu lokasi.</p>
                </article>
                <article class="card data-report">
                    <h3 class="card__title">Anggota kelompok</h3>
                    <p>Kelompok 2 — Kabupaten Minahasa</p><div class="member-list"><div class="member-row"><strong>Gratia Joy Prawoto</strong><span>24208004</span></div><div class="member-row"><strong>Eka Mantiri</strong><span>24208020</span></div><div class="member-row"><strong>Maria Jelita Bonte</strong><span>24208022</span></div><div class="member-row"><strong>Sevan Adoni Rumondor</strong><span>24208077</span></div><div class="member-row"><strong>Eirene Sumeke</strong><span>24208071</span></div></div>
                </article>
            </div>
        </section>`;
}

function mountGaleri(root) {
    root.querySelectorAll("[data-peta-tematik]").forEach((card, index) => {
        const { judul, url } = petaTematik[index];
        const gambar = new Image();
        gambar.alt = judul + " Kabupaten Minahasa hasil pengolahan ArcGIS";
        gambar.addEventListener("load", () => {
            const link = document.createElement("a");
            link.href = url;
            link.className = "data-map-link";
            link.append(gambar);
            const caption = document.createElement("span");
            caption.innerHTML = `Buka ukuran penuh ${icon("external", "icon icon--sm")}`;
            link.append(caption);
            card.querySelector("p").replaceWith(link);
        }, { once: true });
        gambar.src = url;
    });
}

export async function renderDataLaporan(outlet) {
    const root = document.createElement("div");
    root.className = "page-container data-page";
    root.innerHTML = `
        <header class="page-intro">
            <span class="page-intro__label">Arsip geospasial</span>
            <h1>Data dan Laporan</h1>
            <p>Telusuri, bandingkan, dan unduh data pendidikan dan pariwisata Kabupaten Minahasa.</p>
        </header>
        <div class="page-links"><button class="btn" type="button" data-scroll-to="judul-tabel">Tabel objek</button><button class="btn" type="button" data-scroll-to="judul-galeri">Galeri ArcGIS</button><button class="btn" type="button" data-scroll-to="judul-laporan">Informasi penelitian</button></div>
        <section class="section-block" data-tabel-objek>
            <div class="notice" role="status">Memuat data objek…</div>
        </section>`;
    outlet.replaceChildren(root);

    let snapshot;
    let pesan;
    try {
        snapshot = await loadAllData();
    } catch (err) {
        pesan = err.message;
    }

    if (root.parentElement !== outlet) return;

    const tabel = root.querySelector("[data-tabel-objek]");
    if (snapshot) {
        tabel.innerHTML = renderTabel();
        mountTabel(tabel, snapshot.titikFeatures);
    } else {
        tabel.innerHTML = `<div class="notice notice--error" role="alert">${amankan(pesan)}</div>`;
    }

    root.insertAdjacentHTML("beforeend", renderLaporan(snapshot ? getDatasetSummary() : null));
    mountGaleri(root);
    root.querySelectorAll("[data-scroll-to]").forEach(button => {
        button.onclick = () => {
            const heading = root.querySelector(`#${button.dataset.scrollTo}`);
            if (!heading) return;
            heading.tabIndex = -1;
            heading.focus();
            heading.scrollIntoView({ block: "start" });
        };
    });
}
