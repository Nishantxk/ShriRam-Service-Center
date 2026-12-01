# Extending the System & Technical Roadmap

This guide explains how developers can extend the application, add new fuel types, reconfigure dispensing machines, or migrate the architecture from client-side `localStorage` to a centralized cloud database.

---

## 1. Adding a New Fuel Type (e.g., CNG or EV Charging)

To introduce a new fuel grade (for example, **CNG** or **XP100**):

### Step 1: Update Constants in `DailyDataNew.jsx` and `Reports.jsx`
```javascript
// Add CNG to DEFAULT_RATES
const DEFAULT_RATES = {
    XP95: 0.00,
    MS: 0.00,
    XG: 0.00,
    HSD: 0.00,
    CNG: 0.00 // <-- New product
};

// Add margin profit in PROFIT_RATES
const PROFIT_RATES = {
    XP95: 4.00,
    MS: 3.30,
    HSD: 2.20,
    XG: 2.20,
    CNG: 3.50 // <-- New profit per kg/liter
};
```

### Step 2: Assign Fuel to Dispensing Machines
In `MACHINES` array in `DailyDataNew.jsx`:
```javascript
const MACHINES = [
    { id: 'A', name: 'A', fuels: ['XG', 'HSD'] },
    // ...
    { id: 'I', name: 'I', fuels: ['CNG'] } // Add Machine I
];
```

### Step 3: Update Dashboard Inputs (`Dashboard.jsx`)
Add `cng` to `rates` state, and add an input card to the rate form:
```jsx
{ id: 'cng', label: 'CNG Rate (₹/KG)', placeholder: '0.00' }
```

### Step 4: Add Tank Strapping Table in `dipCharts.js`
If the new product is stored in an underground tank, add its strapping table array and register it in `FUEL_TANKS`:
```javascript
export const FUEL_TANKS = [
    // ...
    { id: 'cng1', name: 'CNG Cascade 1', machines: ['I'], capacity: 10000 }
];
```

---

## 2. Adding Custom Payment Methods & Expense Categories

In `DailyDataNew.jsx`, machine cashflow distributions are defined in `initializeShiftData()`:

```javascript
machineCashflowDistribution[machine.id] = {
    digitalPayments: {
        phonepayPaytm: 0,
        swipe: 0,
        powerCard: 0,
        upiQrStatic: 0 // <-- New field
    },
    branch: {
        sbi: 0,
        mahetreMahila: 0,
        hdfcBank: 0    // <-- New bank drop
    },
    otherDistributions: {
        expenses: 0,
        testing: 0,
        pigmy: 0,
        teaSnacks: 0   // <-- New itemized expense
    }
};
```

Then add the corresponding input element inside the distribution grid in `DailyDataNew.jsx`.

---

## 3. Migration Roadmap to Cloud Database (PostgreSQL / Firebase)

Currently, all data resides in the client browser. To scale to a multi-device setup (Manager PC, Cashier Mobile, Owner Tablet), migrate to a backend database:

```
[Current: Client LocalStorage]             [Future: Multi-Device Realtime Cloud]
+---------------------------+              +-------------------------------+
| Single Browser LocalStorage|              | PostgreSQL (Cloud SQL) or     |
| - Zero network setup      |              | Firebase Firestore            |
+---------------------------+              +-------------------------------+
                                                           ^
                                                           | (REST / WebSocket / RPC)
                                           +---------------+---------------+
                                           | Manager Web   | Cashier Tab   |
                                           +---------------+---------------+
```

### Migration Steps:
1. **Abstract `LocalStorageService` to an Async Repository Interface**:
   ```typescript
   export interface IPetrolPumpRepository {
     getDailyShift(date: string, shift: string): Promise<ShiftData>;
     saveDailyShift(date: string, shift: string, data: ShiftData): Promise<boolean>;
     getBorrowers(): Promise<Borrower[]>;
     addBorrowerTransaction(tx: Transaction): Promise<Transaction>;
     // ...
   }
   ```
2. **Implement Dual-Mode Adapter**:
   - `LocalStorageRepository` (offline fallback)
   - `CloudRepository` (PostgreSQL via Express `/api/*` or Firebase Firestore)
3. **Optimistic UI Updates**: Keep the responsive zero-latency UI while syncing mutations in the background.

---

## 4. Role-Based Access Control (RBAC) Architecture

To prevent pump attendants or unauthorized staff from tampering with historical rates or borrower balances, introduce 3 operational roles:

```
+--------------------+---------------------------------------------------------------+
| Role               | Permissions & Access Scopes                                   |
+--------------------+---------------------------------------------------------------+
| Station Owner      | Full access, Rate changes, Salary configuration, Data backup  |
| Shift Manager      | Shift entry, Tank DIP, Jama settlement, Advance logging       |
| Nozzle Attendant   | View-only shift register, WhatsApp receipt generation          |
+--------------------+---------------------------------------------------------------+
```

### Implementation Pattern:
1. Add an `authContext` storing the active user session.
2. Guard sensitive routes (`/worker-data`, `/profile`, `/reports`) behind a `RequireRole` higher-order component.
3. Lock past calendar dates in `DailyDataNew` after a shift is closed by the manager.

---

## 5. Progressive Web App (PWA) Offline Integration

To allow attendants to install the management system directly onto Android tablets or POS terminals like a native app:
1. Register a Service Worker (`sw.js`) via Vite PWA plugin (`vite-plugin-pwa`).
2. Cache application shell (`index.html`, CSS, JavaScript, and icons) via `CacheFirst` strategy.
3. Provide a Web App Manifest (`manifest.json`) specifying:
   - `name`: "ShriRam Petrol Pump"
   - `display`: "standalone"
   - `theme_color`: "#1e40af"
   - `icons`: 192x192 and 512x512 high-resolution pump emblems.
