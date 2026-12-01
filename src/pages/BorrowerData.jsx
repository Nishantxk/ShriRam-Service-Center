import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, X, Search, CheckCircle, AlertCircle, Trash2, Download, MessageCircle } from 'lucide-react';
import * as XLSX from 'xlsx';
import localStorageService from '../services/localStorage.service';

// Toast component
const Toast = ({ notification, onClose }) => {
    useEffect(() => {
        if (notification) {
            const timer = setTimeout(onClose, 4000);
            return () => clearTimeout(timer);
        }
    }, [notification, onClose]);

    if (!notification) return null;

    const Icon = notification.type === 'success' ? CheckCircle : AlertCircle;
    const bgColor = notification.type === 'success' ? 'bg-emerald-600' : 'bg-red-600';

    return (
        <div className={`fixed bottom-4 right-4 p-4 rounded-xl shadow-2xl z-50 flex items-center space-x-3 max-w-sm ${bgColor}`}>
            <Icon className="w-6 h-6 text-white" />
            <span className="text-white font-medium text-sm">{notification.message}</span>
        </div>
    );
};

function BorrowerData() {
    const [notification, setNotification] = useState(null);
    const [borrowers, setBorrowers] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [monthFilter, setMonthFilter] = useState('all');

    // Form states
    const [newBorrowerName, setNewBorrowerName] = useState('');
    const [newBorrowerPhone, setNewBorrowerPhone] = useState('');

    const showToast = useCallback((message, type) => {
        setNotification({ message, type, id: Date.now() });
    }, []);

    // Load data
    useEffect(() => {
        loadData();
    }, []);

    const loadData = useCallback(() => {
        const allBorrowers = localStorageService.getBorrowers();
        setBorrowers(allBorrowers);

        // Load all transactions from all borrowers
        const allTransactions = [];
        allBorrowers.forEach(borrower => {
            const borrowerTransactions = localStorageService.getBorrowerTransactions(borrower.id);
            allTransactions.push(...borrowerTransactions);
        });
        setTransactions(allTransactions);
    }, []);

    // Generate month options
    const monthOptions = useMemo(() => {
        const options = [{ value: 'all', label: 'All Months' }];
        const today = new Date();

        for (let i = 0; i < 6; i++) {
            const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
            const monthYear = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const label = d.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
            options.push({ value: monthYear, label });
        }

        return options;
    }, []);

    // Calculate borrower summary
    const borrowerSummary = useMemo(() => {
        const summary = {};

        // Initialize all borrowers
        borrowers.forEach(borrower => {
            const nameMatch = !searchQuery || borrower.name.toLowerCase().includes(searchQuery.toLowerCase());
            if (nameMatch) {
                summary[borrower.id] = {
                    name: borrower.name,
                    phone: borrower.phone,
                    balance: borrower.balance || 0,
                    transactions: []
                };
            }
        });

        // Add transactions
        transactions.forEach(txn => {
            const txnMonth = txn.date ? txn.date.substring(0, 7) : '';
            const monthMatch = monthFilter === 'all' || txnMonth === monthFilter;

            if (monthMatch && summary[txn.borrowerId]) {
                summary[txn.borrowerId].transactions.push(txn);
            }
        });

        // Sort transactions by date (most recent first) for each borrower
        Object.values(summary).forEach(borrowerData => {
            borrowerData.transactions.sort((a, b) => {
                // First sort by date (most recent first)
                const dateA = a.date || a.createdAt?.substring(0, 10) || '';
                const dateB = b.date || b.createdAt?.substring(0, 10) || '';
                if (dateB !== dateA) return dateB.localeCompare(dateA);
                // Then by createdAt timestamp (most recent first)
                const timeA = a.createdAt || '';
                const timeB = b.createdAt || '';
                return timeB.localeCompare(timeA);
            });
        });

        return summary;
    }, [borrowers, transactions, searchQuery, monthFilter]);

    // Handle add borrower
    const handleAddBorrower = useCallback((e) => {
        e.preventDefault();

        if (!newBorrowerName.trim() || !newBorrowerPhone.trim()) {
            showToast('Please enter both name and phone number', 'error');
            return;
        }

        const exists = borrowers.some(b => b.name.toLowerCase() === newBorrowerName.toLowerCase());
        if (exists) {
            showToast(`Borrower '${newBorrowerName}' already exists`, 'error');
            return;
        }

        localStorageService.addBorrower({
            name: newBorrowerName.trim(),
            phone: newBorrowerPhone.trim()
        });

        loadData();
        setNewBorrowerName('');
        setNewBorrowerPhone('');
        setIsAddModalOpen(false);
        showToast(`Borrower '${newBorrowerName}' added successfully!`, 'success');
    }, [newBorrowerName, newBorrowerPhone, borrowers, showToast, loadData]);

    // Handle delete borrower
    const handleDeleteBorrower = useCallback((borrowerId, borrowerName) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${borrowerName}"?\n\nThis will permanently delete:\n- Borrower record\n- All transaction history\n\nThis action cannot be undone!`
        );

        if (confirmed) {
            try {
                localStorageService.deleteBorrower(borrowerId);
                showToast(`${borrowerName} deleted successfully`, 'success');
                loadData();
            } catch (error) {
                showToast('Failed to delete borrower', 'error');
            }
        }
    }, [showToast, loadData]);

    // Calculate grand total
    const grandTotal = useMemo(() => {
        return borrowers.reduce((sum, b) => sum + (b.balance || 0), 0);
    }, [borrowers]);

    // Send WhatsApp message to borrower
    const sendWhatsApp = useCallback((borrowerName, borrowerPhone, balance) => {
        if (!borrowerPhone) {
            showToast('No phone number found for this borrower', 'error');
            return;
        }

        // Load templates and profile from localStorage
        const savedTemplates = localStorage.getItem('messageTemplates');
        const savedProfile = localStorage.getItem('businessProfile');
        const templates = savedTemplates ? JSON.parse(savedTemplates) : null;
        const profile = savedProfile ? JSON.parse(savedProfile) : {};

        if (!templates) {
            showToast('No message template found. Set one up in Business Profile & Settings.', 'error');
            return;
        }

        // Use the borrower/debt template for balance reminders
        let message = templates.newBorrowerMessage || templates.jamaMessage || '';

        // Replace all variables
        const today = new Date();
        const dateStr = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;

        message = message
            .replace(/\{borrowerName\}/g, borrowerName)
            .replace(/\{businessName\}/g, profile.businessName || '')
            .replace(/\{phoneNumber\}/g, profile.phoneNumber || '')
            .replace(/\{amount\}/g, balance.toLocaleString('en-IN', { minimumFractionDigits: 2 }))
            .replace(/\{newBalance\}/g, balance.toLocaleString('en-IN', { minimumFractionDigits: 2 }))
            .replace(/\{oldBalance\}/g, balance.toLocaleString('en-IN', { minimumFractionDigits: 2 }))
            .replace(/\{date\}/g, dateStr)
            .replace(/\{fuelType\}/g, '')
            .replace(/\{liters\}/g, '');

        // Clean phone number — remove +, spaces, dashes; ensure starts with country code
        let phone = borrowerPhone.replace(/[\s\-\+\(\)]/g, '');
        if (phone.startsWith('0')) phone = '91' + phone.substring(1);
        if (!phone.startsWith('91')) phone = '91' + phone;

        const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    }, [showToast]);

    // Export borrower transactions to Excel
    const exportBorrowerToExcel = useCallback((borrower, borrowerTransactions) => {
        // Get current month for file name
        const now = new Date();
        const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

        // Prepare data for Excel
        const excelData = borrowerTransactions.map(txn => {
            // Format date to dd/mm/yy
            const d = new Date(txn.date);
            const formattedDate = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(-2)}`;

            return {
                'Date': formattedDate,
                'Type': txn.type,
                'Description': txn.description || '-',
                'Machine': txn.machineId || '-',
                'Worker': txn.workerName || '-',
                'Debit (₹)': txn.type === 'DEBT' ? txn.amount : '',
                'Credit (₹)': txn.type === 'PAYMENT' ? txn.amount : ''
            };
        });

        // Add summary row
        const totalDebt = borrowerTransactions.filter(t => t.type === 'DEBT').reduce((sum, t) => sum + t.amount, 0);
        const totalPayment = borrowerTransactions.filter(t => t.type === 'PAYMENT').reduce((sum, t) => sum + t.amount, 0);

        excelData.push({});  // Empty row
        excelData.push({
            'Date': 'TOTAL',
            'Type': '',
            'Description': '',
            'Machine': '',
            'Worker': '',
            'Debit (₹)': totalDebt,
            'Credit (₹)': totalPayment
        });
        excelData.push({
            'Date': 'Current Balance',
            'Type': '',
            'Description': '',
            'Machine': '',
            'Worker': '',
            'Debit (₹)': borrower.balance || 0,
            'Credit (₹)': ''
        });

        // Create workbook and worksheet
        const ws = XLSX.utils.json_to_sheet(excelData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Transactions');

        // Set column widths
        ws['!cols'] = [
            { wch: 12 }, // Date
            { wch: 10 }, // Type
            { wch: 25 }, // Description
            { wch: 10 }, // Machine
            { wch: 15 }, // Worker
            { wch: 12 }, // Debit
            { wch: 12 }  // Credit
        ];

        // Generate file name: Month_Year_BorrowerName.xlsx
        const fileName = `${monthName.replace(' ', '_')}_${borrower.name.replace(/\s+/g, '_')}.xlsx`;

        // Download
        XLSX.writeFile(wb, fileName);
        showToast(`Downloaded: ${fileName}`, 'success');
    }, [showToast]);

    const sortedBorrowerIds = Object.keys(borrowerSummary).sort((a, b) =>
        borrowerSummary[a].name.localeCompare(borrowerSummary[b].name)
    );

    return (
        <div className="max-w-full mx-auto space-y-6">
            <Toast notification={notification} onClose={() => setNotification(null)} />

            {/* Header */}
            <div className="bg-white shadow-lg rounded-xl p-6">
                <div className="flex justify-between items-start flex-wrap gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-800">Borrower Data Management</h1>
                        <p className="text-sm text-gray-600 mt-1">Track credit customers and outstanding debts</p>
                    </div>

                    <div className="text-right">
                        <p className="text-sm font-medium text-gray-600">Grand Total Outstanding</p>
                        <p className="text-3xl font-extrabold text-red-500">
                            ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </p>
                    </div>
                </div>
            </div>

            {/* Search and Filter */}
            <div className="bg-white shadow-lg rounded-xl p-6">
                <div className="flex flex-col md:flex-row gap-4">
                    <div className="flex-1 relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search borrower name..."
                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    <select
                        value={monthFilter}
                        onChange={(e) => setMonthFilter(e.target.value)}
                        className="md:w-52 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                        {monthOptions.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                    </select>

                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="flex items-center justify-center space-x-2 px-6 py-2 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition shadow-lg"
                    >
                        <Plus className="w-5 h-5" />
                        <span>Add Borrower</span>
                    </button>
                </div>
            </div>

            {/* Borrower List */}
            {sortedBorrowerIds.length === 0 ? (
                <div className="bg-white shadow-lg rounded-xl p-8 text-center">
                    <p className="text-gray-500">
                        {searchQuery ? 'No borrowers found matching your search.' : 'No borrowers added yet. Click "Add Borrower" to get started.'}
                    </p>
                </div>
            ) : (
                sortedBorrowerIds.map(borrowerId => {
                    const borrower = borrowerSummary[borrowerId];
                    const sortedTxns = [...borrower.transactions].sort((a, b) =>
                        (a.date || '').localeCompare(b.date || '')
                    );

                    return (
                        <div key={borrowerId} className="bg-white shadow-lg rounded-xl overflow-hidden">
                            {/* Borrower Header */}
                            <div className={`p-4 border-b flex justify-between items-center ${borrower.balance > 0 ? 'bg-red-50' : 'bg-gray-50'}`}>
                                <div className="flex items-center gap-4">
                                    <div>
                                        <h2 className="text-xl font-bold text-gray-800">{borrower.name}</h2>
                                        <p className="text-sm text-gray-600">Phone: {borrower.phone || 'N/A'}</p>
                                    </div>
                                    <button
                                        onClick={() => handleDeleteBorrower(borrowerId, borrower.name)}
                                        className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                                        title="Delete Borrower"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="text-right">
                                        <p className="text-sm text-gray-600">Current Balance</p>
                                        <p className="text-2xl font-extrabold text-red-500">
                                            ₹{borrower.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => sendWhatsApp(borrower.name, borrower.phone, borrower.balance)}
                                        className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors shadow-md"
                                        title="Send WhatsApp Message"
                                    >
                                        <MessageCircle className="w-5 h-5" />
                                        <span className="font-semibold">WhatsApp</span>
                                    </button>
                                    <button
                                        onClick={() => exportBorrowerToExcel(borrower, sortedTxns)}
                                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-md"
                                        title="Download Excel"
                                    >
                                        <Download className="w-5 h-5" />
                                        <span className="font-semibold">Excel</span>
                                    </button>
                                </div>
                            </div>

                            {/* Transactions Table */}
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Machine</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Worker</th>
                                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-100">
                                        {sortedTxns.length === 0 ? (
                                            <tr>
                                                <td colSpan="6" className="px-4 py-4 text-center text-sm text-gray-400">
                                                    No transactions in selected period
                                                </td>
                                            </tr>
                                        ) : (
                                            sortedTxns.map(txn => (
                                                <tr key={txn.id} className="hover:bg-gray-50">
                                                    <td className="px-4 py-3 text-sm text-gray-700">
                                                        {(() => {
                                                            const d = new Date(txn.date);
                                                            const day = String(d.getDate()).padStart(2, '0');
                                                            const month = String(d.getMonth() + 1).padStart(2, '0');
                                                            const year = String(d.getFullYear()).slice(-2);
                                                            return `${day}/${month}/${year}`;
                                                        })()}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className={`px-2 py-1 text-xs font-semibold rounded-full ${txn.type === 'DEBT' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                                                            }`}>
                                                            {txn.type}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-gray-600">{txn.description || '-'}</td>
                                                    <td className="px-4 py-3 text-sm text-gray-600">{txn.machineId || '-'}</td>
                                                    <td className="px-4 py-3 text-sm text-gray-600">{txn.workerName || '-'}</td>
                                                    <td className={`px-4 py-3 text-sm font-semibold text-right ${txn.type === 'DEBT' ? 'text-red-600' : 'text-green-600'
                                                        }`}>
                                                        {txn.type === 'DEBT' ? '+' : '-'}₹{txn.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    );
                })
            )}

            {/* Add Borrower Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
                        <div className="flex justify-between items-center pb-3 border-b mb-4">
                            <h3 className="text-2xl font-bold text-gray-800">Add New Borrower</h3>
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="text-gray-400 hover:text-gray-600 p-1"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        <form onSubmit={handleAddBorrower}>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Full Name <span className="text-red-600">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={newBorrowerName}
                                        onChange={(e) => setNewBorrowerName(e.target.value)}
                                        placeholder="e.g., Arjun Mehta"
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Phone Number <span className="text-red-600">*</span>
                                    </label>
                                    <input
                                        type="tel"
                                        value={newBorrowerPhone}
                                        onChange={(e) => setNewBorrowerPhone(e.target.value)}
                                        placeholder="e.g., 9876543210"
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setIsAddModalOpen(false)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 transition shadow-md"
                                >
                                    Add Borrower
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default BorrowerData;
