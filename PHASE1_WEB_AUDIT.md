# Phase 1 Web ERP – Repository Audit

**Source:** `easy-pharma-wholesale-main.zip` (uploaded source snapshot)  
**Requirement basis:** `Nyaldash Pharmacy.txt` (KhataOne requirements)  
**Audit type:** Static source inspection. Runtime checks could not be completed because Django is not installed in the current execution environment.

## 1. Existing implementation found

| Area | Current code evidence | Initial status |
|---|---|---|
| Tenant / firm | `Tenant`, `TenantMiddleware`, `TenantModel`, tenant switch URL | Partial – one active tenant per request; no agency/store hierarchy or store-level links |
| User access | `UserProfile`, `AppFeature`, `UserFeaturePermission`, permission matrix, user CRUD | Partial – feature permissions exist; agency/store scope and field-level hiding need verification/buildout |
| Medicine masters | Company, drug/composition, product type, tax, schedule, product CRUD | Partial – core medicine fields exist; custom fields, barcode, unit catalog and richer search/substitute workflow not verified |
| Batch / expiry / rates | `ProductBatch` has batch, expiry, MRP, purchase/sale/wholesale rates, quantity | Partial – no demonstrated FEFO allocator, godown stock or stock movement ledger |
| Purchase | PO, purchase entry/items, supplier payment, purchase return | Partial – supplier bill import/mapping, duplicate and line validation, opening-stock import not found |
| Sales | Sales invoice/items, invoice print/edit, sales return, delivery management | Partial – quotation, sales order, challan and dedicated credit-note workflow not found |
| Customer / supplier | Customer, supplier, payment, ledger screens | Partial – basic ledgers/outstanding exist; bill-wise allocation/ageing and full books not demonstrated |
| Expenses | Expense category and expense CRUD | Partial – vouchers exist; accounting journal integration not demonstrated |
| GST | GST report and GST calculation utilities | Partial – GSTR-1/3B portal-ready JSON/Excel, GSTIN-wise grouping and period lock not found |
| Reports | Sales, stock, expiry, outstanding, GST, profit, P&L, company/customer/MR reports | Partial – filter/export breadth and group/store consolidated reports are missing or unverified |
| Financial year | Financial year create/close and archive dashboard | Partial – year handling exists; full year-end ledger closing not verified |
| Activity / audit | ActivityLog and activity log list | Partial – soft delete and immutable audit coverage need verification |
| Desktop | `gui.py`, `build_desktop.py`, PyWebView build documentation | Existing wrapper only – not the requested offline local database + sync desktop application |

## 2. Stage 1 web scope gaps from the requirement document

| Requirement | Initial finding | Priority |
|---|---|---|
| One owner login across all agencies/stores | Current Tenant is a firm record; no parent group / agency / store hierarchy found | P0 |
| Separate agency/store GST, accounts and returns | Tenant has GST fields, but multiple firms/stores under one owner and shared-GST grouping are not modelled | P0 |
| Agency/store staff visibility rules | User profile links to a tenant; agency/store assignment and owner-wide selector not found | P0 |
| Per-store feature switches and hidden cost/margin | Feature permissions exist; store-specific configuration and export/print/API field masking not demonstrated | P0 |
| Agency-to-store and agency-to-agency transactions | No inter-firm transaction or mirrored purchase/acceptance workflow found | P0 |
| Medicine master and batch/expiry/pricing | Base masters and batch pricing exist; FEFO, pack conversion validation and expiry workflows need completion | P0 |
| Supplier Excel bill import + reusable column mapping | Not found | P0 |
| Store indent/reorder-to-agency workflow | Not found | P1 |
| Breakage/expiry claim workflow | Purchase/sales returns exist; claim approval, supplier claim ageing and recovery accounting not found | P1 |
| Kits / BOM | Not found | P1 |
| Store-wise ledgers and group books | Customer/supplier ledgers and basic P&L exist; ledger groups, journals, TB, balance sheet and group consolidation not found | P0 |
| Payment reminders / follow-up | Outstanding report exists; follow-up promises, notes and reminder workflow not found | P1 |
| Hotkeys and bulk item edit with preview/undo | Not found | P1 |
| Pharmacy-specific print formats | Existing invoice print templates exist; separate wholesale/retail/challan format requirements need comparison | P1 |
| Owner group dashboard | Existing tenant dashboard exists; group KPIs, store comparison, pending inter-company actions and counter sync not found | P0 |
| GSTR-1 and GSTR-3B portal files | GST report exists; portal-format outputs and GSTIN/store grouping not found | P0 |

## 3. Later stages – do not mix into the first web go-live

- **Stage 2:** Offline store counter billing, local customer history, phased store data migration and store rollout.
- **Stage 3:** GSTR-2B reconciliation and GSTR-9 working.
- **Stage 4:** Full filtered report catalogue, saved filters and exports.
- **Stage 5:** E-way bill and e-invoice workflows (manual portal-file workflow first; paid provider integration only if separately approved).

## 4. Critical technical risks before customer data is loaded

1. `TenantManager.get_queryset()` returns an unfiltered queryset when no tenant is set. This is unsafe as a default for tenant-owned records.
2. `TenantModel.save()` falls back to the first active tenant when request tenant context is absent. This can silently assign records to the wrong firm.
3. `TenantMiddleware` accepts a session tenant ID without visibly checking that the logged-in user is authorized for that tenant. This needs an explicit access check.
4. The current tenant model represents a firm, not the required owner → agency/store → godown hierarchy.
5. No automated tenant-isolation test suite was found in `wholesaleApp/tests.py`.
6. `TIME_ZONE` is `UTC`; India business dates should be reviewed and normally use `Asia/Kolkata`.
7. `TenantEmailConfig.email_host_password` is stored as a normal model field; secrets should be encrypted or stored in a secret manager.

## 5. Test / execution status

- Archive extraction: successful.
- Static file/model/URL inspection: completed for initial audit.
- `python manage.py check`: blocked because Django is not installed in the execution environment (`ModuleNotFoundError: django`).
- Database migrations, automated tests, and browser workflows: not yet executed.

## 6. Recommended implementation order

1. **P0 – Tenant hierarchy and security:** owner/group, agency, store, godown, user assignments, tenant authorization and isolation tests.
2. **P0 – Network transactions:** inter-agency / agency-to-store sales, incoming acceptance, mirrored purchase, returns and reconciliation.
3. **P0 – Inventory controls:** batch/pack handling, FEFO, godown balances, stock ledger, expiry/breakage write-off and transfer.
4. **P0 – Accounts and GST foundation:** ledger groups, bill-wise allocations, journal/contra, trial balance/P&L/balance sheet, GSTIN-wise GSTR-1/3B outputs and period lock.
5. **P0 – Supplier import and opening stock:** saved templates, item matching, duplicate checks and validation preview.
6. **P1 – Stage 1 usability:** reminders, hotkeys, bulk edit, pharmacy print layouts, owner dashboard and UAT.

**Important:** This is a source-level gap assessment, not a claim that every listed workflow has been fully tested. Existing modules should be retained and extended; no wholesale rewrite is recommended.
