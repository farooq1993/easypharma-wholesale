from django.db import models
from django.utils import timezone
from django.core.exceptions import ValidationError
from django.contrib.auth.models import User
import threading

# Thread-local storage for current tenant
_thread_locals = threading.local()

def get_current_tenant():
    """Retrieve the current active tenant from the thread-local context."""
    return getattr(_thread_locals, 'tenant', None)

def set_current_tenant(tenant):
    """Set the current active tenant in the thread-local context."""
    _thread_locals.tenant = tenant


class Tenant(models.Model):
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='tenants', verbose_name="Owner / Creator User")
    name = models.CharField(max_length=100, unique=True, verbose_name="Tenant Name")
    company_name = models.CharField(max_length=200, verbose_name="Company Name")
    address = models.TextField(blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, default="")
    state_code = models.CharField(max_length=2, blank=True, default="")
    phone = models.CharField(max_length=20, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    gstin = models.CharField(max_length=15, blank=True, null=True, verbose_name="GSTIN")
    gst_dealer_type = models.CharField(
        max_length=20,
        choices=(
            ('Regular', 'Registered (Regular)'),
            ('Composition', 'Registered (Composition Scheme)'),
            ('Unregistered', 'Unregistered'),
        ),
        default='Regular',
        verbose_name="GST Dealer Type"
    )
    dl_number = models.CharField(max_length=50, blank=True, null=True, verbose_name="Drug License Number")
    dl_expiry_date = models.DateField(blank=True, null=True, verbose_name="Drug License Expiry Date")
    
    business_group = models.ForeignKey('BusinessGroup', on_delete=models.PROTECT, null=True, blank=True, related_name='firms')
    entity_type = models.CharField(max_length=12, choices=(('Agency', 'Agency'), ('Store', 'Medical Store')), default='Agency')
    parent_tenant = models.ForeignKey('self', on_delete=models.PROTECT, null=True, blank=True, related_name='child_stores')
    is_active = models.BooleanField(default=True)
    tally_export_enabled = models.BooleanField(default=False, verbose_name="Tally Export Integration Enabled")
    business_mode = models.CharField(
        max_length=20,
        choices=(('Wholesale', 'Wholesale Only'), ('Dual', 'Retail + Wholesale (Dual Mode)')),
        default='Wholesale',
        verbose_name="Business Mode"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Tenant / Firm"
        verbose_name_plural = "Tenants / Firms"

    def __str__(self):
        return f"{self.name} ({self.company_name})"


class TenantManager(models.Manager):
    def get_queryset(self):
        tenant = get_current_tenant()
        qs = super().get_queryset()
        if tenant:
            return qs.filter(tenant=tenant)
        # Fail closed: never expose every tenant's rows when request context is absent.
        return qs.none()


class TenantModel(models.Model):
    tenant = models.ForeignKey(Tenant, on_delete=models.CASCADE, null=True, blank=True, related_name="%(class)s_records")
    
    objects = TenantManager()
    unfiltered_objects = models.Manager()

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if not self.tenant_id:
            tenant = get_current_tenant()
            if tenant:
                self.tenant = tenant
            else:
                raise ValidationError(
                    'Tenant context is required to create tenant-owned records. '
                    'For trusted migrations/background jobs, assign tenant explicitly.'
                )
        super().save(*args, **kwargs)


class TenantEmailConfig(models.Model):
    tenant = models.OneToOneField(Tenant, on_delete=models.CASCADE, related_name='email_config', verbose_name="Tenant / Firm")
    email_host = models.CharField(max_length=255, default='smtp.gmail.com', verbose_name="SMTP Host")
    email_port = models.IntegerField(default=587, verbose_name="SMTP Port")
    email_use_tls = models.BooleanField(default=True, verbose_name="Use TLS")
    email_use_ssl = models.BooleanField(default=False, verbose_name="Use SSL")
    email_host_user = models.EmailField(max_length=255, verbose_name="SMTP Username / Email")
    email_host_password = models.CharField(max_length=255, verbose_name="SMTP Password")
    default_from_email = models.CharField(max_length=255, blank=True, null=True, verbose_name="Default Sender Display Name/Email", help_text="e.g. 'Your Company <sales@yourcompany.com>'")
    is_active = models.BooleanField(default=True, verbose_name="Is Active")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Tenant Email Config"
        verbose_name_plural = "Tenant Email Configs"

    def __str__(self):
        return f"Email Config for {self.tenant.company_name}"


class BusinessGroup(models.Model):
    """Owner-level grouping for multiple agencies and medical stores."""
    owner = models.ForeignKey(User, on_delete=models.PROTECT, related_name='business_groups')
    name = models.CharField(max_length=200)
    code = models.SlugField(max_length=80, unique=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']
        verbose_name = 'Business Group'
        verbose_name_plural = 'Business Groups'

    def __str__(self):
        return self.name


class Godown(TenantModel):
    """Physical stock location belonging to one agency/store tenant."""
    name = models.CharField(max_length=120)
    code = models.CharField(max_length=40, blank=True)
    is_default = models.BooleanField(default=False)
    is_expiry_damage = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['name']
        constraints = [
            models.UniqueConstraint(fields=['tenant', 'code'], condition=~models.Q(code=''), name='uniq_godown_code_per_tenant')
        ]

    def __str__(self):
        return f'{self.tenant.company_name if self.tenant_id else "Unassigned"} - {self.name}'
