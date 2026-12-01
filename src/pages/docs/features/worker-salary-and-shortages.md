# Feature Specification: Worker Management, Advances & Shift Shortages

## 1. Feature Purpose

Pump attendants handle hundreds of thousands of rupees in cash during each shift. At month-end, payroll requires reconciling:
1. Base monthly agreed wage.
2. Itemized advances taken throughout the month for family or personal emergencies.
3. Daily shift cash shortages (money unaccounted for during shift turnover).

The **Worker Data** module (`src/pages/WorkerData.jsx`) automates this accounting pipeline, eliminating manual payroll disputes.

---

## 2. Shift Shortage Auto-Logging Architecture

Whenever a shift is closed in `DailyDataNew.jsx`, the system identifies the assigned attendant on that machine and computes:

$$\text{Shortage} = \text{Machine Revenue} - \text{Total Distributed Tenders}$$

```
[Machine A - Shift A]
Revenue: ₹45,000 | Tenders Surrendered: ₹44,800 | Shortage: ₹200
Worker Assigned: "Ramesh Patil"
                         │
                         ▼ (Auto-Saved via localStorageService.addWorkerShortage)
Storage: `petrolpump_workerShortages["Ramesh Patil"]`
[ { date: "2026-10-21", machineId: "A", shift: "Shift A", shortage: 200, ... } ]
```

When the manager opens **Worker Data**:
- All shifts worked by "Ramesh Patil" for the selected month are aggregated.
- Only positive shortages ($\text{shortage} > 0$) are summed as recoverable deductions.
- Negative shortages ($\text{shortage} < 0$, or cash surplus) are tracked separately as excess and not penalized.

---

## 3. Itemized Advances Management

Rather than maintaining a single lumped advance number, the system supports detailed daily advance tracking:

- **Storage Key**: `petrolpump_workerAdvances[workerId]`
- **Record Fields**:
  - `date`: Date on which money was disbursed (`YYYY-MM-DD`).
  - `amount`: Numerical advance sum (₹).
  - `paymentMode`: `Cash`, `Online / UPI`, `Cheque`, or `Bank Transfer`.
  - `note`: Purpose (e.g., "Medical emergency", "Child school fee").
- **Auto-Sync to Monthly Aggregate**: Whenever an advance is added or deleted, `syncWorkerMonthlyAdvance()` recalculates total advances for that month and updates `worker.advances[YYYY-MM]`.

---

## 4. The Monthly Net Salary Formula

For any attendant $w$ in calendar month $M$:

$$\text{Base Salary} = w.\text{salary}$$
$$\text{Total Advances} = \sum_{a \in \text{Advances}(w, M)} a.\text{amount}$$
$$\text{Total Shortage Deductions} = \sum_{s \in \text{Shortages}(w, M), s > 0} s.\text{shortage}$$
$$\mathbf{Net\ Payable\ Salary} = \text{Base Salary} - \text{Total Advances} - \text{Total Shortage Deductions}$$

---

## 5. Formal Salary Slip Excel Generation

The module includes an automated Excel salary certificate generator built with SheetJS (`xlsx`). The generated slip includes:
1. Station Header & Begumpur Location.
2. Worker Personal Details (Name, Phone, Base Salary).
3. Itemized Table of Every Advance Taken with date, mode, and reason.
4. Itemized Table of Every Shift Worked with date, machine, shift name, and shortage.
5. Gross Deductions Summary and Final Net Amount Payable.
6. Signature lines for Attendant and Station Manager.
