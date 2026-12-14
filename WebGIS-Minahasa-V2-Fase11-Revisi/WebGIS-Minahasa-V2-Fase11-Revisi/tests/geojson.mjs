import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { bangunIndeksSpasial } from "../js/core/spatial.js";

async function readCollection(file) {
    const collection = JSON.parse(await readFile(new URL("../data/" + file, import.meta.url), "utf8"));
    assert.equal(collection.type, "FeatureCollection", file);
    assert.ok(Array.isArray(collection.features), file);
    return collection;
}

function validatePosition(position, context) {
    assert.ok(Array.isArray(position) && position.length >= 2 && position.every(Number.isFinite), context);
    const [longitude, latitude] = position;
    assert.ok(Math.abs(longitude) <= 180 && Math.abs(latitude) <= 90, context);
}

function validatePolygons(collection) {
    const names = new Set();
    for (const feature of collection.features) {
        assert.equal(feature.type, "Feature");
        const name = feature.properties?.NAMOBJ?.trim();
        assert.ok(name && !names.has(name), "Nama wilayah kosong atau duplikat");
        names.add(name);
        const geometry = feature.geometry;
        assert.ok(["Polygon", "MultiPolygon"].includes(geometry?.type), name);
        const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
        assert.ok(Array.isArray(polygons) && polygons.length > 0, name);
        for (const polygon of polygons) {
            assert.ok(Array.isArray(polygon) && polygon.length > 0, name);
            for (const ring of polygon) {
                assert.ok(Array.isArray(ring) && ring.length >= 4, name);
                ring.forEach(position => validatePosition(position, name));
                assert.deepEqual(ring[0], ring.at(-1), name + " memiliki ring terbuka");
                assert.ok(new Set(ring.slice(0, -1).map(position => position.slice(0, 2).join(","))).size >= 3, name);
            }
        }
    }
    return names;
}

const [points, districts, regency] = await Promise.all([
    readCollection("sekolah_pariwisata.geojson"),
    readCollection("batas_kecamatan.geojson"),
    readCollection("batas_kabupaten.geojson"),
]);
const districtNames = validatePolygons(districts);
assert.equal(districtNames.size, 25);
assert.equal(validatePolygons(regency).size, 2);
assert.equal(points.features.length, 102);

const ids = new Set();
for (const feature of points.features) {
    assert.equal(feature.type, "Feature");
    const p = feature.properties;
    const id = p?.ID?.trim();
    assert.ok(id && !ids.has(id), "ID objek kosong atau duplikat");
    ids.add(id);
    assert.ok(p.NAMA_OBJ?.trim() && p.SUB_KAT?.trim(), id);
    assert.ok(["Sekolah", "Pariwisata"].includes(p.KATEGORI), id);
    assert.ok(districtNames.has(p.KECAMATAN) || p.KECAMATAN === "Lintas kecamatan", id);
    assert.equal(feature.geometry?.type, "Point", id);
    validatePosition(feature.geometry.coordinates, id);
    const [longitude, latitude] = feature.geometry.coordinates;
    assert.ok(Math.abs(longitude - p.LONGITUDE) < 0.000001, id + " longitude");
    assert.ok(Math.abs(latitude - p.LATITUDE) < 0.000001, id + " latitude");
}

const { ringkasan, byId } = bangunIndeksSpasial(points.features, districts, regency);
assert.equal(byId.size, points.features.length);
assert.equal(ringkasan.sesuai + ringkasan.berbedaPoligon + ringkasan.lintasKecamatan + ringkasan.luarBatas, points.features.length);
console.log("GeoJSON valid secara struktural. " + points.features.length + " objek dan " + districtNames.size + " kecamatan.");
console.log("Overlay: " + ringkasan.sesuai + " sesuai, " + ringkasan.berbedaPoligon + " perlu verifikasi, " + ringkasan.lintasKecamatan + " lintas kecamatan, " + ringkasan.luarBatas + " di luar batas.");
