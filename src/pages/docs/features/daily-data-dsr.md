# Feature Specification: Daily Sales Register (DSR) & Shift Operations

## 1. Feature Purpose & Operational Context

The **Daily Sales Register (DSR)** module (`src/pages/DailyDataNew.jsx`) is the core operational hub of the petrol pump management system. In high-throughput fuel stations, 8 dispensing machines operate simultaneously across 3 non-stop shifts every day.

The DSR module tracks:
- Starting and closing meter readings for 16 separate nozzles.
- Automatic subtraction of opening numbers to calculate exact volume sold.
- Physical cash counting broken down by Indian Rupee currency denominations.
- Jama (credit payments collected from khata customers at the pump island).
- New Borrower fuel credit issued to registered clients.
- Multi-channel cash distributions (digital QR payments, card POS swipes, bank cash drops, and station operational expenses).
- Attendant-level cash shortage or surplus detection.

---

## 2. Shift Hierarchy & Timings

Operations are divided into three 8-hour shift intervals:

| Shift Name | Operational Hours | Time Badge | Role & Characteristics |
| :--- | :--- | :--- | :--- |
| **Shift A** | `8:00 AM to 4:00 PM` | 🌅 Morning Shift | Peak commercial & agricultural rush; high cash volume. |
| **Shift B** | `4:00 PM to 12:00 AM (Midnight)` | 🌆 Evening Shift | High commuter traffic; substantial digital & UPI payments. |
| **Shift C** | `12:00 AM (Midnight) to 8:00 AM` | 🌙 Night Shift | Long-haul freight trucks & buses; heavy diesel (HSD/XG) sales. |

---

## 3. Dispensing Machines & Dual-Nozzle Mapping

The station features 8 multi-product dispensing units:

```
[Machine A] -> [XG Nozzle]  &  [HSD Nozzle]
[Machine B] -> [XG Nozzle]  &  [HSD Nozzle]
[Machine C] -> [MS Nozzle]  &  [XG Nozzle]
[Machine D] -> [MS Nozzle]  &  [XG Nozzle]
[Machine E] -> [XP95 Nozzle] & [HSD Nozzle]
[Machine F] -> [XP95 Nozzle] & [HSD Nozzle]
[Machine G] -> [XP95 Nozzle] & [MS Nozzle]
[Machine H] -> [XP95 Nozzle] & [MS Nozzle]
```

---

## 4. Meter Calculations & The Credit Sale Accounting Principle

### Meter Sales
For each nozzle $i$:
$$\text{Liters Sold}_i = \max(0, \text{Closing Reading}_i - \text{Starting Reading}_i)$$
$$\text{Revenue}_i = \text{Liters Sold}_i \times \text{Unit Selling Rate}_i$$

### Critical Accounting Rule: Why New Borrower Volume is NOT Added
A common mistake in petrol pump accounting software is adding credit fuel volume to total meter volume. 

**Rule**: *When fuel is dispensed to a credit customer (New Borrower), that fuel passes through the nozzle meter.*
Therefore, the mechanical counter already registers the dispensed liters in $\text{Closing Reading} - \text{Starting Reading}$. 
Recording a "New Borrower" entry serves solely to:
1. Identify the debtor.
2. Increment the customer's balance in the credit ledger.
3. Transmit a WhatsApp billing notification.

It does **not** increase station fuel sales volume, avoiding double-counting.

---

## 5. Cashflow Distribution & Attendant Shortage Audit

At the conclusion of each shift, the attendant surrenders cash and vouchers. The system reconciles inflows against surrendered tenders:

### Inflow (Expected Machine Money)
$$\text{Expected Inflow} = \sum \text{Fuel Meter Revenue} + \sum \text{Jama (Cash Paid by Debtors)}$$

### Surrendered Outflow (Actual Tenders)
1. **Physical Cash**: Total of cash denomination matrix:
   $$\text{Cash Total} = (c_{2000} \times 2000) + (c_{500} \times 500) + (c_{200} \times 200) + \dots + (c_1 \times 1)$$
2. **Digital Payments**:
   - PhonePe / Paytm / GPay QR
   - Card Swipes (EDC POS)
   - Power Card fleet transactions
3. **Branch Deposits / Bank Drops**:
   - Cash transferred directly to State Bank of India (SBI) account
   - Cash deposited into Mahetre Mahila Bank account
4. **Other Outflows**:
   - Authorized daily expenses (station maintenance, generator diesel, tea)
   - Pump testing fuel (liters drawn into certified 5L can for accuracy checks)
   - Pigmy daily deposit collections

### The Shortage Equation
$$\text{Total Surrendered} = \text{Cash Total} + \text{Digital Total} + \text{Branch Drops} + \text{Other Outflows}$$
$$\text{Shortage} = \text{Expected Inflow} - \text{Total Surrendered}$$

- **Positive Shortage ($\text{Shortage} > 0$)**: Cash is missing. The system flags this in red and automatically records the shortage under the attendant's name in `petrolpump_workerShortages`.
- **Negative Shortage / Surplus ($\text{Shortage} < 0$)**: Attendant surrendered more cash than expected.

---

## 6. Intra-Day & Cross-Date Auto-Sync Logic

The system maintains continuous meter integrity without requiring attendants to re-enter starting counters:

```
[Day 1 - Shift A] Closing: 500.00
       │
       ▼ (Intra-day auto-sync)
[Day 1 - Shift B] Starting: 500.00  Closing: 750.00
       │
       ▼ (Intra-day auto-sync)
[Day 1 - Shift C] Starting: 750.00  Closing: 920.00
       │
       ▼ (Cross-date auto-sync across midnight)
[Day 2 - Shift A] Starting: 920.00
```
