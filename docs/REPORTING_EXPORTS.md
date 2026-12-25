# Reporting and Exports Specification

*Last updated: 2026-12-25*

**Status Legend:** ✅ Done | 🔄 In Progress | ❌ Planned

> **Current State:** Report stub components exist in the web app, but no actual Excel/PDF/CSV generation has been implemented. All 21 reports below are **planned (❌)** unless stated otherwise.

---

## Overview

All reports are generated server-side by the Workers API and returned as downloadable files. The web app provides filter UI and triggers the download.

**Planned report endpoint pattern:**
```
GET /api/v1/reports/{report-name}?format={excel|pdf|csv}&from=2026-01-01&to=2026-12-31
```

**Technology choices (planned):**
- Excel (`.xlsx`): `xlsx` library (ExcelJS or SheetJS)
- PDF: Cloudflare Worker + HTML → PDF or pre-formatted text
- CSV: Native string generation

---

## Dairy Reports

### 1. Daily Milk Summary Report
| Property | Value |
|---|---|
| **Description** | Total milk production per cow for a selected date |
| **Filters** | Date (single), Shed |
| **Columns** | Cow ID, Ear Tag, Cow Name, Shed, Morning (L), Evening (L), Afternoon (L), Total (L), Rejected (L), Saleable (L), Fat %, SNF %, Withholding (Y/N), Recorded By |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 2. Cow-Wise Milk Report
| Property | Value |
|---|---|
| **Description** | Milk production trend for a single cow over a date range |
| **Filters** | Cow ID/Ear Tag, Date range |
| **Columns** | Date, Morning (L), Evening (L), Afternoon (L), Total (L), Rejected (L), Fat %, SNF %, Saleable, Notes |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 3. Monthly Milk Summary
| Property | Value |
|---|---|
| **Description** | Month-wise total production, average per cow, fat, SNF |
| **Filters** | Month, Year |
| **Columns** | Date, Total Cows Milked, Morning Total (L), Evening Total (L), Day Total (L), Rejected (L), Avg Fat %, Avg SNF % |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 4. Milk Withholding Register
| Property | Value |
|---|---|
| **Description** | All withholding periods — active and historical |
| **Filters** | Date range, Status (active/released/expired) |
| **Columns** | Cow ID, Ear Tag, Medicine Name, Start Date, Release Date, Actual Release Date, Status, Withheld Qty (L), Prescription Ref |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 5. Cow Register
| Property | Value |
|---|---|
| **Description** | Complete list of all cows with current status |
| **Filters** | Status, Shed, Breed |
| **Columns** | Cow ID, Ear Tag, Name, Breed, DOB, Purchase Date, Shed, Lactation No, Status, Health Status, Breeding Status |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 6. Calf Register
| Property | Value |
|---|---|
| **Description** | Complete list of calves with mother, age, status |
| **Filters** | Status, Sex, Date range |
| **Columns** | Calf ID, Ear Tag, Name, Mother Ear Tag, DOB, Age (days), Sex, Breed, Birth Weight (kg), Current Weight (kg), Shed, Status |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 7. Breeding Register
| Property | Value |
|---|---|
| **Description** | Full breeding event log per cow |
| **Filters** | Date range, Event type |
| **Columns** | Date, Cow ID, Ear Tag, Event Type, Bull/Semen Type, Vet Name, Result, Expected Calving, Notes |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

## Medicine and Health Reports

### 8. Medicine Usage Report
| Property | Value |
|---|---|
| **Description** | Medicine consumption — quantity used, cost, by animal |
| **Filters** | Date range, Medicine item, Animal (cow/calf) |
| **Columns** | Date, Animal (ID/Ear Tag), Medicine Name, Batch No, Quantity Used, Unit, Cost, Administered By, Prescription Ref |
| **Formats** | Excel, PDF, CSV |
| **Status** | ❌ Planned |

---

### 9. Medicine Stock Report
| Property | Value |
|---|---|
| **Description** | Current stock levels, batch-wise, with expiry |
| **Filters** | Category, Expiry within N days |
| **Columns** | Medicine Name, Category, Current Stock, Unit, Reorder Level, Batch No, Purchase Date, Expiry Date, Remaining Qty, Supplier |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 10. Health Observation Register
| Property | Value |
|---|---|
| **Description** | All health observations — symptoms, severity, outcome |
| **Filters** | Date range, Severity, Animal (cow/calf) |
| **Columns** | Date, Animal, Symptom, Severity, Temperature, Duration (hrs), Requires Vet, Recovery Status, Reported By |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

## Feed Reports

### 11. Feed Consumption Report
| Property | Value |
|---|---|
| **Description** | Feed distributed per cow/calf/shed over a period |
| **Filters** | Date range, Feed type, Entity (cow/calf/shed) |
| **Columns** | Date, Feed Name, Category, Entity Type, Entity Label, Session, Quantity (kg), Cost, Distributed By |
| **Formats** | Excel, CSV |
| **Status** | ❌ Planned |

---

### 12. Feed Stock Report
| Property | Value |
|---|---|
| **Description** | Feed stock levels and transaction history |
| **Filters** | Feed item, Date range, Transaction type |
| **Columns** | Feed Name, Category, Current Stock, Unit, Reorder Level, Transaction Type, Date, Quantity, Cost, Supplier |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

## Cleaning and Dung Reports

### 13. Cleaning Register
| Property | Value |
|---|---|
| **Description** | Cleaning task completion log |
| **Filters** | Date range, Task type, Status, Worker |
| **Columns** | Date, Task Type, Entity, Scheduled Time, Actual Start, Actual Finish, Worker Name, Status, Verified By, Materials Used |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 14. Dung Collection and Sales Register
| Property | Value |
|---|---|
| **Description** | Dung collected and sold with revenue summary |
| **Filters** | Date range |
| **Columns (Collection)** | Date, Source, Quantity, Unit, Worker, Storage Location, Processing Type |
| **Columns (Sales)** | Date, Customer, Quantity, Unit, Rate, Total Amount, Amount Received, Payment Date |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

## HR Reports

### 15. Worker Attendance Sheet
| Property | Value |
|---|---|
| **Description** | Monthly attendance register for all employees |
| **Filters** | Month, Year, Industry/Department |
| **Columns** | Employee Code, Name, Department, Day 1 … Day 31 (P/A/H/L), Working Days, Present Days, Absent Days, Half Days, Leave Days |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 16. Payroll Summary Report
| Property | Value |
|---|---|
| **Description** | Monthly payroll for all employees |
| **Filters** | Month, Year |
| **Columns** | Employee Code, Name, Basic Salary, Allowances, Deductions, Advance Deducted, Net Salary, Payment Method, Status |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

## Finance Reports

### 17. Farm Income and Expense Summary
| Property | Value |
|---|---|
| **Description** | P&L-style summary by industry |
| **Filters** | Date range, Industry |
| **Columns** | Account Category, Account Name, Amount (Debit), Amount (Credit), Balance |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 18. Supplier Statement
| Property | Value |
|---|---|
| **Description** | Account statement for a supplier — bills and payments |
| **Filters** | Supplier, Date range |
| **Columns** | Date, Reference, Description, Debit, Credit, Balance |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 19. Customer Statement
| Property | Value |
|---|---|
| **Description** | Account statement for a customer — invoices and receipts |
| **Filters** | Customer, Date range |
| **Columns** | Date, Reference, Description, Debit, Credit, Balance |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 20. Journal Report (General Ledger)
| Property | Value |
|---|---|
| **Description** | All posted journal entries in a date range |
| **Filters** | Date range, Industry, Account |
| **Columns** | Entry No, Date, Description, Reference, Account Code, Account Name, Debit, Credit |
| **Formats** | Excel, PDF |
| **Status** | ❌ Planned |

---

### 21. Daily Farm Income/Expense Summary
| Property | Value |
|---|---|
| **Description** | Operational revenue and cost for a single day — milk sales, feed cost, medicine cost, dung revenue, labour |
| **Filters** | Date (single) |
| **Columns** | Category, Sub-category, Amount, Notes |
| **Summary rows** | Total Revenue, Total Cost, Net Margin |
| **Formats** | PDF (printable daily summary) |
| **Status** | ❌ Planned |

---

## Implementation Notes

1. All reports should respect multi-tenant isolation (`company_id` filter)
2. Workers 10ms CPU limit may require streaming for large datasets
3. Excel generation adds ~300KB to Worker bundle size (consider splitting to a separate Worker)
4. Reports should be paginated for data >10,000 rows
5. Report access should be restricted to `owner` / `partner` / `manager` roles
