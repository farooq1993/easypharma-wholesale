from django.contrib.auth.decorators import login_required
from django.shortcuts import render, redirect
from django.contrib import messages
from django.db.models import Q

from wholesaleApp.models import NetworkDocument


@login_required
def network_document_list(request):
    """Show inter-firm documents for the currently selected firm."""
    tenant = getattr(request, "tenant", None)
    if not tenant:
        messages.error(request, "Please select a business firm before opening Network Transactions.")
        return redirect("home")

    direction = request.GET.get("direction", "outgoing").lower()
    if direction not in ("outgoing", "incoming", "all"):
        direction = "outgoing"

    base = NetworkDocument.unfiltered_objects.filter(\n        Q(tenant_id=tenant.id) | Q(destination_tenant_id=tenant.id)\n    ).select_related("tenant", "destination_tenant", "created_by")
    if direction == "incoming":
        documents = base.filter(destination_tenant_id=tenant.id)
    elif direction == "all":
        documents = base.filter(Q(tenant_id=tenant.id) | Q(destination_tenant_id=tenant.id))
    else:
        documents = base.filter(tenant_id=tenant.id)

    status = request.GET.get("status", "").upper()
    valid_statuses = {choice[0] for choice in NetworkDocument.STATUS_CHOICES}
    if status in valid_statuses:
        documents = documents.filter(status=status)

    search = request.GET.get("q", "").strip()
    if search:
        documents = documents.filter(
            Q(document_number__icontains=search)
            | Q(tenant__company_name__icontains=search)
            | Q(destination_tenant__company_name__icontains=search)
        )

    counts = {
        "outgoing": base.filter(tenant_id=tenant.id).count(),
        "incoming": base.filter(destination_tenant_id=tenant.id).count(),
        "pending": base.filter(destination_tenant_id=tenant.id, status="SENT").count(),
        "accepted": base.filter(tenant_id=tenant.id, status="ACCEPTED").count(),
    }
    return render(request, "network/document_list.html", {
        "documents": documents.order_by("-document_date", "-id"),
        "direction": direction,
        "status_filter": status,
        "search": search,
        "counts": counts,
        "page_title": "Network Transactions",
        "status_choices": NetworkDocument.STATUS_CHOICES,
    })
