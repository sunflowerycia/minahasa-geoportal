import { icon } from "../../utils/icons.js";

const EARTH_RADIUS_M = 6378137;

function toRad(deg) {
    return (deg * Math.PI) / 180;
}

/**
 * Menghitung jarak geodesik antar dua LatLng dalam meter (Haversine).
 */
function haversineDistance(a, b) {
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);

    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h =
        sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
    return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function totalPolylineMeters(latlngs) {
    let total = 0;
    for (let i = 1; i < latlngs.length; i++) {
        total += haversineDistance(latlngs[i - 1], latlngs[i]);
    }
    return total;
}

/**
 * Menghitung luas poligon geodesik pada bola WGS84 dalam meter persegi.
 */
function geodesicAreaSqMeters(latlngs) {
    if (latlngs.length < 3) {
        return 0;
    }
    let area = 0;
    for (let i = 0; i < latlngs.length; i++) {
        const p1 = latlngs[i];
        const p2 = latlngs[(i + 1) % latlngs.length];
        area +=
            toRad(p2.lng - p1.lng) *
            (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
    }
    return Math.abs((area * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

export function formatDistance(meters) {
    if (meters < 1000) {
        return `${Math.round(meters).toLocaleString("id-ID")} m`;
    }
    return `${(meters / 1000).toLocaleString("id-ID", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })} km`;
}

export function formatArea(sqMeters) {
    if (sqMeters < 10000) {
        return `${Math.round(sqMeters).toLocaleString("id-ID")} m²`;
    }
    if (sqMeters < 1000000) {
        return `${(sqMeters / 10000).toLocaleString("id-ID", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })} ha`;
    }
    return `${(sqMeters / 1000000).toLocaleString("id-ID", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })} km²`;
}

/**
 * Pengontrol alat ukur jarak dan luas berbasis Leaflet murni (tanpa plugin eksternal).
 */
export function createMeasureController({
    peta,
    mapElement,
    panelEl,
    onModeChange,
}) {
    const L = window.L;
    const layerGroup = L.layerGroup().addTo(peta);

    let mode = null; // null | "distance" | "area"
    let finished = false;
    let points = [];
    let hoverLatLng = null;

    let mainShape = null;
    let previewLine = null;
    const vertexMarkers = [];

    function clearLayers() {
        layerGroup.clearLayers();
        mainShape = null;
        previewLine = null;
        vertexMarkers.length = 0;
    }

    function renderGeometry() {
        clearLayers();
        if (!points.length) {
            return;
        }

        const color = mode === "area" ? "#0e7490" : "#0d3b4c";

        if (mode === "distance" && points.length >= 2) {
            mainShape = L.polyline(points, {
                color,
                weight: 3,
                dashArray: finished ? null : "6 4",
            }).addTo(layerGroup);
        } else if (mode === "area" && points.length >= 3) {
            mainShape = L.polygon(points, {
                color,
                weight: 2.5,
                fillColor: "#1491ad",
                fillOpacity: 0.22,
            }).addTo(layerGroup);
        } else if (mode === "area" && points.length === 2) {
            mainShape = L.polyline(points, {
                color,
                weight: 2.5,
                dashArray: "6 4",
            }).addTo(layerGroup);
        }

        if (!finished && hoverLatLng && points.length >= 1) {
            const previewPts =
                mode === "area" && points.length >= 2
                    ? [points[points.length - 1], hoverLatLng, points[0]]
                    : [points[points.length - 1], hoverLatLng];
            previewLine = L.polyline(previewPts, {
                color,
                weight: 2,
                opacity: 0.65,
                dashArray: "4 4",
                interactive: false,
            }).addTo(layerGroup);
        }

        points.forEach((pt) => {
            const m = L.circleMarker(pt, {
                radius: 4.5,
                color: "#0d3b4c",
                fillColor: "#ffffff",
                fillOpacity: 1,
                weight: 2,
                interactive: false,
            }).addTo(layerGroup);
            vertexMarkers.push(m);
        });
    }

    function updatePanel() {
        if (!mode) {
            panelEl.hidden = true;
            panelEl.innerHTML = "";
            return;
        }

        panelEl.hidden = false;
        const isArea = mode === "area";
        const title = isArea ? "Ukur Luas Wilayah" : "Ukur Jarak";

        let valueText = isArea ? "0 m²" : "0 m";
        let hintText = isArea
            ? "Klik minimal 3 titik di peta untuk membentuk area."
            : "Klik beberapa titik di peta untuk mengukur panjang jalur.";

        if (!isArea && points.length >= 2) {
            const previewPts =
                !finished && hoverLatLng ? [...points, hoverLatLng] : points;
            valueText = formatDistance(totalPolylineMeters(previewPts));
            hintText = finished
                ? `Total ${points.length} titik jalur diukur.`
                : "Klik titik berikutnya, atau klik Selesai.";
        } else if (isArea && points.length >= 3) {
            const areaM2 = geodesicAreaSqMeters(points);
            const perimM = totalPolylineMeters([...points, points[0]]);
            valueText = formatArea(areaM2);
            hintText = `Keliling: ${formatDistance(perimM)} (${points.length} titik).`;
        } else if (points.length === 1 && !finished && hoverLatLng && !isArea) {
            valueText = formatDistance(haversineDistance(points[0], hoverLatLng));
        }

        panelEl.innerHTML = `
            <div class="measure-panel__title">
                <span>${title}</span>
                <span>${points.length} titik</span>
            </div>
            <div class="measure-panel__result">${valueText}</div>
            <p class="measure-panel__hint">${hintText}</p>
            <div class="measure-panel__actions">
                ${
                    !finished &&
                    ((isArea && points.length >= 3) || (!isArea && points.length >= 2))
                        ? `<button type="button" class="measure-panel__btn measure-panel__btn--primary" data-measure-action="finish">${icon("check", "icon icon--sm")} Selesai</button>`
                        : ""
                }
                <button type="button" class="measure-panel__btn" data-measure-action="clear">${icon("trash", "icon icon--sm")} Hapus</button>
                <button type="button" class="measure-panel__btn" data-measure-action="close">Tutup</button>
            </div>
        `;
    }

    function handleMapClick(e) {
        if (!mode || finished) {
            return;
        }
        points.push(e.latlng);
        renderGeometry();
        updatePanel();
    }

    function handleMapMove(e) {
        if (!mode || finished || !points.length) {
            return;
        }
        hoverLatLng = e.latlng;
        renderGeometry();
        updatePanel();
    }

    function handleMapDblClick(e) {
        if (!mode || finished) {
            return;
        }
        L.DomEvent.stop(e);
        if (
            (mode === "distance" && points.length >= 2) ||
            (mode === "area" && points.length >= 3)
        ) {
            finished = true;
            hoverLatLng = null;
            renderGeometry();
            updatePanel();
        }
    }

    function setMode(nextMode) {
        const resolved = mode === nextMode ? null : nextMode;
        mode = resolved;
        finished = false;
        points = [];
        hoverLatLng = null;
        clearLayers();

        if (mode) {
            mapElement.classList.add("is-measuring");
            peta.doubleClickZoom.disable();
        } else {
            mapElement.classList.remove("is-measuring");
            peta.doubleClickZoom.enable();
        }

        updatePanel();
        if (typeof onModeChange === "function") {
            onModeChange(mode);
        }
    }

    function clearMeasurement() {
        finished = false;
        points = [];
        hoverLatLng = null;
        clearLayers();
        updatePanel();
    }

    panelEl.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-measure-action]");
        if (!btn) return;
        const action = btn.dataset.measureAction;
        if (action === "finish") {
            finished = true;
            hoverLatLng = null;
            renderGeometry();
            updatePanel();
        } else if (action === "clear") {
            clearMeasurement();
        } else if (action === "close") {
            setMode(null);
        }
    });

    peta.on("click", handleMapClick);
    peta.on("mousemove", handleMapMove);
    peta.on("dblclick", handleMapDblClick);

    function destroy() {
        peta.off("click", handleMapClick);
        peta.off("mousemove", handleMapMove);
        peta.off("dblclick", handleMapDblClick);
        peta.doubleClickZoom.enable();
        mapElement.classList.remove("is-measuring");
        clearLayers();
    }

    return {
        setMode,
        getMode: () => mode,
        isActive: () => Boolean(mode),
        destroy,
    };
}
