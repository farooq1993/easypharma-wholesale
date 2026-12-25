from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from wholesaleApp.models import Tenant, ProductMaster, ProductBatch


class Command(BaseCommand):
    help = "Create clearly labelled demo batches with near-expiry dates for dashboard testing."

    def add_arguments(self, parser):
        parser.add_argument("--tenant-id", type=int, required=True)

    @transaction.atomic
    def handle(self, *args, **options):
        tenant = Tenant.objects.filter(pk=options["tenant_id"], is_active=True).first()
        if not tenant:
            raise CommandError("Active tenant not found.")

        products = ProductMaster.unfiltered_objects.filter(
            tenant=tenant, name__startswith="Demo "
        ).order_by("id")[:4]
        products = list(products)
        if not products:
            raise CommandError("No demo products found. Run seed_dashboard_masters first.")

        today = timezone.localdate()
        expiry_offsets = [20, 45, 75, -10]
        created = 0
        for index, product in enumerate(products):
            offset = expiry_offsets[index]
            expiry = today + timedelta(days=offset)
            batch_number = f"DEMO-EXP-{index + 1:03d}"
            mrp = Decimal("100.00") + Decimal(index * 25)
            purchase_rate = mrp * Decimal("0.65")
            sale_rate = mrp * Decimal("0.80")
            _, was_created = ProductBatch.unfiltered_objects.get_or_create(
                tenant=tenant,
                product=product,
                batch_number=batch_number,
                expiry_date=expiry,
                mrp=mrp,
                purchase_rate=purchase_rate,
                sale_rate=sale_rate,
                defaults={
                    "wholesale_rate": sale_rate,
                    "rate_c": sale_rate,
                    "quantity": Decimal("25"),
                },
            )
            created += int(was_created)

        self.stdout.write(self.style.SUCCESS(
            f"Created {created} demo expiry batch(es) for tenant {tenant.id}."
        ))
        self.stdout.write(self.style.WARNING(
            "These are synthetic demo batches, including one already expired batch. "
            "Do not use them for actual sale, transfer, dispensing or GST reporting."
        ))
