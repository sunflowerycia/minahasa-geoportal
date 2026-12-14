import { APP_CONFIG } from "../config/appConfig.js";
import { teks } from "../utils/dom.js";
import { unik, urut } from "../utils/format.js";
import { bangunIndeksSpasial } from "./spatial.js";

/**
 * Central Data Store (Singleton) untuk memuat dan mengelola seluruh dataset GeoJSON.
 * Data hanya dimuat sekali selama sesi aplikasi dan fitur asli tidak pernah dimodifikasi.
 */

const state = {
    status: "idle", // "idle" | "loading" | "ready" | "error"
    error: null,
    loadPromise: null,
    titikGeojson: null,
    kabupatenGeojson: null,
    kecamatanGeojson: null,
    titikFeatures: [],
    spatialById: new Map(),
    spatialSummary: null,
    warnings: [],
};

async function muatJson(url) {
    const respons = await fetch(url);
    if (!respons.ok) {
        throw new Error(`${url} (kode ${respons.status})`);
    }
    return respons.json();
}

export async function loadAllData() {
    if (state.status === "ready") {
        return getStoreSnapshot();
    }
    if (state.loadPromise) {
        return state.loadPromise;
    }

    state.status = "loading";
    state.error = null;
    state.warnings = [];

    state.loadPromise = Promise.allSettled([
        muatJson(APP_CONFIG.dataPaths.titik),
        muatJson(APP_CONFIG.dataPaths.kabupaten),
        muatJson(APP_CONFIG.dataPaths.kecamatan),
    ])
        .then((hasil) => {
            const [titik, kabupaten, kecamatan] = hasil;

            if (titik.status !== "fulfilled") {
                const err = new Error(
                    "Data objek tidak dapat dimuat. Jalankan halaman ini melalui HTTP server lokal atau GitHub Pages, " +
                        "dan pastikan file data/sekolah_pariwisata.geojson tersedia.",
                );
                err.cause = titik.reason;
                throw err;
            }

            state.titikGeojson = titik.value;
            state.titikFeatures = (titik.value.features || []).filter(
                (f) => f && f.geometry && f.geometry.type === "Point",
            );

            if (kabupaten.status === "fulfilled") {
                state.kabupatenGeojson = kabupaten.value;
            } else {
                state.kabupatenGeojson = null;
                state.warnings.push("Batas kabupaten tidak dimuat.");
                console.warn("Batas kabupaten tidak dimuat:", kabupaten.reason);
            }

            if (kecamatan.status === "fulfilled") {
                state.kecamatanGeojson = kecamatan.value;
            } else {
                state.kecamatanGeojson = null;
                state.warnings.push("Batas kecamatan tidak dimuat.");
                console.warn("Batas kecamatan tidak dimuat:", kecamatan.reason);
            }

            const indeksSpasial = bangunIndeksSpasial(
                state.titikFeatures,
                state.kecamatanGeojson,
                state.kabupatenGeojson,
            );
            state.spatialById = indeksSpasial.byId;
            state.spatialSummary = indeksSpasial.ringkasan;
            state.status = "ready";

            return getStoreSnapshot();
        })
        .catch((err) => {
            state.status = "error";
            state.error = err;
            state.loadPromise = null;
            throw err;
        });

    return state.loadPromise;
}

export function getStoreSnapshot() {
    return {
        status: state.status,
        error: state.error,
        warnings: state.warnings.slice(),
        titikGeojson: state.titikGeojson,
        kabupatenGeojson: state.kabupatenGeojson,
        kecamatanGeojson: state.kecamatanGeojson,
        titikFeatures: state.titikFeatures,
        spatialById: state.spatialById,
        spatialSummary: state.spatialSummary,
    };
}

export function getSpatialInfo(id) {
    return state.spatialById.get(teks(id)) || null;
}

export function getDatasetSummary() {
    const fitur = state.titikFeatures;
    const sekolah = fitur.filter(
        (f) => teks(f.properties?.KATEGORI) === "Sekolah",
    ).length;
    const pariwisata = fitur.filter(
        (f) => teks(f.properties?.KATEGORI) === "Pariwisata",
    ).length;

    const sumber = unik(fitur.map((f) => f.properties?.SUMBER));
    const tahun = urut(unik(fitur.map((f) => f.properties?.TAHUN)));
    const kecamatanAtribut = urut(
        unik(
            fitur
                .map((f) => teks(f.properties?.KECAMATAN))
                .filter((k) => k.toLowerCase() !== "lintas kecamatan"),
        ),
    );

    return {
        total: fitur.length,
        sekolah,
        pariwisata,
        sumber,
        tahun,
        kecamatanAtributCount: kecamatanAtribut.length,
        spatialSummary: state.spatialSummary,
    };
}
