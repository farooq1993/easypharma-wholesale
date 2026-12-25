from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.utils import timezone

from wholesaleApp.models.tenant import TenantModel
from wholesaleApp.models.products import ProductMaster


class NetworkDocument(TenantModel):
    """Inter-firm dispatch document. Tenant is the sending firm."""
    TYPE_CHOICES = (("AGENCY_STORE", "Agency to Store"), ("AGENCY_AGENCY", "Agency to Agency"))
    STATUS_CHOICES = (
        ("DRAFT", "Draft"), ("SENT", "Sent"), ("ACCEPTED", "Accepted"),
        ("REJECTED", "Rejected"), ("CANCELLED", "Cancelled"),
    )

    document_number = models.CharField(max_length=40)
    document_type = models.CharField(max_length=20, choices=TYPE_CHOICES)
    destination_tenant = models.ForeignKey(
        "wholesaleApp.Tenant", on_delete=models.PROTECT,
        related_name="incoming_network_documents",
    )
    document_date = models.DateField(default=timezone.localdate)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default="DRAFT")
    gross_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    discount_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    gst_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    net_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    remarks = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="network_documents_created",
    )
    accepted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="network_documents_accepted",
    )
    accepted_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-document_date", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["tenant", "document_number"],
                name="uniq_network_doc_number_per_tenant",
            )
        ]
        indexes = [
            models.Index(
                fields=["destination_tenant", "status", "document_date"],
                name="network_inbox_status_idx",
            )
        ]

    def clean(self):
        super().clean()
        if not self.tenant_id or not self.destination_tenant_id:
            return
        if self.tenant_id == self.destination_tenant_id:
            raise ValidationError({"destination_tenant": "Source and destination firms must differ."})
        source_group = self.tenant.business_group_id
        if not source_group or source_group != self.destination_tenant.business_group_id:
            raise ValidationError({"destination_tenant": "Both firms must belong to the same business group."})
        if self.document_type == "AGENCY_STORE" and self.destination_tenant.entity_type != "Store":
            raise ValidationError({"destination_tenant": "Agency-to-Store documents must target a store."})
        if self.document_type == "AGENCY_AGENCY" and self.destination_tenant.entity_type != "Agency":
            raise ValidationError({"destination_tenant": "Agency-to-Agency documents must target an agency."})

    def __str__(self):
        return f"{self.document_number} → {self.destination_tenant.name} ({self.status})"


class NetworkDocumentItem(TenantModel):
    document = models.ForeignKey(NetworkDocument, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(ProductMaster, on_delete=models.PROTECT, related_name="network_document_items")
    batch_number = models.CharField(max_length=100)
    expiry_date = models.DateField()
    mrp = models.DecimalField(max_digits=12, decimal_places=2)
    purchase_rate = models.DecimalField(max_digits=12, decimal_places=2)
    sale_rate = models.DecimalField(max_digits=12, decimal_places=2)
    wholesale_rate = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    rate_c = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    quantity = models.DecimalField(max_digits=12, decimal_places=4)
    free_quantity = models.DecimalField(max_digits=12, decimal_places=4, default=0)
    discount_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    accepted_quantity = models.DecimalField(max_digits=12, decimal_places=4, null=True, blank=True)

    class Meta:
        ordering = ["id"]
        constraints = [
            models.CheckConstraint(condition=Q(quantity__gt=0), name="network_item_qty_positive")
        ]

    def clean(self):
        super().clean()
        if self.document_id and self.tenant_id and self.document.tenant_id != self.tenant_id:
            raise ValidationError("Network item and document must belong to the same source firm.")
        if self.product_id and self.tenant_id and self.product.tenant_id != self.tenant_id:
            raise ValidationError({"product": "Select a product belonging to the source firm."})

    def __str__(self):
        return f"{self.product.name} × {self.quantity}"
