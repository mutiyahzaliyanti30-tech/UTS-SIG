// ================== Util ==================
function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return decodeURIComponent(parts.pop().split(';').shift());
  return null;
}
const CSRF_TOKEN = getCookie('csrftoken');

// ================== Perhitungan geometri ==================
// Jarak antar 2 titik lat/lng pakai formula Haversine (satuan: meter)
function haversineMeters(a, b) {
  const R = 6371000; // radius bumi (meter)
  const toRad = (deg) => (deg * Math.PI) / 180;
  const [lat1, lng1] = a;
  const [lat2, lng2] = b;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Total panjang polyline = jumlah jarak tiap segmen berurutan
function polylineLengthMeters(coords) {
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    total += haversineMeters(coords[i], coords[i + 1]);
  }
  return total;
}

// Luas polygon: proyeksikan lat/lng ke bidang datar (meter) lalu pakai rumus Shoelace
function polygonAreaSqMeters(coords) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const latAvg = coords.reduce((sum, c) => sum + c[0], 0) / coords.length;

  const points = coords.map(([lat, lng]) => ({
    x: R * toRad(lng) * Math.cos(toRad(latAvg)),
    y: R * toRad(lat),
  }));

  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    area += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(area / 2);
}

function formatLength(meters) {
  if (meters < 1000) return `${meters.toFixed(1)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

function formatArea(sqMeters) {
  if (sqMeters < 10000) return `${sqMeters.toFixed(1)} m²`;
  if (sqMeters < 1000000) return `${(sqMeters / 10000).toFixed(2)} ha`;
  return `${(sqMeters / 1000000).toFixed(2)} km²`;
}

// Hasil ukur untuk 1 fitur: null kalau tipenya Point (tidak relevan).
// Diambil dari nilai yang sudah dihitung & disimpan server (length_m / area_m2),
// dengan fallback hitung di browser kalau field-nya kosong.
function measureFeature(feature) {
  if (feature.feature_type === 'polyline') {
    const meters = feature.length_m != null
      ? feature.length_m
      : polylineLengthMeters(feature.coordinates);
    return { label: 'Panjang', value: formatLength(meters) };
  }
  if (feature.feature_type === 'polygon') {
    const sqMeters = feature.area_m2 != null
      ? feature.area_m2
      : polygonAreaSqMeters(feature.coordinates);
    return { label: 'Luas', value: formatArea(sqMeters) };
  }
  return null;
}

const TYPE_COLOR = {
  point: '#4fa8d8',
  polyline: '#e0a83f',
  polygon: '#5fae7a',
};

const CATEGORY_COLOR = {
  musholla: '#5fae7a',
  rumah_sakit: '#c9564c',
  sekolah: '#4fa8d8',
  kantor: '#c9974c',
  umum: '#8496a3',
};

// ================== State ==================
let allFeatures = [];              // data mentah dari server
const layersById = new Map();      // id -> leaflet layer (belum tentu nempel di peta)

// ================== Peta ==================
const map = L.map('map').setView([-2.5, 118], 5); // pusat Indonesia
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors',
}).addTo(map);

// ================== Render layer di peta ==================
// Titik (point) diwarnai berdasarkan KATEGORI (musholla, rumah sakit, dst),
// sementara polyline/polygon tetap diwarnai berdasarkan tipe geometri.
function buildLayer(feature) {
  const color = feature.color || '#4fa8d8';
  let layer;

  if (feature.feature_type === 'point') {
    const [lat, lng] = feature.coordinates;
    layer = L.circleMarker([lat, lng], {
      radius: 7,
      color: color,
      fillColor: color,
      fillOpacity: 0.9,
      weight: 2,
    });
  } else if (feature.feature_type === 'polyline') {
    layer = L.polyline(feature.coordinates, { color: color, weight: 4 });
  } else if (feature.feature_type === 'polygon') {
    layer = L.polygon(feature.coordinates, {
      color: color,
      weight: 2,
      fillColor: color,
      fillOpacity: 0.25,
    });
  }

  const measure = measureFeature(feature);
  const tooltipText = measure
    ? `${feature.name} — ${measure.value}`
    : feature.name;

  layer.bindTooltip(tooltipText, {
    permanent: true,
    direction: 'top',
    className: 'feature-label',
  });

  // Popup "Ubah Warna" — muncul saat objeknya diklik langsung di peta
  layer.bindPopup(buildColorPopupHtml(feature));
  layer.on('popupopen', () => attachColorPopupHandler(layer, feature));

  return layer;
}

// HTML kecil untuk isi popup ubah warna + info ukuran
function buildColorPopupHtml(feature) {
  const measure = measureFeature(feature);
  const measureHtml = measure
    ? `<div class="popup-measure">${measure.label}: <strong>${measure.value}</strong></div>`
    : '';
  return `
    <div class="color-popup">
      <strong>${escapeHtml(feature.name)}</strong>
      ${measureHtml}
      <label>Ubah Warna
        <input type="color" class="popup-color-input" value="${feature.color || '#4fa8d8'}">
      </label>
    </div>`;
}

// Pasang event listener ke input warna di dalam popup yang baru saja dibuka
function attachColorPopupHandler(layer, feature) {
  const popupEl = layer.getPopup().getElement();
  if (!popupEl) return;
  const input = popupEl.querySelector('.popup-color-input');
  if (!input) return;

  input.addEventListener('input', async (e) => {
    const newColor = e.target.value;
    updateLayerColor(feature, newColor);

    // Sinkronkan juga color-picker di sidebar kalau item itu sedang tampil di daftar
    const sidebarPicker = document.querySelector(`.color-picker[data-id="${feature.id}"]`);
    if (sidebarPicker) sidebarPicker.value = newColor;

    try {
      const res = await fetch(`${API_DETAIL_BASE}${feature.id}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': CSRF_TOKEN,
        },
        body: JSON.stringify({ color: newColor }),
      });
      if (res.ok) {
        const data = await res.json();
        feature.color = data.color;
      }
    } catch (err) {
      // Warna tetap berubah secara lokal walau gagal simpan ke server
    }
  });
}

// Fitur dianggap "lolos filter" kalau tipe-nya DICENTANG dan kategorinya DICENTANG.
function passesFilter(feature) {
  if (!checkedTypes().includes(feature.feature_type)) return false;

  // Filter kategori cuma berlaku untuk Point; Polyline & Polygon selalu
  // tampil selama tipenya dicentang di "Tampilkan di Peta".
  if (feature.feature_type === 'point') {
    return checkedCategories().includes(feature.category);
  }
  return true;
}

function addFeatureToMap(feature) {
  const layer = buildLayer(feature);
  layersById.set(feature.id, layer);
  if (passesFilter(feature)) {
    layer.addTo(map);
  }
}

function removeFeatureFromMap(feature) {
  const layer = layersById.get(feature.id);
  if (layer) {
    map.removeLayer(layer);
    layersById.delete(feature.id);
  }
}

// Ganti warna layer yang sudah ada di peta tanpa menggambar ulang dari awal
function updateLayerColor(feature, newColor) {
  const layer = layersById.get(feature.id);
  if (!layer) return;

  if (feature.feature_type === 'point') {
    layer.setStyle({ color: newColor, fillColor: newColor });
  } else if (feature.feature_type === 'polyline') {
    layer.setStyle({ color: newColor });
  } else if (feature.feature_type === 'polygon') {
    layer.setStyle({ color: newColor, fillColor: newColor });
  }
}

// Cek ulang SEMUA fitur lalu tampilkan/sembunyikan sesuai checkbox saat ini.
function applyFilters() {
  allFeatures.forEach((feature) => {
    const layer = layersById.get(feature.id);
    if (!layer) return;
    const shouldShow = passesFilter(feature);
    const isOnMap = map.hasLayer(layer);
    if (shouldShow && !isOnMap) {
      layer.addTo(map);
    } else if (!shouldShow && isOnMap) {
      map.removeLayer(layer);
    }
  });
  renderList();
}

// ================== Checkbox filter tipe & kategori ==================
function checkedTypes() {
  return Array.from(document.querySelectorAll('.type-filter'))
    .filter((cb) => cb.checked)
    .map((cb) => cb.value);
}

function checkedCategories() {
  return Array.from(document.querySelectorAll('.category-filter'))
    .filter((cb) => cb.checked)
    .map((cb) => cb.value);
}

document.querySelectorAll('.type-filter, .category-filter').forEach((cb) => {
  cb.addEventListener('change', applyFilters);
});

// ================== Daftar data (sidebar) ==================
function formatCoords(feature) {
  if (feature.feature_type === 'point') {
    const [lat, lng] = feature.coordinates;
    return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  }
  return feature.coordinates
    .map(([lat, lng]) => `${lat.toFixed(6)}, ${lng.toFixed(6)}`)
    .join('  |  ');
}

const CATEGORY_LABEL = {
  musholla: 'Musholla / Masjid',
  rumah_sakit: 'Rumah Sakit',
  sekolah: 'Sekolah',
  kantor: 'Kantor',
  umum: 'Umum / Lainnya',
};

function renderList() {
  const visible = allFeatures.filter(passesFilter);
  const listEl = document.getElementById('feature-list');

  if (visible.length === 0) {
    listEl.innerHTML = '<li class="empty">Belum ada data untuk filter yang dicentang.</li>';
    return;
  }

  listEl.innerHTML = visible
    .map((f) => {
      const measure = measureFeature(f);
      const measureHtml = measure
        ? `<div class="measure-tag">${measure.label}: <strong>${measure.value}</strong></div>`
        : '';
      return `
      <li class="feature-item" data-type="${f.feature_type}" data-id="${f.id}">
        <div class="row-top">
          <span class="name"><span class="swatch cat-${f.category}"></span> ${escapeHtml(f.name)}</span>
          <input type="color" class="color-picker" data-id="${f.id}" value="${f.color || '#4fa8d8'}" title="Ubah warna">
          <button class="edit-btn" data-id="${f.id}">Edit</button>
          <button class="del-btn" data-id="${f.id}">Hapus</button>
        </div>
        <div class="type-tag">${f.feature_type}${f.feature_type === 'point' ? ' &middot; ' + (CATEGORY_LABEL[f.category] || f.category) : ''}</div>
        ${measureHtml}
        <div class="coords">${formatCoords(f)}</div>
      </li>`;
    })
    .join('');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Hapus data lewat tombol di daftar (event delegation)
document.getElementById('feature-list').addEventListener('click', async (e) => {
  if (!e.target.classList.contains('del-btn')) return;
  const id = e.target.getAttribute('data-id');
  const feature = allFeatures.find((f) => String(f.id) === String(id));
  if (!feature) return;

  const res = await fetch(`${API_DETAIL_BASE}${id}/`, {
    method: 'DELETE',
    headers: { 'X-CSRFToken': CSRF_TOKEN },
  });
  if (res.ok) {
    removeFeatureFromMap(feature);
    allFeatures = allFeatures.filter((f) => f.id !== feature.id);
    renderList();
  }
});

// Ubah warna lewat color picker di daftar (event delegation)
document.getElementById('feature-list').addEventListener('input', async (e) => {
  if (!e.target.classList.contains('color-picker')) return;
  const id = e.target.getAttribute('data-id');
  const feature = allFeatures.find((f) => String(f.id) === String(id));
  if (!feature) return;

  const newColor = e.target.value;

  // Update tampilan di peta langsung (biar terasa instan)
  updateLayerColor(feature, newColor);

  try {
    const res = await fetch(`${API_DETAIL_BASE}${id}/`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': CSRF_TOKEN,
      },
      body: JSON.stringify({ color: newColor }),
    });
    if (res.ok) {
      const data = await res.json();
      feature.color = data.color;
    }
  } catch (err) {
    // Kalau gagal simpan ke server, warna di peta tetap sudah berubah secara lokal
  }
});

// ================== Form tambah data ==================
const typeSelect = document.getElementById('f-type');
const hintEl = document.getElementById('f-hint');
const categoryField = document.getElementById('f-category-field');
const categorySelect = document.getElementById('f-category');

const HINTS = {
  point: 'Point hanya butuh 1 baris koordinat.',
  polyline: 'Polyline butuh minimal 2 baris koordinat (urut sesuai garis).',
  polygon: 'Polygon butuh minimal 3 baris koordinat (urut mengelilingi area).',
};

// Kategori cuma relevan untuk Point; disembunyikan & direset ke default
// saat tipenya Polyline atau Polygon.
function syncCategoryVisibility() {
  const isPoint = typeSelect.value === 'point';
  categoryField.style.display = isPoint ? '' : 'none';
  if (!isPoint) categorySelect.value = 'umum';
}

typeSelect.addEventListener('change', () => {
  hintEl.textContent = HINTS[typeSelect.value];
  syncCategoryVisibility();
});

syncCategoryVisibility();

function parseCoordsText(text, type) {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const pairs = lines.map((line) => {
    const parts = line.split(',').map((p) => parseFloat(p.trim()));
    if (parts.length !== 2 || parts.some((n) => Number.isNaN(n))) {
      throw new Error(`Baris "${line}" bukan format "latitude,longitude" yang valid.`);
    }
    return parts;
  });

  if (type === 'point') {
    if (pairs.length < 1) throw new Error('Point butuh 1 baris koordinat.');
    return pairs[0];
  }
  if (type === 'polyline' && pairs.length < 2) {
    throw new Error('Polyline butuh minimal 2 baris koordinat.');
  }
  if (type === 'polygon' && pairs.length < 3) {
    throw new Error('Polygon butuh minimal 3 baris koordinat.');
  }
  return pairs;
}

// ================== Mode Edit ==================
let editingId = null;
const submitBtn = document.getElementById('f-submit-btn');
const cancelBtn = document.getElementById('f-cancel-btn');

function formatCoordsForTextarea(feature) {
  const coords = feature.feature_type === 'point'
    ? [feature.coordinates]
    : feature.coordinates;
  return coords.map((c) => `${c[0]},${c[1]}`).join('\n');
}

function enterEditMode(feature) {
  editingId = feature.id;
  document.getElementById('f-name').value = feature.name;
  typeSelect.value = feature.feature_type;
  document.getElementById('f-category').value = feature.category;
  document.getElementById('f-color').value = feature.color || '#4fa8d8';
  document.getElementById('f-coords').value = formatCoordsForTextarea(feature);
  syncCategoryVisibility();
  hintEl.textContent = HINTS[feature.feature_type];
  submitBtn.textContent = 'Simpan Perubahan';
  cancelBtn.style.display = '';
  document.getElementById('f-name').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function exitEditMode() {
  editingId = null;
  submitBtn.textContent = 'Tambah ke Peta';
  cancelBtn.style.display = 'none';
  document.getElementById('feature-form').reset();
  syncCategoryVisibility();
  document.getElementById('f-error').textContent = '';
}

cancelBtn.addEventListener('click', exitEditMode);

// Klik tombol Edit di daftar (event delegation)
document.getElementById('feature-list').addEventListener('click', (e) => {
  if (!e.target.classList.contains('edit-btn')) return;
  const id = e.target.getAttribute('data-id');
  const feature = allFeatures.find((f) => String(f.id) === String(id));
  if (feature) enterEditMode(feature);
});

document.getElementById('feature-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById('f-error');
  errorEl.textContent = '';

  const name = document.getElementById('f-name').value.trim();
  const feature_type = typeSelect.value;
  const category = document.getElementById('f-category').value;
  const coordsText = document.getElementById('f-coords').value;
  const color = document.getElementById('f-color').value;

  let coordinates;
  try {
    coordinates = parseCoordsText(coordsText, feature_type);
  } catch (err) {
    errorEl.textContent = err.message;
    return;
  }

  const isEditing = editingId !== null;
  const url = isEditing ? `${API_DETAIL_BASE}${editingId}/` : API_LIST_URL;
  const method = isEditing ? 'PATCH' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': CSRF_TOKEN,
      },
      body: JSON.stringify({ name, feature_type, category, coordinates, color }),
    });
    const data = await res.json();
    if (!res.ok) {
      errorEl.textContent = data.error || 'Gagal menyimpan data.';
      return;
    }

    if (isEditing) {
      // Ganti layer lama di peta dengan yang baru (tipe/koordinat bisa berubah)
      const oldFeature = allFeatures.find((f) => f.id === data.id);
      if (oldFeature) removeFeatureFromMap(oldFeature);
      const idx = allFeatures.findIndex((f) => f.id === data.id);
      if (idx !== -1) allFeatures[idx] = data;
      addFeatureToMap(data);
      renderList();
      exitEditMode();
      return;
    }

    allFeatures.push(data);
    addFeatureToMap(data);
    renderList();
    e.target.reset();
    typeSelect.value = feature_type;
    document.getElementById('f-category').value = category;
    document.getElementById('f-color').value = color;
    syncCategoryVisibility();
    hintEl.textContent = HINTS[feature_type];
  } catch (err) {
    errorEl.textContent = 'Tidak bisa menghubungi server.';
  }
});

// ================== Load awal ==================
async function loadFeatures() {
  const res = await fetch(API_LIST_URL);
  const data = await res.json();
  allFeatures = data.results;
  allFeatures.forEach(addFeatureToMap);
  renderList();

  // Fokuskan peta ke data yang ada, jika ada
  const allLatLngs = [];
  allFeatures.forEach((f) => {
    if (f.feature_type === 'point') allLatLngs.push(f.coordinates);
    else f.coordinates.forEach((c) => allLatLngs.push(c));
  });
  if (allLatLngs.length > 0) {
    map.fitBounds(allLatLngs, { padding: [30, 30], maxZoom: 12 });
  }
}

loadFeatures();
