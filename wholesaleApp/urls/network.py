from django.urls import path
from wholesaleApp.views.network_views import network_document_list

urlpatterns = [
    path("network/transactions/", network_document_list, name="network_document_list"),
]
