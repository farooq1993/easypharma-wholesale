from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies = [("wholesaleApp", "0047_box_strip_inventory_conversion")]
    operations = [
        migrations.AddField(model_name="productmaster", name="strips_per_box", field=models.PositiveIntegerField(default=1, verbose_name="Strips per Box")),
    ]
