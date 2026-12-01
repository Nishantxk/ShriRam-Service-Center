# Feature Specification: Fuel Pricing & Daily Rates

## 1. Feature Purpose

In India, petroleum prices (Petrol and Diesel) are updated dynamically by state-run Oil Marketing Companies (IOCL, BPCL, HPCL) at 6:00 AM every morning. Maintaining accurate date-specific fuel rates is critical for:
- Correct monetary value calculations on dispensing nozzles.
- Credit customer billing invoices.
- Accurate historical monthly audit statements (evaluating day 1 sales at day 1 rates, not current rates).

---

## 2. Fuel Grades Managed

The system tracks 4 retail fuel products:

| Grade Symbol | Full Commercial Name | Description & Market Segment | Typical Margin |
| :--- | :--- | :--- | :--- |
| **XP95** | Extra Premium 95 Octane | High-octane premium petrol for modern BS-VI luxury cars and sports bikes. | ₹4.00 / Liter |
| **MS** | Motor Spirit | Standard regular unleaded petrol for mass passenger vehicles and motorcycles. | ₹3.30 / Liter |
| **HSD** | High Speed Diesel | Standard commercial automotive diesel for trucks, buses, tractors, and SUVs. | ₹2.20 / Liter |
| **XG** | ExtraGreen Diesel | High-cetane, environmentally friendly premium diesel reducing emissions. | ₹2.20 / Liter |

---

## 3. Data Flow & Rate Setting Workflow

```
+-------------------------------------------------------------+
|                Manager logs in at 6:00 AM                   |
+-------------------------------------------------------------+
                              │
                              ▼
+-------------------------------------------------------------+
|                 Opens Dashboard (/)                         |
|  - Selects today's Date                                     |
|  - Inputs: XP95, MS, HSD, XG (in ₹/L)                       |
|  - Validates all 4 inputs > 0.00                            |
+-------------------------------------------------------------+
                              │
                              ▼
+-------------------------------------------------------------+
|              LocalStorage Service Persistence               |
|  - Key: `petrolpump_fuelRates`                              |
|  - Payload: { [date]: { xp95, ms, hsd, xg } }              |
|  - Sets transition flag: `dashboardSelectedDate`            |
+-------------------------------------------------------------+
                              │
                              ▼
+-------------------------------------------------------------+
|         Automatic Redirect to Daily Data (/daily-data)      |
|  - Reads `dashboardSelectedDate`                            |
|  - Automatically hydrates active shift nozzles with rates   |
+-------------------------------------------------------------+
```

---

## 4. Historical Integrity in Monthly Audits

When `Reports.jsx` generates a 31-day Monthly Sales Register, fuel prices fluctuate throughout the month. 

The report engine **does not** apply today's latest rate across past days. Instead, it queries the exact historical rate saved for that specific calendar date via `localStorageService.getFuelRatesByDate(dateStr)`.

If no rate was entered for a specific historical date, the rate is gracefully treated as 0.00 until the manager enters it retroactively, preventing false revenue inflation.
