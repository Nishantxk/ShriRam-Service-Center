import React, { useState, useEffect, useRef } from 'react';
import { CalendarDays, ChevronDown, ChevronUp, Plus, Minus, Download, Send, Check, Settings, Printer } from 'lucide-react';
import * as XLSX from 'xlsx';
import localStorageService from '../services/localStorage.service';

// Constants
const MACHINES = [
    { id: 'A', name: 'A', fuels: ['XG', 'HSD'] },
    { id: 'B', name: 'B', fuels: ['XG', 'HSD'] },
    { id: 'C', name: 'C', fuels: ['MS', 'XG'] },
    { id: 'D', name: 'D', fuels: ['MS', 'XG'] },
    { id: 'E', name: 'E', fuels: ['XP95', 'HSD'] },
    { id: 'F', name: 'F', fuels: ['XP95', 'HSD'] },
    { id: 'G', name: 'G', fuels: ['XP95', 'MS'] },
    { id: 'H', name: 'H', fuels: ['XP95', 'MS'] }
];

// Workers and Borrowers are dynamically loaded from localStorage
const SHIFTS = [
    { id: 'Shift A', name: 'Shift A', timing: '8:00 AM to 4:00 PM', timeBadge: '8:00 AM - 4:00 PM' },
    { id: 'Shift B', name: 'Shift B', timing: '4:00 PM to 12:00 AM (Midnight)', timeBadge: '4:00 PM - 12:00 AM' },
    { id: 'Shift C', name: 'Shift C', timing: '12:00 AM (Midnight) to 8:00 AM', timeBadge: '12:00 AM - 8:00 AM' }
];
const CASH_DENOMINATIONS = [500, 200, 100, 50, 20, 10, 1];

// Default fuel rates (0.00 when no rate is entered)
const DEFAULT_RATES = {
    XP95: 0.00,
    MS: 0.00,
    XG: 0.00,
    HSD: 0.00
};

// Profit margins
const PROFIT_RATES = {
    XP95: 4.00,
    MS: 3.30,
    HSD: 2.20,
    XG: 2.20
};

function DailyData() {
    // State Management
    const [selectedDate, setSelectedDate] = useState(() => {
        // Check if coming from Dashboard
        const dashboardDate = localStorage.getItem('dashboardSelectedDate');
        if (dashboardDate) {
            // Don't remove yet - let fromDashboard state check it first
            return dashboardDate;
        }
        // Otherwise use today
        const today = new Date();
        return today.toISOString().split('T')[0]; // Format: YYYY-MM-DD
    });
    const [fromDashboard, setFromDashboard] = useState(() => {
        // Track if we came from Dashboard
        const hasDashboardDate = localStorage.getItem('dashboardSelectedDate') !== null;
        // Now clean up after checking
        if (hasDashboardDate) {
            localStorage.removeItem('dashboardSelectedDate');
        }
        return hasDashboardDate;
    });
    const [selectedShift, setSelectedShift] = useState('Shift A');
    const [showProfileDialog, setShowProfileDialog] = useState(false);
    const [businessProfile, setBusinessProfile] = useState({
        businessName: 'Shriram Service Center',
        phoneNumber: ''
    });
    const [fuelRates, setFuelRates] = useState(DEFAULT_RATES); // Rates fetched from Dashboard
    const [borrowers, setBorrowers] = useState([]); // Borrowers from Borrower Data Management
    const [workers, setWorkers] = useState([]); // Workers from Worker Data Management

    // Data states for Three Shifts (Shift A, Shift B, Shift C)
    const [shiftAData, setShiftAData] = useState(() => initializeShiftData(DEFAULT_RATES));
    const [shiftBData, setShiftBData] = useState(() => initializeShiftData(DEFAULT_RATES));
    const [shiftCData, setShiftCData] = useState(() => initializeShiftData(DEFAULT_RATES));
    const isLoadedRef = useRef(false);

    // UI states
    const [machineCollapsed, setMachineCollapsed] = useState({});
    const [combinedSummaryCollapsed, setCombinedSummaryCollapsed] = useState(true);

    // Initialize shift data
    function initializeShiftData(rates) {
        const fuelData = [];
        const machineEmployees = {};
        const machineCashDenominations = {};
        const machineJama = {};
        const machineNewBorrower = {};
        const machineCashflowDistribution = {};

        MACHINES.forEach(machine => {
            //  Fuel data
            machine.fuels.forEach(fuel => {
                fuelData.push({
                    id: `${machine.id}_${fuel}`,
                    machine: machine.id,
                    dept: fuel,
                    startingReading: 0,
                    closingReading: 0,
                    sellingLtr: 0,
                    rate: rates[fuel] || rates[fuel.toUpperCase()] || DEFAULT_RATES[fuel],
                    amount: 0
                });
            });

            // Cash denominations
            machineCashDenominations[machine.id] = CASH_DENOMINATIONS.map(denom => ({
                denomination: denom,
                count: 0,
                amount: 0
            }));

            // JAMA
            machineJama[machine.id] = [{ id: '1', name: '', amount: 0, sent: false }];

            // NEW BORROWER
            machineNewBorrower[machine.id] = [{
                id: '1',
                name: '',
                fuel: '',
                liters: 0,
                rate: 0,
                amount: 0,
                sent: false
            }];

            // Cashflow Distribution
            machineCashflowDistribution[machine.id] = {
                digitalPayments: {
                    phonepayPaytm: 0,
                    swipe: 0,
                    powerCard: 0
                },
                branch: {
                    sbi: 0,
                    mahetreMahila: 0
                },
                otherDistributions: {
                    expenses: 0,
                    testing: 0,
                    pigmy: 0
                }
            };
        });

        return {
            fuelData,
            machineEmployees,
            machineCashDenominations,
            machineJama,
            machineNewBorrower,
            machineCashflowDistribution
        };
    }

    // Load business profile
    useEffect(() => {
        const stored = localStorage.getItem('businessProfile');
        if (stored) {
            setBusinessProfile(JSON.parse(stored));
        }
    }, []);

    // Load borrowers from Borrower Data Management
    useEffect(() => {
        const loadedBorrowers = localStorageService.getBorrowers();
        setBorrowers(loadedBorrowers);
    }, []);

    // Load workers from Worker Data Management
    useEffect(() => {
        const loadedWorkers = localStorageService.getWorkers();
        setWorkers(loadedWorkers);
    }, []);

    // FEATURE 3 & 4: Load saved data and cross-date auto-sync
    useEffect(() => {
        if (selectedDate) {
            // Helper function to get previous date
            const getPreviousDate = (dateStr) => {
                const date = new Date(dateStr);
                date.setDate(date.getDate() - 1);
                return date.toISOString().split('T')[0];
            };

            // FIRST: Fetch fuel rates from Dashboard for this date
            const ratesForDate = localStorageService.getFuelRatesByDate(selectedDate);
            let mappedRates = DEFAULT_RATES;
            if (ratesForDate) {
                mappedRates = {
                    XP95: parseFloat(ratesForDate.xp95) || DEFAULT_RATES.XP95,
                    MS: parseFloat(ratesForDate.ms) || DEFAULT_RATES.MS,
                    HSD: parseFloat(ratesForDate.hsd) || DEFAULT_RATES.HSD,
                    XG: parseFloat(ratesForDate.xg) || DEFAULT_RATES.XG
                };
            }
            setFuelRates(mappedRates);

            // Helper: Apply Dashboard rates to fuel data and purge any 2000 note entries
            const applyRatesToFuelData = (shiftData) => {
                const cleanedDenoms = {};
                if (shiftData.machineCashDenominations) {
                    Object.keys(shiftData.machineCashDenominations).forEach(mId => {
                        cleanedDenoms[mId] = (shiftData.machineCashDenominations[mId] || [])
                            .filter(d => d.denomination !== 2000);
                    });
                }
                return {
                    ...shiftData,
                    machineCashDenominations: Object.keys(cleanedDenoms).length > 0 ? cleanedDenoms : shiftData.machineCashDenominations,
                    fuelData: (shiftData.fuelData || []).map(item => ({
                        ...item,
                        rate: mappedRates[item.dept] || item.rate,
                        amount: item.sellingLtr * (mappedRates[item.dept] || item.rate)
                    }))
                };
            };

            isLoadedRef.current = false;
            // Try to load saved data for this date
            const savedShiftA = localStorageService.getDailyShiftData(selectedDate, 'Shift A') || localStorageService.getDailyShiftData(selectedDate, 'Day');
            const savedShiftB = localStorageService.getDailyShiftData(selectedDate, 'Shift B') || localStorageService.getDailyShiftData(selectedDate, 'Night');
            const savedShiftC = localStorageService.getDailyShiftData(selectedDate, 'Shift C');

            let finalShiftA = null;
            if (savedShiftA) {
                // Load saved Shift A data, then ALWAYS apply latest Dashboard rates
                finalShiftA = applyRatesToFuelData(savedShiftA);
            } else {
                // No saved data - check for cross-date auto-sync (works across month boundaries too)
                const prevDate = getPreviousDate(selectedDate);
                const prevC = localStorageService.getDailyShiftData(prevDate, 'Shift C');
                const prevB = localStorageService.getDailyShiftData(prevDate, 'Shift B');
                const prevNight = localStorageService.getDailyShiftData(prevDate, 'Night');
                const prevA = localStorageService.getDailyShiftData(prevDate, 'Shift A');
                const prevDay = localStorageService.getDailyShiftData(prevDate, 'Day');
                // Use last available shift of previous day: C -> B -> Night -> A -> Day
                const prevShiftData = (prevC && prevC.fuelData) ? prevC :
                                      (prevB && prevB.fuelData) ? prevB :
                                      (prevNight && prevNight.fuelData) ? prevNight :
                                      (prevA && prevA.fuelData) ? prevA : prevDay;

                const freshShiftA = initializeShiftData(mappedRates);
                if (prevShiftData && prevShiftData.fuelData) {
                    freshShiftA.fuelData = freshShiftA.fuelData.map(dayItem => {
                        const prevItem = prevShiftData.fuelData.find(n =>
                            n.machine === dayItem.machine &&
                            n.dept === dayItem.dept
                        );
                        if (prevItem && prevItem.closingReading > 0) {
                            return {
                                ...dayItem,
                                startingReading: prevItem.closingReading,
                                closingReading: 0,
                                sellingLtr: 0,
                                amount: 0
                            };
                        }
                        return dayItem;
                    });
                }
                finalShiftA = freshShiftA;
            }

            let finalShiftB = null;
            if (savedShiftB) {
                // Load saved Shift B data, then ALWAYS apply latest Dashboard rates
                finalShiftB = applyRatesToFuelData(savedShiftB);
            } else {
                // Fresh Shift B - auto-sync starting reading from Shift A's closing reading if present
                const freshShiftB = initializeShiftData(mappedRates);
                if (finalShiftA?.fuelData) {
                    freshShiftB.fuelData = freshShiftB.fuelData.map(bItem => {
                        const aItem = finalShiftA.fuelData.find(a =>
                            a.machine === bItem.machine && a.dept === bItem.dept
                        );
                        if (aItem && aItem.closingReading > 0) {
                            return {
                                ...bItem,
                                startingReading: aItem.closingReading
                            };
                        }
                        return bItem;
                    });
                }
                finalShiftB = freshShiftB;
            }

            let finalShiftC = null;
            if (savedShiftC) {
                // Load saved Shift C data, then ALWAYS apply latest Dashboard rates
                finalShiftC = applyRatesToFuelData(savedShiftC);
            } else {
                // Fresh Shift C - auto-sync starting reading from Shift B (or Shift A) closing reading if present
                const freshShiftC = initializeShiftData(mappedRates);
                const prevSameDayShift = (finalShiftB?.fuelData?.some(f => f.closingReading > 0)) ? finalShiftB : finalShiftA;
                if (prevSameDayShift?.fuelData) {
                    freshShiftC.fuelData = freshShiftC.fuelData.map(cItem => {
                        const prevItem = prevSameDayShift.fuelData.find(p =>
                            p.machine === cItem.machine && p.dept === cItem.dept
                        );
                        if (prevItem && prevItem.closingReading > 0) {
                            return {
                                ...cItem,
                                startingReading: prevItem.closingReading
                            };
                        }
                        return cItem;
                    });
                }
                finalShiftC = freshShiftC;
            }

            setShiftAData(finalShiftA);
            setShiftBData(finalShiftB);
            setShiftCData(finalShiftC);
            isLoadedRef.current = true;
        }
    }, [selectedDate]);

    // Same-date auto-sync triggered on shift selection (Shift A → Shift B, Shift B → Shift C)
    const handleShiftSelect = (newShift) => {
        setSelectedShift(newShift);
        if (newShift === 'Shift B') {
            setShiftBData(prevB => {
                let changed = false;
                const newFuel = prevB.fuelData.map(bItem => {
                    const aItem = shiftAData.fuelData.find(a =>
                        a.machine === bItem.machine && a.dept === bItem.dept
                    );
                    if (aItem && aItem.closingReading > 0 && (!bItem.startingReading || bItem.startingReading === 0)) {
                        changed = true;
                        const closing = bItem.closingReading || 0;
                        const sellingLtr = closing > 0 ? parseFloat(Math.max(0, closing - aItem.closingReading).toFixed(2)) : 0;
                        const rate = bItem.rate || DEFAULT_RATES[bItem.dept] || 0;
                        return {
                            ...bItem,
                            startingReading: aItem.closingReading,
                            sellingLtr,
                            amount: sellingLtr * rate
                        };
                    }
                    return bItem;
                });
                return changed ? { ...prevB, fuelData: newFuel } : prevB;
            });
        } else if (newShift === 'Shift C') {
            setShiftCData(prevC => {
                let changed = false;
                const newFuel = prevC.fuelData.map(cItem => {
                    const bItem = shiftBData.fuelData.find(b =>
                        b.machine === cItem.machine && b.dept === cItem.dept
                    );
                    const aItem = shiftAData.fuelData.find(a =>
                        a.machine === cItem.machine && a.dept === cItem.dept
                    );
                    const prevClosing = (bItem && bItem.closingReading > 0) ? bItem.closingReading : (aItem?.closingReading || 0);
                    if (prevClosing > 0 && (!cItem.startingReading || cItem.startingReading === 0)) {
                        changed = true;
                        const closing = cItem.closingReading || 0;
                        const sellingLtr = closing > 0 ? parseFloat(Math.max(0, closing - prevClosing).toFixed(2)) : 0;
                        const rate = cItem.rate || DEFAULT_RATES[cItem.dept] || 0;
                        return {
                            ...cItem,
                            startingReading: prevClosing,
                            sellingLtr,
                            amount: sellingLtr * rate
                        };
                    }
                    return cItem;
                });
                return changed ? { ...prevC, fuelData: newFuel } : prevC;
            });
        }
    };

    // Save shift data to localStorage (guarded by isLoadedRef to prevent overwriting with initial state)
    useEffect(() => {
        if (!isLoadedRef.current) return;
        localStorageService.saveDailyShiftData(selectedDate, 'Shift A', shiftAData);
    }, [shiftAData, selectedDate]);

    useEffect(() => {
        if (!isLoadedRef.current) return;
        localStorageService.saveDailyShiftData(selectedDate, 'Shift B', shiftBData);
    }, [shiftBData, selectedDate]);

    useEffect(() => {
        if (!isLoadedRef.current) return;
        localStorageService.saveDailyShiftData(selectedDate, 'Shift C', shiftCData);
    }, [shiftCData, selectedDate]);

    // Save business profile
    const saveBusinessProfile = () => {
        localStorage.setItem('businessProfile', JSON.stringify(businessProfile));
        setShowProfileDialog(false);
    };

    // Get current shift data
    const getCurrentShiftData = () => {
        if (selectedShift === 'Shift A') return shiftAData;
        if (selectedShift === 'Shift B') return shiftBData;
        return shiftCData;
    };

    // Update current shift data
    const updateCurrentShiftData = (updater) => {
        if (selectedShift === 'Shift A') {
            setShiftAData(prev => typeof updater === 'function' ? updater(prev) : updater);
        } else if (selectedShift === 'Shift B') {
            setShiftBData(prev => typeof updater === 'function' ? updater(prev) : updater);
        } else {
            setShiftCData(prev => typeof updater === 'function' ? updater(prev) : updater);
        }
    };

    // Recalculate fuel data - NOTE: NEW BORROWER liters are NOT added to fuel sales
    // because the meter reading already includes the borrower's fuel
    // NEW BORROWER only records WHO took fuel on credit for Borrower Data
    const recalculateFuelData = (data) => {
        return {
            ...data,
            fuelData: data.fuelData.map(item => {
                // Only use meter reading - Closing minus Starting
                const sellingLtr = parseFloat(Math.max(0, item.closingReading - item.startingReading).toFixed(2));

                return {
                    ...item,
                    sellingLtr: sellingLtr,
                    amount: sellingLtr * item.rate
                };
            })
        };
    };

    // Update fuel data
    const updateFuelData = (id, field, value) => {
        updateCurrentShiftData(prev => {
            const updated = {
                ...prev,
                fuelData: prev.fuelData.map(item => {
                    if (item.id === id) {
                        const numValue = value === '' ? 0 : parseFloat(value);
                        const finalValue = isNaN(numValue) ? item[field] : numValue;
                        return { ...item, [field]: finalValue };
                    }
                    return item;
                })
            };

            return recalculateFuelData(updated);
        });
    };

    // Update machine employee and AUTO-SAVE worker shift record
    const updateMachineEmployee = (machineId, employeeId) => {
        updateCurrentShiftData(prev => ({
            ...prev,
            machineEmployees: {
                ...prev.machineEmployees,
                [machineId]: employeeId
            }
        }));

        // Auto-save worker shift record immediately when worker is selected
        if (employeeId && employeeId !== '') {
            // Find worker by name (dropdown uses worker.name as value)
            const worker = workers.find(w => w.name === employeeId);
            if (worker) {
                // Save initial shift record with date, machine, shift (revenue/distributed will be 0 until saved)
                localStorageService.addWorkerShortage(worker.name, {
                    date: selectedDate,
                    machineId: machineId,
                    shift: selectedShift,
                    shortage: 0,
                    revenue: 0,
                    distributed: 0
                });
            }
        }
    };

    // Update cash denomination
    const updateMachineCashDenomination = (machineId, denomination, count) => {
        updateCurrentShiftData(prev => ({
            ...prev,
            machineCashDenominations: {
                ...prev.machineCashDenominations,
                [machineId]: prev.machineCashDenominations[machineId].map(item => {
                    if (item.denomination === denomination) {
                        const newCount = count === '' ? 0 : parseInt(count);
                        const finalCount = isNaN(newCount) ? item.count : newCount;
                        return {
                            ...item,
                            count: finalCount,
                            amount: finalCount * denomination
                        };
                    }
                    return item;
                })
            }
        }));
    };

    // JAMA functions
    const addJamaEntry = (machineId) => {
        updateCurrentShiftData(prev => ({
            ...prev,
            machineJama: {
                ...prev.machineJama,
                [machineId]: [
                    ...prev.machineJama[machineId],
                    { id: Date.now().toString(), name: '', amount: 0, sent: false }
                ]
            }
        }));
    };

    const removeJamaEntry = (machineId, jamaId) => {
        updateCurrentShiftData(prev => ({
            ...prev,
            machineJama: {
                ...prev.machineJama,
                [machineId]: prev.machineJama[machineId].filter(jama => jama.id !== jamaId)
            }
        }));
    };

    const updateMachineJamaName = (machineId, jamaId, name) => {
        updateCurrentShiftData(prev => ({
            ...prev,
            machineJama: {
                ...prev.machineJama,
                [machineId]: prev.machineJama[machineId].map(jama =>
                    jama.id === jamaId ? { ...jama, name } : jama
                )
            }
        }));
    };

    const updateMachineJama = (machineId, jamaId, value) => {
        const numValue = value === '' ? 0 : parseFloat(value);
        const finalValue = isNaN(numValue) ? 0 : numValue;
        updateCurrentShiftData(prev => ({
            ...prev,
            machineJama: {
                ...prev.machineJama,
                [machineId]: prev.machineJama[machineId].map(jama =>
                    jama.id === jamaId ? { ...jama, amount: finalValue } : jama
                )
            }
        }));
    };

    // Save JAMA entry without WhatsApp (for "Enter" button)
    const saveJamaEntry = (machineId, jamaId, jamaEntry) => {
        if (!jamaEntry.name || jamaEntry.amount === 0) {
            alert('Please enter both name and amount');
            return;
        }

        const borrower = borrowers.find(b => b.name === jamaEntry.name);

        if (!borrower) {
            alert('Borrower not found in Borrower Data Management!');
            return;
        }

        const oldBalance = borrower.balance || 0;
        const newBalance = oldBalance - jamaEntry.amount;

        // Get machine and worker info
        const currentData = getCurrentShiftData();
        const machineEmployee = currentData.machineEmployees?.[machineId] || 'Unknown';

        // Save transaction (this also updates balance automatically)
        localStorageService.addBorrowerTransaction({
            borrowerId: borrower.id,
            type: 'PAYMENT',
            date: selectedDate,
            description: 'Cash Payment',
            amount: jamaEntry.amount,
            machineId: machineId,
            workerName: machineEmployee
        });

        // Reload borrowers from localStorage
        setBorrowers(localStorageService.getBorrowers());

        // Mark as saved
        updateCurrentShiftData(prev => ({
            ...prev,
            machineJama: {
                ...prev.machineJama,
                [machineId]: prev.machineJama[machineId].map(jama =>
                    jama.id === jamaId ? { ...jama, saved: true } : jama
                )
            }
        }));

        alert(`✅ Payment of ₹${jamaEntry.amount} saved for ${borrower.name}\nNew Balance: ₹${newBalance.toLocaleString()}`);
    };

    const sendJamaMessage = (machineId, jamaId, jamaEntry) => {
        if (!jamaEntry.name || jamaEntry.amount === 0) {
            alert('Please enter both name and amount before sending message');
            return;
        }

        // Find borrower from Borrower Data Management
        const borrower = borrowers.find(b => b.name === jamaEntry.name);

        if (!borrower) {
            alert('Borrower not found in Borrower Data Management!');
            return;
        }

        if (!borrower.phone) {
            alert('Borrower phone number not set! Please update in Borrower Data Management.');
            return;
        }

        // Calculate balance update
        const oldBalance = borrower.balance || 0;
        const newBalance = oldBalance - jamaEntry.amount;

        // Get machine and worker info
        const currentData = getCurrentShiftData();
        const machineEmployee = currentData.machineEmployees?.[machineId] || 'Unknown';

        // Update borrower balance in localStorage
        localStorageService.addBorrowerTransaction({
            borrowerId: borrower.id,
            type: 'PAYMENT',
            date: selectedDate,
            description: 'Cash Payment',
            amount: jamaEntry.amount,
            machineId: machineId,
            workerName: machineEmployee
        }); // This also updates the balance

        // Reload borrowers from localStorage to get updated balance
        setBorrowers(localStorageService.getBorrowers());

        // Get message template from Profile settings
        const savedTemplates = JSON.parse(localStorage.getItem('messageTemplates') || '{}');
        const jamaTemplate = savedTemplates.jamaMessage || `*Payment Receipt*
Name: {borrowerName}
Date: {date}
Amount Paid: ₹{amount}
Previous Balance: ₹{oldBalance}
New Balance: ₹{newBalance}

Thank you for your payment!
– {businessName}`;

        // Format date to dd/mm/yy
        const d = new Date(selectedDate);
        const formattedDate = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(-2)}`;

        // Replace template variables
        const message = jamaTemplate
            .replace(/{borrowerName}/g, borrower.name)
            .replace(/{date}/g, formattedDate)
            .replace(/{amount}/g, jamaEntry.amount.toLocaleString())
            .replace(/{oldBalance}/g, oldBalance.toLocaleString())
            .replace(/{newBalance}/g, newBalance.toLocaleString())
            .replace(/{businessName}/g, businessProfile.businessName)
            .replace(/{phoneNumber}/g, businessProfile.phoneNumber || '');

        const whatsappUrl = `https://wa.me/${borrower.phone}?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');

        // Mark as sent
        updateCurrentShiftData(prev => ({
            ...prev,
            machineJama: {
                ...prev.machineJama,
                [machineId]: prev.machineJama[machineId].map(jama =>
                    jama.id === jamaId ? { ...jama, sent: true } : jama
                )
            }
        }));
    };

    // NEW BORROWER functions
    const addNewBorrowerEntry = (machineId) => {
        updateCurrentShiftData(prev => {
            const updated = {
                ...prev,
                machineNewBorrower: {
                    ...prev.machineNewBorrower,
                    [machineId]: [
                        ...prev.machineNewBorrower[machineId],
                        { id: Date.now().toString(), name: '', fuel: '', liters: 0, rate: 0, amount: 0, sent: false }
                    ]
                }
            };
            return recalculateFuelData(updated);
        });
    };

    const removeNewBorrowerEntry = (machineId, borrowerId) => {
        updateCurrentShiftData(prev => {
            const updated = {
                ...prev,
                machineNewBorrower: {
                    ...prev.machineNewBorrower,
                    [machineId]: prev.machineNewBorrower[machineId].filter(b => b.id !== borrowerId)
                }
            };
            return recalculateFuelData(updated);
        });
    };

    const updateMachineNewBorrowerName = (machineId, borrowerId, name) => {
        updateCurrentShiftData(prev => ({
            ...prev,
            machineNewBorrower: {
                ...prev.machineNewBorrower,
                [machineId]: prev.machineNewBorrower[machineId].map(b =>
                    b.id === borrowerId ? { ...b, name } : b
                )
            }
        }));
    };

    const updateMachineNewBorrowerFuel = (machineId, borrowerId, fuel) => {
        updateCurrentShiftData(prev => {
            const updated = {
                ...prev,
                machineNewBorrower: {
                    ...prev.machineNewBorrower,
                    [machineId]: prev.machineNewBorrower[machineId].map(b => {
                        if (b.id === borrowerId) {
                            const rate = fuelRates[fuel] || DEFAULT_RATES[fuel] || 0;
                            const amount = b.liters * rate;
                            return { ...b, fuel, rate, amount };
                        }
                        return b;
                    })
                }
            };
            return recalculateFuelData(updated);
        });
    };

    const updateMachineNewBorrowerLiters = (machineId, borrowerId, liters) => {
        const numValue = liters === '' ? 0 : parseFloat(liters);
        const finalValue = isNaN(numValue) ? 0 : numValue;

        updateCurrentShiftData(prev => {
            const updated = {
                ...prev,
                machineNewBorrower: {
                    ...prev.machineNewBorrower,
                    [machineId]: prev.machineNewBorrower[machineId].map(b => {
                        if (b.id === borrowerId) {
                            const amount = finalValue * b.rate;
                            return { ...b, liters: finalValue, amount };
                        }
                        return b;
                    })
                }
            };
            return recalculateFuelData(updated);
        });
    };

    // NEW: Function to update amount and auto-calculate liters (Amount ÷ Rate = Liters)
    const updateMachineNewBorrowerAmount = (machineId, borrowerId, amount) => {
        const numValue = amount === '' ? 0 : parseFloat(amount);
        const finalAmount = isNaN(numValue) ? 0 : numValue;

        updateCurrentShiftData(prev => {
            const updated = {
                ...prev,
                machineNewBorrower: {
                    ...prev.machineNewBorrower,
                    [machineId]: prev.machineNewBorrower[machineId].map(b => {
                        if (b.id === borrowerId) {
                            // Calculate liters from amount (Amount ÷ Rate = Liters)
                            const rate = b.rate || fuelRates[b.fuel] || DEFAULT_RATES[b.fuel] || 1;
                            const liters = rate > 0 ? parseFloat((finalAmount / rate).toFixed(2)) : 0;
                            return { ...b, amount: finalAmount, liters };
                        }
                        return b;
                    })
                }
            };
            return recalculateFuelData(updated);
        });
    };

    // Save NEW BORROWER entry without WhatsApp (for "Enter" button)
    const saveNewBorrowerEntry = (machineId, borrowerId, borrowerEntry) => {
        if (!borrowerEntry.name || !borrowerEntry.fuel || borrowerEntry.liters === 0) {
            alert('Please enter name, fuel type, and liters');
            return;
        }

        const borrower = borrowers.find(b => b.name === borrowerEntry.name);

        if (!borrower) {
            alert('Borrower not found in Borrower Data Management!');
            return;
        }

        const oldBalance = borrower.balance || 0;
        const newBalance = oldBalance + borrowerEntry.amount;

        // Get machine and worker info
        const currentData = getCurrentShiftData();
        const machineEmployee = currentData.machineEmployees?.[machineId] || 'Unknown';

        // Save transaction (this also updates balance automatically)
        localStorageService.addBorrowerTransaction({
            borrowerId: borrower.id,
            type: 'DEBT',
            date: selectedDate,
            description: `${borrowerEntry.liters}L ${borrowerEntry.fuel} Fuel`,
            amount: borrowerEntry.amount,
            machineId: machineId,
            workerName: machineEmployee
        });

        // Reload borrowers from localStorage
        setBorrowers(localStorageService.getBorrowers());

        // Mark as saved
        updateCurrentShiftData(prev => ({
            ...prev,
            machineNewBorrower: {
                ...prev.machineNewBorrower,
                [machineId]: prev.machineNewBorrower[machineId].map(b =>
                    b.id === borrowerId ? { ...b, saved: true } : b
                )
            }
        }));

        alert(`✅ Fuel purchase saved for ${borrower.name}\n${borrowerEntry.liters}L ${borrowerEntry.fuel} = ₹${borrowerEntry.amount}\nNew Balance: ₹${newBalance.toLocaleString()}`);
    };

    const sendBorrowerMessage = (machineId, borrowerId, borrowerEntry) => {
        if (!borrowerEntry.name || !borrowerEntry.fuel || borrowerEntry.liters === 0) {
            alert('Please enter name, fuel type, and liters before sending message');
            return;
        }

        // Find borrower from Borrower Data Management
        const borrower = borrowers.find(b => b.name === borrowerEntry.name);

        if (!borrower) {
            alert('Borrower not found in Borrower Data Management!');
            return;
        }

        if (!borrower.phone) {
            alert('Borrower phone number not set! Please update in Borrower Data Management.');
            return;
        }

        // Calculate balance update
        const oldBalance = borrower.balance || 0;
        const newBalance = oldBalance + borrowerEntry.amount;

        // Get machine and worker info
        const currentData = getCurrentShiftData();
        const machineEmployee = currentData.machineEmployees?.[machineId] || 'Unknown';

        // Update borrower balance in localStorage
        localStorageService.addBorrowerTransaction({
            borrowerId: borrower.id,
            type: 'DEBT',
            date: selectedDate,
            description: `${borrowerEntry.liters}L ${borrowerEntry.fuel} Fuel`,
            amount: borrowerEntry.amount,
            machineId: machineId,
            workerName: machineEmployee
        }); // This also updates the balance

        // Reload borrowers from localStorage to get updated balance
        setBorrowers(localStorageService.getBorrowers());

        // Get message template from Profile settings
        const savedTemplates = JSON.parse(localStorage.getItem('messageTemplates') || '{}');
        const borrowerTemplate = savedTemplates.newBorrowerMessage || `⛽ *Fuel Purchase Receipt*
Name: {borrowerName}
Date: {date}
Fuel: {fuelType}
Quantity: {liters} Litres
Amount: ₹{amount}
Previous Balance: ₹{oldBalance}
New Balance: ₹{newBalance}

Thank you for your purchase! ⛽
– {businessName}`;

        // Format date to dd/mm/yy
        const d = new Date(selectedDate);
        const formattedDate = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(-2)}`;

        // Replace template variables
        const message = borrowerTemplate
            .replace(/{borrowerName}/g, borrower.name)
            .replace(/{date}/g, formattedDate)
            .replace(/{fuelType}/g, borrowerEntry.fuel)
            .replace(/{liters}/g, borrowerEntry.liters)
            .replace(/{amount}/g, borrowerEntry.amount.toLocaleString())
            .replace(/{oldBalance}/g, oldBalance.toLocaleString())
            .replace(/{newBalance}/g, newBalance.toLocaleString())
            .replace(/{businessName}/g, businessProfile.businessName)
            .replace(/{phoneNumber}/g, businessProfile.phoneNumber || '');

        const whatsappUrl = `https://wa.me/${borrower.phone}?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');

        // Mark as sent
        updateCurrentShiftData(prev => ({
            ...prev,
            machineNewBorrower: {
                ...prev.machineNewBorrower,
                [machineId]: prev.machineNewBorrower[machineId].map(b =>
                    b.id === borrowerId ? { ...b, sent: true } : b
                )
            }
        }));
    };

    // Cashflow distribution functions
    const updateCashflowDistribution = (machineId, section, field, value) => {
        const numValue = value === '' ? 0 : parseFloat(value);
        const finalValue = isNaN(numValue) ? 0 : numValue;

        updateCurrentShiftData(prev => {
            const currentMachineDist = prev.machineCashflowDistribution?.[machineId] || {
                digitalPayments: { phonepayPaytm: 0, swipe: 0, powerCard: 0 },
                branch: { sbi: 0, mahetreMahila: 0 },
                otherDistributions: { expenses: 0, testing: 0, pigmy: 0 }
            };

            const currentSection = currentMachineDist[section] || {};

            return {
                ...prev,
                machineCashflowDistribution: {
                    ...prev.machineCashflowDistribution,
                    [machineId]: {
                        ...currentMachineDist,
                        [section]: {
                            ...currentSection,
                            [field]: finalValue
                        }
                    }
                }
            };
        });

        // Save worker shortage after update (delayed to allow state to update)
        setTimeout(() => saveWorkerShortageForMachine(machineId), 100);
    };

    // Save worker shortage to localStorage for Worker Data Management
    const saveWorkerShortageForMachine = (machineId) => {
        const currentData = getCurrentShiftData();
        const workerName = currentData.machineEmployees?.[machineId];

        if (!workerName || workerName === 'Unknown') return;

        // Calculate shortage for this machine using consistent helper including credit sales
        const { totalDistributed, totalAccounted, creditTotal, shortage } = getCashflowDistributionTotals(machineId);
        const machineRevenue = getMachineRevenueTotal(machineId);

        // Always save/update to localStorage so accurate record exists with revenue, distributed, and credit sales
        localStorageService.addWorkerShortage(workerName, {
            date: selectedDate,
            machineId: machineId,
            shift: selectedShift,
            shortage: shortage,
            revenue: machineRevenue,
            distributed: totalDistributed,
            creditSales: creditTotal,
            accounted: totalAccounted
        });
    };

    // Calculation functions
    const getFuelDataForMachine = (machineId) => {
        const data = getCurrentShiftData();
        return data.fuelData.filter(item => item.machine === machineId);
    };

    const getMachineTotal = (machineId) => {
        const machineData = getFuelDataForMachine(machineId);
        return machineData.reduce((sum, item) => sum + item.amount, 0);
    };

    const getMachineCashTotal = (machineId) => {
        const data = getCurrentShiftData();
        const cashData = data.machineCashDenominations?.[machineId] || [];
        return cashData.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
    };

    const getMachineJamaTotal = (machineId) => {
        const data = getCurrentShiftData();
        return data.machineJama[machineId]?.reduce((sum, jama) => sum + (parseFloat(jama.amount) || 0), 0) || 0;
    };

    const getMachineNewBorrowerTotal = (machineId) => {
        const data = getCurrentShiftData();
        return data.machineNewBorrower[machineId]?.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0) || 0;
    };

    const getMachineRevenueTotal = (machineId) => {
        const fuelSales = getMachineTotal(machineId);
        const jamaAmount = getMachineJamaTotal(machineId);
        return fuelSales + jamaAmount;
    };

    const getCashflowDistributionTotals = (machineId) => {
        const data = getCurrentShiftData();
        const distribution = data.machineCashflowDistribution?.[machineId];
        const cashTotal = getMachineCashTotal(machineId);
        const creditTotal = getMachineNewBorrowerTotal(machineId);

        // Safely parse numbers to prevent NaN or string concatenation
        const digitalTotal = distribution?.digitalPayments
            ? Object.values(distribution.digitalPayments).reduce((sum, val) => sum + (parseFloat(val) || 0), 0)
            : 0;
        const branchTotal = distribution?.branch
            ? Object.values(distribution.branch).reduce((sum, val) => sum + (parseFloat(val) || 0), 0)
            : 0;
        const othersTotal = distribution?.otherDistributions
            ? Object.values(distribution.otherDistributions).reduce((sum, val) => sum + (parseFloat(val) || 0), 0)
            : 0;

        const totalDistributed = cashTotal + digitalTotal + branchTotal + othersTotal;
        const totalAccounted = totalDistributed + creditTotal;
        const shortage = getMachineRevenueTotal(machineId) - totalAccounted;

        return { cashTotal, digitalTotal, branchTotal, othersTotal, creditTotal, totalDistributed, totalAccounted, shortage };
    };

    // Combined report data across Shift A, Shift B, and Shift C
    const getFuelSummaryData = () => {
        const fuelTypes = ['XP95', 'MS', 'HSD', 'XG'];

        return fuelTypes.map(fuelType => {
            const aFuel = shiftAData.fuelData.filter(item => item.dept === fuelType);
            const shiftASell = aFuel.reduce((sum, item) => sum + item.sellingLtr, 0);

            const bFuel = shiftBData.fuelData.filter(item => item.dept === fuelType);
            const shiftBSell = bFuel.reduce((sum, item) => sum + item.sellingLtr, 0);

            const cFuel = shiftCData.fuelData.filter(item => item.dept === fuelType);
            const shiftCSell = cFuel.reduce((sum, item) => sum + item.sellingLtr, 0);

            const rate = aFuel[0]?.rate || bFuel[0]?.rate || cFuel[0]?.rate || fuelRates[fuelType] || DEFAULT_RATES[fuelType] || 0;

            const totalSell = shiftASell + shiftBSell + shiftCSell;
            const amount = totalSell * rate;
            const profit = totalSell * (PROFIT_RATES[fuelType] || 0);

            return {
                product: fuelType,
                shiftASell,
                shiftBSell,
                shiftCSell,
                daySell: shiftASell, // backward compatibility alias
                nightSell: shiftBSell + shiftCSell, // backward compatibility alias
                rate,
                totalSell,
                amount,
                profit
            };
        });
    };

    const getGrandTotalJama = () => {
        const aJamaTotal = Object.values(shiftAData.machineJama || {}).reduce((sum, jamaList) =>
            sum + jamaList.reduce((jamaSum, jama) => jamaSum + (parseFloat(jama.amount) || 0), 0), 0);
        const bJamaTotal = Object.values(shiftBData.machineJama || {}).reduce((sum, jamaList) =>
            sum + jamaList.reduce((jamaSum, jama) => jamaSum + (parseFloat(jama.amount) || 0), 0), 0);
        const cJamaTotal = Object.values(shiftCData.machineJama || {}).reduce((sum, jamaList) =>
            sum + jamaList.reduce((jamaSum, jama) => jamaSum + (parseFloat(jama.amount) || 0), 0), 0);
        return aJamaTotal + bJamaTotal + cJamaTotal;
    };

    // Check fill status for all sections across all machines and shifts (A, B, C)
    const getSectionStatus = () => {
        const results = [];
        const shifts = [
            { name: 'Shift A', timing: '8:00 AM - 4:00 PM', data: shiftAData },
            { name: 'Shift B', timing: '4:00 PM - 12:00 AM', data: shiftBData },
            { name: 'Shift C', timing: '12:00 AM - 8:00 AM', data: shiftCData }
        ];

        shifts.forEach(({ name: shiftName, timing, data }) => {
            MACHINES.forEach(machine => {
                // 1. Fuel Readings: check if ANY nozzle has closingReading > 0
                const machineFuels = data.fuelData?.filter(f => f.machine === machine.id) || [];
                const hasFuel = machineFuels.some(f => f.closingReading > 0);

                // 2. Cash Denominations: check if ANY denomination has count > 0
                const cashDenoms = data.machineCashDenominations?.[machine.id] || [];
                const hasCash = cashDenoms.some(d => d.count > 0);

                // 3. Cashflow Distribution: check if ANY field > 0
                const dist = data.machineCashflowDistribution?.[machine.id];
                const hasCashflow = (dist?.digitalPayments && Object.values(dist.digitalPayments).some(v => v > 0)) ||
                    (dist?.branch && Object.values(dist.branch).some(v => v > 0)) ||
                    (dist?.otherDistributions && Object.values(dist.otherDistributions).some(v => v > 0)) ||
                    hasCash;

                // 4. Worker Assignment
                const hasWorker = !!(data.machineEmployees?.[machine.id] && data.machineEmployees[machine.id] !== '');

                results.push({
                    machine: machine.id,
                    shift: shiftName,
                    timing: timing,
                    fuel: hasFuel,
                    cash: hasCash,
                    cashflow: hasCashflow,
                    worker: hasWorker
                });
            });
        });

        return results;
    };

    // Calculate Overall Daily VARIANCE (Shift A + Shift B + Shift C Combined, All Machines)
    const getOverallDailyVariance = () => {
        // 1. Calculate GRAND TOTAL AMOUNT (Expected Revenue)
        const fuelSummaryData = getFuelSummaryData();
        const totalFuelAmount = fuelSummaryData.reduce((sum, row) => sum + row.amount, 0);

        // Total JAMA across all 3 shifts
        const totalJAMA = getGrandTotalJama();

        // Grand Total Expected Revenue
        const grandTotalAmount = totalFuelAmount + totalJAMA;

        // 2. Calculate TOTAL DISTRIBUTED (All Machines, All 3 Shifts)
        let grandCashTotal = 0;
        let grandPhonepayPaytm = 0;
        let grandSwipe = 0;
        let grandPowerCard = 0;
        let grandSbi = 0;
        let grandMahetreMahila = 0;
        let grandExpenses = 0;
        let grandTesting = 0;
        let grandPigmy = 0;

        const processDistribution = (dist) => {
            if (dist?.digitalPayments) {
                grandPhonepayPaytm += parseFloat(dist.digitalPayments.phonepayPaytm) || 0;
                grandSwipe += parseFloat(dist.digitalPayments.swipe) || 0;
                grandPowerCard += parseFloat(dist.digitalPayments.powerCard) || 0;
            }
            if (dist?.branch) {
                grandSbi += parseFloat(dist.branch.sbi) || 0;
                grandMahetreMahila += parseFloat(dist.branch.mahetreMahila) || 0;
            }
            if (dist?.otherDistributions) {
                grandExpenses += parseFloat(dist.otherDistributions.expenses) || 0;
                grandTesting += parseFloat(dist.otherDistributions.testing) || 0;
                grandPigmy += parseFloat(dist.otherDistributions.pigmy) || 0;
            }
        };

        const shiftsToAggregate = [shiftAData, shiftBData, shiftCData];
        shiftsToAggregate.forEach(sData => {
            MACHINES.forEach(machine => {
                const cashTotal = sData.machineCashDenominations?.[machine.id]?.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0) || 0;
                grandCashTotal += cashTotal;
                processDistribution(sData.machineCashflowDistribution?.[machine.id]);
            });
        });

        const grandDigitalTotal = grandPhonepayPaytm + grandSwipe + grandPowerCard;
        const grandBranchTotal = grandSbi + grandMahetreMahila;
        const grandOthersTotal = grandExpenses + grandTesting + grandPigmy;

        const totalDistributed = grandCashTotal + grandDigitalTotal + grandBranchTotal + grandOthersTotal;

        // 3. Calculate VARIANCE
        const variance = grandTotalAmount - totalDistributed;

        return {
            grandTotalAmount,
            grandCashTotal,
            grandDigitalTotal,
            grandPhonepayPaytm,
            grandSwipe,
            grandPowerCard,
            grandBranchTotal,
            grandSbi,
            grandMahetreMahila,
            grandOthersTotal,
            grandExpenses,
            grandTesting,
            grandPigmy,
            totalDistributed,
            variance
        };
    };

    // Save All Data - saves shift data for A, B, and C, worker shortages, AND syncs to Borrower Data
    const handleSaveAllData = () => {
        // Save shift data for all 3 shifts
        localStorageService.saveDailyShiftData(selectedDate, 'Shift A', shiftAData);
        localStorageService.saveDailyShiftData(selectedDate, 'Shift B', shiftBData);
        localStorageService.saveDailyShiftData(selectedDate, 'Shift C', shiftCData);

        // Save worker shift records for all machines across all 3 shifts
        let workerShortageCount = 0;
        const saveWorkerShortage = (shiftData, shiftName) => {
            if (!shiftData?.machineEmployees) return;

            MACHINES.forEach(machine => {
                const workerName = shiftData.machineEmployees[machine.id];
                if (workerName && workerName !== '') {
                    // Find worker by name (machineEmployees stores worker names)
                    const worker = workers.find(w => w.name === workerName);
                    if (worker) {
                        // Calculate machine revenue for this shift from shiftData
                        const machineFuelData = shiftData.fuelData?.filter(item => item.machine === machine.id) || [];
                        const fuelRevenue = machineFuelData.reduce((sum, item) => sum + (item.amount || 0), 0);
                        const jamaTotal = shiftData.machineJama?.[machine.id]?.reduce((sum, j) => sum + (parseFloat(j.amount) || 0), 0) || 0;
                        const machineRevenue = fuelRevenue + jamaTotal;

                        // Calculate distributed amounts from shiftData (excluding any legacy 2000 note)
                        const cashData = (shiftData.machineCashDenominations?.[machine.id] || [])
                            .filter(item => item.denomination !== 2000);
                        const cashTotal = cashData.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);

                        const distribution = shiftData.machineCashflowDistribution?.[machine.id] || {};
                        const digitalTotal = distribution.digitalPayments
                            ? Object.values(distribution.digitalPayments).reduce((sum, val) => sum + (parseFloat(val) || 0), 0)
                            : 0;
                        const branchTotal = distribution.branch
                            ? Object.values(distribution.branch).reduce((sum, val) => sum + (parseFloat(val) || 0), 0)
                            : 0;
                        const othersTotal = distribution.otherDistributions
                            ? Object.values(distribution.otherDistributions).reduce((sum, val) => sum + (parseFloat(val) || 0), 0)
                            : 0;

                        // Include Credit Sales (New Borrower debt)
                        const creditTotal = shiftData.machineNewBorrower?.[machine.id]?.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0) || 0;

                        const machineCashflowTotal = cashTotal + digitalTotal + branchTotal + othersTotal;
                        const machineAccountedTotal = machineCashflowTotal + creditTotal;
                        const shortage = machineRevenue - machineAccountedTotal;

                        // Save worker shift record
                        localStorageService.addWorkerShortage(worker.name, {
                            date: selectedDate,
                            machineId: machine.id,
                            shortage: shortage,
                            shift: shiftName,
                            revenue: machineRevenue,
                            distributed: machineCashflowTotal,
                            creditSales: creditTotal,
                            accounted: machineAccountedTotal
                        });
                        workerShortageCount++;
                    }
                }
            });
        };
        saveWorkerShortage(shiftAData, 'Shift A');
        saveWorkerShortage(shiftBData, 'Shift B');
        saveWorkerShortage(shiftCData, 'Shift C');

        // Sync JAMA (Borrower Returns) to Borrower Data
        let jamaCount = 0;
        const processJama = (shiftData, shiftName) => {
            if (shiftData?.machineJama) {
                Object.entries(shiftData.machineJama).forEach(([machineId, jamaList]) => {
                    jamaList.forEach(jama => {
                        // Only process if name and amount exist
                        if (jama.name && jama.name.trim() !== '' && (parseFloat(jama.amount) || 0) > 0) {
                            // Find borrower by name
                            const allBorrowers = localStorageService.getBorrowers();
                            const borrower = allBorrowers.find(b =>
                                b.name.toLowerCase() === jama.name.toLowerCase()
                            );

                            if (borrower) {
                                // Add PAYMENT transaction (reduces balance)
                                localStorageService.addBorrowerTransaction({
                                    borrowerId: borrower.id,
                                    type: 'PAYMENT',
                                    amount: parseFloat(jama.amount),
                                    description: `JAMA Return - ${shiftName} - Machine ${machineId}`,
                                    date: selectedDate,
                                    machine: machineId
                                });
                                jamaCount++;
                            } else {
                                console.warn(`JAMA: Borrower "${jama.name}" not found in Borrower Data`);
                            }
                        }
                    });
                });
            }
        };
        processJama(shiftAData, 'Shift A');
        processJama(shiftBData, 'Shift B');
        processJama(shiftCData, 'Shift C');

        // Sync NEW BORROWER (Fuel Credit) to Borrower Data
        let newBorrowerCount = 0;
        const processNewBorrower = (shiftData, shiftName) => {
            if (shiftData?.machineNewBorrower) {
                Object.entries(shiftData.machineNewBorrower).forEach(([machineId, borrowerList]) => {
                    borrowerList.forEach(entry => {
                        // Only process if name and amount exist
                        if (entry.name && entry.name.trim() !== '' && (parseFloat(entry.amount) || 0) > 0) {
                            // Check if borrower already exists
                            const allBorrowers = localStorageService.getBorrowers();
                            let borrower = allBorrowers.find(b =>
                                b.name.toLowerCase() === entry.name.toLowerCase()
                            );

                            if (!borrower) {
                                // Create new borrower
                                borrower = localStorageService.addBorrower({
                                    name: entry.name.trim(),
                                    phone: entry.phone || '',
                                    address: '',
                                    notes: `Added from Daily Data - ${shiftName} - Machine ${machineId}`
                                });
                            }

                            // Add DEBT transaction (increases balance)
                            localStorageService.addBorrowerTransaction({
                                borrowerId: borrower.id,
                                type: 'DEBT',
                                amount: parseFloat(entry.amount),
                                description: `Fuel Credit: ${entry.fuel || 'Fuel'} - ${entry.liters || 0}L @ ₹${entry.rate || 0}/L - ${shiftName} - Machine ${machineId}`,
                                date: selectedDate,
                                fuelType: entry.fuel,
                                liters: entry.liters,
                                rate: entry.rate,
                                machine: machineId
                            });
                            newBorrowerCount++;
                        }
                    });
                });
            }
        };
        processNewBorrower(shiftAData, 'Shift A');
        processNewBorrower(shiftBData, 'Shift B');
        processNewBorrower(shiftCData, 'Shift C');

        // Show success alert with details
        alert(`✅ All Data Saved Successfully!

Date: ${selectedDate}

Saved Shifts:
• Shift A (8:00 AM to 4:00 PM)
• Shift B (4:00 PM to 12:00 AM)
• Shift C (12:00 AM to 8:00 AM)
• Combined Fuel Readings & Cashflow

Synced to Worker Data:
• ${workerShortageCount} Worker Shift Record(s) processed

Synced to Borrower Data:
• ${jamaCount} JAMA Return(s) processed
• ${newBorrowerCount} New Borrower Credit(s) processed`);
    };

    // Export to Excel - Combined Report across Shift A, B, and C
    const exportToExcel = async () => {
        const fuelSummaryData = getFuelSummaryData();
        const grandTotalJama = getGrandTotalJama();
        const varianceData = getOverallDailyVariance();

        // Calculate totals
        const totalShiftASell = fuelSummaryData.reduce((sum, f) => sum + f.shiftASell, 0);
        const totalShiftBSell = fuelSummaryData.reduce((sum, f) => sum + f.shiftBSell, 0);
        const totalShiftCSell = fuelSummaryData.reduce((sum, f) => sum + f.shiftCSell, 0);
        const totalSell = fuelSummaryData.reduce((sum, f) => sum + f.totalSell, 0);
        const totalFuelAmount = fuelSummaryData.reduce((sum, f) => sum + f.amount, 0);
        const totalProfit = fuelSummaryData.reduce((sum, f) => sum + f.profit, 0);
        const grandTotalAmount = totalFuelAmount + grandTotalJama;

        // Format date for display
        const dateFormatted = new Date(selectedDate).toLocaleDateString('en-GB').replace(/\//g, '.');

        const excelData = [];

        // Row 1: Date
        excelData.push([`DATE: ${dateFormatted} | COMBINED THREE SHIFT REPORT (A + B + C)`]);
        excelData.push([]); // Row 2: Empty

        // Row 3: Product Headers
        excelData.push(['PRODUCT', 'SHIFT A (8AM-4PM)', 'SHIFT B (4PM-12AM)', 'SHIFT C (12AM-8AM)', 'TOTAL SELL (L)', 'RATE (₹/L)', 'AMOUNT (₹)', 'PROFIT (₹)']);

        // Rows 4-7: Fuel data
        fuelSummaryData.forEach(fuel => {
            excelData.push([
                fuel.product,
                fuel.shiftASell.toFixed(2),
                fuel.shiftBSell.toFixed(2),
                fuel.shiftCSell.toFixed(2),
                fuel.totalSell.toFixed(2),
                fuel.rate.toFixed(2),
                fuel.amount.toFixed(2),
                fuel.profit.toFixed(2)
            ]);
        });

        // Row 8: JAMA
        excelData.push(['JAMA', '-', '-', '-', '-', '-', grandTotalJama.toFixed(2), '-']);

        // Row 9: TOTAL
        excelData.push([
            'TOTAL',
            totalShiftASell.toFixed(2),
            totalShiftBSell.toFixed(2),
            totalShiftCSell.toFixed(2),
            totalSell.toFixed(2),
            '-',
            grandTotalAmount.toFixed(2),
            totalProfit.toFixed(2)
        ]);

        // Rows 10-11: Empty
        excelData.push([]);
        excelData.push([]);

        // Row 12: Cashflow Distribution Header
        excelData.push(['CASHFLOW DISTRIBUTION (COMBINED SHIFT A + B + C)']);
        excelData.push([]); // Row 13: Empty

        // Row 14: Cash Denominations Header
        excelData.push(['CASH DENOMINATIONS', 'COUNT', 'AMOUNT']);

        // Calculate combined cash denominations across all 3 shifts
        const combineShiftCash = () => {
            const combined = {};
            CASH_DENOMINATIONS.forEach(denom => {
                combined[denom] = 0;
            });
            [shiftAData, shiftBData, shiftCData].forEach(sData => {
                MACHINES.forEach(machine => {
                    const denomData = sData.machineCashDenominations?.[machine.id] || [];
                    denomData.forEach(item => {
                        if (combined[item.denomination] !== undefined) {
                            combined[item.denomination] += item.count || 0;
                        }
                    });
                });
            });
            return combined;
        };

        const combinedCash = combineShiftCash();

        let cashTotal = 0;
        CASH_DENOMINATIONS.forEach(denom => {
            const count = combinedCash[denom] || 0;
            const amount = count * denom;
            cashTotal += amount;
            excelData.push([`₹${denom} Notes`, `${count} pieces`, `₹${amount.toFixed(2)}`]);
        });

        // Cash Total
        excelData.push(['Cash Total', '', `₹${cashTotal.toFixed(2)}`]);
        excelData.push([]); // Empty

        // Digital Payments
        excelData.push(['DIGITAL PAYMENTS', '', 'AMOUNT']);
        excelData.push(['PhonePay + PayTM', '', `₹${varianceData.grandPhonepayPaytm.toFixed(2)}`]);
        excelData.push(['SWIPE (Card Payments)', '', `₹${varianceData.grandSwipe.toFixed(2)}`]);
        excelData.push(['Power Card', '', `₹${varianceData.grandPowerCard.toFixed(2)}`]);
        excelData.push(['Digital Total', '', `₹${varianceData.grandDigitalTotal.toFixed(2)}`]);
        excelData.push([]); // Empty

        // Branch Payments
        excelData.push(['BRANCH PAYMENTS', '', 'AMOUNT']);
        excelData.push(['SBI', '', `₹${varianceData.grandSbi.toFixed(2)}`]);
        excelData.push(['Mahetre Mahila', '', `₹${varianceData.grandMahetreMahila.toFixed(2)}`]);
        excelData.push(['Branch Total', '', `₹${varianceData.grandBranchTotal.toFixed(2)}`]);
        excelData.push([]); // Empty

        // Other Distributions
        excelData.push(['OTHER DISTRIBUTIONS', '', 'AMOUNT']);
        excelData.push(['Expenses', '', `₹${varianceData.grandExpenses.toFixed(2)}`]);
        excelData.push(['Testing', '', `₹${varianceData.grandTesting.toFixed(2)}`]);
        excelData.push(['Pigmy', '', `₹${varianceData.grandPigmy.toFixed(2)}`]);
        excelData.push(['Others Total', '', `₹${varianceData.grandOthersTotal.toFixed(2)}`]);
        excelData.push([]); // Empty

        // Summary
        excelData.push(['SUMMARY', '', 'AMOUNT']);
        excelData.push(['Grand Total (Fuel + JAMA)', '', `₹${grandTotalAmount.toFixed(2)}`]);
        excelData.push(['Total Distributed', '', `₹${varianceData.totalDistributed.toFixed(2)}`]);
        excelData.push(['Variance (SHORTAGE)', '', `₹${varianceData.variance.toFixed(2)}`]);

        // Create workbook and worksheet
        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils.aoa_to_sheet(excelData);

        // Set column widths
        worksheet['!cols'] = [
            { wch: 30 },
            { wch: 15 },
            { wch: 15 },
            { wch: 15 },
            { wch: 12 },
            { wch: 15 },
            { wch: 15 }
        ];

        // Add worksheet to workbook
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Full Day Report');

        // Generate filename
        const fileDate = selectedDate.split('-').reverse().join('_');
        const filename = `${fileDate}_Combined_Full_Day_Report.xlsx`;

        // Download file
        XLSX.writeFile(workbook, filename);
    };

    // Render
    const data = getCurrentShiftData();

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Business Profile Dialog */}
            {showProfileDialog && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-lg p-6 max-w-md w-full">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">Business Profile</h2>
                            <button onClick={() => setShowProfileDialog(false)} className="text-gray-500 hover:text-gray-700">
                                ✕
                            </button>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Business Name</label>
                                <input
                                    type="text"
                                    value={businessProfile.businessName}
                                    onChange={(e) => setBusinessProfile({ ...businessProfile, businessName: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Phone Number</label>
                                <input
                                    type="text"
                                    value={businessProfile.phoneNumber}
                                    onChange={(e) => setBusinessProfile({ ...businessProfile, phoneNumber: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg"
                                    placeholder="+91"
                                />
                            </div>
                            <button
                                onClick={saveBusinessProfile}
                                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700"
                            >
                                Save Profile
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Header */}
            <div className="bg-blue-600 text-white p-4">
                <div className="max-w-full mx-auto flex justify-between items-center flex-wrap gap-2">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
                            Petrol Pump Report — {selectedShift}
                        </h1>
                        <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
                            Shift Timing: <span className="font-semibold text-white">{SHIFTS.find(s => s.id === selectedShift)?.timing || ''}</span>
                        </p>
                    </div>
                    <button
                        onClick={() => setShowProfileDialog(true)}
                        className="p-2 hover:bg-blue-700 rounded-lg flex items-center gap-1.5 text-xs sm:text-sm font-medium bg-blue-700/60"
                        title="Business Profile Settings"
                    >
                        <Settings className="w-4 h-4" />
                        <span>Settings</span>
                    </button>
                </div>
            </div>

            {/* Date and Shift Selector */}
            <div className="bg-white shadow-md p-4">
                <div className="max-w-full mx-auto flex gap-4 items-center flex-wrap justify-between">
                    <div className="flex items-center gap-2">
                        <CalendarDays className="w-5 h-5 text-gray-600" />
                        <div className="relative">
                            <input
                                type="date"
                                value={selectedDate}
                                onChange={(e) => setSelectedDate(e.target.value)}
                                disabled={fromDashboard}
                                className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${fromDashboard
                                    ? 'bg-gray-100 cursor-not-allowed text-gray-600'
                                    : 'border-gray-300'
                                    }`}
                            />
                            {fromDashboard && (
                                <div className="absolute -bottom-6 left-0 text-xs text-blue-600 whitespace-nowrap">
                                    📅 Date set from Dashboard
                                </div>
                            )}
                        </div>
                        {fromDashboard && (
                            <button
                                onClick={() => window.location.href = '/'}
                                className="text-xs bg-blue-100 text-blue-700 px-3 py-1 rounded-lg hover:bg-blue-200"
                            >
                                Change Date
                            </button>
                        )}
                    </div>

                    <div className="flex gap-2 flex-wrap items-center">
                        {SHIFTS.map(shift => {
                            const isSelected = selectedShift === shift.id;
                            return (
                                <button
                                    key={shift.id}
                                    onClick={() => handleShiftSelect(shift.id)}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors border ${isSelected
                                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                                        }`}
                                >
                                    <span className="font-semibold">{shift.name}</span>
                                    <span className={`ml-2 text-xs ${isSelected ? 'text-blue-100' : 'text-gray-500'}`}>
                                        ({shift.timeBadge})
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-full mx-auto p-4 space-y-4">
                {/* Machine Cards */}
                {MACHINES.map(machine => (
                    <MachineCard
                        key={machine.id}
                        machine={machine}
                        data={data}
                        updateMachineEmployee={updateMachineEmployee}
                        updateFuelData={updateFuelData}
                        updateMachineCashDenomination={updateMachineCashDenomination}
                        machineJama={data.machineJama?.[machine.id] || [{ id: Date.now().toString(), name: '', amount: 0, sent: false }]}
                        addJamaEntry={addJamaEntry}
                        removeJamaEntry={removeJamaEntry}
                        updateMachineJamaName={updateMachineJamaName}
                        updateMachineJama={updateMachineJama}
                        sendJamaMessage={sendJamaMessage}
                        machineNewBorrower={data.machineNewBorrower?.[machine.id] || [{ id: Date.now().toString(), name: '', fuel: '', liters: 0, rate: 0, amount: 0, sent: false }]}
                        addNewBorrowerEntry={addNewBorrowerEntry}
                        removeNewBorrowerEntry={removeNewBorrowerEntry}
                        updateMachineNewBorrowerName={updateMachineNewBorrowerName}
                        updateMachineNewBorrowerFuel={updateMachineNewBorrowerFuel}
                        updateMachineNewBorrowerLiters={updateMachineNewBorrowerLiters}
                        updateMachineNewBorrowerAmount={updateMachineNewBorrowerAmount}
                        sendBorrowerMessage={sendBorrowerMessage}
                        saveNewBorrowerEntry={saveNewBorrowerEntry}
                        saveJamaEntry={saveJamaEntry}
                        machineCashflowDistribution={data.machineCashflowDistribution?.[machine.id] || { digitalPayments: { phonepayPaytm: 0, swipe: 0, powerCard: 0 }, branch: { sbi: 0, mahetreMahila: 0 }, otherDistributions: { expenses: 0, testing: 0, pigmy: 0 } }}
                        updateCashflowDistribution={updateCashflowDistribution}
                        getFuelDataForMachine={getFuelDataForMachine}
                        getMachineTotal={getMachineTotal}
                        getMachineCashTotal={getMachineCashTotal}
                        getMachineJamaTotal={getMachineJamaTotal}
                        getMachineNewBorrowerTotal={getMachineNewBorrowerTotal}
                        getMachineRevenueTotal={getMachineRevenueTotal}
                        getCashflowDistributionTotals={getCashflowDistributionTotals}
                        machineCollapsed={machineCollapsed}
                        setMachineCollapsed={setMachineCollapsed}
                        borrowers={borrowers || []}
                        workers={workers}
                    />
                ))
                }


                {/* Combined Report */}
                <div className="bg-white rounded-lg shadow-lg p-6">
                    <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-800">Combined Daily Report (Shift A + B + C)</h2>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Aggregated fuel sales, collections, and cashflow distribution across all three shifts
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={exportToExcel}
                                className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 font-medium"
                            >
                                <Download className="w-4 h-4" />
                                Download Excel
                            </button>
                            <button
                                onClick={() => window.print()}
                                className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 font-medium"
                            >
                                <Printer className="w-4 h-4" />
                                Print Report
                            </button>
                        </div>
                    </div>

                    {/* Fuel Summary Table */}
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200 text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-3 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Product</th>
                                    <th className="px-3 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Shift A (L)<br /><span className="text-[10px] text-gray-400 font-normal">8AM-4PM</span></th>
                                    <th className="px-3 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Shift B (L)<br /><span className="text-[10px] text-gray-400 font-normal">4PM-12AM</span></th>
                                    <th className="px-3 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Shift C (L)<br /><span className="text-[10px] text-gray-400 font-normal">12AM-8AM</span></th>
                                    <th className="px-3 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Total Sell (L)</th>
                                    <th className="px-3 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Rate (₹/L)</th>
                                    <th className="px-3 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Amount (₹)</th>
                                    <th className="px-3 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Profit (₹)</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-100">
                                {getFuelSummaryData().map(row => (
                                    <tr key={row.product} className="hover:bg-gray-50">
                                        <td className="px-3 py-3 font-semibold text-gray-900">{row.product}</td>
                                        <td className="px-3 py-3 text-right text-gray-700">{row.shiftASell.toFixed(2)}</td>
                                        <td className="px-3 py-3 text-right text-gray-700">{row.shiftBSell.toFixed(2)}</td>
                                        <td className="px-3 py-3 text-right text-gray-700">{row.shiftCSell.toFixed(2)}</td>
                                        <td className="px-3 py-3 text-right font-bold text-blue-600">{row.totalSell.toFixed(2)}</td>
                                        <td className="px-3 py-3 text-right text-gray-600">₹{row.rate.toFixed(2)}</td>
                                        <td className="px-3 py-3 text-right font-bold text-green-600">₹{row.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                        <td className="px-3 py-3 text-right font-semibold text-purple-600">₹{row.profit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                    </tr>
                                ))}
                                <tr className="bg-yellow-50 font-bold">
                                    <td className="px-3 py-3">JAMA</td>
                                    <td className="px-3 py-3 text-right text-gray-400">-</td>
                                    <td className="px-3 py-3 text-right text-gray-400">-</td>
                                    <td className="px-3 py-3 text-right text-gray-400">-</td>
                                    <td className="px-3 py-3 text-right text-gray-400">-</td>
                                    <td className="px-3 py-3 text-right text-gray-400">-</td>
                                    <td className="px-3 py-3 text-right text-green-700">₹{getGrandTotalJama().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="px-3 py-3 text-right text-gray-400">-</td>
                                </tr>
                                <tr className="bg-gray-100 font-bold text-base">
                                    <td className="px-3 py-3 text-gray-900">TOTAL</td>
                                    <td className="px-3 py-3 text-right text-gray-900">{getFuelSummaryData().reduce((sum, r) => sum + r.shiftASell, 0).toFixed(2)}</td>
                                    <td className="px-3 py-3 text-right text-gray-900">{getFuelSummaryData().reduce((sum, r) => sum + r.shiftBSell, 0).toFixed(2)}</td>
                                    <td className="px-3 py-3 text-right text-gray-900">{getFuelSummaryData().reduce((sum, r) => sum + r.shiftCSell, 0).toFixed(2)}</td>
                                    <td className="px-3 py-3 text-right text-blue-700">{getFuelSummaryData().reduce((sum, r) => sum + r.totalSell, 0).toFixed(2)}</td>
                                    <td className="px-3 py-3 text-right text-gray-400">-</td>
                                    <td className="px-3 py-3 text-right text-green-700">₹{(getFuelSummaryData().reduce((sum, r) => sum + r.amount, 0) + getGrandTotalJama()).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="px-3 py-3 text-right text-purple-700">₹{getFuelSummaryData().reduce((sum, r) => sum + r.profit, 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* Overall Daily VARIANCE Summary */}
                    <div className="mt-6 bg-gradient-to-r from-blue-50 to-purple-50 p-6 rounded-lg border-2 border-blue-200">
                        <h3 className="text-xl font-bold text-gray-800 mb-4">Overall Daily VARIANCE (Shift A + B + C Combined)</h3>

                        {(() => {
                            const varianceData = getOverallDailyVariance();
                            const isBalanced = Math.abs(varianceData.variance) < 0.01;
                            const isShortage = varianceData.variance > 0;
                            const sectionStatus = getSectionStatus();

                            // Calculate pending/remaining machine entries per shift
                            const shiftsList = [
                                { name: 'Shift A', timing: '8:00 AM - 4:00 PM' },
                                { name: 'Shift B', timing: '4:00 PM - 12:00 AM' },
                                { name: 'Shift C', timing: '12:00 AM - 8:00 AM' }
                            ];

                            const pendingByShift = shiftsList.map(({ name: shiftName, timing }) => {
                                const shiftItems = sectionStatus.filter(s => s.shift === shiftName);
                                // An entry is pending if its nozzle fuel readings are not recorded
                                const pendingMachines = shiftItems.filter(s => !s.fuel).map(s => s.machine);
                                const filledCount = shiftItems.length - pendingMachines.length;
                                return {
                                    shift: shiftName,
                                    timing,
                                    pending: pendingMachines,
                                    filled: filledCount,
                                    total: shiftItems.length
                                };
                            });

                            const totalMachines = 24; // 8 machines * 3 shifts
                            const totalFilled = pendingByShift.reduce((acc, s) => acc + s.filled, 0);
                            const allComplete = totalFilled === totalMachines;
                            const anyPending = pendingByShift.some(s => s.pending.length > 0);
                            const completionPct = Math.round((totalFilled / totalMachines) * 100);

                            return (
                                <>
                                    {/* Minimal Numeric Entry Progress */}
                                    <div className="mb-4 bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
                                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-gray-100">
                                            <div className="flex items-center gap-3">
                                                <span className="text-sm font-semibold text-gray-800">Machine Entry Status:</span>
                                                <span className="text-sm font-bold text-blue-700 font-mono">
                                                    {totalFilled} / {totalMachines} Recorded
                                                </span>
                                            </div>
                                            <span className={`text-xs px-2.5 py-0.5 rounded font-semibold w-fit ${
                                                allComplete ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                                            }`}>
                                                {completionPct}% Complete
                                            </span>
                                        </div>

                                        {anyPending ? (
                                            <div className="mt-3">
                                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                                                    Pending Machine Entries:
                                                </p>
                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                                                    {pendingByShift.map(({ shift, pending, filled, total }) => (
                                                        <div
                                                            key={shift}
                                                            className={`p-2.5 rounded-lg border text-xs ${
                                                                pending.length === 0
                                                                    ? 'bg-green-50/60 border-green-200'
                                                                    : 'bg-amber-50/70 border-amber-200'
                                                            }`}
                                                        >
                                                            <div className="flex justify-between items-center mb-1">
                                                                <span className="font-bold text-gray-800">{shift}</span>
                                                                <span className="font-mono text-[11px] text-gray-500">{filled}/{total}</span>
                                                            </div>
                                                            {pending.length === 0 ? (
                                                                <p className="text-green-700 font-medium">All 8 machines entered</p>
                                                            ) : (
                                                                <div className="text-gray-700">
                                                                    <span className="text-amber-800 font-medium">Remaining: </span>
                                                                    <span className="font-mono font-semibold text-amber-950">
                                                                        {pending.map(m => `M-${m}`).join(', ')}
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="mt-2.5 text-xs text-green-700 font-medium">
                                                ✓ All machine entries are complete for Shift A, Shift B, and Shift C.
                                            </div>
                                        )}
                                    </div>
                                    {/* Revenue Side */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                        <div className="bg-white p-4 rounded-lg shadow">
                                            <p className="text-sm text-gray-600 mb-2">Expected Revenue</p>
                                            <p className="text-2xl font-bold text-blue-600">
                                                ₹{varianceData.grandTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </p>
                                            <p className="text-xs text-gray-500 mt-1">Fuel Sales + JAMA</p>
                                        </div>

                                        <div className="bg-white p-4 rounded-lg shadow">
                                            <p className="text-sm text-gray-600 mb-2">Total Distributed</p>
                                            <p className="text-2xl font-bold text-green-600">
                                                ₹{varianceData.totalDistributed.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </p>
                                            <p className="text-xs text-gray-500 mt-1">Cash + Digital + Branch + Others</p>
                                        </div>
                                    </div>

                                    {/* Distribution Breakdown */}
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                                        <div className="bg-white p-3 rounded-lg text-center">
                                            <p className="text-xs text-gray-600 font-medium">Cash</p>
                                            <p className="text-lg font-bold text-gray-800">
                                                ₹{varianceData.grandCashTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </p>
                                            <p className="text-[10px] text-gray-400 mt-1">Denominations Total</p>
                                        </div>
                                        <div className="bg-white p-3 rounded-lg text-center">
                                            <p className="text-xs text-purple-700 font-medium">Digital</p>
                                            <p className="text-lg font-bold text-purple-600">
                                                ₹{varianceData.grandDigitalTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </p>
                                            <div className="text-[11px] text-gray-500 mt-1 text-left border-t border-purple-100 pt-1 space-y-0.5">
                                                <div className="flex justify-between"><span>UPI:</span><span>₹{varianceData.grandPhonepayPaytm.toFixed(2)}</span></div>
                                                <div className="flex justify-between"><span>Swipe:</span><span>₹{varianceData.grandSwipe.toFixed(2)}</span></div>
                                                <div className="flex justify-between font-semibold text-purple-700"><span>Power Card:</span><span>₹{varianceData.grandPowerCard.toFixed(2)}</span></div>
                                            </div>
                                        </div>
                                        <div className="bg-white p-3 rounded-lg text-center">
                                            <p className="text-xs text-blue-700 font-medium">Branch</p>
                                            <p className="text-lg font-bold text-blue-600">
                                                ₹{varianceData.grandBranchTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </p>
                                            <div className="text-[11px] text-gray-500 mt-1 text-left border-t border-blue-100 pt-1 space-y-0.5">
                                                <div className="flex justify-between"><span>SBI:</span><span>₹{varianceData.grandSbi.toFixed(2)}</span></div>
                                                <div className="flex justify-between"><span>Mahetre M:</span><span>₹{varianceData.grandMahetreMahila.toFixed(2)}</span></div>
                                            </div>
                                        </div>
                                        <div className="bg-white p-3 rounded-lg text-center">
                                            <p className="text-xs text-amber-700 font-medium">Others</p>
                                            <p className="text-lg font-bold text-amber-600">
                                                ₹{varianceData.grandOthersTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </p>
                                            <div className="text-[11px] text-gray-500 mt-1 text-left border-t border-amber-100 pt-1 space-y-0.5">
                                                <div className="flex justify-between"><span>Expenses:</span><span>₹{varianceData.grandExpenses.toFixed(2)}</span></div>
                                                <div className="flex justify-between"><span>Testing:</span><span>₹{varianceData.grandTesting.toFixed(2)}</span></div>
                                                <div className="flex justify-between"><span>Pigmy:</span><span>₹{varianceData.grandPigmy.toFixed(2)}</span></div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* VARIANCE Result */}
                                    <div className={`p-6 rounded-lg text-center ${isBalanced ? 'bg-green-100 border-2 border-green-500' : isShortage ? 'bg-red-100 border-2 border-red-500' : 'bg-blue-100 border-2 border-blue-500'}`}>
                                        <p className="text-sm font-medium text-gray-700 mb-2">
                                            {isBalanced ? '🎉 DAILY VARIANCE - BALANCED' : isShortage ? '⚠️ DAILY VARIANCE - SHORTAGE' : '✅ DAILY VARIANCE - EXCESS'}
                                        </p>
                                        <p className={`text-4xl font-extrabold ${isBalanced ? 'text-green-700' : isShortage ? 'text-red-700' : 'text-blue-700'}`}>
                                            {isBalanced ? '₹0.00' : `₹${Math.abs(varianceData.variance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                                        </p>
                                        {!isBalanced && (
                                            <p className="text-sm text-gray-600 mt-2">
                                                {isShortage
                                                    ? '(Money missing - needs to be categorized)'
                                                    : '(Excess money - more than expected)'}
                                            </p>
                                        )}
                                        <p className="text-xs text-gray-500 mt-3 italic">
                                            Formula: Expected Revenue - Total Distributed
                                        </p>
                                    </div>
                                </>
                            );
                        })()}
                    </div>
                </div>
            </div>

            {/* Save All Data Button */}
            <div className="max-w-full mx-auto p-4 mt-6">
                <button
                    onClick={handleSaveAllData}
                    className="w-full py-4 bg-blue-600 text-white text-xl font-bold rounded-xl hover:bg-blue-700 transition-colors shadow-lg flex items-center justify-center gap-3"
                >
                    <Download className="w-6 h-6" />
                    SAVE ALL DATA
                </button>
                <p className="text-center text-gray-500 text-sm mt-2">
                    Click to save all entered data including fuel readings, JAMA, borrowers, cashflow, and worker shortage records.
                </p>
            </div>
        </div>
    );
}

// Machine Card Component
function MachineCard({
    machine,
    data,
    updateMachineEmployee,
    updateFuelData,
    updateMachineCashDenomination,
    machineJama,
    addJamaEntry,
    removeJamaEntry,
    updateMachineJamaName,
    updateMachineJama,
    sendJamaMessage,
    saveJamaEntry,
    machineNewBorrower,
    addNewBorrowerEntry,
    removeNewBorrowerEntry,
    updateMachineNewBorrowerName,
    updateMachineNewBorrowerFuel,
    updateMachineNewBorrowerLiters,
    updateMachineNewBorrowerAmount,
    sendBorrowerMessage,
    saveNewBorrowerEntry,
    machineCashflowDistribution,
    updateCashflowDistribution,
    getFuelDataForMachine,
    getMachineTotal,
    getMachineCashTotal,
    getMachineJamaTotal,
    getMachineNewBorrowerTotal,
    getMachineRevenueTotal,
    getCashflowDistributionTotals,
    machineCollapsed,
    setMachineCollapsed,
    borrowers,
    workers
}) {
    const [cashflowExpanded, setCashflowExpanded] = useState(false);

    // Get data with safe defaults
    let machineFuelData = [];
    let totals = { cashTotal: 0, digitalTotal: 0, branchTotal: 0, othersTotal: 0, creditTotal: 0, totalDistributed: 0, totalAccounted: 0, shortage: 0 };

    try {
        if (getFuelDataForMachine && machine && machine.id) {
            machineFuelData = getFuelDataForMachine(machine.id) || [];
        }
        if (getCashflowDistributionTotals && machine && machine.id) {
            totals = getCashflowDistributionTotals(machine.id) || totals;
        }
    } catch (e) {
        console.error('Error getting machine data:', e);
    }


    // Check if worker is selected - required before any data entry
    const isWorkerSelected = data.machineEmployees?.[machine.id] && data.machineEmployees?.[machine.id]?.trim() !== '';

    return (
        <div className="bg-white rounded-lg shadow-lg overflow-hidden border border-gray-200">
            {/* Machine Header */}
            <div className="bg-gray-100 p-4 flex justify-between items-center border-b">
                <div className="flex items-center gap-4">
                    <h3 className="text-xl font-bold text-gray-800">
                        Machine {machine.id} - {machine.fuels.join(', ')}
                    </h3>
                    <select
                        value={data.machineEmployees[machine.id] || ''}
                        onChange={(e) => updateMachineEmployee(machine.id, e.target.value)}
                        className={`px-3 py-2 border-2 rounded-lg bg-white font-semibold ${!isWorkerSelected ? 'border-red-500 text-red-600' : 'border-green-500 text-green-700'}`}
                    >
                        <option value="">⚠️ SELECT WORKER (Required First!)</option>
                        {(!workers || workers.length === 0) ? (
                            <option value="" disabled>No workers added. Please add workers in Worker Data!</option>
                        ) : (
                            (workers || []).map(worker => (
                                <option key={worker.id} value={worker.name}>{worker.name}</option>
                            ))
                        )}
                    </select>
                </div>
                <button
                    onClick={() => setMachineCollapsed({ ...machineCollapsed, [machine.id]: !machineCollapsed[machine.id] })}
                    className="p-2 hover:bg-gray-200 rounded-lg"
                >
                    {machineCollapsed[machine.id] ? <ChevronDown className="w-5 h-5" /> : <ChevronUp className="w-5 h-5" />}
                </button>
            </div>

            {/* Machine Content */}
            {!machineCollapsed[machine.id] && (
                <div className="p-4 space-y-4">
                    {/* Fuel Sales Table */}
                    <div>
                        <h4 className="text-lg font-semibold mb-2 text-blue-600">Fuel Sales</h4>
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Sr</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Dept</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Starting</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Closing</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">LTR</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Rate</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-100">
                                {(machineFuelData || []).map((fuel, idx) => (
                                    <tr key={fuel.id}>
                                        <td className="px-4 py-2">{idx + 1}</td>
                                        <td className="px-4 py-2 font-semibold">{fuel.dept}</td>
                                        <td className="px-4 py-2">
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={fuel.startingReading || ''}
                                                onChange={(e) => updateFuelData(fuel.id, 'startingReading', e.target.value)}
                                                disabled={!isWorkerSelected}
                                                className="w-24 px-2 py-1 border rounded disabled:bg-gray-100 disabled:cursor-not-allowed"
                                            />
                                        </td>
                                        <td className="px-4 py-2">
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={fuel.closingReading || ''}
                                                onChange={(e) => updateFuelData(fuel.id, 'closingReading', e.target.value)}
                                                disabled={!isWorkerSelected}
                                                className="w-24 px-2 py-1 border rounded disabled:bg-gray-100 disabled:cursor-not-allowed"
                                            />
                                        </td>
                                        <td className="px-4 py-2 font-semibold text-blue-600">{fuel.sellingLtr.toFixed(2)}</td>
                                        <td className="px-4 py-2">{fuel.rate.toFixed(2)}</td>
                                        <td className="px-4 py-2 font-bold text-green-600">₹{fuel.amount.toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* JAMA Section */}
                    <div className="bg-orange-50 p-4 rounded-lg">
                        <div className="flex justify-between items-center mb-3">
                            <h4 className="text-lg font-semibold text-orange-800">JAMA - BORROWER RETURNS</h4>
                            <button
                                onClick={() => addJamaEntry(machine.id)}
                                className="flex items-center gap-1 bg-orange-600 text-white px-3 py-1 rounded-lg hover:bg-orange-700 text-sm"
                            >
                                <Plus className="w-4 h-4" /> ADD
                            </button>
                        </div>

                        <div className="space-y-2">
                            {(machineJama || []).map(jama => (
                                <div key={jama.id} className="flex gap-2 items-center">
                                    <select
                                        value={jama.name}
                                        onChange={(e) => updateMachineJamaName(machine.id, jama.id, e.target.value)}
                                        className="flex-1 px-3 py-2 border rounded-lg bg-white"
                                    >
                                        <option value="">Select Borrower</option>
                                        {(borrowers || []).map(borrower => (
                                            <option key={borrower.id} value={borrower.name}>
                                                {borrower.name}
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="number"
                                        placeholder="Amount"
                                        value={jama.amount || ''}
                                        onChange={(e) => updateMachineJama(machine.id, jama.id, e.target.value)}
                                        className="w-32 px-3 py-2 border rounded-lg"
                                    />
                                    <button
                                        onClick={() => saveJamaEntry(machine.id, jama.id, jama)}
                                        disabled={!jama.name || jama.amount === 0}
                                        className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm ${jama.saved
                                            ? 'bg-green-600 text-white'
                                            : 'bg-green-100 border border-green-600 text-green-700 hover:bg-green-200'
                                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                                    >
                                        {jama.saved ? <Check className="w-4 h-4" /> : null}
                                        {jama.saved ? 'Saved' : 'Enter'}
                                    </button>
                                    <button
                                        onClick={() => sendJamaMessage(machine.id, jama.id, jama)}
                                        disabled={!jama.name || jama.amount === 0}
                                        className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm ${jama.sent
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-white border hover:bg-gray-50'
                                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                                    >
                                        {jama.sent ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                                        {jama.sent ? 'Sent' : 'Send'}
                                    </button>
                                    <button
                                        onClick={() => removeJamaEntry(machine.id, jama.id)}
                                        disabled={machineJama.length === 1}
                                        className="p-2 hover:bg-red-100 rounded-lg disabled:opacity-50"
                                    >
                                        <Minus className="w-4 h-4 text-red-600" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div className="mt-3 text-right font-bold text-orange-800">
                            Total JAMA: ₹{getMachineJamaTotal(machine.id).toFixed(2)}
                        </div>
                    </div>

                    {/* NEW BORROWER Section */}
                    <div className="bg-green-50 p-4 rounded-lg">
                        <div className="flex justify-between items-center mb-3">
                            <h4 className="text-lg font-semibold text-green-800">NEW BORROWER</h4>
                            <button
                                onClick={() => addNewBorrowerEntry(machine.id)}
                                className="flex items-center gap-1 bg-green-600 text-white px-3 py-1 rounded-lg hover:bg-green-700 text-sm"
                            >
                                <Plus className="w-4 h-4" /> ADD
                            </button>
                        </div>

                        <div className="space-y-2">
                            {(machineNewBorrower || []).map(borrower => (
                                <div key={borrower.id} className="flex gap-2 items-center">
                                    <select
                                        value={borrower.name}
                                        onChange={(e) => updateMachineNewBorrowerName(machine.id, borrower.id, e.target.value)}
                                        className="flex-1 px-3 py-2 border rounded-lg bg-white"
                                    >
                                        <option value="">Select Borrower</option>
                                        {(borrowers || []).map(b => (
                                            <option key={b.id} value={b.name}>
                                                {b.name}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        value={borrower.fuel}
                                        onChange={(e) => updateMachineNewBorrowerFuel(machine.id, borrower.id, e.target.value)}
                                        className="px-3 py-2 border rounded-lg bg-white"
                                    >
                                        <option value="">Fuel</option>
                                        {machine.fuels.map(fuel => (
                                            <option key={fuel} value={fuel}>{fuel}</option>
                                        ))}
                                    </select>
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder="LTR"
                                        value={borrower.liters || ''}
                                        onChange={(e) => updateMachineNewBorrowerLiters(machine.id, borrower.id, e.target.value)}
                                        className="w-20 px-2 py-2 border rounded-lg text-center"
                                        title="Enter Liters"
                                    />
                                    <span className="text-gray-500 text-sm">OR</span>
                                    <div className="flex items-center gap-1">
                                        <span className="text-gray-600">₹</span>
                                        <input
                                            type="number"
                                            step="1"
                                            placeholder="Amount"
                                            value={borrower.amount || ''}
                                            onChange={(e) => updateMachineNewBorrowerAmount(machine.id, borrower.id, e.target.value)}
                                            className="w-24 px-2 py-2 border rounded-lg text-center"
                                            title="Enter Amount (Liters will be calculated)"
                                        />
                                    </div>
                                    <button
                                        onClick={() => saveNewBorrowerEntry(machine.id, borrower.id, borrower)}
                                        disabled={!borrower.name || !borrower.fuel || borrower.liters === 0}
                                        className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm ${borrower.saved
                                            ? 'bg-green-600 text-white'
                                            : 'bg-green-100 border border-green-600 text-green-700 hover:bg-green-200'
                                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                                    >
                                        {borrower.saved ? <Check className="w-4 h-4" /> : null}
                                        {borrower.saved ? 'Saved' : 'Enter'}
                                    </button>
                                    <button
                                        onClick={() => sendBorrowerMessage(machine.id, borrower.id, borrower)}
                                        disabled={!borrower.name || !borrower.fuel || borrower.liters === 0}
                                        className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm ${borrower.sent
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-white border hover:bg-gray-50'
                                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                                    >
                                        {borrower.sent ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                                        {borrower.sent ? 'Sent' : 'Send'}
                                    </button>
                                    <button
                                        onClick={() => removeNewBorrowerEntry(machine.id, borrower.id)}
                                        disabled={machineNewBorrower.length === 1}
                                        className="p-2 hover:bg-red-100 rounded-lg disabled:opacity-50"
                                    >
                                        <Minus className="w-4 h-4 text-red-600" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div className="mt-3 text-right font-bold text-green-800">
                            Total NEW BORROWER: ₹{getMachineNewBorrowerTotal(machine.id).toFixed(2)}
                        </div>
                    </div>

                    {/* Machine Total */}
                    <div className="bg-green-100 p-4 rounded-lg">
                        <div className="text-right text-xl font-bold text-green-800">
                            Machine {machine.id} Total (Fuel Sales + JAMA): ₹{getMachineRevenueTotal(machine.id).toFixed(2)}
                        </div>
                    </div>

                    {/* Cashflow Distribution (Collapsible) */}
                    <div className="border rounded-lg overflow-hidden">
                        <button
                            onClick={() => setCashflowExpanded(!cashflowExpanded)}
                            className="w-full bg-blue-600 text-white p-4 flex justify-between items-center hover:bg-blue-700"
                        >
                            <span className="font-semibold">Machine {machine.id} - CASHFLOW DISTRIBUTION</span>
                            {cashflowExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                        </button>

                        {cashflowExpanded && (
                            <div className="p-4 space-y-4 bg-gray-50">
                                <div className="text-center mb-4">
                                    <div className="text-lg font-bold">Machine Total: ₹{getMachineRevenueTotal(machine.id).toFixed(2)}</div>
                                    <div className="text-sm text-gray-600">(Fuel Sales + JAMA)<br />WHERE THE MONEY GOES:</div>
                                </div>

                                {/* Cash Denominations */}
                                <div>
                                    <h5 className="font-semibold mb-2">CASH DENOMINATIONS</h5>
                                    <div className="grid grid-cols-2 gap-2">
                                        {(data.machineCashDenominations[machine.id] || []).filter(cash => cash.denomination !== 2000).map(cash => (
                                            <div key={cash.denomination} className="flex items-center gap-2">
                                                <span className="w-16">₹{cash.denomination}:</span>
                                                <input
                                                    type="number"
                                                    value={cash.count || ''}
                                                    onChange={(e) => updateMachineCashDenomination(machine.id, cash.denomination, e.target.value)}
                                                    className="w-20 px-2 py-1 border rounded"
                                                    placeholder="0"
                                                />
                                                <span className="text-sm">pcs = ₹{cash.amount.toFixed(2)}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-2 text-right font-bold">Cash Total: ₹{totals.cashTotal.toFixed(2)}</div>
                                </div>

                                {/* Digital Payments */}
                                <div className="bg-purple-50 p-3 rounded">
                                    <h5 className="font-semibold mb-2">DIGITAL PAYMENTS</h5>
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2">
                                            <span className="w-40">(PhonePay + PayTM):</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={machineCashflowDistribution?.digitalPayments?.phonepayPaytm ?? ''}
                                                onChange={(e) => updateCashflowDistribution(machine.id, 'digitalPayments', 'phonepayPaytm', e.target.value)}
                                                className="flex-1 px-3 py-1 border rounded"
                                            />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="w-40">SWIPE:</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={machineCashflowDistribution?.digitalPayments?.swipe ?? ''}
                                                onChange={(e) => updateCashflowDistribution(machine.id, 'digitalPayments', 'swipe', e.target.value)}
                                                className="flex-1 px-3 py-1 border rounded"
                                            />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="w-40 font-medium text-purple-900">Power Card:</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={machineCashflowDistribution?.digitalPayments?.powerCard ?? ''}
                                                onChange={(e) => updateCashflowDistribution(machine.id, 'digitalPayments', 'powerCard', e.target.value)}
                                                className="flex-1 px-3 py-1 border rounded border-purple-300 focus:ring-1 focus:ring-purple-500"
                                                placeholder="0.00"
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-2 text-right font-bold">Digital Total: ₹{totals.digitalTotal.toFixed(2)}</div>
                                </div>

                                {/* BRANCH */}
                                <div className="bg-blue-50 p-3 rounded">
                                    <h5 className="font-semibold mb-2">BRANCH</h5>
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2">
                                            <span className="w-40">SBI:</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={machineCashflowDistribution?.branch?.sbi ?? ''}
                                                onChange={(e) => updateCashflowDistribution(machine.id, 'branch', 'sbi', e.target.value)}
                                                className="flex-1 px-3 py-1 border rounded"
                                            />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="w-40">Mahetre Mahila:</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={machineCashflowDistribution?.branch?.mahetreMahila ?? ''}
                                                onChange={(e) => updateCashflowDistribution(machine.id, 'branch', 'mahetreMahila', e.target.value)}
                                                className="flex-1 px-3 py-1 border rounded"
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-2 text-right font-bold">Branch Total: ₹{totals.branchTotal.toFixed(2)}</div>
                                </div>

                                {/* OTHER DISTRIBUTIONS */}
                                <div className="bg-yellow-50 p-3 rounded">
                                    <h5 className="font-semibold mb-2">OTHER DISTRIBUTIONS</h5>
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2">
                                            <span className="w-40">Expenses:</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={machineCashflowDistribution?.otherDistributions?.expenses ?? ''}
                                                onChange={(e) => updateCashflowDistribution(machine.id, 'otherDistributions', 'expenses', e.target.value)}
                                                className="flex-1 px-3 py-1 border rounded"
                                            />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="w-40">Testing:</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={machineCashflowDistribution?.otherDistributions?.testing ?? ''}
                                                onChange={(e) => updateCashflowDistribution(machine.id, 'otherDistributions', 'testing', e.target.value)}
                                                className="flex-1 px-3 py-1 border rounded"
                                            />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="w-40">Pigmy:</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={machineCashflowDistribution?.otherDistributions?.pigmy ?? ''}
                                                onChange={(e) => updateCashflowDistribution(machine.id, 'otherDistributions', 'pigmy', e.target.value)}
                                                className="flex-1 px-3 py-1 border rounded"
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-2 text-right font-bold">Others Total: ₹{totals.othersTotal.toFixed(2)}</div>
                                </div>

                                {/* Summary */}
                                <div className="bg-gray-200 p-4 rounded space-y-1">
                                    <div className="flex justify-between">
                                        <span>Cash:</span>
                                        <span className="font-bold">₹{totals.cashTotal.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Digital:</span>
                                        <span className="font-bold">₹{totals.digitalTotal.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Branch:</span>
                                        <span className="font-bold">₹{totals.branchTotal.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Others:</span>
                                        <span className="font-bold">₹{totals.othersTotal.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-indigo-700">
                                        <span>Credit Sales (Borrower):</span>
                                        <span className="font-bold">₹{(totals.creditTotal || 0).toFixed(2)}</span>
                                    </div>
                                    <div className="border-t-2 border-gray-400 my-2"></div>
                                    <div className="flex justify-between font-bold">
                                        <span>Total Accounted (Tenders + Credit):</span>
                                        <span>₹{(totals.totalAccounted !== undefined ? totals.totalAccounted : totals.totalDistributed + (totals.creditTotal || 0)).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between font-bold">
                                        <span>Machine Revenue (Fuel + Jama):</span>
                                        <span>₹{getMachineRevenueTotal(machine.id).toFixed(2)}</span>
                                    </div>
                                    <div className="border-t-2 border-gray-400 my-2"></div>
                                    <div className="flex justify-between text-lg font-bold">
                                        <span>
                                            {totals.shortage > 0 ? 'Shortage (Worker owes):' : totals.shortage < 0 ? 'Surplus:' : 'Reconciliation:'}
                                        </span>
                                        <span className={
                                            totals.shortage > 0 ? 'text-red-600' :
                                                totals.shortage < 0 ? 'text-green-600' :
                                                    'text-green-600'
                                        }>
                                            {totals.shortage === 0
                                                ? 'BALANCED ₹0.00'
                                                : totals.shortage > 0
                                                    ? `-₹${totals.shortage.toFixed(2)}`
                                                    : `+₹${Math.abs(totals.shortage).toFixed(2)}`
                                            }
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default DailyData;
