// Unified localStorage Service for Petrol Pump Management
// All keys use 'petrolpump_' prefix for consistency

const STORAGE_KEYS = {
    FUEL_RATES: 'petrolpump_fuelRates',
    WORKERS: 'petrolpump_workers',
    BORROWERS: 'petrolpump_borrowers',
    BORROWER_TRANSACTIONS: 'petrolpump_borrowerTransactions',
    DAILY_SHIFTS: 'petrolpump_dailyShifts',
    FUEL_SALES: 'petrolpump_fuelSales',
    JAMA_ENTRIES: 'petrolpump_jamaEntries',
    MACHINE_DATA: 'petrolpump_machineData',
    WORKER_PAYMENTS: 'petrolpump_workerPayments',
    WORKER_PERFORMANCE: 'petrolpump_workerPerformance',
    BUSINESS_PROFILE: 'petrolpump_businessProfile',
    WORKER_SHORTAGES: 'petrolpump_workerShortages',
    WORKER_ADVANCES: 'petrolpump_workerAdvances'
};

class LocalStorageService {
    constructor() {
        // Run database cleanup and ledger integrity synchronization on boot
        if (typeof window !== 'undefined' && window.localStorage) {
            this.purge2000RupeeNotes();
            this.recalculateAllBorrowerBalances();
        }
    }

    // Generic get method
    get(key) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : null;
        } catch (error) {
            console.error(`Error reading ${key} from localStorage:`, error);
            return null;
        }
    }

    // Generic set method
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error(`Error writing ${key} to localStorage:`, error);
            return false;
        }
    }

    // Generic delete method
    delete(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (error) {
            console.error(`Error deleting ${key} from localStorage:`, error);
            return false;
        }
    }

    // --- FUEL RATES ---
    getFuelRates() {
        return this.get(STORAGE_KEYS.FUEL_RATES) || {};
    }

    getFuelRatesByDate(date) {
        const allRates = this.getFuelRates();
        return allRates[date] || null;
    }

    saveFuelRates(date, rates) {
        const allRates = this.getFuelRates();
        allRates[date] = rates;
        return this.set(STORAGE_KEYS.FUEL_RATES, allRates);
    }

    // --- WORKERS ---
    getWorkers() {
        return this.get(STORAGE_KEYS.WORKERS) || [];
    }

    addWorker(worker) {
        const workers = this.getWorkers();
        const newWorker = {
            id: this.generateId(),
            ...worker,
            createdAt: new Date().toISOString()
        };
        workers.push(newWorker);
        this.set(STORAGE_KEYS.WORKERS, workers);
        return newWorker;
    }

    updateWorker(id, updates) {
        const workers = this.getWorkers();
        const index = workers.findIndex(w => w.id === id);
        if (index !== -1) {
            workers[index] = { ...workers[index], ...updates };
            this.set(STORAGE_KEYS.WORKERS, workers);
            return workers[index];
        }
        return null;
    }

    deleteWorker(id) {
        const workers = this.getWorkers();
        const filtered = workers.filter(w => w.id !== id);
        this.set(STORAGE_KEYS.WORKERS, filtered);

        // Also clean up worker advances
        const allAdvances = this.getAllWorkerAdvances();
        if (allAdvances[id]) {
            delete allAdvances[id];
            this.set(STORAGE_KEYS.WORKER_ADVANCES, allAdvances);
        }

        return true;
    }

    // --- WORKER ADVANCES (By Specific Day) ---
    getAllWorkerAdvances() {
        return this.get(STORAGE_KEYS.WORKER_ADVANCES) || {};
    }

    getWorkerAdvances(workerId) {
        const allAdvances = this.getAllWorkerAdvances();
        let entries = allAdvances[workerId] || [];

        // Backwards compatibility check:
        // If worker has legacy worker.advances[monthYear] but no advance entry in WORKER_ADVANCES, migrate it
        const worker = this.getWorkers().find(w => w.id === workerId);
        if (worker && worker.advances) {
            let migrated = false;
            Object.entries(worker.advances).forEach(([monthYear, amount]) => {
                const numericAmount = parseFloat(amount) || 0;
                if (numericAmount > 0) {
                    const hasEntryForMonth = entries.some(e => e.date && e.date.startsWith(monthYear));
                    if (!hasEntryForMonth) {
                        const legacyEntry = {
                            id: `legacy_${workerId}_${monthYear}`,
                            date: `${monthYear}-01`,
                            amount: numericAmount,
                            paymentMode: 'Cash',
                            note: 'Monthly Advance (Logged)',
                            createdAt: new Date().toISOString()
                        };
                        entries.push(legacyEntry);
                        migrated = true;
                    }
                }
            });
            if (migrated) {
                allAdvances[workerId] = entries;
                this.set(STORAGE_KEYS.WORKER_ADVANCES, allAdvances);
            }
        }

        return entries;
    }

    addWorkerAdvance(workerId, advanceRecord) {
        // advanceRecord: { date, amount, paymentMode, note }
        const allAdvances = this.getAllWorkerAdvances();
        if (!allAdvances[workerId]) {
            allAdvances[workerId] = [];
        }

        const newEntry = {
            id: this.generateId(),
            date: advanceRecord.date || new Date().toISOString().split('T')[0],
            amount: parseFloat(advanceRecord.amount) || 0,
            paymentMode: advanceRecord.paymentMode || 'Cash',
            note: advanceRecord.note?.trim() || 'Advance Payment',
            createdAt: new Date().toISOString()
        };

        allAdvances[workerId].push(newEntry);
        // Sort newest date first
        allAdvances[workerId].sort((a, b) => new Date(b.date) - new Date(a.date));
        this.set(STORAGE_KEYS.WORKER_ADVANCES, allAdvances);

        // Sync worker's aggregate advances for that month
        if (newEntry.date) {
            const monthYear = newEntry.date.slice(0, 7);
            this.syncWorkerMonthlyAdvance(workerId, monthYear);
        }

        return newEntry;
    }

    deleteWorkerAdvance(workerId, advanceId) {
        const allAdvances = this.getAllWorkerAdvances();
        if (!allAdvances[workerId]) return false;

        const entryToDelete = allAdvances[workerId].find(e => e.id === advanceId);
        allAdvances[workerId] = allAdvances[workerId].filter(e => e.id !== advanceId);
        this.set(STORAGE_KEYS.WORKER_ADVANCES, allAdvances);

        if (entryToDelete && entryToDelete.date) {
            const monthYear = entryToDelete.date.slice(0, 7);
            this.syncWorkerMonthlyAdvance(workerId, monthYear);
        }

        return true;
    }

    syncWorkerMonthlyAdvance(workerId, monthYear) {
        const allAdvances = this.getAllWorkerAdvances();
        const entries = allAdvances[workerId] || [];
        const monthEntries = entries.filter(e => e.date && e.date.startsWith(monthYear));
        const monthTotal = monthEntries.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);

        const workers = this.getWorkers();
        const workerIndex = workers.findIndex(w => w.id === workerId);
        if (workerIndex !== -1) {
            const updatedAdvances = {
                ...(workers[workerIndex].advances || {}),
                [monthYear]: monthTotal
            };
            workers[workerIndex].advances = updatedAdvances;
            this.set(STORAGE_KEYS.WORKERS, workers);
        }
    }

    // --- WORKER SHORTAGES ---
    getWorkerShortages(workerName) {
        const allShortages = this.get(STORAGE_KEYS.WORKER_SHORTAGES) || {};
        return allShortages[workerName] || [];
    }

    getAllWorkerShortages() {
        return this.get(STORAGE_KEYS.WORKER_SHORTAGES) || {};
    }

    addWorkerShortage(workerName, shortageRecord) {
        // shortageRecord: { date, machineId, shortage, shift, revenue, distributed }
        const allShortages = this.get(STORAGE_KEYS.WORKER_SHORTAGES) || {};
        if (!allShortages[workerName]) {
            allShortages[workerName] = [];
        }

        // Check if record for same date+machine+shift exists, update it
        const existingIndex = allShortages[workerName].findIndex(
            r => r.date === shortageRecord.date &&
                r.machineId === shortageRecord.machineId &&
                r.shift === shortageRecord.shift
        );

        if (existingIndex >= 0) {
            allShortages[workerName][existingIndex] = {
                ...allShortages[workerName][existingIndex],
                ...shortageRecord
            };
        } else {
            allShortages[workerName].push(shortageRecord);
        }

        return this.set(STORAGE_KEYS.WORKER_SHORTAGES, allShortages);
    }

    getWorkerTotalShortage(workerName, month = null) {
        const shortages = this.getWorkerShortages(workerName);
        const filtered = month
            ? shortages.filter(s => s.date && s.date.startsWith(month))
            : shortages;
        return filtered.reduce((sum, s) => sum + (s.shortage || 0), 0);
    }

    // --- DAILY SHIFT DATA ---
    getDailyShiftData(date, shift) {
        const key = `dailyShift_${date}_${shift}`;
        return this.get(key);
    }

    saveDailyShiftData(date, shift, data) {
        const key = `dailyShift_${date}_${shift}`;
        return this.set(key, data);
    }

    // --- BORROWERS ---
    getBorrowers() {
        return this.get(STORAGE_KEYS.BORROWERS) || [];
    }

    addBorrower(borrower) {
        const borrowers = this.getBorrowers();
        const newBorrower = {
            id: this.generateId(),
            ...borrower,
            balance: 0,
            createdAt: new Date().toISOString()
        };
        borrowers.push(newBorrower);
        this.set(STORAGE_KEYS.BORROWERS, borrowers);
        return newBorrower;
    }

    updateBorrower(id, updates) {
        const borrowers = this.getBorrowers();
        const index = borrowers.findIndex(b => b.id === id);
        if (index !== -1) {
            borrowers[index] = { ...borrowers[index], ...updates };
            this.set(STORAGE_KEYS.BORROWERS, borrowers);
            return borrowers[index];
        }
        return null;
    }

    deleteBorrower(id) {
        const borrowers = this.getBorrowers();
        const filtered = borrowers.filter(b => b.id !== id);
        this.set(STORAGE_KEYS.BORROWERS, filtered);

        // Also delete borrower's transactions
        const key = `borrowerTransactions_${id}`;
        localStorage.removeItem(key);

        return true;
    }

    // --- BORROWER TRANSACTIONS ---
    getBorrowerTransactions(borrowerId) {
        if (!borrowerId) {
            // If no borrowerId, return empty (deprecated global storage)
            return [];
        }
        const key = `borrowerTransactions_${borrowerId}`;
        return this.get(key) || [];
    }

    addBorrowerTransaction(transaction) {
        if (!transaction.borrowerId) {
            console.error('borrowerId required for transaction');
            return null;
        }

        // Store in PER-BORROWER storage
        const key = `borrowerTransactions_${transaction.borrowerId}`;
        const transactions = this.get(key) || [];

        const newTransaction = {
            id: this.generateId(),
            ...transaction,
            createdAt: new Date().toISOString()
        };

        transactions.unshift(newTransaction); // Add to beginning (most recent first)
        this.set(key, transactions);

        // Calculate and sync borrower balance directly from all transactions to guarantee 100% parity
        this.recalculateBorrowerBalance(transaction.borrowerId);

        return newTransaction;
    }

    updateBorrowerBalance(borrowerId, type, amount) {
        const numericAmount = parseFloat(amount) || 0;
        const borrowers = this.getBorrowers();
        const borrower = borrowers.find(b => b.id === borrowerId);
        if (borrower) {
            if (type === 'DEBT') {
                borrower.balance = (parseFloat(borrower.balance) || 0) + numericAmount;
            } else if (type === 'PAYMENT') {
                // Do NOT clamp to 0 with Math.max. Overpayments/advances produce negative balance
                // so that the balance always matches the transaction ledger.
                borrower.balance = (parseFloat(borrower.balance) || 0) - numericAmount;
            }
            this.set(STORAGE_KEYS.BORROWERS, borrowers);
        }
    }

    recalculateBorrowerBalance(borrowerId) {
        if (!borrowerId) return 0;
        const transactions = this.getBorrowerTransactions(borrowerId);
        let calculatedBalance = 0;
        transactions.forEach(txn => {
            const amt = parseFloat(txn.amount) || 0;
            if (txn.type === 'DEBT') {
                calculatedBalance += amt;
            } else if (txn.type === 'PAYMENT') {
                calculatedBalance -= amt;
            }
        });

        const borrowers = this.getBorrowers();
        const borrower = borrowers.find(b => b.id === borrowerId);
        if (borrower) {
            borrower.balance = calculatedBalance;
            this.set(STORAGE_KEYS.BORROWERS, borrowers);
        }
        return calculatedBalance;
    }

    recalculateAllBorrowerBalances() {
        const borrowers = this.getBorrowers();
        borrowers.forEach(b => {
            if (b.id) {
                this.recalculateBorrowerBalance(b.id);
            }
        });
    }

    deleteBorrowerTransaction(borrowerId, transactionId) {
        if (!borrowerId || !transactionId) return false;
        const key = `borrowerTransactions_${borrowerId}`;
        const transactions = this.get(key) || [];
        const filtered = transactions.filter(t => t.id !== transactionId);
        this.set(key, filtered);
        this.recalculateBorrowerBalance(borrowerId);
        return true;
    }

    // --- DAILY SHIFTS ---
    getDailyShifts() {
        return this.get(STORAGE_KEYS.DAILY_SHIFTS) || {};
    }

    saveDailyShift(key, shiftData) {
        const shifts = this.getDailyShifts();
        shifts[key] = {
            ...shiftData,
            savedAt: new Date().toISOString()
        };
        return this.set(STORAGE_KEYS.DAILY_SHIFTS, shifts);
    }

    getDailyShiftByKey(key) {
        const shifts = this.getDailyShifts();
        return shifts[key] || null;
    }

    // Build aggregated shift summary for DSR consumption
    // Reads all machines (A-H) for a given date+shift from petrolpump_dailyShifts
    // and writes a combined fuelData array to dailyShift_{date}_{shift}
    buildAndSaveShiftSummary(date, shift) {
        const MACHINES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
        const fuelData = [];

        MACHINES.forEach(machine => {
            const key = `${date}-${shift}-${machine}`;
            const shiftData = this.getDailyShiftByKey(key);

            if (shiftData && shiftData.fuelSales) {
                Object.entries(shiftData.fuelSales).forEach(([fuelType, sales]) => {
                    const opening = parseFloat(sales.openingReading) || 0;
                    const closing = parseFloat(sales.closingReading) || 0;
                    if (opening > 0 || closing > 0) {
                        fuelData.push({
                            machine: machine,
                            dept: fuelType,
                            startingReading: opening,
                            closingReading: closing
                        });
                    }
                });
            }
        });

        // Save in the format DSR expects
        this.saveDailyShiftData(date, shift, { fuelData });
        return fuelData;
    }

    // --- FUEL SALES ---
    getFuelSales() {
        return this.get(STORAGE_KEYS.FUEL_SALES) || [];
    }

    addFuelSale(sale) {
        const sales = this.getFuelSales();
        const newSale = {
            id: this.generateId(),
            ...sale,
            createdAt: new Date().toISOString()
        };
        sales.push(newSale);
        return this.set(STORAGE_KEYS.FUEL_SALES, sales);
    }

    // --- MACHINE DATA (DIP) ---
    getMachineData() {
        return this.get(STORAGE_KEYS.MACHINE_DATA) || {};
    }

    saveMachineData(key, data) {
        const machineData = this.getMachineData();
        machineData[key] = {
            ...data,
            savedAt: new Date().toISOString()
        };
        return this.set(STORAGE_KEYS.MACHINE_DATA, machineData);
    }

    // --- WORKER PAYMENTS ---
    getWorkerPayments() {
        return this.get(STORAGE_KEYS.WORKER_PAYMENTS) || {};
    }

    saveWorkerPayment(workerId, monthYear, advance) {
        const payments = this.getWorkerPayments();
        const key = `${workerId}_${monthYear}`;

        if (advance > 0) {
            payments[key] = {
                workerId,
                monthYear,
                advance,
                id: this.generateId()
            };
        } else {
            delete payments[key];
        }

        return this.set(STORAGE_KEYS.WORKER_PAYMENTS, payments);
    }

    // --- BUSINESS PROFILE ---
    getBusinessProfile() {
        return this.get(STORAGE_KEYS.BUSINESS_PROFILE) || {
            businessName: 'ShriRam Services Center',
            location: 'Begumpur, Maharashtra',
            phone: '',
            email: '',
            lastBackupDate: null,
            jamaTemplate: 'Hello {name}, you have paid ₹{amount} on {date}. Remaining balance: ₹{balance}',
            borrowerTemplate: 'Dear {name}, your fuel purchase: {liters}L {fuel} @ ₹{rate}/L = ₹{amount}. Total balance: ₹{balance}'
        };
    }

    saveBusinessProfile(profile) {
        return this.set(STORAGE_KEYS.BUSINESS_PROFILE, profile);
    }

    // --- BACKUP & RESTORE ---
    exportAllData() {
        const data = {};
        // 1. Export all defined static STORAGE_KEYS
        Object.values(STORAGE_KEYS).forEach(key => {
            const val = this.get(key);
            if (val !== null && val !== undefined) {
                data[key] = val;
            }
        });

        // 2. Export all dynamic keys: per-date shifts, per-borrower ledgers, machine dip data, and DSR monthly records
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (!key) continue;
                if (
                    key.startsWith('petrolpump_') ||
                    key.startsWith('dailyShift_') ||
                    key.startsWith('borrowerTransactions_') ||
                    key.startsWith('machineData_') ||
                    key.startsWith('dsr_manual_') ||
                    key === 'businessProfile' ||
                    key === 'messageTemplates' ||
                    key === 'dashboardSelectedDate'
                ) {
                    data[key] = this.get(key);
                }
            }
        } catch (error) {
            console.error('Error scanning localStorage during export:', error);
        }

        return data;
    }

    importAllData(data) {
        try {
            if (!data || typeof data !== 'object') {
                console.error('Invalid backup data format');
                return false;
            }
            Object.keys(data).forEach(key => {
                if (data[key] !== undefined && data[key] !== null) {
                    this.set(key, data[key]);
                }
            });
            // Reconcile borrower balances after import
            this.recalculateAllBorrowerBalances();
            this.purge2000RupeeNotes();
            return true;
        } catch (error) {
            console.error('Error importing data:', error);
            return false;
        }
    }

    clearAllData() {
        try {
            const keysToRemove = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (
                    key && (
                        key.startsWith('petrolpump_') ||
                        key.startsWith('dailyShift_') ||
                        key.startsWith('borrowerTransactions_') ||
                        key.startsWith('machineData_') ||
                        key.startsWith('dsr_manual_') ||
                        key === 'businessProfile' ||
                        key === 'messageTemplates' ||
                        key === 'dashboardSelectedDate'
                    )
                ) {
                    keysToRemove.push(key);
                }
            }
            keysToRemove.forEach(k => localStorage.removeItem(k));
        } catch (error) {
            console.error('Error clearing data:', error);
        }
    }

    // Purge 2000 rupee notes from all historical and stored shift records
    purge2000RupeeNotes() {
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (!key) continue;
                if (key.startsWith('dailyShift_') || key === STORAGE_KEYS.DAILY_SHIFTS) {
                    const shiftData = this.get(key);
                    if (shiftData) {
                        let modified = false;
                        if (shiftData.machineCashDenominations) {
                            Object.keys(shiftData.machineCashDenominations).forEach(mId => {
                                const list = shiftData.machineCashDenominations[mId];
                                if (Array.isArray(list) && list.some(d => d.denomination === 2000)) {
                                    shiftData.machineCashDenominations[mId] = list.filter(d => d.denomination !== 2000);
                                    modified = true;
                                }
                            });
                        }
                        if (modified) {
                            this.set(key, shiftData);
                        }
                    }
                }
            }
        } catch (err) {
            console.error('Error purging 2000 note entries:', err);
        }
    }

    // --- UTILITY ---
    generateId() {
        return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    // --- MONTHLY REPORT DATA ---
    /**
     * Get aggregated fuel data for a specific month with date-specific rates
     * @param {string} month - Format: 'YYYY-MM' (e.g., '2026-02')
     * @returns {Array} Array of daily fuel data objects with rates
     */
    getMonthlyFuelData(month) {
        // Parse year and month
        const [year, monthNum] = month.split('-').map(Number);
        const daysInMonth = new Date(year, monthNum, 0).getDate();

        // Get all fuel rates to find the applicable rate for each date
        const allFuelRates = this.getFuelRates();
        const sortedDates = Object.keys(allFuelRates).sort();

        // Helper to normalize rate object keys from Dashboard format (lowercase) to report format (uppercase)
        const normalizeRates = (rawRates) => {
            if (!rawRates) return { MS: 0, HSD: 0, XP95: 0, XG: 0 };
            return {
                MS: parseFloat(rawRates.ms || rawRates.MS || 0),
                HSD: parseFloat(rawRates.hsd || rawRates.HSD || 0),
                XP95: parseFloat(rawRates.xp95 || rawRates.XP95 || 0),
                XG: parseFloat(rawRates.xg || rawRates.XG || 0)
            };
        };

        // Helper to find the rate for a given date - ONLY exact date match
        const getRateForDate = (dateStr) => {
            // Only return rate if this exact date has a rate saved in Dashboard
            if (allFuelRates[dateStr]) {
                return normalizeRates(allFuelRates[dateStr]);
            }
            // No rate entered for this date - return 0
            return { MS: 0, HSD: 0, XP95: 0, XG: 0 };
        };

        const monthlyData = [];

        for (let day = 1; day <= daysInMonth; day++) {
            // Format date as YYYY-MM-DD
            const dateStr = `${year}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

            // Get Shift A, Shift B, and Shift C shift data for this date (with legacy Day/Night fallback)
            const shiftA = this.getDailyShiftData(dateStr, 'Shift A') || this.getDailyShiftData(dateStr, 'Day');
            const shiftB = this.getDailyShiftData(dateStr, 'Shift B') || this.getDailyShiftData(dateStr, 'Night');
            const shiftC = this.getDailyShiftData(dateStr, 'Shift C');

            // Get fuel rates for this specific date
            const dateRates = getRateForDate(dateStr);

            // Aggregate fuel liters from all active shifts (Shift A, B, C)
            const fuelTotals = {
                MS: 0,
                HSD: 0,
                XP95: 0,
                XG: 0
            };

            const processShiftFuel = (shiftData) => {
                if (shiftData?.fuelData) {
                    shiftData.fuelData.forEach(fuel => {
                        const fuelType = fuel.dept?.toUpperCase();
                        if (fuelType === 'MS') fuelTotals.MS += fuel.sellingLtr || 0;
                        else if (fuelType === 'HSD') fuelTotals.HSD += fuel.sellingLtr || 0;
                        else if (fuelType === 'XP95') fuelTotals.XP95 += fuel.sellingLtr || 0;
                        else if (fuelType === 'XG') fuelTotals.XG += fuel.sellingLtr || 0;
                    });
                }
            };

            processShiftFuel(shiftA);
            processShiftFuel(shiftB);
            processShiftFuel(shiftC);

            monthlyData.push({
                date: dateStr,
                day: day,
                ...fuelTotals,
                // Include date-specific rates
                rates: {
                    MS: dateRates.MS || 0,
                    HSD: dateRates.HSD || 0,
                    XP95: dateRates.XP95 || 0,
                    XG: dateRates.XG || 0
                }
            });
        }

        return monthlyData;
    }

    /**
     * Get latest fuel rates (for monthly report header display)
     * Returns the most recent rates available, normalized to uppercase keys
     */
    getLatestFuelRates() {
        const allRates = this.getFuelRates();
        const dates = Object.keys(allRates).sort().reverse();
        if (dates.length > 0) {
            const raw = allRates[dates[0]];
            return {
                MS: parseFloat(raw.ms || raw.MS || 0),
                HSD: parseFloat(raw.hsd || raw.HSD || 0),
                XP95: parseFloat(raw.xp95 || raw.XP95 || 0),
                XG: parseFloat(raw.xg || raw.XG || 0)
            };
        }
        // Default rates if none set
        return {
            MS: 0,
            HSD: 0,
            XP95: 0,
            XG: 0
        };
    }
}

// Export singleton instance
const localStorageService = new LocalStorageService();
export default localStorageService;
export { STORAGE_KEYS };
