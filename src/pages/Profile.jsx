import React, { useState, useEffect } from 'react';
import { Save, MessageCircle, Building2, Phone, Download, Upload, Database, RefreshCw } from 'lucide-react';
import localStorageService from '../services/localStorage.service';

function Profile() {
    const [profile, setProfile] = useState({
        businessName: 'Shriram Service Center',
        phoneNumber: '+917350939585'
    });

    const [messageTemplates, setMessageTemplates] = useState({
        jamaMessage: `*Payment Receipt*
Name: {borrowerName}
Date: {date}
Amount Paid: ₹{amount}
Previous Balance: ₹{oldBalance}
New Balance: ₹{newBalance}

Thank you for your payment!
– {businessName}`,

        newBorrowerMessage: `⛽ *Fuel Purchase Receipt*
Name: {borrowerName}
Date: {date}
Fuel: {fuelType}
Quantity: {liters} Litres
Amount: ₹{amount}
Previous Balance: ₹{oldBalance}
New Balance: ₹{newBalance}

Thank you for your purchase! ⛽
– {businessName}`
    });

    const [toast, setToast] = useState({ show: false, message: '', type: '' });

    // Load saved data
    useEffect(() => {
        const savedProfile = localStorage.getItem('businessProfile');
        if (savedProfile) {
            setProfile(JSON.parse(savedProfile));
        }

        const savedTemplates = localStorage.getItem('messageTemplates');
        if (savedTemplates) {
            setMessageTemplates(JSON.parse(savedTemplates));
        }
    }, []);

    // Show toast notification
    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message: '', type: '' }), 3000);
    };

    // Save profile
    const handleSaveProfile = () => {
        localStorage.setItem('businessProfile', JSON.stringify(profile));
        localStorage.setItem('messageTemplates', JSON.stringify(messageTemplates));
        showToast('Profile & Message Templates saved successfully!', 'success');
    };

    // Export full backup with all dynamic and static keys
    const handleExportBackup = () => {
        try {
            const data = localStorageService.exportAllData();
            const dateStr = new Date().toISOString().split('T')[0];
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
            const downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute("href", dataStr);
            downloadAnchor.setAttribute("download", `petrolpump_backup_${dateStr}.json`);
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
            showToast('Full system backup downloaded successfully!', 'success');
        } catch (error) {
            console.error('Export error:', error);
            showToast('Failed to export backup.', 'error');
        }
    };

    // Import backup
    const handleImportBackup = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const parsed = JSON.parse(event.target.result);
                const success = localStorageService.importAllData(parsed);
                if (success) {
                    showToast('Backup restored successfully! Refreshing...', 'success');
                    setTimeout(() => {
                        window.location.reload();
                    }, 1200);
                } else {
                    showToast('Failed to import backup: invalid format.', 'error');
                }
            } catch (err) {
                console.error('Import parse error:', err);
                showToast('Failed to read backup file.', 'error');
            }
        };
        reader.readAsText(file);
    };

    // Reconcile balance integrity & purge 2000 notes
    const handleReconcileLedger = () => {
        try {
            localStorageService.recalculateAllBorrowerBalances();
            localStorageService.purge2000RupeeNotes();
            showToast('Borrower ledgers synced to transactions & ₹2000 notes purged!', 'success');
        } catch (err) {
            showToast('Reconciliation failed.', 'error');
        }
    };

    return (
        <div className="max-w-4xl mx-auto p-6">
            {/* Toast Notification */}
            {toast.show && (
                <div className={`fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 ${toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'
                    } text-white`}>
                    {toast.message}
                </div>
            )}

            {/* Header */}
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                <h1 className="text-3xl font-bold text-gray-800 mb-2">Business Profile & Settings</h1>
                <p className="text-gray-600">
                    Manage your business information and WhatsApp message templates.
                </p>
            </div>

            {/* Business Information */}
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-blue-600" />
                    Business Information
                </h2>

                <div className="grid md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Business Name
                        </label>
                        <input
                            type="text"
                            value={profile.businessName}
                            onChange={(e) => setProfile({ ...profile, businessName: e.target.value })}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter business name"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            <Phone className="w-4 h-4 inline mr-1" />
                            Phone Number
                        </label>
                        <input
                            type="tel"
                            value={profile.phoneNumber}
                            onChange={(e) => setProfile({ ...profile, phoneNumber: e.target.value })}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="+91XXXXXXXXXX"
                        />
                    </div>
                </div>
            </div>

            {/* WhatsApp Message Templates */}
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <MessageCircle className="w-5 h-5 text-green-600" />
                    WhatsApp Message Templates
                </h2>

                <div className="space-y-6">
                    {/* JAMA Message Template */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            <span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-bold mr-2">JAMA / PAYMENT</span>
                            Message for Payment Received
                        </label>
                        <textarea
                            value={messageTemplates.jamaMessage}
                            onChange={(e) => setMessageTemplates({ ...messageTemplates, jamaMessage: e.target.value })}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 font-mono text-sm"
                            rows={10}
                            placeholder="Enter JAMA message template..."
                        />
                        <p className="text-xs text-gray-500 mt-2">
                            <strong>Available variables:</strong> {'{businessName}'}, {'{borrowerName}'}, {'{amount}'}, {'{oldBalance}'}, {'{newBalance}'}, {'{phoneNumber}'}
                        </p>
                    </div>

                    {/* New Borrower Message Template */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            <span className="bg-red-100 text-red-700 px-2 py-1 rounded text-xs font-bold mr-2">NEW BORROWER / DEBT</span>
                            Message for New Credit/Fuel Purchase
                        </label>
                        <textarea
                            value={messageTemplates.newBorrowerMessage}
                            onChange={(e) => setMessageTemplates({ ...messageTemplates, newBorrowerMessage: e.target.value })}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 font-mono text-sm"
                            rows={10}
                            placeholder="Enter NEW BORROWER message template..."
                        />
                        <p className="text-xs text-gray-500 mt-2">
                            <strong>Available variables:</strong> {'{businessName}'}, {'{borrowerName}'}, {'{amount}'}, {'{liters}'}, {'{fuelType}'}, {'{oldBalance}'}, {'{newBalance}'}, {'{phoneNumber}'}
                        </p>
                    </div>
                </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-center mb-8">
                <button
                    onClick={handleSaveProfile}
                    className="flex items-center gap-2 bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 font-semibold text-lg shadow-lg"
                >
                    <Save className="w-5 h-5" />
                    Save Profile
                </button>
            </div>

            {/* Station Data Backup, Restore & Ledger Integrity */}
            <div className="bg-white rounded-lg shadow-md p-6 mb-6 border-t-4 border-indigo-600">
                <h2 className="text-xl font-bold text-gray-800 mb-2 flex items-center gap-2">
                    <Database className="w-5 h-5 text-indigo-600" />
                    Data Backup & Disaster Recovery
                </h2>
                <p className="text-sm text-gray-600 mb-4">
                    Safely export a complete backup of all station data — including all per-date shift records, borrower ledgers, tank dips, and fuel rates.
                </p>

                <div className="grid md:grid-cols-3 gap-4">
                    {/* Export Backup */}
                    <div className="p-4 border rounded-lg bg-gray-50 flex flex-col justify-between">
                        <div>
                            <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                                <Download className="w-4 h-4 text-emerald-600" />
                                Export Full Backup
                            </h3>
                            <p className="text-xs text-gray-500 mt-1">
                                Download all pump records as a JSON file to your computer.
                            </p>
                        </div>
                        <button
                            onClick={handleExportBackup}
                            className="mt-4 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-medium text-sm transition"
                        >
                            <Download className="w-4 h-4" />
                            Download Backup
                        </button>
                    </div>

                    {/* Import Backup */}
                    <div className="p-4 border rounded-lg bg-gray-50 flex flex-col justify-between">
                        <div>
                            <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                                <Upload className="w-4 h-4 text-blue-600" />
                                Restore Backup
                            </h3>
                            <p className="text-xs text-gray-500 mt-1">
                                Restore data from a previously saved backup JSON file.
                            </p>
                        </div>
                        <label className="mt-4 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium text-sm cursor-pointer transition">
                            <Upload className="w-4 h-4" />
                            Select File to Restore
                            <input
                                type="file"
                                accept=".json,application/json"
                                onChange={handleImportBackup}
                                className="hidden"
                            />
                        </label>
                    </div>

                    {/* Reconcile Ledger & Denominations */}
                    <div className="p-4 border rounded-lg bg-gray-50 flex flex-col justify-between">
                        <div>
                            <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                                <RefreshCw className="w-4 h-4 text-indigo-600" />
                                Sync Ledger Integrity
                            </h3>
                            <p className="text-xs text-gray-500 mt-1">
                                Recalculate borrower balances from transactions & purge ₹2000 notes.
                            </p>
                        </div>
                        <button
                            onClick={handleReconcileLedger}
                            className="mt-4 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium text-sm transition"
                        >
                            <RefreshCw className="w-4 h-4" />
                            Sync Balances & Notes
                        </button>
                    </div>
                </div>
            </div>

            {/* Help Section */}
            <div className="bg-gray-50 rounded-lg p-6 mt-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-3">📝 How to Use Message Templates</h3>
                <ul className="text-sm text-gray-600 space-y-2">
                    <li>• <strong>{'{businessName}'}</strong> - Your business name</li>
                    <li>• <strong>{'{borrowerName}'}</strong> - Customer's name</li>
                    <li>• <strong>{'{amount}'}</strong> - Transaction amount</li>
                    <li>• <strong>{'{oldBalance}'}</strong> - Previous balance</li>
                    <li>• <strong>{'{newBalance}'}</strong> - Updated balance</li>
                    <li>• <strong>{'{liters}'}</strong> - Fuel quantity (for NEW BORROWER)</li>
                    <li>• <strong>{'{fuelType}'}</strong> - Type of fuel (for NEW BORROWER)</li>
                    <li>• <strong>{'{phoneNumber}'}</strong> - Your phone number</li>
                </ul>
            </div>
        </div>
    );
}

export default Profile;
