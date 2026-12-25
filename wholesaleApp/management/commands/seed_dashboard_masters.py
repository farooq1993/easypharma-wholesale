from decimal import Decimal
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from wholesaleApp.models import (
    Tenant, AreaMaster, SubareaMaster, CustomerMaster, SupplierMaster,
    CompanyMaster, MedicalRepresentative, DrugMaster, ProductTypeMaster,
    TaxMaster, ScheduleMaster, ProductMaster, ProductBatch, Godown,
)


class Command(BaseCommand):
    help = "Create idempotent sample pharmacy master data and opening demo batches for dashboard testing."

    def add_arguments(self, parser):
        parser.add_argument("--tenant-id", type=int, required=True)
        parser.add_argument("--with-stock", action="store_true", help="Also create demo batches with sample quantities.")

    @transaction.atomic
    def handle(self, *args, **options):
        tenant = Tenant.objects.filter(pk=options["tenant_id"], is_active=True).first()
        if not tenant:
            raise CommandError("Active tenant not found. Check --tenant-id.")

        user = tenant.user
        created_counts = {}

        def save_count(label, obj, created):
            created_counts[label] = created_counts.get(label, 0) + int(created)

        area, made = AreaMaster.unfiltered_objects.get_or_create(
            tenant=tenant, code="DEMO-AREA",
            defaults={"city": tenant.city or "Nanded", "is_active": True},
        )
        save_count("Areas", area, made)
        subarea, made = SubareaMaster.unfiltered_objects.get_or_create(
            tenant=tenant, area=area, name="Demo Market",
            defaults={"is_active": True},
        )
        save_count("Subareas", subarea, made)

        customers = [
            ("Demo Medical & General Stores", "9000000101"),
            ("Demo Health Care Pharmacy", "9000000102"),
            ("Demo City Chemist", "9000000103"),
        ]
        for name, mobile in customers:
            obj, made = CustomerMaster.unfiltered_objects.get_or_create(
                tenant=tenant, mobile=mobile,
                defaults={
                    "name": name, "customer_type": "Retailer", "area": area,
                    "subarea": subarea, "city": tenant.city or "Nanded",
                    "state": "Maharashtra", "status": True, "is_deleted": False,
                    "opening_balance": Decimal("0"), "credit_limit": Decimal("50000"),
                    "credit_days": 15, "created_by": user,
                },
            )
            save_count("Customers", obj, made)

        suppliers = [
            ("Demo Pharma Distributors", "9000000201"),
            ("Demo Healthcare Agencies", "9000000202"),
        ]
        for name, mobile in suppliers:
            obj, made = SupplierMaster.unfiltered_objects.get_or_create(
                tenant=tenant, mobile=mobile,
                defaults={
                    "name": name, "city": tenant.city or "Nanded",
                    "state": "Maharashtra", "state_code": "27",
                    "status": True, "is_deleted": False,
                    "opening_balance": Decimal("0"), "credit_limit": Decimal("100000"),
                    "credit_days": 30, "created_by": user,
                },
            )
            save_count("Suppliers", obj, made)

        company_names = ["Demo Lifecare Laboratories", "Demo Wellness Remedies"]
        companies = []
        for name in company_names:
            obj, made = CompanyMaster.unfiltered_objects.get_or_create(
                tenant=tenant, name=name,
                defaults={"status": True, "is_deleted": False, "created_by": user},
            )
            companies.append(obj)
            save_count("Companies", obj, made)

        drug_names = [
            "Paracetamol 500 mg", "Cetirizine 10 mg", "Pantoprazole 40 mg",
            "Amoxicillin 500 mg", "Vitamin B-Complex",
        ]
        drugs = {}
        for name in drug_names:
            obj, made = DrugMaster.unfiltered_objects.get_or_create(
                tenant=tenant, name=name,
                defaults={"status": True, "is_deleted": False, "created_by": user},
            )
            drugs[name] = obj
            save_count("Drug compositions", obj, made)

        type_names = ["Tablet", "Capsule", "Syrup"]
        types = {}
        for name in type_names:
            obj, made = ProductTypeMaster.unfiltered_objects.get_or_create(
                tenant=tenant, name=name,
                defaults={"status": True, "is_deleted": False, "created_by": user},
            )
            types[name] = obj
            save_count("Product types", obj, made)

        tax_specs = [(5, "GST 5%"), (12, "GST 12%"), (18, "GST 18%")]
        taxes = {}
        for rate, name in tax_specs:
            obj, made = TaxMaster.unfiltered_objects.get_or_create(
                tenant=tenant, rate=Decimal(rate), name=name,
                defaults={
                    "cgst_rate": Decimal(rate) / 2, "sgst_rate": Decimal(rate) / 2,
                    "igst_rate": Decimal(rate), "is_default": rate == 12,
                    "status": True, "is_deleted": False, "description": "Demo tax slab",
                    "created_by": user,
                },
            )
            taxes[rate] = obj
            save_count("Tax slabs", obj, made)

        schedules = {}
        for name, code, rx in [
            ("OTC", "OTC", False), ("Schedule H", "H", True),
            ("Schedule H1", "H1", True), ("Schedule X", "X", True),
        ]:
            obj, made = ScheduleMaster.unfiltered_objects.get_or_create(
                tenant=tenant, name=name,
                defaults={
                    "code": code, "requires_prescription": rx,
                    "warning_text": "Demo master only. Verify applicable legal requirements before production use.",
                    "status": True, "is_deleted": False, "created_by": user,
                },
            )
            schedules[code] = obj
            save_count("Schedules", obj, made)

        mr, made = MedicalRepresentative.unfiltered_objects.get_or_create(
            tenant=tenant, name="Demo Medical Representative", company=companies[0],
            defaults={
                "phone": "9000000301", "monthly_target": Decimal("100000"),
                "commission_percentage": Decimal("0"), "status": True,
                "is_deleted": False, "created_by": user,
            },
        )
        save_count("Medical representatives", mr, made)

        product_specs = [
            ("DEMO-PARA-500", "Demo Paracetamol 500", "Paracetamol 500 mg", "Tablet", "10 Tablets", 10, 12, "OTC", Decimal("30"), Decimal("20"), Decimal("25")),
            ("DEMO-CET-10", "Demo Cetirizine 10", "Cetirizine 10 mg", "Tablet", "10 Tablets", 10, 12, "H", Decimal("45"), Decimal("30"), Decimal("38")),
            ("DEMO-PANTO-40", "Demo Pantoprazole 40", "Pantoprazole 40 mg", "Tablet", "10 Tablets", 10, 12, "H", Decimal("90"), Decimal("60"), Decimal("75")),
            ("DEMO-AMOX-500", "Demo Amoxicillin 500", "Amoxicillin 500 mg", "Capsule", "10 Capsules", 10, 12, "H", Decimal("120"), Decimal("85"), Decimal("100")),
            ("DEMO-VIT-B", "Demo Vitamin B Complex", "Vitamin B-Complex", "Capsule", "10 Capsules", 10, 5, "OTC", Decimal("60"), Decimal("40"), Decimal("50")),
        ]
        products = []
        for code, name, drug_name, form, pack, factor, gst, schedule_code, mrp, purchase, sale in product_specs:
            product, made = ProductMaster.unfiltered_objects.get_or_create(
                tenant=tenant, name=name,
                defaults={
                    "company": companies[0 if len(products) % 2 == 0 else 1],
                    "drug_composition": drugs[drug_name], "product_type": types[form],
                    "tax_slab": taxes[gst], "schedule": schedules[schedule_code],
                    "pack_size": pack, "units_per_strip": factor, "hsn_code": "30049099",
                    "gst_rate": Decimal(gst), "min_stock": 5,
                    "status": True, "is_deleted": False, "created_by": user,
                },
            )
            products.append((product, mrp, purchase, sale))
            save_count("Products", product, made)

        godown, made = Godown.unfiltered_objects.get_or_create(
            tenant=tenant, code="DEMO-MAIN",
            defaults={"name": "Demo Main Godown", "is_default": True, "is_active": True},
        )
        save_count("Godowns", godown, made)

        if options["with_stock"]:
            from datetime import date, timedelta
            for index, (product, mrp, purchase, sale) in enumerate(products):
                batch, made = ProductBatch.unfiltered_objects.get_or_create(
                    tenant=tenant, product=product, batch_number=f"DEMO-B{index + 1:03d}",
                    expiry_date=date.today() + timedelta(days=240 + index * 30),
                    mrp=mrp, purchase_rate=purchase, sale_rate=sale,
                    defaults={"wholesale_rate": sale, "rate_c": sale, "quantity": Decimal("100")},
                )
                save_count("Demo batches", batch, made)

        self.stdout.write(self.style.SUCCESS("Demo master data setup completed."))
        for label, count in created_counts.items():
            self.stdout.write(f"  {label}: {count} created")
        self.stdout.write(self.style.WARNING(
            "All records are labelled DEMO. Do not use these sample masters for real billing, GST filing, or dispensing."
        ))
