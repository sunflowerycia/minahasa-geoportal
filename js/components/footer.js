import { APP_CONFIG } from "../config/appConfig.js";
import { amankan } from "../utils/dom.js";

/**
 * Komponen Footer global aplikasi.
 */
export function mountFooter(container) {
    container.innerHTML = `
        <footer class="footer">
            <div class="footer__inner">
                <p>${amankan(APP_CONFIG.appName)} — Pemetaan Fasilitas Pendidikan dan Pariwisata Kabupaten Minahasa.</p>
                <p>&copy; 2026 Kelompok 2 · PTIK, Fakultas Teknik, Universitas Negeri Manado.</p>
            </div>
        </footer>
    `;
}
