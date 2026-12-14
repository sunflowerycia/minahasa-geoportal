# Minahasa GeoPortal — Fase 12
Jalankan index.html melalui Live Server, bukan file://. Untuk GitHub Pages, unggah isi folder ini ke root repositori dan aktifkan Pages dari branch main/root. HTTPS diperlukan untuk geolocation pada situs publik.

## Rute jalan
Tekan Lokasi saya, pilih objek, lalu Hitung rute mobil di peta. Persetujuan diperlukan sebelum koordinat dikirim ke server demo OSRM. Rute menggunakan jaringan jalan OpenStreetMap; estimasi bukan lalu lintas real-time. Layanan demo tidak menjamin ketersediaan. Google Maps tetap tersedia sebagai alternatif. Hapus rute atau reset peta untuk membersihkan garis.

## Audit dan pengujian
- Jalankan `node tests/geojson.mjs` untuk memeriksa tiga berkas GeoJSON, termasuk ID unik, rentang koordinat, kecocokan kolom koordinat, bentuk dasar poligon, penutupan ring, dan ringkasan overlay. Pemeriksaan ini membaca data sumber dan tidak memverifikasi lokasi di lapangan.
- Kartu Statistik memfilter kategori tanpa mengubah pilihan kecamatan atau dasar wilayah. Baris nol tetap ditampilkan dengan keterangan cakupan penelitian.
- Data GeoJSON tidak diubah (102 objek). Foto asli belum tersedia; tidak menggunakan foto pengganti yang menyesatkan.
- Fase 12 menambahkan atlas beranimasi, simbol 13 subkategori, pratinjau citra Esri, tooltip grafik, ringkasan temuan, dan panel GIS serta ekspor yang responsif.
- Lima rute diperiksa di Edge melalui server lokal. Pengujian mencakup tema, pencarian dan detail Danau Tondano, citra Esri, basis wilayah statistik, tooltip, pengukuran jarak dan luas, kepadatan, buffer GIS, fasilitas terdekat, validasi spasial, filter tabel, tiga pratinjau ArcGIS, unduhan CSV/Excel/GeoJSON/PDF, serta pratinjau cetak.
- Pemeriksaan sintaks JavaScript dan tiga simulasi respons OSRM lulus. Hash SHA-256 ketiga GeoJSON identik dengan kondisi awal. Izin GPS dan rute OSRM nyata masih perlu diverifikasi.
- Publikasi belum dilakukan. Sumber resmi batas administrasi belum diketahui. Tidak ada klaim audit keamanan menyeluruh.
