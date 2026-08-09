import json
import math
from django.db import models
from django.core.exceptions import ValidationError


class GeoFeature(models.Model):

    TYPE_POINT = 'point'
    TYPE_POLYLINE = 'polyline'
    TYPE_POLYGON = 'polygon'

    TYPE_CHOICES = [
        (TYPE_POINT, 'Point'),
        (TYPE_POLYLINE, 'Polyline'),
        (TYPE_POLYGON, 'Polygon'),
    ]

    CATEGORY_MUSHOLLA = 'musholla'
    CATEGORY_RUMAH_SAKIT = 'rumah_sakit'
    CATEGORY_SEKOLAH = 'sekolah'
    CATEGORY_KANTOR = 'kantor'
    CATEGORY_UMUM = 'umum'

    CATEGORY_CHOICES = [
        (CATEGORY_MUSHOLLA, 'Musholla / Masjid'),
        (CATEGORY_RUMAH_SAKIT, 'Rumah Sakit'),
        (CATEGORY_SEKOLAH, 'Sekolah'),
        (CATEGORY_KANTOR, 'Kantor'),
        (CATEGORY_UMUM, 'Umum / Lainnya'),
    ]

    name = models.CharField('Label', max_length=255)

    feature_type = models.CharField(
        'Tipe',
        max_length=10,
        choices=TYPE_CHOICES,
        default=TYPE_POINT
    )

    category = models.CharField(
        'Kategori',
        max_length=20,
        choices=CATEGORY_CHOICES,
        default=CATEGORY_UMUM
    )

    coordinates = models.TextField('Koordinat (JSON)')

    color = models.CharField('Warna', max_length=7, default='#4fa8d8')

    # Hasil hitung otomatis, diisi saat save() — tidak diinput manual oleh user
    length_m = models.FloatField('Panjang (meter)', null=True, blank=True)
    area_m2 = models.FloatField('Luas (meter persegi)', null=True, blank=True)

    # Batas maksimal & minimal koordinat khusus area Jakarta
    MIN_LAT = -6.4
    MAX_LAT = -5.9
    MIN_LNG = 106.6
    MAX_LNG = 107.1

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.name} ({self.get_feature_type_display()})'

    def get_coordinates(self):
        try:
            return json.loads(self.coordinates)
        except Exception:
            return []

    @staticmethod
    def _haversine_meters(a, b):
        """Jarak antar 2 titik [lat, lng] di permukaan bumi (meter)."""
        R = 6371000
        lat1, lng1 = math.radians(a[0]), math.radians(a[1])
        lat2, lng2 = math.radians(b[0]), math.radians(b[1])
        d_lat = lat2 - lat1
        d_lng = lng2 - lng1
        s = (
            math.sin(d_lat / 2) ** 2
            + math.cos(lat1) * math.cos(lat2) * math.sin(d_lng / 2) ** 2
        )
        return 2 * R * math.asin(math.sqrt(s))

    def _compute_length_m(self, coords):
        total = 0.0
        for i in range(len(coords) - 1):
            total += self._haversine_meters(coords[i], coords[i + 1])
        return total

    def _compute_area_m2(self, coords):
        """Luas polygon pakai rumus Shoelace, setelah diproyeksikan ke bidang datar (meter)."""
        R = 6371000
        lat_avg = sum(c[0] for c in coords) / len(coords)
        lat_avg_rad = math.radians(lat_avg)

        points = [
            (
                R * math.radians(lng) * math.cos(lat_avg_rad),
                R * math.radians(lat),
            )
            for lat, lng in coords
        ]

        area = 0.0
        n = len(points)
        for i in range(n):
            x1, y1 = points[i]
            x2, y2 = points[(i + 1) % n]
            area += x1 * y2 - x2 * y1
        return abs(area / 2)

    def _update_measurements(self):
        """Isi otomatis length_m / area_m2 sesuai tipe fitur. Dipanggil sebelum save()."""
        coords = self.get_coordinates()
        self.length_m = None
        self.area_m2 = None

        if self.feature_type == self.TYPE_POLYLINE and len(coords) >= 2:
            self.length_m = self._compute_length_m(coords)
        elif self.feature_type == self.TYPE_POLYGON and len(coords) >= 3:
            self.area_m2 = self._compute_area_m2(coords)

    def save(self, *args, **kwargs):
        self._update_measurements()
        super().save(*args, **kwargs)

    def clean(self):
        coords = self.get_coordinates()

        if not isinstance(coords, list) or len(coords) == 0:
            raise ValidationError("Koordinat tidak boleh kosong.")

        def is_latlng(pair):
            return (
                isinstance(pair, (list, tuple))
                and len(pair) == 2
                and all(isinstance(v, (int, float)) for v in pair)
            )

        def is_in_range(pair):
            lat, lng = pair
            return (
                self.MIN_LAT <= lat <= self.MAX_LAT
                and self.MIN_LNG <= lng <= self.MAX_LNG
            )

        if self.feature_type == self.TYPE_POINT:
            if not is_latlng(coords):
                raise ValidationError("Point harus berupa [lat, lng].")
            if not is_in_range(coords):
                raise ValidationError(
                    f"Koordinat harus dalam rentang latitude "
                    f"{self.MIN_LAT} s/d {self.MAX_LAT} dan longitude "
                    f"{self.MIN_LNG} s/d {self.MAX_LNG}."
                )

        elif self.feature_type == self.TYPE_POLYLINE:
            if len(coords) < 2 or not all(is_latlng(c) for c in coords):
                raise ValidationError("Polyline minimal 2 titik.")
            if not all(is_in_range(c) for c in coords):
                raise ValidationError(
                    f"Semua titik harus dalam rentang latitude "
                    f"{self.MIN_LAT} s/d {self.MAX_LAT} dan longitude "
                    f"{self.MIN_LNG} s/d {self.MAX_LNG}."
                )

        elif self.feature_type == self.TYPE_POLYGON:
            if len(coords) < 3 or not all(is_latlng(c) for c in coords):
                raise ValidationError("Polygon minimal 3 titik.")
            if not all(is_in_range(c) for c in coords):
                raise ValidationError(
                    f"Semua titik harus dalam rentang latitude "
                    f"{self.MIN_LAT} s/d {self.MAX_LAT} dan longitude "
                    f"{self.MIN_LNG} s/d {self.MAX_LNG}."
                )