/* Sales Invoice - Customer edit modal */
(function () {
    "use strict";

    const byId = (id) => document.getElementById(id);
    const modalElement = byId("editCustomerModal");
    if (!modalElement) return;

    const editUrl = (customerId) =>
        modalElement.dataset.editUrlTemplate.replace(/0\/$/, String(customerId) + "/");

    function showError(message) {
        const box = byId("editCustomerModalError");
        box.textContent = message;
        box.classList.remove("d-none");
    }

    function clearError() {
        const box = byId("editCustomerModalError");
        box.textContent = "";
        box.classList.add("d-none");
    }

    function filterSubareas() {
        const areaId = byId("editCustArea").value;
        const select = byId("editCustSubarea");
        Array.from(select.options).forEach((option, index) => {
            if (index > 0) option.hidden = option.dataset.areaId !== areaId;
        });
        if (select.selectedOptions[0]?.hidden) select.value = "";
    }

    window.openEditCustomerModal = function () {
        const customerId = byId("customerSelect").value;
        if (!customerId) return;

        clearError();
        fetch(editUrl(customerId), {
            headers: { "X-Requested-With": "XMLHttpRequest" }
        })
            .then(async (response) => {
                const data = await response.json();
                if (!response.ok || data.status !== "success") {
                    throw new Error(data.message || "Unable to load customer details.");
                }
                return data.customer;
            })
            .then((customer) => {
                const fields = {
                    editCustomerId: "id", editCustName: "name",
                    editCustType: "customer_type", editCustMobile: "mobile",
                    editCustAltMobile: "alternate_mobile", editCustEmail: "email",
                    editCustGstin: "gstin", editCustDl1: "dl_number_1",
                    editCustDl2: "dl_number_2", editCustDl3: "dl_number_3",
                    editCustArea: "area", editCustSubarea: "subarea",
                    editCustCity: "city", editCustAddress: "address",
                    editCustState: "state", editCustPincode: "pincode",
                    editCustOpening: "opening_balance",
                    editCustCreditLimit: "credit_limit",
                    editCustCreditDays: "credit_days"
                };

                Object.entries(fields).forEach(([elementId, key]) => {
                    byId(elementId).value = customer[key] ?? "";
                });
                filterSubareas();
                byId("editCustSubarea").value = customer.subarea || "";
                bootstrap.Modal.getOrCreateInstance(modalElement).show();
            })
            .catch((error) => {
                showError(error.message || "Unable to load customer details. Please try again.");
                bootstrap.Modal.getOrCreateInstance(modalElement).show();
            });
    };

    byId("editCustArea").addEventListener("change", function () {
        filterSubareas();
        const city = this.selectedOptions[0]?.dataset.city || "";
        if (city) byId("editCustCity").value = city;
    });

    byId("editCustomerModalForm").addEventListener("submit", function (event) {
        event.preventDefault();
        clearError();

        const customerId = byId("editCustomerId").value;
        const saveButton = byId("saveEditCustomerBtn");
        const originalLabel = saveButton.innerHTML;
        const formData = new FormData();
        const fields = {
            name: "editCustName", customer_type: "editCustType",
            mobile: "editCustMobile", alternate_mobile: "editCustAltMobile",
            email: "editCustEmail", gstin: "editCustGstin",
            dl_number_1: "editCustDl1", dl_number_2: "editCustDl2",
            dl_number_3: "editCustDl3", area: "editCustArea",
            subarea: "editCustSubarea", city: "editCustCity",
            address: "editCustAddress", state: "editCustState",
            pincode: "editCustPincode", opening_balance: "editCustOpening",
            credit_limit: "editCustCreditLimit", credit_days: "editCustCreditDays"
        };

        Object.entries(fields).forEach(([key, elementId]) => {
            formData.append(key, byId(elementId).value);
        });

        saveButton.disabled = true;
        saveButton.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Saving...';

        fetch(editUrl(customerId), {
            method: "POST",
            headers: {
                "X-Requested-With": "XMLHttpRequest",
                "X-CSRFToken": document.querySelector("[name=csrfmiddlewaretoken]").value
            },
            body: formData
        })
            .then(async (response) => {
                const data = await response.json();
                if (!response.ok || data.status !== "success") {
                    throw new Error(data.message || "Unable to update customer details.");
                }
                return data;
            })
            .then(() => {
                const customer = customerList.find(
                    (item) => String(item.id) === String(customerId)
                );
                const updated = {
                    id: customerId,
                    name: byId("editCustName").value,
                    type: byId("editCustType").value,
                    mobile: byId("editCustMobile").value,
                    dl: byId("editCustDl1").value,
                    address: byId("editCustAddress").value,
                    area: byId("editCustArea").selectedOptions[0]?.textContent.trim() || "",
                    city: byId("editCustCity").value
                };

                if (customer) Object.assign(customer, updated);
                byId("customerSearch").value = updated.name;
                byId("customerSelect").dataset.type = updated.type;
                updateCustomerAddressPreview(updated);
                updateAllRowPrices();
                updateCustomerOutstandingDisplay(customerId);

                bootstrap.Modal.getInstance(modalElement).hide();
                showToast("Customer details updated successfully.", "success");
            })
            .catch((error) => {
                showError(error.message || "Unable to update customer. Please check the details and try again.");
            })
            .finally(() => {
                saveButton.disabled = false;
                saveButton.innerHTML = originalLabel;
            });
    });
})();