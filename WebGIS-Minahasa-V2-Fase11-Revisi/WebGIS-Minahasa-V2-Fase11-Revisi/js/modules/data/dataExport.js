function unduh(isi, tipe, nama) {
    const url = URL.createObjectURL(new Blob([isi], { type: tipe }));
    const link = document.createElement("a");
    link.href = url;
    link.download = nama;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function selCsv(nilai) {
    let isi = String(nilai ?? "");
    // Cegah teks dari sumber data dijalankan sebagai rumus spreadsheet.
    if (typeof nilai === "string" && /^(?:\s*[=+@-]|[\t\r\n])/.test(isi)) {
        isi = "'" + isi;
    }
    return '"' + isi.replaceAll('"', '""') + '"';
}

export function unduhCsv(fitur, kolom) {
    const baris = [
        kolom.map(selCsv).join(","),
        ...fitur.map((f) => kolom.map((key) => selCsv(f.properties?.[key])).join(",")),
    ];
    unduh("\uFEFF" + baris.join("\r\n") + "\r\n", "text/csv;charset=utf-8", "minahasa-objek.csv");
}

export function unduhGeojson(fitur) {
    const koleksi = { type: "FeatureCollection", features: fitur };
    unduh(JSON.stringify(koleksi), "application/geo+json", "minahasa-objek.geojson");
}

export function unduhExcel(fitur, kolom) {
    const X = window.XLSX;
    if (!X) throw new Error('Pustaka Excel belum dimuat. Periksa koneksi internet.');
    const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([kolom, ...fitur.map(f => kolom.map(k => f.properties?.[k] ?? ''))]), 'Data Objek');
    const counts = new Map();
    for (const f of fitur) { const k = f.properties?.KECAMATAN || 'Tidak tercantum'; counts.set(k, (counts.get(k)||0)+1); }
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Kecamatan (atribut asli)', 'Jumlah objek'], ...counts, ['Total', fitur.length]]), 'Ringkasan Kecamatan');
    X.writeFile(wb, 'minahasa-objek.xlsx');
}

export async function petaLaporan(jenis, cetak) {
    if (!['gabungan','pendidikan','pariwisata'].includes(jenis)) return;
    const url = new URL(`assets/peta-tematik/${jenis}.png`, document.baseURI).href;
    if (cetak) {
        const w = window.open('', '_blank');
        if (!w) throw new Error('Izinkan pop-up untuk mencetak peta.');
        w.document.write('<title>Peta Minahasa</title><style>@page{size:A4 landscape;margin:10mm}body{text-align:center;font:16px sans-serif}img{max-width:100%;max-height:175mm;object-fit:contain}</style><h2>Peta tematik Kabupaten Minahasa — '+jenis+'</h2><img src="'+url+'">');
        w.document.close(); const img=w.document.querySelector('img'); const print=()=>{w.focus();w.print();}; if(img.complete && img.naturalWidth) print(); else img.onload=print; return;
    }
    const PDF = window.jspdf?.jsPDF;
    if (!PDF) throw new Error('Pustaka PDF belum dimuat. Periksa koneksi internet.');
    const img = new Image(); img.src=url; await img.decode();
    const pdf = new PDF({orientation:'landscape',unit:'mm',format:'a4'});
    pdf.setFontSize(15); pdf.text('Peta tematik Kabupaten Minahasa - '+jenis, 148.5, 12, {align:'center'});
    const scale=Math.min(277/img.naturalWidth,180/img.naturalHeight), w=img.naturalWidth*scale,h=img.naturalHeight*scale;
    pdf.addImage(img,'PNG',(297-w)/2,18,w,h); pdf.save('peta-minahasa-'+jenis+'.pdf');
}
