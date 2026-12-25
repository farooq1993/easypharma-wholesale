from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from wholesaleApp.models import CustomerMaster, ProductMaster, ProductBatch, SalesInvoice, SalesInvoiceItem, Tenant


class Command(BaseCommand):
    help = "Create clearly labelled demo sales invoices for dashboard preview. Does not change stock."

    def add_arguments(self, parser):
        parser.add_argument("--tenant-id", type=int, required=True, help="Tenant/Firm ID to receive demo records")
        parser.add_argument("--count", type=int, default=7, help="Number of demo invoices (1-30)")
        parser.add_argument("--prefix", default="DEMO-DASH", help="Invoice number prefix")

    @transaction.atomic
    def handle(self, *args, **options):
        tenant_id = options["tenant_id"]
        count = options["count"]
        prefix = options["prefix"].strip()

        if not 1 <= count <= 30:
            raise CommandError("--count must be between 1 and 30.")
        if not prefix or len(prefix) > 25:
            raise CommandError("--prefix must contain 1-25 characters.")

        tenant = Tenant.objects.filter(pk=tenant_id, is_active=True).first()
        if not tenant:
            raise CommandError(f"Active tenant ID {tenant_id} was not found.")

        customer = CustomerMaster.unfiltered_objects.filter(
            tenant=tenant, status=True, is_deleted=False
        ).order_by("id").first()
        product = ProductMaster.unfiltered_objects.filter(
            tenant=tenant, status=True, is_deleted=False
        ).order_by("id").first()
        if not customer:
            raise CommandError("No active customer found for this firm. Add a customer first.")
        if not product:
            raise CommandError("No active product found for this firm. Add a product first.")

        batch = ProductBatch.unfiltered_objects.filter(
            tenant=tenant, product=product, quantity__gt=0
        ).order_by("expiry_date").first()
        if not batch:
            raise CommandError(
                f"No positive-stock batch found for '{product.name}'. Add/import a batch first."
            )

        today = timezone.localdate()
        created = []
        for index in range(count):
            invoice_number = f"{prefix}-{today:%Y%m%d}-{index + 1:03d}"
            if SalesInvoice.unfiltered_objects.filter(invoice_number=invoice_number).exists():
                continue

            quantity = Decimal((index % 3) + 1)
            rate = Decimal(batch.sale_rate)
            gross = (quantity * rate).quantize(Decimal("0.01"))
            gst_rate = Decimal(product.gst_rate or 0)
            gst = (gross * gst_rate / Decimal("100")).quantize(Decimal("0.01"))
            net = gross + gst
            invoice_date = today - timedelta(days=(count - index - 1))

            invoice = SalesInvoice(
                tenant=tenant,
                invoice_number=invoice_number,
                customer=customer,
                invoice_date=invoice_date,
                gross_amount=gross,
                discount_amount=Decimal("0.00"),
                gst_amount=gst,
                cn_adjusted=Decimal("0.00"),
                net_amount=net,
                status="Delivered" if index % 3 else "Pending",
                payment_type="Credit" if index % 2 else "Cash",
                created_by=tenant.user,
                is_retail=False,
            )
            invoice.save()

            line = SalesInvoiceItem(
                tenant=tenant,
                sales_invoice=invoice,
                product=product,
                batch=batch,
                quantity=quantity,
                free_quantity=Decimal("0"),
                sale_rate=rate,
                discount_percentage=Decimal("0"),
                total_amount=gross,
                is_retail=False,
            )
            line.save()
            created.append(invoice_number)

        self.stdout.write(self.style.SUCCESS(
            f"Created {len(created)} demo invoice(s) for {tenant.company_name}."
        ))
        if created:
            self.stdout.write("Invoice numbers: " + ", ".join(created))
        self.stdout.write(self.style.WARNING(
            "Demo records are real database rows labelled with the DEMO prefix. "
            "They do not decrement stock. Delete these demo invoices after previewing."
        ))
