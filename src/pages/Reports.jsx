import React, { useState, useEffect } from 'react';
import { FileText, Calendar, ClipboardList, ChevronRight, ArrowLeft, Download, AlertCircle, Printer } from 'lucide-react';
import * as XLSX from 'xlsx-js-style';
import localStorageService from '../services/localStorage.service';

// Constants matching DailyDataNew.jsx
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

const FUEL_TYPES = ['XP95', 'MS', 'HSD', 'XG'];
const CASH_DENOMINATIONS = [500, 200, 100, 50, 20, 10];

const PROFIT_RATES = {
    XP95: 4.00,
    MS: 3.30,
    HSD: 2.20,
    XG: 2.20
};

// Shift Timings Definition
const SHIFT_TIMINGS = {
    'Shift A': { name: 'Shift A', timing: '8:00 AM to 4:00 PM', timeBadge: '8:00 AM - 4:00 PM' },
    'Shift B': { name: 'Shift B', timing: '4:00 PM to 12:00 AM (Midnight)', timeBadge: '4:00 PM - 12:00 AM' },
    'Shift C': { name: 'Shift C', timing: '12:00 AM (Midnight) to 8:00 AM', timeBadge: '12:00 AM - 8:00 AM' }
};

// Daily Report Component supporting Shift A, Shift B, Shift C and Combined Report
function DailyReport() {
    const [selectedDate, setSelectedDate] = useState(() => {
        const today = new Date();
        return today.toISOString().split('T')[0];
    });
    const [activeTab, setActiveTab] = useState('combined'); // 'combined' | 'Shift A' | 'Shift B' | 'Shift C'
    const [shiftAData, setShiftAData] = useState(null);
    const [shiftBData, setShiftBData] = useState(null);
    const [shiftCData, setShiftCData] = useState(null);
    const [dataLoaded, setDataLoaded] = useState(false);

    // Load data for selected date (Shift A, Shift B, Shift C with legacy fallback)
    const loadData = () => {
        const a = localStorageService.getDailyShiftData(selectedDate, 'Shift A') || localStorageService.getDailyShiftData(selectedDate, 'Day');
        const b = localStorageService.getDailyShiftData(selectedDate, 'Shift B') || localStorageService.getDailyShiftData(selectedDate, 'Night');
        const c = localStorageService.getDailyShiftData(selectedDate, 'Shift C');
        setShiftAData(a);
        setShiftBData(b);
        setShiftCData(c);
        setDataLoaded(true);
    };

    // Auto-load when selected date changes
    useEffect(() => {
        loadData();
    }, [selectedDate]);

    // Check if any data exists
    const hasData = !!(shiftAData || shiftBData || shiftCData);

    // ==================== COMBINED CALCULATIONS ====================
    // Calculate fuel summary data across Shift A, B, and C
    const getFuelSummaryData = () => {
        const summary = [];

        FUEL_TYPES.forEach(fuelType => {
            let shiftASell = 0;
            let shiftBSell = 0;
            let shiftCSell = 0;
            let rate = 0;

            // Shift A sales
            if (shiftAData?.fuelData) {
                shiftAData.fuelData.forEach(entry => {
                    if (entry.dept === fuelType) {
                        shiftASell += entry.sellingLtr || 0;
                        if (!rate && entry.rate) rate = entry.rate;
                    }
                });
            }

            // Shift B sales
            if (shiftBData?.fuelData) {
                shiftBData.fuelData.forEach(entry => {
                    if (entry.dept === fuelType) {
                        shiftBSell += entry.sellingLtr || 0;
                        if (!rate && entry.rate) rate = entry.rate;
                    }
                });
            }

            // Shift C sales
            if (shiftCData?.fuelData) {
                shiftCData.fuelData.forEach(entry => {
                    if (entry.dept === fuelType) {
                        shiftCSell += entry.sellingLtr || 0;
                        if (!rate && entry.rate) rate = entry.rate;
                    }
                });
            }

            const totalSell = shiftASell + shiftBSell + shiftCSell;
            const amount = totalSell * rate;
            const profit = totalSell * (PROFIT_RATES[fuelType] || 0);

            summary.push({
                product: fuelType,
                shiftASell,
                shiftBSell,
                shiftCSell,
                daySell: shiftASell, // backward compatibility
                nightSell: shiftBSell + shiftCSell, // backward compatibility
                totalSell,
                rate,
                amount,
                profit
            });
        });

        return summary;
    };

    // Calculate Grand Total JAMA across all 3 shifts
    const getGrandTotalJama = () => {
        let total = 0;
        const shifts = [shiftAData, shiftBData, shiftCData];

        shifts.forEach(shiftData => {
            if (shiftData?.machineJama) {
                Object.values(shiftData.machineJama).forEach(jamaEntries => {
                    if (Array.isArray(jamaEntries)) {
                        jamaEntries.forEach(entry => {
                            total += parseFloat(entry.amount) || 0;
                        });
                    }
                });
            }
        });

        return total;
    };

    // Calculate combined cash denominations across all 3 shifts
    const getCombinedCashDenominations = () => {
        const combined = {};
        CASH_DENOMINATIONS.forEach(denom => {
            combined[denom] = { count: 0, amount: 0 };
        });

        const processShift = (shiftData) => {
            if (shiftData?.machineCashDenominations) {
                Object.values(shiftData.machineCashDenominations).forEach(denomData => {
                    if (Array.isArray(denomData)) {
                        denomData.forEach(item => {
                            if (combined[item.denomination]) {
                                combined[item.denomination].count += item.count || 0;
                                combined[item.denomination].amount += (item.denomination * (item.count || 0));
                            }
                        });
                    }
                });
            }
        };

        processShift(shiftAData);
        processShift(shiftBData);
        processShift(shiftCData);

        return combined;
    };

    // Calculate combined cashflow distribution across all 3 shifts
    const getCombinedCashflowDistribution = () => {
        const combined = {
            phonepayPaytm: 0,
            swipe: 0,
            powerCard: 0,
            sbi: 0,
            mahetreMahila: 0,
            expenses: 0,
            testing: 0,
            pigmy: 0
        };

        const processShift = (shiftData) => {
            if (shiftData?.machineCashflowDistribution) {
                Object.values(shiftData.machineCashflowDistribution).forEach(dist => {
                    if (dist?.digitalPayments) {
                        combined.phonepayPaytm += parseFloat(dist.digitalPayments.phonepayPaytm) || 0;
                        combined.swipe += parseFloat(dist.digitalPayments.swipe) || 0;
                        combined.powerCard += parseFloat(dist.digitalPayments.powerCard) || 0;
                    }
                    if (dist?.branch) {
                        combined.sbi += parseFloat(dist.branch.sbi) || 0;
                        combined.mahetreMahila += parseFloat(dist.branch.mahetreMahila) || 0;
                    }
                    if (dist?.otherDistributions) {
                        combined.expenses += parseFloat(dist.otherDistributions.expenses) || 0;
                        combined.testing += parseFloat(dist.otherDistributions.testing) || 0;
                        combined.pigmy += parseFloat(dist.otherDistributions.pigmy) || 0;
                    }
                });
            }
        };

        processShift(shiftAData);
        processShift(shiftBData);
        processShift(shiftCData);

        return combined;
    };

    // Calculate machine-wise combined breakdown
    const getCombinedMachineBreakdown = () => {
        return MACHINES.map(machine => {
            let totalLiters = 0;
            let fuelRevenue = 0;
            let jamaTotal = 0;
            let cashTotal = 0;
            let digitalTotal = 0;
            let branchTotal = 0;
            let othersTotal = 0;

            const workerA = shiftAData?.machineEmployees?.[machine.id] || '-';
            const workerB = shiftBData?.machineEmployees?.[machine.id] || '-';
            const workerC = shiftCData?.machineEmployees?.[machine.id] || '-';

            [shiftAData, shiftBData, shiftCData].forEach(shiftData => {
                if (!shiftData) return;
                // Fuel
                const fuels = shiftData.fuelData?.filter(f => f.machine === machine.id) || [];
                fuels.forEach(f => {
                    totalLiters += parseFloat(f.sellingLtr) || 0;
                    fuelRevenue += parseFloat(f.amount) || 0;
                });
                // JAMA
                const jamas = shiftData.machineJama?.[machine.id] || [];
                jamas.forEach(j => { jamaTotal += parseFloat(j.amount) || 0; });
                // Cash
                const cash = shiftData.machineCashDenominations?.[machine.id] || [];
                cash.forEach(c => { cashTotal += parseFloat(c.amount) || 0; });
                // Distributions
                const dist = shiftData.machineCashflowDistribution?.[machine.id] || {};
                if (dist.digitalPayments) {
                    digitalTotal += Object.values(dist.digitalPayments).reduce((s, v) => s + (parseFloat(v) || 0), 0);
                }
                if (dist.branch) {
                    branchTotal += Object.values(dist.branch).reduce((s, v) => s + (parseFloat(v) || 0), 0);
                }
                if (dist.otherDistributions) {
                    othersTotal += Object.values(dist.otherDistributions).reduce((s, v) => s + (parseFloat(v) || 0), 0);
                }
            });

            const totalExpected = fuelRevenue + jamaTotal;
            const totalDistributed = cashTotal + digitalTotal + branchTotal + othersTotal;
            const shortage = totalExpected - totalDistributed;

            return {
                machine: machine.id,
                fuels: machine.fuels.join(', '),
                workerA,
                workerB,
                workerC,
                totalLiters,
                fuelRevenue,
                jamaTotal,
                totalExpected,
                cashTotal,
                digitalTotal,
                branchTotal,
                othersTotal,
                totalDistributed,
                shortage
            };
        });
    };

    // ==================== SINGLE SHIFT CALCULATIONS ====================
    const getSingleShiftData = (shiftName) => {
        if (shiftName === 'Shift A') return shiftAData;
        if (shiftName === 'Shift B') return shiftBData;
        return shiftCData;
    };

    const getSingleShiftFuelSummary = (shiftData) => {
        return FUEL_TYPES.map(fuelType => {
            let sellingLtr = 0;
            let rate = 0;
            let startingReading = 0;
            let closingReading = 0;

            if (shiftData?.fuelData) {
                shiftData.fuelData.forEach(entry => {
                    if (entry.dept === fuelType) {
                        sellingLtr += entry.sellingLtr || 0;
                        startingReading += entry.startingReading || 0;
                        closingReading += entry.closingReading || 0;
                        if (!rate && entry.rate) rate = entry.rate;
                    }
                });
            }

            const amount = sellingLtr * rate;
            const profit = sellingLtr * (PROFIT_RATES[fuelType] || 0);

            return {
                product: fuelType,
                startingReading,
                closingReading,
                sellingLtr,
                rate,
                amount,
                profit
            };
        });
    };

    const getSingleShiftJamaTotal = (shiftData) => {
        let total = 0;
        if (shiftData?.machineJama) {
            Object.values(shiftData.machineJama).forEach(jamaEntries => {
                if (Array.isArray(jamaEntries)) {
                    jamaEntries.forEach(entry => {
                        total += parseFloat(entry.amount) || 0;
                    });
                }
            });
        }
        return total;
    };

    const getSingleShiftCashDenominations = (shiftData) => {
        const combined = {};
        CASH_DENOMINATIONS.forEach(denom => {
            combined[denom] = { count: 0, amount: 0 };
        });

        if (shiftData?.machineCashDenominations) {
            Object.values(shiftData.machineCashDenominations).forEach(denomData => {
                if (Array.isArray(denomData)) {
                    denomData.forEach(item => {
                        if (combined[item.denomination]) {
                            combined[item.denomination].count += item.count || 0;
                            combined[item.denomination].amount += (item.denomination * (item.count || 0));
                        }
                    });
                }
            });
        }
        return combined;
    };

    const getSingleShiftCashflowDistribution = (shiftData) => {
        const dist = {
            phonepayPaytm: 0,
            swipe: 0,
            powerCard: 0,
            sbi: 0,
            mahetreMahila: 0,
            expenses: 0,
            testing: 0,
            pigmy: 0
        };

        if (shiftData?.machineCashflowDistribution) {
            Object.values(shiftData.machineCashflowDistribution).forEach(d => {
                if (d?.digitalPayments) {
                    dist.phonepayPaytm += parseFloat(d.digitalPayments.phonepayPaytm) || 0;
                    dist.swipe += parseFloat(d.digitalPayments.swipe) || 0;
                    dist.powerCard += parseFloat(d.digitalPayments.powerCard) || 0;
                }
                if (d?.branch) {
                    dist.sbi += parseFloat(d.branch.sbi) || 0;
                    dist.mahetreMahila += parseFloat(d.branch.mahetreMahila) || 0;
                }
                if (d?.otherDistributions) {
                    dist.expenses += parseFloat(d.otherDistributions.expenses) || 0;
                    dist.testing += parseFloat(d.otherDistributions.testing) || 0;
                    dist.pigmy += parseFloat(d.otherDistributions.pigmy) || 0;
                }
            });
        }
        return dist;
    };

    const getSingleShiftMachineBreakdown = (shiftData) => {
        return MACHINES.map(machine => {
            const worker = shiftData?.machineEmployees?.[machine.id] || '-';
            const fuels = shiftData?.fuelData?.filter(f => f.machine === machine.id) || [];
            const totalLiters = fuels.reduce((sum, f) => sum + (parseFloat(f.sellingLtr) || 0), 0);
            const fuelRevenue = fuels.reduce((sum, f) => sum + (parseFloat(f.amount) || 0), 0);

            const jamas = shiftData?.machineJama?.[machine.id] || [];
            const jamaTotal = jamas.reduce((sum, j) => sum + (parseFloat(j.amount) || 0), 0);

            const cashList = shiftData?.machineCashDenominations?.[machine.id] || [];
            const cashTotal = cashList.reduce((sum, c) => sum + (parseFloat(c.amount) || 0), 0);

            const dist = shiftData?.machineCashflowDistribution?.[machine.id] || {};
            const digitalTotal = dist.digitalPayments
                ? Object.values(dist.digitalPayments).reduce((s, v) => s + (parseFloat(v) || 0), 0)
                : 0;
            const branchTotal = dist.branch
                ? Object.values(dist.branch).reduce((s, v) => s + (parseFloat(v) || 0), 0)
                : 0;
            const othersTotal = dist.otherDistributions
                ? Object.values(dist.otherDistributions).reduce((s, v) => s + (parseFloat(v) || 0), 0)
                : 0;

            const totalExpected = fuelRevenue + jamaTotal;
            const totalDistributed = cashTotal + digitalTotal + branchTotal + othersTotal;
            const shortage = totalExpected - totalDistributed;

            return {
                machine: machine.id,
                fuels: machine.fuels.join(', '),
                worker,
                totalLiters,
                fuelRevenue,
                jamaTotal,
                totalExpected,
                cashTotal,
                digitalTotal,
                branchTotal,
                othersTotal,
                totalDistributed,
                shortage
            };
        });
    };

    // ==================== EXCEL EXPORTS ====================
    // 1. Download Combined Excel (A + B + C)
    const downloadCombinedExcel = () => {
        if (!hasData) {
            alert('No data available for selected date.');
            return;
        }

        const fuelSummary = getFuelSummaryData();
        const grandTotalJama = getGrandTotalJama();
        const cashDenominations = getCombinedCashDenominations();
        const cashflowDist = getCombinedCashflowDistribution();

        const totalShiftASell = fuelSummary.reduce((sum, f) => sum + f.shiftASell, 0);
        const totalShiftBSell = fuelSummary.reduce((sum, f) => sum + f.shiftBSell, 0);
        const totalShiftCSell = fuelSummary.reduce((sum, f) => sum + f.shiftCSell, 0);
        const totalSell = fuelSummary.reduce((sum, f) => sum + f.totalSell, 0);
        const totalFuelAmount = fuelSummary.reduce((sum, f) => sum + f.amount, 0);
        const totalProfit = fuelSummary.reduce((sum, f) => sum + f.profit, 0);
        const grandTotalAmount = totalFuelAmount + grandTotalJama;

        const cashTotal = Object.values(cashDenominations).reduce((sum, d) => sum + d.amount, 0);
        const digitalTotal = cashflowDist.phonepayPaytm + cashflowDist.swipe + cashflowDist.powerCard;
        const branchTotal = cashflowDist.sbi + cashflowDist.mahetreMahila;
        const othersTotal = cashflowDist.expenses + cashflowDist.testing + cashflowDist.pigmy;
        const totalDistributed = cashTotal + digitalTotal + branchTotal + othersTotal;
        const variance = grandTotalAmount - totalDistributed;

        const dateFormatted = new Date(selectedDate).toLocaleDateString('en-GB').replace(/\//g, '.');

        const excelData = [];
        excelData.push([`SHRIRAM SERVICES CENTER — COMBINED THREE SHIFT DAILY REPORT (A + B + C)`]);
        excelData.push([`DATE: ${dateFormatted}`]);
        excelData.push([]);

        // Product Headers
        excelData.push(['PRODUCT', 'SHIFT A (8AM-4PM) (L)', 'SHIFT B (4PM-12AM) (L)', 'SHIFT C (12AM-8AM) (L)', 'TOTAL SELL (L)', 'RATE (₹/L)', 'AMOUNT (₹)', 'PROFIT (₹)']);

        fuelSummary.forEach(fuel => {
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

        excelData.push(['JAMA', '-', '-', '-', '-', '-', grandTotalJama.toFixed(2), '-']);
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
        excelData.push([]);

        // Cashflow Distribution
        excelData.push(['CASHFLOW DISTRIBUTION (COMBINED A + B + C)']);
        excelData.push(['CASH DENOMINATIONS', 'COUNT', 'AMOUNT']);
        CASH_DENOMINATIONS.forEach(denom => {
            const data = cashDenominations[denom] || { count: 0, amount: 0 };
            excelData.push([`₹${denom} Notes`, `${data.count} pieces`, `₹${data.amount.toFixed(2)}`]);
        });
        excelData.push(['Cash Total', '', `₹${cashTotal.toFixed(2)}`]);
        excelData.push([]);

        excelData.push(['DIGITAL PAYMENTS', '', 'AMOUNT']);
        excelData.push(['PhonePay + PayTM', '', `₹${cashflowDist.phonepayPaytm.toFixed(2)}`]);
        excelData.push(['SWIPE (Card Payments)', '', `₹${cashflowDist.swipe.toFixed(2)}`]);
        excelData.push(['Power Card', '', `₹${cashflowDist.powerCard.toFixed(2)}`]);
        excelData.push(['Digital Total', '', `₹${digitalTotal.toFixed(2)}`]);
        excelData.push([]);

        excelData.push(['BRANCH PAYMENTS', '', 'AMOUNT']);
        excelData.push(['SBI', '', `₹${cashflowDist.sbi.toFixed(2)}`]);
        excelData.push(['Mahetre Mahila', '', `₹${cashflowDist.mahetreMahila.toFixed(2)}`]);
        excelData.push(['Branch Total', '', `₹${branchTotal.toFixed(2)}`]);
        excelData.push([]);

        excelData.push(['OTHER DISTRIBUTIONS', '', 'AMOUNT']);
        excelData.push(['Expenses', '', `₹${cashflowDist.expenses.toFixed(2)}`]);
        excelData.push(['Testing', '', `₹${cashflowDist.testing.toFixed(2)}`]);
        excelData.push(['Pigmy', '', `₹${cashflowDist.pigmy.toFixed(2)}`]);
        excelData.push(['Others Total', '', `₹${othersTotal.toFixed(2)}`]);
        excelData.push([]);

        excelData.push(['SUMMARY RECONCILIATION', '', 'AMOUNT']);
        excelData.push(['Grand Total Revenue (Fuel + JAMA)', '', `₹${grandTotalAmount.toFixed(2)}`]);
        excelData.push(['Total Distributed', '', `₹${totalDistributed.toFixed(2)}`]);
        excelData.push(['Variance / Shortage', '', `₹${variance.toFixed(2)}`]);

        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils.aoa_to_sheet(excelData);
        worksheet['!cols'] = [{ wch: 32 }, { wch: 22 }, { wch: 22 }, { wch: 22 }, { wch: 15 }, { wch: 12 }, { wch: 15 }, { wch: 15 }];
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Combined Report');

        const fileDate = selectedDate.split('-').reverse().join('_');
        XLSX.writeFile(workbook, `${fileDate}_Combined_Three_Shift_Report.xlsx`);
    };

    // 2. Download Single Shift Excel (Shift A, B, or C)
    const downloadSingleShiftExcel = (shiftName) => {
        const shiftData = getSingleShiftData(shiftName);
        if (!shiftData) {
            alert(`No data available for ${shiftName} on ${selectedDate}`);
            return;
        }

        const fuelSummary = getSingleShiftFuelSummary(shiftData);
        const jamaTotal = getSingleShiftJamaTotal(shiftData);
        const cashDenominations = getSingleShiftCashDenominations(shiftData);
        const cashflowDist = getSingleShiftCashflowDistribution(shiftData);
        const machineRows = getSingleShiftMachineBreakdown(shiftData);

        const totalSell = fuelSummary.reduce((sum, f) => sum + f.sellingLtr, 0);
        const totalFuelAmount = fuelSummary.reduce((sum, f) => sum + f.amount, 0);
        const totalProfit = fuelSummary.reduce((sum, f) => sum + f.profit, 0);
        const grandTotalRevenue = totalFuelAmount + jamaTotal;

        const cashTotal = Object.values(cashDenominations).reduce((sum, d) => sum + d.amount, 0);
        const digitalTotal = cashflowDist.phonepayPaytm + cashflowDist.swipe + cashflowDist.powerCard;
        const branchTotal = cashflowDist.sbi + cashflowDist.mahetreMahila;
        const othersTotal = cashflowDist.expenses + cashflowDist.testing + cashflowDist.pigmy;
        const totalDistributed = cashTotal + digitalTotal + branchTotal + othersTotal;
        const variance = grandTotalRevenue - totalDistributed;

        const dateFormatted = new Date(selectedDate).toLocaleDateString('en-GB').replace(/\//g, '.');
        const timing = SHIFT_TIMINGS[shiftName]?.timing || '';

        const excelData = [];
        excelData.push([`SHRIRAM SERVICES CENTER — ${shiftName.toUpperCase()} REPORT`]);
        excelData.push([`DATE: ${dateFormatted} | TIMING: ${timing}`]);
        excelData.push([]);

        // Product Fuel Sales
        excelData.push(['PRODUCT', 'STARTING READING', 'CLOSING READING', 'SOLD (L)', 'RATE (₹/L)', 'AMOUNT (₹)', 'PROFIT (₹)']);
        fuelSummary.forEach(fuel => {
            excelData.push([
                fuel.product,
                fuel.startingReading.toFixed(2),
                fuel.closingReading.toFixed(2),
                fuel.sellingLtr.toFixed(2),
                fuel.rate.toFixed(2),
                fuel.amount.toFixed(2),
                fuel.profit.toFixed(2)
            ]);
        });
        excelData.push(['JAMA (Borrower Returns)', '-', '-', '-', '-', jamaTotal.toFixed(2), '-']);
        excelData.push(['TOTAL', '-', '-', totalSell.toFixed(2), '-', grandTotalRevenue.toFixed(2), totalProfit.toFixed(2)]);
        excelData.push([]);

        // Machine-wise details
        excelData.push(['MACHINE-WISE DATA']);
        excelData.push(['MACHINE', 'ASSIGNED WORKER', 'NOZZLES', 'LITERS', 'FUEL REV (₹)', 'JAMA (₹)', 'TOTAL REV (₹)', 'CASH (₹)', 'DISTRIBUTED (₹)', 'SHORTAGE (₹)']);
        machineRows.forEach(m => {
            excelData.push([
                `Machine ${m.machine}`,
                m.worker,
                m.fuels,
                m.totalLiters.toFixed(2),
                m.fuelRevenue.toFixed(2),
                m.jamaTotal.toFixed(2),
                m.totalExpected.toFixed(2),
                m.cashTotal.toFixed(2),
                m.totalDistributed.toFixed(2),
                m.shortage.toFixed(2)
            ]);
        });
        excelData.push([]);

        // Cashflow
        excelData.push(['CASHFLOW DISTRIBUTION']);
        excelData.push(['CASH DENOMINATIONS', 'COUNT', 'AMOUNT']);
        CASH_DENOMINATIONS.forEach(denom => {
            const data = cashDenominations[denom] || { count: 0, amount: 0 };
            excelData.push([`₹${denom} Notes`, `${data.count} pieces`, `₹${data.amount.toFixed(2)}`]);
        });
        excelData.push(['Cash Total', '', `₹${cashTotal.toFixed(2)}`]);
        excelData.push([]);

        excelData.push(['DIGITAL & OTHER COLLECTIONS', '', 'AMOUNT']);
        excelData.push(['PhonePay + PayTM', '', `₹${cashflowDist.phonepayPaytm.toFixed(2)}`]);
        excelData.push(['SWIPE (Card Payments)', '', `₹${cashflowDist.swipe.toFixed(2)}`]);
        excelData.push(['Power Card', '', `₹${cashflowDist.powerCard.toFixed(2)}`]);
        excelData.push(['SBI Transfer', '', `₹${cashflowDist.sbi.toFixed(2)}`]);
        excelData.push(['Mahetre Mahila', '', `₹${cashflowDist.mahetreMahila.toFixed(2)}`]);
        excelData.push(['Expenses', '', `₹${cashflowDist.expenses.toFixed(2)}`]);
        excelData.push(['Testing', '', `₹${cashflowDist.testing.toFixed(2)}`]);
        excelData.push(['Pigmy', '', `₹${cashflowDist.pigmy.toFixed(2)}`]);
        excelData.push(['Total Distributed', '', `₹${totalDistributed.toFixed(2)}`]);
        excelData.push(['Shift Shortage / Variance', '', `₹${variance.toFixed(2)}`]);

        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils.aoa_to_sheet(excelData);
        worksheet['!cols'] = [{ wch: 25 }, { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 14 }, { wch: 15 }, { wch: 15 }];
        XLSX.utils.book_append_sheet(workbook, worksheet, shiftName);

        const fileDate = selectedDate.split('-').reverse().join('_');
        const cleanName = shiftName.replace(/\s+/g, '_');
        XLSX.writeFile(workbook, `${fileDate}_${cleanName}_Report.xlsx`);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-800 rounded-xl p-6 shadow-lg text-white">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold mb-1">Three-Shift Daily Reporting System</h2>
                        <p className="text-blue-100 text-sm">
                            View individual shift reports for Shift A, B, and C or export the Combined Daily Report (A + B + C)
                        </p>
                    </div>
                    <div className="flex items-center gap-2 bg-blue-900/50 px-3 py-1.5 rounded-lg border border-blue-400/30 text-xs">
                        <span>🕒 Three Shifts:</span>
                        <span className="font-semibold text-amber-200">A (8-4)</span> •
                        <span className="font-semibold text-blue-200">B (4-12)</span> •
                        <span className="font-semibold text-purple-200">C (12-8)</span>
                    </div>
                </div>
            </div>

            {/* Date Selection & Shift Tabs */}
            <div className="bg-white rounded-xl shadow-lg p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <label className="text-gray-700 text-sm font-semibold flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-blue-600" />
                            Report Date:
                        </label>
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-medium"
                        />
                        <button
                            onClick={loadData}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium text-sm shadow-sm"
                        >
                            Refresh
                        </button>
                    </div>

                    {/* Data Status Badges */}
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                        <span className={`px-2.5 py-1 rounded-full font-semibold flex items-center gap-1 ${shiftAData ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
                            Shift A: {shiftAData ? 'Recorded' : 'Empty'}
                        </span>
                        <span className={`px-2.5 py-1 rounded-full font-semibold flex items-center gap-1 ${shiftBData ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
                            Shift B: {shiftBData ? 'Recorded' : 'Empty'}
                        </span>
                        <span className={`px-2.5 py-1 rounded-full font-semibold flex items-center gap-1 ${shiftCData ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
                            Shift C: {shiftCData ? 'Recorded' : 'Empty'}
                        </span>
                    </div>
                </div>

                {/* Report View Selector Tabs */}
                <div className="pt-3 border-t border-gray-100">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        {/* Combined Tab */}
                        <button
                            onClick={() => setActiveTab('combined')}
                            className={`p-3 rounded-xl border text-left transition-all ${activeTab === 'combined'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-300'
                                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                                }`}
                        >
                            <div className="flex items-center justify-between mb-1">
                                <span className="font-bold text-sm flex items-center gap-1.5">
                                    <FileText className="w-4 h-4" />
                                    Combined Report
                                </span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${activeTab === 'combined' ? 'bg-blue-700 text-blue-100' : 'bg-blue-100 text-blue-800'}`}>
                                    A + B + C
                                </span>
                            </div>
                            <p className={`text-xs ${activeTab === 'combined' ? 'text-blue-100' : 'text-gray-500'}`}>
                                All 3 shifts combined totals
                            </p>
                        </button>

                        {/* Shift A Tab */}
                        <button
                            onClick={() => setActiveTab('Shift A')}
                            className={`p-3 rounded-xl border text-left transition-all ${activeTab === 'Shift A'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-300'
                                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                                }`}
                        >
                            <div className="flex items-center justify-between mb-1">
                                <span className="font-bold text-sm">
                                    Shift A Report
                                </span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${activeTab === 'Shift A' ? 'bg-blue-700 text-blue-100' : 'bg-amber-100 text-amber-800'}`}>
                                    8AM - 4PM
                                </span>
                            </div>
                            <p className={`text-xs ${activeTab === 'Shift A' ? 'text-blue-100' : 'text-gray-500'}`}>
                                Morning shift records
                            </p>
                        </button>

                        {/* Shift B Tab */}
                        <button
                            onClick={() => setActiveTab('Shift B')}
                            className={`p-3 rounded-xl border text-left transition-all ${activeTab === 'Shift B'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-300'
                                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                                }`}
                        >
                            <div className="flex items-center justify-between mb-1">
                                <span className="font-bold text-sm">
                                    Shift B Report
                                </span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${activeTab === 'Shift B' ? 'bg-blue-700 text-blue-100' : 'bg-indigo-100 text-indigo-800'}`}>
                                    4PM - 12AM
                                </span>
                            </div>
                            <p className={`text-xs ${activeTab === 'Shift B' ? 'text-blue-100' : 'text-gray-500'}`}>
                                Evening shift records
                            </p>
                        </button>

                        {/* Shift C Tab */}
                        <button
                            onClick={() => setActiveTab('Shift C')}
                            className={`p-3 rounded-xl border text-left transition-all ${activeTab === 'Shift C'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-300'
                                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                                }`}
                        >
                            <div className="flex items-center justify-between mb-1">
                                <span className="font-bold text-sm">
                                    Shift C Report
                                </span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${activeTab === 'Shift C' ? 'bg-blue-700 text-blue-100' : 'bg-purple-100 text-purple-800'}`}>
                                    12AM - 8AM
                                </span>
                            </div>
                            <p className={`text-xs ${activeTab === 'Shift C' ? 'text-blue-100' : 'text-gray-500'}`}>
                                Night shift records
                            </p>
                        </button>
                    </div>
                </div>
            </div>

            {/* No Data Notice */}
            {dataLoaded && !hasData && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-5 text-center">
                    <AlertCircle className="w-8 h-8 text-yellow-600 mx-auto mb-2" />
                    <h3 className="text-base font-bold text-yellow-800">No shift data recorded for {new Date(selectedDate).toLocaleDateString('en-GB')}</h3>
                    <p className="text-sm text-yellow-700 mt-1">
                        Go to the <strong>Daily Data</strong> section to record meter readings, cash collections, and distributions for Shift A, Shift B, or Shift C.
                    </p>
                </div>
            )}

            {/* ==================== VIEW 1: COMBINED DAILY REPORT (A + B + C) ==================== */}
            {dataLoaded && hasData && activeTab === 'combined' && (() => {
                const fuelSummary = getFuelSummaryData();
                const grandTotalJama = getGrandTotalJama();
                const cashDenominations = getCombinedCashDenominations();
                const cashflowDist = getCombinedCashflowDistribution();
                const machineRows = getCombinedMachineBreakdown();

                const totalShiftASell = fuelSummary.reduce((sum, f) => sum + f.shiftASell, 0);
                const totalShiftBSell = fuelSummary.reduce((sum, f) => sum + f.shiftBSell, 0);
                const totalShiftCSell = fuelSummary.reduce((sum, f) => sum + f.shiftCSell, 0);
                const totalSell = fuelSummary.reduce((sum, f) => sum + f.totalSell, 0);
                const totalFuelAmount = fuelSummary.reduce((sum, f) => sum + f.amount, 0);
                const totalProfit = fuelSummary.reduce((sum, f) => sum + f.profit, 0);
                const grandTotalRevenue = totalFuelAmount + grandTotalJama;

                const cashTotal = Object.values(cashDenominations).reduce((sum, d) => sum + d.amount, 0);
                const digitalTotal = cashflowDist.phonepayPaytm + cashflowDist.swipe + cashflowDist.powerCard;
                const branchTotal = cashflowDist.sbi + cashflowDist.mahetreMahila;
                const othersTotal = cashflowDist.expenses + cashflowDist.testing + cashflowDist.pigmy;
                const totalDistributed = cashTotal + digitalTotal + branchTotal + othersTotal;
                const variance = grandTotalRevenue - totalDistributed;

                return (
                    <div className="space-y-6">
                        {/* Title Bar & Actions */}
                        <div className="bg-white rounded-xl shadow-lg p-5 flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-xl font-bold text-gray-800">Combined Daily Report (Shift A + B + C)</h3>
                                    <span className="bg-blue-100 text-blue-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
                                        All 3 Shifts
                                    </span>
                                </div>
                                <p className="text-xs text-gray-500 mt-1">
                                    Date: <span className="font-semibold text-gray-700">{new Date(selectedDate).toLocaleDateString('en-GB')}</span> • Combined metrics from Shift A (8AM-4PM), Shift B (4PM-12AM), and Shift C (12AM-8AM)
                                </p>
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    onClick={downloadCombinedExcel}
                                    className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-medium text-sm shadow"
                                >
                                    <Download className="w-4 h-4" />
                                    Download Combined Excel
                                </button>
                                <button
                                    onClick={() => window.print()}
                                    className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium text-sm shadow"
                                >
                                    <Printer className="w-4 h-4" />
                                    Print
                                </button>
                            </div>
                        </div>

                        {/* Top KPI Cards */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
                                <span className="text-xs text-gray-500 uppercase font-semibold block">Total Revenue</span>
                                <span className="text-xl font-bold text-green-600 mt-1 block">
                                    ₹{grandTotalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </span>
                                <span className="text-[11px] text-gray-400">Fuel Sales + JAMA Returns</span>
                            </div>
                            <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
                                <span className="text-xs text-gray-500 uppercase font-semibold block">Total Fuel Sold</span>
                                <span className="text-xl font-bold text-blue-600 mt-1 block">
                                    {totalSell.toFixed(2)} L
                                </span>
                                <span className="text-[11px] text-gray-400">Across A ({totalShiftASell.toFixed(0)}L) + B ({totalShiftBSell.toFixed(0)}L) + C ({totalShiftCSell.toFixed(0)}L)</span>
                            </div>
                            <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
                                <span className="text-xs text-gray-500 uppercase font-semibold block">Total Distributed</span>
                                <span className="text-xl font-bold text-purple-600 mt-1 block">
                                    ₹{totalDistributed.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </span>
                                <span className="text-[11px] text-gray-400">Cash + Digital + Bank + Expenses</span>
                            </div>
                            <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
                                <span className="text-xs text-gray-500 uppercase font-semibold block">Daily Variance / Shortage</span>
                                <span className={`text-xl font-bold mt-1 block ${Math.abs(variance) < 0.01 ? 'text-green-600' : variance > 0 ? 'text-rose-600' : 'text-blue-600'}`}>
                                    {Math.abs(variance) < 0.01 ? '₹0.00 (Balanced)' : variance > 0 ? `-₹${variance.toFixed(2)} (Shortage)` : `+₹${Math.abs(variance).toFixed(2)} (Excess)`}
                                </span>
                                <span className="text-[11px] text-gray-400">Revenue minus Collections</span>
                            </div>
                        </div>

                        {/* Combined Product Sales Table */}
                        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                            <div className="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                                <h4 className="font-bold text-gray-800 text-base">Fuel Product Sales (Three Shifts Combined)</h4>
                                <span className="text-xs text-gray-500 font-medium">Shift A: 8AM-4PM | Shift B: 4PM-12AM | Shift C: 12AM-8AM</span>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="bg-blue-50/70 border-b border-gray-200 text-xs text-gray-600 uppercase">
                                            <th className="px-4 py-3 text-left font-semibold">Product</th>
                                            <th className="px-3 py-3 text-right font-semibold">Shift A (L)<br /><span className="text-[10px] text-gray-400 font-normal">8AM - 4PM</span></th>
                                            <th className="px-3 py-3 text-right font-semibold">Shift B (L)<br /><span className="text-[10px] text-gray-400 font-normal">4PM - 12AM</span></th>
                                            <th className="px-3 py-3 text-right font-semibold">Shift C (L)<br /><span className="text-[10px] text-gray-400 font-normal">12AM - 8AM</span></th>
                                            <th className="px-4 py-3 text-right font-semibold">Total Sell (L)</th>
                                            <th className="px-3 py-3 text-right font-semibold">Rate (₹/L)</th>
                                            <th className="px-4 py-3 text-right font-semibold">Amount (₹)</th>
                                            <th className="px-4 py-3 text-right font-semibold">Profit (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {fuelSummary.map(row => (
                                            <tr key={row.product} className="hover:bg-gray-50">
                                                <td className="px-4 py-3 font-bold text-gray-900">{row.product}</td>
                                                <td className="px-3 py-3 text-right text-gray-700">{row.shiftASell.toFixed(2)}</td>
                                                <td className="px-3 py-3 text-right text-gray-700">{row.shiftBSell.toFixed(2)}</td>
                                                <td className="px-3 py-3 text-right text-gray-700">{row.shiftCSell.toFixed(2)}</td>
                                                <td className="px-4 py-3 text-right font-bold text-blue-600">{row.totalSell.toFixed(2)}</td>
                                                <td className="px-3 py-3 text-right text-gray-600">₹{row.rate.toFixed(2)}</td>
                                                <td className="px-4 py-3 text-right font-bold text-green-600">₹{row.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                                <td className="px-4 py-3 text-right font-medium text-purple-600">₹{row.profit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            </tr>
                                        ))}
                                        <tr className="bg-yellow-50 font-semibold">
                                            <td className="px-4 py-3 font-bold text-gray-800">JAMA (Borrower Returns)</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-4 py-3 text-right text-gray-400">-</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-4 py-3 text-right font-bold text-green-700">₹{grandTotalJama.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="px-4 py-3 text-right text-gray-400">-</td>
                                        </tr>
                                        <tr className="bg-gray-100 font-bold text-base">
                                            <td className="px-4 py-3 text-gray-900">TOTAL (A + B + C)</td>
                                            <td className="px-3 py-3 text-right text-gray-900">{totalShiftASell.toFixed(2)}</td>
                                            <td className="px-3 py-3 text-right text-gray-900">{totalShiftBSell.toFixed(2)}</td>
                                            <td className="px-3 py-3 text-right text-gray-900">{totalShiftCSell.toFixed(2)}</td>
                                            <td className="px-4 py-3 text-right text-blue-700">{totalSell.toFixed(2)} L</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-4 py-3 text-right text-green-700">₹{grandTotalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="px-4 py-3 text-right text-purple-700">₹{totalProfit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Machine-Wise Combined Audit */}
                        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                            <div className="p-4 bg-gray-50 border-b border-gray-200">
                                <h4 className="font-bold text-gray-800 text-base">Machine-Wise Performance & Shortage Audit (A to H)</h4>
                                <p className="text-xs text-gray-500 mt-0.5">Assigned workers across shifts, combined fuel sales, and reconciliation for each machine</p>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="bg-gray-100/70 border-b border-gray-200 uppercase font-semibold text-gray-600">
                                            <th className="px-3 py-2.5 text-left">Machine</th>
                                            <th className="px-3 py-2.5 text-left">Worker A (8-4)</th>
                                            <th className="px-3 py-2.5 text-left">Worker B (4-12)</th>
                                            <th className="px-3 py-2.5 text-left">Worker C (12-8)</th>
                                            <th className="px-3 py-2.5 text-right">Total Liters</th>
                                            <th className="px-3 py-2.5 text-right">Revenue (₹)</th>
                                            <th className="px-3 py-2.5 text-right">JAMA (₹)</th>
                                            <th className="px-3 py-2.5 text-right font-bold text-gray-800">Total Expected (₹)</th>
                                            <th className="px-3 py-2.5 text-right">Distributed (₹)</th>
                                            <th className="px-3 py-2.5 text-right">Shortage (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {machineRows.map(m => (
                                            <tr key={m.machine} className="hover:bg-gray-50">
                                                <td className="px-3 py-2 font-bold text-gray-900">M-{m.machine} <span className="text-[10px] text-gray-500 font-normal">({m.fuels})</span></td>
                                                <td className="px-3 py-2 text-gray-700">{m.workerA}</td>
                                                <td className="px-3 py-2 text-gray-700">{m.workerB}</td>
                                                <td className="px-3 py-2 text-gray-700">{m.workerC}</td>
                                                <td className="px-3 py-2 text-right font-medium">{m.totalLiters.toFixed(2)}</td>
                                                <td className="px-3 py-2 text-right">₹{m.fuelRevenue.toFixed(2)}</td>
                                                <td className="px-3 py-2 text-right">₹{m.jamaTotal.toFixed(2)}</td>
                                                <td className="px-3 py-2 text-right font-bold text-gray-900">₹{m.totalExpected.toFixed(2)}</td>
                                                <td className="px-3 py-2 text-right font-medium text-purple-700">₹{m.totalDistributed.toFixed(2)}</td>
                                                <td className={`px-3 py-2 text-right font-bold ${Math.abs(m.shortage) < 0.01 ? 'text-green-600' : m.shortage > 0 ? 'text-rose-600' : 'text-blue-600'}`}>
                                                    {Math.abs(m.shortage) < 0.01 ? '₹0.00' : m.shortage > 0 ? `-₹${m.shortage.toFixed(2)}` : `+₹${Math.abs(m.shortage).toFixed(2)}`}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Combined Cashflow Distribution Breakdown */}
                        <div className="bg-white rounded-xl shadow-lg p-6 space-y-6">
                            <h4 className="font-bold text-gray-800 text-lg border-b border-gray-100 pb-3">
                                Combined Cashflow Distribution (Shift A + Shift B + Shift C)
                            </h4>

                            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                                {/* Cash Denominations */}
                                <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-100">
                                    <h5 className="font-bold text-emerald-900 mb-3 text-xs tracking-wider uppercase">Cash Denominations</h5>
                                    <div className="space-y-1.5 text-xs">
                                        {CASH_DENOMINATIONS.map(denom => {
                                            const item = cashDenominations[denom] || { count: 0, amount: 0 };
                                            return (
                                                <div key={denom} className="flex justify-between items-center py-0.5">
                                                    <span className="text-gray-600">₹{denom} Notes ({item.count} pcs)</span>
                                                    <span className="font-semibold text-gray-900">₹{item.amount.toFixed(2)}</span>
                                                </div>
                                            );
                                        })}
                                        <div className="border-t border-emerald-200 pt-2 flex justify-between font-bold text-emerald-900 text-sm">
                                            <span>Cash Total:</span>
                                            <span>₹{cashTotal.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Digital Payments */}
                                <div className="bg-purple-50/70 p-4 rounded-xl border border-purple-100">
                                    <h5 className="font-bold text-purple-900 mb-3 text-xs tracking-wider uppercase">Digital Payments</h5>
                                    <div className="space-y-2 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">PhonePay + PayTM:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.phonepayPaytm.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">SWIPE (Cards):</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.swipe.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Power Card:</span>
                                            <span className="font-semibold text-purple-700">₹{cashflowDist.powerCard.toFixed(2)}</span>
                                        </div>
                                        <div className="border-t border-purple-200 pt-2 flex justify-between font-bold text-purple-900 text-sm">
                                            <span>Digital Total:</span>
                                            <span>₹{digitalTotal.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Branch Payments */}
                                <div className="bg-blue-50/70 p-4 rounded-xl border border-blue-100">
                                    <h5 className="font-bold text-blue-900 mb-3 text-xs tracking-wider uppercase">Branch Payments</h5>
                                    <div className="space-y-2 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">SBI Transfer:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.sbi.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Mahetre Mahila:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.mahetreMahila.toFixed(2)}</span>
                                        </div>
                                        <div className="border-t border-blue-200 pt-2 flex justify-between font-bold text-blue-900 text-sm">
                                            <span>Branch Total:</span>
                                            <span>₹{branchTotal.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Other Distributions */}
                                <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-100">
                                    <h5 className="font-bold text-amber-900 mb-3 text-xs tracking-wider uppercase">Other Distributions</h5>
                                    <div className="space-y-2 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Expenses:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.expenses.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Testing:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.testing.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Pigmy:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.pigmy.toFixed(2)}</span>
                                        </div>
                                        <div className="border-t border-amber-200 pt-2 flex justify-between font-bold text-amber-900 text-sm">
                                            <span>Others Total:</span>
                                            <span>₹{othersTotal.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Reconciliation Summary Bar */}
                            <div className={`p-4 rounded-xl flex flex-wrap items-center justify-between gap-4 border ${Math.abs(variance) < 0.01 ? 'bg-green-50 border-green-200' : variance > 0 ? 'bg-rose-50 border-rose-200' : 'bg-blue-50 border-blue-200'}`}>
                                <div className="flex flex-wrap items-center gap-6">
                                    <div>
                                        <span className="text-xs text-gray-500 uppercase block font-semibold">Total Revenue (Fuel + JAMA)</span>
                                        <span className="text-lg font-bold text-gray-900">₹{grandTotalRevenue.toFixed(2)}</span>
                                    </div>
                                    <div>
                                        <span className="text-xs text-gray-500 uppercase block font-semibold">Total Collections Distributed</span>
                                        <span className="text-lg font-bold text-gray-900">₹{totalDistributed.toFixed(2)}</span>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className="text-xs uppercase block font-semibold text-gray-600">
                                        {Math.abs(variance) < 0.01 ? 'Reconciliation Status: Balanced' : variance > 0 ? 'Reconciliation Status: Shortage' : 'Reconciliation Status: Excess'}
                                    </span>
                                    <span className={`text-xl font-extrabold ${Math.abs(variance) < 0.01 ? 'text-green-700' : variance > 0 ? 'text-rose-600' : 'text-blue-600'}`}>
                                        {Math.abs(variance) < 0.01 ? '₹0.00 (Balanced)' : variance > 0 ? `-₹${variance.toFixed(2)}` : `+₹${Math.abs(variance).toFixed(2)}`}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ==================== VIEW 2: INDIVIDUAL SHIFT REPORT (Shift A, Shift B, or Shift C) ==================== */}
            {dataLoaded && activeTab !== 'combined' && (() => {
                const shiftName = activeTab;
                const shiftData = getSingleShiftData(shiftName);
                const shiftConfig = SHIFT_TIMINGS[shiftName] || { name: shiftName, timing: '', timeBadge: '', icon: '⏱️' };

                if (!shiftData) {
                    return (
                        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-8 text-center">
                            <span className="text-3xl block mb-2">{shiftConfig.icon}</span>
                            <h3 className="text-lg font-bold text-yellow-800">No data found for {shiftName} on {new Date(selectedDate).toLocaleDateString('en-GB')}</h3>
                            <p className="text-xs text-yellow-700 mt-1">
                                Shift Timings: <span className="font-semibold">{shiftConfig.timing}</span>
                            </p>
                            <p className="text-xs text-yellow-600 mt-2">
                                Please open the <strong>Daily Data</strong> tab and enter data for {shiftName}.
                            </p>
                        </div>
                    );
                }

                const fuelSummary = getSingleShiftFuelSummary(shiftData);
                const jamaTotal = getSingleShiftJamaTotal(shiftData);
                const cashDenominations = getSingleShiftCashDenominations(shiftData);
                const cashflowDist = getSingleShiftCashflowDistribution(shiftData);
                const machineRows = getSingleShiftMachineBreakdown(shiftData);

                const totalSell = fuelSummary.reduce((sum, f) => sum + f.sellingLtr, 0);
                const totalFuelAmount = fuelSummary.reduce((sum, f) => sum + f.amount, 0);
                const totalProfit = fuelSummary.reduce((sum, f) => sum + f.profit, 0);
                const grandTotalRevenue = totalFuelAmount + jamaTotal;

                const cashTotal = Object.values(cashDenominations).reduce((sum, d) => sum + d.amount, 0);
                const digitalTotal = cashflowDist.phonepayPaytm + cashflowDist.swipe + cashflowDist.powerCard;
                const branchTotal = cashflowDist.sbi + cashflowDist.mahetreMahila;
                const othersTotal = cashflowDist.expenses + cashflowDist.testing + cashflowDist.pigmy;
                const totalDistributed = cashTotal + digitalTotal + branchTotal + othersTotal;
                const variance = grandTotalRevenue - totalDistributed;

                return (
                    <div className="space-y-6">
                        {/* Title Bar & Actions */}
                        <div className="bg-white rounded-xl shadow-lg p-5 flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                        <span>{shiftConfig.icon}</span>
                                        {shiftName} Report
                                    </h3>
                                    <span className="bg-blue-100 text-blue-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
                                        {shiftConfig.timeBadge}
                                    </span>
                                </div>
                                <p className="text-xs text-gray-500 mt-1">
                                    Timings: <span className="font-semibold text-gray-700">{shiftConfig.timing}</span> • Date: <span className="font-semibold text-gray-700">{new Date(selectedDate).toLocaleDateString('en-GB')}</span>
                                </p>
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => downloadSingleShiftExcel(shiftName)}
                                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-medium text-sm shadow"
                                >
                                    <Download className="w-4 h-4" />
                                    Download {shiftName} Excel
                                </button>
                                <button
                                    onClick={() => window.print()}
                                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium text-sm shadow"
                                >
                                    <Printer className="w-4 h-4" />
                                    Print
                                </button>
                            </div>
                        </div>

                        {/* Top KPI Cards for this shift */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
                                <span className="text-xs text-gray-500 uppercase font-semibold block">{shiftName} Revenue</span>
                                <span className="text-xl font-bold text-green-600 mt-1 block">
                                    ₹{grandTotalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </span>
                                <span className="text-[11px] text-gray-400">Fuel Sales + JAMA</span>
                            </div>
                            <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
                                <span className="text-xs text-gray-500 uppercase font-semibold block">{shiftName} Fuel Sold</span>
                                <span className="text-xl font-bold text-blue-600 mt-1 block">
                                    {totalSell.toFixed(2)} L
                                </span>
                                <span className="text-[11px] text-gray-400">Recorded during {shiftConfig.timeBadge}</span>
                            </div>
                            <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
                                <span className="text-xs text-gray-500 uppercase font-semibold block">{shiftName} Distributed</span>
                                <span className="text-xl font-bold text-purple-600 mt-1 block">
                                    ₹{totalDistributed.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </span>
                                <span className="text-[11px] text-gray-400">Collections + Expenses</span>
                            </div>
                            <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
                                <span className="text-xs text-gray-500 uppercase font-semibold block">{shiftName} Shortage</span>
                                <span className={`text-xl font-bold mt-1 block ${Math.abs(variance) < 0.01 ? 'text-green-600' : variance > 0 ? 'text-rose-600' : 'text-blue-600'}`}>
                                    {Math.abs(variance) < 0.01 ? '₹0.00 (Balanced)' : variance > 0 ? `-₹${variance.toFixed(2)}` : `+₹${Math.abs(variance).toFixed(2)}`}
                                </span>
                                <span className="text-[11px] text-gray-400">{variance > 0 ? 'Shortage cut applied' : 'Balanced'}</span>
                            </div>
                        </div>

                        {/* Shift Fuel Sales Table */}
                        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                            <div className="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                                <h4 className="font-bold text-gray-800 text-base">{shiftName} Fuel Sales Details</h4>
                                <span className="text-xs text-gray-500">{shiftConfig.timing}</span>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="bg-blue-50/70 border-b border-gray-200 text-xs text-gray-600 uppercase">
                                            <th className="px-4 py-3 text-left font-semibold">Product</th>
                                            <th className="px-3 py-3 text-right font-semibold">Opening (L)</th>
                                            <th className="px-3 py-3 text-right font-semibold">Closing (L)</th>
                                            <th className="px-3 py-3 text-right font-semibold">Sold (L)</th>
                                            <th className="px-3 py-3 text-right font-semibold">Rate (₹/L)</th>
                                            <th className="px-4 py-3 text-right font-semibold">Amount (₹)</th>
                                            <th className="px-4 py-3 text-right font-semibold">Profit (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {fuelSummary.map(row => (
                                            <tr key={row.product} className="hover:bg-gray-50">
                                                <td className="px-4 py-3 font-bold text-gray-900">{row.product}</td>
                                                <td className="px-3 py-3 text-right text-gray-600">{row.startingReading.toFixed(2)}</td>
                                                <td className="px-3 py-3 text-right text-gray-600">{row.closingReading.toFixed(2)}</td>
                                                <td className="px-3 py-3 text-right font-bold text-blue-600">{row.sellingLtr.toFixed(2)}</td>
                                                <td className="px-3 py-3 text-right text-gray-600">₹{row.rate.toFixed(2)}</td>
                                                <td className="px-4 py-3 text-right font-bold text-green-600">₹{row.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                                <td className="px-4 py-3 text-right font-medium text-purple-600">₹{row.profit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            </tr>
                                        ))}
                                        <tr className="bg-yellow-50 font-semibold">
                                            <td className="px-4 py-3 font-bold text-gray-800">JAMA (Borrower Returns)</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-4 py-3 text-right font-bold text-green-700">₹{jamaTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="px-4 py-3 text-right text-gray-400">-</td>
                                        </tr>
                                        <tr className="bg-gray-100 font-bold text-base">
                                            <td className="px-4 py-3 text-gray-900">TOTAL ({shiftName})</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-3 py-3 text-right text-blue-700">{totalSell.toFixed(2)} L</td>
                                            <td className="px-3 py-3 text-right text-gray-400">-</td>
                                            <td className="px-4 py-3 text-right text-green-700">₹{grandTotalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="px-4 py-3 text-right text-purple-700">₹{totalProfit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Shift Machine-Wise Details */}
                        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                            <div className="p-4 bg-gray-50 border-b border-gray-200">
                                <h4 className="font-bold text-gray-800 text-base">{shiftName} Machine Performance & Worker Audit</h4>
                                <p className="text-xs text-gray-500 mt-0.5">Assigned workers, fuel revenues, and cash distributed for each machine during {shiftConfig.timeBadge}</p>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="bg-gray-100/70 border-b border-gray-200 uppercase font-semibold text-gray-600">
                                            <th className="px-3 py-2.5 text-left">Machine</th>
                                            <th className="px-3 py-2.5 text-left">Worker Assigned</th>
                                            <th className="px-3 py-2.5 text-right">Liters Sold</th>
                                            <th className="px-3 py-2.5 text-right">Fuel Revenue (₹)</th>
                                            <th className="px-3 py-2.5 text-right">JAMA (₹)</th>
                                            <th className="px-3 py-2.5 text-right font-bold text-gray-800">Total Expected (₹)</th>
                                            <th className="px-3 py-2.5 text-right">Cash (₹)</th>
                                            <th className="px-3 py-2.5 text-right">Digital (₹)</th>
                                            <th className="px-3 py-2.5 text-right">Total Dist. (₹)</th>
                                            <th className="px-3 py-2.5 text-right">Shortage (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {machineRows.map(m => (
                                            <tr key={m.machine} className="hover:bg-gray-50">
                                                <td className="px-3 py-2 font-bold text-gray-900">Machine {m.machine}</td>
                                                <td className="px-3 py-2 font-semibold text-blue-700">{m.worker}</td>
                                                <td className="px-3 py-2 text-right">{m.totalLiters.toFixed(2)}</td>
                                                <td className="px-3 py-2 text-right">₹{m.fuelRevenue.toFixed(2)}</td>
                                                <td className="px-3 py-2 text-right">₹{m.jamaTotal.toFixed(2)}</td>
                                                <td className="px-3 py-2 text-right font-bold text-gray-900">₹{m.totalExpected.toFixed(2)}</td>
                                                <td className="px-3 py-2 text-right">₹{m.cashTotal.toFixed(2)}</td>
                                                <td className="px-3 py-2 text-right">₹{m.digitalTotal.toFixed(2)}</td>
                                                <td className="px-3 py-2 text-right font-medium text-purple-700">₹{m.totalDistributed.toFixed(2)}</td>
                                                <td className={`px-3 py-2 text-right font-bold ${Math.abs(m.shortage) < 0.01 ? 'text-green-600' : m.shortage > 0 ? 'text-rose-600' : 'text-blue-600'}`}>
                                                    {Math.abs(m.shortage) < 0.01 ? '₹0.00' : m.shortage > 0 ? `-₹${m.shortage.toFixed(2)}` : `+₹${Math.abs(m.shortage).toFixed(2)}`}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Shift Cashflow Distribution */}
                        <div className="bg-white rounded-xl shadow-lg p-6 space-y-6">
                            <h4 className="font-bold text-gray-800 text-lg border-b border-gray-100 pb-3">
                                {shiftName} Cashflow Distribution
                            </h4>

                            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                                {/* Cash Denominations */}
                                <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-100">
                                    <h5 className="font-bold text-emerald-900 mb-3 text-xs tracking-wider uppercase">Cash Denominations</h5>
                                    <div className="space-y-1.5 text-xs">
                                        {CASH_DENOMINATIONS.map(denom => {
                                            const item = cashDenominations[denom] || { count: 0, amount: 0 };
                                            return (
                                                <div key={denom} className="flex justify-between items-center py-0.5">
                                                    <span className="text-gray-600">₹{denom} Notes ({item.count} pcs)</span>
                                                    <span className="font-semibold text-gray-900">₹{item.amount.toFixed(2)}</span>
                                                </div>
                                            );
                                        })}
                                        <div className="border-t border-emerald-200 pt-2 flex justify-between font-bold text-emerald-900 text-sm">
                                            <span>Cash Total:</span>
                                            <span>₹{cashTotal.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Digital Payments */}
                                <div className="bg-purple-50/70 p-4 rounded-xl border border-purple-100">
                                    <h5 className="font-bold text-purple-900 mb-3 text-xs tracking-wider uppercase">Digital Payments</h5>
                                    <div className="space-y-2 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">PhonePay + PayTM:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.phonepayPaytm.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">SWIPE (Cards):</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.swipe.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Power Card:</span>
                                            <span className="font-semibold text-purple-700">₹{cashflowDist.powerCard.toFixed(2)}</span>
                                        </div>
                                        <div className="border-t border-purple-200 pt-2 flex justify-between font-bold text-purple-900 text-sm">
                                            <span>Digital Total:</span>
                                            <span>₹{digitalTotal.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Branch Payments */}
                                <div className="bg-blue-50/70 p-4 rounded-xl border border-blue-100">
                                    <h5 className="font-bold text-blue-900 mb-3 text-xs tracking-wider uppercase">Branch Payments</h5>
                                    <div className="space-y-2 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">SBI Transfer:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.sbi.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Mahetre Mahila:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.mahetreMahila.toFixed(2)}</span>
                                        </div>
                                        <div className="border-t border-blue-200 pt-2 flex justify-between font-bold text-blue-900 text-sm">
                                            <span>Branch Total:</span>
                                            <span>₹{branchTotal.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Other Distributions */}
                                <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-100">
                                    <h5 className="font-bold text-amber-900 mb-3 text-xs tracking-wider uppercase">Other Distributions</h5>
                                    <div className="space-y-2 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Expenses:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.expenses.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Testing:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.testing.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Pigmy:</span>
                                            <span className="font-semibold text-gray-900">₹{cashflowDist.pigmy.toFixed(2)}</span>
                                        </div>
                                        <div className="border-t border-amber-200 pt-2 flex justify-between font-bold text-amber-900 text-sm">
                                            <span>Others Total:</span>
                                            <span>₹{othersTotal.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Reconciliation Bar for Shift */}
                            <div className={`p-4 rounded-xl flex flex-wrap items-center justify-between gap-4 border ${Math.abs(variance) < 0.01 ? 'bg-green-50 border-green-200' : variance > 0 ? 'bg-rose-50 border-rose-200' : 'bg-blue-50 border-blue-200'}`}>
                                <div className="flex flex-wrap items-center gap-6">
                                    <div>
                                        <span className="text-xs text-gray-500 uppercase block font-semibold">{shiftName} Expected Revenue</span>
                                        <span className="text-lg font-bold text-gray-900">₹{grandTotalRevenue.toFixed(2)}</span>
                                    </div>
                                    <div>
                                        <span className="text-xs text-gray-500 uppercase block font-semibold">{shiftName} Collections Distributed</span>
                                        <span className="text-lg font-bold text-gray-900">₹{totalDistributed.toFixed(2)}</span>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className="text-xs uppercase block font-semibold text-gray-600">
                                        {Math.abs(variance) < 0.01 ? 'Shift Balance: Settled' : variance > 0 ? 'Shift Shortage (Missing)' : 'Shift Excess'}
                                    </span>
                                    <span className={`text-xl font-extrabold ${Math.abs(variance) < 0.01 ? 'text-green-700' : variance > 0 ? 'text-rose-600' : 'text-blue-600'}`}>
                                        {Math.abs(variance) < 0.01 ? '₹0.00 (Settled)' : variance > 0 ? `-₹${variance.toFixed(2)}` : `+₹${Math.abs(variance).toFixed(2)}`}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 no-print">
                <h3 className="font-semibold text-blue-800 mb-2">Three Shift System Guide:</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1.5 text-sm text-blue-700">
                    <p>• <strong>Shift A:</strong> 8:00 AM to 4:00 PM (Morning)</p>
                    <p>• <strong>Shift B:</strong> 4:00 PM to 12:00 AM (Evening/Midnight)</p>
                    <p>• <strong>Shift C:</strong> 12:00 AM to 8:00 AM (Midnight to Morning)</p>
                    <p>• <strong>Combined Daily Report:</strong> Aggregates Shift A + B + C with full machine-wise and fuel totals</p>
                </div>
            </div>
        </div>
    );
}

function MonthlyReport() {
    const [selectedMonth, setSelectedMonth] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    });
    const [monthlyData, setMonthlyData] = useState([]);
    const [fuelRates, setFuelRates] = useState({ MS: 0, HSD: 0, XP95: 0, XG: 0 });
    const [businessName, setBusinessName] = useState('');

    // HSN Codes (fixed as per image)
    const HSN_CODES = {
        MS: '27101242',
        HSD: '27101944',
        XP95: '27101242',
        XG: '27101242'
    };

    // Load data when month changes
    useEffect(() => {
        // Get business name from profile
        const profile = localStorage.getItem('businessProfile');
        if (profile) {
            const parsed = JSON.parse(profile);
            setBusinessName(parsed.businessName || 'SHRIRAM SERVICE CENTER');
        } else {
            setBusinessName('SHRIRAM SERVICE CENTER');
        }

        // Get fuel rates
        const rates = localStorageService.getLatestFuelRates();
        setFuelRates({
            MS: rates.MS || 0,
            HSD: rates.HSD || 0,
            XP95: rates.XP95 || 0,
            XG: rates.XG || 0
        });

        // Get monthly fuel data
        const data = localStorageService.getMonthlyFuelData(selectedMonth);
        setMonthlyData(data);
    }, [selectedMonth]);

    // Calculate totals using date-specific rates
    const totals = monthlyData.reduce((acc, row) => ({
        MS_liters: acc.MS_liters + row.MS,
        MS_amount: acc.MS_amount + (row.MS * (row.rates?.MS || 0)),
        HSD_liters: acc.HSD_liters + row.HSD,
        HSD_amount: acc.HSD_amount + (row.HSD * (row.rates?.HSD || 0)),
        XP95_liters: acc.XP95_liters + row.XP95,
        XP95_amount: acc.XP95_amount + (row.XP95 * (row.rates?.XP95 || 0)),
        XG_liters: acc.XG_liters + row.XG,
        XG_amount: acc.XG_amount + (row.XG * (row.rates?.XG || 0))
    }), {
        MS_liters: 0, MS_amount: 0,
        HSD_liters: 0, HSD_amount: 0,
        XP95_liters: 0, XP95_amount: 0,
        XG_liters: 0, XG_amount: 0
    });

    // Format date for display (e.g., "1-Feb-26")
    const formatDate = (dateStr) => {
        const date = new Date(dateStr);
        const day = date.getDate();
        const month = date.toLocaleString('en-US', { month: 'short' });
        const year = String(date.getFullYear()).slice(-2);
        return `${day}-${month}-${year}`;
    };

    // Generate month options (last 12 months)
    const getMonthOptions = () => {
        const options = [];
        const now = new Date();
        for (let i = 0; i < 12; i++) {
            const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            const label = date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
            options.push({ value, label });
        }
        return options;
    };

    // Download Excel
    const downloadExcel = () => {
        const wb = XLSX.utils.book_new();

        // Create data array for Excel
        const excelData = [];

        // Title row (merged across all 17 columns)
        excelData.push([businessName, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);

        // Header row
        excelData.push([
            'Date',
            'MS', 'Rate', 'Amount', 'HSN CODE',
            'HSD', 'Rate', 'Amount', 'HSN CODE',
            'MS XP95', 'Rate', 'Amount', 'HSN',
            'HSD XG', 'Rate', 'Amount', 'HSN XG'
        ]);

        // Data rows with date-specific rates
        monthlyData.forEach(row => {
            const rates = row.rates || { MS: 0, HSD: 0, XP95: 0, XG: 0 };
            excelData.push([
                formatDate(row.date),
                row.MS.toFixed(2), rates.MS.toFixed(2), (row.MS * rates.MS).toFixed(2), HSN_CODES.MS,
                row.HSD.toFixed(2), rates.HSD.toFixed(2), (row.HSD * rates.HSD).toFixed(2), HSN_CODES.HSD,
                row.XP95.toFixed(2), rates.XP95.toFixed(2), (row.XP95 * rates.XP95).toFixed(2), HSN_CODES.XP95,
                row.XG.toFixed(2), rates.XG.toFixed(2), (row.XG * rates.XG).toFixed(2), HSN_CODES.XG
            ]);
        });

        // Total row
        excelData.push([
            'Total',
            totals.MS_liters.toFixed(2), '', totals.MS_amount.toFixed(2), '',
            totals.HSD_liters.toFixed(2), '', totals.HSD_amount.toFixed(2), '',
            totals.XP95_liters.toFixed(2), '', totals.XP95_amount.toFixed(2), '',
            totals.XG_liters.toFixed(2), '', totals.XG_amount.toFixed(2), ''
        ]);

        const ws = XLSX.utils.aoa_to_sheet(excelData);

        // Merge title row across all columns
        ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 16 } }];

        // Set column widths
        ws['!cols'] = [
            { wch: 12 }, // Date
            { wch: 10 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, // MS
            { wch: 10 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, // HSD
            { wch: 10 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, // XP95
            { wch: 10 }, { wch: 8 }, { wch: 12 }, { wch: 10 }  // XG
        ];

        XLSX.utils.book_append_sheet(wb, ws, 'Monthly Report');

        const monthName = new Date(selectedMonth + '-01').toLocaleString('en-US', { month: 'long', year: 'numeric' });
        XLSX.writeFile(wb, `Monthly_Report_${monthName.replace(' ', '_')}.xlsx`);
    };

    return (
        <div className="bg-white rounded-xl shadow-lg p-6">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">Monthly Fuel Sales Report</h2>
                    <p className="text-gray-600 text-sm">{businessName}</p>
                </div>
                <div className="flex items-center gap-4">
                    <select
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                        {getMonthOptions().map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                    </select>
                    <button
                        onClick={downloadExcel}
                        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                    >
                        <Download className="w-4 h-4" />
                        Download Excel
                    </button>
                </div>
            </div>

            {/* Fuel Rates Display */}
            <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm text-blue-800 font-medium">
                    Current Rates: MS ₹{fuelRates.MS.toFixed(2)} | HSD ₹{fuelRates.HSD.toFixed(2)} | XP95 ₹{fuelRates.XP95.toFixed(2)} | XG ₹{fuelRates.XG.toFixed(2)}
                </p>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <table className="min-w-full text-sm border-collapse border border-gray-300">
                    <thead>
                        <tr className="bg-gray-100">
                            <th className="border border-gray-300 px-2 py-2 text-left">Date</th>
                            {/* MS Group */}
                            <th className="border border-gray-300 px-2 py-2 bg-orange-50">MS</th>
                            <th className="border border-gray-300 px-2 py-2 bg-orange-50">Rate</th>
                            <th className="border border-gray-300 px-2 py-2 bg-orange-50">Amount</th>
                            <th className="border border-gray-300 px-2 py-2 bg-orange-50">HSN CODE</th>
                            {/* HSD Group */}
                            <th className="border border-gray-300 px-2 py-2 bg-green-50">HSD</th>
                            <th className="border border-gray-300 px-2 py-2 bg-green-50">Rate</th>
                            <th className="border border-gray-300 px-2 py-2 bg-green-50">Amount</th>
                            <th className="border border-gray-300 px-2 py-2 bg-green-50">HSN CODE</th>
                            {/* XP95 Group */}
                            <th className="border border-gray-300 px-2 py-2 bg-purple-50">MS XP95</th>
                            <th className="border border-gray-300 px-2 py-2 bg-purple-50">Rate</th>
                            <th className="border border-gray-300 px-2 py-2 bg-purple-50">Amount</th>
                            <th className="border border-gray-300 px-2 py-2 bg-purple-50">HSN</th>
                            {/* XG Group */}
                            <th className="border border-gray-300 px-2 py-2 bg-yellow-50">HSD XG</th>
                            <th className="border border-gray-300 px-2 py-2 bg-yellow-50">Rate</th>
                            <th className="border border-gray-300 px-2 py-2 bg-yellow-50">Amount</th>
                            <th className="border border-gray-300 px-2 py-2 bg-yellow-50">HSN XG</th>
                        </tr>
                    </thead>
                    <tbody>
                        {monthlyData.map((row, idx) => {
                            const rates = row.rates || { MS: 0, HSD: 0, XP95: 0, XG: 0 };
                            return (
                                <tr key={row.date} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                    <td className="border border-gray-300 px-2 py-1 font-medium">{formatDate(row.date)}</td>
                                    {/* MS */}
                                    <td className="border border-gray-300 px-2 py-1 text-right">{row.MS.toFixed(2)}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-right">{rates.MS.toFixed(2)}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-right">{(row.MS * rates.MS).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-center text-xs">{HSN_CODES.MS}</td>
                                    {/* HSD */}
                                    <td className="border border-gray-300 px-2 py-1 text-right">{row.HSD.toFixed(2)}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-right">{rates.HSD.toFixed(2)}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-right">{(row.HSD * rates.HSD).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-center text-xs">{HSN_CODES.HSD}</td>
                                    {/* XP95 */}
                                    <td className="border border-gray-300 px-2 py-1 text-right">{row.XP95.toFixed(2)}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-right">{rates.XP95.toFixed(2)}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-right">{(row.XP95 * rates.XP95).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-center text-xs">{HSN_CODES.XP95}</td>
                                    {/* XG */}
                                    <td className="border border-gray-300 px-2 py-1 text-right">{row.XG.toFixed(2)}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-right">{rates.XG.toFixed(2)}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-right">{(row.XG * rates.XG).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="border border-gray-300 px-2 py-1 text-center text-xs">{HSN_CODES.XG}</td>
                                </tr>
                            );
                        })}
                        {/* Total Row */}
                        <tr className="bg-gray-200 font-bold">
                            <td className="border border-gray-300 px-2 py-2">Total</td>
                            {/* MS Totals */}
                            <td className="border border-gray-300 px-2 py-2 text-right">{totals.MS_liters.toFixed(2)}</td>
                            <td className="border border-gray-300 px-2 py-2"></td>
                            <td className="border border-gray-300 px-2 py-2 text-right">{totals.MS_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            <td className="border border-gray-300 px-2 py-2"></td>
                            {/* HSD Totals */}
                            <td className="border border-gray-300 px-2 py-2 text-right">{totals.HSD_liters.toFixed(2)}</td>
                            <td className="border border-gray-300 px-2 py-2"></td>
                            <td className="border border-gray-300 px-2 py-2 text-right">{totals.HSD_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            <td className="border border-gray-300 px-2 py-2"></td>
                            {/* XP95 Totals */}
                            <td className="border border-gray-300 px-2 py-2 text-right">{totals.XP95_liters.toFixed(2)}</td>
                            <td className="border border-gray-300 px-2 py-2"></td>
                            <td className="border border-gray-300 px-2 py-2 text-right">{totals.XP95_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            <td className="border border-gray-300 px-2 py-2"></td>
                            {/* XG Totals */}
                            <td className="border border-gray-300 px-2 py-2 text-right">{totals.XG_liters.toFixed(2)}</td>
                            <td className="border border-gray-300 px-2 py-2"></td>
                            <td className="border border-gray-300 px-2 py-2 text-right">{totals.XG_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            <td className="border border-gray-300 px-2 py-2"></td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* Summary */}
            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                <h3 className="font-bold text-lg mb-2">Monthly Summary</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-3 bg-orange-100 rounded-lg">
                        <p className="text-sm text-orange-800">MS Total</p>
                        <p className="text-lg font-bold">{totals.MS_liters.toFixed(2)} L</p>
                        <p className="text-sm text-orange-600">₹{totals.MS_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                    </div>
                    <div className="p-3 bg-green-100 rounded-lg">
                        <p className="text-sm text-green-800">HSD Total</p>
                        <p className="text-lg font-bold">{totals.HSD_liters.toFixed(2)} L</p>
                        <p className="text-sm text-green-600">₹{totals.HSD_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                    </div>
                    <div className="p-3 bg-purple-100 rounded-lg">
                        <p className="text-sm text-purple-800">XP95 Total</p>
                        <p className="text-lg font-bold">{totals.XP95_liters.toFixed(2)} L</p>
                        <p className="text-sm text-purple-600">₹{totals.XP95_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                    </div>
                    <div className="p-3 bg-yellow-100 rounded-lg">
                        <p className="text-sm text-yellow-800">XG Total</p>
                        <p className="text-lg font-bold">{totals.XG_liters.toFixed(2)} L</p>
                        <p className="text-sm text-yellow-600">₹{totals.XG_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                    </div>
                </div>
            </div>
        </div>
    );
}

function DSRSheet() {
    const [activeTab, setActiveTab] = useState('MS');
    const [selectedMonth, setSelectedMonth] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    });

    // Manual DSR data state — keyed by "{month}_{sheetId}"
    // Each entry: { openingRow: { nozzleClosings: {machineId: value}, stock: value }, days: { [day]: { dip, openingStock, receipt, testing } } }
    const [dsrManualData, setDsrManualData] = useState({});

    // Load manual DSR data from localStorage on mount & month change
    useEffect(() => {
        const stored = localStorage.getItem(`dsr_manual_${selectedMonth}`);
        if (stored) {
            try { setDsrManualData(JSON.parse(stored)); } catch (e) { setDsrManualData({}); }
        } else {
            setDsrManualData({});
        }
    }, [selectedMonth]);

    // DEFAULT TESTING value (20 ltr)
    const DEFAULT_TESTING = 20;

    // Auto-save manual DSR data to localStorage
    useEffect(() => {
        if (Object.keys(dsrManualData).length > 0) {
            localStorage.setItem(`dsr_manual_${selectedMonth}`, JSON.stringify(dsrManualData));
        }
    }, [dsrManualData, selectedMonth]);

    // Helper: get manual value for a sheet/day/field
    // For 'testing' field: if no manual value has been set, return DEFAULT_TESTING (20)
    const getManual = (sheetId, day, field) => {
        const val = dsrManualData?.[sheetId]?.days?.[day]?.[field];
        if (field === 'testing') {
            // If never edited (undefined), return default 20
            // If explicitly set (even to '0' or ''), return that value
            return val !== undefined ? val : String(DEFAULT_TESTING);
        }
        return val ?? '';
    };

    // Helper: get opening row value
    // For nozzleClosing: if not manually set, auto-fill from previous month's last day closing
    const getOpeningRow = (sheetId, field, nozzleId) => {
        if (field === 'nozzleClosing') {
            const manualVal = dsrManualData?.[sheetId]?.openingRow?.nozzleClosings?.[nozzleId];
            if (manualVal !== undefined && manualVal !== '') return manualVal;
            // Auto-fill from previous month's last day closing
            return getAutoOpeningNozzleClosing(sheetId, nozzleId);
        }
        return dsrManualData?.[sheetId]?.openingRow?.[field] ?? '';
    };

    // Auto-fill nozzle closing in OPENING row from previous month's last day data
    const getAutoOpeningNozzleClosing = (sheetId, nozzleId) => {
        // Map sheetId to fuel department
        const sheetToFuelDept = {
            'MS': 'MS',
            'HSD1': 'HSD',
            'HSD2': 'HSD',
            'XG': 'XG',
            'XP95': 'XP95'
        };
        const fuelDept = sheetToFuelDept[sheetId];
        if (!fuelDept) return '';

        const [year, monthNum] = selectedMonth.split('-').map(Number);
        const prevDate = new Date(year, monthNum - 1, 0); // last day of previous month
        const prevDateStr = prevDate.toISOString().split('T')[0];

        // Try Shift C first, then Shift B, Shift A, then fallback to Night, Day
        const shiftC = localStorageService.getDailyShiftData(prevDateStr, 'Shift C');
        const shiftB = localStorageService.getDailyShiftData(prevDateStr, 'Shift B');
        const shiftA = localStorageService.getDailyShiftData(prevDateStr, 'Shift A');
        const nightShift = localStorageService.getDailyShiftData(prevDateStr, 'Night');
        const dayShift = localStorageService.getDailyShiftData(prevDateStr, 'Day');
        const shiftToUse = shiftC || shiftB || shiftA || nightShift || dayShift;

        if (shiftToUse?.fuelData) {
            const fuelEntry = shiftToUse.fuelData.find(
                f => f.dept === fuelDept && f.machine === nozzleId
            );
            if (fuelEntry && fuelEntry.closingReading > 0) {
                return String(fuelEntry.closingReading);
            }
        }
        return '';
    };

    // Helper: update manual value
    const setManual = (sheetId, day, field, value) => {
        setDsrManualData(prev => ({
            ...prev,
            [sheetId]: {
                ...prev[sheetId],
                days: {
                    ...prev[sheetId]?.days,
                    [day]: {
                        ...prev[sheetId]?.days?.[day],
                        [field]: value
                    }
                }
            }
        }));
    };

    // Helper: update opening row value
    const setOpeningRow = (sheetId, field, value, nozzleId) => {
        setDsrManualData(prev => {
            if (field === 'nozzleClosing') {
                return {
                    ...prev,
                    [sheetId]: {
                        ...prev[sheetId],
                        openingRow: {
                            ...prev[sheetId]?.openingRow,
                            nozzleClosings: {
                                ...prev[sheetId]?.openingRow?.nozzleClosings,
                                [nozzleId]: value
                            }
                        }
                    }
                };
            }
            return {
                ...prev,
                [sheetId]: {
                    ...prev[sheetId],
                    openingRow: {
                        ...prev[sheetId]?.openingRow,
                        [field]: value
                    }
                }
            };
        });
    };

    // Editable cell input component — uses local state to prevent focus loss on re-render
    const EditableCell = ({ value, onChange, placeholder = '0', className = '' }) => {
        const [localVal, setLocalVal] = React.useState(value);
        const ref = React.useRef(null);

        // Sync external value changes (e.g. month switch)
        React.useEffect(() => {
            if (document.activeElement !== ref.current) {
                setLocalVal(value);
            }
        }, [value]);

        return (
            <input
                ref={ref}
                type="text"
                inputMode="decimal"
                value={localVal}
                onChange={(e) => setLocalVal(e.target.value)}
                onBlur={() => onChange(localVal)}
                placeholder={placeholder}
                className={`w-full bg-blue-50 border-0 text-center text-[11px] py-0.5 px-0.5 focus:bg-blue-100 focus:outline-none focus:ring-1 focus:ring-blue-400 rounded ${className}`}
                style={{ minWidth: '50px' }}
            />
        );
    };

    // Tab definitions matching the spreadsheet tabs
    const tabs = [
        { id: 'MS', label: 'MS', color: 'bg-orange-500' },
        { id: 'HSD1', label: 'HSD 1', color: 'bg-blue-500' },
        { id: 'HSD2', label: 'HSD 2', color: 'bg-blue-400' },
        { id: 'XG', label: 'XG', color: 'bg-green-500' },
        { id: 'XP95', label: 'XP95', color: 'bg-purple-500' },
        { id: 'REPORT', label: 'REPORT', color: 'bg-red-500' }
    ];

    // MS sheet machine/nozzle mapping (from the image)
    const MS_NOZZLES = [
        { machine: 'C', label: 'PETROL A1', nozzle: 'Nozzle C' },
        { machine: 'D', label: 'PETROL A2', nozzle: 'Nozzle D' },
        { machine: 'G', label: 'PETROL B1', nozzle: 'Nozzle G' },
        { machine: 'H', label: 'PETROL B2', nozzle: 'Nozzle H' }
    ];

    // Get days in selected month
    const getDaysInMonth = () => {
        const [year, month] = selectedMonth.split('-').map(Number);
        return new Date(year, month, 0).getDate();
    };

    // Generate month options (last 12 months)
    const getMonthOptions = () => {
        const options = [];
        const now = new Date();
        for (let i = 0; i < 12; i++) {
            const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            const label = date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
            options.push({ value, label });
        }
        return options;
    };

    // Helper: Load machine data for a specific date
    const getMachineDataForDate = (dateStr) => {
        try {
            const saved = localStorage.getItem(`machineData_${dateStr}`);
            return saved ? JSON.parse(saved) : null;
        } catch (e) {
            return null;
        }
    };

    // Helper: Get last day of previous month's closing readings
    const getPrevMonthLastDayClosings = (fuelDept, nozzleIds) => {
        const [year, monthNum] = selectedMonth.split('-').map(Number);
        const prevDate = new Date(year, monthNum - 1, 0); // last day of prev month
        const prevDateStr = prevDate.toISOString().split('T')[0];
        const shiftC = localStorageService.getDailyShiftData(prevDateStr, 'Shift C');
        const shiftB = localStorageService.getDailyShiftData(prevDateStr, 'Shift B');
        const shiftA = localStorageService.getDailyShiftData(prevDateStr, 'Shift A');
        const nightShift = localStorageService.getDailyShiftData(prevDateStr, 'Night');
        const dayShift = localStorageService.getDailyShiftData(prevDateStr, 'Day');
        const closings = {};
        nozzleIds.forEach(id => { closings[id] = 0; });
        const shiftToUse = shiftC || shiftB || shiftA || nightShift || dayShift;
        if (shiftToUse?.fuelData) {
            shiftToUse.fuelData.forEach(fuel => {
                if (fuel.dept === fuelDept && closings.hasOwnProperty(fuel.machine)) {
                    closings[fuel.machine] = fuel.closingReading || 0;
                }
            });
        }
        return closings;
    };

    // Load monthly data for MS sheet
    const getMSSheetData = () => {
        const [year, monthNum] = selectedMonth.split('-').map(Number);
        const daysInMonth = getDaysInMonth();
        const allFuelRates = localStorageService.getFuelRates();
        const sheetId = 'MS';
        const tankId = 'ms';
        const rows = [];

        // Get OPENING row stock value (manual fallback)
        const openingStock0 = parseFloat(getOpeningRow(sheetId, 'stock')) || 0;

        // Get previous month last day closings for nozzle opening on day 1
        const prevMonthClosings = getPrevMonthLastDayClosings('MS', MS_NOZZLES.map(n => n.machine));

        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const shiftA = localStorageService.getDailyShiftData(dateStr, 'Shift A') || localStorageService.getDailyShiftData(dateStr, 'Day');
            const shiftB = localStorageService.getDailyShiftData(dateStr, 'Shift B');
            const shiftC = localStorageService.getDailyShiftData(dateStr, 'Shift C') || localStorageService.getDailyShiftData(dateStr, 'Night');

            // Auto-fetch Machine Data for this date
            const machineData = getMachineDataForDate(dateStr);
            const tankData = machineData?.[tankId] || {};

            // Get rate for this date
            const rawRate = allFuelRates[dateStr];
            const rate = rawRate ? parseFloat(rawRate.ms || rawRate.MS || 0) : 0;

            // AUTO-FETCH fields from Machine Data
            const dip = parseFloat(tankData.dipScale) || 0;
            const openingStockFromMachine = parseFloat(tankData.openingStock) || 0;
            const receipt = parseFloat(tankData.received) || 0;
            const stockFromMachine = parseFloat(tankData.closingStock) || 0;

            // Manual field: testing — defaults to 20 ltr if not manually changed
            const testingStr = getManual(sheetId, day, 'testing');
            const testing = parseFloat(testingStr) || 0;

            // Get nozzle readings for each MS machine
            const nozzles = {};
            MS_NOZZLES.forEach(n => {
                nozzles[n.machine] = { opening: 0, closing: 0 };
            });

            // Shift A (or Day) opening readings
            if (shiftA?.fuelData) {
                shiftA.fuelData.forEach(fuel => {
                    if (fuel.dept === 'MS' && nozzles[fuel.machine]) {
                        nozzles[fuel.machine].opening = fuel.startingReading || 0;
                    }
                });
            }

            // If day 1 and no day shift opening, use previous month's closings
            if (day === 1) {
                MS_NOZZLES.forEach(n => {
                    if (nozzles[n.machine].opening === 0 && prevMonthClosings[n.machine] > 0) {
                        nozzles[n.machine].opening = prevMonthClosings[n.machine];
                    }
                });
            } else {
                // For other days, if no day shift opening, use previous day's closing
                const prevRow = rows[rows.length - 1];
                if (prevRow) {
                    MS_NOZZLES.forEach(n => {
                        if (nozzles[n.machine].opening === 0 && prevRow.nozzles[n.machine]?.closing > 0) {
                            nozzles[n.machine].opening = prevRow.nozzles[n.machine].closing;
                        }
                    });
                }
            }

            // Shift C closing (fallback Shift B -> Shift A)
            const closingShift = (shiftC?.fuelData && shiftC.fuelData.some(f => f.closingReading > 0))
                ? shiftC
                : (shiftB?.fuelData && shiftB.fuelData.some(f => f.closingReading > 0))
                    ? shiftB
                    : shiftA;

            if (closingShift?.fuelData) {
                closingShift.fuelData.forEach(fuel => {
                    if (fuel.dept === 'MS' && nozzles[fuel.machine]) {
                        nozzles[fuel.machine].closing = fuel.closingReading || 0;
                    }
                });
            }

            // SALE = sum of all nozzle (closing - opening) - testing
            let sale = 0;
            MS_NOZZLES.forEach(n => {
                const diff = nozzles[n.machine].closing - nozzles[n.machine].opening;
                sale += Math.max(0, diff);
            });
            // Subtract testing (fuel drawn through nozzles but not sold)
            sale = Math.max(0, sale - testing);

            // Check if this day has ANY data
            const hasNozzleData = MS_NOZZLES.some(n => nozzles[n.machine].opening > 0 || nozzles[n.machine].closing > 0);
            const hasMachineData = dip > 0 || receipt > 0 || openingStockFromMachine > 0;
            const hasManualData = testing > 0;
            const hasData = hasNozzleData || hasMachineData || hasManualData;

            if (!hasData) {
                rows.push({
                    day, date: dateStr, dip: 0, openingStock: 0, receipt: 0, totalStock: 0,
                    nozzles, testing: 0, sale: 0, cumulativeSale: 0, rate, amount: 0, stock: 0, difference: 0
                });
                continue;
            }

            // OPENING STOCK = auto-fetch openingStock from Machine Data, fallback to previous day
            let openingStockVal = openingStockFromMachine;
            if (!openingStockVal) {
                let prevStock = openingStock0;
                for (let p = rows.length - 1; p >= 0; p--) {
                    if (rows[p].sale > 0 || rows[p].receipt > 0 || rows[p].dip > 0) {
                        prevStock = rows[p].stock;
                        break;
                    }
                }
                openingStockVal = prevStock;
            }

            // TOTAL STOCK = OPENING STOCK + RECEIPT
            const totalStock = openingStockVal + receipt;

            // AMOUNT = RATE × SALE
            const amount = sale * rate;

            // STOCK = auto-fetch closingStock from Machine Data, fallback to calculated
            let stock = stockFromMachine;
            if (!stock) {
                let prevStock = openingStock0;
                for (let p = rows.length - 1; p >= 0; p--) {
                    if (rows[p].sale > 0 || rows[p].receipt > 0 || rows[p].dip > 0) {
                        prevStock = rows[p].stock;
                        break;
                    }
                }
                stock = prevStock - sale + receipt;
            }

            // DIFFERENCE = TOTAL STOCK - STOCK
            const difference = totalStock - stock;

            rows.push({
                day,
                date: dateStr,
                dip,
                openingStock: openingStockVal,
                receipt,
                totalStock,
                nozzles,
                testing,
                sale,
                cumulativeSale: 0,
                rate,
                amount,
                stock,
                difference
            });
        }

        // Calculate cumulative sale
        let cumulative = 0;
        rows.forEach(row => {
            cumulative += row.sale;
            row.cumulativeSale = cumulative;
        });

        return rows;
    };

    const sheetData = getMSSheetData();
    const daysInMonth = getDaysInMonth();

    // Calculate totals
    const totals = {
        receipt: sheetData.reduce((s, r) => s + r.receipt, 0),
        testing: sheetData.reduce((s, r) => s + r.testing, 0),
        sale: sheetData.reduce((s, r) => s + r.sale, 0),
        amount: sheetData.reduce((s, r) => s + r.amount, 0),
        nozzles: {}
    };
    MS_NOZZLES.forEach(n => {
        totals.nozzles[n.machine] = {
            totalSell: sheetData.reduce((s, r) => {
                const diff = r.nozzles[n.machine].closing - r.nozzles[n.machine].opening;
                return s + Math.max(0, diff);
            }, 0)
        };
    });

    // Cell style constants — matching Excel spreadsheet look
    const cellBase = "border border-gray-400 px-1 py-0.5 text-[11px] text-center whitespace-nowrap";
    const headerCell = "border border-gray-500 px-1 py-1 text-[11px] font-bold text-center bg-white whitespace-nowrap";
    const subHeaderCell = "border border-gray-500 px-1 py-0.5 text-[10px] font-bold text-center whitespace-nowrap";

    // Render MS Sheet
    const renderMSSheet = () => (
        <div className="overflow-x-auto">
            <table className="border-collapse w-full min-w-[1400px]" style={{ fontSize: '11px' }}>
                {/* Title Row */}
                <thead>
                    <tr>
                        <td colSpan={20} className="border border-gray-500 px-2 py-1 text-left font-bold text-base bg-white">
                            MS
                        </td>
                    </tr>
                    {/* Main Header Row */}
                    <tr>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '50px' }}>DATE</th>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '45px' }}>DIP</th>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '70px' }}>OPENING<br />STOCK</th>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '55px' }}>RECEIPT</th>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '60px' }}>TOTAL<br />STOCK</th>
                        {/* Machine headers — red/orange like Excel */}
                        {MS_NOZZLES.map(n => (
                            <th key={n.machine} colSpan={2} className="border border-gray-500 px-1 py-1 text-[10px] font-bold text-center bg-red-600 text-white whitespace-nowrap">
                                {n.label} | {n.nozzle}
                            </th>
                        ))}
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '55px' }}>TESTING</th>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '55px' }}>SALE</th>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '80px' }}>CUMULATIVE<br />SALE</th>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '55px' }}>RATE</th>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '70px' }}>AMOUNT</th>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '55px' }}>STOCK</th>
                        <th className={headerCell} rowSpan={2} style={{ minWidth: '75px' }}>DIFFERENCE</th>
                    </tr>
                    {/* Sub-header row for OPENING/CLOSING under each machine */}
                    <tr>
                        {MS_NOZZLES.map(n => (
                            <React.Fragment key={`sub_${n.machine}`}>
                                <th className={`${subHeaderCell} bg-red-500 text-white`} style={{ minWidth: '60px' }}>OPENING</th>
                                <th className={`${subHeaderCell} bg-red-500 text-white`} style={{ minWidth: '60px' }}>CLOSING</th>
                            </React.Fragment>
                        ))}
                    </tr>
                </thead>

                <tbody>
                    {/* OPENING row */}
                    <tr className="bg-yellow-50">
                        <td className={`${cellBase} font-bold bg-yellow-100`}>OPENING</td>
                        <td className={cellBase}></td>
                        <td className={cellBase}></td>
                        <td className={cellBase}></td>
                        <td className={cellBase}></td>
                        {MS_NOZZLES.map(n => (
                            <React.Fragment key={`opening_${n.machine}`}>
                                <td className={cellBase}></td>
                                <td className={`${cellBase} p-0`}>
                                    <EditableCell
                                        value={getOpeningRow('MS', 'nozzleClosing', n.machine)}
                                        onChange={(v) => setOpeningRow('MS', 'nozzleClosing', v, n.machine)}
                                    />
                                </td>
                            </React.Fragment>
                        ))}
                        <td className={cellBase}></td>
                        <td className={cellBase}></td>
                        <td className={cellBase}></td>
                        <td className={cellBase}></td>
                        <td className={cellBase}></td>
                        <td className={`${cellBase} p-0`}>
                            <EditableCell
                                value={getOpeningRow('MS', 'stock')}
                                onChange={(v) => setOpeningRow('MS', 'stock', v)}
                            />
                        </td>
                        <td className={cellBase}></td>
                    </tr>

                    {/* Daily rows */}
                    {sheetData.map((row, idx) => (
                        <tr key={row.day} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            <td className={`${cellBase} font-medium`}>{row.day}</td>
                            <td className={`${cellBase} ${row.dip ? 'bg-green-50 text-green-700 font-medium' : ''}`}>{row.dip || ''}</td>
                            <td className={`${cellBase} ${row.openingStock ? 'bg-green-50 text-green-700 font-medium' : ''}`}>{row.openingStock ? row.openingStock.toFixed(2) : 0}</td>
                            <td className={`${cellBase} ${row.receipt ? 'bg-green-50 text-green-700 font-medium' : ''}`}>{row.receipt ? row.receipt.toFixed(2) : 0}</td>
                            <td className={cellBase}>{row.totalStock ? row.totalStock.toFixed(2) : 0}</td>
                            {MS_NOZZLES.map(n => (
                                <React.Fragment key={`day_${row.day}_${n.machine}`}>
                                    <td className={cellBase}>{row.nozzles[n.machine].opening || 0}</td>
                                    <td className={cellBase}>{row.nozzles[n.machine].closing || 0}</td>
                                </React.Fragment>
                            ))}
                            <td className={`${cellBase} p-0`}>
                                <EditableCell
                                    value={getManual('MS', row.day, 'testing')}
                                    onChange={(v) => setManual('MS', row.day, 'testing', v)}
                                />
                            </td>
                            <td className={cellBase}>{row.sale ? row.sale.toFixed(2) : 0}</td>
                            <td className={cellBase}>{row.cumulativeSale ? row.cumulativeSale.toFixed(2) : 0}</td>
                            <td className={`${cellBase} font-semibold text-blue-700`}>{row.rate || ''}</td>
                            <td className={cellBase}>{row.amount ? row.amount.toFixed(2) : 0}</td>
                            <td className={cellBase}>{row.stock ? row.stock.toFixed(2) : 0}</td>
                            <td className={cellBase}>{row.difference ? row.difference.toFixed(2) : 0}</td>
                        </tr>
                    ))}

                    {/* TOTAL row */}
                    <tr className="bg-yellow-100 font-bold">
                        <td className={`${cellBase} font-bold`}></td>
                        <td className={cellBase}></td>
                        <td className={cellBase}></td>
                        <td className={`${cellBase} font-bold text-red-600`}>TOTAL</td>
                        <td className={cellBase}></td>
                        {MS_NOZZLES.map(n => (
                            <React.Fragment key={`total_${n.machine}`}>
                                <td className={cellBase}></td>
                                <td className={cellBase}></td>
                            </React.Fragment>
                        ))}
                        <td className={`${cellBase} font-bold text-red-600`}>{totals.testing}</td>
                        <td className={`${cellBase} font-bold text-red-600`}>{totals.sale.toFixed(2)}</td>
                        <td className={`${cellBase} font-bold text-red-600`}>{sheetData.length > 0 ? sheetData[sheetData.length - 1].cumulativeSale.toFixed(2) : 0}</td>
                        <td className={cellBase}></td>
                        <td className={`${cellBase} font-bold text-red-600`}>{totals.amount.toFixed(2)}</td>
                        <td className={cellBase}></td>
                        <td className={cellBase}></td>
                    </tr>
                </tbody>
            </table>
        </div>
    );

    // ========== GENERIC FUEL SHEET RENDERER ==========
    // Used for HSD 1, HSD 2, XG, XP95 sheets
    const getFuelSheetData = (config) => {
        const { nozzles, fuelType, fuelDept, title, tankId } = config;
        const sheetId = title.replace(/\s/g, '');
        const [year, monthNum] = selectedMonth.split('-').map(Number);
        const daysInMonth = getDaysInMonth();
        const allFuelRates = localStorageService.getFuelRates();
        const rows = [];

        // Get OPENING row stock value (manual fallback)
        const openingStock0 = parseFloat(getOpeningRow(sheetId, 'stock')) || 0;

        // Get previous month last day closings for nozzle opening on day 1
        const prevMonthClosings = getPrevMonthLastDayClosings(fuelDept, nozzles.map(n => n.id));

        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const shiftA = localStorageService.getDailyShiftData(dateStr, 'Shift A') || localStorageService.getDailyShiftData(dateStr, 'Day');
            const shiftB = localStorageService.getDailyShiftData(dateStr, 'Shift B');
            const shiftC = localStorageService.getDailyShiftData(dateStr, 'Shift C') || localStorageService.getDailyShiftData(dateStr, 'Night');

            // Auto-fetch Machine Data for this date
            const machineData = getMachineDataForDate(dateStr);
            const tankData = machineData?.[tankId] || {};

            // Get rate for this date
            const rawRate = allFuelRates[dateStr];
            const rate = rawRate ? parseFloat(rawRate[fuelType] || rawRate[fuelType.toUpperCase()] || 0) : 0;

            // AUTO-FETCH fields from Machine Data
            const dip = parseFloat(tankData.dipScale) || 0;
            const openingStockFromMachine = parseFloat(tankData.openingStock) || 0;
            const receipt = parseFloat(tankData.received) || 0;
            const stockFromMachine = parseFloat(tankData.closingStock) || 0;

            // Manual field: testing — defaults to 20 ltr if not manually changed
            const testingStr = getManual(sheetId, day, 'testing');
            const testing = parseFloat(testingStr) || 0;

            // Get nozzle readings
            const nozzleData = {};
            nozzles.forEach(n => {
                nozzleData[n.id] = { opening: 0, closing: 0 };
            });

            // Shift A (or Day) opening readings
            if (shiftA?.fuelData) {
                shiftA.fuelData.forEach(fuel => {
                    if (fuel.dept === fuelDept && nozzleData[fuel.machine]) {
                        nozzleData[fuel.machine].opening = fuel.startingReading || 0;
                    }
                });
            }

            // If day 1 and no day shift opening, use previous month's closings
            if (day === 1) {
                nozzles.forEach(n => {
                    if (nozzleData[n.id].opening === 0 && prevMonthClosings[n.id] > 0) {
                        nozzleData[n.id].opening = prevMonthClosings[n.id];
                    }
                });
            } else {
                // For other days, if no day shift opening, use previous day's closing
                const prevRow = rows[rows.length - 1];
                if (prevRow) {
                    nozzles.forEach(n => {
                        if (nozzleData[n.id].opening === 0 && prevRow.nozzles[n.id]?.closing > 0) {
                            nozzleData[n.id].opening = prevRow.nozzles[n.id].closing;
                        }
                    });
                }
            }

            // Shift C closing (fallback Shift B -> Shift A)
            const closingShift = (shiftC?.fuelData && shiftC.fuelData.some(f => f.closingReading > 0))
                ? shiftC
                : (shiftB?.fuelData && shiftB.fuelData.some(f => f.closingReading > 0))
                    ? shiftB
                    : shiftA;

            if (closingShift?.fuelData) {
                closingShift.fuelData.forEach(fuel => {
                    if (fuel.dept === fuelDept && nozzleData[fuel.machine]) {
                        nozzleData[fuel.machine].closing = fuel.closingReading || 0;
                    }
                });
            }

            // SALE = sum of all nozzle (closing - opening) - testing
            let sale = 0;
            nozzles.forEach(n => {
                const diff = nozzleData[n.id].closing - nozzleData[n.id].opening;
                sale += Math.max(0, diff);
            });
            // Subtract testing (fuel drawn through nozzles but not sold)
            sale = Math.max(0, sale - testing);

            // Check if this day has ANY data
            const hasNozzleData = nozzles.some(n => nozzleData[n.id].opening > 0 || nozzleData[n.id].closing > 0);
            const hasMachineData = dip > 0 || receipt > 0 || openingStockFromMachine > 0;
            const hasManualData = testing > 0;
            const hasData = hasNozzleData || hasMachineData || hasManualData;

            if (!hasData) {
                rows.push({
                    day, dip: 0, openingStock: 0, receipt: 0, totalStock: 0,
                    nozzles: nozzleData, testing: 0, sale: 0, cumulativeSale: 0, rate, amount: 0, stock: 0, difference: 0
                });
                continue;
            }

            // OPENING STOCK = auto-fetch openingStock from Machine Data, fallback to previous day
            let openingStockVal = openingStockFromMachine;
            if (!openingStockVal) {
                let prevStock = openingStock0;
                for (let p = rows.length - 1; p >= 0; p--) {
                    if (rows[p].sale > 0 || rows[p].receipt > 0 || rows[p].dip > 0) {
                        prevStock = rows[p].stock;
                        break;
                    }
                }
                openingStockVal = prevStock;
            }

            // TOTAL STOCK = OPENING STOCK + RECEIPT
            const totalStock = openingStockVal + receipt;

            // AMOUNT = RATE × SALE
            const amount = sale * rate;

            // STOCK = auto-fetch closingStock from Machine Data, fallback to calculated
            let stock = stockFromMachine;
            if (!stock) {
                let prevStock = openingStock0;
                for (let p = rows.length - 1; p >= 0; p--) {
                    if (rows[p].sale > 0 || rows[p].receipt > 0 || rows[p].dip > 0) {
                        prevStock = rows[p].stock;
                        break;
                    }
                }
                stock = prevStock - sale + receipt;
            }

            // DIFFERENCE = TOTAL STOCK - STOCK
            const difference = totalStock - stock;

            rows.push({
                day,
                dip,
                openingStock: openingStockVal,
                receipt,
                totalStock,
                nozzles: nozzleData,
                testing,
                sale,
                cumulativeSale: 0,
                rate,
                amount,
                stock,
                difference
            });
        }

        // Calculate cumulative sale
        let cumulative = 0;
        rows.forEach(row => {
            cumulative += row.sale;
            row.cumulativeSale = cumulative;
        });

        return rows;
    };

    const renderFuelSheet = (config) => {
        const { title, nozzles, showPurchaseAmount, nozzleColor, nozzleSubColor } = config;
        const sheetId = title.replace(/\s/g, '');
        const nzColor = nozzleColor || '#2563eb';
        const nzSubColor = nozzleSubColor || '#3b82f6';
        const data = getFuelSheetData(config);
        const days = data.length;

        // Calculate totals
        const fuelTotals = {
            testing: data.reduce((s, r) => s + r.testing, 0),
            sale: data.reduce((s, r) => s + r.sale, 0),
            amount: data.reduce((s, r) => s + r.amount, 0)
        };

        return (
            <div className="overflow-x-auto">
                <table className="border-collapse w-full min-w-[1400px]" style={{ fontSize: '11px' }}>
                    <thead>
                        {/* Title Row */}
                        <tr>
                            <td colSpan={30} className="border border-gray-500 px-2 py-1 text-left font-bold text-base bg-white">
                                {title}
                            </td>
                        </tr>
                        {/* Main Header Row */}
                        <tr>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '50px' }}>DATE</th>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '45px' }}>DIP</th>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '70px' }}>OPENING<br />STOCK</th>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '55px' }}>RECEIPT</th>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '60px' }}>TOTAL<br />STOCK</th>
                            {showPurchaseAmount && (
                                <th className={headerCell} rowSpan={2} style={{ minWidth: '75px' }}>PURCHES<br />AMOUNT</th>
                            )}
                            {nozzles.map(n => (
                                <th key={n.id} colSpan={2} className="border border-gray-500 px-1 py-1 text-[10px] font-bold text-center text-white whitespace-nowrap" style={{ backgroundColor: nzColor }}>
                                    {n.label} | {n.nozzle}
                                </th>
                            ))}
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '55px' }}>TESTING</th>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '55px' }}>SALE</th>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '80px' }}>CUMULATIVE<br />SALE</th>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '55px' }}>RATE</th>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '70px' }}>AMOUNT</th>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '55px' }}>STOCK</th>
                            <th className={headerCell} rowSpan={2} style={{ minWidth: '75px' }}>DIFFERENCE</th>
                        </tr>
                        {/* Sub-header row for OPENING/CLOSING */}
                        <tr>
                            {nozzles.map(n => (
                                <React.Fragment key={`sub_${n.id}`}>
                                    <th className={`${subHeaderCell} text-white`} style={{ minWidth: '60px', backgroundColor: nzSubColor }}>OPENING</th>
                                    <th className={`${subHeaderCell} text-white`} style={{ minWidth: '60px', backgroundColor: nzSubColor }}>CLOSING</th>
                                </React.Fragment>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {/* OPENING row */}
                        <tr className="bg-yellow-50">
                            <td className={`${cellBase} font-bold bg-yellow-100`}>OPENING</td>
                            <td className={cellBase}></td>
                            <td className={cellBase}></td>
                            <td className={cellBase}></td>
                            <td className={cellBase}></td>
                            {showPurchaseAmount && <td className={cellBase}></td>}
                            {nozzles.map(n => (
                                <React.Fragment key={`op_${n.id}`}>
                                    <td className={cellBase}></td>
                                    <td className={`${cellBase} p-0`}>
                                        <EditableCell
                                            value={getOpeningRow(sheetId, 'nozzleClosing', n.id)}
                                            onChange={(v) => setOpeningRow(sheetId, 'nozzleClosing', v, n.id)}
                                        />
                                    </td>
                                </React.Fragment>
                            ))}
                            <td className={cellBase}></td>
                            <td className={cellBase}></td>
                            <td className={cellBase}></td>
                            <td className={cellBase}></td>
                            <td className={cellBase}></td>
                            <td className={`${cellBase} p-0`}>
                                <EditableCell
                                    value={getOpeningRow(sheetId, 'stock')}
                                    onChange={(v) => setOpeningRow(sheetId, 'stock', v)}
                                />
                            </td>
                            <td className={cellBase}></td>
                        </tr>

                        {/* Daily rows */}
                        {data.map((row, i) => (
                            <tr key={row.day} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                <td className={`${cellBase} font-medium`}>{row.day}</td>
                                <td className={`${cellBase} ${row.dip ? 'bg-green-50 text-green-700 font-medium' : ''}`}>{row.dip || ''}</td>
                                <td className={`${cellBase} ${row.openingStock ? 'bg-green-50 text-green-700 font-medium' : ''}`}>{row.openingStock ? row.openingStock.toFixed(2) : 0}</td>
                                <td className={`${cellBase} ${row.receipt ? 'bg-green-50 text-green-700 font-medium' : ''}`}>{row.receipt ? row.receipt.toFixed(2) : 0}</td>
                                <td className={cellBase}>{row.totalStock ? row.totalStock.toFixed(2) : 0}</td>
                                {showPurchaseAmount && <td className={cellBase}>0</td>}
                                {nozzles.map(n => (
                                    <React.Fragment key={`d${row.day}_${n.id}`}>
                                        <td className={cellBase}>{row.nozzles[n.id]?.opening || 0}</td>
                                        <td className={cellBase}>{row.nozzles[n.id]?.closing || 0}</td>
                                    </React.Fragment>
                                ))}
                                <td className={`${cellBase} p-0`}>
                                    <EditableCell
                                        value={getManual(sheetId, row.day, 'testing')}
                                        onChange={(v) => setManual(sheetId, row.day, 'testing', v)}
                                    />
                                </td>
                                <td className={cellBase}>{row.sale ? row.sale.toFixed(2) : 0}</td>
                                <td className={cellBase}>{row.cumulativeSale ? row.cumulativeSale.toFixed(2) : 0}</td>
                                <td className={`${cellBase} font-semibold text-blue-700`}>{row.rate || ''}</td>
                                <td className={cellBase}>{row.amount ? row.amount.toFixed(2) : 0}</td>
                                <td className={cellBase}>{row.stock ? row.stock.toFixed(2) : 0}</td>
                                <td className={cellBase}>{row.difference ? row.difference.toFixed(2) : 0}</td>
                            </tr>
                        ))}

                        {/* TOTAL row */}
                        <tr className="bg-yellow-100 font-bold">
                            <td className={`${cellBase} font-bold`}></td>
                            <td className={cellBase}></td>
                            <td className={cellBase}></td>
                            <td className={`${cellBase} font-bold text-red-600`}>TOTAL</td>
                            <td className={cellBase}></td>
                            {showPurchaseAmount && <td className={cellBase}></td>}
                            {nozzles.map(n => (
                                <React.Fragment key={`t_${n.id}`}>
                                    <td className={cellBase}></td>
                                    <td className={cellBase}></td>
                                </React.Fragment>
                            ))}
                            <td className={`${cellBase} font-bold text-red-600`}>{fuelTotals.testing}</td>
                            <td className={`${cellBase} font-bold text-red-600`}>{fuelTotals.sale.toFixed(2)}</td>
                            <td className={`${cellBase} font-bold text-red-600`}>{data.length > 0 ? data[data.length - 1].cumulativeSale.toFixed(2) : 0}</td>
                            <td className={cellBase}></td>
                            <td className={`${cellBase} font-bold text-red-600`}>{fuelTotals.amount.toFixed(2)}</td>
                            <td className={cellBase}></td>
                            <td className={cellBase}></td>
                        </tr>
                    </tbody>
                </table >
            </div >
        );
    };

    // ========== SHEET CONFIGURATIONS ==========
    const HSD1_CONFIG = {
        title: 'HSD 1',
        tankId: 'hsd1',
        fuelType: 'hsd',
        fuelDept: 'HSD',
        showPurchaseAmount: true,
        nozzleColor: '#2563eb',
        nozzleSubColor: '#3b82f6',
        nozzles: [
            { id: 'E', label: 'HSD 1', nozzle: 'Nozzel E' },
            { id: 'F', label: 'HSD 2', nozzle: 'Nozzel F' }
        ]
    };

    const HSD2_CONFIG = {
        title: 'HSD 2',
        tankId: 'hsd2',
        fuelType: 'hsd',
        fuelDept: 'HSD',
        showPurchaseAmount: true,
        nozzleColor: '#2563eb',
        nozzleSubColor: '#3b82f6',
        nozzles: [
            { id: 'A', label: 'HSD 3', nozzle: 'Nozzel A' },
            { id: 'B', label: 'HSD 4', nozzle: 'Nozzel B' }
        ]
    };

    const XG_CONFIG = {
        title: 'XG',
        tankId: 'xg',
        fuelType: 'xg',
        fuelDept: 'XG',
        showPurchaseAmount: false,
        nozzleColor: '#16a34a',
        nozzleSubColor: '#22c55e',
        nozzles: [
            { id: 'A', label: 'XG', nozzle: 'Nozzel A' },
            { id: 'B', label: 'XG', nozzle: 'Nozzel B' },
            { id: 'C', label: 'XG', nozzle: 'Nozzel C' },
            { id: 'D', label: 'XG', nozzle: 'Nozzel D' }
        ]
    };

    const XP95_CONFIG = {
        title: 'XP95',
        tankId: 'xp95',
        fuelType: 'xp95',
        fuelDept: 'XP95',
        showPurchaseAmount: false,
        nozzleColor: '#db2777',
        nozzleSubColor: '#ec4899',
        nozzles: [
            { id: 'E', label: 'XP95', nozzle: 'Nozzel E' },
            { id: 'F', label: 'XP95', nozzle: 'Nozel F' },
            { id: 'G', label: 'XP95', nozzle: 'Nozzel G' },
            { id: 'H', label: 'XP95', nozzle: 'Nozzel H' }
        ]
    };

    // ========== REPORT SHEET ==========
    const renderReportSheet = () => {
        const days = getDaysInMonth();
        const reportHeaderCell = "border border-gray-500 px-1 py-1 text-[10px] font-bold text-center bg-white whitespace-nowrap";

        const reportColumns = [
            { key: 'date', label: 'DATE', width: '50px' },
            { key: 'totalAmount', label: 'TOTAL\nAMOUNT', width: '80px' },
            { key: 'expence', label: 'EXPENCE', width: '65px' },
            { key: 'testing', label: 'TESTING', width: '60px' },
            { key: 'nave', label: 'NAVE', width: '55px' },
            { key: 'jama', label: 'JAMA', width: '55px' },
            { key: 'paytmPhonepay', label: 'paytm\nPHONEPAY', width: '75px' },
            { key: 'shriramPhonepay', label: 'shriram\nPHONEPAY', width: '75px' },
            { key: 'xtrapower', label: 'xtrapower\ne card', width: '70px' },
            { key: 'swapCard', label: 'SWAP\nCARD', width: '60px' },
            { key: 'sbiBharana', label: 'SBI\nBHARANA', width: '65px' },
            { key: 'mhetreMahila', label: 'MHETRE\nMAHILA GBSP', width: '85px' },
            { key: 'paymentAdvance', label: 'payment\nadvance', width: '70px' },
            { key: 'pigmy', label: 'PIGMY', width: '55px' },
            { key: 'shortage', label: 'shortage', width: '60px' },
            { key: 'dif1', label: 'DIF', width: '55px' },
            { key: 'sbiSwapPhonepay', label: 'sbi swap and\nphonepay', width: '90px' },
            { key: 'dif2', label: 'DIF', width: '55px' }
        ];

        return (
            <div className="overflow-x-auto">
                <table className="border-collapse w-full min-w-[1500px]" style={{ fontSize: '11px' }}>
                    <thead>
                        {/* Title Row */}
                        <tr>
                            <td colSpan={reportColumns.length} className="border border-gray-500 px-2 py-1 text-left font-bold text-base bg-white">
                                REPORT
                            </td>
                        </tr>
                        {/* Header Row */}
                        <tr>
                            {reportColumns.map(col => (
                                <th key={col.key} className={reportHeaderCell} style={{ minWidth: col.width }}>
                                    {col.label.split('\n').map((line, i) => (
                                        <React.Fragment key={i}>
                                            {i > 0 && <br />}
                                            {line}
                                        </React.Fragment>
                                    ))}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {/* Daily rows */}
                        {Array.from({ length: days }, (_, i) => (
                            <tr key={i + 1} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                <td className={`${cellBase} font-medium`}>{i + 1}</td>
                                {reportColumns.slice(1).map(col => (
                                    <td key={`${i + 1}_${col.key}`} className={cellBase}>0</td>
                                ))}
                            </tr>
                        ))}

                        {/* TOTAL row */}
                        <tr className="bg-yellow-100 font-bold">
                            <td className={`${cellBase} font-bold`}>TOTAL</td>
                            {reportColumns.slice(1).map(col => (
                                <td key={`total_${col.key}`} className={`${cellBase} font-bold text-red-600`}>0</td>
                            ))}
                        </tr>
                    </tbody>
                </table>
            </div>
        );
    };
    // ========== EXCEL DATA GENERATORS ==========

    // ========== EXCEL STYLING HELPERS ==========
    const border = {
        top: { style: 'thin', color: { rgb: '000000' } },
        bottom: { style: 'thin', color: { rgb: '000000' } },
        left: { style: 'thin', color: { rgb: '000000' } },
        right: { style: 'thin', color: { rgb: '000000' } }
    };

    const makeStyle = (bgHex, fontColor = '000000', bold = false, sz = 10) => ({
        fill: { fgColor: { rgb: bgHex } },
        font: { bold, color: { rgb: fontColor }, sz },
        border,
        alignment: { horizontal: 'center', vertical: 'center' }
    });

    const cellStyle = makeStyle('FFFFFF', '000000', false, 10);
    const titleStyle = makeStyle('FFFFFF', '000000', true, 13);
    const headerStyle = makeStyle('FFFFFF', '000000', true, 10);
    const openingRowStyle = makeStyle('FFFDE7', '000000', true, 10); // yellow
    const totalRowStyle = makeStyle('FFF9C4', '000000', true, 10); // yellow

    const getNozzleStyle = (config) => {
        const colorMap = {
            'MS': { main: 'DC2626', sub: 'EF4444' },       // red
            'HSD 1': { main: '2563EB', sub: '3B82F6' },    // blue
            'HSD 2': { main: '2563EB', sub: '3B82F6' },    // blue
            'XG': { main: '16A34A', sub: '22C55E' },       // green
            'XP95': { main: 'DB2777', sub: 'EC4899' }      // pink
        };
        const colors = colorMap[config?.title] || colorMap['MS'];
        return {
            main: makeStyle(colors.main, 'FFFFFF', true, 10),
            sub: makeStyle(colors.sub, 'FFFFFF', true, 9)
        };
    };

    // Apply styles to a worksheet (now handles 2 header rows: main header + sub-header)
    const applyStylesToSheet = (ws, config, headerRowIdx, subHeaderRowIdx, nozzleStartCol, nozzleEndCol, totalRowIdx, openingRowIdx) => {
        const nzStyle = getNozzleStyle(config);
        const range = XLSX.utils.decode_range(ws['!ref']);

        for (let R = range.s.r; R <= range.e.r; R++) {
            for (let C = range.s.c; C <= range.e.c; C++) {
                const addr = XLSX.utils.encode_cell({ r: R, c: C });
                if (!ws[addr]) ws[addr] = { v: '', t: 's' };

                if (R === 0) {
                    ws[addr].s = titleStyle;
                } else if (R === headerRowIdx) {
                    if (C >= nozzleStartCol && C <= nozzleEndCol) {
                        ws[addr].s = nzStyle.main;
                    } else {
                        ws[addr].s = headerStyle;
                    }
                } else if (R === subHeaderRowIdx) {
                    if (C >= nozzleStartCol && C <= nozzleEndCol) {
                        ws[addr].s = nzStyle.sub;
                    } else {
                        ws[addr].s = headerStyle;
                    }
                } else if (R === openingRowIdx) {
                    ws[addr].s = openingRowStyle;
                } else if (R === totalRowIdx) {
                    ws[addr].s = totalRowStyle;
                } else {
                    ws[addr].s = cellStyle;
                }
            }
        }

        ws['!cols'] = [];
        for (let C = range.s.c; C <= range.e.c; C++) {
            ws['!cols'].push({ wch: 13 });
        }
    };

    // Generate rows for MS sheet with 2 header rows
    const generateMSSheetRows = () => {
        const data = getMSSheetData();
        const nozzleCount = MS_NOZZLES.length;

        // Row 0: Title
        // Row 1: Main header (nozzle group names span 2 cols)
        const headerRow1 = ['DATE', 'DIP', 'OPENING\nSTOCK', 'RECEIPT', 'TOTAL\nSTOCK'];
        MS_NOZZLES.forEach(n => { headerRow1.push(`${n.label} | ${n.nozzle}`, ''); });
        headerRow1.push('TESTING', 'SALE', 'CUMULATIVE\nSALE', 'RATE', 'AMOUNT', 'STOCK', 'DIFFERENCE');

        // Row 2: Sub-header (OPENING/CLOSING under each nozzle)
        const headerRow2 = ['', '', '', '', ''];
        MS_NOZZLES.forEach(() => { headerRow2.push('OPENING', 'CLOSING'); });
        headerRow2.push('', '', '', '', '', '', '');

        const rows = [['MS'], headerRow1, headerRow2];

        // OPENING row (row 3)
        const openingRow = ['OPENING', '', 0, '', ''];
        MS_NOZZLES.forEach(() => { openingRow.push('', 'x'); });
        openingRow.push('', '', '', '', '', '', '');
        rows.push(openingRow);

        // Daily rows
        data.forEach(row => {
            const r = [row.day, row.dip, row.openingStock, row.receipt, row.totalStock];
            MS_NOZZLES.forEach(n => { r.push(row.nozzles[n.machine].opening, row.nozzles[n.machine].closing); });
            r.push(row.testing, row.sale, row.cumulativeSale, row.rate, row.amount, row.stock, row.difference);
            rows.push(r);
        });

        // Total row
        const totalRow = ['', '', '', 'TOTAL', ''];
        MS_NOZZLES.forEach(() => { totalRow.push('', ''); });
        totalRow.push(totals.testing, totals.sale, data.length > 0 ? data[data.length - 1].cumulativeSale : 0, '', totals.amount, '', '');
        rows.push(totalRow);

        return rows;
    };

    // Generate rows for a generic fuel sheet with 2 header rows
    const generateFuelSheetRows = (config) => {
        const { title, nozzles, showPurchaseAmount } = config;
        const data = getFuelSheetData(config);

        // Row 1: Main header (nozzle names span 2 cols)
        const headerRow1 = ['DATE', 'DIP', 'OPENING\nSTOCK', 'RECEIPT', 'TOTAL\nSTOCK'];
        if (showPurchaseAmount) headerRow1.push('PURCHES\nAMOUNT');
        nozzles.forEach(n => { headerRow1.push(`${n.label} | ${n.nozzle}`, ''); });
        headerRow1.push('TESTING', 'SALE', 'CUMULATIVE\nSALE', 'RATE', 'AMOUNT', 'STOCK', 'DIFFERENCE');

        // Row 2: Sub-header
        const headerRow2 = ['', '', '', '', ''];
        if (showPurchaseAmount) headerRow2.push('');
        nozzles.forEach(() => { headerRow2.push('OPENING', 'CLOSING'); });
        headerRow2.push('', '', '', '', '', '', '');

        const rows = [[title], headerRow1, headerRow2];

        // OPENING row (row 3)
        const openingRow = ['OPENING', '', 0, '', ''];
        if (showPurchaseAmount) openingRow.push('');
        nozzles.forEach(() => { openingRow.push('', 'x'); });
        openingRow.push('', '', '', '', '', '', '');
        rows.push(openingRow);

        // Daily rows using actual data
        data.forEach(row => {
            const r = [row.day, 0, 0, 0, 0];
            if (showPurchaseAmount) r.push(0);
            nozzles.forEach(n => { r.push(row.nozzles[n.id]?.opening || 0, row.nozzles[n.id]?.closing || 0); });
            r.push(row.testing, row.sale ? parseFloat(row.sale.toFixed(2)) : 0, row.cumulativeSale ? parseFloat(row.cumulativeSale.toFixed(2)) : 0, row.rate || '', row.amount ? parseFloat(row.amount.toFixed(2)) : 0, 0, 0);
            rows.push(r);
        });

        // Total row
        const totalRow = ['', '', '', 'TOTAL', ''];
        if (showPurchaseAmount) totalRow.push('');
        nozzles.forEach(() => { totalRow.push('', ''); });
        const saleTotal = data.reduce((s, r) => s + r.sale, 0);
        const amountTotal = data.reduce((s, r) => s + r.amount, 0);
        const testingTotal = data.reduce((s, r) => s + r.testing, 0);
        totalRow.push(testingTotal, parseFloat(saleTotal.toFixed(2)), data.length > 0 ? parseFloat(data[data.length - 1].cumulativeSale.toFixed(2)) : 0, '', parseFloat(amountTotal.toFixed(2)), '', 0);
        rows.push(totalRow);

        return rows;
    };

    // Generate rows for REPORT sheet
    const generateReportSheetRows = () => {
        const days = getDaysInMonth();
        const headers = ['DATE', 'TOTAL\nAMOUNT', 'EXPENCE', 'TESTING', 'NAVE', 'JAMA',
            'paytm\nPHONEPAY', 'shriram\nPHONEPAY', 'xtrapower\ne card', 'SWAP\nCARD',
            'SBI\nBHARANA', 'MHETRE\nMAHILA GBSP', 'payment\nadvance', 'PIGMY',
            'shortage', 'DIF', 'sbi swap and\nphonepay', 'DIF'];

        const rows = [['REPORT'], headers];

        for (let day = 1; day <= days; day++) {
            const r = [day];
            for (let c = 1; c < headers.length; c++) r.push(0);
            rows.push(r);
        }

        const totalRow = ['TOTAL'];
        for (let c = 1; c < headers.length; c++) totalRow.push(0);
        rows.push(totalRow);

        return rows;
    };

    // ========== STYLED EXCEL BUILDER ==========
    const buildStyledSheet = (rows, config) => {
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const nozzles = config?.nozzles || MS_NOZZLES;
        const nozzleCount = nozzles.length;
        const hasPA = config?.showPurchaseAmount || false;
        const baseOffset = 5 + (hasPA ? 1 : 0);
        const nozzleStartCol = baseOffset;
        const nozzleEndCol = baseOffset + (nozzleCount * 2) - 1;
        const totalRowIdx = rows.length - 1;
        const headerRowIdx = 1;
        const subHeaderRowIdx = 2;
        const openingRowIdx = 3;

        // Add merges: nozzle group headers span 2 columns each in row 1
        const merges = [];
        for (let i = 0; i < nozzleCount; i++) {
            const col = nozzleStartCol + (i * 2);
            merges.push({ s: { r: 1, c: col }, e: { r: 1, c: col + 1 } });
        }
        // Non-nozzle headers span 2 rows (rows 1-2)
        const nonNozzleCols = [];
        for (let c = 0; c < baseOffset; c++) nonNozzleCols.push(c);
        const totalCols = rows[1]?.length || 0;
        for (let c = nozzleEndCol + 1; c < totalCols; c++) nonNozzleCols.push(c);
        nonNozzleCols.forEach(c => {
            merges.push({ s: { r: 1, c }, e: { r: 2, c } });
        });
        ws['!merges'] = merges;

        applyStylesToSheet(ws, config || { title: 'MS' }, headerRowIdx, subHeaderRowIdx, nozzleStartCol, nozzleEndCol, totalRowIdx, openingRowIdx);
        return ws;
    };

    const buildReportStyledSheet = (rows) => {
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const range = XLSX.utils.decode_range(ws['!ref']);
        const reportHdrStyle = makeStyle('FFFFFF', '000000', true, 10);
        const totalRowIdx = rows.length - 1;

        for (let R = range.s.r; R <= range.e.r; R++) {
            for (let C = range.s.c; C <= range.e.c; C++) {
                const addr = XLSX.utils.encode_cell({ r: R, c: C });
                if (!ws[addr]) ws[addr] = { v: '', t: 's' };
                if (R === 0) ws[addr].s = titleStyle;
                else if (R === 1) ws[addr].s = reportHdrStyle;
                else if (R === totalRowIdx) ws[addr].s = totalRowStyle;
                else ws[addr].s = cellStyle;
            }
        }
        ws['!cols'] = [];
        for (let C = range.s.c; C <= range.e.c; C++) {
            ws['!cols'].push({ wch: 14 });
        }
        return ws;
    };

    // ========== DOWNLOAD FUNCTIONS ==========

    const getMonthLabel = () => {
        const [year, month] = selectedMonth.split('-').map(Number);
        const date = new Date(year, month - 1, 1);
        return date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
    };

    // Download full master Excel with all 6 sheets
    const downloadFullMasterExcel = () => {
        const wb = XLSX.utils.book_new();

        // MS Sheet
        const msWs = buildStyledSheet(generateMSSheetRows(), { title: 'MS', nozzles: MS_NOZZLES });
        XLSX.utils.book_append_sheet(wb, msWs, 'MS');

        // HSD 1 Sheet
        const hsd1Ws = buildStyledSheet(generateFuelSheetRows(HSD1_CONFIG), HSD1_CONFIG);
        XLSX.utils.book_append_sheet(wb, hsd1Ws, 'HSD 1');

        // HSD 2 Sheet
        const hsd2Ws = buildStyledSheet(generateFuelSheetRows(HSD2_CONFIG), HSD2_CONFIG);
        XLSX.utils.book_append_sheet(wb, hsd2Ws, 'HSD 2');

        // XG Sheet
        const xgWs = buildStyledSheet(generateFuelSheetRows(XG_CONFIG), XG_CONFIG);
        XLSX.utils.book_append_sheet(wb, xgWs, 'XG');

        // XP95 Sheet
        const xp95Ws = buildStyledSheet(generateFuelSheetRows(XP95_CONFIG), XP95_CONFIG);
        XLSX.utils.book_append_sheet(wb, xp95Ws, 'XP95');

        // REPORT Sheet
        const reportWs = buildReportStyledSheet(generateReportSheetRows());
        XLSX.utils.book_append_sheet(wb, reportWs, 'REPORT');

        XLSX.writeFile(wb, `DSR_Master_${getMonthLabel().replace(' ', '_')}.xlsx`);
    };

    // Download single active sheet
    const downloadSingleSheet = () => {
        const wb = XLSX.utils.book_new();
        let ws;
        let sheetName;

        switch (activeTab) {
            case 'MS':
                ws = buildStyledSheet(generateMSSheetRows(), { title: 'MS', nozzles: MS_NOZZLES });
                sheetName = 'MS';
                break;
            case 'HSD1':
                ws = buildStyledSheet(generateFuelSheetRows(HSD1_CONFIG), HSD1_CONFIG);
                sheetName = 'HSD 1';
                break;
            case 'HSD2':
                ws = buildStyledSheet(generateFuelSheetRows(HSD2_CONFIG), HSD2_CONFIG);
                sheetName = 'HSD 2';
                break;
            case 'XG':
                ws = buildStyledSheet(generateFuelSheetRows(XG_CONFIG), XG_CONFIG);
                sheetName = 'XG';
                break;
            case 'XP95':
                ws = buildStyledSheet(generateFuelSheetRows(XP95_CONFIG), XP95_CONFIG);
                sheetName = 'XP95';
                break;
            case 'REPORT':
                ws = buildReportStyledSheet(generateReportSheetRows());
                sheetName = 'REPORT';
                break;
            default:
                ws = buildStyledSheet(generateMSSheetRows(), { title: 'MS', nozzles: MS_NOZZLES });
                sheetName = 'MS';
        }

        XLSX.utils.book_append_sheet(wb, ws, sheetName);
        XLSX.writeFile(wb, `DSR_${sheetName.replace(' ', '_')}_${getMonthLabel().replace(' ', '_')}.xlsx`);
    };

    // ========== RENDER ACTIVE TAB ==========
    const renderTabContent = () => {
        switch (activeTab) {
            case 'MS': return renderMSSheet();
            case 'HSD1': return renderFuelSheet(HSD1_CONFIG);
            case 'HSD2': return renderFuelSheet(HSD2_CONFIG);
            case 'XG': return renderFuelSheet(XG_CONFIG);
            case 'XP95': return renderFuelSheet(XP95_CONFIG);
            case 'REPORT': return renderReportSheet();
            default: return renderMSSheet();
        }
    };

    return (
        <div className="space-y-5">
            {/* ========== HEADER ========== */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-purple-900 to-slate-900 p-6 shadow-2xl">
                <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 25% 50%, rgba(168,85,247,0.4) 0%, transparent 50%), radial-gradient(circle at 75% 50%, rgba(99,102,241,0.3) 0%, transparent 50%)' }} />
                <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                        <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
                            <span className="w-10 h-10 bg-purple-500/20 backdrop-blur rounded-xl flex items-center justify-center">
                                <ClipboardList className="w-5 h-5 text-purple-300" />
                            </span>
                            DSR Master Sheet
                        </h2>
                        <p className="text-purple-300/80 text-sm mt-2 ml-[52px]">
                            Daily Sales Register — View-only, auto-filled from Daily Data
                        </p>
                    </div>
                    <div className="flex items-center gap-3 ml-[52px] md:ml-0">
                        <div className="flex items-center bg-white/10 backdrop-blur-sm rounded-xl px-4 py-2.5 border border-white/20 hover:bg-white/15 transition-colors">
                            <Calendar className="w-4 h-4 text-purple-300 mr-2 flex-shrink-0" />
                            <select
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(e.target.value)}
                                className="bg-transparent text-white text-sm font-medium focus:outline-none cursor-pointer"
                                style={{ colorScheme: 'dark' }}
                            >
                                {getMonthOptions().map(opt => (
                                    <option key={opt.value} value={opt.value} className="bg-gray-800 text-white">{opt.label}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* ========== TOOLBAR: TABS + DOWNLOADS ========== */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
                    {/* Sheet Tabs */}
                    <div className="flex items-center gap-1.5 px-4 py-3 overflow-x-auto">
                        {tabs.map(tab => {
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`relative px-5 py-2 text-sm font-semibold rounded-xl transition-all duration-200 whitespace-nowrap
                                        ${isActive
                                            ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-200/50 scale-[1.02]'
                                            : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
                                        }`}
                                >
                                    {isActive && (
                                        <span className={`absolute -top-1 -right-1 w-3 h-3 rounded-full ${tab.color} border-2 border-white shadow-sm`} />
                                    )}
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Download Buttons */}
                    <div className="flex items-center gap-2 px-4 py-3 lg:border-l border-t lg:border-t-0 border-gray-100 bg-gray-50/50 lg:bg-transparent">
                        <button
                            onClick={downloadSingleSheet}
                            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl hover:from-blue-600 hover:to-blue-700 transition-all text-xs font-semibold shadow-sm hover:shadow-md active:scale-95"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Download {tabs.find(t => t.id === activeTab)?.label}
                        </button>
                        <button
                            onClick={downloadFullMasterExcel}
                            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-xl hover:from-emerald-600 hover:to-emerald-700 transition-all text-xs font-semibold shadow-sm hover:shadow-md active:scale-95"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Download All
                        </button>
                    </div>
                </div>
            </div>

            {/* ========== SHEET CONTENT ========== */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="p-3 md:p-4">
                    {renderTabContent()}
                </div>
            </div>

            {/* ========== INFO BOX ========== */}
            <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-100/80 rounded-2xl p-5">
                <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                        <AlertCircle className="w-4 h-4 text-purple-600" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-purple-900 text-sm mb-2">How DSR Works</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1.5 text-xs text-purple-700/90">
                            <p>• <strong>View Only</strong> — Auto-fills from Daily Data</p>
                            <p>• <strong>Nozzle Readings</strong> — Day open → Night close</p>
                            <p>• <strong>Sale</strong> = Total nozzle sell - Testing</p>
                            <p>• <strong>Amount</strong> = Sale × Rate (from Dashboard)</p>
                            <p>• <strong>6 Sheets</strong> — MS, HSD 1, HSD 2, XG, XP95, REPORT</p>
                            <p>• <strong>Download</strong> — Single sheet or all at once</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function Reports() {
    const [selectedReport, setSelectedReport] = useState(null);

    const reportOptions = [
        {
            id: 'daily',
            title: 'Daily Report',
            description: 'View and export daily sales, collections, and fuel stock data',
            icon: FileText,
            color: 'from-blue-500 to-blue-700',
            bgColor: 'bg-blue-50',
            iconColor: 'text-blue-600'
        },
        {
            id: 'monthly',
            title: 'Monthly Report',
            description: 'Comprehensive monthly summary with trends and analytics',
            icon: Calendar,
            color: 'from-green-500 to-green-700',
            bgColor: 'bg-green-50',
            iconColor: 'text-green-600'
        },
        {
            id: 'dsr',
            title: 'DSR Sheet',
            description: 'Daily Sales Register with detailed breakdown of all transactions',
            icon: ClipboardList,
            color: 'from-purple-500 to-purple-700',
            bgColor: 'bg-purple-50',
            iconColor: 'text-purple-600'
        }
    ];

    // Render selected report
    const renderSelectedReport = () => {
        switch (selectedReport) {
            case 'daily':
                return <DailyReport />;
            case 'monthly':
                return <MonthlyReport />;
            case 'dsr':
                return <DSRSheet />;
            default:
                return null;
        }
    };

    // If a report is selected, show that report
    if (selectedReport) {
        return (
            <div className="max-w-full mx-auto">
                {/* Back Button */}
                <button
                    onClick={() => setSelectedReport(null)}
                    className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-6 transition-colors"
                >
                    <ArrowLeft className="w-5 h-5" />
                    <span className="font-medium">Back to Reports</span>
                </button>

                {/* Selected Report Content */}
                {renderSelectedReport()}
            </div>
        );
    }

    // Main report selection view
    return (
        <div className="max-w-full mx-auto">
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-purple-700 rounded-xl p-6 mb-8 shadow-lg">
                <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">
                    Reports & Analytics
                </h1>
                <p className="text-indigo-100 text-sm">
                    Generate and export detailed reports for your petrol pump operations
                </p>
            </div>

            {/* Report Options Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {reportOptions.map((report) => {
                    const IconComponent = report.icon;
                    return (
                        <button
                            key={report.id}
                            onClick={() => setSelectedReport(report.id)}
                            className="group bg-white rounded-xl shadow-lg p-6 text-left hover:shadow-xl transition-all duration-300 border border-gray-100 hover:border-transparent hover:-translate-y-1"
                        >
                            {/* Icon */}
                            <div className={`w-14 h-14 ${report.bgColor} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                                <IconComponent className={`w-7 h-7 ${report.iconColor}`} />
                            </div>

                            {/* Title */}
                            <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center justify-between">
                                {report.title}
                                <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-gray-600 group-hover:translate-x-1 transition-all" />
                            </h3>

                            {/* Description */}
                            <p className="text-gray-500 text-sm">
                                {report.description}
                            </p>

                            {/* Gradient Bottom Bar */}
                            <div className={`h-1 w-0 group-hover:w-full bg-gradient-to-r ${report.color} mt-4 rounded-full transition-all duration-300`} />
                        </button>
                    );
                })}
            </div>

            {/* Info Box */}
            <div className="mt-8 bg-gray-50 border border-gray-200 rounded-xl p-4">
                <h3 className="font-semibold text-gray-800 mb-2">Available Reports:</h3>
                <ul className="text-sm text-gray-600 space-y-1">
                    <li>• <strong>Daily Report</strong> - Complete day-wise breakdown of sales, collections, and stock</li>
                    <li>• <strong>Monthly Report</strong> - Month-end summary with totals and trends</li>
                    <li>• <strong>DSR Sheet</strong> - Daily Sales Register for regulatory compliance</li>
                </ul>
            </div>
        </div>
    );
}

export default Reports;
