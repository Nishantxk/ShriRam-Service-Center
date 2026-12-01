import React, { useState, useEffect } from 'react';
import { Save, Plus, Trash2, CheckCircle, AlertCircle, AlertTriangle, Loader2 } from 'lucide-react';
import localStorageService from '../services/localStorage.service';

// Constants
const MACHINES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const FUEL_TYPES = ['XP95', 'MS', 'HSD', 'XG'];
const SHIFT_TYPES = ['Shift A', 'Shift B', 'Shift C'];

const CASH_DENOMINATIONS = [
    { value: 500, label: '₹500' },
    { value: 200, label: '₹200' },
    { value: 100, label: '₹100' },
    { value: 50, label: '₹50' },
    { value: 20, label: '₹20' },
    { value: 10, label: '₹10' }
];

const DIGITAL_METHODS = [
    'PhonePay', 'SWIPE', 'Power Card', 'Xtra Card', 'Shriram', 'SBI', 'Mahetre Mahila'
];

const OTHER_CATEGORIES = [
    'Expenses', 'Testing', 'Pigmy', 'Paid Nav', 'Shortage'
];

// Toast component
const Toast = ({ notification, onClose }) => {
    useEffect(() => {
        if (notification) {
            const timer = setTimeout(onClose, 4000);
            return () => clearTimeout(timer);
        }
    }, [notification, onClose]);

    if (!notification) return null;

    const typeStyles = {
        success: { classes: 'bg-emerald-600', Icon: CheckCircle },
        error: { classes: 'bg-red-600', Icon: AlertCircle },
        warning: { classes: 'bg-yellow-600', Icon: AlertTriangle }
    };

    const { classes, Icon } = typeStyles[notification.type] || typeStyles.error;

    return (
        <div className={`fixed bottom-4 right-4 p-4 rounded-xl shadow-2xl z-50 flex items-center space-x-3 max-w-sm w-full ${classes}`}>
            <Icon className="w-6 h-6 text-white shrink-0" />
            <span className="text-white font-medium text-sm">{notification.message}</span>
        </div>
    );
};

function DailyData() {
    const [notification, setNotification] = useState(null);
    const [selectedDate, setSelectedDate] = useState('');
    const [selectedShift, setSelectedShift] = useState('Day');
    const [selectedMachine, setSelectedMachine] = useState('A');
    const [selectedWorker, setSelectedWorker] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    const [workers, setWorkers] = useState([]);
    const [borrowers, setBorrowers] = useState([]);
    const [fuelRates, setFuelRates] = useState({});
    const [showRateWarning, setShowRateWarning] = useState(false);

    const [fuelSales, setFuelSales] = useState({});
    const [cashData, setCashData] = useState({});
    const [digitalData, setDigitalData] = useState({});
    const [otherData, setOtherData] = useState({});
    const [jamaEntries, setJamaEntries] = useState([]);
    const [creditEntries, setCreditEntries] = useState([]);

    // Initialize on mount
    useEffect(() => {
        const today = new Date().toISOString().split('T')[0];
        setSelectedDate(today);
        setWorkers(localStorageService.getWorkers() || []);
        setBorrowers(localStorageService.getBorrowers() || []);
    }, []);

    // Initialize empty data structures
    const initializeFuelSales = () => {
        const sales = {};
        FUEL_TYPES.forEach(fuel => {
            sales[fuel] = {
                openingReading: '',
                closingReading: '',
                liters: 0,
                rate: 0,
                amount: 0
            };
        });
        return sales;
    };

    const initializeCash = () => {
        const cash = {};
        CASH_DENOMINATIONS.forEach(d => { cash[d.value] = 0; });
        return cash;
    };

    const initializeDigital = () => {
        const digital = {};
        DIGITAL_METHODS.forEach(m => { digital[m] = 0; });
        return digital;
    };

    const initializeOther = () => {
        const other = {};
        OTHER_CATEGORIES.forEach(c => { other[c] = 0; });
        return other;
    };

    // Load fuel rates when date changes
    useEffect(() => {
        if (selectedDate) {
            const rates = localStorageService.getFuelRatesByDate(selectedDate);
            if (rates && Object.keys(rates).length > 0) {
                setFuelRates(rates);
                setShowRateWarning(false);
            } else {
                setFuelRates({});
                setShowRateWarning(true);
            }
        }
    }, [selectedDate]);

    // Load shift data when date/shift/machine changes
    useEffect(() => {
        if (!selectedDate) return;

        const shiftKey = `${selectedDate}-${selectedShift}-${selectedMachine}`;
        const shiftData = localStorageService.getDailyShiftByKey(shiftKey);

        if (shiftData) {
            // Load existing shift data
            setSelectedWorker(shiftData.workerId || '');
            setFuelSales(shiftData.fuelSales || initializeFuelSales());
            setCashData(shiftData.cashData || initializeCash());
            setDigitalData(shiftData.digitalData || initializeDigital());
            setOtherData(shiftData.otherData || initializeOther());
            setJamaEntries(shiftData.jamaEntries || []);
            setCreditEntries(shiftData.creditEntries || []);
        } else {
            // Initialize new shift
            setSelectedWorker('');

            // Initialize fuel sales with auto-filled opening readings
            const newSales = initializeFuelSales();

            // Try to get previous shift closing readings
            let prevDate = selectedDate;
            let prevShift = selectedShift === 'Day' ? 'Night' : 'Day';

            if (selectedShift === 'Day') {
                const date = new Date(selectedDate);
                date.setDate(date.getDate() - 1);
                prevDate = date.toISOString().split('T')[0];
            }

            const prevKey = `${prevDate}-${prevShift}-${selectedMachine}`;
            const prevData = localStorageService.getDailyShiftByKey(prevKey);

            if (prevData && prevData.fuelSales) {
                FUEL_TYPES.forEach(fuel => {
                    if (prevData.fuelSales[fuel]) {
                        newSales[fuel].openingReading = prevData.fuelSales[fuel].closingReading || '';
                    }
                });
            }

            setFuelSales(newSales);
            setCashData(initializeCash());
            setDigitalData(initializeDigital());
            setOtherData(initializeOther());
            setJamaEntries([]);
            setCreditEntries([]);
        }
    }, [selectedDate, selectedShift, selectedMachine]);

    // Update fuel sale calculation
    const updateFuelSale = (fuelType, field, value) => {
        setFuelSales(prev => {
            const updated = { ...prev };
            updated[fuelType] = { ...updated[fuelType], [field]: value };

            const opening = parseFloat(updated[fuelType].openingReading) || 0;
            const closing = parseFloat(updated[fuelType].closingReading) || 0;
            updated[fuelType].liters = closing - opening;

            const rate = parseFloat(fuelRates[fuelType.toLowerCase()]) || 0;
            updated[fuelType].rate = rate;
            updated[fuelType].amount = updated[fuelType].liters * rate;

            return updated;
        });
    };

    // Calculate totals
    const calculateTotals = () => {
        const fuelRevenue = FUEL_TYPES.reduce((sum, fuel) => {
            return sum + (fuelSales[fuel]?.amount || 0);
        }, 0);

        const totalJama = jamaEntries.reduce((sum, entry) => {
            return sum + (parseFloat(entry.amount) || 0);
        }, 0);

        const totalRevenue = fuelRevenue + totalJama;

        const totalCash = Object.entries(cashData).reduce((sum, [denom, count]) => {
            return sum + (parseInt(denom) * parseInt(count || 0));
        }, 0);

        const totalDigital = Object.values(digitalData).reduce((sum, amount) => {
            return sum + (parseFloat(amount) || 0);
        }, 0);

        const totalOther = Object.values(otherData).reduce((sum, amount) => {
            return sum + (parseFloat(amount) || 0);
        }, 0);

        const totalDistribution = totalCash + totalDigital + totalOther;
        const variance = totalRevenue - totalDistribution;

        return {
            fuelRevenue,
            totalJama,
            totalRevenue,
            totalCash,
            totalDigital,
            totalOther,
            totalDistribution,
            variance
        };
    };

    const totals = calculateTotals();

    // JAMA functions
    const addJamaEntry = () => {
        setJamaEntries(prev => [...prev, { borrowerId: '', amount: '' }]);
    };

    const updateJamaEntry = (index, field, value) => {
        setJamaEntries(prev => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [field]: value };
            return updated;
        });
    };

    const deleteJamaEntry = (index) => {
        setJamaEntries(prev => prev.filter((_, i) => i !== index));
    };

    // Credit functions
    const addCreditEntry = () => {
        setCreditEntries(prev => [...prev, {
            borrowerId: '',
            fuelType: 'MS',
            liters: '',
            rate: 0,
            amount: 0
        }]);
    };

    const updateCreditEntry = (index, field, value) => {
        setCreditEntries(prev => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [field]: value };

            if (field === 'liters' || field === 'fuelType') {
                const entry = updated[index];
                const rate = parseFloat(fuelRates[entry.fuelType.toLowerCase()]) || 0;
                const liters = parseFloat(entry.liters) || 0;
                updated[index].rate = rate;
                updated[index].amount = liters * rate;
            }

            return updated;
        });
    };

    const deleteCreditEntry = (index) => {
        setCreditEntries(prev => prev.filter((_, i) => i !== index));
    };

    // Save shift
    const handleSave = () => {
        if (!selectedWorker) {
            setNotification({ message: 'Please select a worker', type: 'error' });
            return;
        }

        setIsSaving(true);

        const shiftKey = `${selectedDate}-${selectedShift}-${selectedMachine}`;
        const shiftData = {
            date: selectedDate,
            shift: selectedShift,
            machine: selectedMachine,
            workerId: selectedWorker,
            fuelSales,
            cashData,
            digitalData,
            otherData,
            jamaEntries,
            creditEntries,
            totals,
            savedAt: new Date().toISOString()
        };

        setTimeout(() => {
            try {
                localStorageService.saveDailyShift(shiftKey, shiftData);

                // Aggregate all machines for this date+shift into DSR-readable format
                localStorageService.buildAndSaveShiftSummary(selectedDate, selectedShift);

                // Handle transactions (delete old, add new)
                let allTransactions = localStorageService.getBorrowerTransactions() || [];
                allTransactions = allTransactions.filter(txn => txn.shiftKey !== shiftKey);

                jamaEntries.forEach(entry => {
                    if (entry.borrowerId && entry.amount) {
                        allTransactions.push({
                            id: `${shiftKey}-jama-${entry.borrowerId}-${Date.now()}`,
                            shiftKey: shiftKey,
                            borrowerId: entry.borrowerId,
                            date: selectedDate,
                            type: 'PAYMENT',
                            amount: parseFloat(entry.amount),
                            description: `JAMA - ${selectedShift} Shift - Machine ${selectedMachine}`,
                            createdAt: new Date().toISOString()
                        });
                    }
                });

                creditEntries.forEach(entry => {
                    if (entry.borrowerId && entry.amount) {
                        allTransactions.push({
                            id: `${shiftKey}-credit-${entry.borrowerId}-${Date.now()}`,
                            shiftKey: shiftKey,
                            borrowerId: entry.borrowerId,
                            date: selectedDate,
                            type: 'DEBT',
                            amount: parseFloat(entry.amount),
                            description: `Credit ${entry.fuelType} ${entry.liters}L @ ₹${entry.rate}/L`,
                            createdAt: new Date().toISOString()
                        });
                    }
                });

                localStorage.setItem('petrolpump_borrowerTransactions', JSON.stringify(allTransactions));

                // Recalculate balances
                const borrowers = localStorageService.getBorrowers() || [];
                borrowers.forEach(b => b.balance = 0);

                allTransactions.forEach(txn => {
                    const borrower = borrowers.find(b => b.id === txn.borrowerId);
                    if (borrower) {
                        if (txn.type === 'DEBT') {
                            borrower.balance += parseFloat(txn.amount);
                        } else if (txn.type === 'PAYMENT') {
                            borrower.balance -= parseFloat(txn.amount);
                        }
                    }
                });

                localStorage.setItem('petrolpump_borrowers', JSON.stringify(borrowers));
                setBorrowers(borrowers);

                setIsSaving(false);
                setNotification({
                    message: `Saved! Variance: ₹${totals.variance.toFixed(2)}`,
                    type: 'success'
                });
            } catch (error) {
                console.error('Save error:', error);
                setIsSaving(false);
                setNotification({ message: 'Failed to save', type: 'error' });
            }
        }, 500);
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <Toast notification={notification} onClose={() => setNotification(null)} />

            {/* Fuel Rate Warning */}
            {showRateWarning && (
                <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded-lg flex items-start">
                    <AlertTriangle className="w-5 h-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
                    <div>
                        <h3 className="text-sm font-semibold text-yellow-900">Fuel Rates Not Set</h3>
                        <p className="text-sm text-yellow-800">
                            Rates for {selectedDate} not set. Set rates in Dashboard for accurate calculations.
                        </p>
                    </div>
                </div>
            )}

            {/* Header */}
            <div className="bg-white shadow-lg rounded-xl p-6">
                <h1 className="text-3xl font-bold text-gray-800 mb-4">Daily Data Entry</h1>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Shift</label>
                        <select
                            value={selectedShift}
                            onChange={(e) => setSelectedShift(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        >
                            {SHIFT_TYPES.map(shift => (
                                <option key={shift} value={shift}>{shift}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Machine</label>
                        <select
                            value={selectedMachine}
                            onChange={(e) => setSelectedMachine(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        >
                            {MACHINES.map(machine => (
                                <option key={machine} value={machine}>Machine {machine}</option>
                            ))}
                        </select>
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Worker *</label>
                        <select
                            value={selectedWorker}
                            onChange={(e) => setSelectedWorker(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="">Select Worker</option>
                            {workers.map(worker => (
                                <option key={worker.id} value={worker.id}>{worker.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Fuel Sales */}
            <div className="bg-white shadow-lg rounded-xl p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4">Fuel Sales - Machine {selectedMachine}</h2>

                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fuel</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Opening</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Closing</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Liters</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rate (₹/L)</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount (₹)</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-100">
                            {FUEL_TYPES.map(fuel => (
                                <tr key={fuel} className="hover:bg-gray-50">
                                    <td className="px-4 py-3 font-semibold text-gray-800">{fuel}</td>
                                    <td className="px-4 py-3">
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={fuelSales[fuel]?.openingReading || ''}
                                            onChange={(e) => updateFuelSale(fuel, 'openingReading', e.target.value)}
                                            className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                                            placeholder="0.00"
                                        />
                                    </td>
                                    <td className="px-4 py-3">
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={fuelSales[fuel]?.closingReading || ''}
                                            onChange={(e) => updateFuelSale(fuel, 'closingReading', e.target.value)}
                                            className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                                            placeholder="0.00"
                                        />
                                    </td>
                                    <td className="px-4 py-3 font-semibold text-blue-600">
                                        {(fuelSales[fuel]?.liters || 0).toFixed(2)}
                                    </td>
                                    <td className="px-4 py-3 text-gray-600">
                                        {(fuelSales[fuel]?.rate || 0).toFixed(2)}
                                    </td>
                                    <td className="px-4 py-3 font-bold text-green-600">
                                        ₹{(fuelSales[fuel]?.amount || 0).toFixed(2)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">
                        <strong>Total Fuel Revenue:</strong> ₹{totals.fuelRevenue.toFixed(2)}
                    </p>
                </div>
            </div>

            {/* Cash Collection */}
            <div className="bg-white shadow-lg rounded-xl p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4">Cash Collection</h2>

                <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                    {CASH_DENOMINATIONS.map(denom => (
                        <div key={denom.value}>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{denom.label} Notes</label>
                            <input
                                type="number"
                                min="0"
                                value={cashData[denom.value] || ''}
                                onChange={(e) => setCashData(prev => ({ ...prev, [denom.value]: e.target.value }))}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                placeholder="0"
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                = ₹{(denom.value * (parseInt(cashData[denom.value]) || 0)).toLocaleString()}
                            </p>
                        </div>
                    ))}
                </div>

                <div className="mt-4 p-4 bg-green-50 rounded-lg">
                    <p className="text-sm text-green-800">
                        <strong>Total Cash:</strong> ₹{totals.totalCash.toLocaleString()}
                    </p>
                </div>
            </div>

            {/* Digital Payments */}
            <div className="bg-white shadow-lg rounded-xl p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4">Digital Payments</h2>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {DIGITAL_METHODS.map(method => (
                        <div key={method}>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{method}</label>
                            <input
                                type="number"
                                step="0.01"
                                value={digitalData[method] || ''}
                                onChange={(e) => setDigitalData(prev => ({ ...prev, [method]: e.target.value }))}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                placeholder="0.00"
                            />
                        </div>
                    ))}
                </div>

                <div className="mt-4 p-4 bg-purple-50 rounded-lg">
                    <p className="text-sm text-purple-800">
                        <strong>Total Digital:</strong> ₹{totals.totalDigital.toFixed(2)}
                    </p>
                </div>
            </div>

            {/* JAMA */}
            <div className="bg-white shadow-lg rounded-xl p-6">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold text-gray-800">JAMA (Borrower Payments)</h2>
                    <button
                        onClick={addJamaEntry}
                        className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add JAMA</span>
                    </button>
                </div>

                {jamaEntries.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">No JAMA entries</p>
                ) : (
                    <div className="space-y-3">
                        {jamaEntries.map((entry, index) => (
                            <div key={index} className="flex items-center space-x-3">
                                <select
                                    value={entry.borrowerId}
                                    onChange={(e) => updateJamaEntry(index, 'borrowerId', e.target.value)}
                                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="">Select Borrower</option>
                                    {borrowers.map(b => (
                                        <option key={b.id} value={b.id}>{b.name} (₹{(b.balance || 0).toFixed(2)})</option>
                                    ))}
                                </select>

                                <input
                                    type="number"
                                    step="0.01"
                                    value={entry.amount}
                                    onChange={(e) => updateJamaEntry(index, 'amount', e.target.value)}
                                    className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                    placeholder="Amount"
                                />

                                <button
                                    onClick={() => deleteJamaEntry(index)}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                                >
                                    <Trash2 className="w-5 h-5" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                <div className="mt-4 p-4 bg-yellow-50 rounded-lg">
                    <p className="text-sm text-yellow-800">
                        <strong>Total JAMA:</strong> ₹{totals.totalJama.toFixed(2)}
                    </p>
                </div>
            </div>

            {/* Credit Sales */}
            <div className="bg-white shadow-lg rounded-xl p-6">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold text-gray-800">Borrower Credit Sales</h2>
                    <button
                        onClick={addCreditEntry}
                        className="flex items-center space-x-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add Credit</span>
                    </button>
                </div>

                {creditEntries.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">No credit entries</p>
                ) : (
                    <div className="space-y-3">
                        {creditEntries.map((entry, index) => (
                            <div key={index} className="grid grid-cols-5 gap-3 items-center">
                                <select
                                    value={entry.borrowerId}
                                    onChange={(e) => updateCreditEntry(index, 'borrowerId', e.target.value)}
                                    className="col-span-2 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="">Select Borrower</option>
                                    {borrowers.map(b => (
                                        <option key={b.id} value={b.id}>{b.name}</option>
                                    ))}
                                </select>

                                <select
                                    value={entry.fuelType}
                                    onChange={(e) => updateCreditEntry(index, 'fuelType', e.target.value)}
                                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                >
                                    {FUEL_TYPES.map(fuel => (
                                        <option key={fuel} value={fuel}>{fuel}</option>
                                    ))}
                                </select>

                                <input
                                    type="number"
                                    step="0.01"
                                    value={entry.liters}
                                    onChange={(e) => updateCreditEntry(index, 'liters', e.target.value)}
                                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                    placeholder="Liters"
                                />

                                <div className="flex items-center space-x-2">
                                    <span className="text-sm font-semibold text-gray-700">
                                        ₹{(entry.amount || 0).toFixed(2)}
                                    </span>
                                    <button
                                        onClick={() => deleteCreditEntry(index)}
                                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Other Payments */}
            <div className="bg-white shadow-lg rounded-xl p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4">Other Payments</h2>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {OTHER_CATEGORIES.map(category => (
                        <div key={category}>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{category}</label>
                            <input
                                type="number"
                                step="0.01"
                                value={otherData[category] || ''}
                                onChange={(e) => setOtherData(prev => ({ ...prev, [category]: e.target.value }))}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                placeholder="0.00"
                            />
                        </div>
                    ))}
                </div>

                <div className="mt-4 p-4 bg-orange-50 rounded-lg">
                    <p className="text-sm text-orange-800">
                        <strong>Total Other:</strong> ₹{totals.totalOther.toFixed(2)}
                    </p>
                </div>
            </div>

            {/* Summary */}
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 shadow-2xl rounded-xl p-6 text-white">
                <h2 className="text-2xl font-bold mb-4">Shift Summary</h2>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div>
                        <p className="text-sm opacity-90">Fuel Revenue</p>
                        <p className="text-2xl font-bold">₹{totals.fuelRevenue.toFixed(2)}</p>
                    </div>
                    <div>
                        <p className="text-sm opacity-90">JAMA</p>
                        <p className="text-2xl font-bold">₹{totals.totalJama.toFixed(2)}</p>
                    </div>
                    <div>
                        <p className="text-sm opacity-90">Total Revenue</p>
                        <p className="text-2xl font-bold">₹{totals.totalRevenue.toFixed(2)}</p>
                    </div>
                    <div>
                        <p className="text-sm opacity-90">Distribution</p>
                        <p className="text-2xl font-bold">₹{totals.totalDistribution.toFixed(2)}</p>
                    </div>
                </div>

                <div className="p-4 bg-white bg-opacity-20 rounded-lg mb-4">
                    <p className="text-sm opacity-90">Variance (Revenue - Distribution)</p>
                    <p className={`text-3xl font-bold ${totals.variance === 0 ? 'text-green-300' : totals.variance > 0 ? 'text-yellow-300' : 'text-red-300'}`}>
                        ₹{totals.variance.toFixed(2)}
                    </p>
                </div>

                <div className="flex justify-end">
                    <button
                        onClick={handleSave}
                        disabled={isSaving || !selectedWorker}
                        className="flex items-center space-x-2 px-6 py-3 bg-white text-blue-600 font-semibold rounded-lg hover:bg-gray-100 transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isSaving ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                <span>Saving...</span>
                            </>
                        ) : (
                            <>
                                <Save className="w-5 h-5" />
                                <span>Save Shift Data</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default DailyData;
