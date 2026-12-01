# System Architecture — Petrol Pump Management

## 1. Architectural Overview & Design Philosophy

**ShriRam Services Center Petrol Pump Management System** is engineered as a zero-latency, high-reliability, client-side web application. In retail petroleum operations, internet connectivity can be intermittent, while pump attendants and managers require immediate response times when logging meter readings, settling shifts, and calculating physical cash.

The architecture adopts the following core design principles:

1. **Offline-First Local Storage Engine**: All state mutations are persisted synchronously to the browser's origin-isolated `localStorage` through an abstracted service layer (`localStorageService`), ensuring the app operates without external server dependencies.
2. **Deterministic State Modeling**: Complex accounting calculations (such as meter difference, fuel revenue, multi-tender cash reconciliation, and staff shortage deductions) are calculated deterministically via pure functions rather than distributed database triggers.
3. **Continuous Hand-Off State Machine**: Shifts (Shift A 8am-4pm, Shift B 4pm-12am, Shift C 12am-8am) and consecutive calendar dates hand off nozzle meter closing readings to starting readings automatically, preventing human transcription error.
4. **Single Source of Truth for Financials**: Customer credit balances and staff salary balances are derived and maintained via standardized double-entry-style transaction logs.

---

## 2. Component & System Topology Diagram

```
+----------------------------------------------------------------------------------------------------+
|                                         BROWSER RUNTIME                                            |
|                                                                                                    |
|  +----------------------------------------------------------------------------------------------+  |
|  |                                  Application Layout (App.jsx)                                |  |
|  |  +-----------------------+  +-------------------------------------------------------------+  |  |
|  |  |  Collapsible Sidebar  |  |                       Header Bar                            |  |  |
|  |  |  Navigation Items:    |  |  - Station Branding: ShriRam Services Center                |  |  |
|  |  |  - Dashboard (/)      |  |  - Location: Begumpur, Maharashtra                          |  |  |
|  |  |  - Daily Data         |  |  - Responsive Mobile Hamburger Toggle                       |  |  |
|  |  |  - Borrower Data      |  +-------------------------------------------------------------+  |  |
|  |  |  - Worker Data        |  |                      Router Outlet (<Routes>)               |  |  |
|  |  |  - Machine Data       |  |  Active Page Component is mounted here                      |  |  |
|  |  |  - Reports            |  +-------------------------------------------------------------+  |  |
|  |  |  - Profile            |                                                                   |  |
|  |  |  - Documentation      |                                                                   |  |
|  |  +-----------------------+                                                                   |  |
|  +----------------------------------------------------------------------------------------------+  |
|                                                |                                                   |
|                +-------------------------------+-------------------------------+                   |
|                |                               |                               |                   |
|                v                               v                               v                   |
|  +---------------------------+   +---------------------------+   +---------------------------+     |
|  |        Dashboard          |   |       DailyDataNew        |   |        MachineData        |     |
|  |  - Fuel Rate Inputs       |   |  - 8 Machines (A to H)    |   |  - 5 Underground Tanks    |     |
|  |  - XP95, MS, HSD, XG      |   |  - 3 Shifts (A, B, C)     |   |  - CM/MM DIP Rod Lookup   |     |
|  |  - Date-keyed persistence |   |  - Cash Denominations     |   |  - Book vs Dip Variance   |     |
|  |  - Auto-forward to DSR    |   |  - Digital & Bank Drops   |   |  - Low Stock Alerts (<5K) |     |
|  +---------------------------+   |  - Auto Shortage Engine   |   +---------------------------+     |
|                |                 +---------------------------+                 |                   |
|                |                               |                               |                   |
|                |                               v                               |                   |
|                |                 +---------------------------+                 |                   |
|                |                 |      Borrower / Worker    |                 |                   |
|                |                 |      Ledger Modules       |                 |                   |
|                |                 |  - Debt & Jama Logging    |                 |                   |
|                |                 |  - WhatsApp Receipts      |                 |                   |
|                |                 |  - Salary & Deductions    |                 |                   |
|                |                 +---------------------------+                 |                   |
|                |                               |                               |                   |
|                +---------------+---------------+---------------+---------------+                   |
|                                |                               |                                   |
|                                v                               v                                   |
|  +----------------------------------------------------------------------------------------------+  |
|  |                            Singleton LocalStorage Service Engine                             |  |
|  |                                (localStorage.service.js)                                     |  |
|  |  - Key prefixing (`petrolpump_*`)                 - Safe JSON parsing & error fallback       |  |
|  |  - ID Generator: timestamp_randomString           - Cross-module entity migration logic      |  |
|  |  - Aggregation builders (DSR Shift summaries)     - Full JSON Backup & Restore capabilities  |  |
|  +----------------------------------------------------------------------------------------------+  |
|                                                |                                                   |
|                                                v                                                   |
|  +----------------------------------------------------------------------------------------------+  |
|  |                              HTML5 Window LocalStorage Sandbox                               |  |
|  +----------------------------------------------------------------------------------------------+  |
+----------------------------------------------------------------------------------------------------+
                                 |                               |
                                 v                               v
                     +-----------------------+       +-----------------------+
                     |  WhatsApp API Webhook |       |   SheetJS & Print     |
                     |  https://wa.me/{phone}|       |   XLSX & CSS Media    |
                     +-----------------------+       +-----------------------+
```

---

## 3. Component Hierarchy & Module Roles

```
App.jsx (Root Application Component)
├── <header> (Global Station Header)
├── <aside> (Collapsible Sidebar Navigation)
└── <main> (Dynamic Viewport)
    ├── /               -> Dashboard.jsx
    │   ├── Rate Form (XP95, MS, HSD, XG)
    │   ├── Current Rates Grid Cards
    │   └── Toast Feedback Component
    │
    ├── /daily-data     -> DailyDataNew.jsx
    │   ├── Shift Selector Tabs (Shift A, Shift B, Shift C)
    │   ├── Date Picker & Navigation
    │   ├── 8 Machine Cards (Machines A through H)
    │   │   ├── Fuel Meter Table (Starting, Closing, Sold, Rate, Amount)
    │   │   ├── Attendant (Worker) Dropdown Assignment
    │   │   ├── Cash Denomination Matrix (₹2000 down to ₹1)
    │   │   ├── Jama Collection Rows (Borrower selection, amount, WhatsApp)
    │   │   ├── New Borrower Credit Rows (Customer, fuel, volume, WhatsApp)
    │   │   ├── Cashflow Distribution (Digital, Branch, Expenses, Testing)
    │   │   └── Machine Reconciliation Card (Expected vs Distributed vs Shortage)
    │   ├── Shift A+B+C Combined Summary & Audit Card
    │   ├── Government DSR Printable Section
    │   └── Excel Export Engine
    │
    ├── /borrower-data  -> BorrowerData.jsx
    │   ├── Summary Metric Cards (Total Borrowers, Outstanding Debt)
    │   ├── Search & Month Filter
    │   ├── Borrower Add/Edit Modal
    │   └── Borrower Detailed Transaction History & WhatsApp Statement Trigger
    │
    ├── /worker-data    -> WorkerData.jsx
    │   ├── Payroll Summary Metrics (Total Salary, Advances, Shortages, Net Pay)
    │   ├── Month Filter Picker
    │   ├── Worker Roster Table & Inline Expansion
    │   ├── Itemized Advance Modal & Payment Mode Logger
    │   └── Detailed Shift Shortage History & Net Salary Slip Exporter
    │
    ├── /machine-data   -> MachineData.jsx
    │   ├── 5 Underground Tank Cards (XP95 15K, HSD1 20K, HSD2 20K, MS 20K, XG 20K)
    │   ├── Stock Reconciliation Table (Opening, Receipt, Net Sales, Closing)
    │   ├── DIP Rod Measurement Input (CM)
    │   ├── Strapping Chart Volume Interpolation & Variance Calculation
    │   └── CSV Stock Statement Exporter
    │
    ├── /reports        -> Reports.jsx
    │   ├── Report Type Selector (Daily, Monthly, DSR Sheet)
    │   ├── Daily Report View (Combined Shift A/B/C Fuel, Jama, Shortage Breakdown)
    │   ├── Monthly Report View (31-day sales matrix with historical date pricing)
    │   └── DSR Sheet View (Regulatory oil company layout with styled Excel export)
    │
    ├── /profile        -> Profile.jsx
    │   ├── Station Profile Settings (Name, Location, Phone, Email)
    │   └── WhatsApp Template Editor (Receipt interpolation tokens)
    │
    └── /docs           -> Documentation.jsx
        └── Interactive in-app Architecture & User Manual Explorer
```

---

## 4. State Management Lifecycle & Hydration Flow

Because this application does not rely on a backend database, the React component lifecycle is tightly coordinated with the `LocalStorageService`.

### 4.1 Hydration Sequence on Mount
1. **Component Initialization**: When a route component (e.g. `DailyDataNew`) mounts, state is initialized using lazy initializer functions (`useState(() => initializeShiftData())`).
2. **URL & Navigation Intercept**: The component checks for transient inter-page signals (such as `localStorage.getItem('dashboardSelectedDate')` when transitioning from rate setup).
3. **Entity Synchronization**: `useEffect` hooks fetch registered entities:
   - Workers from `localStorageService.getWorkers()`
   - Borrowers from `localStorageService.getBorrowers()`
   - Rates for the selected date from `localStorageService.getFuelRatesByDate(selectedDate)`
4. **Shift Data Hydration & Fallback**:
   - The engine checks for existing saved data for the date: `getDailyShiftData(date, 'Shift A')`.
   - If found: Loads saved readings and re-evaluates fuel rates against latest Dashboard entries.
   - If not found: Executes the **Cross-Date Auto-Sync Algorithm**.

---

## 5. Shift Lifecycle & The Auto-Sync Engine

Petrol pumps operate on a continuous 24-hour cycle. Accurate meter accounting requires that the **Starting Reading** of a shift or day equals the **Closing Reading** of the previous shift or day.

### 5.1 Same-Date Intra-Shift Auto-Sync
Inside `DailyDataNew.jsx`, an effect monitors shift switching:

$$\text{Shift B Starting Reading} \leftarrow \text{Shift A Closing Reading}$$
$$\text{Shift C Starting Reading} \leftarrow \text{Shift B Closing Reading (or Shift A if B is unrecorded)}$$

```javascript
// Intra-Day Cascade:
if (selectedShift === 'Shift B') {
    setShiftBData(prev => ({
        ...prev,
        fuelData: prev.fuelData.map(bItem => {
            const aItem = shiftAData.fuelData.find(a => a.machine === bItem.machine && a.dept === bItem.dept);
            if (aItem && aItem.closingReading > 0 && bItem.startingReading === 0) {
                return { ...bItem, startingReading: aItem.closingReading };
            }
            return bItem;
        })
    }));
}
```

### 5.2 Cross-Date Inter-Day Auto-Sync
When opening a new date (including across month and year boundaries):
1. The engine calculates the previous calendar date:
   $$\text{prevDate} = \text{new Date}(\text{selectedDate} - 1 \text{ day})$$
2. It probes the previous date's shifts in reverse chronological order:
   $$\text{Shift C} \longrightarrow \text{Shift B} \longrightarrow \text{Shift A}$$
3. If closing readings are discovered, they are projected into the new date's **Shift A Starting Readings**:
   $$\text{Today Shift A Starting Reading} = \text{Previous Day Final Shift Closing Reading}$$

This eliminates manual copy-pasting of 16 individual nozzle counter numbers every morning.

---

## 6. External Boundary Integrations

### 6.1 WhatsApp Web Dispatcher (`wa.me/`)
The application integrates with WhatsApp without requiring expensive Twilio or Meta Business API keys by constructing URI-encoded web intents:

```
https://wa.me/<CleanPhoneNumber>?text=<EncodedMessageBody>
```

When an attendant or manager clicks "Send Receipt", the system:
1. Replaces dynamic tokens in the template: `{borrowerName}`, `{date}`, `{amount}`, `{oldBalance}`, `{newBalance}`, `{businessName}`.
2. Formats telephone numbers to international format (e.g. +91).
3. Invokes `window.open(url, '_blank')`.
4. Flags the entry as `sent: true` in the state machine.

### 6.2 SheetJS & Styled Excel Pipelines
The application uses two spreadsheet export engines:
1. **`xlsx` (Standard)**: Fast tabular data export for CSVs, machine dips, and worker reports.
2. **`xlsx-js-style` (Advanced)**: Generates corporate-grade Excel workbooks with custom header colors (navy/gold), centered title banners, cell borders, number formatting, and bolded totals for official oil marketing company (IOCL / BPCL / HPCL) inspection.
