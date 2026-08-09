# 📍 Peta Geometri Jakarta — Django + Leaflet.js

Aplikasi web pemetaan interaktif (GIS) berbasis **Django** (backend) dan **Leaflet.js** (peta interaktif) untuk menggambar, mengelola, dan menganalisis data geografis berupa **Point**, **Polyline**, dan **Polygon** di wilayah Jakarta. Dibuat untuk memenuhi tugas UTS mata kuliah Sistem Informasi Geografis (SIG).

Semua data yang diinput lewat form otomatis tersimpan ke database (SQLite), langsung digambar di peta pakai Leaflet.js, dan bisa diedit/dihapus/diubah warnanya kapan saja tanpa reload halaman.

---

## ✨ Daftar Fitur Lengkap

### 1. Point dengan Kategori & Filter Checkbox
- Setiap **Point** (titik lokasi) wajib punya kategori: `Musholla/Masjid`, `Rumah Sakit`, `Sekolah`, `Kantor`, atau `Umum/Lainnya`.
- Panel **"Filter Kategori"** di sidebar berisi checkbox per kategori — matikan salah satu, maka semua Point dengan kategori itu otomatis hilang dari peta **dan** dari daftar data, tanpa reload halaman (murni JavaScript, real-time).
- Filter kategori **hanya berlaku untuk Point**. Polyline dan Polygon tidak punya konsep kategori, jadi mereka selalu tampil selama tipe geometrinya (`Point/Polyline/Polygon`) dicentang di panel "Tampilkan di Peta".

### 2. Polyline & Polygon
- **Polyline** (garis) — merepresentasikan jalan/rute. Minimal butuh **2 titik koordinat**, digambar berurutan sesuai urutan baris yang diinput.
- **Polygon** (area tertutup) — merepresentasikan kawasan/wilayah. Minimal butuh **3 titik koordinat**, otomatis tersambung balik ke titik pertama sehingga membentuk area tertutup.
- Input koordinat dilakukan manual lewat textarea di form, format **satu baris = satu titik** dengan pola `latitude,longitude` (dipisah koma, tanpa tanda kurung).

### 3. Kustomisasi Warna (Ubah Warna)
- Setiap objek — Point, Polyline, maupun Polygon — punya warna sendiri-sendiri yang bisa diatur bebas (color picker, tidak dibatasi palet tertentu).
- Warna bisa diatur di **2 tempat**:
  1. **Saat menambah data baru** — lewat color picker di form "Tambah Data".
  2. **Setelah data ada** — klik langsung objeknya di peta (muncul popup "Ubah Warna"), atau lewat color picker kecil di setiap item pada daftar sidebar.
- Perubahan warna langsung tersimpan ke database lewat request `PATCH`, jadi kalau halaman di-refresh warnanya tetap sama seperti terakhir diatur.

### 4. Perhitungan Otomatis: Panjang Polyline & Luas Polygon
- **Panjang Polyline** dihitung otomatis pakai **formula Haversine** (menghitung jarak antar 2 titik koordinat di permukaan bumi yang melengkung), dijumlahkan per segmen garis. Ditampilkan dalam **meter** atau **kilometer** tergantung besarnya.
- **Luas Polygon** dihitung otomatis pakai **formula Shoelace**, setelah koordinat lat/lng diproyeksikan dulu ke bidang datar (proyeksi ekuirektangular berbasis meter) supaya hasilnya akurat secara geografis. Ditampilkan dalam **m², hektar (ha), atau km²** tergantung besarnya.
- Hasil hitungan ini **tersimpan permanen di database** (kolom `length_m` untuk Polyline, `area_m2` untuk Polygon) — dihitung ulang otomatis oleh backend Django (Python) setiap kali data disimpan atau diedit, sehingga tidak hilang saat refresh dan tidak perlu dihitung manual ulang di sisi browser.
- Informasi ini muncul di **2 tempat**: label yang selalu tampil di atas objek peta (contoh: `Jalan Sudirman — 3.45 km`), dan di popup saat objek diklik langsung.

### 5. Edit Data (Update)
- Setiap item di daftar sidebar punya tombol **Edit**. Klik tombol ini akan mengisi ulang form "Tambah Data" dengan data yang sudah ada (nama, tipe geometri, kategori, koordinat, warna).
- Ubah field apa saja, lalu klik **"Simpan Perubahan"** — data ter-update di database dan otomatis digambar ulang di peta dengan bentuk/posisi/warna yang baru. Panjang/luasnya juga otomatis dihitung ulang.
- Tombol **"Batal Edit"** membatalkan proses edit tanpa menyimpan perubahan.

### 6. Hapus Data (Delete)
- Tombol **Hapus** di tiap item daftar akan menghapus data itu dari database, dari peta, dan dari daftar secara bersamaan.

### 7. Validasi Batas Koordinat (Latitude & Longitude)
Semua koordinat yang diinput — untuk Point, Polyline, maupun Polygon — divalidasi supaya tetap berada dalam wilayah Jakarta:

| Sumbu | Batas Minimum | Batas Maksimum |
|---|---|---|
| Latitude | -6.4 | -5.9 |
| Longitude | 106.6 | 107.1 |

Kalau ada satu saja titik koordinat yang berada di luar rentang ini (walau cuma 1 titik dari banyak titik Polyline/Polygon), sistem akan **menolak** menyimpan data dan menampilkan pesan error yang jelas kepada user.


## 🗺️ Validasi Format Geometri

| Tipe | Minimal Titik | Format Input |
|---|---|---|
| Point | 1 titik | `-6.200000,106.816666` |
| Polyline | 2 titik | 1 baris per titik, berurutan sesuai arah garis |
| Polygon | 3 titik | 1 baris per titik, berurutan mengelilingi area |

---

## 🛠️ Tech Stack

- **Backend**: Django (Python) — pure Django views (bukan Django REST Framework), response dalam format JSON.
- **Database**: SQLite (`db.sqlite3`), lewat Django ORM.
- **Frontend**: Leaflet.js (rendering peta), HTML/CSS/JavaScript vanilla (tanpa framework frontend tambahan).
- **Perhitungan geometri**: Python (`math` module) untuk hitung permanen di database, JavaScript untuk fallback/tampilan instan di browser.

---

## 📂 Struktur Project
geoproject/
├── manage.py
├── requirements.txt
├── db.sqlite3                      # Database (tidak ikut ter-upload, ada di .gitignore)
├── geoproject/
│   ├── settings.py                 # Konfigurasi Django
│   ├── urls.py                     # Routing utama
│   └── wsgi.py / asgi.py
├── mapapp/
│   ├── models.py                   # Model GeoFeature: tipe, kategori, koordinat,
│   │                                #   warna, panjang (length_m), luas (area_m2),
│   │                                #   validasi batas lat/lng
│   ├── views.py                    # API: GET/POST /api/features/,
│   │                                #   PATCH/DELETE /api/features//
│   ├── admin.py                    # Tampilan Django Admin
│   ├── urls.py                     # Routing khusus app mapapp
│   └── migrations/                 # Riwayat perubahan struktur database
│       ├── 0001_initial.py
│       ├── 0002_geofeature_category.py
│       ├── 0003_geofeature_color.py
│       └── 0004_geofeature_length_area.py
├── static/mapapp/
│   ├── js/map.js                   # Logika peta: render layer, filter, hitung
│   │                                #   jarak/luas, popup ubah warna, mode edit
│   └── css/style.css    
            # Styling tampilan
└── templates/mapapp/
└── index.html                  # Halaman utama
(sidebar form + peta)
---

## 🧬 Model Data (`GeoFeature`)

| Field | Tipe | Keterangan |
|---|---|---|
| `name` | CharField | Nama/label objek |
| `feature_type` | CharField | `point` / `polyline` / `polygon` |
| `category` | CharField | Kategori (khusus Point) |
| `coordinates` | TextField (JSON) | Koordinat, format `[lat, lng]` atau list of `[lat, lng]` |
| `color` | CharField | Kode warna hex, contoh `#4fa8d8` |
| `length_m` | FloatField | Panjang dalam meter (khusus Polyline), auto-calculated |
| `area_m2` | FloatField | Luas dalam meter persegi (khusus Polygon), auto-calculated |
| `created_at` | DateTimeField | Waktu data dibuat |

---

## 🔌 API Endpoint

| Method | URL | Fungsi |
|---|---|---|
| `GET` | `/api/features/` | Ambil semua data geometri |
| `POST` | `/api/features/` | Tambah data baru |
| `PATCH` | `/api/features/<id>/` | Update data (field apa saja: nama, tipe, kategori, koordinat, warna) |
| `DELETE` | `/api/features/<id>/` | Hapus data |

Semua response dalam format JSON, termasuk `length_m`/`area_m2` hasil hitungan otomatis.

---

## 🚀 Cara Menjalankan

```bash
# 1. Clone repository
git clone <url-repo-ini>
cd geoproject

# 2. (Opsional tapi disarankan) buat virtual environment
python -m venv venv
venv\Scripts\activate       # Windows
source venv/bin/activate    # Mac/Linux

# 3. Install Django
pip install -r requirements.txt

# 4. Siapkan database (wajib, termasuk kolom warna & panjang/luas)
python manage.py migrate

# 5. (Opsional) buat akun admin untuk lihat data di /admin/
python manage.py createsuperuser

# 6. Jalankan server
python manage.py runserver
Buka http://127.0.0.1:8000/ di browser.

📖 Cara Pakai
Isi Label/Nama data.
Pilih Tipe Geometri: Point, Polyline, atau Polygon.
Kalau Point, pilih Kategori-nya (field ini otomatis hilang untuk Polyline/Polygon).
Pilih Warna lewat color picker.
Isi Koordinat — satu baris = satu titik latitude,longitude:
Point: 1 baris saja.
Polyline: minimal 2 baris.
Polygon: minimal 3 baris.
Klik "Tambah ke Peta" — data langsung tersimpan ke database dan muncul di peta.
Untuk ubah warna, klik langsung objeknya di peta, atau pakai color picker di daftar sidebar.
Untuk edit data, klik tombol Edit di daftar sidebar, ubah field yang diinginkan, klik "Simpan Perubahan".
Untuk hapus data, klik tombol Hapus di daftar sidebar.
Gunakan panel "Filter Kategori" dan "Tampilkan di Peta" untuk menyaring data yang ditampilkan, tanpa reload halaman.
📐 Rumus yang Digunakan
Haversine Formula — menghitung jarak antar dua titik koordinat (lat, lng) di permukaan bumi yang melengkung, dipakai untuk menjumlahkan total panjang Polyline.
Shoelace Formula — menghitung luas suatu polygon dari titik-titik koordinatnya, setelah diproyeksikan ke bidang datar (meter) menggunakan proyeksi ekuirektangular sederhana berbasis rata-rata latitude area tersebut.
Kedua rumus ini diimplementasikan dua kali: di Python (mapapp/models.py, untuk hasil permanen yang tersimpan di database) dan di JavaScript (static/mapapp/js/map.js, sebagai fallback tampilan instan sebelum data tersimpan penuh).
