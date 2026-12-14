import { amankan, tampilkan, teks, urlAman } from "../../utils/dom.js";
import { objectSymbol } from "./objectSymbols.js";
import { icon } from "../../utils/icons.js";

/**
 * Membangun konten HTML popup Leaflet dengan hierarki visual yang jelas
 * serta catatan hasil analisis spasial tanpa memodifikasi data asli.
 */
export function isiPopup(p, posisi, spatialInfo) {
    const foto = urlAman(p.FOTO_URL);
    const situs = urlAman(p.WEBSITE);
    const kategori = teks(p.KATEGORI);
    const subKat = teks(p.SUB_KAT);
    const rute =
        "https://www.google.com/maps/search/?api=1&query=" +
        posisi.lat.toFixed(6) +
        "," +
        posisi.lng.toFixed(6);

    let html = '<article class="popup">';

    if (foto) {
        html +=
            '<img class="popup__foto" src="' +
            amankan(foto) +
            '" alt="Foto ' +
            amankan(teks(p.NAMA_OBJ)) +
            '" loading="lazy">';
    }

    html += '<div class="popup__badges">' + objectSymbol(kategori, subKat);
    html +=
        `<span class="popup__kat-badge${kategori === "Pariwisata" ? " popup__kat-badge--tour" : ""}">` +
        tampilkan(kategori) +
        "</span>";
    if (subKat) {
        html +=
            '<span class="popup__subkat-pill">' + amankan(subKat) + "</span>";
    }
    html += "</div>";

    html += '<h3 class="popup__judul">' + tampilkan(p.NAMA_OBJ) + "</h3>";
    html += '<button class="btn detail-satellite" type="button" aria-pressed="false">Lihat area pada citra satelit</button>';

    html +=
        '<dl class="popup__data">' +
        "<dt>Alamat</dt><dd>" +
        tampilkan(p.ALAMAT) +
        "</dd>" +
        "<dt>Desa/Kelurahan</dt><dd>" +
        tampilkan(p.DESA_KEL) +
        "</dd>" +
        "<dt>Kecamatan (data asli)</dt><dd>" +
        tampilkan(p.KECAMATAN) +
        "</dd>";

    html +=
        "<dt>Kabupaten</dt><dd>" +
        tampilkan(p.KABUPATEN) +
        "</dd>" +
        '<dt>Koordinat</dt><dd class="popup__coords">' +
        posisi.lat.toFixed(6) +
        ", " +
        posisi.lng.toFixed(6) +
        "</dd>";

    if (teks(p.KETERANGAN)) {
        html += "<dt>Keterangan</dt><dd>" + tampilkan(p.KETERANGAN) + "</dd>";
    }
    html += "</dl>";
    if (spatialInfo) {
        html += `<section class="detail-validation"><h4>Validasi spasial</h4><p>Kecamatan berdasarkan poligon: <strong>${amankan(spatialInfo.labelWilayahSpasial)}</strong></p>`;
    if (spatialInfo?.statusSpasial === "berbeda_poligon") {
        html +=
            '<div class="popup__spatial-note">' +
            "<strong>Perlu verifikasi:</strong> Atribut tertulis <b>" +
            amankan(spatialInfo.kecamatanAtribut) +
            "</b>, sedangkan posisi koordinat berada di poligon <b>" +
            amankan(spatialInfo.kecamatanSpasial) +
            "</b>." +
            "</div>";
    } else if (spatialInfo?.statusSpasial === "lintas_kecamatan") {
        html +=
            '<div class="popup__spatial-note popup__spatial-note--lintas">' +
            "<strong>Objek lintas wilayah:</strong> Atribut tercatat <b>" +
            amankan(spatialInfo.kecamatanAtribut) +
            "</b> dan koordinat berada di dalam poligon <b>" +
            amankan(spatialInfo.labelWilayahSpasial) +
            "</b>." +
            "</div>";
    }

        html += "</section>";
    }


    html += `<p class="popup__tautan"><button type="button" class="popup-copy" data-coords="${posisi.lat.toFixed(6)}, ${posisi.lng.toFixed(6)}">Salin koordinat</button>`;
    if (situs) {
        html +=
            '<a href="' +
            amankan(situs) +
            '" target="_blank" rel="noopener noreferrer">' +
            icon("external", "icon icon--sm") +
            "<span>Buka website</span></a>";
    }
    html +=
        '<a href="' +
        amankan(rute) +
        '" target="_blank" rel="noopener noreferrer">' +
        icon("external", "icon icon--sm") +
        "<span>Buka di Google Maps</span></a></p>";

    const directions = `https://www.google.com/maps/dir/?api=1&destination=${posisi.lat.toFixed(6)},${posisi.lng.toFixed(6)}`;
    html += `<p class="popup__tautan"><a href="${directions}" target="_blank" rel="noopener noreferrer">Petunjuk rute di Google Maps</a></p>`;
    html += `<div class="popup-road"><button type="button" class="popup-road-start">Hitung rute mobil di peta</button><button type="button" class="popup-road-origin">Pilih titik awal di peta</button><button type="button" class="popup-road-clear">Hapus rute</button><p class="popup-road-status" role="status">Gunakan lokasi saya terlebih dahulu. Rute menggunakan layanan OSRM.</p></div>`;
    if (!foto) html += '<p class="popup-photo-note">Foto lokasi belum tersedia dalam dataset.</p>';
    return html + "</article>";
}
