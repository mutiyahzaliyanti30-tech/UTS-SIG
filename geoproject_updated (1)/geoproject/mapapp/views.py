import json

from django.core.exceptions import ValidationError
from django.http import JsonResponse
from django.shortcuts import render, get_object_or_404
from django.views.decorators.http import require_http_methods

from .models import GeoFeature


def index(request):
    return render(request, 'mapapp/index.html')


def _serialize(feature):
    return {
        'id': feature.id,
        'name': feature.name,
        'feature_type': feature.feature_type,
        'category': feature.category,
        'coordinates': json.loads(feature.coordinates),
        'color': feature.color,
        'length_m': feature.length_m,
        'area_m2': feature.area_m2,
        'created_at': feature.created_at.isoformat(),
    }


@require_http_methods(['GET', 'POST'])
def api_features(request):
    if request.method == 'GET':
        features = GeoFeature.objects.all()
        return JsonResponse(
            {'results': [_serialize(f) for f in features]},
            status=200
        )

    try:
        payload = json.loads(request.body.decode('utf-8'))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse(
            {'error': 'Body harus JSON yang valid.'},
            status=400
        )

    name = (payload.get('name') or '').strip()
    feature_type = payload.get('feature_type')
    category = payload.get('category') or GeoFeature.CATEGORY_UMUM
    coordinates = payload.get('coordinates')
    color = payload.get('color') or '#4fa8d8'

    if not name:
        return JsonResponse(
            {'error': 'Label/nama wajib diisi.'},
            status=400
        )

    # Simpan sebagai string JSON karena field menggunakan TextField
    coordinates_json = json.dumps(coordinates)

    feature = GeoFeature(
        name=name,
        feature_type=feature_type,
        category=category,
        coordinates=coordinates_json,
        color=color,
    )

    try:
        feature.full_clean()
    except ValidationError as exc:
        return JsonResponse(
            {'error': '; '.join(exc.messages)},
            status=400
        )

    feature.save()

    return JsonResponse(
        _serialize(feature),
        status=201
    )


@require_http_methods(['DELETE', 'PATCH'])
def api_feature_detail(request, pk):
    feature = get_object_or_404(GeoFeature, pk=pk)

    if request.method == 'DELETE':
        feature.delete()
        return JsonResponse({'deleted': pk}, status=200)

    # PATCH: update field apa saja yang dikirim (name, feature_type,
    # category, coordinates, color). Field yang tidak dikirim tidak diubah.
    try:
        payload = json.loads(request.body.decode('utf-8'))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse(
            {'error': 'Body harus JSON yang valid.'},
            status=400
        )

    if 'name' in payload:
        name = (payload.get('name') or '').strip()
        if not name:
            return JsonResponse(
                {'error': 'Label/nama wajib diisi.'},
                status=400
            )
        feature.name = name

    if 'feature_type' in payload:
        feature.feature_type = payload.get('feature_type')

    if 'category' in payload:
        feature.category = payload.get('category') or GeoFeature.CATEGORY_UMUM

    if 'coordinates' in payload:
        feature.coordinates = json.dumps(payload.get('coordinates'))

    if 'color' in payload:
        feature.color = payload.get('color') or '#4fa8d8'

    try:
        feature.full_clean()
    except ValidationError as exc:
        return JsonResponse(
            {'error': '; '.join(exc.messages)},
            status=400
        )

    feature.save()
    return JsonResponse(_serialize(feature), status=200)