# Data Flow & Storage Specifications — Petrol Pump Management

## 1. LocalStorage Architecture & Namespace Discipline

To avoid collisions with other browser applications running on the same origin (such as development servers or shared host environments), all core storage keys adhere to a strict namespace convention:

$$\text{Storage Key} = \text{"petrolpump\_"} + \text{EntityName}$$

Additionally, entity-specific records that require high read/write throughput or partitioning (e.g., individual borrower transaction streams and specific day-shift data) use partitioned key names.

---

## 2. Comprehensive Storage Key Registry & Schemas

### 2.1 Fuel Pricing Registry: `petrolpump_fuelRates`

Stores daily selling rates per liter for all 4 dispensing fuels.

- **Storage Key**: `petrolpump_fuelRates`
- **Data Type**: `Record<ISODateString, FuelRateObject>`
- **Example Payload**:
```json
{
  "2026-10-21": {
    "xp95": "106.50",
    "ms": "104.20",
    "hsd": "92.80",
    "xg": "95.10"
  },
  "2026-10-20": {
    "xp95": "106.50",
    "ms": "104.20",
    "hsd": "92.80",
    "xg": "95.10"
  }
}
```

---

### 2.2 Workers Roster: `petrolpump_workers`

Contains master records for all pump attendants and staff.

- **Storage Key**: `petrolpump_workers`
- **Data Type**: `Array<Worker>`
- **Example Payload**:
```json
[
  {
    "id": "1729524000000_a1b2c3d4e",
    "name": "Ramesh Patil",
    "phone": "9876543210",
    "salary": 18000,
    "advances": {
      "2026-10": 2500
    },
    "createdAt": "2026-10-21T08:00:00.000Z"
  }
]
```

---

### 2.3 Itemized Worker Advances: `petrolpump_workerAdvances`

Maintains itemized records of advances taken on specific dates, with payment modes and notes.

- **Storage Key**: `petrolpump_workerAdvances`
- **Data Type**: `Record<WorkerId, Array<AdvanceEntry>>`
- **Example Payload**:
```json
{
  "1729524000000_a1b2c3d4e": [
    {
      "id": "1729528000000_f5g6h7j8k",
      "date": "2026-10-15",
      "amount": 1500,
      "paymentMode": "Cash",
      "note": "Diwali festival preparation",
      "createdAt": "2026-10-15T10:30:00.000Z"
    },
    {
      "id": "1729532000000_l9m0n1o2p",
      "date": "2026-10-05",
      "amount": 1000,
      "paymentMode": "Online / UPI",
      "note": "Medical emergency",
      "createdAt": "2026-10-05T14:15:00.000Z"
    }
  ]
}
```

---

### 2.4 Worker Shortages & Performance: `petrolpump_workerShortages`

Stores shift-by-shift cash reconciliation records for each attendant.

- **Storage Key**: `petrolpump_workerShortages`
- **Data Type**: `Record<WorkerName, Array<ShortageRecord>>`
- **Example Payload**:
```json
{
  "Ramesh Patil": [
    {
      "date": "2026-10-21",
      "machineId": "A",
      "shift": "Shift A",
      "shortage": 120,
      "revenue": 45280,
      "distributed": 45160
    }
  ]
}
```

---

### 2.5 Borrowers (Credit Customers) Registry: `petrolpump_borrowers`

Stores all registered credit accounts (khata customers) and their active balances.

- **Storage Key**: `petrolpump_borrowers`
- **Data Type**: `Array<Borrower>`
- **Example Payload**:
```json
[
  {
    "id": "1729511000000_q1w2e3r4t",
    "name": "Kasture Transport Co",
    "phone": "9822012345",
    "balance": 14250,
    "createdAt": "2026-10-01T09:00:00.000Z"
  }
]
```

---

### 2.6 Partitioned Borrower Transaction Streams: `borrowerTransactions_{borrowerId}`

Each customer has an isolated transaction log to support fast queries without loading the global database.

- **Storage Key Pattern**: `borrowerTransactions_${borrower.id}`
- **Data Type**: `Array<Transaction>`
- **Example Payload**:
```json
[
  {
    "id": "1729529000000_y6u7i8o9p",
    "borrowerId": "1729511000000_q1w2e3r4t",
    "type": "PAYMENT",
    "date": "2026-10-21",
    "description": "Cash Payment",
    "amount": 5000,
    "machineId": "C",
    "workerName": "Ramesh Patil",
    "createdAt": "2026-10-21T11:45:00.000Z"
  },
  {
    "id": "1729519000000_a2s3d4f5g",
    "borrowerId": "1729511000000_q1w2e3r4t",
    "type": "DEBT",
    "date": "2026-10-20",
    "description": "100L HSD Fuel",
    "amount": 9280,
    "machineId": "B",
    "workerName": "Suresh Kale",
    "createdAt": "2026-10-20T16:20:00.000Z"
  }
]
```

---

### 2.7 Partitioned Daily Shift Worksheet: `dailyShift_{date}_{shift}`

Contains the complete operational state for all 8 machines for a specific date and shift.

- **Storage Key Pattern**: `dailyShift_${date}_${shift}` (e.g. `dailyShift_2026-10-21_Shift A`)
- **Data Type**: `ShiftOperationalState`
- **Payload Structure**:
```json
{
  "fuelData": [
    {
      "id": "A_XG",
      "machine": "A",
      "dept": "XG",
      "startingReading": 45120.5,
      "closingReading": 45310.2,
      "sellingLtr": 189.7,
      "rate": 95.10,
      "amount": 18040.47
    },
    {
      "id": "A_HSD",
      "machine": "A",
      "dept": "HSD",
      "startingReading": 89200.0,
      "closingReading": 89540.8,
      "sellingLtr": 340.8,
      "rate": 92.80,
      "amount": 31626.24
    }
  ],
  "machineEmployees": {
    "A": "Ramesh Patil",
    "B": "Suresh Kale"
  },
  "machineCashDenominations": {
    "A": [
      { "denomination": 2000, "count": 2, "amount": 4000 },
      { "denomination": 500, "count": 48, "amount": 24000 },
      { "denomination": 200, "count": 30, "amount": 6000 },
      { "denomination": 100, "count": 45, "amount": 4500 },
      { "denomination": 50, "count": 20, "amount": 1000 },
      { "denomination": 20, "count": 15, "amount": 300 },
      { "denomination": 10, "count": 25, "amount": 250 },
      { "denomination": 1, "count": 10, "amount": 10 }
    ]
  },
  "machineJama": {
    "A": [
      { "id": "1", "name": "Kasture Transport Co", "amount": 5000, "sent": true, "saved": true }
    ]
  },
  "machineNewBorrower": {
    "A": [
      { "id": "1", "name": "Deepak Sugar Factory", "fuel": "HSD", "liters": 150, "rate": 92.80, "amount": 13920, "sent": true }
    ]
  },
  "machineCashflowDistribution": {
    "A": {
      "digitalPayments": {
        "phonepayPaytm": 8500,
        "swipe": 4200,
        "powerCard": 0
      },
      "branch": {
        "sbi": 15000,
        "mahetreMahila": 0
      },
      "otherDistributions": {
        "expenses": 450,
        "testing": 250,
        "pigmy": 0
      }
    }
  }
}
```

---

### 2.8 Underground Tank Stock & DIP: `machineData_{date}`

Stores daily dip measurement and stock reconciliation figures for all 5 storage tanks.

- **Storage Key Pattern**: `machineData_${date}`
- **Payload Structure**:
```json
{
  "xp95": {
    "openingStock": 11200,
    "received": 0,
    "netSales": 950,
    "closingStock": 10250,
    "dipScale": "119",
    "volumeLtr": 10245,
    "dipDifference": -5,
    "tankCapacity": 15000
  },
  "hsd1": {
    "openingStock": 16500,
    "received": 10000,
    "netSales": 4500,
    "closingStock": 22000,
    "dipScale": "183",
    "volumeLtr": 20019.7,
    "dipDifference": 19.7,
    "tankCapacity": 20000
  }
}
```

---

### 2.9 Station Profile & Message Templates: `petrolpump_businessProfile` & `messageTemplates`

- **Key**: `petrolpump_businessProfile`
```json
{
  "businessName": "ShriRam Services Center",
  "location": "Begumpur, Maharashtra",
  "phone": "+917350939585",
  "email": "shriram.services@gmail.com",
  "lastBackupDate": "2026-10-21T10:00:00.000Z"
}
```
- **Key**: `messageTemplates`
```json
{
  "jamaMessage": "*Payment Receipt*\nName: {borrowerName}\nDate: {date}\nAmount Paid: ₹{amount}\nPrevious Balance: ₹{oldBalance}\nNew Balance: ₹{newBalance}\n\nThank you for your payment!\n– {businessName}",
  "newBorrowerMessage": "⛽ *Fuel Purchase Receipt*\nName: {borrowerName}\nDate: {date}\nFuel: {fuelType}\nQuantity: {liters} Litres\nAmount: ₹{amount}\nPrevious Balance: ₹{oldBalance}\nNew Balance: ₹{newBalance}\n\nThank you for your purchase! ⛽\n– {businessName}"
}
```

---

## 3. End-to-End Data Propagation Matrix

| Source Event / User Action | Origin Component | Direct Storage Write | Cascading Updates & Side Effects | Consumer Components |
| :--- | :--- | :--- | :--- | :--- |
| **Save Fuel Rates** | `Dashboard.jsx` | `petrolpump_fuelRates[date]` | Sets `dashboardSelectedDate` transit flag; triggers auto-redirect | `DailyDataNew`, `Reports` (Daily/Monthly) |
| **Enter Closing Meter Reading** | `DailyDataNew.jsx` | `dailyShift_{date}_{shift}` | Calculates `sellingLtr = Closing - Starting`; updates `amount = sellingLtr * rate` | `DailyDataNew`, `Reports` |
| **Assign Worker to Machine** | `DailyDataNew.jsx` | `dailyShift_{date}_{shift}` | Creates/updates shift record in `petrolpump_workerShortages[workerName]` | `WorkerData.jsx` |
| **Save Jama Payment** | `DailyDataNew.jsx` | `borrowerTransactions_{id}` | Decrements `borrower.balance`; updates `petrolpump_borrowers`; adds to machine revenue; recalculates shortage | `BorrowerData`, `DailyDataNew`, `WorkerData` |
| **Save New Borrower Credit** | `DailyDataNew.jsx` | `borrowerTransactions_{id}` | Increments `borrower.balance`; updates `petrolpump_borrowers`; triggers WhatsApp URI | `BorrowerData`, `DailyDataNew` |
| **Modify Cash / Digital Tender** | `DailyDataNew.jsx` | `dailyShift_{date}_{shift}` | Updates `totalDistributed`; recalculates `shortage = revenue - totalDistributed`; syncs to worker record | `DailyDataNew`, `WorkerData` |
| **Record Staff Advance** | `WorkerData.jsx` | `petrolpump_workerAdvances` | Aggregates monthly total; syncs `worker.advances[monthYear]`; updates Net Salary Remaining | `WorkerData.jsx` |
| **Enter Tank DIP Measurement** | `MachineData.jsx` | `machineData_{date}` | Looks up calibrated volume in `dipCharts.js`; computes `dipDifference = volume - closingStock` | `MachineData.jsx` |
| **Change Date in Reports** | `Reports.jsx` | *(Read-Only)* | Fetches date-specific fuel rates from `petrolpump_fuelRates`; sums liters across Shift A, B, and C | `Reports.jsx` |

---

## 4. Disaster Recovery: Backup Export & Restore Format

The `LocalStorageService` provides complete system serialization via `exportAllData()`. When a manager clicks **"Export Backup"**, the system generates a JSON document containing every store:

```json
{
  "petrolpump_fuelRates": { ... },
  "petrolpump_workers": [ ... ],
  "petrolpump_workerAdvances": { ... },
  "petrolpump_workerShortages": { ... },
  "petrolpump_borrowers": [ ... ],
  "petrolpump_dailyShifts": { ... },
  "petrolpump_machineData": { ... },
  "petrolpump_businessProfile": { ... },
  "metadata": {
    "version": "1.0",
    "exportedAt": "2026-10-21T10:45:00.000Z",
    "station": "ShriRam Services Center, Begumpur"
  }
}
```

When importing:
1. JSON structure is parsed and validated.
2. Keys are iterated and loaded into `localStorage`.
3. Application state reloads instantly without page refresh or data loss.
