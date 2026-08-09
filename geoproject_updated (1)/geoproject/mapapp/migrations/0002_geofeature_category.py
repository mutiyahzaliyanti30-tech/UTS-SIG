from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('mapapp', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='geofeature',
            name='category',
            field=models.CharField(
                choices=[
                    ('musholla', 'Musholla / Masjid'),
                    ('rumah_sakit', 'Rumah Sakit'),
                    ('sekolah', 'Sekolah'),
                    ('kantor', 'Kantor'),
                    ('umum', 'Umum / Lainnya'),
                ],
                default='umum',
                max_length=20,
                verbose_name='Kategori',
            ),
        ),
    ]
