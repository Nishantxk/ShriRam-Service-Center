import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle, XCircle, Info, Loader2 } from 'lucide-react';
import localStorageService from '../services/localStorage.service';

// Toast notification component
const Toast = ({ notification, onClose }) => {
    useEffect(() => {
        if (notification) {
            const timer = setTimeout(onClose, 4000);
            return () => clearTimeout(timer);
        }
    }, [notification, onClose]);

    if (!notification) return null;

    const typeStyles = {
        success: { classes: 'bg-emerald-600 border-emerald-400', Icon: CheckCircle },
        error: { classes: 'bg-red-600 border-red-400', Icon: XCircle },
        info: { classes: 'bg-blue-600 border-blue-400', Icon: Info },
    };

    const { classes, Icon } = typeStyles[notification.type];

    return (
        <div
            className={`fixed bottom-4 right-4 p-4 rounded-xl shadow-2xl z-50 flex items-center space-x-3 max-w-sm w-full border ${classes}`}
        >
            <Icon className="w-6 h-6 text-white shrink-0" />
            <span className="text-white font-medium text-sm">{notification.message}</span>
        </div>
    );
};

function Dashboard() {
    const [notification, setNotification] = useState(null);
    const [selectedDate, setSelectedDate] = useState('');
    const [rates, setRates] = useState({
        xp95: '',
        ms: '',
        hsd: '',
        xg: ''
    });
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    // Toast helper
    const showToast = useCallback((message, type) => {
        setNotification({ message, type, id: Date.now() });
    }, []);

    // Load rates when date changes
    useEffect(() => {
        if (!selectedDate) {
            setRates({ xp95: '', ms: '', hsd: '', xg: '' });
            return;
        }

        const loadRates = async () => {
            setIsLoading(true);

            // Simulate async operation
            setTimeout(() => {
                const data = localStorageService.getFuelRatesByDate(selectedDate);

                if (data) {
                    setRates({
                        xp95: data.xp95 || '',
                        ms: data.ms || '',
                        hsd: data.hsd || '',
                        xg: data.xg || ''
                    });
                } else {
                    setRates({ xp95: '', ms: '', hsd: '', xg: '' });
                }

                setIsLoading(false);
            }, 100);
        };

        loadRates();
    }, [selectedDate]);

    // Handle rate input change
    const handleRateChange = (field, value) => {
        setRates(prev => ({
            ...prev,
            [field]: value
        }));
    };

    // Handle form submission
    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validation
        if (!selectedDate || !rates.xp95 || !rates.ms || !rates.hsd || !rates.xg) {
            showToast('Please set the Date and ALL four fuel rates to save.', 'error');
            return;
        }

        setIsSaving(true);

        // Simulate async save
        setTimeout(() => {
            const success = localStorageService.saveFuelRates(selectedDate, rates);

            setIsSaving(false);

            if (success) {
                showToast(`Rates for ${selectedDate} saved successfully!`, 'success');

                // Store selected date for Daily Data page to use
                localStorage.setItem('dashboardSelectedDate', selectedDate);

                // Navigate to Daily Data page after a brief delay
                setTimeout(() => {
                    window.location.href = '/daily-data';
                }, 800);
            } else {
                showToast('Failed to save daily rates. Please try again.', 'error');
            }
        }, 300);
    };

    // Set today's date on mount
    useEffect(() => {
        const today = new Date().toISOString().split('T')[0];
        setSelectedDate(today);
    }, []);

    const isFormDisabled = isLoading || isSaving;

    return (
        <div className="max-w-full mx-auto space-y-6">
            {/* Toast Notification */}
            <Toast notification={notification} onClose={() => setNotification(null)} />

            {/* Header */}
            <div className="text-center py-4 border-b-4 border-blue-500/50 shadow-md bg-white rounded-xl">
                <h1 className="text-3xl font-extrabold tracking-tight text-blue-700">
                    Daily Fuel Rate Management
                </h1>
                <p className="text-sm font-light text-gray-600 mt-1">
                    Set and manage fuel prices for XP95, MS, HSD, and XG
                </p>
            </div>

            {/* Rate Setting Card */}
            <div className="bg-white border-l-4 border-emerald-500 shadow-xl rounded-xl p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Date Selector */}
                    <div>
                        <label htmlFor="rateDate" className="block text-sm font-medium text-gray-700 mb-2">
                            Select Date <span className="text-red-600">*</span>
                        </label>
                        <input
                            id="rateDate"
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            required
                            disabled={isFormDisabled}
                            className="w-full sm:w-auto px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                    </div>

                    {/* Rate Inputs Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {[
                            { id: 'xp95', label: 'XP95 Rate (₹/L)', placeholder: '0.00' },
                            { id: 'ms', label: 'MS Rate (₹/L)', placeholder: '0.00' },
                            { id: 'hsd', label: 'HSD Rate (₹/L)', placeholder: '0.00' },
                            { id: 'xg', label: 'XG Rate (₹/L)', placeholder: '0.00' },
                        ].map((field) => (
                            <div key={field.id}>
                                <label
                                    htmlFor={`${field.id}Rate`}
                                    className="block text-sm font-medium text-gray-700 mb-1"
                                >
                                    {field.label} <span className="text-red-600">*</span>
                                </label>
                                <input
                                    id={`${field.id}Rate`}
                                    type="number"
                                    placeholder={field.placeholder}
                                    step="0.01"
                                    min="0"
                                    value={rates[field.id]}
                                    onChange={(e) => handleRateChange(field.id, e.target.value)}
                                    required
                                    disabled={isFormDisabled}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                            </div>
                        ))}
                    </div>

                    {/* Submit Button */}
                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={isFormDisabled}
                            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-lg transition duration-300 transform hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center space-x-2"
                        >
                            {isSaving ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span>Saving...</span>
                                </>
                            ) : (
                                <span>Save Daily Rates</span>
                            )}
                        </button>
                    </div>
                </form>
            </div>

            {/* Information Card */}
            <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-lg">
                <div className="flex items-start">
                    <Info className="w-5 h-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" />
                    <div>
                        <h3 className="text-sm font-semibold text-blue-900 mb-1">Important Information</h3>
                        <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                            <li>All four fuel rates must be entered to save</li>
                            <li>Rates are stored per date and can be updated anytime</li>
                            <li>These rates will be used in Daily Data Entry and Reports</li>
                            <li>Data is saved locally in your browser</li>
                        </ul>
                    </div>
                </div>
            </div>

            {/* Current Rates Display */}
            {selectedDate && (rates.xp95 || rates.ms || rates.hsd || rates.xg) && (
                <div className="bg-white shadow-lg rounded-xl p-6">
                    <h2 className="text-xl font-bold text-gray-800 mb-4">
                        Current Rates for {selectedDate}
                    </h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {[
                            { label: 'XP95', value: rates.xp95, color: 'text-purple-600' },
                            { label: 'MS', value: rates.ms, color: 'text-green-600' },
                            { label: 'HSD', value: rates.hsd, color: 'text-orange-600' },
                            { label: 'XG', value: rates.xg, color: 'text-blue-600' },
                        ].map((item) => (
                            <div key={item.label} className="text-center p-4 bg-gray-50 rounded-lg">
                                <p className="text-sm text-gray-600 mb-1">{item.label}</p>
                                <p className={`text-2xl font-bold ${item.color}`}>
                                    {item.value ? `₹${parseFloat(item.value).toFixed(2)}` : '-'}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default Dashboard;
