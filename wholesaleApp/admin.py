from django.contrib import admin
from wholesaleApp.models.supplier import (SupplierMaster)
from wholesaleApp.models.customers import (AreaMaster, CustomerMaster, SubareaMaster)
from wholesaleApp.models.tenant import (Tenant, TenantEmailConfig)
from wholesaleApp.models.products import (CompanyMaster, MedicalRepresentative)

# Register your models here.

admin.site.register(SupplierMaster)
admin.site.register(AreaMaster)
admin.site.register(CustomerMaster)
admin.site.register(SubareaMaster)
admin.site.register(Tenant)
admin.site.register(TenantEmailConfig)
admin.site.register(CompanyMaster)
admin.site.register(MedicalRepresentative)


# Multi-firm network administration
from wholesaleApp.models import BusinessGroup, Godown, UserTenantAccess, TenantFeatureSetting

@admin.register(BusinessGroup)
class BusinessGroupAdmin(admin.ModelAdmin):
    list_display = ('name', 'code', 'owner', 'is_active')
    search_fields = ('name', 'code', 'owner__username')
    list_filter = ('is_active',)

@admin.register(Godown)
class GodownAdmin(admin.ModelAdmin):
    list_display = ('name', 'code', 'tenant', 'is_default', 'is_expiry_damage', 'is_active')
    list_filter = ('tenant', 'is_active', 'is_expiry_damage')
    search_fields = ('name', 'code', 'tenant__company_name')

@admin.register(UserTenantAccess)
class UserTenantAccessAdmin(admin.ModelAdmin):
    list_display = ('user', 'tenant', 'can_view_cost', 'can_view_margin', 'is_active')
    list_filter = ('tenant', 'is_active', 'can_view_cost', 'can_view_margin')
    search_fields = ('user__username', 'tenant__company_name')

@admin.register(TenantFeatureSetting)
class TenantFeatureSettingAdmin(admin.ModelAdmin):
    list_display = ('tenant', 'label', 'codename', 'is_enabled')
    list_filter = ('tenant', 'is_enabled')
    search_fields = ('label', 'codename', 'tenant__company_name')
