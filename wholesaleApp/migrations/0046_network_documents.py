import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("wholesaleApp", "0045_alter_godown_tenant"),
    ]

    operations = [
        migrations.CreateModel(
            name="NetworkDocument",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("document_number", models.CharField(max_length=40)),
                ("document_type", models.CharField(choices=[("AGENCY_STORE", "Agency to Store"), ("AGENCY_AGENCY", "Agency to Agency")], max_length=20)),
                ("document_date", models.DateField(default=django.utils.timezone.localdate)),
                ("status", models.CharField(choices=[("DRAFT", "Draft"), ("SENT", "Sent"), ("ACCEPTED", "Accepted"), ("REJECTED", "Rejected"), ("CANCELLED", "Cancelled")], default="DRAFT", max_length=12)),
                ("gross_amount", models.DecimalField(decimal_places=2, default=0, max_digits=14)),
                ("discount_amount", models.DecimalField(decimal_places=2, default=0, max_digits=14)),
                ("gst_amount", models.DecimalField(decimal_places=2, default=0, max_digits=14)),
                ("net_amount", models.DecimalField(decimal_places=2, default=0, max_digits=14)),
                ("remarks", models.TextField(blank=True, default="")),
                ("accepted_at", models.DateTimeField(blank=True, null=True)),
                ("rejection_reason", models.TextField(blank=True, default="")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("accepted_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="network_documents_accepted", to=settings.AUTH_USER_MODEL)),
                ("created_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="network_documents_created", to=settings.AUTH_USER_MODEL)),
                ("destination_tenant", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="incoming_network_documents", to="wholesaleApp.tenant")),
                ("tenant", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="%(class)s_records", to="wholesaleApp.tenant")),
            ],
            options={"ordering": ["-document_date", "-id"]},
        ),
        migrations.AddConstraint(
            model_name="networkdocument",
            constraint=models.UniqueConstraint(fields=("tenant", "document_number"), name="uniq_network_doc_number_per_tenant"),
        ),
        migrations.AddIndex(
            model_name="networkdocument",
            index=models.Index(fields=["destination_tenant", "status", "document_date"], name="network_inbox_status_idx"),
        ),
        migrations.CreateModel(
            name="NetworkDocumentItem",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("batch_number", models.CharField(max_length=100)),
                ("expiry_date", models.DateField()),
                ("mrp", models.DecimalField(decimal_places=2, max_digits=12)),
                ("purchase_rate", models.DecimalField(decimal_places=2, max_digits=12)),
                ("sale_rate", models.DecimalField(decimal_places=2, max_digits=12)),
                ("wholesale_rate", models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ("rate_c", models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ("quantity", models.DecimalField(decimal_places=4, max_digits=12)),
                ("free_quantity", models.DecimalField(decimal_places=4, default=0, max_digits=12)),
                ("discount_percentage", models.DecimalField(decimal_places=2, default=0, max_digits=5)),
                ("gst_rate", models.DecimalField(decimal_places=2, default=0, max_digits=5)),
                ("total_amount", models.DecimalField(decimal_places=2, default=0, max_digits=14)),
                ("accepted_quantity", models.DecimalField(blank=True, decimal_places=4, max_digits=12, null=True)),
                ("document", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="items", to="wholesaleApp.networkdocument")),
                ("product", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="network_document_items", to="wholesaleApp.productmaster")),
                ("tenant", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="%(class)s_records", to="wholesaleApp.tenant")),
            ],
            options={"ordering": ["id"]},
        ),
        migrations.AddConstraint(
            model_name="networkdocumentitem",
            constraint=models.CheckConstraint(condition=models.Q(("quantity__gt", 0)), name="network_item_qty_positive"),
        ),
    ]
