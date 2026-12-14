import { amankan } from "../utils/dom.js";

/**
 * Komponen placeholder terstandar untuk modul yang dijadwalkan pada fase berikutnya.
 */
export function renderModulePlaceholder(
    outlet,
    { eyebrow, title, description, statusLabel, plannedFeatures, extraHtml = "" },
) {
    const itemsHtml = (plannedFeatures || [])
        .map((item) => `<li>${amankan(item)}</li>`)
        .join("");

    outlet.innerHTML = `
        <div class="page-container">
            <header class="page-header">
                <span class="page-header__eyebrow">${amankan(eyebrow)}</span>
                <h1>${amankan(title)}</h1>
                <p>${amankan(description)}</p>
            </header>

            <div class="notice" role="status">
                <strong>Status Fase 1:</strong> ${amankan(statusLabel)}
            </div>

            ${extraHtml}

            <section class="card" aria-labelledby="judul-rencana-modul">
                <h2 id="judul-rencana-modul" class="card__title">Rencana Pengembangan Modul</h2>
                <p class="card__desc">
                    Fondasi routing dan central data store untuk modul ini telah siap. Fitur berikut disiapkan untuk fase implementasi selanjutnya:
                </p>
                <ul class="placeholder-list">
                    ${itemsHtml}
                </ul>
                <a class="btn btn--primary" href="#/peta">Buka Peta Interaktif</a>
            </section>
        </div>
    `;
}
