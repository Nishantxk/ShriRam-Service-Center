# Feature Specification: Reports & Analytics Engine

## 1. Feature Purpose

The **Reports** module (`src/pages/Reports.jsx`) aggregates multi-shift operations, historical fuel pricing, and cash reconciliation into three audit-ready formats required by station owners, chartered accountants, and oil company territory managers:

1. **Daily Report**: Immediate 24-hour snapshot of sales, collections, and tenders.
2. **Monthly Report**: Complete calendar-month financial and volumetric ledger.
3. **Daily Sales Register (DSR) Sheet**: Regulatory format required for government compliance and petroleum licensing inspection.

---

## 2. Daily Report Breakdown

The Daily Report aggregates **Shift A**, **Shift B**, and **Shift C** for any chosen date into a unified summary:

- **Fuel Volume & Profit Table**:
  - Breakdown by grade (XP95, MS, HSD, XG).
  - Shift A liters, Shift B liters, Shift C liters, Total 24h Liters.
  - Selling Rate applicable for that date.
  - Gross Fuel Turnover (₹).
  - Estimated Station Commission / Gross Profit (₹) based on configured profit margins:
    - XP95: ₹4.00/L
    - MS: ₹3.30/L
    - HSD: ₹2.20/L
    - XG: ₹2.20/L
- **Jama Received**: Sum of all credit debt collected across the 3 shifts.
- **Combined Cash Denominations**: Consolidated breakdown of all physical banknotes counted across the 8 machines and 3 shifts.
- **Tender Reconciliations**: Total digital collections, bank branch deposits, and station expenses.

---

## 3. Monthly Report Matrix & Historical Pricing Engine

The Monthly Report displays a 31-day accounting grid where each row represents one calendar date:

```
+------------+---------+---------+---------+---------+-------------+---------------+
| Date       | XP95(L) | MS (L)  | HSD (L) | XG (L)  | Total Liters| Total Turnover|
+------------+---------+---------+---------+---------+-------------+---------------+
| 2026-10-01 |   450.0 |  1850.0 |  5200.0 |  2100.0 |      9600.0 |   ₹9,25,400.00|
| 2026-10-02 |   520.0 |  1920.0 |  4980.0 |  2050.0 |      9470.0 |   ₹9,12,680.00|
| ...        |     ... |     ... |     ... |     ... |         ... |            ...|
| TOTAL (MTD)| 14,200L | 58,400L |162,100L | 64,800L |    299,500L | ₹2,88,40,000  |
+------------+---------+---------+---------+---------+-------------+---------------+
```

### Historical Price Matching Logic
When calculating turnover on Day $d$:
$$\text{Day Turnover} = \sum_{f \in \text{Fuels}} \text{Liters Sold}(f, d) \times \text{Rate}(f, d)$$

`LocalStorageService.getMonthlyFuelData(month)` pulls the exact rates stored for that specific date ($d$) rather than using the current day's rate, ensuring absolute accounting accuracy even during high-volatility price periods.

---

## 4. DSR Sheet & Styled Excel Generation (`xlsx-js-style`)

Government and oil marketing company inspectors require physical registers printed in specific standardized column layouts.

The application uses `xlsx-js-style` to generate pre-styled Excel workbooks directly in the browser:
- Navy blue header rows with bold white text.
- Full grid borders on all accounting cells.
- Right-aligned Indian Rupee currency formats (`₹#,##0.00`).
- Bold summary totals on footers.
- Dual printable views: One-click browser PDF printing (`window.print()`) via responsive `@media print` stylesheets, and direct binary `.xlsx` download.
