# User Manual & Standard Operating Procedures (SOP)

> **Official Operating Guide for Petrol Pump Owners, Managers, Cashiers, and Station Attendants.**
> **Location: ShriRam Services Center, Begumpur, Maharashtra.**

---

## 1. Quick Daily Routine Checklist

```
+-----------------------------------------------------------------------------------------+
|                                DAILY STATION ROUTINE                                    |
+-----------------------------------------------------------------------------------------+
| TIME       | ACTION                                                  | MODULE           |
+------------+---------------------------------------------------------+------------------+
| 06:00 AM   | Check oil company price change. Enter rates.            | Dashboard        |
| 08:00 AM   | Shift C handover to Shift A. Check starting readings.   | Daily Data       |
| 11:00 AM   | Take physical dip measurement of 5 underground tanks.   | Machine Data     |
| 04:00 PM   | Shift A handover to Shift B. Count cash & check shortage| Daily Data       |
| 12:00 AM   | Shift B handover to Shift C. Count cash & check shortage| Daily Data       |
| 08:00 AM   | Generate Daily Report & export backup JSON file.        | Reports / Profile|
+-----------------------------------------------------------------------------------------+
```

---

## 2. Step-by-Step Operations

### Step 1: Setting Daily Fuel Prices (6:00 AM)
1. Open the application and navigate to **Dashboard** (`/`).
2. Verify the **Select Date** field (defaults to today).
3. Enter current rates per liter announced by the oil company:
   - **XP95 Rate**: (e.g., `₹106.50`)
   - **MS Rate**: (e.g., `₹104.20`)
   - **HSD Rate**: (e.g., `₹92.80`)
   - **XG Rate**: (e.g., `₹95.10`)
4. Click **"Save Daily Rates"**.
5. The system saves the rates and automatically navigates to **Daily Data**.

---

### Step 2: Logging Shift Operations & Meter Readings
1. On the **Daily Data** page, select the active shift:
   - **Shift A** (8:00 AM - 4:00 PM)
   - **Shift B** (4:00 PM - 12:00 AM)
   - **Shift C** (12:00 AM - 8:00 AM)
2. Verify that **Starting Readings** for all nozzles match the previous shift's closing numbers (automatically carried over).
3. Assign the attending staff member from the **Worker / Employee Dropdown** for each machine (A to H).
4. At the end of the shift, enter the **Closing Reading** for each nozzle.
5. The system instantly calculates:
   - **Selling Liters** = $\text{Closing} - \text{Starting}$
   - **Fuel Amount** = $\text{Selling Liters} \times \text{Rate}$

---

### Step 3: Handling Customer Credit & Cash Collections

#### A. When a customer takes fuel on credit (New Borrower):
1. In the machine card, locate the **NEW BORROWER** section.
2. Select or type the customer's name.
3. Select fuel type (`HSD`, `MS`, `XP95`, or `XG`).
4. Enter either the **Liters** or the **Amount** (the other field calculates automatically).
5. Click **"Send Receipt"** (WhatsApp icon). WhatsApp opens with a formatted credit invoice to send to the customer.

#### B. When a debtor pays back cash (JAMA):
1. Locate the **JAMA / PAYMENT** section.
2. Select the customer's name from the registered list.
3. Enter the cash amount handed over by the customer.
4. Click **"Enter"** to save to ledger or click the **WhatsApp** button to save and send a receipt.
5. *Note: The cash collected is automatically added to the machine revenue that the attendant must surrender.*

---

### Step 4: Shift Cash & Tender Reconciliation
In each machine card:
1. **Cash Denomination**: Count physical currency notes handed in by the attendant and enter the count for each note (₹2000, ₹500, ₹200, ₹100, ₹50, ₹20, ₹10, ₹1). The total cash calculates instantly.
2. **Digital Payments**: Enter total sums received via PhonePe/Paytm QR, POS Card Swipes, and Power Cards.
3. **Branch Drops**: Enter cash dropped directly into SBI or Mahetre Mahila Bank.
4. **Other Outflows**: Enter authorized station expenses or testing fuel liters.
5. **Review Shortage**:
   - If **Shortage is ₹0.00**: Cash matches perfectly (Green).
   - If **Shortage > ₹0.00**: Cash is missing (Red). This amount is automatically logged to the attendant's payroll record.
   - If **Shortage < ₹0.00**: Attendant has surrendered excess money (Blue).

---

### Step 5: Measuring Underground Tanks (Machine Data)
1. Navigate to **Machine Data** (`/machine-data`).
2. Insert physical dip rod into each underground tank manhole and read the mark in centimeters.
3. Enter the reading into the **DIP Scale (CM)** field.
4. The system calculates:
   - **Volume LTR (AUTO)**: Calibrated volume looked up from official strapping table.
   - **DIP Difference**: Compares physical stock against book stock ($\text{Volume} - \text{Closing Stock}$).
5. If Closing Stock is under **5,000 Liters**, place a reorder with the depot immediately.
6. Click **"Save Machine Data"** and optionally **"Export to CSV"**.

---

### Step 6: Worker Advances & Monthly Salary Settlement
1. Navigate to **Worker Data** (`/worker-data`).
2. Select the calendar month.
3. **Issuing an Advance**:
   - Click **"Give Advance"** next to the worker's name.
   - Enter Date, Amount, Payment Mode (Cash / UPI / Cheque), and Purpose Note. Click Save.
4. **Reviewing Staff Ledger**:
   - Click **"View Details"** on any worker row.
   - Review all shifts worked, revenue collected, and shortages incurred.
   - Review all itemized advances taken throughout the month.
   - View **Net Remaining Salary** = $\text{Base Salary} - \text{Advances} - \text{Shortages}$.
5. Click **"Salary Slip"** to download an official Excel payroll statement.

---

### Step 7: Generating Monthly Reports & DSR Registers
1. Navigate to **Reports** (`/reports`).
2. Choose from:
   - **Daily Report**: View single-day combined sales across Shift A, B, and C.
   - **Monthly Report**: View 31-day sales matrix with historical day-specific fuel pricing.
   - **DSR Sheet**: Generate the standard Daily Sales Register required for oil company inspection.
3. Click **"Print Report"** to print directly or **"Download Excel"** to save a formatted `.xlsx` workbook.

---

### Step 8: Station Backup & Disaster Recovery
1. Navigate to **Profile** (`/profile`).
2. Under Data Management, click **"Export Backup"**.
3. Save the downloaded `.json` file to a secure flash drive or Google Drive every week.
4. To restore on a new computer, click **"Import Backup"** and select the file.
