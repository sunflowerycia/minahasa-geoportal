import { APP_CONFIG } from "../config/appConfig.js";
import { teks } from "./dom.js";

/**
 * Mengambil nilai unik non-kosong dari array dengan mempertahankan urutan kemunculan.
 */
export function unik(daftar) {
    const hasil = [];
    daftar.forEach((nilai) => {
        const t = teks(nilai);
        if (t && !hasil.includes(t)) {
            hasil.push(t);
        }
    });
    return hasil;
}

/**
 * Mengurutkan array string sesuai aturan abjad Bahasa Indonesia.
 */
export function urut(daftar) {
    return daftar.slice().sort((a, b) => a.localeCompare(b, "id"));
}

/**
 * Menunda eksekusi fungsi hingga jeda ms selesai (debounce).
 */
export function tunda(fungsi, ms) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fungsi(...args), ms);
    };
}

/**
 * Mengembalikan warna marker/badge sesuai atribut KATEGORI.
 */
export function warnaKategori(kategori) {
    return APP_CONFIG.map.warna[kategori] || APP_CONFIG.map.warna.lainnya;
}
