# Feature Specification: Underground Tank DIP Calibration & Stock Auditing

## 1. Physical Context & Purpose

Petrol stations store fuel in large underground cylindrical horizontal steel tanks. Because underground tanks are subject to temperature expansion, seepage, evaporation, and decanting losses during tanker unloading, government regulations require daily physical dip measurement.

The **Machine Data** module (`src/pages/MachineData.jsx`) enables station operators to:
1. Log book stock (Opening Stock + Tanker Deliveries - Meter Sales).
2. Measure physical liquid height using a calibrated brass dip stick in centimeters/millimeters.
3. Automatically look up the physical volume in liters using certified strapping charts (`dipCharts.js`).
4. Calculate stock variance (**DIP Difference**) to detect underground leaks, unauthorized siphoning, or thermal shrinkage.
5. Trigger alerts if fuel reserves fall below safety thresholds (< 5,000 Liters).

---

## 2. Underground Tank Fleet Configuration

| Tank ID | Product Name | Total Capacity | Dedicated Machines | Calibration Table |
| :--- | :--- | :--- | :--- | :--- |
| `xp95` | XP 95 Premium | 15,000 Liters | E, F, G, H | `DIP_CHART_15K` |
| `hsd1` | HSD 1 (Diesel Tank 1) | 20,000 Liters | E, F | `DIP_CHART_20K` |
| `hsd2` | HSD 2 (Diesel Tank 2) | 20,000 Liters | A, B | `DIP_CHART_20K` |
| `ms` | MS (Regular Petrol) | 20,000 Liters | C, D, G, H | `DIP_CHART_20K` |
| `xg` | XG (ExtraGreen Diesel) | 20,000 Liters | A, B, C, D | `DIP_CHART_20K` |

---

## 3. Mathematical Principles & DIP Lookup

### Cylindrical Tank Geometry
Because the underground tank is cylindrical and lies horizontally:
- At low dip depths (e.g., 10 cm), 1 cm of height corresponds to a small volume of fuel because the tank bottom is narrow.
- At mid-tank levels (e.g., 100 cm), 1 cm of height corresponds to a much larger volume of fuel because the cylinder width is at its maximum diameter.
- As the liquid approaches the top (e.g., 190 cm), 1 cm of height once again represents a smaller increment.

```
       .--------------------.
     /                        \
    | ------------------------ | <--- Top: Smaller volume per cm
    |                          |
    | ------------------------ | <--- Center: Maximum volume per cm
    |                          |
     \                        /  <--- Bottom: Smaller volume per cm
       '--------------------'
```

For this reason, a simple linear formula ($V = k \cdot h$) cannot be used. The system employs **Strapping Tables** containing 210 distinct empirical volume points calibrated by weights and measures authorities.

### Calculation Equations
$$\text{Calculated Book Stock} = \text{Opening Stock} + \text{Received (Tanker)} - \text{Net Meter Sales}$$
$$\text{Physical Tank Volume} = \text{lookupDipChart}(\text{dipScale}, \text{tankCapacity}).\text{volume}$$
$$\text{DIP Difference (Variance)} = \text{Physical Tank Volume} - \text{Calculated Book Stock}$$

- **Positive Variance**: Physical fuel exceeds book stock (often caused by thermal expansion during hot afternoons).
- **Negative Variance**: Physical fuel is less than book stock (investigated for evaporation, nozzle calibration drift, or underground tank breach).

---

## 4. Low-Stock Safety Threshold
Any tank whose closing stock drops below **5,000 Liters** is visually highlighted with a warning badge, prompting the manager to order a fresh tanker load from the oil depot.
