import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    UserPlus,
    Edit2,
    Trash2,
    X,
    ChevronDown,
    ChevronUp,
    Download,
    Plus,
    Calendar,
    Wallet,
    AlertTriangle,
    CheckCircle2,
    DollarSign,
    Receipt,
    Clock,
    CreditCard,
    ArrowDownRight,
    Sparkles
} from 'lucide-react';
import * as XLSX from 'xlsx';
import localStorageService from '../services/localStorage.service';

function WorkerData() {
    const [workers, setWorkers] = useState([]);
    const [selectedMonth, setSelectedMonth] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    });
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingWorker, setEditingWorker] = useState(null);
    const [newWorkerName, setNewWorkerName] = useState('');
    const [newWorkerPhone, setNewWorkerPhone] = useState('');
    const [newWorkerSalary, setNewWorkerSalary] = useState('');
    const [toast, setToast] = useState({ show: false, message: '', type: '' });
    const [expandedWorkers, setExpandedWorkers] = useState({});
    const [workerShortages, setWorkerShortages] = useState({});
    const [workerAdvances, setWorkerAdvances] = useState({});

    // Modal state for adding advance on a specific day
    const [isAdvanceModalOpen, setIsAdvanceModalOpen] = useState(false);
    const [advanceModalWorker, setAdvanceModalWorker] = useState(null);
    const [advanceModalForm, setAdvanceModalForm] = useState({
        date: '',
        amount: '',
        paymentMode: 'Cash',
        note: ''
    });

    // Inline advance entry forms per worker { [workerId]: { date, amount, paymentMode, note } }
    const [inlineAdvanceForms, setInlineAdvanceForms] = useState({});

    // Load workers, shortages, and advance records
    const loadData = useCallback(() => {
        const loadedWorkers = localStorageService.getWorkers();
        setWorkers(loadedWorkers);

        // Load all worker shortages
        const allShortages = localStorageService.getAllWorkerShortages();
        setWorkerShortages(allShortages);

        // Load all worker advances (keyed by workerId)
        const allAdvances = localStorageService.getAllWorkerAdvances();
        setWorkerAdvances(allAdvances);
    }, []);

    // Load data on mount and when window receives focus
    useEffect(() => {
        loadData();

        const handleFocus = () => {
            loadData();
        };
        window.addEventListener('focus', handleFocus);

        return () => {
            window.removeEventListener('focus', handleFocus);
        };
    }, [loadData]);

    // Toast notification
    const showToast = useCallback((message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message: '', type: '' }), 3500);
    }, []);

    // Format date string YYYY-MM-DD to DD/MM/YYYY
    const formatDate = (dateStr) => {
        if (!dateStr) return '-';
        const parts = dateStr.split('-');
        if (parts.length === 3) {
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
        return dateStr;
    };

    // Toggle worker details
    const toggleWorkerDetails = useCallback((workerId) => {
        setExpandedWorkers(prev => ({
            ...prev,
            [workerId]: !prev[workerId]
        }));
    }, []);

    // Add new worker
    const handleAddWorker = useCallback(() => {
        if (!newWorkerName.trim() || !newWorkerPhone.trim() || !newWorkerSalary) {
            showToast('Please fill all fields', 'error');
            return;
        }

        const exists = workers.some(
            w => w.name.toLowerCase() === newWorkerName.trim().toLowerCase() ||
                w.phone === newWorkerPhone.trim()
        );

        if (exists) {
            showToast('Worker with this name or phone already exists!', 'error');
            return;
        }

        localStorageService.addWorker({
            name: newWorkerName.trim(),
            phone: newWorkerPhone.trim(),
            salary: parseFloat(newWorkerSalary),
            advances: {}
        });

        loadData();
        setNewWorkerName('');
        setNewWorkerPhone('');
        setNewWorkerSalary('');
        setIsAddModalOpen(false);
        showToast(`Worker '${newWorkerName}' added successfully!`, 'success');
    }, [newWorkerName, newWorkerPhone, newWorkerSalary, workers, showToast, loadData]);

    // Delete worker
    const handleDeleteWorker = useCallback((workerId, workerName) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${workerName}"?\n\nThis will remove worker records, advances, and calculation history!`
        );

        if (confirmed) {
            try {
                localStorageService.deleteWorker(workerId);
                showToast(`${workerName} deleted successfully`, 'success');
                loadData();
            } catch (error) {
                showToast('Failed to delete worker', 'error');
            }
        }
    }, [showToast, loadData]);

    // Edit worker
    const openEditModal = useCallback((worker) => {
        setEditingWorker(worker);
        setNewWorkerName(worker.name);
        setNewWorkerPhone(worker.phone);
        setNewWorkerSalary(worker.salary.toString());
        setIsEditModalOpen(true);
    }, []);

    const handleEditWorker = useCallback(() => {
        if (!newWorkerName.trim() || !newWorkerPhone.trim() || !newWorkerSalary) {
            showToast('Please fill all fields', 'error');
            return;
        }

        localStorageService.updateWorker(editingWorker.id, {
            name: newWorkerName.trim(),
            phone: newWorkerPhone.trim(),
            salary: parseFloat(newWorkerSalary)
        });

        loadData();
        setNewWorkerName('');
        setNewWorkerPhone('');
        setNewWorkerSalary('');
        setEditingWorker(null);
        setIsEditModalOpen(false);
        showToast(`Worker updated successfully!`, 'success');
    }, [newWorkerName, newWorkerPhone, newWorkerSalary, editingWorker, showToast, loadData]);

    // Open advance modal for a worker
    const openAdvanceModal = useCallback((worker) => {
        setAdvanceModalWorker(worker);
        const todayStr = new Date().toISOString().split('T')[0];
        // Default to today if it falls in selected month; else 1st of selected month
        const defaultDate = todayStr.startsWith(selectedMonth) ? todayStr : `${selectedMonth}-01`;
        setAdvanceModalForm({
            date: defaultDate,
            amount: '',
            paymentMode: 'Cash',
            note: ''
        });
        setIsAdvanceModalOpen(true);
    }, [selectedMonth]);

    // Save advance from modal
    const handleSaveAdvanceModal = useCallback(() => {
        if (!advanceModalWorker) return;
        const amount = parseFloat(advanceModalForm.amount);
        if (!amount || amount <= 0) {
            showToast('Please enter a valid advance amount greater than 0', 'error');
            return;
        }
        if (!advanceModalForm.date) {
            showToast('Please select a date for the advance', 'error');
            return;
        }

        localStorageService.addWorkerAdvance(advanceModalWorker.id, {
            date: advanceModalForm.date,
            amount: amount,
            paymentMode: advanceModalForm.paymentMode,
            note: advanceModalForm.note?.trim() || 'Advance Payment'
        });

        loadData();
        setIsAdvanceModalOpen(false);
        showToast(`Advance of ₹${amount.toLocaleString('en-IN')} on ${formatDate(advanceModalForm.date)} saved!`, 'success');
    }, [advanceModalWorker, advanceModalForm, loadData, showToast]);

    // Handle inline quick-add of advance in expanded Details
    const handleSaveInlineAdvance = useCallback((workerId) => {
        const form = inlineAdvanceForms[workerId] || {};
        const todayStr = new Date().toISOString().split('T')[0];
        const date = form.date || (todayStr.startsWith(selectedMonth) ? todayStr : `${selectedMonth}-01`);
        const amount = parseFloat(form.amount);

        if (!amount || amount <= 0) {
            showToast('Please enter a valid advance amount', 'error');
            return;
        }

        localStorageService.addWorkerAdvance(workerId, {
            date: date,
            amount: amount,
            paymentMode: form.paymentMode || 'Cash',
            note: form.note?.trim() || 'Advance Payment'
        });

        // Reset inline form for this worker
        setInlineAdvanceForms(prev => ({
            ...prev,
            [workerId]: {
                date: '',
                amount: '',
                paymentMode: 'Cash',
                note: ''
            }
        }));

        loadData();
        showToast(`Advance of ₹${amount.toLocaleString('en-IN')} on ${formatDate(date)} saved!`, 'success');
    }, [inlineAdvanceForms, selectedMonth, loadData, showToast]);

    // Delete an individual advance entry
    const handleDeleteAdvance = useCallback((workerId, advanceId, amount, date) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete the advance entry of ₹${amount.toLocaleString('en-IN')} on ${formatDate(date)}?`
        );
        if (confirmed) {
            localStorageService.deleteWorkerAdvance(workerId, advanceId);
            loadData();
            showToast('Advance entry removed successfully', 'success');
        }
    }, [loadData, showToast]);

    // Get worker shift shortages for selected month
    const getWorkerMonthShortages = useCallback((workerName) => {
        const shortages = workerShortages[workerName] || [];
        return shortages.filter(s => s.date && s.date.startsWith(selectedMonth));
    }, [workerShortages, selectedMonth]);

    // Get month name for display
    const getMonthName = (monthString) => {
        const [year, month] = monthString.split('-');
        const date = new Date(year, parseInt(month) - 1);
        return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    };

    // Calculate worker data for selected month
    const workerStats = useMemo(() => {
        return workers.map(worker => {
            // Get all advance entries for this worker for the selected month
            const allWorkerAdvances = workerAdvances[worker.id] || [];
            const monthAdvances = allWorkerAdvances.filter(a => a.date && a.date.startsWith(selectedMonth));

            // Sum of advance entries for this month, or fallback to legacy worker.advances[selectedMonth]
            const entriesTotal = monthAdvances.reduce((sum, a) => sum + (parseFloat(a.amount) || 0), 0);
            const legacyAdvance = parseFloat(worker.advances?.[selectedMonth]) || 0;
            const advanceTaken = entriesTotal > 0 ? entriesTotal : legacyAdvance;

            // Shift records for this worker in this month
            const monthShortages = getWorkerMonthShortages(worker.name);

            // Shortage Deductions: Sum of positive shortages (money missing from worker's shift)
            const shortageDeductions = monthShortages
                .filter(s => (parseFloat(s.shortage) || 0) > 0)
                .reduce((sum, s) => sum + (parseFloat(s.shortage) || 0), 0);

            const shortageShiftsCount = monthShortages.filter(s => (parseFloat(s.shortage) || 0) > 0).length;

            // Excess cash if any (revenue < distributed)
            const excessTotal = monthShortages
                .filter(s => (parseFloat(s.shortage) || 0) < 0)
                .reduce((sum, s) => sum + Math.abs(parseFloat(s.shortage) || 0), 0);

            // Net Remaining Salary Formula:
            // Base Salary - Advance Taken - Shift Shortage Deductions
            const baseSalary = parseFloat(worker.salary) || 0;
            const remaining = baseSalary - advanceTaken - shortageDeductions;

            return {
                ...worker,
                baseSalary,
                advanceTaken,
                monthAdvances,
                advanceCount: monthAdvances.length,
                monthShortages,
                shortageDeductions,
                shortageShiftsCount,
                excessTotal,
                remaining
            };
        });
    }, [workers, selectedMonth, workerAdvances, getWorkerMonthShortages]);

    // Export comprehensive worker report to Excel
    const exportWorkerToExcel = useCallback((worker) => {
        const monthAdvances = (workerAdvances[worker.id] || []).filter(a => a.date && a.date.startsWith(selectedMonth));
        const entriesTotal = monthAdvances.reduce((sum, a) => sum + (parseFloat(a.amount) || 0), 0);
        const legacyAdvance = parseFloat(worker.advances?.[selectedMonth]) || 0;
        const advanceTaken = entriesTotal > 0 ? entriesTotal : legacyAdvance;

        const shortages = getWorkerMonthShortages(worker.name);
        const shortageDeductions = shortages
            .filter(s => (parseFloat(s.shortage) || 0) > 0)
            .reduce((sum, s) => sum + (parseFloat(s.shortage) || 0), 0);

        const baseSalary = parseFloat(worker.salary) || 0;
        const remainingSalary = baseSalary - advanceTaken - shortageDeductions;
        const monthName = getMonthName(selectedMonth);

        // Prepare combined structured sheet
        const rows = [
            ['PETROL PUMP MANAGEMENT - WORKER SALARY & PAYMENTS STATEMENT'],
            ['Worker Name:', worker.name, 'Phone:', worker.phone],
            ['Statement Month:', monthName, 'Generated On:', new Date().toLocaleDateString('en-IN')],
            [],
            ['========================================================================'],
            ['                 SALARY & DEDUCTIONS CALCULATION DETAILS                '],
            ['========================================================================'],
            ['PARTICULARS', 'IMPACT', 'AMOUNT (₹)', 'CALCULATION REMARKS'],
            ['1. Base Monthly Salary', '+ Contract Base', baseSalary, 'Agreed fixed monthly salary'],
            ['2. Total Advances Taken', '- Deducted', -advanceTaken, `Total of ${monthAdvances.length} advance payment(s) on specific days`],
            ['3. Shift Shortage Cut', '- Deducted', -shortageDeductions, `Total cash shortage from ${shortages.filter(s => (s.shortage || 0) > 0).length} shift(s)`],
            ['------------------------------------------------------------------------'],
            ['NET REMAINING PAYABLE SALARY', '= Final Payout', remainingSalary, remainingSalary >= 0 ? 'Payable to worker' : 'Worker owes pump (Deficit)'],
            [],
            ['========================================================================'],
            ['                ADVANCE PAYMENTS LOG (BY SPECIFIC DAY)                  '],
            ['========================================================================'],
            ['Date', 'Amount (₹)', 'Payment Mode', 'Remarks / Reason']
        ];

        if (monthAdvances.length === 0) {
            rows.push(['No advance payments logged for this month', '-', '-', '-']);
        } else {
            monthAdvances.forEach(adv => {
                rows.push([
                    formatDate(adv.date),
                    parseFloat(adv.amount) || 0,
                    adv.paymentMode || 'Cash',
                    adv.note || 'Advance Payment'
                ]);
            });
        }
        rows.push(['TOTAL ADVANCES TAKEN', advanceTaken, '', 'Deducted from Monthly Salary']);
        rows.push([]);

        rows.push(
            ['========================================================================'],
            ['             SHIFT RECORDS & SHORTAGE DEDUCTIONS LOG                    '],
            ['========================================================================'],
            ['Date', 'Machine', 'Shift', 'Revenue (₹)', 'Distributed (₹)', 'Shortage (₹)', 'Salary Impact']
        );

        if (shortages.length === 0) {
            rows.push(['No shift records found for this month', '-', '-', '-', '-', '-', '-']);
        } else {
            shortages.forEach(s => {
                const shortAmt = parseFloat(s.shortage) || 0;
                let impact = 'Balanced (₹0.00)';
                if (shortAmt > 0) {
                    impact = `Cut from salary (-₹${shortAmt.toFixed(2)})`;
                } else if (shortAmt < 0) {
                    impact = `Excess cash (+₹${Math.abs(shortAmt).toFixed(2)})`;
                }
                rows.push([
                    formatDate(s.date),
                    s.machineId || '-',
                    s.shift || '-',
                    parseFloat(s.revenue) || 0,
                    parseFloat(s.distributed) || 0,
                    shortAmt,
                    impact
                ]);
            });
        }
        rows.push(['TOTAL SHIFT SHORTAGES CUT', '', '', '', '', shortageDeductions, 'Deducted from Remaining Salary']);

        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Salary Statement');

        ws['!cols'] = [
            { wch: 28 },
            { wch: 18 },
            { wch: 20 },
            { wch: 36 },
            { wch: 18 },
            { wch: 18 },
            { wch: 30 }
        ];

        const fileName = `${monthName.replace(' ', '_')}_${worker.name.replace(/\s+/g, '_')}_Salary_Statement.xlsx`;
        XLSX.writeFile(wb, fileName);
        showToast(`Downloaded statement: ${fileName}`, 'success');
    }, [selectedMonth, workerAdvances, getWorkerMonthShortages, showToast]);

    return (
        <div className="container mx-auto p-4 md:p-6 max-w-7xl font-sans">
            {/* Toast Notification */}
            {toast.show && (
                <div
                    className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-xl text-white font-medium flex items-center gap-2 border ${toast.type === 'error'
                            ? 'bg-red-600 border-red-700'
                            : 'bg-emerald-600 border-emerald-700'
                        }`}
                >
                    {toast.type === 'error' ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                    <span>{toast.message}</span>
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-800 flex items-center gap-2">
                        <span>👥</span> Staff & Worker Payments
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Track monthly salaries, log advance payments by specific day, and automatically deduct shift shortages from remaining salary.
                    </p>
                </div>
                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-lg shadow-sm font-semibold transition"
                >
                    <UserPlus className="w-5 h-5" />
                    Add New Worker
                </button>
            </div>

            {/* Worker Payments Section Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {/* Section Subheader & Month Selector */}
                <div className="p-4 md:p-6 bg-slate-50 border-b border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-blue-100 text-blue-700 rounded-lg">
                            <Wallet className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-gray-800">
                                Worker Payments & Settlements ({workers.length})
                            </h2>
                            <p className="text-xs text-gray-500">
                                Real-time payout formula: <span className="font-semibold text-gray-700">Salary − Advances − Shift Shortages = Remaining Salary</span>
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                            Settlement Month:
                        </label>
                        <select
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(e.target.value)}
                            className="px-3 py-2 border border-gray-300 rounded-lg bg-white font-semibold text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            {Array.from({ length: 12 }, (_, i) => {
                                const date = new Date();
                                date.setMonth(date.getMonth() - i);
                                const monthValue = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                                return (
                                    <option key={monthValue} value={monthValue}>
                                        {date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                                    </option>
                                );
                            })}
                        </select>
                    </div>
                </div>

                {/* Workers List */}
                <div className="p-4 md:p-6 space-y-4">
                    {workerStats.length === 0 ? (
                        <div className="text-center py-16 text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                            <UserPlus className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                            <p className="text-lg font-medium text-gray-600">No workers added yet.</p>
                            <p className="text-sm text-gray-400 mt-1">Click "Add New Worker" to start tracking worker payments, daily advances, and shift shortages.</p>
                        </div>
                    ) : (
                        workerStats.map(worker => {
                            const isExpanded = !!expandedWorkers[worker.id];
                            const inlineForm = inlineAdvanceForms[worker.id] || {};
                            const todayStr = new Date().toISOString().split('T')[0];
                            const defaultInlineDate = todayStr.startsWith(selectedMonth) ? todayStr : `${selectedMonth}-01`;

                            return (
                                <div
                                    key={worker.id}
                                    className={`rounded-xl border transition-all duration-200 overflow-hidden ${isExpanded
                                            ? 'border-blue-400 shadow-md ring-1 ring-blue-200'
                                            : 'border-gray-200 hover:border-gray-300 shadow-sm'
                                        }`}
                                >
                                    {/* Worker Summary Header Row */}
                                    <div className="bg-white p-4 md:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                        {/* Worker Identity */}
                                        <div className="flex items-center gap-3.5 min-w-[200px]">
                                            <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                                                {worker.name.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <h3 className="text-base md:text-lg font-bold text-gray-900 leading-tight">
                                                    {worker.name}
                                                </h3>
                                                <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                                                    <span>📞 {worker.phone}</span>
                                                </p>
                                            </div>
                                        </div>

                                        {/* Metrics Row: Base Salary, Advances, Shortages, Remaining */}
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4 flex-1 max-w-3xl">
                                            {/* 1. Base Salary */}
                                            <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-2.5 text-center">
                                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                                                    Monthly Salary
                                                </span>
                                                <span className="text-sm md:text-base font-bold text-gray-900 mt-0.5 block">
                                                    ₹{worker.baseSalary.toLocaleString('en-IN')}
                                                </span>
                                                <span className="text-[10px] text-slate-400 block font-medium">Base Contract</span>
                                            </div>

                                            {/* 2. Advances Taken with Quick + Add */}
                                            <div className="bg-amber-50/70 border border-amber-200/80 rounded-lg p-2.5 text-center relative group">
                                                <div className="flex items-center justify-center gap-1">
                                                    <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">
                                                        Advance
                                                    </span>
                                                    <button
                                                        onClick={() => openAdvanceModal(worker)}
                                                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-[10px] transition"
                                                        title="Add advance for specific day"
                                                    >
                                                        <Plus className="w-3 h-3" />
                                                    </button>
                                                </div>
                                                <span className="text-sm md:text-base font-bold text-amber-900 mt-0.5 block">
                                                    {worker.advanceTaken > 0 ? `-₹${worker.advanceTaken.toLocaleString('en-IN')}` : '₹0'}
                                                </span>
                                                <span className="text-[10px] text-amber-700 font-medium block">
                                                    {worker.advanceCount > 0 ? `${worker.advanceCount} advance(s)` : 'No advances'}
                                                </span>
                                            </div>

                                            {/* 3. Shift Shortage Cut */}
                                            <div className={`border rounded-lg p-2.5 text-center ${worker.shortageDeductions > 0
                                                    ? 'bg-rose-50/80 border-rose-200 text-rose-900'
                                                    : 'bg-slate-50 border-slate-200/80 text-slate-700'
                                                }`}>
                                                <span className="text-[11px] font-bold uppercase tracking-wider block">
                                                    Shortage Cut
                                                </span>
                                                <span className={`text-sm md:text-base font-bold mt-0.5 block ${worker.shortageDeductions > 0 ? 'text-rose-700' : 'text-gray-700'
                                                    }`}>
                                                    {worker.shortageDeductions > 0
                                                        ? `-₹${worker.shortageDeductions.toLocaleString('en-IN')}`
                                                        : '₹0'}
                                                </span>
                                                <span className="text-[10px] block font-medium opacity-80">
                                                    {worker.shortageShiftsCount > 0 ? `${worker.shortageShiftsCount} shift shortage(s)` : 'Balanced shifts'}
                                                </span>
                                            </div>

                                            {/* 4. Net Remaining Salary */}
                                            <div className={`border rounded-lg p-2.5 text-center ${worker.remaining >= 0
                                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                                                    : 'bg-red-50 border-red-300 text-red-950'
                                                }`}>
                                                <span className="text-[11px] font-bold uppercase tracking-wider block">
                                                    Remaining Salary
                                                </span>
                                                <span className={`text-sm md:text-base font-extrabold mt-0.5 block ${worker.remaining >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                                    }`}>
                                                    ₹{worker.remaining.toLocaleString('en-IN')}
                                                </span>
                                                <span className="text-[10px] block font-semibold">
                                                    {worker.remaining >= 0 ? 'Net Payable' : 'Worker Due (Deficit)'}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="flex items-center gap-2 justify-end pt-2 lg:pt-0 border-t lg:border-t-0 border-gray-100">
                                            <button
                                                onClick={() => openAdvanceModal(worker)}
                                                className="flex items-center gap-1 px-3 py-2 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg text-xs font-semibold transition"
                                                title="Add advance for specific day"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                + Advance
                                            </button>

                                            <button
                                                onClick={() => toggleWorkerDetails(worker.id)}
                                                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${isExpanded
                                                        ? 'bg-blue-600 text-white shadow-sm'
                                                        : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                                                    }`}
                                            >
                                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                Details
                                            </button>

                                            <button
                                                onClick={() => exportWorkerToExcel(worker)}
                                                className="flex items-center gap-1 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold transition"
                                                title="Download detailed Excel Statement"
                                            >
                                                <Download className="w-3.5 h-3.5" />
                                                Excel
                                            </button>

                                            <button
                                                onClick={() => openEditModal(worker)}
                                                className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                                title="Edit Worker Profile"
                                            >
                                                <Edit2 className="w-4 h-4" />
                                            </button>

                                            <button
                                                onClick={() => handleDeleteWorker(worker.id, worker.name)}
                                                className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                                title="Delete Worker"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* EXPANDED DETAILS SECTION: Calculation Details, Advances By Day, Shift Shortages */}
                                    {isExpanded && (
                                        <div className="p-4 md:p-6 bg-slate-50/70 border-t border-blue-100 space-y-6">

                                            {/* 1. VISIBLE CALCULATION BREAKDOWN CARD */}
                                            <div className="bg-white rounded-xl p-4 md:p-5 border border-gray-200 shadow-sm">
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100 mb-4">
                                                    <div>
                                                        <h5 className="font-bold text-gray-800 flex items-center gap-2 text-base">
                                                            <Receipt className="w-4 h-4 text-gray-500" />
                                                            Salary & Deductions Calculation Details
                                                        </h5>
                                                        <p className="text-xs text-gray-500 mt-0.5">
                                                            Summary breakdown for <span className="font-medium text-gray-700">{worker.name}</span> ({getMonthName(selectedMonth)})
                                                        </p>
                                                    </div>

                                                    <div className="text-left sm:text-right bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200">
                                                        <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold block">
                                                            Remaining Salary
                                                        </span>
                                                        <span className="text-lg font-bold text-gray-900">
                                                            ₹{worker.remaining.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Calculation Equation Steps */}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                                    {/* Step 1: Base Salary */}
                                                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                                                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block">
                                                            1. Monthly Salary
                                                        </span>
                                                        <p className="text-lg font-bold text-gray-900 mt-1">
                                                            ₹{worker.baseSalary.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                        </p>
                                                        <p className="text-xs text-gray-500 mt-0.5">
                                                            Contract base pay
                                                        </p>
                                                    </div>

                                                    {/* Step 2: Advances Taken */}
                                                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                                                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block">
                                                            2. Advance Taken
                                                        </span>
                                                        <p className="text-lg font-bold text-gray-900 mt-1">
                                                            {worker.advanceTaken > 0 ? `-₹${worker.advanceTaken.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '₹0.00'}
                                                        </p>
                                                        <p className="text-xs text-gray-500 mt-0.5">
                                                            {worker.advanceCount > 0 ? `${worker.advanceCount} payment(s) logged` : 'No advances taken'}
                                                        </p>
                                                    </div>

                                                    {/* Step 3: Shift Shortages Cut */}
                                                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                                                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block">
                                                            3. Shift Shortages
                                                        </span>
                                                        <p className="text-lg font-bold text-gray-900 mt-1">
                                                            {worker.shortageDeductions > 0
                                                                ? `-₹${worker.shortageDeductions.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                                                                : '₹0.00'}
                                                        </p>
                                                        <p className="text-xs text-gray-500 mt-0.5">
                                                            {worker.shortageShiftsCount > 0 ? `${worker.shortageShiftsCount} shortage shift(s)` : 'No shift shortages'}
                                                        </p>
                                                    </div>

                                                    {/* Step 4: Net Remaining */}
                                                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                                                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block">
                                                            Remaining Salary
                                                        </span>
                                                        <p className="text-lg font-bold text-gray-900 mt-1">
                                                            ₹{worker.remaining.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                        </p>
                                                        <p className="text-xs text-gray-500 mt-0.5">
                                                            {worker.remaining >= 0 ? 'Net amount payable' : 'Worker deficit balance'}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Formula bar */}
                                                <div className="mt-3 p-2.5 bg-gray-50 border border-gray-200 rounded-lg flex flex-wrap items-center justify-between text-xs text-gray-600 gap-2">
                                                    <div>
                                                        <span className="font-semibold text-gray-700">Formula:</span> ₹{worker.baseSalary.toLocaleString('en-IN')} (Salary) − ₹{worker.advanceTaken.toLocaleString('en-IN')} (Advance) − ₹{worker.shortageDeductions.toLocaleString('en-IN')} (Shortage) = <span className="font-bold text-gray-900">₹{worker.remaining.toLocaleString('en-IN')}</span>
                                                    </div>
                                                    <div className="text-gray-500">
                                                        {worker.remaining >= 0
                                                            ? 'Deductions subtracted from monthly salary'
                                                            : 'Advances and shortages exceed monthly salary'}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* 2. ADVANCE PAYMENTS LOG BY SPECIFIC DAY */}
                                            <div className="bg-white rounded-xl p-4 md:p-5 border border-gray-200 shadow-sm">
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-gray-100">
                                                    <div>
                                                        <h5 className="font-bold text-gray-800 flex items-center gap-2">
                                                            <CreditCard className="w-4 h-4 text-amber-600" />
                                                            Advance Payments Log (Specific Days)
                                                        </h5>
                                                        <p className="text-xs text-gray-500">
                                                            Record advance given on any specific date. Each entry is saved here and automatically deducted from remaining salary.
                                                        </p>
                                                    </div>
                                                    <div className="text-sm font-semibold text-amber-800 bg-amber-50 px-3 py-1 rounded-lg border border-amber-200">
                                                        Total Advances: ₹{worker.advanceTaken.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    </div>
                                                </div>

                                                {/* Inline Quick Add Advance Form */}
                                                <div className="bg-amber-50/60 p-3 rounded-lg border border-amber-200/70 mb-4">
                                                    <p className="text-xs font-bold text-amber-900 mb-2 flex items-center gap-1">
                                                        <Plus className="w-3.5 h-3.5" />
                                                        Add Advance for a Specific Day:
                                                    </p>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5 items-end">
                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                                                                Date of Advance *
                                                            </label>
                                                            <input
                                                                type="date"
                                                                value={inlineForm.date || defaultInlineDate}
                                                                onChange={(e) => setInlineAdvanceForms(prev => ({
                                                                    ...prev,
                                                                    [worker.id]: { ...inlineForm, date: e.target.value }
                                                                }))}
                                                                className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-md bg-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                                                            />
                                                        </div>

                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                                                                Advance Amount (₹) *
                                                            </label>
                                                            <input
                                                                type="number"
                                                                placeholder="e.g. 1000"
                                                                value={inlineForm.amount || ''}
                                                                onChange={(e) => setInlineAdvanceForms(prev => ({
                                                                    ...prev,
                                                                    [worker.id]: { ...inlineForm, amount: e.target.value }
                                                                }))}
                                                                className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-md bg-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                                                            />
                                                        </div>

                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                                                                Payment Mode
                                                            </label>
                                                            <select
                                                                value={inlineForm.paymentMode || 'Cash'}
                                                                onChange={(e) => setInlineAdvanceForms(prev => ({
                                                                    ...prev,
                                                                    [worker.id]: { ...inlineForm, paymentMode: e.target.value }
                                                                }))}
                                                                className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-md bg-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                                                            >
                                                                <option value="Cash">Cash</option>
                                                                <option value="PhonePe / UPI">PhonePe / UPI</option>
                                                                <option value="Google Pay">Google Pay</option>
                                                                <option value="Bank Transfer">Bank Transfer</option>
                                                                <option value="Other">Other</option>
                                                            </select>
                                                        </div>

                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                                                                Remarks / Note
                                                            </label>
                                                            <input
                                                                type="text"
                                                                placeholder="e.g. Festival, Emergency"
                                                                value={inlineForm.note || ''}
                                                                onChange={(e) => setInlineAdvanceForms(prev => ({
                                                                    ...prev,
                                                                    [worker.id]: { ...inlineForm, note: e.target.value }
                                                                }))}
                                                                className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-md bg-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                                                            />
                                                        </div>

                                                        <div>
                                                            <button
                                                                onClick={() => handleSaveInlineAdvance(worker.id)}
                                                                className="w-full py-1.5 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-md text-xs font-bold transition shadow-sm flex items-center justify-center gap-1"
                                                            >
                                                                <Plus className="w-3.5 h-3.5" />
                                                                Save Advance
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Advances Table */}
                                                <div className="overflow-x-auto">
                                                    <table className="min-w-full divide-y divide-gray-200 text-xs">
                                                        <thead className="bg-gray-50">
                                                            <tr>
                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600 uppercase">Date of Advance</th>
                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600 uppercase">Amount (₹)</th>
                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600 uppercase">Payment Mode</th>
                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600 uppercase">Remarks / Purpose</th>
                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600 uppercase">Action</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="bg-white divide-y divide-gray-100">
                                                            {worker.monthAdvances.length === 0 ? (
                                                                <tr>
                                                                    <td colSpan="5" className="px-3 py-5 text-center text-gray-400">
                                                                        No advance entries logged for {getMonthName(selectedMonth)}. Use the form above to record advance on a specific day.
                                                                    </td>
                                                                </tr>
                                                            ) : (
                                                                worker.monthAdvances.map((adv) => (
                                                                    <tr key={adv.id} className="hover:bg-amber-50/40 transition">
                                                                        <td className="px-3 py-2 font-medium text-gray-900 flex items-center gap-1.5">
                                                                            <Calendar className="w-3.5 h-3.5 text-amber-600" />
                                                                            {formatDate(adv.date)}
                                                                        </td>
                                                                        <td className="px-3 py-2 text-right font-bold text-amber-900">
                                                                            ₹{parseFloat(adv.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                        </td>
                                                                        <td className="px-3 py-2 text-gray-600">
                                                                            <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-medium">
                                                                                {adv.paymentMode || 'Cash'}
                                                                            </span>
                                                                        </td>
                                                                        <td className="px-3 py-2 text-gray-600">
                                                                            {adv.note || 'Advance Payment'}
                                                                        </td>
                                                                        <td className="px-3 py-2 text-right">
                                                                            <button
                                                                                onClick={() => handleDeleteAdvance(worker.id, adv.id, adv.amount, adv.date)}
                                                                                className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition"
                                                                                title="Delete this advance entry"
                                                                            >
                                                                                <Trash2 className="w-3.5 h-3.5 inline" />
                                                                            </button>
                                                                        </td>
                                                                    </tr>
                                                                ))
                                                            )}
                                                        </tbody>
                                                        {worker.monthAdvances.length > 0 && (
                                                            <tfoot className="bg-amber-50/50 font-bold border-t border-amber-200">
                                                                <tr>
                                                                    <td className="px-3 py-2 text-amber-900">Total Advances Deducted:</td>
                                                                    <td className="px-3 py-2 text-right text-amber-900">
                                                                        -₹{worker.advanceTaken.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                    </td>
                                                                    <td colSpan="3" className="px-3 py-2 text-xs text-amber-700 font-normal">
                                                                        (Subtracted directly from remaining salary)
                                                                    </td>
                                                                </tr>
                                                            </tfoot>
                                                        )}
                                                    </table>
                                                </div>
                                            </div>

                                            {/* 3. SHIFT RECORDS & SHORTAGE DEDUCTIONS */}
                                            <div className="bg-white rounded-xl p-4 md:p-5 border border-gray-200 shadow-sm">
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-gray-100">
                                                    <div>
                                                        <h5 className="font-bold text-gray-800 flex items-center gap-2">
                                                            <Clock className="w-4 h-4 text-rose-600" />
                                                            Shift Records & Shortage Deductions ({getMonthName(selectedMonth)})
                                                        </h5>
                                                        <p className="text-xs text-gray-500">
                                                            Shortages from each shift are recorded here and automatically cut from the worker's remaining salary.
                                                        </p>
                                                    </div>
                                                    <div className="text-sm font-semibold text-rose-800 bg-rose-50 px-3 py-1 rounded-lg border border-rose-200">
                                                        Total Shortages Cut: ₹{worker.shortageDeductions.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    </div>
                                                </div>

                                                <div className="overflow-x-auto">
                                                    <table className="min-w-full divide-y divide-gray-200 text-xs">
                                                        <thead className="bg-gray-50">
                                                            <tr>
                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600 uppercase">Date</th>
                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600 uppercase">Machine</th>
                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600 uppercase">Shift</th>
                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600 uppercase">Revenue (₹)</th>
                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600 uppercase">Distributed (₹)</th>
                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600 uppercase">Shortage / Excess (₹)</th>
                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600 uppercase">Salary Impact</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="bg-white divide-y divide-gray-100">
                                                            {worker.monthShortages.length === 0 ? (
                                                                <tr>
                                                                    <td colSpan="7" className="px-3 py-6 text-center text-gray-400">
                                                                        No shift entries recorded for this worker in {getMonthName(selectedMonth)}.
                                                                    </td>
                                                                </tr>
                                                            ) : (
                                                                worker.monthShortages.map((record, idx) => {
                                                                    const shortAmt = parseFloat(record.shortage) || 0;
                                                                    const hasShortage = shortAmt > 0;
                                                                    const hasExcess = shortAmt < 0;

                                                                    return (
                                                                        <tr key={idx} className={`hover:bg-gray-50 transition ${hasShortage ? 'bg-rose-50/20' : ''}`}>
                                                                            <td className="px-3 py-2 font-medium text-gray-900">{formatDate(record.date)}</td>
                                                                            <td className="px-3 py-2 font-semibold text-gray-700">{record.machineId || '-'}</td>
                                                                            <td className="px-3 py-2">
                                                                                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                                                                        record.shift === 'Shift A' || record.shift === 'Day'
                                                                                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                                                                            : record.shift === 'Shift B'
                                                                                                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                                                                                : record.shift === 'Shift C' || record.shift === 'Night'
                                                                                                    ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                                                                                    : 'bg-gray-100 text-gray-800 border border-gray-200'
                                                                                    }`}>
                                                                                    {record.shift || '-'}
                                                                                </span>
                                                                            </td>
                                                                            <td className="px-3 py-2 text-right text-blue-600 font-medium">
                                                                                ₹{(parseFloat(record.revenue) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                            </td>
                                                                            <td className="px-3 py-2 text-right text-emerald-600 font-medium">
                                                                                ₹{(parseFloat(record.distributed) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                            </td>
                                                                            <td className={`px-3 py-2 text-right font-bold ${hasShortage ? 'text-rose-600' : hasExcess ? 'text-emerald-600' : 'text-gray-600'
                                                                                }`}>
                                                                                {hasShortage
                                                                                    ? `-₹${shortAmt.toFixed(2)}`
                                                                                    : hasExcess
                                                                                        ? `+₹${Math.abs(shortAmt).toFixed(2)}`
                                                                                        : '₹0.00'}
                                                                            </td>
                                                                            <td className="px-3 py-2">
                                                                                {hasShortage ? (
                                                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-bold">
                                                                                        <ArrowDownRight className="w-3 h-3" />
                                                                                        Cut from salary (-₹{shortAmt.toFixed(2)})
                                                                                    </span>
                                                                                ) : hasExcess ? (
                                                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                                                                                        +₹{Math.abs(shortAmt).toFixed(2)} excess cash
                                                                                    </span>
                                                                                ) : (
                                                                                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-gray-100 text-gray-600 text-[11px]">
                                                                                        Balanced (No cut)
                                                                                    </span>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })
                                                            )}
                                                        </tbody>
                                                        {worker.monthShortages.length > 0 && (
                                                            <tfoot className="bg-rose-50/50 font-bold border-t border-rose-200">
                                                                <tr>
                                                                    <td colSpan="5" className="px-3 py-2 text-rose-900">
                                                                        Total Shortage Deductions:
                                                                    </td>
                                                                    <td className="px-3 py-2 text-right text-rose-700">
                                                                        -₹{worker.shortageDeductions.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                    </td>
                                                                    <td className="px-3 py-2 text-xs text-rose-700 font-normal">
                                                                        (Subtracted directly from remaining salary)
                                                                    </td>
                                                                </tr>
                                                            </tfoot>
                                                        )}
                                                    </table>
                                                </div>
                                            </div>

                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* MODAL: Add Advance on Specific Day */}
            {isAdvanceModalOpen && advanceModalWorker && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md border border-gray-100">
                        <div className="flex justify-between items-center mb-4 border-b pb-3">
                            <div>
                                <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                    <Wallet className="w-5 h-5 text-amber-600" />
                                    Record Advance Amount
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Worker: <span className="font-semibold text-gray-700">{advanceModalWorker.name}</span>
                                </p>
                            </div>
                            <button
                                onClick={() => setIsAdvanceModalOpen(false)}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Date of Advance *
                                </label>
                                <input
                                    type="date"
                                    value={advanceModalForm.date}
                                    onChange={(e) => setAdvanceModalForm(prev => ({ ...prev, date: e.target.value }))}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                                />
                                <span className="text-[11px] text-gray-400 mt-0.5 block">
                                    Specify the exact day this advance was paid.
                                </span>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Advance Amount (₹) *
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    placeholder="e.g. 2000"
                                    value={advanceModalForm.amount}
                                    onChange={(e) => setAdvanceModalForm(prev => ({ ...prev, amount: e.target.value }))}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-semibold text-gray-900"
                                />
                            </div>

                            {/* Quick Presets */}
                            <div className="flex items-center gap-2">
                                <span className="text-[11px] text-gray-500">Quick:</span>
                                {[500, 1000, 2000, 5000].map(amt => (
                                    <button
                                        key={amt}
                                        type="button"
                                        onClick={() => setAdvanceModalForm(prev => ({ ...prev, amount: amt.toString() }))}
                                        className="px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 rounded font-medium"
                                    >
                                        +₹{amt}
                                    </button>
                                ))}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Payment Mode
                                </label>
                                <select
                                    value={advanceModalForm.paymentMode}
                                    onChange={(e) => setAdvanceModalForm(prev => ({ ...prev, paymentMode: e.target.value }))}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                                >
                                    <option value="Cash">Cash</option>
                                    <option value="PhonePe / UPI">PhonePe / UPI</option>
                                    <option value="Google Pay">Google Pay</option>
                                    <option value="Bank Transfer">Bank Transfer</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Remarks / Purpose (Optional)
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Festival advance, Medical, Emergency"
                                    value={advanceModalForm.note}
                                    onChange={(e) => setAdvanceModalForm(prev => ({ ...prev, note: e.target.value }))}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                                />
                            </div>

                            <div className="flex gap-3 pt-3">
                                <button
                                    onClick={handleSaveAdvanceModal}
                                    className="flex-1 bg-amber-600 hover:bg-amber-700 text-white py-2.5 rounded-lg text-sm font-bold transition shadow-sm"
                                >
                                    Save Advance Entry
                                </button>
                                <button
                                    onClick={() => setIsAdvanceModalOpen(false)}
                                    className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Add Worker Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md border border-gray-100">
                        <div className="flex justify-between items-center mb-4 border-b pb-3">
                            <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                <UserPlus className="w-5 h-5 text-emerald-600" />
                                Add New Worker
                            </h3>
                            <button
                                onClick={() => {
                                    setIsAddModalOpen(false);
                                    setNewWorkerName('');
                                    setNewWorkerPhone('');
                                    setNewWorkerSalary('');
                                }}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Worker Name *
                                </label>
                                <input
                                    type="text"
                                    value={newWorkerName}
                                    onChange={(e) => setNewWorkerName(e.target.value)}
                                    placeholder="Enter full name"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Phone Number *
                                </label>
                                <input
                                    type="tel"
                                    value={newWorkerPhone}
                                    onChange={(e) => setNewWorkerPhone(e.target.value)}
                                    placeholder="Enter 10-digit mobile number"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Monthly Salary (₹) *
                                </label>
                                <input
                                    type="number"
                                    value={newWorkerSalary}
                                    onChange={(e) => setNewWorkerSalary(e.target.value)}
                                    placeholder="e.g. 15000"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button
                                    onClick={handleAddWorker}
                                    className="flex-1 bg-emerald-600 text-white px-4 py-2.5 rounded-lg hover:bg-emerald-700 font-semibold transition"
                                >
                                    Add Worker
                                </button>
                                <button
                                    onClick={() => {
                                        setIsAddModalOpen(false);
                                        setNewWorkerName('');
                                        setNewWorkerPhone('');
                                        setNewWorkerSalary('');
                                    }}
                                    className="px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-semibold transition"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Edit Worker Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md border border-gray-100">
                        <div className="flex justify-between items-center mb-4 border-b pb-3">
                            <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                <Edit2 className="w-5 h-5 text-blue-600" />
                                Edit Worker Profile
                            </h3>
                            <button
                                onClick={() => {
                                    setIsEditModalOpen(false);
                                    setEditingWorker(null);
                                    setNewWorkerName('');
                                    setNewWorkerPhone('');
                                    setNewWorkerSalary('');
                                }}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Worker Name *
                                </label>
                                <input
                                    type="text"
                                    value={newWorkerName}
                                    onChange={(e) => setNewWorkerName(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Phone Number *
                                </label>
                                <input
                                    type="tel"
                                    value={newWorkerPhone}
                                    onChange={(e) => setNewWorkerPhone(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Monthly Salary (₹) *
                                </label>
                                <input
                                    type="number"
                                    value={newWorkerSalary}
                                    onChange={(e) => setNewWorkerSalary(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button
                                    onClick={handleEditWorker}
                                    className="flex-1 bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 font-semibold transition"
                                >
                                    Update Worker
                                </button>
                                <button
                                    onClick={() => {
                                        setIsEditModalOpen(false);
                                        setEditingWorker(null);
                                        setNewWorkerName('');
                                        setNewWorkerPhone('');
                                        setNewWorkerSalary('');
                                    }}
                                    className="px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-semibold transition"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default WorkerData;
