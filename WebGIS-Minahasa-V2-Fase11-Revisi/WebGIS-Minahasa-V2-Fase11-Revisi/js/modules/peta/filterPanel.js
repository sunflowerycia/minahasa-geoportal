import { teks } from "../../utils/dom.js";
import { tunda, unik, urut, warnaKategori } from "../../utils/format.js";

/**
 * Mengelola panel filter, pilihan basis wilayah (Atribut vs Spasial),
 * klaster titik, pencarian, ringkasan dinamis, dan daftar objek.
 */
export function createFilterPanel({ rootEl, mapController, getSpatialInfo }) {
    const el = {
        radio: rootEl.querySelectorAll('input[name="kategori"]'),
        modeWilayah: rootEl.querySelectorAll('input[name="mode-wilayah"]'),
        modeNote: rootEl.querySelector("#mode-wilayah-note"),
        subkat: rootEl.querySelector("#filter-subkat"),
        kecamatan: rootEl.querySelector("#filter-kecamatan"),
        clusterToggle: rootEl.querySelector("#toggle-cluster"),
        cari: rootEl.querySelector("#cari"),
        reset: rootEl.querySelector("#tombol-reset"),
        daftar: rootEl.querySelector("#daftar-objek"),
        jumlahTampil: rootEl.querySelector("#jumlah-tampil"),
        status: rootEl.querySelector("#status"),
        hitungSemua: rootEl.querySelector("#hitung-semua"),
        hitungSekolah: rootEl.querySelector("#hitung-sekolah"),
        hitungWisata: rootEl.querySelector("#hitung-wisata"),
        statTotal: rootEl.querySelector("#stat-total"),
        statSekolah: rootEl.querySelector("#stat-sekolah"),
        statWisata: rootEl.querySelector("#stat-wisata"),
        ringkasanSub: rootEl.querySelector("#ringkasan-sub"),
        infoSumber: rootEl.querySelector("#info-sumber"),
    };

    let semuaFitur = [];
    const suggestions = rootEl.querySelector("#search-suggestions");
    const activeCount = rootEl.querySelector("#active-count");
    let daftarNamaKecamatan = [];
    let spatialSummary = null;
    let filter = {
        kategori: "Semua",
        subkat: "Semua",
        kecamatan: "Semua",
        modeWilayah: "atribut",
        kata: "",
    };

    function getWilayahObjek(fitur, mode) {
        const p = fitur.properties || {};
        const attrKec = teks(p.KECAMATAN);
        if (mode === "atribut") {
            return attrKec;
        }
        const sp = getSpatialInfo ? getSpatialInfo(p.ID) : null;
        if (!sp) return attrKec;
        if (sp.adalahLintasKecamatan) {
            return "Lintas kecamatan";
        }
        return sp.kecamatanSpasial || "Di luar poligon";
    }

    function cocok(fitur) {
        const p = fitur.properties || {};

        if (filter.kategori !== "Semua" && teks(p.KATEGORI) !== filter.kategori) {
            return false;
        }
        if (filter.subkat !== "Semua" && teks(p.SUB_KAT) !== filter.subkat) {
            return false;
        }
        if (filter.kecamatan !== "Semua") {
            const wilayah = getWilayahObjek(fitur, filter.modeWilayah);
            if (wilayah !== filter.kecamatan) {
                return false;
            }
        }

        if (filter.kata) {
            const sp = getSpatialInfo ? getSpatialInfo(p.ID) : null;
            const gabungan = [
                p.NAMA_OBJ,
                p.SUB_KAT,
                p.DESA_KEL,
                p.KECAMATAN,
                p.ALAMAT,
                sp?.labelWilayahSpasial,
            ]
                .map(teks)
                .join(" ")
                .toLowerCase();
            if (!gabungan.includes(filter.kata)) {
                return false;
            }
        }
        return true;
    }

    function isiDaftar(itemDaftar) {
        el.daftar.innerHTML = "";
        el.jumlahTampil.textContent =
            "(" + itemDaftar.length + " dari " + semuaFitur.length + ")";

        if (!itemDaftar.length) {
            const kosong = document.createElement("li");
            kosong.className = "hasil__kosong";
            kosong.textContent =
                "Tidak ada objek yang cocok. Ubah kata kunci, filter kecamatan, atau pilih Semua.";
            el.daftar.appendChild(kosong);
            return;
        }

        const urutan = itemDaftar.slice().sort((a, b) => {
            return teks(a.fitur.properties?.NAMA_OBJ).localeCompare(
                teks(b.fitur.properties?.NAMA_OBJ),
                "id",
            );
        });

        urutan.forEach((item) => {
            const p = item.fitur.properties || {};
            const sp = item.spatialInfo;
            const li = document.createElement("li");
            const tombol = document.createElement("button");
            const nama = document.createElement("span");
            const info = document.createElement("span");

            tombol.type = "button";
            tombol.className = "hasil__tombol";
            tombol.style.setProperty(
                "--warna-objek",
                warnaKategori(teks(p.KATEGORI)),
            );

            nama.className = "hasil__nama";
            nama.textContent = teks(p.NAMA_OBJ) || "Tanpa nama";

            info.className = "hasil__info";
            info.textContent = [teks(p.SUB_KAT), teks(p.KECAMATAN)]
                .filter(Boolean)
                .join(", ");

            tombol.appendChild(nama);
            tombol.appendChild(info);

            if (sp?.statusSpasial === "berbeda_poligon") {
                const badge = document.createElement("span");
                badge.className = "hasil__badge-spasial";
                badge.textContent = "Poligon: " + sp.kecamatanSpasial;
                tombol.appendChild(badge);
            } else if (sp?.statusSpasial === "lintas_kecamatan") {
                const badge = document.createElement("span");
                badge.className = "hasil__badge-spasial";
                badge.textContent = sp.labelWilayahSpasial;
                tombol.appendChild(badge);
            }

            li.appendChild(tombol);
            el.daftar.appendChild(li);

            tombol.addEventListener("click", () => {
                mapController.fokusKe(item);
            });
        });
    }

    function perbaruiRingkasanDinamis(terpilih) {
        const sekolahAktif = terpilih.filter(
            (f) => teks(f.properties?.KATEGORI) === "Sekolah",
        ).length;
        const wisataAktif = terpilih.filter(
            (f) => teks(f.properties?.KATEGORI) === "Pariwisata",
        ).length;

        el.statTotal.textContent = terpilih.length;
        el.statSekolah.textContent = sekolahAktif;
        el.statWisata.textContent = wisataAktif;

        if (terpilih.length === semuaFitur.length) {
            el.ringkasanSub.textContent =
                "Menampilkan seluruh " + semuaFitur.length + " objek dataset.";
        } else {
            el.ringkasanSub.textContent =
                "Filter aktif: " +
                terpilih.length +
                " dari " +
                semuaFitur.length +
                " objek.";
        }
    }

    function perbaruiCatatanWilayah() {
        if (!el.modeNote) return;

        const diffCount = spatialSummary?.berbedaPoligon ?? 25;
        const lintasCount = spatialSummary?.lintasKecamatan ?? 1;

        if (filter.kecamatan !== "Semua") {
            const countAttr = semuaFitur.filter(
                (f) => getWilayahObjek(f, "atribut") === filter.kecamatan,
            ).length;
            const countSpasial = semuaFitur.filter(
                (f) => getWilayahObjek(f, "spasial") === filter.kecamatan,
            ).length;

            if (countAttr !== countSpasial) {
                el.modeNote.textContent =
                    filter.kecamatan +
                    ": " +
                    countAttr +
                    " objek menurut atribut asli, sedangkan " +
                    countSpasial +
                    " objek berada di dalam poligon spasial.";
                return;
            }
            el.modeNote.textContent =
                filter.kecamatan +
                ": jumlah objek konsisten (" +
                countAttr +
                " objek) antara atribut dan poligon.";
            return;
        }

        if (filter.modeWilayah === "spasial") {
            el.modeNote.textContent =
                "Mode Poligon Spasial mengelompokkan titik berdasarkan posisi di batas kecamatan (spatial join di memori; data asli tidak diubah).";
        } else {
            el.modeNote.textContent =
                "Mode Atribut Asli membaca kolom KECAMATAN GeoJSON (" +
                diffCount +
                " objek berbeda poligon, " +
                lintasCount +
                " lintas kecamatan).";
        }
    }

    function perbaruiTampilanTitik(sesuaikanPeta) {
        const terpilih = semuaFitur.filter(cocok);
        const itemDaftar = mapController.renderTitik(terpilih, sesuaikanPeta);
        isiDaftar(itemDaftar);
        activeCount.textContent = `${terpilih.length}/${semuaFitur.length}`;
        suggestions.replaceChildren();
        suggestions.hidden = !filter.kata || document.activeElement !== el.cari;
        if (!suggestions.hidden) {
            if (!itemDaftar.length) suggestions.textContent = "Tidak ada hasil.";
            itemDaftar.slice(0, 6).forEach(item => {
                const button = document.createElement("button"); button.type = "button";
                button.textContent = teks(item.fitur.properties?.NAMA_OBJ);
                button.addEventListener("click", () => { suggestions.hidden = true; mapController.fokusKe(item); });
                suggestions.append(button);
            });
        }
        perbaruiRingkasanDinamis(terpilih);
        perbaruiCatatanWilayah();
    }

    function isiSubkategori() {
        const sumber = semuaFitur.filter((f) => {
            return (
                filter.kategori === "Semua" ||
                teks(f.properties?.KATEGORI) === filter.kategori
            );
        });

        const pilihan = urut(unik(sumber.map((f) => f.properties?.SUB_KAT)));

        el.subkat.innerHTML = "";
        const semua = document.createElement("option");
        semua.value = "Semua";
        semua.textContent = "Semua subkategori";
        el.subkat.appendChild(semua);

        pilihan.forEach((nama) => {
            const opsi = document.createElement("option");
            opsi.value = nama;
            opsi.textContent = nama;
            el.subkat.appendChild(opsi);
        });

        el.subkat.value = "Semua";
    }

    function isiKecamatanDropdown() {
        const currentValue = filter.kecamatan;
        const counts = new Map();

        semuaFitur.forEach((f) => {
            const wil = getWilayahObjek(f, filter.modeWilayah);
            counts.set(wil, (counts.get(wil) || 0) + 1);
        });

        const baseNames = daftarNamaKecamatan.length
            ? daftarNamaKecamatan
            : urut(
                  unik(
                      semuaFitur
                          .map((f) => teks(f.properties?.KECAMATAN))
                          .filter((k) => k.toLowerCase() !== "lintas kecamatan"),
                  ),
              );

        el.kecamatan.innerHTML = "";
        const semua = document.createElement("option");
        semua.value = "Semua";
        semua.textContent = "Semua kecamatan (" + baseNames.length + ")";
        el.kecamatan.appendChild(semua);

        baseNames.forEach((nama) => {
            const opsi = document.createElement("option");
            opsi.value = nama;
            opsi.textContent = `${nama} (${counts.get(nama) || 0})`;
            el.kecamatan.appendChild(opsi);
        });

        if (counts.has("Lintas kecamatan")) {
            const lintasOpt = document.createElement("option");
            lintasOpt.value = "Lintas kecamatan";
            lintasOpt.textContent =
                "Lintas kecamatan / Danau (" + counts.get("Lintas kecamatan") + ")";
            el.kecamatan.appendChild(lintasOpt);
        }

        const hasCurrent = Array.from(el.kecamatan.options).some(
            (opt) => opt.value === currentValue,
        );
        el.kecamatan.value = hasCurrent ? currentValue : "Semua";
        filter.kecamatan = el.kecamatan.value;
    }

    function isiRingkasanAwal() {
        const sekolah = semuaFitur.filter(
            (f) => teks(f.properties?.KATEGORI) === "Sekolah",
        ).length;
        const wisata = semuaFitur.filter(
            (f) => teks(f.properties?.KATEGORI) === "Pariwisata",
        ).length;

        el.hitungSemua.textContent = semuaFitur.length;
        el.hitungSekolah.textContent = sekolah;
        el.hitungWisata.textContent = wisata;

        const sumber = unik(semuaFitur.map((f) => f.properties?.SUMBER));
        const tahun = urut(unik(semuaFitur.map((f) => f.properties?.TAHUN)));

        el.infoSumber.textContent =
            "Sumber data: " +
            (sumber.join(", ") || "tidak dicantumkan") +
            ". Tahun pengumpulan data: " +
            (tahun.join(", ") || "tidak dicantumkan") +
            ".";
    }

    function pasangEvent() {
        Array.prototype.forEach.call(el.radio, (radio) => {
            radio.addEventListener("change", () => {
                if (!radio.checked) return;
                filter.kategori = radio.value;
                filter.subkat = "Semua";
                isiSubkategori();
                perbaruiTampilanTitik(true);
            });
        });

        Array.prototype.forEach.call(el.modeWilayah, (radio) => {
            radio.addEventListener("change", () => {
                if (!radio.checked) return;
                filter.modeWilayah = radio.value;
                isiKecamatanDropdown();
                perbaruiTampilanTitik(filter.kecamatan !== "Semua");
            });
        });

        el.subkat.addEventListener("change", () => {
            filter.subkat = el.subkat.value;
            perbaruiTampilanTitik(true);
        });

        el.kecamatan.addEventListener("change", () => {
            filter.kecamatan = el.kecamatan.value;
            mapController.highlightKecamatan(
                filter.kecamatan === "Lintas kecamatan"
                    ? "Semua"
                    : filter.kecamatan,
            );
            perbaruiTampilanTitik(filter.kecamatan === "Semua");
        });

        if (el.clusterToggle) {
            el.clusterToggle.disabled = !mapController.supportsCluster;
            el.clusterToggle.checked = mapController.supportsCluster;
            el.clusterToggle.addEventListener("change", () => {
                const updatedItems = mapController.setClustering(
                    el.clusterToggle.checked,
                );
                isiDaftar(updatedItems);
            });
        }

        const cariTertunda = tunda(() => {
            filter.kata = el.cari.value.trim().toLowerCase();
            perbaruiTampilanTitik(true);
        }, 300);
        el.cari.addEventListener("input", () => {
            suggestions.hidden = true;
            cariTertunda();
        });
        el.cari.addEventListener("focus", () => { if (el.cari.value.trim()) cariTertunda(); });
        rootEl.addEventListener("focusout", e => { if (!suggestions.contains(e.relatedTarget) && e.relatedTarget !== el.cari) suggestions.hidden = true; });
        rootEl.addEventListener("keydown", (event) => {
            if (suggestions.hidden) return;
            const choices = [...suggestions.querySelectorAll("button")];
            const index = choices.indexOf(event.target);
            if (event.key === "Escape") {
                event.preventDefault();
                if (index >= 0) el.cari.focus();
                suggestions.hidden = true;
            }
            if (event.target === el.cari && event.key === "Enter" && choices.length) {
                event.preventDefault();
                choices[0].click();
            }
            if (["ArrowDown", "ArrowUp"].includes(event.key) && (index >= 0 || event.target === el.cari)) {
                const next = event.key === "ArrowDown" ? index + 1 : index - 1;
                event.preventDefault();
                (choices[next] || el.cari).focus();
            }
        });

        el.reset.addEventListener("click", () => {
            filter = {
                kategori: "Semua",
                subkat: "Semua",
                kecamatan: "Semua",
                modeWilayah: filter.modeWilayah,
                kata: "",
            };
            Array.prototype.forEach.call(el.radio, (radio) => {
                radio.checked = radio.value === "Semua";
            });
            el.cari.value = "";
            isiSubkategori();
            isiKecamatanDropdown();
            mapController.highlightKecamatan("Semua");
            perbaruiTampilanTitik(false);
            mapController.resetTampilan();
        });
    }

    function selectKecamatanFromMap(namaKecamatan) {
        if (!namaKecamatan) return;
        const nextVal =
            filter.kecamatan === namaKecamatan ? "Semua" : namaKecamatan;
        filter.kecamatan = nextVal;
        el.kecamatan.value = nextVal;
        mapController.highlightKecamatan(nextVal);
        perbaruiTampilanTitik(false);
        if (nextVal === "Semua") {
            mapController.resetTampilan();
        }
    }

    function init({ fiturTitik, kecamatanGeojson, spatialSummary: spSummary, initial = {} }) {
        semuaFitur = fiturTitik || [];
        spatialSummary = spSummary || null;
        daftarNamaKecamatan = urut(
            unik(
                (kecamatanGeojson?.features || []).map(
                    (f) => f.properties?.NAMOBJ,
                ),
            ),
        );

        if (["atribut", "spasial"].includes(initial.modeWilayah)) filter.modeWilayah = initial.modeWilayah;
        if (["Sekolah", "Pariwisata"].includes(initial.kategori)) filter.kategori = initial.kategori;
        filter.kecamatan = initial.kecamatan || "Semua";
        el.radio.forEach(input => { input.checked = input.value === filter.kategori; });
        el.modeWilayah.forEach(input => { input.checked = input.value === filter.modeWilayah; });
        isiRingkasanAwal();
        isiSubkategori();
        isiKecamatanDropdown();
        if ([...el.subkat.options].some(option => option.value === initial.subkat)) {
            filter.subkat = initial.subkat;
            el.subkat.value = initial.subkat;
        }
        el.cari.value = initial.kata || "";
        filter.kata = el.cari.value.trim().toLowerCase();
        pasangEvent();
        perbaruiTampilanTitik(false);
        return filter.kecamatan;
    }

    function tampilkanGalat(pesan) {
        el.status.textContent = pesan;
        el.status.className = "status status--galat";
        el.jumlahTampil.textContent = "";
    }

    return { init, tampilkanGalat, selectKecamatanFromMap, getFilters: () => ({ ...filter }) };
}
