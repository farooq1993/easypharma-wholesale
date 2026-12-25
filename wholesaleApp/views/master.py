from django.shortcuts import render, redirect, get_object_or_404
from django.views import View
from django.db.models import Sum, Count, Q, Avg
from django.utils import timezone
from django.contrib import messages
from django.contrib.auth.models import User
from datetime import datetime, timedelta
from decimal import Decimal
from collections import defaultdict
from wholesaleApp.models import (
    Tenant,
    ProductMaster,
    CustomerMaster,
    SalesInvoice,
    ProductBatch,
    AppGroupModule,
    AppFeature,
    UserFeaturePermission,
    CustomerPayment,
    PurchaseEntry
)
from django.contrib.auth.decorators import login_required
from wholesaleApp.views.security_helpers import seed_default_permissions, get_user_permissions_context

@login_required
def HomeView(request):
    """Dashboard view with LIVE calculation from new transaction database"""
    # Seed permissions dynamically
    seed_default_permissions()
    
    today = timezone.now().date()
    
    # ---------------- REAL LIVE METRICS ----------------
    total_products = ProductMaster.objects.filter(status=True, is_deleted=False).count()
    total_customers = CustomerMaster.objects.filter(status=True, is_deleted=False).count()
    total_orders = SalesInvoice.objects.count()
    total_revenue_val = SalesInvoice.objects.aggregate(total=Sum('net_amount'))['total'] or 0.00
    total_revenue = float(total_revenue_val)
    
    # Today's Snapshot
    todays_orders_count = SalesInvoice.objects.filter(invoice_date=today).count()
    todays_revenue_val = SalesInvoice.objects.filter(invoice_date=today).aggregate(total=Sum('net_amount'))['total'] or 0.00
    todays_revenue = float(todays_revenue_val)
    
    avg_order_value = float(todays_revenue / todays_orders_count) if todays_orders_count > 0 else 0.00
    out_of_stock_count = ProductBatch.objects.filter(quantity=0).values('product').distinct().count()
    
    # Order Status summary in 1 query instead of 3
    status_summary = SalesInvoice.objects.values('status').annotate(count=Count('id'))
    status_counts = {item['status']: item['count'] for item in status_summary}
    orders_by_status = {
        'Pending': status_counts.get('Pending', 0),
        'Completed': status_counts.get('Delivered', 0),
        'Cancelled': status_counts.get('Cancelled', 0),
    }
    
    # ---------------- LIVE AREA-WISE ORDERS ----------------
    # Query today's invoices
    today_invoices = SalesInvoice.objects.filter(invoice_date=today)
    area_map = {}
    
    for inv in today_invoices.select_related('customer__area', 'customer__subarea'):
        cust = inv.customer
        area_name = cust.area.city if (cust and cust.area) else "Other Area"
        subarea_name = cust.subarea.name if (cust and cust.subarea) else "Main Locality"
        key = (area_name, subarea_name)
        
        if key not in area_map:
            area_map[key] = {'total': 0, 'pending': 0, 'delivered': 0, 'cancelled': 0}
            
        area_map[key]['total'] += 1
        if inv.status == 'Pending':
            area_map[key]['pending'] += 1
        elif inv.status == 'Delivered':
            area_map[key]['delivered'] += 1
        elif inv.status == 'Cancelled':
            area_map[key]['cancelled'] += 1

    area_wise_orders = []
    for (area, subarea), stats in area_map.items():
        total = stats['total']
        delivered = stats['delivered']
        pending = stats['pending']
        cancelled = stats['cancelled']
        delivered_percent = (delivered / total * 100) if total > 0 else 0
        
        area_wise_orders.append({
            'area_name': f"{area} - {subarea}",
            'total_orders': total,
            'pending': pending,
            'delivered': delivered,
            'cancelled': cancelled,
            'delivered_percent': delivered_percent
        })

    # If no orders today, pre-fill with AreaMaster list for preview purposes
    if not area_wise_orders:
        all_areas = CustomerMaster.objects.filter(status=True, is_deleted=False).values('area__city', 'subarea__name').distinct()
        for item in all_areas[:5]:
            if item['area__city']:
                area_wise_orders.append({
                    'area_name': f"{item['area__city']} - {item['subarea__name'] or 'Main'}",
                    'total_orders': 0,
                    'pending': 0,
                    'delivered': 0,
                    'cancelled': 0,
                    'delivered_percent': 0.0
                })

    # ---------------- EXPIRY ALERTS ----------------
    expiring_soon = []
    # Find batches expiring in the next 180 days
    limit_date = today + timedelta(days=180)
    batches = ProductBatch.objects.filter(expiry_date__lte=limit_date, quantity__gt=0).select_related('product')[:5]
    for b in batches:
        days_left = (b.expiry_date - today).days
        expiring_soon.append({
            'product': {'name': b.product.name, 'sku': b.product.hsn_code or 'N/A'},
            'batch_number': b.batch_number,
            'stock_quantity': int(b.quantity) if b.quantity == int(b.quantity) else float(b.quantity),
            'expiry_date': b.expiry_date,
            'days_left': days_left
        })

    # ---------------- LOW STOCK ALERTS ----------------
    low_stock_batches = ProductBatch.objects.filter(quantity__lte=15, quantity__gt=0).select_related('product')[:5]
    low_stock_alerts = []
    for b in low_stock_batches:
        low_stock_alerts.append({
            'product_name': b.product.name,
            'batch_number': b.batch_number,
            'quantity': int(b.quantity) if b.quantity == int(b.quantity) else float(b.quantity)
        })

    # ---------------- CUSTOMER OUTSTANDING & CREDIT-DAY AGING ----------------
    # Calculate invoice-level dues from credit invoices less payments allocated to each invoice.
    credit_invoices = SalesInvoice.objects.filter(
        payment_type='Credit',
        status__in=['Pending', 'Delivered'],
        customer__isnull=False
    ).select_related('customer', 'customer__manage_detail').order_by('invoice_date', 'id')

    overdue_rows = []
    outstanding_by_customer = defaultdict(lambda: Decimal('0.00'))
    today_outstanding = Decimal('0.00')
    for inv in credit_invoices:
        paid = inv.payments.aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        due_amount = max(Decimal('0.00'), (inv.net_amount or Decimal('0.00')) - paid)
        if due_amount <= 0:
            continue
        customer = inv.customer
        outstanding_by_customer[customer.id] += due_amount
        today_outstanding += due_amount
        terms_days = customer.credit_days or 0
        try:
            if customer.manage_detail and customer.manage_detail.credit_days:
                terms_days = customer.manage_detail.credit_days
        except Exception:
            pass
        due_date = inv.invoice_date + timedelta(days=max(0, terms_days))
        overdue_days = max(0, (today - due_date).days)
        if overdue_days > 0:
            overdue_rows.append({
                'customer_name': customer.name,
                'city': customer.city,
                'invoice_number': inv.invoice_number,
                'invoice_date': inv.invoice_date,
                'due_date': due_date,
                'credit_days': terms_days,
                'overdue_days': overdue_days,
                'amount': float(due_amount),
            })

    overdue_rows.sort(key=lambda row: (row['overdue_days'], row['amount']), reverse=True)
    top_dues = overdue_rows[:10]
    total_outstanding = float(today_outstanding)
    customers_with_dues_count = len(outstanding_by_customer)

    # ---------------- AREA-WISE ORDER STATUS (LAST 30 DAYS) ----------------
    area_start_date = today - timedelta(days=29)
    area_invoice_qs = SalesInvoice.objects.filter(
        invoice_date__range=[area_start_date, today]
    ).select_related('customer__area', 'customer__subarea')
    area_map = {}
    for inv in area_invoice_qs:
        customer = inv.customer
        area_name = customer.area.city if customer and customer.area else "Unassigned Area"
        subarea_name = customer.subarea.name if customer and customer.subarea else ""
        key = (area_name, subarea_name)
        if key not in area_map:
            area_map[key] = {'total': 0, 'pending': 0, 'delivered': 0, 'cancelled': 0}
        area_map[key]['total'] += 1
        if inv.status == 'Pending':
            area_map[key]['pending'] += 1
        elif inv.status == 'Delivered':
            area_map[key]['delivered'] += 1
        elif inv.status == 'Cancelled':
            area_map[key]['cancelled'] += 1

    area_wise_orders = []
    for (area, subarea), stats in sorted(area_map.items(), key=lambda pair: pair[1]['total'], reverse=True):
        area_wise_orders.append({
            'area_name': f"{area} - {subarea}" if subarea else area,
            'total_orders': stats['total'],
            'pending': stats['pending'],
            'delivered': stats['delivered'],
            'cancelled': stats['cancelled'],
            'delivered_percent': (stats['delivered'] / stats['total'] * 100) if stats['total'] else 0,
        })

    # ---------------- LIVE CHART DATA & TRENDS ----------------
    # 1. Weekly Sales Trend in a single ORM query
    seven_days_ago = today - timedelta(days=6)
    weekly_sales_qs = SalesInvoice.objects.filter(
        invoice_date__range=[seven_days_ago, today]
    ).values('invoice_date').annotate(total=Sum('net_amount'))
    daily_sales_map = {row['invoice_date']: float(row['total']) for row in weekly_sales_qs}

    revenue_trend_labels = []
    revenue_trend_data = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        revenue_trend_labels.append(d.strftime('%a'))
        revenue_trend_data.append(daily_sales_map.get(d, 0.0))
        
    # 2. Monthly Company-wise Sales
    from wholesaleApp.models import SalesInvoiceItem
    first_day_of_month = today.replace(day=1)
    sales_items = SalesInvoiceItem.objects.filter(sales_invoice__invoice_date__gte=first_day_of_month)
    
    company_sales_map = {}
    for item in sales_items.select_related('product__company'):
        company = item.product.company
        company_name = company.name if company else "Other Pharma"
        if company_name not in company_sales_map:
            company_sales_map[company_name] = {'products': set(), 'units': 0, 'revenue': Decimal('0.00')}
        
        company_sales_map[company_name]['products'].add(item.product.id)
        company_sales_map[company_name]['units'] += item.quantity
        company_sales_map[company_name]['revenue'] += item.total_amount
        
    company_sales = []
    total_monthly_revenue = sum(stats['revenue'] for stats in company_sales_map.values()) or Decimal('1.00')
    for c_name, stats in company_sales_map.items():
        percent = (stats['revenue'] / total_monthly_revenue) * 100
        company_sales.append({
            'company__name': c_name,
            'products_sold': len(stats['products']),
            'units_sold': stats['units'],
            'revenue': float(stats['revenue']),
            'percent_of_total': float(percent)
        })
    company_sales.sort(key=lambda x: x['revenue'], reverse=True)
    
        
    company_sales_labels = [c['company__name'] for c in company_sales]
    company_sales_data = [c['revenue'] for c in company_sales]

    # 3. Area-wise chart lists
    area_names = [a['area_name'] for a in area_wise_orders]
    area_pending_data = [a['pending'] for a in area_wise_orders]
    area_delivered_data = [a['delivered'] for a in area_wise_orders]
    area_cancelled_data = [a['cancelled'] for a in area_wise_orders]

    # Recent Orders
    recent_orders = []
    latest_invoices = SalesInvoice.objects.all().select_related('customer')[:5]
    for inv in latest_invoices:
        recent_orders.append({
            'id': inv.id,
            'customer': {'pharmacy_name': inv.customer.name if inv.customer else (inv.patient_name or 'Walk-in Customer')},
            'order_date': inv.created_at,
            'total_amount': float(inv.net_amount),
            'status': inv.status
        })

    # ---------------- SMART PREDICTIVE FORECASTS (LOCAL ENGINE) ----------------
    earliest_first_day = (today.replace(day=1) - timedelta(days=5*30)).replace(day=1)
    
    # 1 single ORM query for historical 6 months sales
    past_invoices_qs = SalesInvoice.objects.filter(
        invoice_date__range=[earliest_first_day, today]
    ).values('invoice_date').annotate(total=Sum('net_amount'))
    
    month_ranges = []
    for m in range(5, -1, -1):
        f_day = (today.replace(day=1) - timedelta(days=m*30)).replace(day=1)
        if m > 0:
            l_day = (f_day + timedelta(days=32)).replace(day=1) - timedelta(days=1)
        else:
            l_day = today
        month_ranges.append((f_day, l_day))

    monthly_sales = [0.0] * len(month_ranges)
    for inv in past_invoices_qs:
        inv_d = inv['invoice_date']
        inv_amt = float(inv['total'] or 0.0)
        for idx, (f_day, l_day) in enumerate(month_ranges):
            if f_day <= inv_d <= l_day:
                monthly_sales[idx] += inv_amt
                break
        
    n = len(monthly_sales)
    x = list(range(n))
    y = monthly_sales
    sum_x = sum(x)
    sum_y = sum(y)
    sum_xx = sum(val**2 for val in x)
    sum_xy = sum(val_x * val_y for val_x, val_y in zip(x, y))
    
    denominator = (n * sum_xx - sum_x**2)
    if denominator != 0:
        slope = (n * sum_xy - sum_x * sum_y) / denominator
        intercept = (sum_y - slope * sum_x) / n
        sales_forecast = max(0.0, slope * n + intercept) if sum(1 for value in monthly_sales if value > 0) >= 3 else None
    else:
        sales_forecast = None

    outstanding_dues = total_outstanding
    last_30_days_start = today - timedelta(days=30)
    recent_collections_val = CustomerPayment.objects.filter(
        payment_date__range=[last_30_days_start, today]
    ).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
    recent_collections = float(recent_collections_val)
    
    # Do not invent a collection prediction when payment history is insufficient.
    dues_collection_forecast = None
    if outstanding_dues > 0 and recent_collections > 0:
        dues_collection_forecast = min(outstanding_dues, recent_collections / 3.0)

    from wholesaleApp.models import SalesInvoiceItem
    recent_sales_items = list(SalesInvoiceItem.objects.filter(
        sales_invoice__invoice_date__range=[last_30_days_start, today]
    ).values('product_id').annotate(qty_sold=Sum('quantity')))
    
    # Bulk aggregate stocks & purchase rates in 1 single ORM query to eliminate N+1
    recent_pids = [item['product_id'] for item in recent_sales_items]
    if recent_pids:
        batch_stocks = ProductBatch.objects.filter(
            product_id__in=recent_pids
        ).values('product_id').annotate(
            total_stock=Sum('quantity'),
            avg_purchase_rate=Avg('purchase_rate')
        )
        stock_map = {
            b['product_id']: (float(b['total_stock'] or 0), float(b['avg_purchase_rate'] or 50.00))
            for b in batch_stocks
        }
    else:
        stock_map = {}

    purchase_req_forecast = 0.0
    for item in recent_sales_items:
        p_id = item['product_id']
        qty_sold = float(item['qty_sold'])
        current_stock, p_rate = stock_map.get(p_id, (0.0, 50.00))
        # Suggested replenishment aims for ~45 days of cover from the last 30-day sales rate.
        target_stock = qty_sold * 1.5
        deficit = max(0.0, target_stock - current_stock)
        if deficit > 0:
            purchase_req_forecast += (deficit * p_rate)
            
    # Actual purchase activity for the current month.
    month_start = today.replace(day=1)
    purchase_month_total = float(PurchaseEntry.objects.filter(
        invoice_date__gte=month_start, invoice_date__lte=today
    ).aggregate(total=Sum("net_amount"))["total"] or 0)
    purchase_month_count = PurchaseEntry.objects.filter(
        invoice_date__gte=month_start, invoice_date__lte=today
    ).count()

    # ---------------- EXPIRY ALERTS (EXPIRED + NEAR EXPIRY < 90 DAYS) ----------------
    expiry_limit_date = today + timedelta(days=90)
    expiring_batches = ProductBatch.objects.filter(
        expiry_date__lte=expiry_limit_date,
        quantity__gt=0
    ).select_related('product').order_by('expiry_date')

    expired_batches = expiring_batches.filter(expiry_date__lt=today)
    upcoming_expiry_batches = expiring_batches.filter(expiry_date__gte=today)
    expiry_0_30 = upcoming_expiry_batches.filter(expiry_date__lte=today + timedelta(days=30))
    expiry_31_60 = upcoming_expiry_batches.filter(expiry_date__gt=today + timedelta(days=30), expiry_date__lte=today + timedelta(days=60))
    expiry_61_90 = upcoming_expiry_batches.filter(expiry_date__gt=today + timedelta(days=60), expiry_date__lte=expiry_limit_date)

    # Keep near-expiry stock visible even when many already-expired batches exist.
    # Show upcoming batches first, followed by expired batches.
    visible_expiry_batches = list(upcoming_expiry_batches.order_by('expiry_date')[:15])
    visible_expiry_batches += list(expired_batches.order_by('-expiry_date')[:max(0, 15 - len(visible_expiry_batches))])
    expiring_soon = []
    for b in visible_expiry_batches:
        days_left = (b.expiry_date - today).days
        expiring_soon.append({
            'product_name': b.product.name,
            'pack_size': b.product.pack_size,
            'batch_number': b.batch_number,
            'stock': int(b.quantity) if b.quantity == int(b.quantity) else float(b.quantity),
            'stock_value': float(b.mrp * b.quantity),
            'expiry_date': b.expiry_date,
            'days_left': days_left,
            'is_expired': days_left < 0,
            'mrp': float(b.mrp),
            'sale_rate': float(b.sale_rate)
        })
    expiring_soon_count = expiring_batches.count()
    near_expiry_stock_value = sum((b.mrp * b.quantity for b in upcoming_expiry_batches), Decimal("0.00"))
    expired_stock_value = sum((b.mrp * b.quantity for b in expired_batches), Decimal("0.00"))

    context = {
        'sales_forecast': sales_forecast,
        'dues_collection_forecast': dues_collection_forecast,
        'purchase_req_forecast': purchase_req_forecast if recent_sales_items else None,
        'purchase_month_total': purchase_month_total,
        'purchase_month_count': purchase_month_count,
        'near_expiry_stock_value': float(near_expiry_stock_value),
        'expired_stock_value': float(expired_stock_value),
        'expiry_0_30_count': expiry_0_30.count(),
        'expiry_31_60_count': expiry_31_60.count(),
        'expiry_61_90_count': expiry_61_90.count(),
        'sales_forecast_months': sum(1 for value in monthly_sales if value > 0),
        'total_products': total_products,
        'total_customers': total_customers,
        'total_orders': total_orders,
        'total_revenue': total_revenue,
        'todays_orders_count': todays_orders_count,
        'todays_orders_change': 0,
        'todays_revenue': todays_revenue,
        'todays_revenue_change': 0,
        'avg_order_value': avg_order_value,
        'out_of_stock_count': out_of_stock_count,
        'orders_by_status': orders_by_status,
        'area_wise_orders': area_wise_orders,
        'expiring_soon': expiring_soon,
        'expiring_soon_count': expiring_soon_count,
        'low_stock_alerts': low_stock_alerts,
        'total_outstanding': total_outstanding,
        'overdue_amount': sum(row['amount'] for row in overdue_rows),
        'customers_with_dues_count': customers_with_dues_count,
        'top_dues': top_dues,
        'company_sales': company_sales,
        'recent_orders': recent_orders,
        'revenue_trend_labels': revenue_trend_labels,
        'revenue_trend_data': revenue_trend_data,
        'company_sales_labels': company_sales_labels,
        'company_sales_data': company_sales_data,
        'area_names': area_names,
        'area_pending_data': area_pending_data,
        'area_delivered_data': area_delivered_data,
        'area_cancelled_data': area_cancelled_data,
        'user_perms': get_user_permissions_context(request.user)
    }
    
    return render(request, 'includes/home.html', context)


from wholesaleApp.views.security_helpers import (
    seed_default_permissions,
    get_user_permissions_context,
    apply_role_default_permissions,
    tenant_owner_required,
    ROLE_DEFAULT_PERMISSIONS
)

@tenant_owner_required
def user_permission_matrix(request):
    """View to show the dynamic user permissions matrix for Shop Owners and SaaS Super Admins."""
    seed_default_permissions()
    
    current_profile = getattr(request.user, 'profile', None)
    is_sa = request.user.is_superuser or (current_profile and current_profile.is_super_admin)

    if is_sa:
        users = User.objects.filter(is_superuser=False).select_related('profile__tenant')
    else:
        tenant = request.tenant or (current_profile.tenant if current_profile else None)
        if tenant:
            users = User.objects.filter(profile__tenant=tenant, is_superuser=False).select_related('profile__tenant')
        else:
            users = User.objects.none()

    modules = AppGroupModule.objects.filter(is_active=True).prefetch_related('features')
    
    # Pre-fetch user permissions: {user_id: {feature_codename: is_granted}}
    user_perms_dict = {}
    for u in users:
        user_perms_dict[u.id] = {}
        for p in UserFeaturePermission.objects.filter(user=u).select_related('feature'):
            user_perms_dict[u.id][p.feature.codename] = p.is_granted

    if request.method == "POST":
        user_id = request.POST.get("user_id")
        action = request.POST.get("action")
        target_user = get_object_or_404(User, id=user_id)
        
        # Verify access to target user
        if not is_sa:
            tenant = request.tenant or (current_profile.tenant if current_profile else None)
            if hasattr(target_user, 'profile') and target_user.profile.tenant != tenant:
                messages.error(request, "Access Denied: Cannot modify user outside your tenant firm.")
                return redirect('user_permission_matrix')

        if action == "apply_defaults":
            apply_role_default_permissions(target_user)
            messages.success(request, f"Default role permissions applied for user '{target_user.username}'.")
        else:
            # Custom selection saved
            UserFeaturePermission.objects.filter(user=target_user).update(is_granted=False)
            granted_features = request.POST.getlist("features")
            for codename in granted_features:
                feature = AppFeature.objects.filter(codename=codename, is_active=True).first()
                if feature:
                    perm, created = UserFeaturePermission.objects.get_or_create(user=target_user, feature=feature)
                    perm.is_granted = True
                    perm.save()
                    
            messages.success(request, f"Custom permissions updated successfully for user '{target_user.username}'.")
            
        return redirect('user_permission_matrix')

    context = {
        'users': users,
        'modules': modules,
        'user_perms_dict': user_perms_dict,
        'role_defaults': ROLE_DEFAULT_PERMISSIONS,
        'page_title': 'User Access & Permissions Matrix',
        'user_perms': get_user_permissions_context(request.user)
    }
    return render(request, 'master/permission_matrix.html', context)


def switch_tenant(request):
    """View to switch active tenant session for authorized users."""
    if not request.user.is_authenticated:
        return redirect('login')
        
    profile = getattr(request.user, 'profile', None)
    is_super = request.user.is_superuser or (profile and profile.is_super_admin)

    if request.method == 'POST':
        tenant_id = request.POST.get('tenant_id')
        if tenant_id:
            try:
                from django.db.models import Q
                if is_super:
                    tenant = Tenant.objects.get(id=tenant_id, is_active=True)
                else:
                    tenant = Tenant.objects.get(
                        Q(user=request.user) | Q(user_profiles__user=request.user),
                        id=tenant_id, 
                        is_active=True
                    )
                request.session['active_tenant_id'] = tenant.id
                if profile:
                    profile.tenant = tenant
                    profile.save()
                messages.success(request, f"Switched active firm to: {tenant.company_name}")
            except Tenant.DoesNotExist:
                messages.error(request, "Selected firm does not exist, is inactive, or access is not permitted.")
        else:
            # Fallback to user's primary owned or assigned tenant
            owned = Tenant.objects.filter(user=request.user, is_active=True).first()
            if owned:
                request.session['active_tenant_id'] = owned.id
                if profile:
                    profile.tenant = owned
                    profile.save()
                messages.success(request, f"Switched active firm to: {owned.company_name}")
            elif 'active_tenant_id' in request.session:
                del request.session['active_tenant_id']
                messages.info(request, "Switched firm view.")
            
    return redirect(request.META.get('HTTP_REFERER', 'home'))


def activity_log_list(request):
    """View to list all activity logs for the current tenant."""
    from wholesaleApp.models.logs import ActivityLog
    from wholesaleApp.views.security_helpers import get_user_permissions_context
    
    if not request.user.is_authenticated:
        return redirect('login')
        
    profile = getattr(request.user, 'profile', None)
    is_admin = request.user.is_superuser or (profile and (profile.role in ['Super Admin', 'Owner'] or profile.is_tenant_admin))
    if not is_admin:
        messages.error(request, "Access Denied: You do not have permission to view System Activity Logs.")
        return redirect('home')

    logs = ActivityLog.objects.all().select_related('user')
    
    # Optional search filtering
    action_filter = request.GET.get('action')
    model_filter = request.GET.get('model_name')
    if action_filter:
        logs = logs.filter(action=action_filter)
    if model_filter:
        logs = logs.filter(model_name__icontains=model_filter)
        
    context = {
        'logs': logs[:500], # Limit to last 500 logs for performance
        'page_title': 'System Activity Logs',
        'user_perms': get_user_permissions_context(request.user)
    }
    return render(request, 'master/activity_log_list.html', context)