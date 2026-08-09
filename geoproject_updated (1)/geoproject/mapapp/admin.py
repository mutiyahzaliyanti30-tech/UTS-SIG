from django.contrib import admin
from .models import GeoFeature


@admin.register(GeoFeature)
class GeoFeatureAdmin(admin.ModelAdmin):
    list_display = ('name', 'feature_type', 'category', 'length_m', 'area_m2', 'created_at')
    list_filter = ('feature_type', 'category')
    search_fields = ('name',)
