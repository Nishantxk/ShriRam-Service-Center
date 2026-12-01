# Data Models & Interface Contracts

This document formalizes all entity structures using TypeScript-equivalent interfaces for developers maintaining or extending the codebase.

---

## 1. Fuel & Machine Contracts

```typescript
export type FuelType = 'XP95' | 'MS' | 'HSD' | 'XG';

export type MachineId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

export type ShiftId = 'Shift A' | 'Shift B' | 'Shift C';

export interface FuelRates {
  xp95: number | string;
  ms: number | string;
  hsd: number | string;
  xg: number | string;
}

export interface FuelRatesRegistry {
  [isoDate: string]: FuelRates;
}

export interface MachineConfiguration {
  id: MachineId;
  name: string;
  fuels: FuelType[];
}

export interface FuelNozzleReading {
  id: string;               // e.g. "A_XG"
  machine: MachineId;       // e.g. "A"
  dept: FuelType;           // e.g. "XG"
  startingReading: number;  // Previous shift closing reading
  closingReading: number;   // Current shift final meter reading
  sellingLtr: number;       // Math.max(0, closingReading - startingReading)
  rate: number;             // Unit price per liter
  amount: number;           // sellingLtr * rate
}
```

---

## 2. Cashflow & Shift Operational Contracts

```typescript
export interface CashDenominationEntry {
  denomination: 2000 | 500 | 200 | 100 | 50 | 20 | 10 | 1;
  count: number;
  amount: number; // denomination * count
}

export interface JamaEntry {
  id: string;
  name: string;      // Borrower name
  amount: number;    // Cash collected
  sent?: boolean;    // WhatsApp receipt sent indicator
  saved?: boolean;   // Persisted to borrower ledger
}

export interface NewBorrowerEntry {
  id: string;
  name: string;      // Borrower name
  fuel: FuelType | '';
  liters: number;
  rate: number;
  amount: number;    // liters * rate
  sent?: boolean;    // WhatsApp debit notice sent indicator
}

export interface DigitalPaymentsDistribution {
  phonepayPaytm: number;
  swipe: number;
  powerCard: number;
}

export interface BranchDistribution {
  sbi: number;
  mahetreMahila: number;
}

export interface OtherDistributions {
  expenses: number;
  testing: number;   // Liters dispensed for pump density/measure check
  pigmy: number;
}

export interface MachineCashflowDistribution {
  digitalPayments: DigitalPaymentsDistribution;
  branch: BranchDistribution;
  otherDistributions: OtherDistributions;
}

export interface ShiftOperationalState {
  fuelData: FuelNozzleReading[];
  machineEmployees: Record<MachineId, string>;
  machineCashDenominations: Record<MachineId, CashDenominationEntry[]>;
  machineJama: Record<MachineId, JamaEntry[]>;
  machineNewBorrower: Record<MachineId, NewBorrowerEntry[]>;
  machineCashflowDistribution: Record<MachineId, MachineCashflowDistribution>;
}
```

---

## 3. Worker & Payroll Contracts

```typescript
export type PaymentMode = 'Cash' | 'Online / UPI' | 'Cheque' | 'Bank Transfer';

export interface AdvanceEntry {
  id: string;
  date: string;         // YYYY-MM-DD
  amount: number;
  paymentMode: PaymentMode;
  note: string;
  createdAt: string;    // ISO timestamp
}

export interface WorkerShortageRecord {
  date: string;         // YYYY-MM-DD
  machineId: MachineId;
  shift: ShiftId;
  shortage: number;     // Expected revenue - Total distributed
  revenue: number;      // Machine fuel + Jama
  distributed: number;  // Cash + Digital + Bank + Other
}

export interface Worker {
  id: string;
  name: string;
  phone: string;
  salary: number;       // Base monthly salary
  advances: Record<string, number>; // Legacy or monthly aggregate: { "2026-10": 2500 }
  createdAt: string;
}

export interface WorkerCalculatedStats extends Worker {
  baseSalary: number;
  advanceTaken: number;
  monthAdvances: AdvanceEntry[];
  advanceCount: number;
  monthShortages: WorkerShortageRecord[];
  shortageDeductions: number;
  shortageShiftsCount: number;
  excessTotal: number;
  remaining: number;    // Base salary - Advances - Shortages
}
```

---

## 4. Borrower (Credit Customer) Contracts

```typescript
export type TransactionType = 'DEBT' | 'PAYMENT';

export interface Borrower {
  id: string;
  name: string;
  phone: string;
  balance: number;      // Current outstanding liability
  createdAt: string;
}

export interface BorrowerTransaction {
  id: string;
  borrowerId: string;
  type: TransactionType;
  date: string;         // YYYY-MM-DD
  description: string;  // e.g. "Cash Payment" or "100L HSD Fuel"
  amount: number;
  machineId?: string;
  workerName?: string;
  createdAt: string;
}
```

---

## 5. Underground Tank Stock & DIP Contracts

```typescript
export interface DipChartEntry {
  dip: number;          // Height in centimeters (1 to 210)
  volume: number;       // Volume in liters
  diff: number;         // Rate of change per cm
}

export interface FuelTankConfig {
  id: 'xp95' | 'hsd1' | 'hsd2' | 'ms' | 'xg';
  name: string;
  machines: MachineId[];
  capacity: 15000 | 20000;
}

export interface TankStockRecord {
  openingStock: number;
  received: number;     // Decanted tanker delivery
  netSales: number;     // Total dispensing sales from meters
  closingStock: number; // openingStock + received - netSales
  dipScale: string;     // Dip rod reading in cm
  volumeLtr: number;    // Calibrated volume looked up from dip chart
  dipDifference: number;// volumeLtr - closingStock
  tankCapacity: number;
}
```

---

## 6. Business Profile & Settings Contracts

```typescript
export interface BusinessProfile {
  businessName: string;
  location: string;
  phone: string;
  email: string;
  lastBackupDate?: string | null;
  jamaTemplate?: string;
  borrowerTemplate?: string;
}

export interface MessageTemplates {
  jamaMessage: string;
  newBorrowerMessage: string;
}
```
