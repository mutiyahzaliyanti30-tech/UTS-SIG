from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('mapapp', '0002_geofeature_category'),
    ]

    operations = [
        migrations.AddField(
            model_name='geofeature',
            name='color',
            field=models.CharField(
                default='#4fa8d8',
                max_length=7,
                verbose_name='Warna',
            ),
        ),
    ]
