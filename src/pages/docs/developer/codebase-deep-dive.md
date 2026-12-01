# Codebase Deep Dive & Algorithmic Analysis

This document provides a line-level architectural tour of every module, explaining state management, hooks, and core algorithms.

---

## 1. Application Entry & Shell

### `src/main.jsx`
The standard React 18 bootstrap file:
```jsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
```
- Wraps the entire app in `BrowserRouter` enabling declarative URL routing across pages.

---

### `src/App.jsx`
The master layout container:
- **Navigation Configuration**: Declares the primary route table with icons and theme colors:
  - Dashboard (`/`, `Home`)
  - Daily Data (`/daily-data`, `FileText`)
  - Borrower Data (`/borrower-data`, `CreditCard`)
  - Worker Data (`/worker-data`, `Users`)
  - Machine Data (`/machine-data`, `Settings`)
  - Reports (`/reports`, `BarChart3`)
  - Profile (`/profile`, `User`)
- **Responsive Layout**: Uses a fixed-width collapsible sidebar (`lg:translate-x-0`) with mobile drawer overlay.
- **Top App Bar**: Displays station branding (*ShriRam Services Center, Begumpur, Maharashtra*) and hamburger button for mobile devices.

---

## 2. Service Layer: `src/services/localStorage.service.js`

Implements a centralized Singleton pattern (`LocalStorageService`) with defensive JSON wrappers and domain helper methods.

### Key Methods Breakdown
1. **Generic Accessors (`get`, `set`, `delete`)**:
   - `get(key)`: Wraps `localStorage.getItem` in a `try...catch` block, auto-parsing JSON and returning `null` on corruption.
   - `set(key, value)`: Serializes objects with `JSON.stringify` safely.
   - `generateId()`: Combines high-resolution millisecond timestamps with a base-36 random string:
     ```javascript
     generateId() {
       return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
     }
     ```
2. **Fuel Rates API**:
   - `getFuelRates()`, `getFuelRatesByDate(date)`, `saveFuelRates(date, rates)`.
3. **Staff & Payroll API**:
   - `getWorkers()`, `addWorker()`, `updateWorker()`, `deleteWorker()`.
   - `getAllWorkerAdvances()`, `getWorkerAdvances(workerId)`, `addWorkerAdvance()`, `deleteWorkerAdvance()`.
   - `syncWorkerMonthlyAdvance(workerId, monthYear)`: Iterates itemized advances for that month, calculates total, and updates the aggregate `worker.advances[monthYear]` for fast reporting.
   - `addWorkerShortage(workerName, shortageRecord)`: Upserts a shortage record for a given date, machine, and shift.
4. **Credit Customer (Borrower) API**:
   - `getBorrowers()`, `addBorrower()`, `updateBorrower()`, `deleteBorrower()`.
   - `getBorrowerTransactions(borrowerId)`: Reads per-customer key `borrowerTransactions_${borrowerId}`.
   - `addBorrowerTransaction(transaction)`: Inserts transaction to head of array (`unshift`) and invokes `updateBorrowerBalance()`.
   - `updateBorrowerBalance(borrowerId, type, amount)`:
     ```javascript
     if (type === 'DEBT') {
       borrower.balance += amount;
     } else if (type === 'PAYMENT') {
       borrower.balance = Math.max(0, borrower.balance - amount);
     }
     ```
5. **DSR & Shift API**:
   - `getDailyShiftData(date, shift)`: Reads `dailyShift_${date}_${shift}`.
   - `saveDailyShiftData(date, shift, data)`: Writes `dailyShift_${date}_${shift}`.
   - `getMonthlyFuelData(month)`: Queries 31 days, loads shifts A, B, and C, resolves date-specific rates from `getFuelRatesByDate()`, and aggregates product totals.

---

## 3. Underground Tank Calibrations: `src/utils/dipCharts.js`

Petrol pumps measure underground fuel tanks using a physical brass dip rod inserted through the manhole. Because horizontal cylindrical tanks have circular cross-sections, the relationship between depth (dip in cm) and volume (liters) is non-linear.

### Strapping Tables
- `DIP_CHART_15K`: 210 calibrated dip-to-liter calibration steps for 15,000-liter tanks (XP95).
- `DIP_CHART_20K`: 210 calibrated steps for 20,000-liter tanks (HSD 1, HSD 2, MS, XG).
- Each calibration row specifies:
  - `dip`: Immersion reading in centimeters (1 to 210).
  - `volume`: Calibrated volume in liters.
  - `diff`: Rate of volume increase per centimeter.

### Interpolation Algorithm: `lookupDipChart(dipScale, tankCapacity)`
```javascript
export function lookupDipChart(dipScale, tankCapacity) {
    const chart = tankCapacity === 15000 ? DIP_CHART_15K : DIP_CHART_20K;
    const dipValue = Math.round(parseFloat(dipScale));

    if (isNaN(dipValue) || dipValue < 1) {
        return { volume: 0, diff: 0 };
    }

    const entry = chart.find(item => item.dip === dipValue);
    if (entry) {
        return { volume: entry.volume, diff: entry.diff };
    }

    const maxDip = chart[chart.length - 1].dip;
    if (dipValue > maxDip) {
        return { volume: chart[chart.length - 1].volume, diff: chart[chart.length - 1].diff };
    }

    return { volume: 0, diff: 0 };
}
```

---

## 4. Page Modules Deep Dive

### `src/pages/Dashboard.jsx` (Fuel Rates)
- **Role**: Entry point for daily fuel rate updates.
- **Workflow**:
  1. Default date set to today (`YYYY-MM-DD`).
  2. Loads existing rates from `localStorageService.getFuelRatesByDate(selectedDate)`.
  3. Validates that all 4 prices (`xp95`, `ms`, `hsd`, `xg`) are entered.
  4. On save:
     - Persists rates to `petrolpump_fuelRates`.
     - Sets transition indicator `dashboardSelectedDate` in `localStorage`.
     - Automatically routes user to `/daily-data`.

---

### `src/pages/DailyDataNew.jsx` (The DSR Engine)
This is the heart of the operational application (over 2,400 lines of reactive logic).

#### 1. Machine & Nozzle Topology
8 Machines (A through H) with dual dispensing nozzles:
- **A**: `['XG', 'HSD']`
- **B**: `['XG', 'HSD']`
- **C**: `['MS', 'XG']`
- **D**: `['MS', 'XG']`
- **E**: `['XP95', 'HSD']`
- **F**: `['XP95', 'HSD']`
- **G**: `['XP95', 'MS']`
- **H**: `['XP95', 'MS']`

#### 2. Three Continuous Shifts
- **Shift A**: 8:00 AM to 4:00 PM (Morning)
- **Shift B**: 4:00 PM to 12:00 AM (Evening/Midnight)
- **Shift C**: 12:00 AM to 8:00 AM (Night/Graveyard)

#### 3. Meter Reading Calculation Algorithm
```javascript
const recalculateFuelData = (data) => {
    return {
        ...data,
        fuelData: data.fuelData.map(item => {
            const sellingLtr = parseFloat(Math.max(0, item.closingReading - item.startingReading).toFixed(2));
            return {
                ...item,
                sellingLtr: sellingLtr,
                amount: sellingLtr * item.rate
            };
        })
    };
};
```
*Note: Credit fuel issued to New Borrowers is NOT added to sellingLtr because it has already passed through the nozzle meter.*

#### 4. Machine Revenue & Cashflow Balance Formula
```javascript
// Expected Inflow
const machineRevenue = fuelSalesAmount + jamaReceivedAmount;

// Actual Recorded Outflow/Tender
const totalDistributed = cashDenominationsTotal 
                       + digitalPaymentsTotal 
                       + bankDepositsTotal 
                       + otherDeductionsTotal;

// Attendant Shortage / Excess
const shortage = machineRevenue - totalDistributed;
```

#### 5. Automatic Worker Shortage Sync
Whenever an attendant is selected or cashflow is edited, `saveWorkerShortageForMachine(machineId)` computes the exact variance and records it directly to `petrolpump_workerShortages[workerName]`.

---

### `src/pages/BorrowerData.jsx` (Credit Ledger)
- **Role**: Manages customer debt, payment logs, and statement generation.
- **State**:
  - `borrowers`: Loaded from `petrolpump_borrowers`.
  - `transactions`: Aggregated from each borrower's `borrowerTransactions_${id}`.
- **Search & Filter**: Real-time name search and monthly dropdown filtering.
- **WhatsApp Statement Generator**: Opens WhatsApp chat with a complete transaction breakdown and current outstanding balance.
- **Excel Export**: Exports full customer statements with date, transaction type, volume, unit rate, and running balance.

---

### `src/pages/WorkerData.jsx` (Staff Roster & Payroll)
- **Role**: Staff attendance, daily advance management, and monthly net salary reconciliation.
- **Net Salary Formula**:
  $$\text{Net Pay} = \text{Base Salary} - \sum \text{Itemized Advances for Month} - \sum \text{Positive Shift Shortages}$$
- **Advance Management**:
  - Itemized entry modal captures Date, Amount, Payment Mode (Cash, Online / UPI, Cheque), and Notes.
  - Automatically recalculates and updates `worker.advances[YYYY-MM]`.
- **Shift Shortage Inspector**: Expands to display every shift worked by the attendant, including Machine, Date, Shift name, Expected Revenue, Amount Distributed, and Shortage.
- **Salary Slip Excel Export**: Builds formal salary certificates with company name, staff details, deductions, and attendant acknowledgment signatures.

---

### `src/pages/MachineData.jsx` (Tank Stock Reconciliation)
- **Role**: Underground tank stock auditing and DIP variance tracking.
- **Formulas**:
  - $\text{Closing Book Stock} = \text{Opening Stock} + \text{Receipts} - \text{Net Sales}$
  - $\text{Physical Stock} = \text{lookupDipChart}(\text{dipScale}, \text{tankCapacity}).\text{volume}$
  - $\text{DIP Difference} = \text{Physical Stock} - \text{Closing Book Stock}$
- **Low Stock Guard**: Flags visual warnings if Closing Stock drops below 5,000 Liters.

---

### `src/pages/Reports.jsx` (Compliance & Reporting)
Provides three comprehensive report engines:
1. **Daily Report**:
   - Tabbed view: Combined, Shift A, Shift B, Shift C.
   - Summarizes total liters sold per fuel, gross turnover, profit estimates, Jama collections, and cash denomination breakdown.
2. **Monthly Report**:
   - 31-day matrix covering every day of the month.
   - Evaluates date-specific historical rates for each day.
   - Computes month-to-date (MTD) fuel volume, turnover, and gross profit.
3. **DSR Sheet (Daily Sales Register)**:
   - Formatted to match statutory Oil Marketing Company (IOCL / BPCL / HPCL) standards.
   - Exports styled Excel workbooks using `xlsx-js-style` with bordered tables, bold headers, and colored KPI callouts.

---

### `src/pages/Profile.jsx` (Settings & Templates)
- Manages station metadata (`businessName`, `phoneNumber`).
- WhatsApp Message Template editor with live variable tags:
  - `{borrowerName}`
  - `{date}`
  - `{amount}`
  - `{oldBalance}`
  - `{newBalance}`
  - `{liters}`
  - `{fuelType}`
  - `{businessName}`
