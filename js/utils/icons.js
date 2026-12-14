/**
 * Ikon SVG inline yang konsisten untuk seluruh antarmuka Minahasa GeoPortal (tanpa emoji).
 */

const SVG_BASE =
    'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

const ICONS = {
    link: `<svg ${SVG_BASE}><path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l2-2"/></svg>`,
    globe: `<svg ${SVG_BASE}><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>`,
    sun: `<svg ${SVG_BASE}><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>`,
    moon: `<svg ${SVG_BASE}><path d="M20.5 15a8.7 8.7 0 0 1-11.4-11.4A8.8 8.8 0 1 0 20.5 15Z"/><path d="M17 3v4m-2-2h4m2 3v2m-1-1h2"/></svg>`,
    mountain: `<svg ${SVG_BASE}><path d="m2 19 7-12 4 7 3-4 6 9Z"/><path d="m7 11 2 2 2-2"/></svg>`,
    landmark: `<svg ${SVG_BASE}><path d="m3 9 9-5 9 5M4 20h16M7 10v7m5-7v7m5-7v7"/></svg>`,
    history: `<svg ${SVG_BASE}><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>`,
    religion: `<svg ${SVG_BASE}><path d="M12 2v6m-3-3h6M5 21V12l7-5 7 5v9Z"/><path d="M10 21v-5h4v5"/></svg>`,
    food: `<svg ${SVG_BASE}><path d="M5 4v5a3 3 0 0 0 6 0V4M8 4v16m11 0V4c-4 2-4 7 0 8"/></svg>`,
    download: `<svg ${SVG_BASE}><path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/></svg>`,
    print: `<svg ${SVG_BASE}><path d="M6 8V3h12v5M6 17H3V9h18v8h-3"/><path d="M6 14h12v7H6Z"/></svg>`,
    map: `<svg ${SVG_BASE}><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>`,
    pin: `<svg ${SVG_BASE}><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>`,
    school: `<svg ${SVG_BASE}><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`,
    compass: `<svg ${SVG_BASE}><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
    layers: `<svg ${SVG_BASE}><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>`,
    chart: `<svg ${SVG_BASE}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
    analysis: `<svg ${SVG_BASE}><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/></svg>`,
    table: `<svg ${SVG_BASE}><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="9" y1="10" x2="9" y2="20"/></svg>`,
    arrowRight: `<svg ${SVG_BASE}><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
    database: `<svg ${SVG_BASE}><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`,
    info: `<svg ${SVG_BASE}><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    target: `<svg ${SVG_BASE}><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/></svg>`,
    fullscreen: `<svg ${SVG_BASE}><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
    exitFullscreen: `<svg ${SVG_BASE}><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
    homeExtent: `<svg ${SVG_BASE}><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>`,
    ruler: `<svg ${SVG_BASE}><path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4Z"/><path d="m7.5 10.5 2 2"/><path d="m10.5 7.5 2 2"/><path d="m13.5 4.5 2 2"/></svg>`,
    polygonArea: `<svg ${SVG_BASE}><polygon points="4 7 12 3 20 8 17 19 6 19"/><circle cx="4" cy="7" r="1.5"/><circle cx="12" cy="3" r="1.5"/><circle cx="20" cy="8" r="1.5"/><circle cx="17" cy="19" r="1.5"/><circle cx="6" cy="19" r="1.5"/></svg>`,
    trash: `<svg ${SVG_BASE}><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
    check: `<svg ${SVG_BASE}><polyline points="20 6 9 17 4 12"/></svg>`,
    sliders: `<svg ${SVG_BASE}><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
    external: `<svg ${SVG_BASE}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
};

export function icon(name, className = "icon") {
    const svg = ICONS[name] || ICONS.info;
    return `<span class="${className}" aria-hidden="true">${svg}</span>`;
}
