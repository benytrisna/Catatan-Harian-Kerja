CATATAN KERJA HARIAN - FRONTEND SAJA

Struktur:
- index.html : struktur halaman web
- css/style.css : seluruh CSS/tampilan
- js/app.js : seluruh JavaScript/fungsi aplikasi
- assets/ : tempat file gambar/ikon pendukung

Perubahan:
- Ringkasan Beranda memiliki tanggal mulai dan tanggal akhir.
- Jumlah kegiatan dihitung berdasarkan tanggal kegiatan yang berada dalam rentang tersebut.
- Rentang awal otomatis dari tanggal 1 bulan berjalan sampai hari ini.
- Total catatan tetap menampilkan seluruh catatan.

Cara menggunakan:
1. Ekstrak folder ini.
2. Buka index.html menggunakan Chrome.

Penyimpanan:
Aplikasi menggunakan IndexedDB pada browser/perangkat yang membuka website.
Catatan dan lampiran foto/PDF disimpan di browser tersebut, bukan di server.
Data tidak otomatis tersinkron ke HP atau komputer lain.
Gunakan menu Backup secara berkala untuk menyimpan salinan data.
Jangan hapus data situs/browser sebelum membuat backup.

Catatan:
Perubahan hanya dilakukan pada ringkasan di Beranda. Menu, tampilan umum,
arsip, formulir, laporan, backup, dan fungsi lainnya dipertahankan.
