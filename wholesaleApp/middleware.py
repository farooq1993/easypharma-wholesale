from wholesaleApp.models.tenant import Tenant, set_current_tenant
from wholesaleApp.models.permissions import UserTenantAccess


class TenantMiddleware:
    """Resolve only tenants the authenticated user is explicitly allowed to access.

    A stale/forged session tenant id is ignored. Superusers may select any active
    tenant, but are not silently assigned the first tenant in the database.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    @staticmethod
    def _profile_tenant(user):
        try:
            return user.profile.tenant
        except Exception:
            return None

    def _user_can_access(self, user, tenant):
        if not tenant or not tenant.is_active:
            return False
        if user.is_superuser:
            return True
        if tenant.user_id == user.id:
            return True
        profile_tenant = self._profile_tenant(user)
        if profile_tenant and profile_tenant.pk == tenant.pk:
            return True
        if tenant.business_group_id and tenant.business_group.owner_id == user.id:
            return True
        return UserTenantAccess.objects.filter(
            user=user, tenant=tenant, is_active=True
        ).exists()

    def __call__(self, request):
        tenant = None
        user = getattr(request, 'user', None)
        if user and user.is_authenticated:
            selected_id = request.session.get('active_tenant_id')
            if selected_id:
                candidate = Tenant.objects.filter(pk=selected_id, is_active=True).select_related('business_group').first()
                if candidate and self._user_can_access(user, candidate):
                    tenant = candidate
                else:
                    request.session.pop('active_tenant_id', None)

            if tenant is None:
                profile_tenant = self._profile_tenant(user)
                if profile_tenant and self._user_can_access(user, profile_tenant):
                    tenant = profile_tenant

            if tenant is None:
                tenant = Tenant.objects.filter(user=user, is_active=True).order_by('id').first()

            if tenant is None and not user.is_superuser:
                assigned = UserTenantAccess.objects.filter(
                    user=user, is_active=True, tenant__is_active=True
                ).select_related('tenant').order_by('tenant_id').first()
                if assigned:
                    tenant = assigned.tenant

            if tenant:
                request.session['active_tenant_id'] = tenant.pk

        set_current_tenant(tenant)
        request.tenant = tenant
        try:
            return self.get_response(request)
        finally:
            set_current_tenant(None)
