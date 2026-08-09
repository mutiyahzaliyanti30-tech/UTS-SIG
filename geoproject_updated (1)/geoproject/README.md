# Peta Geometri (Django + Leaflet)

Aplikasi peta sederhana: input data lewat form, tersimpan di database lewat
Django, ditampilkan di peta pakai Leaflet.js. Ada checkbox untuk
menampilkan/menyembunyikan tipe geometri (Point / Polyline / Polygon) — baik
di peta maupun di daftar data. Posisi Point/Polyline/Polygon selalu mengikuti
nilai latitude,longitude yang tersimpan, jadi tidak akan "berpindah sendiri".

## Cara menjalankan

```bash
# 1. Buat virtual environment (opsional tapi disarankan)
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate

# 2. Install dependency
pip install -r requirements.txt

# 3. Siapkan database
python manage.py migrate

# 4. (opsional) buat akun admin untuk lihat data di /admin/
python manage.py createsuperuser

# 5. Jalankan server
python manage.py runserver
```

Buka `http://127.0.0.1:8000/` di browser.

## Cara pakai

1. Isi **Label** (nama data), pilih **Tipe Geometri**.
2. Isi **Koordinat** — satu baris = `latitude,longitude`:
   - **Point**: cukup 1 baris. Contoh: `-6.200000,106.816666`
   - **Polyline**: minimal 2 baris (urut sesuai arah garis).
   - **Polygon**: minimal 3 baris (urut mengelilingi area).
3. Klik **Tambah ke Peta** — data langsung muncul di peta dan di daftar.
4. Centang/hilangkan centang **Point / Polyline / Polygon** di panel
   "Tampilkan di Peta" untuk menyaring apa yang tampil di peta *dan* di
   daftar data sekaligus, tanpa reload halaman.
5. Tombol **Hapus** di tiap item daftar akan menghapus data dari database,
   peta, dan daftar.

## Struktur singkat

- `mapapp/models.py` — model `GeoFeature` (nama, tipe, koordinat JSON).
- `mapapp/views.py` — halaman utama + API JSON (`GET/POST /api/features/`,
  `DELETE /api/features/<id>/`).
- `templates/mapapp/index.html` — layout halaman (sidebar + peta).
- `static/mapapp/js/map.js` — logika Leaflet: render layer per tipe,
  filter checkbox, form tambah data, hapus data.
- `static/mapapp/css/style.css` — styling.

Koordinat disimpan sebagai list `[lat, lng]` (untuk Point) atau list of
`[lat, lng]` (Polyline/Polygon) di kolom `coordinates` (JSONField), dan
dipakai langsung oleh Leaflet — jadi satu sumber data yang sama dipakai
untuk gambar di peta maupun teks di daftar.
