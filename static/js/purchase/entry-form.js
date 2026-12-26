
    // Automatically collapse sidebar when purchase page opens for wide-screen entry
    document.body.classList.add("sidebar-collapsed");

const tenantGstStateCode = window.purchasePageData.tenantGstStateCode;
const supplierList = window.purchasePageData.supplierList;
const productCatalog = window.purchasePageData.productCatalog;
    function updateQuickSupplierTaxType() {
        const stateSelect = document.getElementById("suppState");
        const selectedOption = stateSelect.options[stateSelect.selectedIndex];
        const supplierStateCode = selectedOption ? selectedOption.dataset.stateCode : "";
        const taxType = document.getElementById("suppOutState");
        const hiddenTaxType = document.getElementById("suppOutStateValue");
        if (!taxType || !tenantGstStateCode || !supplierStateCode) return;

        const isInterstate = supplierStateCode !== tenantGstStateCode;
        taxType.value = String(isInterstate);
        if (hiddenTaxType) hiddenTaxType.value = String(isInterstate);
    }

    const productList = Object.entries(productCatalog).map(([id, prod]) => ({
        id: id,
        name: prod.name,
        pack: prod.pack,
        company: prod.company,
        gst: prod.gst,
        hsn: prod.hsn,
        stock: prod.stock
    })).sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base', numeric: true }));

    // Setup comboboxes
    function setupCombobox(inputEl, dataset, onSelectCallback, onAddCallback) {
        const container = inputEl.closest(".combobox-container");
        const menu = container.querySelector(".combobox-menu");
        const hiddenInput = container.querySelector(".combobox-hidden-value");
        let activeIdx = -1;

        inputEl.addEventListener("focus", () => {
            renderSuggestions(inputEl.value);
            if (inputEl.select) inputEl.select();
        });

        document.addEventListener("click", (e) => {
            if (!container.contains(e.target)) {
                menu.style.display = "none";
            }
        });

        inputEl.addEventListener("input", () => {
            renderSuggestions(inputEl.value);
        });

        inputEl.addEventListener("keydown", (e) => {
            const items = menu.querySelectorAll("li:not(.footer-item)");
            
            if (e.key === "ArrowDown") {
                e.preventDefault();
                if (menu.style.display === "none") {
                    menu.style.display = "block";
                    return;
                }
                if (items.length > 0) {
                    activeIdx = (activeIdx + 1) % items.length;
                    highlightItem(items);
                }
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (items.length > 0) {
                    activeIdx = (activeIdx - 1 + items.length) % items.length;
                    highlightItem(items);
                }
            } else if (e.key === "Enter") {
                if (menu.style.display !== "none") {
                    e.preventDefault();
                    if (activeIdx > -1 && activeIdx < items.length) {
                        selectItem(items[activeIdx]);
                    } else if (items.length > 0) {
                        selectItem(items[0]);
                    } else {
                        menu.style.display = "none";
                        moveToNextFromCombobox();
                    }
                } else {
                    e.preventDefault();
                    moveToNextFromCombobox();
                }
            } else if (e.key === "Escape") {
                menu.style.display = "none";
            }

            function moveToNextFromCombobox() {
                if (inputEl.id === "supplierSearch") {
                    const next = document.getElementById("invoiceNumber");
                    if (next) { next.focus(); if (typeof next.select === 'function') next.select(); }
                } else if (inputEl.id === "entryProdSearch") {
                    const next = document.getElementById("entryBatch");
                    if (next) { next.focus(); if (typeof next.select === 'function') next.select(); }
                }
            }
        });

        function highlightItem(items) {
            items.forEach((item, idx) => {
                if (idx === activeIdx) {
                    item.classList.add("active");
                    item.scrollIntoView({ block: "nearest" });
                } else {
                    item.classList.remove("active");
                }
            });
        }

        function selectItem(liEl) {
            const id = liEl.dataset.id;
            const name = liEl.dataset.name;
            
            hiddenInput.value = id;
            inputEl.value = name;
            menu.style.display = "none";
            activeIdx = -1;
            
            if (onSelectCallback) {
                onSelectCallback(id, name);
            }
        }

        function renderSuggestions(query) {
            activeIdx = -1;
            menu.innerHTML = "";
            const q = (query || "").toLowerCase().trim();
            let filtered = dataset.filter(item => 
                (item.name && item.name.toLowerCase().includes(q)) ||
                (item.company && item.company.toLowerCase().includes(q)) ||
                (item.hsn && item.hsn.toLowerCase().includes(q)) ||
                (item.pack && item.pack.toLowerCase().includes(q))
            );

            filtered.sort((a, b) => {
                const aName = (a.name || '').toLowerCase();
                const bName = (b.name || '').toLowerCase();
                if (q) {
                    const aStarts = aName.startsWith(q);
                    const bStarts = bName.startsWith(q);
                    if (aStarts && !bStarts) return -1;
                    if (!aStarts && bStarts) return 1;
                }
                return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base', numeric: true });
            });

            filtered = filtered.slice(0, 50);

            if (filtered.length > 0) {
                // For Medicine Search, show multi-column header
                if (inputEl.id === "entryProdSearch") {
                    const headerLi = document.createElement("li");
                    headerLi.className = "combobox-header-row text-muted fw-bold d-flex justify-content-between align-items-center";
                    headerLi.innerHTML = `
                        <span style="flex: 2.4;">PRODUCT NAME &amp; HSN</span>
                        <span style="flex: 1.1;" class="text-center">PACKING</span>
                        <span style="flex: 1.5;">COMPANY</span>
                        <span style="flex: 0.8;" class="text-center">GST %</span>
                        <span style="flex: 1.0;" class="text-end">STOCK</span>
                    `;
                    menu.appendChild(headerLi);
                }

                filtered.forEach(item => {
                    const li = document.createElement("li");
                    li.dataset.id = item.id;
                    li.dataset.name = item.name + (item.pack ? ` (${item.pack})` : '');
                    
                    if (inputEl.id === "entryProdSearch") {
                        li.innerHTML = `
                            <a class="dropdown-item d-flex justify-content-between align-items-center">
                                <div style="flex: 2.4;" class="text-truncate pe-2">
                                    <span class="fw-bold text-dark fs-6 d-block text-truncate">${item.name}</span>
                                    ${item.hsn ? `<small class="text-muted" style="font-size: 0.75rem;">HSN: ${item.hsn}</small>` : ''}
                                </div>
                                <div style="flex: 1.1;" class="text-center">
                                    <span class="badge bg-secondary bg-opacity-10 text-dark border px-2 py-1 small fw-semibold">${item.pack || '1 NOS'}</span>
                                </div>
                                <div style="flex: 1.5;" class="text-truncate pe-2">
                                    <span class="text-primary small fw-semibold text-truncate d-block">${item.company || 'GENERIC'}</span>
                                </div>
                                <div style="flex: 0.8;" class="text-center">
                                    <span class="badge bg-warning bg-opacity-25 text-dark fw-bold px-2 py-0.5">${item.gst || 12}%</span>
                                </div>
                                <div style="flex: 1.0;" class="text-end">
                                    <span class="product-stock-pill ${item.stock > 0 ? '' : 'is-empty'}" title="Available stock">
                                        ${item.stock > 0 ? item.stock : '0'}
                                    </span>
                                </div>
                            </a>
                        `;
                    } else {
                        li.innerHTML = `<a class="dropdown-item d-flex justify-content-between align-items-center"><span class="fw-bold">${item.name}</span> ${item.is_out_state ? `<span class="badge bg-info text-dark ms-2">Interstate (IGST)</span>` : ''}</a>`;
                    }
                    li.addEventListener("click", () => selectItem(li));
                    menu.appendChild(li);
                });
            } else {
                const li = document.createElement("li");
                li.className = "text-muted p-4 text-center small";
                li.innerHTML = `<i class="bi bi-search me-1"></i> No matching products found. Click <strong>Quick Add</strong> to create a new product.`;
                menu.appendChild(li);
            }
            menu.style.display = "block";
        }
    }

    function onProductSelectEntryBar(selectedProdId) {
        if (selectedProdId && productCatalog[selectedProdId]) {
            const prod = productCatalog[selectedProdId];
            document.getElementById("prodPackBadge").textContent = `${prod.pack || '1 TAB'}`;
            document.getElementById("prodGstBadge").textContent = `${prod.gst}%`;
            document.getElementById("entryGstPct").value = prod.gst;
            const unitSelect = document.getElementById("entryPurchaseUnit");
            if (unitSelect) {
                const boxOption = unitSelect.querySelector('option[value="BOX"]');
                if (boxOption) boxOption.disabled = Number(prod.stripsPerBox || 1) <= 1;
                if (Number(prod.stripsPerBox || 1) <= 1) unitSelect.value = "STRIP";
            }
            document.getElementById("prodLiveBadgeBar").classList.remove("d-none");
            document.getElementById("entryBatch").focus();
            fetchHistoryForProduct(selectedProdId, prod.name);
        }
    }

    function fetchHistoryForProduct(productId, productName) {
        document.getElementById("historyProdName").textContent = productName;
        fetch(`/api/product/${productId}/last-purchase/`)
            .then(res => res.json())
            .then(data => {
                const tbody = document.getElementById("historyTableBody");
                if (data && data.history && data.history.length > 0) {
                    let rowsHTML = "";
                    data.history.forEach(item => {
                        rowsHTML += `
                            <tr>
                                <td>${item.date}</td>
                                <td class="fw-semibold">${item.invoice_number}</td>
                                <td class="text-start ps-2">${item.supplier_name}</td>
                                <td><code>${item.batch}</code></td>
                                <td>${item.expiry}</td>
                                <td class="fw-bold">${item.quantity}</td>
                                <td class="text-muted">+${item.free_quantity}</td>
                                <td class="fw-bold text-dark">₹${parseFloat(item.purchase_rate).toFixed(2)}</td>
                                <td>₹${parseFloat(item.mrp).toFixed(2)}</td>
                                <td class="fw-bold text-success">₹${parseFloat(item.total_amount).toFixed(2)}</td>
                            </tr>
                        `;
                    });
                    tbody.innerHTML = rowsHTML;
                } else {
                    tbody.innerHTML = `<tr><td colspan="10" class="text-muted py-3">No previous purchase entries found for this medicine.</td></tr>`;
                }
            }).catch(() => {
                document.getElementById("historyTableBody").innerHTML = `<tr><td colspan="10" class="text-muted py-3">No previous purchase entries found for this medicine.</td></tr>`;
            });
    }

    function toggleHistoryDrawer() {
        const card = document.getElementById("historyDrawerCard");
        card.classList.toggle("d-none");
    }

    function recalcEntryBar() {
        const qty = parseFloat(document.getElementById("entryQty").value) || 0;
        const prate = parseFloat(document.getElementById("entryPrate").value) || 0;
        const discPct = parseFloat(document.getElementById("entryDiscPct").value) || 0;
        const gstPct = parseFloat(document.getElementById("entryGstPct").value) || 0;

        const wrateEl = document.getElementById("entryWrate");
        const srateEl = document.getElementById("entrySrate");
        const rateCEl = document.getElementById("entryRateC");

        if (prate > 0) {
            if (!srateEl.value || parseFloat(srateEl.value) === 0) {
                srateEl.value = (prate * 1.15).toFixed(2);
            }
            if (!wrateEl.value || parseFloat(wrateEl.value) === 0) {
                wrateEl.value = (prate * 1.05).toFixed(2);
            }
            if (!rateCEl.value || parseFloat(rateCEl.value) === 0) {
                rateCEl.value = (prate * 1.10).toFixed(2);
            }
        }

        // Live calculation strip
        const baseCost = qty * prate;
        const discAmt = baseCost * (discPct / 100);
        const taxable = Math.max(0, baseCost - discAmt);
        const gstAmt = taxable * (gstPct / 100);
        const rowTotal = taxable + gstAmt;

        const elBase = document.getElementById("previewBaseCost");
        const elDiscPct = document.getElementById("previewDiscPct");
        const elDiscAmt = document.getElementById("previewDiscAmt");
        const elTaxable = document.getElementById("previewTaxable");
        const elGstPct = document.getElementById("previewGstPct");
        const elGstAmt = document.getElementById("previewGstAmt");
        const elTotal = document.getElementById("previewRowTotal");

        if (elBase) elBase.textContent = `₹${baseCost.toFixed(2)}`;
        if (elDiscPct) elDiscPct.textContent = discPct.toFixed(1);
        if (elDiscAmt) elDiscAmt.textContent = `-₹${discAmt.toFixed(2)}`;
        if (elTaxable) elTaxable.textContent = `₹${taxable.toFixed(2)}`;
        if (elGstPct) elGstPct.textContent = gstPct.toFixed(1);
        if (elGstAmt) elGstAmt.textContent = `+₹${gstAmt.toFixed(2)}`;
        if (elTotal) elTotal.textContent = `₹${rowTotal.toFixed(2)}`;
    }

    function onMrpInput() {
        const mrp = parseFloat(document.getElementById("entryMrp").value) || 0;
        const srateEl = document.getElementById("entrySrate");
        if (mrp > 0 && (!srateEl.value || parseFloat(srateEl.value) === 0)) {
            srateEl.value = mrp.toFixed(2);
        }
    }

    let itemRowCounter = 0;

    function addEntryBarToTable() {
        const prodId = document.getElementById("entryProdId").value;
        const prodSearchVal = document.getElementById("entryProdSearch").value;
        
        if (!prodId || !productCatalog[prodId]) {
            showToast("Please select a valid medicine from the catalog.", "warning");
            document.getElementById("entryProdSearch").focus();
            return;
        }

        const batch = document.getElementById("entryBatch").value.trim();
        if (!batch) {
            showToast("Batch Number is required.", "warning");
            document.getElementById("entryBatch").focus();
            return;
        }

        const expiryMask = document.getElementById("entryExpiry").value.trim();
        const expiryReal = resolveExpiryDate(expiryMask);
        if (!expiryMask || !expiryReal) {
            showToast("Valid Expiry Date (MM/YY format, e.g. 12/28) is required.", "warning");
            document.getElementById("entryExpiry").focus();
            return;
        }

        const expiryMonth = parseInt(expiryMask.slice(0, 2), 10);
        const expiryYear = 2000 + parseInt(expiryMask.slice(-2), 10);
        const expiryEnd = new Date(expiryYear, expiryMonth, 0);
        const today = new Date();
        const currentMonthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        if (expiryEnd < new Date(today.getFullYear(), today.getMonth(), 1)) {
            showToast("Expired medicine cannot be added to purchase stock.", "danger");
            document.getElementById("entryExpiry").focus();
            return;
        }

        const existingBatch = Array.from(document.querySelectorAll("#invoiceTable tbody tr")).some(row => {
            const existingProduct = row.querySelector("input[name='product[]']")?.value;
            const existingBatchNo = row.querySelector("input[name='batch_number[]']")?.value || "";
            const existingExpiry = row.querySelector("input[name='expiry_date[]']")?.value || "";
            return String(existingProduct) === String(prodId) &&
                existingBatchNo.trim().toLowerCase() === batch.toLowerCase() &&
                existingExpiry === expiryReal;
        });
        if (existingBatch) {
            showToast("This medicine with the same batch number and expiry is already added. Edit the existing row instead.", "warning");
            document.getElementById("entryBatch").focus();
            return;
        }

        const qtyInput = document.getElementById("entryQty");
        const freeInput = document.getElementById("entryFree");
        const qtyRaw = qtyInput.value.trim();
        const freeRaw = freeInput.value.trim();
        const qty = qtyRaw === "" ? 0 : Number(qtyRaw);
        const purchaseUnit = document.getElementById('entryPurchaseUnit')?.value || 'STRIP';
        const freeQty = freeRaw === "" ? 0 : Number(freeRaw);
        if (!Number.isInteger(qty) || qty < 0) {
            showToast("Billed Quantity must be a whole number and cannot be negative.", "warning");
            qtyInput.focus();
            return;
        }
        if (!Number.isInteger(freeQty) || freeQty < 0) {
            showToast("Free Quantity must be a whole number and cannot be negative.", "warning");
            freeInput.focus();
            return;
        }
        if (qty === 0 && freeQty === 0) {
            showToast("Enter billed quantity or free quantity greater than zero.", "warning");
            qtyInput.focus();
            return;
        }

        const prateInput = document.getElementById("entryPrate");
        const prateRaw = prateInput.value.trim();
        const prate = prateRaw === "" ? 0 : Number(prateRaw);
        if (!Number.isFinite(prate) || prate < 0 || (qty > 0 && prate <= 0)) {
            showToast(qty > 0 ? "Purchase Rate must be greater than zero for billed quantity." : "Purchase Rate cannot be negative.", "warning");
            prateInput.focus();
            return;
        }

        const discInput = document.getElementById("entryDiscPct");
        const discRaw = discInput.value.trim();
        const discPct = discRaw === "" ? 0 : Number(discRaw);
        if (!Number.isFinite(discPct) || discPct < 0 || discPct > 100) {
            showToast("Discount must be between 0 and 100%.", "warning");
            discInput.focus();
            return;
        }

        const gstPct = parseFloat(document.getElementById("entryGstPct").value) || 0;
        const mrp = parseFloat(document.getElementById("entryMrp").value) || 0;
        
        const mrpInput = document.getElementById("entryMrp");
        const srateInput = document.getElementById("entrySrate");
        const wrateInput = document.getElementById("entryWrate");
        const rateCInput = document.getElementById("entryRateC");
        const numericFields = [
            { input: mrpInput, label: "MRP" },
            { input: srateInput, label: "Sale Rate" },
            { input: wrateInput, label: "Wholesale Rate" },
            { input: rateCInput, label: "Rate C" }
        ];
        for (const field of numericFields) {
            if (field.input.value.trim() !== "" && (!Number.isFinite(Number(field.input.value)) || Number(field.input.value) < 0)) {
                showToast(field.label + " must be a valid non-negative amount.", "warning");
                field.input.focus();
                return;
            }
        }

        const srateVal = parseFloat(srateInput.value);
        const srate = (!isNaN(srateVal) && srateVal > 0) ? srateVal : (mrp > 0 ? mrp : prate * 1.15);
        const wrateVal = parseFloat(wrateInput.value);
        const wrate = (!isNaN(wrateVal) && wrateVal > 0) ? wrateVal : (prate * 1.05);
        const rateCVal = parseFloat(rateCInput.value);
        const rateC = (!isNaN(rateCVal) && rateCVal > 0) ? rateCVal : 0.00;

        // Calc line totals (GST reduced by discount)
        const baseTaxable = qty * prate;
        const discAmt = baseTaxable * (discPct / 100);
        const taxableAfterDisc = baseTaxable - discAmt;
        const gstAmt = taxableAfterDisc * (gstPct / 100);
        const lineTotal = taxableAfterDisc + gstAmt;

        const rowId = itemRowCounter++;
        const tableBody = document.querySelector("#invoiceTable tbody");

        const rowHTML = `
            <tr id="item-row-${rowId}" data-taxable="${taxableAfterDisc.toFixed(2)}" data-discount="${discAmt.toFixed(2)}" data-gst="${gstAmt.toFixed(2)}" data-total="${lineTotal.toFixed(2)}" data-gstpct="${gstPct}">
                <td class="text-start fw-bold">
                    <span class="d-block text-dark">${prodSearchVal}</span>
                    <input type="hidden" name="product[]" value="${prodId}">
                </td>
                <td>
                    <code class="fw-bold">${batch}</code>
                    <input type="hidden" name="batch_number[]" value="${batch}">
                </td>
                <td>
                    ${expiryMask}
                    <input type="hidden" name="expiry_date[]" value="${expiryReal}">
                </td>
                <td class="fw-bold fs-6">${qty}</td>
                <td class="text-muted">${freeQty > 0 ? '+' + freeQty : '-'}</td>
                <td><span class="badge bg-warning bg-opacity-25 text-dark fw-bold">${gstPct}%</span></td>
                <td class="fw-semibold">₹${prate.toFixed(2)}</td>
                <td class="text-danger fw-semibold">${discPct > 0 ? discPct + '%' : '-'}</td>
                <td class="fw-bold text-primary">₹${taxableAfterDisc.toFixed(2)}</td>
                <td class="fw-semibold text-primary">₹${srate.toFixed(2)}</td>
                <td class="fw-semibold text-info">₹${wrate.toFixed(2)}</td>
                <td class="fw-semibold text-success">₹${rateC.toFixed(2)}</td>
                <td>₹${mrp.toFixed(2)}</td>
                <td class="fw-bold text-success fs-6">₹${lineTotal.toFixed(2)}</td>
                <td class="text-nowrap">
                    <!-- Hidden inputs for backend submission -->
                    <input type="hidden" name="mrp[]" value="${mrp.toFixed(2)}">
                    <input type="hidden" name="purchase_rate[]" value="${prate.toFixed(2)}">
                    <input type="hidden" name="sale_rate[]" value="${srate.toFixed(2)}">
                    <input type="hidden" name="wholesale_rate[]" value="${wrate.toFixed(2)}">
                    <input type="hidden" name="rate_c[]" value="${rateC.toFixed(2)}">
                    <input type="hidden" name="quantity[]" value="${qty}">
                    <input type="hidden" name="purchase_unit[]" value="${purchaseUnit}">
                    <input type="hidden" name="free_quantity[]" value="${freeQty}">
                    <input type="hidden" name="discount_percentage[]" value="${discPct.toFixed(2)}">
                    <input type="hidden" name="total_amount[]" value="${lineTotal.toFixed(2)}">
                    
                    <button type="button" class="btn btn-sm btn-outline-primary border-0 rounded-circle me-1" onclick="editItemRow(${rowId})" title="Edit Item">
                        <i class="bi bi-pencil-fill"></i>
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-danger border-0 rounded-circle" onclick="removeItemRow(${rowId})" title="Delete Item">
                        <i class="bi bi-trash-fill"></i>
                    </button>
                </td>
            </tr>
        `;

        tableBody.insertAdjacentHTML('beforeend', rowHTML);
        document.getElementById("emptyTableMessage").classList.add("d-none");

        // Clear entry bar for next medicine
        document.getElementById("entryProdSearch").value = "";
        document.getElementById("entryProdId").value = "";
        document.getElementById("entryBatch").value = "";
        document.getElementById("entryExpiry").value = "";
        document.getElementById("entryQty").value = "1";
        document.getElementById("entryPurchaseUnit").value = "STRIP";
        document.getElementById("entryFree").value = "0";
        document.getElementById("entryPrate").value = "";
        document.getElementById("entryDiscPct").value = "0";
        document.getElementById("entryWrate").value = "";
        document.getElementById("entrySrate").value = "";
        document.getElementById("entryRateC").value = "";
        document.getElementById("entryMrp").value = "";
        document.getElementById("prodLiveBadgeBar").classList.add("d-none");
        document.getElementById("historyDrawerCard").classList.add("d-none");

        recalcEntryBar();
        recalculateOrderSummary();
        document.getElementById("entryProdSearch").focus();
    }

    function editItemRow(rowId) {
        const row = document.getElementById(`item-row-${rowId}`);
        if (!row) return;

        const prodId = row.querySelector("input[name='product[]']").value;
        const prodName = row.children[0].innerText.trim();
        const batch = row.querySelector("input[name='batch_number[]']").value;
        const expiryMask = row.children[2].innerText.trim();
        const qty = row.querySelector("input[name='quantity[]']").value;
        const freeQty = row.querySelector("input[name='free_quantity[]']").value;
        const prate = row.querySelector("input[name='purchase_rate[]']").value;
        const discPct = row.querySelector("input[name='discount_percentage[]']").value;
        const wrate = row.querySelector("input[name='wholesale_rate[]']").value;
        const srate = row.querySelector("input[name='sale_rate[]']").value;
        const rateC = row.querySelector("input[name='rate_c[]']") ? row.querySelector("input[name='rate_c[]']").value : '0.00';
        const mrp = row.querySelector("input[name='mrp[]']").value;
        const purchaseUnit = row.querySelector("input[name='purchase_unit[]']")?.value || "STRIP";

        document.getElementById("entryProdId").value = prodId;
        document.getElementById("entryProdSearch").value = prodName;
        document.getElementById("entryBatch").value = batch;
        document.getElementById("entryExpiry").value = expiryMask;
        document.getElementById("entryQty").value = qty;
        document.getElementById("entryPurchaseUnit").value = purchaseUnit;
        document.getElementById("entryFree").value = freeQty;
        document.getElementById("entryPrate").value = prate;
        document.getElementById("entryDiscPct").value = discPct;
        document.getElementById("entryWrate").value = wrate;
        document.getElementById("entrySrate").value = srate;
        document.getElementById("entryRateC").value = rateC;
        document.getElementById("entryMrp").value = mrp;

        if (productCatalog[prodId]) {
            const prod = productCatalog[prodId];
            document.getElementById("prodPackBadge").textContent = `${prod.pack || '1 TAB'}`;
            document.getElementById("prodGstBadge").textContent = `${prod.gst}%`;
            document.getElementById("entryGstPct").value = prod.gst;
            document.getElementById("prodLiveBadgeBar").classList.remove("d-none");
        }

        row.remove();
        recalcEntryBar();
        recalculateOrderSummary();

        const rows = document.querySelectorAll("#invoiceTable tbody tr");
        if (rows.length === 0) {
            document.getElementById("emptyTableMessage").classList.remove("d-none");
        }

        const qtyEl = document.getElementById("entryQty");
        if (qtyEl) {
            qtyEl.focus();
            if (typeof qtyEl.select === 'function') qtyEl.select();
        }
    }

    function removeItemRow(rowId) {
        const row = document.getElementById(`item-row-${rowId}`);
        if (row) {
            row.remove();
            recalculateOrderSummary();
            const rows = document.querySelectorAll("#invoiceTable tbody tr");
            if (rows.length === 0) {
                document.getElementById("emptyTableMessage").classList.remove("d-none");
            }
        }
    }

    function recalculateOrderSummary() {
        let grossTaxable = 0;
        let itemDiscountTotal = 0;
        let itemsGstTotal = 0;
        let itemsNetTotal = 0;
        let itemCount = 0;

        let rowsData = [];

        document.querySelectorAll("#invoiceTable tbody tr").forEach(row => {
            itemCount++;
            const taxable = parseFloat(row.dataset.taxable) || 0;
            const discount = parseFloat(row.dataset.discount) || 0;
            const gst = parseFloat(row.dataset.gst) || 0;
            const total = parseFloat(row.dataset.total) || 0;
            const gstPct = parseFloat(row.dataset.gstpct) || 12;

            grossTaxable += taxable;
            itemDiscountTotal += discount;
            itemsGstTotal += gst;
            itemsNetTotal += total;

            rowsData.push({ taxable, discount, gst, total, gstPct });
        });

        document.getElementById("itemsAddedBadge").textContent = `${itemCount} items`;

        // Bill Discount
        const billDiscPct = parseFloat(document.getElementById("billDiscountPct").value) || 0;
        let billDiscAmt = parseFloat(document.getElementById("billDiscountAmt").value) || 0;

        if (billDiscPct > 0 && grossTaxable > 0) {
            billDiscAmt = grossTaxable * (billDiscPct / 100);
            document.getElementById("billDiscountAmt").value = billDiscAmt.toFixed(2);
        }

        // Under GST Law: Bill discount reduces taxable value, which reduces GST!
        let effectiveTaxable = Math.max(0, grossTaxable - billDiscAmt);
        
        // Compute adjusted GST proportionally across GST slabs
        let adjustedGstTotal = 0;
        if (grossTaxable > 0) {
            const taxFactor = effectiveTaxable / grossTaxable;
            rowsData.forEach(r => {
                const adjItemTaxable = r.taxable * taxFactor;
                const adjItemGst = adjItemTaxable * (r.gstPct / 100);
                adjustedGstTotal += adjItemGst;
            });
        } else {
            adjustedGstTotal = itemsGstTotal;
        }

        const rawGrandTotal = effectiveTaxable + adjustedGstTotal;
        const roundedGrandTotal = Math.round(rawGrandTotal);
        const roundOff = roundedGrandTotal - rawGrandTotal;
        const totalDiscCombined = itemDiscountTotal + billDiscAmt;

        // Determine if current supplier is out-of-state
        const selectedSuppId = document.getElementById("supplierSelect").value;
        const selectedSupp = supplierList.find(s => String(s.id) === String(selectedSuppId));
        const isOutState = selectedSupp && selectedSupp.state_code && tenantGstStateCode
            ? selectedSupp.state_code !== tenantGstStateCode
            : Boolean(selectedSupp && selectedSupp.is_out_state);

        if (isOutState) {
            // Interstate: Show IGST (full GST amount)
            document.getElementById("taxLabel1").textContent = "IGST (Interstate)";
            document.getElementById("summaryTax1").textContent = adjustedGstTotal.toFixed(2);
            document.getElementById("taxLine2").style.display = "none";
        } else {
            // Intrastate: Show CGST + SGST (50/50 split)
            const cgst = adjustedGstTotal / 2;
            const sgst = adjustedGstTotal / 2;
            document.getElementById("taxLabel1").textContent = "CGST (50%)";
            document.getElementById("summaryTax1").textContent = cgst.toFixed(2);
            document.getElementById("taxLabel2").textContent = "SGST (50%)";
            document.getElementById("summaryTax2").textContent = sgst.toFixed(2);
            document.getElementById("taxLine2").style.display = "";
        }

        document.getElementById("summaryGross").textContent = grossTaxable.toFixed(2);
        document.getElementById("summaryGst").textContent = adjustedGstTotal.toFixed(2);
        document.getElementById("summaryRoundOff").textContent = (roundOff >= 0 ? "+" : "") + roundOff.toFixed(2);
        document.getElementById("summaryNet").textContent = roundedGrandTotal.toFixed(2);

        document.getElementById("inputGross").value = grossTaxable.toFixed(2);
        document.getElementById("inputDiscount").value = totalDiscCombined.toFixed(2);
        document.getElementById("inputGst").value = adjustedGstTotal.toFixed(2);
        document.getElementById("inputNet").value = roundedGrandTotal.toFixed(2);
    }

    function onBillDiscountPctChange() {
        recalculateOrderSummary();
    }

    function onBillDiscountAmtChange() {
        const billDiscAmt = parseFloat(document.getElementById("billDiscountAmt").value) || 0;
        let netTotal = 0;
        document.querySelectorAll("#invoiceTable tbody tr").forEach(row => {
            netTotal += parseFloat(row.dataset.total) || 0;
        });
        if (netTotal > 0) {
            const pct = (billDiscAmt / netTotal) * 100;
            document.getElementById("billDiscountPct").value = pct.toFixed(1);
        }
        recalculateOrderSummary();
    }

    function formatExpiryMask(input) {
        let val = input.value.replace(/\D/g, '');
        if (val.length > 4) val = val.substring(0, 4);
        if (val.length > 2) {
            input.value = val.substring(0, 2) + '/' + val.substring(2);
        } else {
            input.value = val;
        }
    }

    function resolveExpiryDate(mmyyText) {
        if (!mmyyText) return null;
        const clean = mmyyText.replace(/\D/g, '');
        if (clean.length !== 4) return null;
        const month = parseInt(clean.substring(0, 2), 10);
        const yearShort = parseInt(clean.substring(2, 4), 10);
        if (isNaN(month) || isNaN(yearShort) || month < 1 || month > 12) return null;
        const year = 2000 + yearShort; 
        const date = new Date(year, month, 0); 
        const yyyy = date.getFullYear();
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        const dd = String(date.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    // Auto convert typed text to uppercase across all text inputs
    document.addEventListener("input", function(e) {
        if (e.target.tagName === "INPUT" && (e.target.type === "text" || !e.target.type)) {
            const start = e.target.selectionStart;
            const end = e.target.selectionEnd;
            const upper = e.target.value.toUpperCase();
            if (e.target.value !== upper) {
                e.target.value = upper;
                if (start !== null && end !== null) {
                    e.target.setSelectionRange(start, end);
                }
            }
        }
    });

    // Duplicate Invoice Validation Logic
    let isDuplicateInvoice = false;
    let invoiceCheckTimer = null;
    let invoiceCheckRequestId = 0;
    let lastDuplicateToastValue = "";

    function checkDuplicateInvoiceNumber() {
        const invInput = document.getElementById("invoiceNumber");
        const alertBox = document.getElementById("invoiceNumberAlert");
        const submitBtn = document.getElementById("submitBtn");
        if (!invInput || !alertBox) return;

        const val = (invInput.value || "").trim();
        const requestId = ++invoiceCheckRequestId;

        if (!val) {
            alertBox.className = "mt-1 small d-none";
            alertBox.innerHTML = "";
            invInput.classList.remove("is-invalid", "border-danger", "is-valid");
            isDuplicateInvoice = false;
            lastDuplicateToastValue = "";
            if (submitBtn) submitBtn.disabled = false;
            return;
        }

        fetch(`/api/purchase/check-invoice-number/?invoice_number=${encodeURIComponent(val)}`)
            .then(res => {
                if (!res.ok) throw new Error("Invoice validation request failed");
                return res.json();
            })
            .then(data => {
                // Ignore an older response if the user has already changed the invoice number.
                if (requestId !== invoiceCheckRequestId || val !== (invInput.value || "").trim()) return;

                if (data.exists) {
                    isDuplicateInvoice = true;
                    invInput.classList.add("is-invalid", "border-danger");
                    invInput.classList.remove("is-valid");
                    alertBox.className = "mt-1 small p-2 rounded-3 bg-danger-subtle text-danger border border-danger fw-semibold animate__animated animate__shakeX";
                    alertBox.textContent = `Purchase invoice already saved: "${data.invoice_number}" was recorded on ${data.invoice_date} for ${data.supplier_name} (Net: ₹${data.net_amount}).`;

                    // Show one toast per entered invoice number, not again on blur.
                    if (lastDuplicateToastValue !== val) {
                        lastDuplicateToastValue = val;
                        showToast(`Purchase invoice "${data.invoice_number}" is already saved. Please check the invoice number.`, "danger");
                    }
                    if (submitBtn) submitBtn.disabled = true;
                } else {
                    isDuplicateInvoice = false;
                    lastDuplicateToastValue = "";
                    invInput.classList.remove("is-invalid", "border-danger");
                    invInput.classList.add("is-valid");
                    setTimeout(() => {
                        if ((invInput.value || "").trim() === val) invInput.classList.remove("is-valid");
                    }, 2000);
                    alertBox.className = "mt-1 small d-none";
                    alertBox.innerHTML = "";
                    if (submitBtn) submitBtn.disabled = false;
                }
            })
            .catch(() => {});
    }

    const invInputEl = document.getElementById("invoiceNumber");
    if (invInputEl) {
        invInputEl.addEventListener("input", function() {
            clearTimeout(invoiceCheckTimer);
            invoiceCheckTimer = setTimeout(checkDuplicateInvoiceNumber, 400);
        });
        invInputEl.addEventListener("blur", checkDuplicateInvoiceNumber);
    }

    // Form submission validation & Confirmation Modal
    let isDirectSubmit = false;

    function openSaveConfirmModal() {
        if (isDuplicateInvoice) {
            showToast("Cannot save: Invoice Number already exists in the system!", "danger");
            document.getElementById("invoiceNumber").focus();
            return;
        }

        const suppSelect = document.getElementById("supplierSelect");
        const suppSearch = document.getElementById("supplierSearch");
        if (!suppSelect || !suppSelect.value) {
            showToast("Please select a Supplier first.", "warning");
            if (suppSearch) suppSearch.focus();
            return;
        }

        const invInput = document.getElementById("invoiceNumber");
        if (!invInput || !invInput.value.trim()) {
            showToast("Please enter an Invoice Number.", "warning");
            if (invInput) invInput.focus();
            return;
        }

        const invDate = document.getElementById("invoiceDate");
        if (!invDate || !invDate.value) {
            showToast("Please select an Invoice Date.", "warning");
            if (invDate) invDate.focus();
            return;
        }

        const rows = document.querySelectorAll("#invoiceTable tbody tr");
        if (rows.length === 0) {
            showToast("Please add at least one item using the Add Products bar.", "danger");
            document.getElementById("entryProdSearch").focus();
            return;
        }

        // Populate summary in modal
        document.getElementById("confirmSupplierName").textContent = suppSearch ? suppSearch.value : "-";
        document.getElementById("confirmInvoiceNumber").textContent = invInput.value.trim();
        document.getElementById("confirmInvoiceDate").textContent = invDate.value;
        document.getElementById("confirmItemCount").textContent = `${rows.length} ${rows.length === 1 ? 'item' : 'items'}`;
        document.getElementById("confirmGrandTotal").textContent = document.getElementById("summaryNet").textContent;

        const saveBtn = document.getElementById("btnConfirmSave");
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = `<i class="bi bi-check-circle-fill me-1"></i> Save`;
        }

        const modal = getBSModal('saveConfirmModal');
        if (modal) modal.show();
    }

    function submitEntryFormNow() {
        const saveBtn = document.getElementById("btnConfirmSave");
        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Saving...`;
        }
        isDirectSubmit = true;
        document.getElementById("entryForm").submit();
    }

    document.getElementById("entryForm").addEventListener("submit", function(e) {
        if (!isDirectSubmit) {
            e.preventDefault();
            openSaveConfirmModal();
            return;
        }
    });

    // ==================== BATCH PRICING & MARGIN INTELLIGENCE ====================
    let modalHistoryRates = null;

    function openBatchPricingModal() {
        const prodId = document.getElementById("entryProdId").value;

        if (!prodId || !productCatalog[prodId]) {
            showToast("Please select a product first to configure rates & margins.", "warning");
            document.getElementById("entryProdSearch").focus();
            return;
        }

        const prod = productCatalog[prodId];
        document.getElementById("modalProdTitle").textContent = prod.name;
        document.getElementById("modalPackBadge").textContent = `Pack: ${prod.pack || '1 TAB'}`;
        document.getElementById("modalGstBadge").textContent = `GST: ${prod.gst}%`;

        // Read current entry bar inputs
        const qty = parseInt(document.getElementById("entryQty").value) || 1;
        const free = parseInt(document.getElementById("entryFree").value) || 0;
        const prate = parseFloat(document.getElementById("entryPrate").value) || 0;
        const disc = parseFloat(document.getElementById("entryDiscPct").value) || 0;
        const srate = parseFloat(document.getElementById("entrySrate").value) || 0;
        const wrate = parseFloat(document.getElementById("entryWrate").value) || 0;
        const rateC = parseFloat(document.getElementById("entryRateC").value) || 0;
        const mrp = parseFloat(document.getElementById("entryMrp").value) || 0;

        document.getElementById("modalPurRateDisp").textContent = prate.toFixed(2);
        document.getElementById("modalDiscBadge").textContent = `Disc: ${disc.toFixed(2)}%`;
        document.getElementById("modalDealDisp").textContent = `${qty} + ${free}`;

        const totalQty = qty + free;
        const dealBonus = totalQty > 0 && free > 0 ? ((free / totalQty) * 100).toFixed(1) : "0.0";
        document.getElementById("modalDealBonusBadge").textContent = `Deal Bonus: ${dealBonus}% Free`;

        // Effective Cost calculation
        const netCostAfterDisc = prate * (1 - (disc / 100));
        const effectiveCost = totalQty > 0 ? ((qty * netCostAfterDisc) / totalQty) : netCostAfterDisc;
        document.getElementById("modalEffectiveCostDisp").textContent = effectiveCost.toFixed(2);

        // Pre-fill rate inputs
        document.getElementById("modalRateA").value = srate > 0 ? srate.toFixed(2) : (effectiveCost > 0 ? (effectiveCost * 1.15).toFixed(2) : (prate * 1.15).toFixed(2));
        document.getElementById("modalRateB").value = wrate > 0 ? wrate.toFixed(2) : (effectiveCost > 0 ? (effectiveCost * 1.05).toFixed(2) : (prate * 1.05).toFixed(2));
        document.getElementById("modalRateC").value = rateC > 0 ? rateC.toFixed(2) : (effectiveCost > 0 ? (effectiveCost * 1.10).toFixed(2) : (prate * 1.10).toFixed(2));
        document.getElementById("modalMrp").value = mrp > 0 ? mrp.toFixed(2) : '';

        // Benchmark fetch
        document.getElementById("modalLastPurText").textContent = "Fetching historical purchase benchmark...";
        document.getElementById("btnApplyLastRates").style.display = "none";
        modalHistoryRates = null;

        fetch(`/api/product/${prodId}/last-purchase/`)
            .then(res => res.json())
            .then(data => {
                if (data && data.last_purchase_rate > 0) {
                    modalHistoryRates = data;
                    document.getElementById("modalLastPurText").innerHTML = `
                        Last Pur. Rate: <strong>₹${parseFloat(data.last_purchase_rate).toFixed(2)}</strong> | 
                        Past S.Rate: <strong>₹${parseFloat(data.last_sale_rate || 0).toFixed(2)}</strong> | 
                        Past W.Rate: <strong>₹${parseFloat(data.last_wholesale_rate || 0).toFixed(2)}</strong>
                    `;
                    document.getElementById("btnApplyLastRates").style.display = "inline-block";
                } else {
                    document.getElementById("modalLastPurText").textContent = "No previous purchase entries found for this medicine.";
                }
            })
            .catch(() => {
                document.getElementById("modalLastPurText").textContent = "Previous purchase data unavailable.";
            });

        calcModalMargins();
        const bsModal = getBSModal('batchPricingModal');
        if (bsModal) bsModal.show();
        setTimeout(() => {
            const rA = document.getElementById("modalRateA");
            if (rA) { rA.focus(); rA.select(); }
        }, 300);
    }

    function calcModalMargins() {
        const effCost = parseFloat(document.getElementById("modalEffectiveCostDisp").textContent) || 0;
        const rateA = parseFloat(document.getElementById("modalRateA").value) || 0;
        const rateB = parseFloat(document.getElementById("modalRateB").value) || 0;
        const rateC = parseFloat(document.getElementById("modalRateC").value) || 0;
        const mrp = parseFloat(document.getElementById("modalMrp").value) || 0;

        const updateRateMetrics = (markupId, profitId, marginId, rateVal, defaultBadgeClass) => {
            const markupBadge = document.getElementById(markupId);
            const profitSpan = document.getElementById(profitId);
            const marginSpan = document.getElementById(marginId);

            if (rateVal > 0 && effCost > 0) {
                const profitAmt = rateVal - effCost;
                const markupPct = ((profitAmt / effCost) * 100).toFixed(1);
                const marginPct = ((profitAmt / rateVal) * 100).toFixed(1);

                if (markupBadge) {
                    markupBadge.textContent = `${markupPct >= 0 ? '+' : ''}${markupPct}%`;
                    markupBadge.className = markupPct >= 0 ? `badge ${defaultBadgeClass} fw-bold` : 'badge bg-danger-subtle text-danger fw-bold';
                }
                if (profitSpan) {
                    profitSpan.textContent = `₹${profitAmt.toFixed(2)}`;
                    profitSpan.className = profitAmt >= 0 ? 'fw-bold text-dark' : 'fw-bold text-danger';
                }
                if (marginSpan) {
                    marginSpan.textContent = `${marginPct}%`;
                }
            } else {
                if (markupBadge) {
                    markupBadge.textContent = '+0.0%';
                    markupBadge.className = 'badge bg-secondary-subtle text-secondary fw-bold';
                }
                if (profitSpan) {
                    profitSpan.textContent = '₹0.00';
                    profitSpan.className = 'fw-bold text-muted';
                }
                if (marginSpan) {
                    marginSpan.textContent = '0.0%';
                }
            }
        };

        updateRateMetrics('markupRateA', 'profitAmtRateA', 'marginRateA', rateA, 'bg-success-subtle text-success');
        updateRateMetrics('markupRateB', 'profitAmtRateB', 'marginRateB', rateB, 'bg-info-subtle text-info');
        updateRateMetrics('markupRateC', 'profitAmtRateC', 'marginRateC', rateC, 'bg-success-subtle text-success');

        // Retailer metrics on MRP (calculated against Rate A)
        const retMarginBadge = document.getElementById('marginRetailer');
        const retProfitSpan = document.getElementById('profitAmtRetailer');
        const retMarkupSpan = document.getElementById('markupRetailer');

        if (mrp > 0 && rateA > 0) {
            const retProfitAmt = mrp - rateA;
            const retMarginPct = ((retProfitAmt / mrp) * 100).toFixed(1);
            const retMarkupPct = ((retProfitAmt / rateA) * 100).toFixed(1);

            if (retMarginBadge) {
                retMarginBadge.textContent = `${retMarginPct >= 0 ? '+' : ''}${retMarginPct}%`;
                retMarginBadge.className = retMarginPct >= 0 ? 'badge bg-dark-subtle text-dark fw-bold' : 'badge bg-danger-subtle text-danger fw-bold';
            }
            if (retProfitSpan) {
                retProfitSpan.textContent = `₹${retProfitAmt.toFixed(2)}`;
                retProfitSpan.className = retProfitAmt >= 0 ? 'fw-bold text-dark' : 'fw-bold text-danger';
            }
            if (retMarkupSpan) {
                retMarkupSpan.textContent = `${retMarkupPct >= 0 ? '+' : ''}${retMarkupPct}%`;
            }
        } else {
            if (retMarginBadge) {
                retMarginBadge.textContent = '0.0%';
                retMarginBadge.className = 'badge bg-secondary-subtle text-secondary fw-bold';
            }
            if (retProfitSpan) {
                retProfitSpan.textContent = '₹0.00';
                retProfitSpan.className = 'fw-bold text-muted';
            }
            if (retMarkupSpan) {
                retMarkupSpan.textContent = '+0.0%';
            }
        }
    }

    function applyLastRatesToModal() {
        if (!modalHistoryRates) return;
        if (modalHistoryRates.last_sale_rate > 0) {
            document.getElementById("modalRateA").value = parseFloat(modalHistoryRates.last_sale_rate).toFixed(2);
        }
        if (modalHistoryRates.last_wholesale_rate > 0) {
            document.getElementById("modalRateB").value = parseFloat(modalHistoryRates.last_wholesale_rate).toFixed(2);
        }
        if (modalHistoryRates.last_rate_c > 0) {
            document.getElementById("modalRateC").value = parseFloat(modalHistoryRates.last_rate_c).toFixed(2);
        }
        calcModalMargins();
        showToast("Copied historical rates to pricing setup!", "info");
    }

    function applyBatchPricingToEntry() {
        const rateA = parseFloat(document.getElementById("modalRateA").value) || 0;
        const rateB = parseFloat(document.getElementById("modalRateB").value) || 0;
        const rateC = parseFloat(document.getElementById("modalRateC").value) || 0;
        const mrp = parseFloat(document.getElementById("modalMrp").value) || 0;

        if (rateA > 0) document.getElementById("entrySrate").value = rateA.toFixed(2);
        if (rateB > 0) document.getElementById("entryWrate").value = rateB.toFixed(2);
        if (rateC > 0) document.getElementById("entryRateC").value = rateC.toFixed(2);
        if (mrp > 0) document.getElementById("entryMrp").value = mrp.toFixed(2);

        const bsModal = getBSModal('batchPricingModal');
        if (bsModal) bsModal.hide();

        showToast("Batch selling rates configured!", "success");
        setTimeout(() => {
            addEntryBarToTable();
        }, 150);
    }

    function setupModalEnterKeyNavigation() {
        const modalInputs = [
            { id: "modalRateA", next: "modalRateB" },
            { id: "modalRateB", next: "modalRateC" },
            { id: "modalRateC", next: "modalMrp" },
            { id: "modalMrp", action: () => applyBatchPricingToEntry() }
        ];

        modalInputs.forEach(step => {
            const el = document.getElementById(step.id);
            if (!el) return;
            el.addEventListener("focus", function() {
                if (typeof this.select === "function") this.select();
            });
            el.addEventListener("keydown", function(e) {
                if (e.key === "Enter") {
                    e.preventDefault();
                    if (step.action) {
                        step.action();
                    } else if (step.next) {
                        const nextEl = document.getElementById(step.next);
                        if (nextEl) {
                            nextEl.focus();
                            if (typeof nextEl.select === "function") nextEl.select();
                        }
                    }
                }
            });
        });
    }

    function initEnterKeyNavigation() {
        setupModalEnterKeyNavigation();

        const fieldChain = [
            { id: "supplierSearch", next: "invoiceNumber" },
            { id: "invoiceNumber", next: "invoiceDate" },
            { id: "invoiceDate", next: "entryProdSearch" },
            { id: "entryProdSearch", next: "entryBatch" },
            { id: "entryBatch", next: "entryExpiry" },
            { id: "entryExpiry", next: "entryQty" },
            { id: "entryQty", next: "entryFree" },
            { id: "entryFree", next: "entryPrate" },
            { id: "entryPrate", next: "entryDiscPct" },
            { id: "entryDiscPct", next: "entrySrate" },
            { id: "entrySrate", next: "entryWrate" },
            { id: "entryWrate", next: "entryRateC" },
            { id: "entryRateC", next: "entryMrp" },
            { id: "entryMrp", action: () => addEntryBarToTable() },
            { id: "billDiscountPct", next: "billDiscountAmt" },
            { id: "billDiscountAmt", next: "paymentType" },
            { id: "paymentType", action: () => openSaveConfirmModal() }
        ];

        fieldChain.forEach(step => {
            const el = document.getElementById(step.id);
            if (!el) return;

            el.addEventListener("focus", function() {
                if (typeof this.select === "function" && this.type !== "date" && this.tagName !== "SELECT") {
                    this.select();
                }
            });

            el.addEventListener("keydown", function(e) {
                if (e.key === "Enter") {
                    const container = this.closest(".combobox-container");
                    if (container) {
                        const menu = container.querySelector(".combobox-menu");
                        if (menu && menu.style.display !== "none") {
                            return;
                        }
                    }

                    e.preventDefault();
                    if (step.action) {
                        step.action();
                    } else if (step.next) {
                        const nextEl = document.getElementById(step.next);
                        if (nextEl) {
                            nextEl.focus();
                            if (typeof nextEl.select === "function" && nextEl.type !== "date" && nextEl.tagName !== "SELECT") {
                                nextEl.select();
                            }
                        }
                    }
                }
            });
        });
    }

    // Prevent accidental form submission with Enter. Field-level handlers above
    // still handle dropdown selection and moving to the next purchase field.
    document.getElementById("entryForm").addEventListener("keydown", function(e) {
        if (e.key !== "Enter") return;
        const target = e.target;
        if (target && (target.tagName === "INPUT" || target.tagName === "SELECT")) {
            e.preventDefault();
        }
    }, true);

    document.addEventListener("keydown", function(e) {
        if (e.key === "F2") {
            e.preventDefault();
            document.getElementById("entryProdSearch").focus();
        } else if (e.key === "F3") {
            e.preventDefault();
            openBatchPricingModal();
        } else if (e.key === "F4") {
            e.preventDefault();
            if (document.activeElement && document.activeElement.id === "supplierSearch") {
                openSupplierModal();
            } else {
                openProductModal();
            }
        } else if (e.key === "F8") {
            e.preventDefault();
            openSaveConfirmModal();
        }
    });

    window.onload = function() {
        if (typeof collapseSidebar === 'function') collapseSidebar();
        initEnterKeyNavigation();

        setupCombobox(
            document.getElementById("supplierSearch"),
            supplierList,
            (id) => {
                document.getElementById("supplierSelect").value = id;
                recalculateOrderSummary(); // Update IGST vs CGST+SGST display
                document.getElementById("invoiceNumber").focus();
            },
            () => openSupplierModal()
        );

        setupCombobox(
            document.getElementById("entryProdSearch"),
            productList,
            (id) => {
                document.getElementById("entryProdId").value = id;
                onProductSelectEntryBar(id);
            },
            () => openProductModal()
        );

        // Load company and type options for modals
        fetch('/product/create/')
            .then(res => res.text())
            .then(html => {
                const parser = new DOMParser();
                const doc = parser.parseFromString(html, 'text/html');
                const compSelect = document.getElementById("prodCompany");
                doc.querySelectorAll("select[name='company'] option").forEach(opt => {
                    if (opt.value) compSelect.insertAdjacentHTML('beforeend', `<option value="${opt.value}">${opt.textContent.trim()}</option>`);
                });
                const typeSelect = document.getElementById("prodType");
                doc.querySelectorAll("select[name='product_type'] option").forEach(opt => {
                    if (opt.value) typeSelect.insertAdjacentHTML('beforeend', `<option value="${opt.value}">${opt.textContent.trim()}</option>`);
                });
            }).catch(() => {});
    };

    function openSupplierModal() {
        const suppGstInput = document.getElementById("suppGst");
        const suppNameInput = document.getElementById("suppName");
        const previewSupplier = document.getElementById("previewSupplierName");

        if (previewSupplier && previewSupplier.value.trim() && suppNameInput && !suppNameInput.value) {
            suppNameInput.value = previewSupplier.value.trim();
        }

        if (typeof currentScannedData !== 'undefined' && currentScannedData && currentScannedData.supplier_gstin && suppGstInput && !suppGstInput.value) {
            suppGstInput.value = currentScannedData.supplier_gstin;
            verifySupplierGST();
        }

        const modal = getBSModal('addSupplierModal');
        if (modal) modal.show();
    }

    function verifySupplierGST() {
        const gstin = document.getElementById("suppGst").value.trim().toUpperCase();
        if (gstin.length < 15) {
            showToast("Please enter a valid 15-digit GSTIN (e.g. 06AAACB8658E2ZO).", "warning");
            return;
        }

        const autoFillBtn = document.querySelector("#addSupplierModal button[onclick='verifySupplierGST()']");
        if (autoFillBtn) {
            autoFillBtn.disabled = true;
            autoFillBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Fetching...`;
        }

        const previewSupplier = document.getElementById("previewSupplierName");
        if (previewSupplier && previewSupplier.value.trim()) {
            document.getElementById("suppName").value = previewSupplier.value.trim();
        }

        fetch(`/api/gst-lookup/?gstin=${encodeURIComponent(gstin)}`, {
            headers: { "X-Requested-With": "XMLHttpRequest" }
        })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                if (data.name) {
                    document.getElementById("suppName").value = data.name;
                }
                const stateSelect = document.getElementById("suppState");
                const stateOption = Array.from(stateSelect.options).find(option => option.dataset.stateCode === data.state_code);
                if (stateOption) stateSelect.value = stateOption.value;
                updateQuickSupplierTaxType();
                if (data.city) document.getElementById("suppCity").value = data.city;
                if (data.mobile && document.getElementById("suppMobile") && !document.getElementById("suppMobile").value) {
                    document.getElementById("suppMobile").value = data.mobile;
                }
                showToast(`GSTIN Details Verified! State: ${data.state || 'India'}${data.name ? ' (' + data.name + ')' : ''}`, "success");
            } else {
                showToast(data.message || "Invalid GSTIN or lookup failed.", "warning");
            }
        })
        .catch(() => {
            const stateCode = gstin.substring(0, 2);
            const stateMap = {
                '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh',
                '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh',
                '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur',
                '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal',
                '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh', '24': 'Gujarat',
                '26': 'Dadra & Nagar Haveli', '27': 'Maharashtra', '28': 'Andhra Pradesh', '29': 'Karnataka',
                '30': 'Goa', '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry',
                '35': 'Andaman & Nicobar', '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh'
            };
            const detectedState = stateMap[stateCode] || "";
            if (detectedState) {
                const stateSelect = document.getElementById("suppState");
                const stateOption = Array.from(stateSelect.options).find(option => option.dataset.stateCode === stateCode);
                if (stateOption) stateSelect.value = stateOption.value;
                updateQuickSupplierTaxType();
                showToast(`GSTIN State detected: ${detectedState}`, "info");
            } else {
                showToast("GSTIN format verified.", "success");
            }
        })
        .finally(() => {
            if (autoFillBtn) {
                autoFillBtn.disabled = false;
                autoFillBtn.innerHTML = `<i class="bi bi-shield-check"></i> Auto-Fill`;
            }
        });
    }

    // Quick Add Supplier AJAX
    document.getElementById("quickSupplierForm").addEventListener("submit", function(e) {
        e.preventDefault();
        const name = document.getElementById("suppName").value.trim();
        const mobile = document.getElementById("suppMobile").value.trim();
        const city = document.getElementById("suppCity").value.trim();
        const stateSelect = document.getElementById("suppState");
        const state = stateSelect.value.trim();
        const stateCode = stateSelect.options[stateSelect.selectedIndex].dataset.stateCode || "";
        const gstin = document.getElementById("suppGst").value.trim().toUpperCase();
        const isOutState = tenantGstStateCode && stateCode
            ? stateCode !== tenantGstStateCode
            : document.getElementById("suppOutState").value === "true";
        const csrftoken = document.querySelector('[name=csrfmiddlewaretoken]').value;

        const formData = new FormData();
        formData.append("name", name);
        formData.append("mobile", mobile);
        formData.append("city", city);
        formData.append("state", state);
        formData.append("gstin", gstin);
        formData.append("is_out_state", isOutState ? "true" : "false");

        fetch("/supplier/create/?json=true", {
            method: "POST",
            headers: { "X-CSRFToken": csrftoken, "X-Requested-With": "XMLHttpRequest" },
            body: formData
        })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                supplierList.push({
                    id: data.id,
                    name: data.name,
                    state_code: data.state_code || stateCode,
                    is_out_state: Boolean(data.is_out_state)
                });
                document.getElementById("supplierSelect").value = data.id;
                document.getElementById("supplierSearch").value = data.name;
                const modalEl = document.getElementById('addSupplierModal');
                if (modalEl) {
                    const bsModal = getBSModal('addSupplierModal');
                    if (bsModal) bsModal.hide();
                }
                showToast(`Supplier "${data.name}" added successfully!`, "success");
                document.getElementById("invoiceNumber").focus();
            } else {
                showToast(data.message || "Error adding supplier.", "danger");
            }
        })
        .catch(() => {
            showToast("Failed to save supplier.", "danger");
        });
    });

    function openProductModal(targetProdId) {
        const prodId = targetProdId || document.getElementById("entryProdId").value;
        const modalTitle = document.getElementById('productModalTitle');
        const submitBtn = document.getElementById('productModalSubmitBtn');
        const editIdInput = document.getElementById('editProdId');

        if (prodId) {
            editIdInput.value = prodId;
            if (modalTitle) modalTitle.innerHTML = `<i class="bi bi-pencil-square me-1 text-primary"></i> Edit Product Master`;
            if (submitBtn) submitBtn.textContent = 'Update Product';

            if (typeof productCatalog !== 'undefined' && productCatalog[prodId]) {
                const prod = productCatalog[prodId];
                document.getElementById("prodName").value = prod.name || "";
                document.getElementById("prodPack").value = prod.pack || "";
                if (document.getElementById("prodHsn")) document.getElementById("prodHsn").value = prod.hsn || "";
                if (prod.gst !== undefined) document.getElementById("prodGst").value = parseFloat(prod.gst).toFixed(2);
                if (prod.company_id && document.getElementById("prodCompany")) document.getElementById("prodCompany").value = prod.company_id;
                if (prod.product_type_id && document.getElementById("prodType")) document.getElementById("prodType").value = prod.product_type_id;
            }

            fetch(`/product/edit/${prodId}/?json=true`, {
                headers: { "X-Requested-With": "XMLHttpRequest" }
            })
            .then(res => res.json())
            .then(data => {
                if (data.status === "success") {
                    document.getElementById("prodName").value = data.name || "";
                    document.getElementById("prodPack").value = data.pack_size || "";
                    if (document.getElementById("prodHsn")) document.getElementById("prodHsn").value = data.hsn_code || "";
                    if (data.gst_rate !== undefined) document.getElementById("prodGst").value = parseFloat(data.gst_rate).toFixed(2);
                    if (data.company_id && document.getElementById("prodCompany")) document.getElementById("prodCompany").value = data.company_id;
                    if (data.product_type_id && document.getElementById("prodType")) document.getElementById("prodType").value = data.product_type_id;
                }
            }).catch(() => {});
        } else {
            editIdInput.value = "";
            if (modalTitle) modalTitle.innerHTML = `<i class="bi bi-box-seam me-1 text-primary"></i> Quick Add Product Item`;
            if (submitBtn) submitBtn.textContent = 'Save Product';
            document.getElementById("quickProductForm").reset();

            // Pre-fill name if user entered text in search
            const typedSearch = document.getElementById("entryProdSearch").value.trim();
            if (typedSearch) {
                document.getElementById("prodName").value = typedSearch;
            }
        }

        const modal = getBSModal('addProductModal');
        if (modal) modal.show();
    }

    // Quick Add / Edit Product AJAX
    document.getElementById("quickProductForm").addEventListener("submit", function(e) {
        e.preventDefault();
        const editId = document.getElementById("editProdId").value;
        const name = document.getElementById("prodName").value.trim();
        const pack = document.getElementById("prodPack").value.trim();
        const comp = document.getElementById("prodCompany").value;
        const type = document.getElementById("prodType").value;
        const gst = document.getElementById("prodGst").value;
        const hsnEl = document.getElementById("prodHsn");
        const hsn = hsnEl ? hsnEl.value.trim() : "";
        const csrftoken = document.querySelector('[name=csrfmiddlewaretoken]').value;

        const formData = new FormData();
        formData.append("name", name);
        formData.append("pack_size", pack);
        formData.append("company", comp);
        formData.append("product_type", type);
        formData.append("gst_rate", gst);
        formData.append("hsn_code", hsn);

        const url = editId ? `/product/edit/${editId}/?json=true` : "/product/create/?json=true";

        fetch(url, {
            method: "POST",
            headers: { "X-CSRFToken": csrftoken, "X-Requested-With": "XMLHttpRequest" },
            body: formData
        })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                const prodId = String(data.id);
                productCatalog[prodId] = {
                    name: data.name,
                    pack: data.pack_size,
                    gst: parseFloat(data.gst_rate),
                    hsn: data.hsn_code || "",
                    company_id: data.company_id,
                    product_type_id: data.product_type_id
                };

                const existingIdx = productList.findIndex(p => String(p.id) === prodId);
                if (existingIdx >= 0) {
                    productList[existingIdx].name = data.name;
                    productList[existingIdx].pack = data.pack_size;
                } else {
                    productList.push({ id: data.id, name: data.name, pack: data.pack_size });
                }

                if (!editId || document.getElementById("entryProdId").value === prodId) {
                    document.getElementById("entryProdId").value = data.id;
                    document.getElementById("entryProdSearch").value = data.name + (data.pack_size ? ` (${data.pack_size})` : '');
                    onProductSelectEntryBar(data.id);
                }

                const modalEl = document.getElementById('addProductModal');
                if (modalEl) {
                    const bsModal = getBSModal('addProductModal');
                    if (bsModal) bsModal.hide();
                }
                showToast(`Product "${data.name}" ${editId ? 'updated' : 'added'} successfully!`, "success");
                document.getElementById("entryBatch").focus();
            } else {
                showToast(data.message || "Error saving product.", "danger");
            }
        })
        .catch(err => {
            showToast("Failed to save product.", "danger");
        });
    });

    // ==================== AI SCAN PURCHASE BILL LOGIC ====================
    let currentScannedData = null;
    let scannedItemRows = [];

    function getBSModal(elementId) {
        const el = typeof elementId === 'string' ? document.getElementById(elementId) : elementId;
        if (!el) return null;
        const bs = window.bootstrap || (typeof bootstrap !== 'undefined' ? bootstrap : null);
        if (bs && bs.Modal) {
            return bs.Modal.getInstance(el) || new bs.Modal(el);
        }
        return null;
    }

    function openScanModal() {
        setScanStep(1);
        document.getElementById('scanFileInput').value = '';
        scannedItemRows = [];
        const modal = getBSModal('scanPurchaseModal');
        if (modal) modal.show();
    }

    function setScanStep(stepNum) {
        const step1Pill = document.getElementById('stepPill1');
        const step2Pill = document.getElementById('stepPill2');
        const step3Pill = document.getElementById('stepPill3');
        const step1Body = document.getElementById('scanStep1Body');
        const step2Body = document.getElementById('scanStep2Body');
        const btnRunScan = document.getElementById('btnRunScan');
        const btnApplyScan = document.getElementById('btnApplyScan');
        const btnScanBack = document.getElementById('btnScanBack');

        if (stepNum === 1) {
            if (step1Pill) step1Pill.className = 'scan-step-pill active';
            if (step2Pill) step2Pill.className = 'scan-step-pill';
            if (step3Pill) step3Pill.className = 'scan-step-pill';
            if (step1Body) step1Body.classList.remove('d-none');
            if (step2Body) step2Body.classList.add('d-none');
            if (btnRunScan) btnRunScan.classList.remove('d-none');
            if (btnApplyScan) btnApplyScan.classList.add('d-none');
            if (btnScanBack) btnScanBack.classList.add('d-none');
        } else if (stepNum === 2) {
            if (step1Pill) step1Pill.className = 'scan-step-pill completed';
            if (step2Pill) step2Pill.className = 'scan-step-pill active';
            if (step3Pill) step3Pill.className = 'scan-step-pill';
            if (step1Body) step1Body.classList.add('d-none');
            if (step2Body) step2Body.classList.remove('d-none');
            if (btnRunScan) btnRunScan.classList.add('d-none');
            if (btnApplyScan) btnApplyScan.classList.remove('d-none');
            if (btnScanBack) btnScanBack.classList.remove('d-none');
        } else if (stepNum === 3) {
            if (step1Pill) step1Pill.className = 'scan-step-pill completed';
            if (step2Pill) step2Pill.className = 'scan-step-pill completed';
            if (step3Pill) step3Pill.className = 'scan-step-pill active';
        }
    }

    function processBillScan(presetType = '') {
        const fileInput = document.getElementById('scanFileInput');
        const formData = new FormData();
        const csrftoken = document.querySelector('[name=csrfmiddlewaretoken]').value;

        if (presetType) {
            formData.append('sample_type', presetType);
        } else if (fileInput && fileInput.files && fileInput.files.length > 0) {
            formData.append('bill_file', fileInput.files[0]);
        } else {
            showToast("Please select an invoice file/photo or click a 1-Click AI Preset!", "warning");
            return;
        }

        const scanLoading = document.getElementById('scanLoadingState');
        const scanControls = document.getElementById('scanStep1Controls');
        if (scanLoading) scanLoading.classList.remove('d-none');
        if (scanControls) scanControls.classList.add('d-none');

        fetch('/api/purchase/scan-bill/', {
            method: 'POST',
            headers: { 'X-CSRFToken': csrftoken },
            body: formData
        })
        .then(res => res.json())
        .then(data => {
            if (scanLoading) scanLoading.classList.add('d-none');
            if (scanControls) scanControls.classList.remove('d-none');

            if (data.status === 'success') {
                currentScannedData = data;
                scannedItemRows = [...data.items];

                // Populate Step 2 Header Controls
                const suppEl = document.getElementById('previewSupplierName');
                const invNoEl = document.getElementById('previewInvoiceNo');
                const invDateEl = document.getElementById('previewInvoiceDate');
                const payModeEl = document.getElementById('previewPaymentMode');

                if (suppEl) suppEl.value = data.supplier_name || '';
                if (invNoEl) invNoEl.value = data.invoice_number || '';
                if (invDateEl) invDateEl.value = data.invoice_date || '';
                if (payModeEl && data.payment_mode) payModeEl.value = data.payment_mode;

                // Show Missing Master Alert if any items were not matched
                const missingAlert = document.getElementById('previewMissingAlert');
                const missingCountSpan = document.getElementById('previewMissingCount');
                if (data.missing_count && data.missing_count > 0) {
                    if (missingCountSpan) missingCountSpan.textContent = data.missing_count;
                    if (missingAlert) missingAlert.classList.remove('d-none');
                } else if (missingAlert) {
                    missingAlert.classList.add('d-none');
                }

                renderScannedPreviewTable();
                setScanStep(2);
                showToast(`Bill scanned! Found ${scannedItemRows.length} items. Review and confirm below.`, "success");
            } else {
                showToast(data.message || "Failed to scan bill.", "danger");
            }
        })
        .catch(err => {
            if (scanLoading) scanLoading.classList.add('d-none');
            if (scanControls) scanControls.classList.remove('d-none');
            showToast("Scan error: " + err, "danger");
        });
    }

    function scanBillPreset(presetType) {
        processBillScan(presetType);
    }

    function renderScannedPreviewTable() {
        const tbody = document.getElementById('scannedItemsTableBody');
        const itemCountEl = document.getElementById('previewItemCount');
        if (itemCountEl) itemCountEl.textContent = scannedItemRows.length;
        if (!tbody) return;

        tbody.innerHTML = '';

        if (scannedItemRows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="11" class="text-muted py-4 text-center">No items in preview list.</td></tr>`;
            recalculateScannedTableTotals();
            return;
        }

        scannedItemRows.forEach((item, idx) => {
            const qty = parseInt(item.quantity) || 0;
            const freeQty = parseInt(item.free_quantity) || 0;
            const prate = parseFloat(item.purchase_rate) || 0;
            const mrp = parseFloat(item.mrp) || 0;
            const gst = parseFloat(item.gst_rate) || 0;
            const lineTotal = (qty * prate) * (1 + gst / 100);

            tbody.insertAdjacentHTML('beforeend', `
                <tr id="previewRow-${idx}">
                    <td class="text-muted font-monospace align-middle">${idx + 1}</td>
                    <td class="text-start">
                        <input type="text" class="form-control form-control-sm text-uppercase fw-semibold" id="scannedName-${idx}" value="${item.product_name || ''}">
                    </td>
                    <td>
                        <input type="text" class="form-control form-control-sm text-uppercase font-monospace text-center" id="scannedBatch-${idx}" value="${item.batch_number || ''}">
                    </td>
                    <td>
                        <input type="text" class="form-control form-control-sm text-center" id="scannedExpiry-${idx}" value="${item.expiry_date || ''}" placeholder="MM/YY">
                    </td>
                    <td>
                        <input type="number" class="form-control form-control-sm text-center fw-bold" id="scannedQty-${idx}" value="${qty}" min="0" oninput="recalcScannedRowTotal(${idx})">
                    </td>
                    <td>
                        <input type="number" class="form-control form-control-sm text-center text-success fw-bold" id="scannedFree-${idx}" value="${freeQty}" min="0">
                    </td>
                    <td>
                        <input type="number" step="0.01" class="form-control form-control-sm text-end fw-semibold" id="scannedPrate-${idx}" value="${prate.toFixed(2)}" oninput="recalcScannedRowTotal(${idx})">
                    </td>
                    <td>
                        <input type="number" step="0.01" class="form-control form-control-sm text-end" id="scannedMrp-${idx}" value="${mrp.toFixed(2)}">
                    </td>
                    <td>
                        <input type="number" step="0.01" class="form-control form-control-sm text-center" id="scannedGst-${idx}" value="${gst.toFixed(1)}" oninput="recalcScannedRowTotal(${idx})">
                    </td>
                    <td class="fw-bold text-dark align-middle" id="scannedTotal-${idx}">₹${lineTotal.toFixed(2)}</td>
                    <td class="align-middle">
                        <button type="button" class="btn btn-sm btn-outline-danger border-0 rounded-circle" onclick="deleteScannedRow(${idx})" title="Remove Item">
                            <i class="bi bi-trash-fill"></i>
                        </button>
                    </td>
                </tr>
            `);
        });

        recalculateScannedTableTotals();
    }

    function recalcScannedRowTotal(idx) {
        const qtyEl = document.getElementById(`scannedQty-${idx}`);
        const prateEl = document.getElementById(`scannedPrate-${idx}`);
        const gstEl = document.getElementById(`scannedGst-${idx}`);

        const qty = qtyEl ? (parseInt(qtyEl.value) || 0) : 0;
        const prate = prateEl ? (parseFloat(prateEl.value) || 0) : 0;
        const gst = gstEl ? (parseFloat(gstEl.value) || 0) : 0;
        const lineTotal = (qty * prate) * (1 + gst / 100);

        const totalCell = document.getElementById(`scannedTotal-${idx}`);
        if (totalCell) {
            totalCell.textContent = `₹${lineTotal.toFixed(2)}`;
        }
        recalculateScannedTableTotals();
    }

    function recalculateScannedTableTotals() {
        let totalQty = 0;
        let totalNet = 0;

        scannedItemRows.forEach((item, idx) => {
            const qtyEl = document.getElementById(`scannedQty-${idx}`);
            const prateEl = document.getElementById(`scannedPrate-${idx}`);
            const gstEl = document.getElementById(`scannedGst-${idx}`);

            const qty = qtyEl ? (parseInt(qtyEl.value) || 0) : (parseInt(item.quantity) || 0);
            const prate = prateEl ? (parseFloat(prateEl.value) || 0) : (parseFloat(item.purchase_rate) || 0);
            const gst = gstEl ? (parseFloat(gstEl.value) || 0) : (parseFloat(item.gst_rate) || 0);

            totalQty += qty;
            totalNet += (qty * prate) * (1 + gst / 100);
        });

        const qtySpan = document.getElementById('previewTotalQty');
        const netSpan = document.getElementById('previewTotalNet');
        if (qtySpan) qtySpan.textContent = totalQty;
        if (netSpan) netSpan.textContent = `₹${totalNet.toFixed(2)}`;
    }

    function deleteScannedRow(idx) {
        scannedItemRows.splice(idx, 1);
        renderScannedPreviewTable();
    }

    function clearAllScannedRows() {
        if (confirm("Are you sure you want to clear all extracted rows from preview?")) {
            scannedItemRows = [];
            renderScannedPreviewTable();
        }
    }

    function insertScannedRowToTable(item) {
        let pid = item.product_id;
        let prodName = item.product_name;

        if (!pid || !productCatalog[pid]) {
            if (productList.length > 0) {
                pid = productList[0].id;
            } else {
                pid = Object.keys(productCatalog)[0] || '1';
            }
        }

        const batch = item.batch_number || 'B2401';
        const expiryMask = item.expiry_date || '12/27';
        const expiryReal = resolveExpiryDate(expiryMask) || '2027-12-31';

        const qty = (item.quantity !== undefined && item.quantity !== null && !isNaN(parseInt(item.quantity))) ? Math.max(0, parseInt(item.quantity)) : 0;
        const freeQty = (item.free_quantity !== undefined && item.free_quantity !== null && !isNaN(parseInt(item.free_quantity))) ? Math.max(0, parseInt(item.free_quantity)) : 0;
        const prate = (item.purchase_rate !== undefined && item.purchase_rate !== null && !isNaN(parseFloat(item.purchase_rate))) ? Math.max(0, parseFloat(item.purchase_rate)) : 0.0;
        const discPct = parseFloat(item.discount_percent) || 0;
        const gstPct = parseFloat(item.gst_rate) || 12.0;
        const mrp = parseFloat(item.mrp) || (prate * 1.3);

        const wrateVal = parseFloat(item.wholesale_rate);
        const wrate = (!isNaN(wrateVal) && wrateVal > 0) ? wrateVal : (prate * 1.05);

        const srateVal = parseFloat(item.sale_rate);
        const srate = (!isNaN(srateVal) && srateVal > 0) ? srateVal : (mrp > 0 ? mrp : prate * 1.15);

        const baseTaxable = qty * prate;
        const discAmt = baseTaxable * (discPct / 100);
        const taxableAfterDisc = baseTaxable - discAmt;
        const gstAmt = taxableAfterDisc * (gstPct / 100);
        const lineTotal = taxableAfterDisc + gstAmt;

        const rowId = itemRowCounter++;
        const tableBody = document.querySelector("#invoiceTable tbody");
        if (!tableBody) return;

        const rowHTML = `
            <tr id="item-row-${rowId}" data-taxable="${taxableAfterDisc.toFixed(2)}" data-discount="${discAmt.toFixed(2)}" data-gst="${gstAmt.toFixed(2)}" data-total="${lineTotal.toFixed(2)}">
                <td class="text-start fw-bold">
                    ${prodName}
                    <input type="hidden" name="product[]" value="${pid}">
                </td>
                <td>
                    <code>${batch}</code>
                    <input type="hidden" name="batch_number[]" value="${batch}">
                </td>
                <td>
                    ${expiryMask}
                    <input type="hidden" name="expiry_date[]" value="${expiryReal}">
                </td>
                <td class="fw-bold">${qty}</td>
                <td class="text-muted">+${freeQty}</td>
                <td>${gstPct}%</td>
                <td>₹${prate.toFixed(2)}</td>
                <td>${discPct}%</td>
                <td class="fw-semibold">₹${taxableAfterDisc.toFixed(2)}</td>
                <td>₹${wrate.toFixed(2)}</td>
                <td>₹${srate.toFixed(2)}</td>
                <td>₹${mrp.toFixed(2)}</td>
                <td class="fw-bold text-success">₹${lineTotal.toFixed(2)}</td>
                <td class="text-nowrap">
                    <input type="hidden" name="mrp[]" value="${mrp.toFixed(2)}">
                    <input type="hidden" name="purchase_rate[]" value="${prate.toFixed(2)}">
                    <input type="hidden" name="sale_rate[]" value="${srate.toFixed(2)}">
                    <input type="hidden" name="wholesale_rate[]" value="${wrate.toFixed(2)}">
                    <input type="hidden" name="quantity[]" value="${qty}">
                    <input type="hidden" name="free_quantity[]" value="${freeQty}">
                    <input type="hidden" name="discount_percentage[]" value="${discPct.toFixed(2)}">
                    <input type="hidden" name="total_amount[]" value="${lineTotal.toFixed(2)}">
                    
                    <button type="button" class="btn btn-sm btn-outline-primary border-0 rounded-circle me-1" onclick="editItemRow(${rowId})" title="Edit Item">
                        <i class="bi bi-pencil-fill"></i>
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-danger border-0 rounded-circle" onclick="removeItemRow(${rowId})" title="Delete Item">
                        <i class="bi bi-trash-fill"></i>
                    </button>
                </td>
            </tr>
        `;

        tableBody.insertAdjacentHTML('beforeend', rowHTML);
        const emptyMsg = document.getElementById("emptyTableMessage");
        if (emptyMsg) emptyMsg.classList.add("d-none");
        recalculateOrderSummary();
    }

    function applyScannedBillToInvoice() {
        setScanStep(3);

        const suppNameEl = document.getElementById('previewSupplierName');
        const invNoEl = document.getElementById('previewInvoiceNo');
        const invDateEl = document.getElementById('previewInvoiceDate');
        const payModeEl = document.getElementById('previewPaymentMode');

        const supplierName = suppNameEl ? suppNameEl.value.trim() : '';
        const invoiceNo = invNoEl ? invNoEl.value.trim() : '';
        const invoiceDate = invDateEl ? invDateEl.value.trim() : '';
        const paymentMode = payModeEl ? payModeEl.value : '';

        // 1. Header Information
        if (supplierName) {
            const suppSearch = document.getElementById('supplierSearch');
            if (suppSearch) suppSearch.value = supplierName;
            const matchedSupp = supplierList.find(s => s.name.toLowerCase().includes(supplierName.split(' ')[0].toLowerCase()));
            if (matchedSupp) {
                const suppSel = document.getElementById('supplierSelect');
                if (suppSel) suppSel.value = matchedSupp.id;
            }
        }
        if (invoiceNo) {
            const invNoInput = document.getElementById('invoiceNumber');
            if (invNoInput) invNoInput.value = invoiceNo;
        }
        if (invoiceDate) {
            const invDateInput = document.getElementById('invoiceDate');
            if (invDateInput) invDateInput.value = invoiceDate;
        }
        if (paymentMode) {
            const payTypeInput = document.getElementById('paymentType');
            if (payTypeInput) payTypeInput.value = paymentMode;
        }

        // 2. Insert edited items from table into main purchase entry table
        let loadedCount = 0;
        scannedItemRows.forEach((item, idx) => {
            const nameInput = document.getElementById(`scannedName-${idx}`);
            const batchInput = document.getElementById(`scannedBatch-${idx}`);
            const expiryInput = document.getElementById(`scannedExpiry-${idx}`);
            const qtyInput = document.getElementById(`scannedQty-${idx}`);
            const freeInput = document.getElementById(`scannedFree-${idx}`);
            const prateInput = document.getElementById(`scannedPrate-${idx}`);
            const mrpInput = document.getElementById(`scannedMrp-${idx}`);
            const gstInput = document.getElementById(`scannedGst-${idx}`);

            const prodName = nameInput ? nameInput.value : item.product_name;
            const batchNo = batchInput ? batchInput.value : item.batch_number;
            const expiryDate = expiryInput ? expiryInput.value : item.expiry_date;
            const qty = qtyInput && qtyInput.value !== "" ? Math.max(0, parseInt(qtyInput.value) || 0) : (item.quantity || 0);
            const freeQty = freeInput && freeInput.value !== "" ? Math.max(0, parseInt(freeInput.value) || 0) : (item.free_quantity || 0);
            const prate = prateInput && prateInput.value !== "" ? Math.max(0, parseFloat(prateInput.value) || 0) : (item.purchase_rate || 0);
            const mrp = mrpInput ? parseFloat(mrpInput.value) || (prate * 1.3) : item.mrp;
            const gst = gstInput ? parseFloat(gstInput.value) || 12 : item.gst_rate;

            insertScannedRowToTable({
                product_id: item.product_id,
                product_name: prodName,
                batch_number: batchNo,
                expiry_date: expiryDate,
                quantity: qty,
                free_quantity: freeQty,
                purchase_rate: prate,
                mrp: mrp,
                gst_rate: gst,
                sale_rate: mrp > 0 ? mrp : prate * 1.15,
                wholesale_rate: prate * 1.05,
                discount_percent: 0.0
            });
            loadedCount++;
        });

        const modalEl = document.getElementById('scanPurchaseModal');
        if (modalEl) {
            const modal = getBSModal(modalEl);
            if (modal) modal.hide();
        }

        showToast(`AI Scan purchase loaded successfully! Transferred ${loadedCount} items to invoice.`, "success");
    }
