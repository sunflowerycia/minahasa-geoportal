import { teks } from "../utils/dom.js";

/**
 * Uji titik dalam satu ring poligon menggunakan algoritma ray-casting.
 * Koordinat ring berformat GeoJSON [longitude, latitude].
 */
function titikDalamRing(lng, lat, ring) {
    if (!Array.isArray(ring) || ring.length < 4) {
        return false;
    }

    let dalam = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const xi = Number(ring[i][0]);
        const yi = Number(ring[i][1]);
        const xj = Number(ring[j][0]);
        const yj = Number(ring[j][1]);

        const memotong =
            (yi > lat) !== (yj > lat) &&
            lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
        if (memotong) {
            dalam = !dalam;
        }
    }
    return dalam;
}

/**
 * Uji titik dalam poligon GeoJSON (mendukung ring luar dan lubang/holes).
 */
function titikDalamPolygon(lng, lat, rings) {
    if (!Array.isArray(rings) || rings.length === 0) {
        return false;
    }
    if (!titikDalamRing(lng, lat, rings[0])) {
        return false;
    }
    for (let r = 1; r < rings.length; r++) {
        if (titikDalamRing(lng, lat, rings[r])) {
            return false;
        }
    }
    return true;
}

/**
 * Uji titik terhadap geometri GeoJSON bertipe Polygon atau MultiPolygon.
 */
export function titikDalamGeometri(lng, lat, geometry) {
    if (!geometry || !geometry.coordinates) {
        return false;
    }
    if (geometry.type === "Polygon") {
        return titikDalamPolygon(lng, lat, geometry.coordinates);
    }
    if (geometry.type === "MultiPolygon") {
        return geometry.coordinates.some((poly) =>
            titikDalamPolygon(lng, lat, poly),
        );
    }
    return false;
}

/**
 * Menjalankan spatial join di memori tanpa memodifikasi fitur GeoJSON asli.
 * Menghasilkan peta ID -> hasil analisis spasial kecamatan & wilayah danau/kabupaten.
 */
export function bangunIndeksSpasial(
    titikFeatures,
    kecamatanGeojson,
    kabupatenGeojson,
) {
    const kecamatanPolygons = (kecamatanGeojson?.features || []).filter(
        (f) => f && f.geometry && teks(f.properties?.NAMOBJ),
    );
    const kabupatenPolygons = kabupatenGeojson?.features || [];
    const danauFeature = kabupatenPolygons.find(
        (f) => teks(f.properties?.NAMOBJ).toLowerCase() === "danau",
    );
    const minahasaFeature = kabupatenPolygons.find(
        (f) => teks(f.properties?.NAMOBJ).toLowerCase() === "minahasa",
    );

    const byId = new Map();
    const ringkasan = {
        total: 0,
        tersediaBatasKecamatan: kecamatanPolygons.length > 0,
        tersediaBatasKabupaten: kabupatenPolygons.length > 0,
        sesuai: 0,
        berbedaPoligon: 0,
        lintasKecamatan: 0,
        luarBatas: 0,
        dalamDanau: 0,
        kecamatanTerisiSpasial: new Set(),
        jumlahPerKecamatanSpasial: {},
    };

    kecamatanPolygons.forEach((f) => {
        ringkasan.jumlahPerKecamatanSpasial[teks(f.properties.NAMOBJ)] = 0;
    });

    titikFeatures.forEach((fitur, idx) => {
        const props = fitur.properties || {};
        const id = teks(props.ID) || `OBJ_${idx + 1}`;
        const coords = fitur.geometry?.coordinates || [];
        const lng = Number(coords[0]);
        const lat = Number(coords[1]);
        const kecamatanAtribut = teks(props.KECAMATAN);
        const adalahLintasKecamatan =
            kecamatanAtribut.toLowerCase() === "lintas kecamatan";

        let kecamatanSpasial = null;
        if (Number.isFinite(lng) && Number.isFinite(lat)) {
            const cocokKec = kecamatanPolygons.find((kf) =>
                titikDalamGeometri(lng, lat, kf.geometry),
            );
            if (cocokKec) {
                kecamatanSpasial = teks(cocokKec.properties.NAMOBJ);
            }
        }

        const dalamDanau =
            Boolean(danauFeature) &&
            Number.isFinite(lng) &&
            Number.isFinite(lat) &&
            titikDalamGeometri(lng, lat, danauFeature.geometry);

        const dalamKabupatenDaratan =
            Boolean(minahasaFeature) &&
            Number.isFinite(lng) &&
            Number.isFinite(lat) &&
            titikDalamGeometri(lng, lat, minahasaFeature.geometry);

        let statusSpasial = "belum_dievaluasi";
        let labelWilayahSpasial = kecamatanSpasial || "Di luar poligon kecamatan";

        if (adalahLintasKecamatan) {
            statusSpasial = "lintas_kecamatan";
            labelWilayahSpasial = dalamDanau
                ? "Danau Tondano (Lintas Kecamatan)"
                : "Lintas Kecamatan";
            ringkasan.lintasKecamatan += 1;
        } else if (!kecamatanPolygons.length) {
            statusSpasial = "batas_tidak_tersedia";
        } else if (!kecamatanSpasial) {
            statusSpasial = "luar_batas";
            ringkasan.luarBatas += 1;
        } else if (kecamatanSpasial === kecamatanAtribut) {
            statusSpasial = "sesuai";
            ringkasan.sesuai += 1;
        } else {
            statusSpasial = "berbeda_poligon";
            ringkasan.berbedaPoligon += 1;
        }

        if (dalamDanau) {
            ringkasan.dalamDanau += 1;
        }
        if (kecamatanSpasial) {
            ringkasan.kecamatanTerisiSpasial.add(kecamatanSpasial);
            ringkasan.jumlahPerKecamatanSpasial[kecamatanSpasial] =
                (ringkasan.jumlahPerKecamatanSpasial[kecamatanSpasial] || 0) + 1;
        }

        ringkasan.total += 1;

        byId.set(id, {
            id,
            kecamatanAtribut,
            kecamatanSpasial,
            labelWilayahSpasial,
            dalamDanau,
            dalamKabupatenDaratan,
            adalahLintasKecamatan,
            statusSpasial,
        });
    });

    return {
        byId,
        ringkasan: {
            ...ringkasan,
            kecamatanTerisiSpasialCount: ringkasan.kecamatanTerisiSpasial.size,
            kecamatanTotalPoligon: kecamatanPolygons.length,
        },
    };
}
