/**
 * Utilitas DOM dan sanitasi teks/URL untuk mencegah injeksi HTML (XSS).
 */

export function teks(nilai) {
    return nilai === null || nilai === undefined ? "" : String(nilai).trim();
}

export function amankan(nilai) {
    return String(nilai).replace(/[&<>"']/g, (c) => {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        }[c];
    });
}

export function tampilkan(nilai) {
    const t = teks(nilai);
    return t ? amankan(t) : '<span class="kosong">Tidak tersedia</span>';
}

export function urlAman(nilai) {
    const t = teks(nilai);
    return /^https?:\/\//i.test(t) ? t : "";
}
