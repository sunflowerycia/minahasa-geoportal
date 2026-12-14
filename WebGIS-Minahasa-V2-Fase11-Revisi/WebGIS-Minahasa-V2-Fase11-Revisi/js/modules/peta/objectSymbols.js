import { teks } from "../../utils/dom.js";
import { warnaKategori } from "../../utils/format.js";
import { icon } from "../../utils/icons.js";

export const subcategorySymbols = {
    Sekolah: {
        "SD": "SD", "SMP": "SMP", "SMA": "SMA", "SMK": "SMK",
        "SLB": "SLB", "Perguruan Tinggi": "PT", "Lembaga Pelatihan Kerja": "LPK",
    },
    Pariwisata: {
        "Wisata Alam": "mountain", "Wisata Buatan": "compass", "Wisata Sejarah": "history",
        "Wisata Budaya": "landmark", "Wisata Religi": "religion", "Wisata Kuliner": "food",
    },
};

export function objectSymbol(category, subcategory) {
    const symbol = subcategorySymbols[category]?.[subcategory];
    const content = category === "Sekolah" && symbol ? symbol : icon(symbol || "pin");
    return `<span class="object-symbol" style="--object-color:${warnaKategori(teks(category))}">${content}</span>`;
}
