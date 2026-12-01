import React, { useState } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import {
    Home,
    FileText,
    Settings,
    CreditCard,
    Users,
    BarChart3,
    User,
    Menu,
    X
} from 'lucide-react';

// Import pages
import Dashboard from './pages/Dashboard';
import DailyDataNew from './pages/DailyDataNew';
import BorrowerData from './pages/BorrowerData';
import WorkerData from './pages/WorkerData';
import MachineData from './pages/MachineData';
import Reports from './pages/Reports';
import Profile from './pages/Profile';

// Navigation configuration
const navigationItems = [
    { path: '/', name: 'Dashboard', icon: Home, color: 'text-blue-600' },
    { path: '/daily-data', name: 'Daily Data', icon: FileText, color: 'text-yellow-600' },
    { path: '/borrower-data', name: 'Borrower Data', icon: CreditCard, color: 'text-rose-600' },
    { path: '/worker-data', name: 'Worker Data', icon: Users, color: 'text-cyan-600' },
    { path: '/machine-data', name: 'Machine Data', icon: Settings, color: 'text-indigo-600' },
    { path: '/reports', name: 'Reports', icon: BarChart3, color: 'text-emerald-600' },
    { path: '/profile', name: 'Profile', icon: User, color: 'text-purple-600' }
];

function App() {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const location = useLocation();

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    return (
        <div className="flex h-screen bg-gray-50 overflow-hidden">
            {/* Sidebar */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-2xl transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
                    } lg:translate-x-0 lg:static lg:inset-0`}
            >
                {/* Sidebar Header */}
                <div className="flex items-center justify-between p-4 border-b border-gray-200">
                    <h2 className="text-xl font-bold text-gray-800">Menu</h2>
                    <button
                        onClick={toggleSidebar}
                        className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition"
                    >
                        <X className="w-6 h-6 text-gray-600" />
                    </button>
                </div>

                {/* Navigation Links */}
                <nav className="p-4 space-y-2 overflow-y-auto h-[calc(100vh-73px)]">
                    {navigationItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = location.pathname === item.path;

                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                onClick={() => setIsSidebarOpen(false)}
                                className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 ${isActive
                                    ? 'bg-blue-50 border-l-4 border-blue-600 text-blue-700 font-semibold shadow-md'
                                    : 'hover:bg-gray-100 text-gray-700'
                                    }`}
                            >
                                <Icon className={`w-5 h-5 ${isActive ? 'text-blue-600' : item.color}`} />
                                <span>{item.name}</span>
                            </Link>
                        );
                    })}
                </nav>
            </aside>

            {/* Overlay for mobile */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
                    onClick={toggleSidebar}
                />
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Top Bar */}
                <header className="bg-white shadow-md z-10">
                    <div className="flex items-center justify-between px-4 py-3">
                        <div className="flex items-center space-x-4">
                            <button
                                onClick={toggleSidebar}
                                className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition"
                            >
                                <Menu className="w-6 h-6 text-gray-600" />
                            </button>
                            <h1 className="text-xl sm:text-2xl font-bold text-gray-800">
                                <span className="text-orange-600">ShriRam</span> Services Center
                            </h1>
                        </div>
                        <p className="hidden sm:block text-sm text-gray-600">Begumpur, Maharashtra</p>
                    </div>
                </header>

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto p-2 sm:p-3">
                    <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/daily-data" element={<DailyDataNew />} />
                        <Route path="/borrower-data" element={<BorrowerData />} />
                        <Route path="/worker-data" element={<WorkerData />} />
                        <Route path="/machine-data" element={<MachineData />} />
                        <Route path="/reports" element={<Reports />} />
                        <Route path="/profile" element={<Profile />} />
                    </Routes>
                </main>
            </div>
        </div>
    );
}

export default App;
