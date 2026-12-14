import { icon } from "../../utils/icons.js";
import { getSpatialInfo } from "../../core/dataStore.js";
import { amankan, teks } from "../../utils/dom.js";
import { unik, urut } from "../../utils/format.js";
import { unduhCsv, unduhGeojson, unduhExcel, petaLaporan } from "./dataExport.js";

const columns = [
    ["NAMA_OBJ", "Nama objek"], ["KATEGORI", "Kategori"], ["SUB_KAT", "Subkategori"],
    ["KECAMATAN", "Kecamatan (atribut)"], ["SPASIAL", "Kecamatan (poligon)"],
    ["ID", "ID"], ["ALAMAT", "Alamat"], ["DESA_KEL", "Desa/Kelurahan"],
    ["KABUPATEN", "Kabupaten"], ["KOORDINAT", "Koordinat"], ["LATITUDE", "Lintang"],
    ["LONGITUDE", "Bujur"], ["SUMBER", "Sumber"], ["KETERANGAN", "Keterangan"],
    ["TAHUN", "Tahun"], ["FOTO_URL", "URL foto"], ["WEBSITE", "Situs web"],
];
const collator = new Intl.Collator("id", { numeric: true, sensitivity: "base" });

function nilai(fitur, key) {
    if (key === "SPASIAL") {
        const spasial = getSpatialInfo(fitur.properties?.ID);
        return spasial?.statusSpasial === "batas_tidak_tersedia"
            ? "Batas tidak tersedia"
            : spasial?.labelWilayahSpasial;
    }
    return fitur.properties?.[key];
}

export function renderTabel() {
    return `
        <section class="card export-studio" aria-labelledby="export-title">
<h2 id="export-title">Report &amp; Export Studio</h2><p>Ekspor seluruh hasil filter tabel atau unduh peta tematik ArcGIS.</p>
<div class="export-grid">
<button type="button" id="data-excel"><strong>${icon("table")} Excel (.xlsx)</strong><span>Data objek dan ringkasan kecamatan</span></button>
<button type="button" id="data-csv"><strong>${icon("table")} CSV (.csv)</strong><span>UTF-8, seluruh hasil filter</span></button>
<button type="button" id="data-geojson"><strong>${icon("layers")} GeoJSON</strong><span>Data spasial hasil filter</span></button>
<button type="button" id="data-pdf"><strong>${icon("download")} Unduh PDF</strong><span>A4 landscape, peta tematik</span></button>
<button type="button" id="data-print"><strong>${icon("print")} Cetak peta</strong><span>Cetak peta tematik tanpa kontrol</span></button>
</div><label class="export-map-choice">Peta untuk PDF / cetak<select id="data-map-choice"><option value="gabungan">Gabungan</option><option value="pendidikan">Pendidikan</option><option value="pariwisata">Pariwisata</option></select></label><p id="data-export-status" role="status"></p></section>
<section class="card data-card" aria-labelledby="judul-tabel">
            <div class="section-heading">
                <h2 id="judul-tabel">Tabel objek pendidikan dan pariwisata</h2>
                <p>Filter kecamatan memakai atribut asli. Geser tabel untuk melihat kolom lainnya.</p>
            </div>
            <div class="data-filters">
                <label>Nama objek<input id="data-nama" type="search" placeholder="Cari nama objek"></label>
                <label>Kategori<select id="data-kategori"></select></label>
                <label>Subkategori<select id="data-subkategori"></select></label>
                <label>Kecamatan<select id="data-kecamatan"></select></label>
            </div>
            <div class="data-actions">
                <button class="btn" type="button" id="data-reset">Reset filter</button>
                
            </div>
            <p id="data-jumlah" class="card__meta" role="status"></p>
            <div class="data-table-scroll" role="region" aria-labelledby="judul-tabel" tabindex="0">
                <table class="data-table" aria-labelledby="judul-tabel">
                    <thead><tr>${columns.map(([key, label]) => `
                        <th scope="col"><button type="button" data-urut="${key}">
                            ${label} <span aria-hidden="true"></span>
                        </button></th>`).join("")}</tr></thead>
                    <tbody></tbody>
                </table>
            </div>
            <nav class="data-actions" aria-label="Halaman tabel objek">
                <label>Baris per halaman
                    <select id="data-ukuran">
                        <option>10</option><option>25</option><option>50</option>
                    </select>
                </label>
                <div class="data-actions__group">
                    <button class="btn" type="button" id="data-prev">Sebelumnya</button>
                    <span id="data-halaman"></span>
                    <button class="btn" type="button" id="data-next">Berikutnya</button>
                </div>
            </nav>
        </section>`;
}

export function mountTabel(root, fitur) {
    const el = (id) => root.querySelector("#data-" + id);
    const nama = el("nama");
    const kategori = el("kategori");
    const subkategori = el("subkategori");
    const kecamatan = el("kecamatan");
    const ukuran = el("ukuran");
    const prev = el("prev");
    const next = el("next");
    const csv = el("csv");
    const geojson = el("geojson");
    const body = root.querySelector(".data-table tbody");
    const sortButtons = root.querySelectorAll("[data-urut]");
    const atribut = columns.map(([key]) => key).filter((key) => key !== "SPASIAL");
    const semuaAtribut = [...new Set([...atribut, ...fitur.flatMap((f) => Object.keys(f.properties || {}))])];

    let halaman = 1;
    let kolom = "NAMA_OBJ";
    let arah = 1;
    let hasil = [];

    function isiPilihan(select, daftar, key, label) {
        const pilihan = urut(unik(daftar.map((f) => nilai(f, key))));
        const sebelumnya = select.value;
        select.replaceChildren(new Option(label, ""), ...pilihan.map((v) => new Option(v, v)));
        select.value = pilihan.includes(sebelumnya) ? sebelumnya : "";
    }

    function cocokKategori(f) {
        return !kategori.value || teks(nilai(f, "KATEGORI")) === kategori.value;
    }

    function isiSubkategori() {
        isiPilihan(subkategori, fitur.filter(cocokKategori), "SUB_KAT", "Semua subkategori");
    }

    function update() {
        const query = teks(nama.value).toLocaleLowerCase("id");
        hasil = fitur.filter((f) =>
            teks(nilai(f, "NAMA_OBJ")).toLocaleLowerCase("id").includes(query) &&
            cocokKategori(f) &&
            (!subkategori.value || teks(nilai(f, "SUB_KAT")) === subkategori.value) &&
            (!kecamatan.value || teks(nilai(f, "KECAMATAN")) === kecamatan.value)
        ).sort((a, b) => {
            const kiri = nilai(a, kolom);
            const kanan = nilai(b, kolom);
            if (typeof kiri === "number" && typeof kanan === "number") {
                return arah * (kiri - kanan);
            }
            return arah * collator.compare(teks(kiri), teks(kanan));
        });

        const perHalaman = Number(ukuran.value);
        const totalHalaman = Math.ceil(hasil.length / perHalaman);
        halaman = Math.max(1, Math.min(halaman, totalHalaman));
        const awal = (halaman - 1) * perHalaman;
        const akhir = Math.min(awal + perHalaman, hasil.length);
        body.innerHTML = hasil.length ? hasil.slice(awal, akhir).map((f) =>
            `<tr>${columns.map(([key]) => `<td>${amankan(teks(nilai(f, key)) || "—")}</td>`).join("")}</tr>`
        ).join("") : `<tr><td colspan="${columns.length}">Tidak ada objek yang cocok dengan pencarian dan filter.</td></tr>`;

        el("jumlah").textContent = hasil.length
            ? `Menampilkan ${awal + 1}–${akhir} dari ${hasil.length} hasil (${fitur.length} objek total).`
            : `0 hasil dari ${fitur.length} objek.`;
        el("halaman").textContent = totalHalaman ? `Halaman ${halaman} dari ${totalHalaman}` : "Halaman 0 dari 0";
        prev.disabled = halaman <= 1;
        next.disabled = halaman >= totalHalaman;
        el("excel").disabled = csv.disabled = geojson.disabled = hasil.length === 0;
        sortButtons.forEach((button) => {
            const aktif = button.dataset.urut === kolom;
            if (aktif) button.parentElement.setAttribute("aria-sort", arah === 1 ? "ascending" : "descending");
            else button.parentElement.removeAttribute("aria-sort");
            button.querySelector("span").textContent = aktif ? (arah === 1 ? "↑" : "↓") : "↕";
        });
    }

    function mulaiDariAwal() {
        halaman = 1;
        update();
    }

    isiPilihan(kategori, fitur, "KATEGORI", "Semua kategori");
    isiSubkategori();
    isiPilihan(kecamatan, fitur, "KECAMATAN", "Semua kecamatan");
    nama.addEventListener("input", mulaiDariAwal);
    kategori.addEventListener("change", () => {
        isiSubkategori();
        mulaiDariAwal();
    });
    [subkategori, kecamatan, ukuran].forEach((select) => select.addEventListener("change", mulaiDariAwal));
    el("reset").addEventListener("click", () => {
        nama.value = kategori.value = subkategori.value = kecamatan.value = "";
        isiSubkategori();
        mulaiDariAwal();
    });
    sortButtons.forEach((button) => button.addEventListener("click", () => {
        const key = button.dataset.urut;
        arah = key === kolom ? -arah : 1;
        kolom = key;
        mulaiDariAwal();
    }));
    prev.addEventListener("click", () => { halaman--; update(); });
    next.addEventListener("click", () => { halaman++; update(); });
    csv.addEventListener("click", () => unduhCsv(hasil, semuaAtribut));
    geojson.addEventListener("click", () => unduhGeojson(hasil));
    const run = async (fn) => { try { el("export-status").textContent = ""; await fn(); } catch(e) { el("export-status").textContent = e.message; } };
    el("excel").addEventListener("click", () => run(() => unduhExcel(hasil, semuaAtribut)));
    el("pdf").addEventListener("click", () => run(() => petaLaporan(el("map-choice").value, false)));
    el("print").addEventListener("click", () => run(() => petaLaporan(el("map-choice").value, true)));
    update();
}
