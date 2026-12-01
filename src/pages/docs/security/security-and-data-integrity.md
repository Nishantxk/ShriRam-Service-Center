# Security, Data Integrity & Disaster Recovery

## 1. Threat Model & Security Posture

**ShriRam Services Center Petrol Pump Management** operates as a client-side Single-Page Application (SPA) utilizing browser `localStorage`. In retail petroleum settings, this architecture presents distinct security characteristics:

### Strengths of the Local Storage Architecture
1. **Air-Gapped Operation**: Because all operations run client-side, sensitive station revenue, cash counts, and staff payroll records are never transmitted over public Wi-Fi or unencrypted cellular networks.
2. **Zero Cloud Credential Exposure**: There are no database passwords, Firebase admin keys, or third-party cloud secrets compiled into client bundles or stored in `.env.example`.
3. **Same-Origin Policy (SOP) Enforcement**: The browser strictly restricts `localStorage` access to the exact origin (`scheme://host:port`) hosting the application. Cross-site scripts running on external domains cannot read or modify station ledgers.

---

## 2. Potential Attack Vectors & Mitigations

| Threat / Risk | Vulnerability Vector | Implemented Mitigation | Recommended Future Hardening |
| :--- | :--- | :--- | :--- |
| **Browser Cache Clearing** | Accidental "Clear Browsing Data" by staff erases `localStorage`. | Unified JSON Backup engine (`exportAllData()`) exports full backups to local disk. | Implement IndexedDB persistence with persistent storage permission (`navigator.storage.persist()`). |
| **Physical POS Device Theft** | Unlocked computer in manager cabin allows unauthorized access. | Single-device boundary; no remote API endpoint to breach. | Add application-level PIN / master password lock screen. |
| **Cross-Site Scripting (XSS)** | Malicious third-party scripts reading storage tokens. | Zero external script tags in `index.html`; zero dynamic `eval()` calls; React automatic JSX escaping. | Enforce strict Content Security Policy (CSP) headers in production web servers. |
| **Data Corruption via Malformed JSON** | Incomplete writes or manual key edits corrupting application state. | All storage reads wrap in `try...catch` blocks with safe default object/array fallbacks in `LocalStorageService`. | Schema versioning and migration checksums. |
| **Staff Tampering with Meter Readings** | Attendant retroactively editing previous shift meters to hide shortages. | Intra-day and cross-date auto-sync locks previous counters as starting reading for next shift. | Implement cryptographic hash chaining (blockchain/audit log) or role-based read-only lock after shift sign-off. |

---

## 3. Input Validation & Numeric Coercion Defense

Financial discrepancies in retail accounting often arise from floating point errors, empty inputs (`""`), or accidental non-numeric keystrokes.

The application enforces defensive programming throughout:
1. **Empty String Coercion**:
   ```javascript
   const numValue = value === '' ? 0 : parseFloat(value);
   const finalValue = isNaN(numValue) ? 0 : numValue;
   ```
2. **Lower-Bound Flooring**: Meter subtraction uses `Math.max(0, closing - starting)` to prevent negative fuel sales if a counter wraps around or is misentered.
3. **Decimal Precision Clamping**: Volume calculations are rounded using `.toFixed(2)` and parsed back to numeric values to prevent standard IEEE-754 floating point inaccuracies (e.g., `0.1 + 0.2 = 0.30000000000000004`).

---

## 4. Disaster Recovery & Backup Protocol

To guarantee zero operational downtime and prevent catastrophic data loss:

### Standard Operating Procedure (SOP) for Daily Backup
1. **Daily Export**: At the end of **Shift C** (8:00 AM) or daily closing, the manager clicks **"Export Data"** in the Profile module.
2. **File Archival**: The downloaded JSON file (named `shriram_backup_YYYY-MM-DD.json`) should be copied to:
   - An external USB thumb drive kept in the station cash safe.
   - An encrypted Google Drive / OneDrive folder.
3. **Hardware Failure Recovery**:
   - If the station PC fails, open the app URL on any laptop or tablet.
   - Click **"Restore Data"** and select the backup JSON file.
   - The entire station ledger, history, rates, and borrower balances are restored in seconds.
