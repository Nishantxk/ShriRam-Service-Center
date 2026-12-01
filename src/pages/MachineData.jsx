import React, { useState, useEffect } from 'react';
import { Download, Save, Calendar } from 'lucide-react';
import { FUEL_TANKS, lookupDipChart } from '../utils/dipCharts';
import localStorageService from '../services/localStorage.service';

function MachineData() {
    // Date state
    const [selectedDate, setSelectedDate] = useState(() => {
        const today = new Date();
        return today.toISOString().split('T')[0];
    });

    // Initialize fuel data state
    const getEmptyFuelData = () => {
        const data = {};
        FUEL_TANKS.forEach(tank => {
            data[tank.id] = {
                openingStock: 0,
                received: 0,
                netSales: 0,
                closingStock: 0,
                dipScale: '',
                volumeLtr: 0,
                dipDifference: 0,
                tankCapacity: tank.capacity
            };
        });
        return data;
    };

    const [fuelData, setFuelData] = useState(getEmptyFuelData);

    // Load saved data when date changes
    useEffect(() => {
        loadDataForDate(selectedDate);
    }, [selectedDate]);

    // Load data from localStorage
    const loadDataForDate = (date) => {
        const savedData = localStorage.getItem(`machineData_${date}`);
        if (savedData) {
            try {
                const parsed = JSON.parse(savedData);
                setFuelData(parsed);
            } catch (e) {
                console.error('Error loading machine data:', e);
                setFuelData(getEmptyFuelData());
            }
        } else {
            setFuelData(getEmptyFuelData());
        }
    };

    // Update fuel data field
    const updateFuelField = (tankId, field, value) => {
        setFuelData(prev => {
            const newData = { ...prev };
            const tankData = { ...newData[tankId] };
            tankData[field] = parseFloat(value) || 0;

            // Auto-calculate closing stock
            if (field === 'openingStock' || field === 'received' || field === 'netSales') {
                tankData.closingStock = tankData.openingStock + tankData.received - tankData.netSales;
            }

            // DIP lookup when dipScale changes
            if (field === 'dipScale') {
                tankData.dipScale = value;
                const tank = FUEL_TANKS.find(t => t.id === tankId);
                if (tank && value) {
                    const lookup = lookupDipChart(value, tank.capacity);
                    tankData.volumeLtr = lookup.volume;
                    tankData.dipDifference = lookup.diff;
                } else {
                    tankData.volumeLtr = 0;
                    tankData.dipDifference = 0;
                }
            }

            newData[tankId] = tankData;
            return newData;
        });
    };

    // Save data to localStorage
    const saveData = () => {
        try {
            localStorage.setItem(`machineData_${selectedDate}`, JSON.stringify(fuelData));
            alert(`✅ Machine Data saved successfully for ${selectedDate}!`);
        } catch (e) {
            console.error('Error saving machine data:', e);
            alert('❌ Error saving data. Please try again.');
        }
    };

    // Export to CSV
    const exportToCSV = () => {
        let csv = 'Fuel,Opening Stock (L),Received (L),Net Sales (L),Closing Stock (L),DIP Scale (CM/MM),Volume LTR (AUTO),DIP Difference (L),Tank Capacity (L)\n';

        FUEL_TANKS.forEach(tank => {
            const data = fuelData[tank.id];
            csv += `${tank.name} (${tank.machines.join(', ')}),`;
            csv += `${data.openingStock},`;
            csv += `${data.received},`;
            csv += `${data.netSales},`;
            csv += `${data.closingStock},`;
            csv += `${data.dipScale},`;
            csv += `${data.volumeLtr},`;
            csv += `${data.dipDifference},`;
            csv += `${tank.capacity}\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `machine_data_${selectedDate}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    // Check if closing stock is low (less than 5000L)
    const isLowStock = (closingStock) => closingStock < 5000;

    return (
        <div className="max-w-full mx-auto">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-800 rounded-xl p-6 mb-6 shadow-lg">
                <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">
                    Daily Fuel Stock Reconciliation (24 Hrs)
                </h1>
                <p className="text-blue-100 text-sm">
                    Enter daily figures and tank DIP for real-time stock variance checking
                </p>
            </div>

            {/* Controls */}
            <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
                <div className="flex items-center gap-2">
                    <label className="text-gray-600 text-sm font-medium">Date of Entry</label>
                    <div className="relative">
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>
                </div>
                <button
                    onClick={exportToCSV}
                    className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                >
                    <Download className="w-4 h-4" />
                    Download to Excel (CSV)
                </button>
            </div>

            {/* Data Table */}
            <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-6">
                <div className="p-4 border-b border-gray-200">
                    <h2 className="text-lg font-semibold text-gray-800">
                        Daily Stock and Tank DIP Entry (Litres)
                    </h2>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-200">
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Fuel
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Opening Stock (L)
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Received (L)
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Net Sales (L)
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    <span className="text-red-600">Closing Stock (L)</span>
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    DIP Scale (CM/MM)
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Volume LTR (AUTO)
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    DIP Difference (L)
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Tank Capacity (L)
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {FUEL_TANKS.map(tank => {
                                const data = fuelData[tank.id];
                                const lowStock = isLowStock(data.closingStock);

                                return (
                                    <tr key={tank.id} className="hover:bg-gray-50">
                                        {/* Fuel Name */}
                                        <td className="px-4 py-4">
                                            <div className="font-semibold text-gray-800">{tank.name}</div>
                                            <div className="text-xs text-gray-500">({tank.machines.join(', ')})</div>
                                        </td>

                                        {/* Opening Stock */}
                                        <td className="px-4 py-3">
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={data.openingStock || ''}
                                                onChange={(e) => updateFuelField(tank.id, 'openingStock', e.target.value)}
                                                placeholder="0.00"
                                                className="w-24 px-3 py-2 border border-gray-300 rounded-lg text-center focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                            />
                                        </td>

                                        {/* Received */}
                                        <td className="px-4 py-3">
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={data.received || ''}
                                                onChange={(e) => updateFuelField(tank.id, 'received', e.target.value)}
                                                placeholder="0.00"
                                                className="w-24 px-3 py-2 border border-gray-300 rounded-lg text-center focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                            />
                                        </td>

                                        {/* Net Sales */}
                                        <td className="px-4 py-3">
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={data.netSales || ''}
                                                onChange={(e) => updateFuelField(tank.id, 'netSales', e.target.value)}
                                                placeholder="0.00"
                                                className="w-24 px-3 py-2 border border-gray-300 rounded-lg text-center focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                            />
                                        </td>

                                        {/* Closing Stock (Auto-calculated) */}
                                        <td className="px-4 py-3">
                                            <div className={`w-24 px-3 py-2 rounded-lg text-center font-semibold mx-auto ${lowStock
                                                ? 'bg-red-100 text-red-700 border border-red-300'
                                                : 'bg-red-50 text-red-600 border border-red-200'
                                                }`}>
                                                {data.closingStock.toFixed(2)}
                                            </div>
                                        </td>

                                        {/* DIP Scale */}
                                        <td className="px-4 py-3">
                                            <input
                                                type="number"
                                                step="1"
                                                min="1"
                                                max={tank.capacity === 15000 ? 193 : 210}
                                                value={data.dipScale || ''}
                                                onChange={(e) => {
                                                    const intValue = Math.floor(parseFloat(e.target.value) || 0);
                                                    updateFuelField(tank.id, 'dipScale', intValue > 0 ? intValue : '');
                                                }}
                                                onKeyDown={(e) => {
                                                    if (e.key === '.' || e.key === ',') {
                                                        e.preventDefault();
                                                    }
                                                }}
                                                placeholder="0"
                                                className="w-24 px-3 py-2 border border-gray-300 rounded-lg text-center focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                            />
                                        </td>

                                        {/* Volume LTR (Auto from DIP chart) */}
                                        <td className="px-4 py-3">
                                            <div className="w-24 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-center text-blue-700 font-medium mx-auto">
                                                {data.volumeLtr.toFixed(2)}
                                            </div>
                                        </td>

                                        {/* DIP Difference (Auto from DIP chart) */}
                                        <td className="px-4 py-3">
                                            <div className="w-24 px-3 py-2 bg-gray-100 border border-gray-200 rounded-lg text-center text-gray-700 font-medium mx-auto">
                                                {data.dipDifference.toFixed(2)}
                                            </div>
                                        </td>

                                        {/* Tank Capacity */}
                                        <td className="px-4 py-3">
                                            <div className="text-center text-gray-600 font-medium">
                                                {tank.capacity.toLocaleString('en-IN')}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-center">
                <button
                    onClick={saveData}
                    className="flex items-center gap-3 bg-green-600 text-white px-8 py-4 rounded-xl text-lg font-bold hover:bg-green-700 transition-colors shadow-lg"
                >
                    <Save className="w-6 h-6" />
                    Save Machine Data
                </button>
            </div>

            {/* Info Box */}
            <div className="mt-6 bg-blue-50 border border-blue-200 rounded-xl p-4">
                <h3 className="font-semibold text-blue-800 mb-2">How it works:</h3>
                <ul className="text-sm text-blue-700 space-y-1">
                    <li>• <strong>Closing Stock</strong> = Opening Stock + Received - Net Sales (auto-calculated)</li>
                    <li>• Enter <strong>DIP Scale</strong> reading from tank gauge to auto-populate Volume and Difference from chart</li>
                    <li>• <strong>Low stock warning</strong>: Tanks below 5,000L are highlighted in red</li>
                    <li>• XP95 uses 15,000L tank chart, others use 20,000L tank chart</li>
                </ul>
            </div>
        </div>
    );
}

export default MachineData;
