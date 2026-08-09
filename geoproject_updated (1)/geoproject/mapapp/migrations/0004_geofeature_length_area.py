from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('mapapp', '0003_geofeature_color'),
    ]

    operations = [
        migrations.AddField(
            model_name='geofeature',
            name='length_m',
            field=models.FloatField(
                blank=True,
                null=True,
                verbose_name='Panjang (meter)',
            ),
        ),
        migrations.AddField(
            model_name='geofeature',
            name='area_m2',
            field=models.FloatField(
                blank=True,
                null=True,
                verbose_name='Luas (meter persegi)',
            ),
        ),
    ]
