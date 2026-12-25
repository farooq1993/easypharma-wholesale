from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies = [("wholesaleApp", "0046_network_documents")]
    operations = [
        migrations.AddField(model_name="productmaster", name="strips_per_box", field=models.PositiveIntegerField(default=1, verbose_name="Strips per Box")),
        migrations.AddField(model_name="purchaseentryitem", name="purchase_unit", field=models.CharField(choices=[("BOX", "Box"), ("STRIP", "Strip")], default="STRIP", max_length=10)),
        migrations.AddField(model_name="purchaseentryitem", name="stock_quantity", field=models.DecimalField(decimal_places=4, default=0, max_digits=12, verbose_name="Stock Quantity (Strips)")),
        migrations.AddField(model_name="purchaseentryitem", name="purchase_rate_per_strip", field=models.DecimalField(decimal_places=4, default=0, max_digits=12, verbose_name="Normalized Purchase Rate per Strip")),
    ]
