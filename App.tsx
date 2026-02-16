
import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Calculator,
  FileBarChart,
  Users,
  LogOut,
  ChevronDown,
  Briefcase,
  Settings,
  Landmark,
  Database,
  Search,
  Bell,
  Save,
  X,
  AlertTriangle,
  CheckCircle,
  Info,
  Trash2,
  ClipboardList,
  Sun,
  Moon,
  TrendingUp,
  RefreshCw,
  Sparkles,
  Menu,
  ChevronRight
} from 'lucide-react';

import { Dashboard } from './pages/Dashboard';
import Sales from './pages/Sales';
import Inventory from './pages/Inventory';
import Accounting from './pages/Accounting';
import Financial from './pages/Financial';
import Reports from './pages/Reports';
import UserManagement from './pages/UserManagement';
import CompanySettings from './pages/CompanySettings';
import Login from './pages/Login';
import Claim from './pages/Claim';
import SyncSettings from './pages/SyncSettings';
import { AIChatModal } from './components/AIChatModal';

import { User, ModuleType } from './types';
import {
  getCompanyProfile,
  initERP,
  setSessionUser,
  getProducts,
  globalSearch,
  SearchResult,
  processAIIntent
} from './services/erpService';
import { getSyncStatus } from './services/syncService';
import { NotificationProvider, useNotification } from './contexts/NotificationContext';
import { getAIIntentFromGemini } from './services/aiService';

type Page = ModuleType;

const AppContent = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentPage, setCurrentPage] = useState<Page>('DASHBOARD');
  const [financialTab, setFinancialTab] = useState<'CASH' | 'BANK'>('CASH');
  const [salesTab, setSalesTab] = useState<'INVOICES' | 'PARTNERS' | 'QUOTATIONS' | 'LEDGER' | 'DAILY_REPORT'>('INVOICES');
  const [inventoryTab, setInventoryTab] = useState<'LIST' | 'REPORT' | 'BRANDS' | 'LEDGER'>('LIST');
  const [reportTab, setReportTab] = useState<'BS' | 'PL'>('BS');
  const [claimTab, setClaimTab] = useState<'ACCOUNTS' | 'CUSTOMER' | 'COMPANY' | 'RECEIVED' | 'REPORT'>('CUSTOMER');
  const [salesReportEntityId, setSalesReportEntityId] = useState<string | null>(null);
  const [initialFilter, setInitialFilter] = useState<string | undefined>(undefined);
  const [companyProfile, setCompanyProfile] = useState(getCompanyProfile());
  const [isDBReady, setIsDBReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Navigation & Dirty State Control
  const [navigationCounter, setNavigationCounter] = useState(0);
  const [isDirty, setIsDirty] = useState(false);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [syncStatus, setSyncStatus] = useState(getSyncStatus());
  useEffect(() => {
    const handleSync = (e: any) => setSyncStatus(e.detail);
    window.addEventListener('sync-status-changed', handleSync);
    return () => window.removeEventListener('sync-status-changed', handleSync);
  }, []);

  // Global Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Notification Dropdown State
  const [showNotifications, setShowNotifications] = useState(false);
  const notifDropdownRef = useRef<HTMLDivElement>(null);

  // Keyboard Navigation for Search
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSearchResults) return;

    if (e.key === 'ArrowDown') {
      setSelectedIndex(prev => (prev < searchResults.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : prev));
    } else if (e.key === 'Enter' && selectedIndex >= 0) {
      handleSearchResultClick(searchResults[selectedIndex]);
    } else if (e.key === 'Escape') {
      setShowSearchResults(false);
    }
  };

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchQuery.trim().length > 0) {
        // 1. Get Local Results immediately
        const localResults = globalSearch(searchQuery);
        setSearchResults(localResults);
        setShowSearchResults(true);
        setSelectedIndex(-1);

        // 2. If Online, try AI for Intent Extraction
        if (isOnline) {
          setIsAiLoading(true);
          try {
            const aiResponse = await getAIIntent(searchQuery);
            if (aiResponse) {
              const aiData = processAIIntent(aiResponse.intent, aiResponse.keyword);
              setSearchResults(prev => {
                const combined = [...aiData, ...prev];
                return Array.from(new Map(combined.map(item => [item.id, item])).values());
              });
            }
          } catch (err) {
            console.warn("AI Search failed, falling back to local only.");
          } finally {
            setIsAiLoading(false);
          }
        }
      } else if (searchQuery === '' && showSearchResults) {
        // Show suggestions on focus/empty query
        setSearchResults(globalSearch(''));
        setSelectedIndex(-1);
      } else {
        setSearchResults([]);
        setShowSearchResults(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, isOnline, showSearchResults]);

  // Simulated AI Intent Extractor
  // In a real app, this would be a fetch() call to a secure backend or edge function
  const getAIIntent = async (query: string) => {
    const q = query.toLowerCase().trim();

    // 1. Online Mode: Try Gemini
    if (isOnline) {
      const geminiResult = await getAIIntentFromGemini(query);
      if (geminiResult) return geminiResult;
    }

    // 2. Offline Mode / Fallback: Rule-based logic
    if (q.includes('unpaid') || q.includes('pending') || q.includes('not paid') || q.includes('due invoice')) {
      return { intent: 'UNPAID_INVOICES' as any, keyword: '' };
    }
    if (q.includes('highest sale') || q.includes('best customer') || q.includes('top customer')) {
      return { intent: 'HIGHEST_SALE_CUSTOMER' as any, keyword: '' };
    }
    if (q.includes('today cash') || q.includes('cash report') || q.includes('daily cash')) {
      return { intent: 'TODAY_CASH_REPORT' as any, keyword: '' };
    }
    if (q.includes('top product') || q.includes('best selling')) {
      return { intent: 'TOP_PRODUCTS' as any, keyword: '' };
    }

    if (q.includes('owe') || q.includes('balance') || q.includes('how much')) {
      return { intent: 'CUSTOMER_BALANCE' as any, keyword: query.replace(/how much|owe|me|does|is|the|balance/g, '').trim() };
    }
    if (q.includes('stock') || q.includes('have') || q.includes('many')) {
      return { intent: 'STOCK_CHECK' as any, keyword: query.replace(/how many|do we|have|stock|of|the/g, '').trim() };
    }
    if (q.includes('invoice') || q.includes('bill')) {
      return { intent: 'INVOICE_QUERY' as any, keyword: query.replace(/invoice|bill|show|me/g, '').trim() };
    }
    return null;
  };

  const handleSearchResultClick = (result: SearchResult) => {
    setShowSearchResults(false);
    setSearchQuery('');

    if (result.type === 'ACTION' && result.payload?.action === 'NAVIGATE') {
      navigateTo(result.payload.page, result.payload.params);
    } else if (result.type === 'PRODUCT') {
      navigateTo('INVENTORY'); // For now, navigate to list
    } else if (result.type === 'CUSTOMER' || result.type === 'SUPPLIER') {
      navigateTo(result.type === 'CUSTOMER' ? 'SALES' : 'PURCHASE', { tab: 'PARTNERS' });
    } else if (result.type === 'INVOICE') {
      navigateTo(result.payload.type === 'SALES' ? 'SALES' : 'PURCHASE', { tab: 'INVOICES' });
    } else if (result.type === 'USER') {
      navigateTo('USERS');
    }
  };

  const initRan = useRef(false);

  const { showNotification, notifications, unreadCount, markAllAsRead, removeNotification, clearAll } = useNotification();

  // Global Low Stock Alert Check Removed by User Request


  useEffect(() => {
    // Prevent double-initialization in React StrictMode
    if (initRan.current) return;
    initRan.current = true;

    const startUp = async () => {
      try {
        await initERP();
        setCompanyProfile(getCompanyProfile()); // Update state with loaded data from DB
        setIsDBReady(true);
      } catch (e: any) {
        console.error("Failed to load ERP DB", e);
        setDbError(e.message || "Unknown Database Error");
        setIsDBReady(true);
      }
    };
    startUp();
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);

    // Close dropdown on click outside
    const handleClickOutside = (event: MouseEvent) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchResults(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Theme Toggle Logic
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const refreshProfile = () => {
    setCompanyProfile(getCompanyProfile());
  };

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    setSessionUser(user);
  }

  const handleLogout = () => {
    setCurrentUser(null);
    setSessionUser(null);
    setCurrentPage('DASHBOARD');
  };

  const handleBellClick = () => {
    setShowNotifications(!showNotifications);
    if (!showNotifications && unreadCount > 0) {
      markAllAsRead();
    }
  };

  const timeAgo = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    let interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " hours ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " mins ago";
    return "Just now";
  };

  if (!isDBReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600 dark:bg-slate-900 dark:text-slate-300">
        <div className="relative">
          <div className="absolute inset-0 bg-blue-500 rounded-full blur-xl opacity-20 animate-pulse"></div>
          <Database className="relative z-10 animate-bounce mb-4 text-blue-600" size={48} />
        </div>
        <h2 className="text-xl font-bold font-heading">Initializing ERP Engine...</h2>
        <p className="text-sm text-slate-400">Loading secure environment</p>
      </div>
    );
  }

  if (dbError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-red-50 text-red-800 p-8 text-center">
        <Database size={48} className="text-red-600 mb-4" />
        <h2 className="text-2xl font-bold mb-2">Storage Access Error</h2>
        <p className="max-w-md mb-6">{dbError}. Please disable Incognito mode or check browser permissions.</p>
        <button onClick={() => window.location.reload()} className="bg-red-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-red-700 transition-colors shadow-lg">
          Reload System
        </button>
      </div>
    );
  }

  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  const hasPermission = (module: ModuleType) => {
    if (currentUser.role === 'ADMIN') return true;
    if (module === 'COMPANY_PROFILE') return currentUser.permissions.includes('USERS');
    return currentUser.permissions.includes(module);
  };

  const navigateTo = (page: Page, params?: any) => {
    // Unsaved Changes Warning
    if (isDirty) {
      if (!window.confirm("You have unsaved changes. Are you sure you want to leave without saving?")) {
        return;
      }
      setIsDirty(false);
    }

    setNavigationCounter(prev => prev + 1);
    setCurrentPage(page);
    setInitialFilter(params?.filter);

    if (page === 'FINANCIAL' && params?.tab) {
      setFinancialTab(params.tab);
    }

    if (page === 'INVENTORY') {
      if (params?.tab) {
        setInventoryTab(params.tab);
      } else {
        setInventoryTab('LIST');
      }
    }

    if (page === 'REPORTS' && params?.tab) {
      setReportTab(params.tab);
    }

    if (page === 'CLAIM' && params?.tab) {
      setClaimTab(params.tab);
    }

    if (page === 'SALES' || page === 'PURCHASE' || page === 'ACCOUNTING' || page === 'INVENTORY') {
      if (params?.tab) {
        setSalesTab(params.tab);
      } else {
        setSalesTab('INVOICES');
      }

      if (params?.entityId) {
        setSalesReportEntityId(params.entityId);
      } else {
        setSalesReportEntityId(null);
      }
    }

    setIsMobileMenuOpen(false);
  };

  (window as any).navigateTo = navigateTo;

  const renderPage = () => {
    if (!hasPermission(currentPage)) {
      return (
        <div className="flex flex-col items-center justify-center h-[60vh] text-gray-400">
          <div className="bg-gray-100 p-6 rounded-full mb-4">
            <Users size={48} />
          </div>
          <h2 className="text-xl font-bold text-gray-700">Access Restricted</h2>
        </div>
      );
    }

    const PageMap: Record<Page, React.ReactNode> = {
      'DASHBOARD': <Dashboard onNavigate={navigateTo} />,
      'SALES': <div key={`SALES-${navigationCounter}`} className="h-full"><Sales setIsDirty={setIsDirty} type="SALES" initialTab={salesTab} initialPartnerId={salesReportEntityId} initialFilter={initialFilter} /></div>,
      'PURCHASE': <div key={`PURCHASE-${navigationCounter}`} className="h-full"><Sales setIsDirty={setIsDirty} type="PURCHASE" initialTab={salesTab} initialFilter={initialFilter} /></div>,
      'CLAIM': <div key={`CLAIM-${navigationCounter}`} className="h-full"><Claim setIsDirty={setIsDirty} activeTab={claimTab} /></div>,
      'INVENTORY': <div key={`INVENTORY-${navigationCounter}`} className="h-full"><Inventory setIsDirty={setIsDirty} initialTab={inventoryTab} initialFilter={initialFilter} initialEntityId={salesReportEntityId || undefined} /></div>,
      'ACCOUNTING': <div key={`ACCOUNTING-${navigationCounter}`} className="h-full"><Accounting setIsDirty={setIsDirty} initialTab={currentPage === 'ACCOUNTING' ? (salesTab as any) : undefined} initialEntityId={salesReportEntityId || undefined} /></div>,
      'FINANCIAL': <div key={`FINANCIAL-${navigationCounter}`} className="h-full"><Financial setIsDirty={setIsDirty} initialTab={financialTab} /></div>,
      'REPORTS': <div key={`REPORTS-${navigationCounter}`} className="h-full"><Reports initialTab={reportTab} /></div>,
      'USERS': <UserManagement />,
      'COMPANY_PROFILE': <CompanySettings onUpdate={refreshProfile} />,
      'SYNC_SETTINGS': <SyncSettings />
    };

    return PageMap[currentPage] || <Dashboard onNavigate={navigateTo} />;
  };

  const NavItem = ({ label, page, icon: Icon, subItems, activeOverride }: { label: string, page: Page | 'NONE', icon: any, subItems?: { label: string, onClick: () => void }[], activeOverride?: boolean }) => {
    if (page !== 'NONE' && !hasPermission(page)) return null;
    const isActive = activeOverride !== undefined ? activeOverride : currentPage === page;

    return (
      <div className="relative group h-full flex items-center px-1">
        <button
          onClick={() => page !== 'NONE' && navigateTo(page)}
          className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg transition-all duration-300 ${isActive
            ? 'text-blue-600 bg-blue-50/80 font-semibold shadow-sm ring-1 ring-blue-100 dark:bg-blue-900/30 dark:ring-blue-800'
            : 'text-slate-600 hover:text-blue-600 hover:bg-white/50 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-slate-800'
            }`}
        >
          <Icon size={16} className={`transition-transform duration-300 ${isActive ? 'scale-110' : 'group-hover:scale-110'}`} />
          <span className="text-sm">{label}</span>
          {subItems && <ChevronDown size={12} className="opacity-50 group-hover:opacity-100 transition-opacity" />}
        </button>

        {subItems && (
          <div className="absolute top-full left-0 pt-2 w-56 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto transition-all duration-200 z-50">
            <div className="bg-white/90 backdrop-blur-xl rounded-xl shadow-premium border border-white/50 p-1.5 overflow-hidden dark:bg-slate-800/90 dark:border-slate-700">
              {subItems.map((item, idx) => (
                <button
                  key={idx}
                  onClick={(e) => { e.stopPropagation(); item.onClick(); }}
                  className="w-full text-left px-4 py-2.5 text-sm text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors flex items-center group/item dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-200 mr-2 group-hover/item:bg-blue-500 transition-colors"></span>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {isActive && (
          <div className="absolute bottom-0 left-3 right-3 h-0.5 bg-blue-500 rounded-t-full shadow-[0_-2px_6px_rgba(59,130,246,0.5)]"></div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#f1f5f9] dark:bg-slate-900 font-sans text-slate-900 dark:text-slate-100 selection:bg-blue-100 selection:text-blue-900 transition-colors duration-300">

      {/* 1. PREMIUM TOP NAVIGATION */}
      <header className={`no-print sticky top-0 z-[100] transition-all duration-300 ${scrolled ? 'bg-white/80 dark:bg-slate-900/80 backdrop-blur-md shadow-sm border-b border-white/20 dark:border-slate-700' : 'bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800'}`}>
        <div className="w-full mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">

          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3 cursor-pointer group" onClick={() => navigateTo('DASHBOARD')}>
            <div className="relative flex-shrink-0">
              {companyProfile.logoUrl ? (
                <img
                  src={companyProfile.logoUrl}
                  alt="Company Logo"
                  className="h-12 w-auto max-w-[180px] object-contain transition-transform duration-300 group-hover:scale-105"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <div className="h-10 w-10 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center text-white shadow-lg">
                  <Calculator size={20} />
                </div>
              )}
            </div>
            <div className="hidden md:block">
              <h1 className="text-lg font-extrabold font-heading text-slate-800 dark:text-white leading-tight">
                {companyProfile.name}
              </h1>
            </div>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex lg:hidden items-center ml-2">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>

          {/* Nav Menu */}
          <nav className="hidden lg:flex items-center space-x-1 h-full mx-6">
            <NavItem label="Dashboard" page="DASHBOARD" icon={LayoutDashboard} />
            <NavItem label="Sales" page="SALES" icon={ShoppingCart} subItems={[
              { label: 'Customers', onClick: () => navigateTo('SALES', { tab: 'PARTNERS' }) },
              { label: 'Invoices', onClick: () => navigateTo('SALES', { tab: 'INVOICES' }) },
              { label: 'Quotations', onClick: () => navigateTo('SALES', { tab: 'QUOTATIONS' }) },
              { label: 'Customer Ledger', onClick: () => navigateTo('SALES', { tab: 'LEDGER' }) },
              { label: 'Daily Sales Report', onClick: () => navigateTo('SALES', { tab: 'DAILY_REPORT' }) }
            ]} />
            <NavItem label="Purchase" page="PURCHASE" icon={Briefcase} subItems={[
              { label: 'Suppliers', onClick: () => navigateTo('PURCHASE', { tab: 'PARTNERS' }) },
              { label: 'Bills', onClick: () => navigateTo('PURCHASE', { tab: 'INVOICES' }) },
              { label: 'Supplier Ledger', onClick: () => navigateTo('PURCHASE', { tab: 'LEDGER' }) },
              { label: 'Daily Purchase Report', onClick: () => navigateTo('PURCHASE', { tab: 'DAILY_REPORT' }) }
            ]} />

            <NavItem label="Claim" page="CLAIM" icon={ClipboardList} subItems={[
              { label: 'Claim Accounts', onClick: () => navigateTo('CLAIM', { tab: 'ACCOUNTS' }) },
              { label: 'Customer Claim', onClick: () => navigateTo('CLAIM', { tab: 'CUSTOMER' }) },
              { label: 'Company Received', onClick: () => navigateTo('CLAIM', { tab: 'RECEIVED' }) },
              { label: 'Reports', onClick: () => navigateTo('CLAIM', { tab: 'REPORT' }) }
            ]} />

            <NavItem label="Inventory" page="INVENTORY" icon={Package} subItems={[
              { label: 'Stock Management', onClick: () => navigateTo('INVENTORY', { tab: 'LIST' }) },
              { label: 'Inventory Reports', onClick: () => navigateTo('INVENTORY', { tab: 'REPORT' }) },
              { label: 'Item Ledger', onClick: () => navigateTo('INVENTORY', { tab: 'LEDGER' }) },
              { label: 'Brands', onClick: () => navigateTo('INVENTORY', { tab: 'BRANDS' }) }
            ]} />
            <NavItem
              label="Accounting"
              page="ACCOUNTING"
              icon={Calculator}
              activeOverride={currentPage === 'ACCOUNTING' || currentPage === 'FINANCIAL'}
              subItems={[
                { label: 'General Ledger', onClick: () => navigateTo('ACCOUNTING') },
                { label: 'Cash Book', onClick: () => navigateTo('FINANCIAL', { tab: 'CASH' }) },
                { label: 'Bank Book', onClick: () => navigateTo('FINANCIAL', { tab: 'BANK' }) }
              ]}
            />
            <NavItem label="Reports" page="REPORTS" icon={FileBarChart} subItems={[
              { label: 'Balance Sheet', onClick: () => navigateTo('REPORTS', { tab: 'BS' }) },
              { label: 'Profit & Loss', onClick: () => navigateTo('REPORTS', { tab: 'PL' }) },
              { label: 'Reconciliation', onClick: () => navigateTo('REPORTS', { tab: 'RECONCILIATION' }) }
            ]} />

            {currentUser.role === 'ADMIN' && (
              <NavItem label="Settings" page="USERS" icon={Settings} subItems={[
                { label: 'Users', onClick: () => navigateTo('USERS') },
                { label: 'Company', onClick: () => navigateTo('COMPANY_PROFILE') },
                { label: 'Sync Settings', onClick: () => navigateTo('SYNC_SETTINGS') }
              ]} />
            )}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center space-x-4">
            {/* Sync Status Icon */}
            <button
              onClick={() => navigateTo('SYNC_SETTINGS')}
              className={`p-2 transition-colors ${syncStatus.status === 'SYNCING' ? 'text-blue-500 animate-spin' :
                syncStatus.status === 'ERROR' ? 'text-red-500' :
                  syncStatus.status === 'OFFLINE' ? 'text-slate-300' :
                    'text-emerald-500'
                }`}
              title={`Sync Status: ${syncStatus.status}`}
            >
              <RefreshCw size={20} />
            </button>

            {/* GLOBAL SEARCH BAR */}
            <div className="relative flex items-center gap-2" ref={searchRef}>
              <div className={`hidden md:flex xl:flex items-center ${isOnline ? 'bg-slate-100/50' : 'bg-orange-50/50'} hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-transparent hover:border-slate-200 dark:border-slate-700 rounded-full px-3 py-1.5 transition-all w-48 xl:w-72 group`}>
                <div className="relative">
                  <Search size={14} className={`${isOnline ? 'text-slate-400' : 'text-orange-400'} group-hover:text-blue-500 transition-colors`} />
                  <div className={`absolute -top-1 -right-1 w-2 h-2 rounded-full border border-white ${isOnline ? 'bg-emerald-500' : 'bg-orange-500'}`} title={isOnline ? "Online" : "Offline - Local Search"}></div>
                </div>
                <input
                  type="text"
                  placeholder={isOnline ? "Search..." : "Local..."}
                  className="bg-transparent border-none outline-none text-xs ml-2 w-full placeholder-slate-400 font-medium dark:text-slate-200"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onFocus={() => setShowSearchResults(true)}
                />
                {isAiLoading && (
                  <RefreshCw size={12} className="text-blue-500 animate-spin ml-2" />
                )}
              </div>

              {/* Ask AI Button - Placed immediately after search bar */}
              <button
                onClick={() => setIsAIModalOpen(true)}
                className="hidden lg:flex items-center gap-2 px-4 py-1.5 bg-blue-600 text-white rounded-full shadow-md hover:bg-blue-700 hover:scale-105 active:scale-95 transition-all duration-300 group shrink-0"
              >
                <Sparkles size={14} className="text-yellow-300 group-hover:animate-pulse" />
                <span className="text-[11px] font-bold uppercase tracking-wider">Ask AI</span>
              </button>

              {/* Search Results Dropdown */}
              {showSearchResults && (
                <div className="absolute top-full right-0 mt-2 w-[90vw] sm:w-[450px] bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden z-[110] animate-in fade-in zoom-in-95 duration-200">
                  <div className="p-3 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex justify-between items-center">
                    <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                      {isAiLoading ? 'AI is Thinking...' : `Search Results (${searchResults.length})`}
                    </h3>
                    <span className="text-[9px] font-bold text-slate-400 italic">
                      {isOnline ? (isAiLoading ? 'Analyzing Intent...' : 'AI + Local Active') : 'Offline Mode'}
                    </span>
                  </div>
                  <div className="max-h-[400px] overflow-y-auto custom-scrollbar">
                    {searchResults.length === 0 && !isAiLoading ? (
                      <div className="p-8 text-center text-slate-400">
                        <Search size={24} className="mx-auto mb-2 opacity-30" />
                        <p className="text-xs">No matching records found.</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-50 dark:divide-slate-700">
                        {searchResults.map((result, index) => (
                          <button
                            key={result.id}
                            onClick={() => handleSearchResultClick(result)}
                            className={`w-full text-left p-4 transition-colors flex items-start gap-3 ${index === selectedIndex ? 'bg-blue-600 text-white' : 'hover:bg-blue-50 dark:hover:bg-slate-700'
                              }`}
                          >
                            <div className={`mt-0.5 p-2 rounded-lg flex-shrink-0 ${index === selectedIndex ? 'bg-white/20 text-white' : (
                              result.type === 'CUSTOMER' ? 'bg-emerald-100 text-emerald-600' :
                                result.type === 'SUPPLIER' ? 'bg-amber-100 text-amber-600' :
                                  result.type === 'PRODUCT' ? 'bg-blue-100 text-blue-600' :
                                    result.type === 'INVOICE' ? 'bg-purple-100 text-purple-600' :
                                      result.type === 'ACTION' ? 'bg-indigo-600 text-white' :
                                        'bg-slate-100 text-slate-600'
                            )
                              }`}>
                              {result.type === 'CUSTOMER' || result.type === 'SUPPLIER' ? <Users size={16} /> :
                                result.type === 'PRODUCT' ? <Package size={16} /> :
                                  result.type === 'INVOICE' ? <Calculator size={16} /> :
                                    result.type === 'ACTION' ? <TrendingUp size={16} /> :
                                      <Info size={16} />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className={`text-sm font-bold ${index === selectedIndex ? 'text-white' : 'text-slate-800 dark:text-slate-100'}`}>{result.title}</p>
                              <p className={`text-xs mt-0.5 truncate ${index === selectedIndex ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>{result.subtitle}</p>
                            </div>
                            <div className={`text-[10px] font-bold uppercase mt-1 ${index === selectedIndex ? 'text-blue-200' : 'text-slate-300'}`}>{result.type}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme} className="p-2 text-slate-500 hover:text-amber-500 dark:text-slate-400 dark:hover:text-amber-300 transition-colors"
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
            </button>

            <div className="relative" ref={notifDropdownRef}>
              <button
                onClick={handleBellClick}
                className="relative p-2 text-slate-500 dark:text-slate-400 hover:text-blue-600 transition-colors"
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-white dark:border-slate-900"></span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-100 dark:border-slate-700 overflow-hidden z-[100] animate-in fade-in zoom-in-95 duration-200">
                  <div className="p-3 border-b border-slate-50 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex justify-between items-center">
                    <h3 className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide">Notifications</h3>
                    {notifications.length > 0 && (
                      <button onClick={clearAll} className="text-[10px] text-slate-400 hover:text-red-500 transition-colors">Clear All</button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto custom-scrollbar">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-slate-400">
                        <Bell size={24} className="mx-auto mb-2 opacity-50" />
                        <p className="text-xs">No notifications yet.</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-50 dark:divide-slate-700">
                        {notifications.map(notif => (
                          <div key={notif.id} className={`p-4 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors relative group ${notif.read ? 'opacity-70' : 'bg-blue-50/30 dark:bg-blue-900/20'}`}>
                            <div className="flex items-start gap-3">
                              <div className={`mt-0.5 p-1.5 rounded-full flex-shrink-0 ${notif.type === 'ERROR' ? 'bg-red-100 text-red-600' :
                                notif.type === 'SUCCESS' ? 'bg-emerald-100 text-emerald-600' :
                                  'bg-blue-100 text-blue-600'
                                }`}>
                                {notif.type === 'ERROR' ? <AlertTriangle size={14} /> :
                                  notif.type === 'SUCCESS' ? <CheckCircle size={14} /> :
                                    <Info size={14} />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={`text-sm leading-snug break-words ${notif.type === 'ERROR' ? 'font-semibold text-red-700 dark:text-red-400' : 'text-slate-700 dark:text-slate-200'}`}>
                                  {notif.message}
                                </p>
                                <p className="text-[10px] text-slate-400 mt-1">{timeAgo(notif.timestamp)}</p>
                              </div>
                              <button
                                onClick={(e) => { e.stopPropagation(); removeNotification(notif.id); }}
                                className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-all"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 mx-2"></div>

            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center space-x-3 group cursor-pointer"
              >
                <div className="text-right hidden md:block">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200 group-hover:text-blue-600 transition-colors">{currentUser.username}</div>
                  <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{currentUser.role}</div>
                </div>
                <div className="h-9 w-9 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-full flex items-center justify-center text-white font-bold shadow-md ring-2 ring-white dark:ring-slate-700 group-hover:ring-blue-100 transition-all">
                  {currentUser.username.charAt(0).toUpperCase()}
                </div>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-100 dark:border-slate-700 overflow-hidden z-[100] animate-in fade-in zoom-in-95 duration-200">
                  <div className="p-4 border-b border-slate-50 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">User Profile</p>
                    <p className="text-sm font-bold text-slate-800 dark:text-white">{currentUser.username}</p>
                    <p className="text-[10px] font-medium text-blue-600 dark:text-blue-400 uppercase">{currentUser.role} Account</p>
                  </div>

                  <div className="p-4 border-b border-slate-50 dark:border-slate-700">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Permissions</p>
                    <div className="flex flex-wrap gap-1">
                      {currentUser.role === 'ADMIN' ? (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 text-[9px] font-bold rounded-full uppercase">Full System Access</span>
                      ) : (
                        currentUser.permissions.map(p => (
                          <span key={p} className="px-2 py-0.5 bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 text-[9px] font-bold rounded-full uppercase">{p}</span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="p-2">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors font-semibold"
                    >
                      <LogOut size={16} />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* MOBILE NAVIGATION DRAWER */}
        <div className={`lg:hidden fixed inset-0 z-[150] transition-all duration-300 ${isMobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
          <div className={`absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity duration-300 ${isMobileMenuOpen ? 'opacity-100' : 'opacity-0'}`} onClick={() => setIsMobileMenuOpen(false)}></div>
          <div className={`absolute left-0 top-0 bottom-0 w-[280px] bg-white dark:bg-slate-900 shadow-2xl transition-transform duration-300 transform ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center text-white">
                  <Calculator size={16} />
                </div>
                <span className="font-bold text-slate-800 dark:text-white truncate max-w-[150px]">{companyProfile.name}</span>
              </div>
              <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X size={20} />
              </button>
            </div>

            <div className="overflow-y-auto h-[calc(100vh-64px)] p-2 space-y-1 custom-scrollbar">
              <MobileNavItem label="Dashboard" page="DASHBOARD" icon={LayoutDashboard} active={currentPage === 'DASHBOARD'} />

              <MobileFolder label="Sales" icon={ShoppingCart}>
                <MobileNavItem label="Customers" onClick={() => navigateTo('SALES', { tab: 'PARTNERS' })} />
                <MobileNavItem label="Invoices" onClick={() => navigateTo('SALES', { tab: 'INVOICES' })} />
                <MobileNavItem label="Quotations" onClick={() => navigateTo('SALES', { tab: 'QUOTATIONS' })} />
                <MobileNavItem label="Ledger" onClick={() => navigateTo('SALES', { tab: 'LEDGER' })} />
              </MobileFolder>

              <MobileFolder label="Purchase" icon={Briefcase}>
                <MobileNavItem label="Suppliers" onClick={() => navigateTo('PURCHASE', { tab: 'PARTNERS' })} />
                <MobileNavItem label="Bills" onClick={() => navigateTo('PURCHASE', { tab: 'INVOICES' })} />
                <MobileNavItem label="Ledger" onClick={() => navigateTo('PURCHASE', { tab: 'LEDGER' })} />
              </MobileFolder>

              <MobileFolder label="Claim" icon={ClipboardList}>
                <MobileNavItem label="Accounts" onClick={() => navigateTo('CLAIM', { tab: 'ACCOUNTS' })} />
                <MobileNavItem label="Customer Claim" onClick={() => navigateTo('CLAIM', { tab: 'CUSTOMER' })} />
                <MobileNavItem label="Reports" onClick={() => navigateTo('CLAIM', { tab: 'REPORT' })} />
              </MobileFolder>

              <MobileFolder label="Inventory" icon={Package}>
                <MobileNavItem label="Stock" onClick={() => navigateTo('INVENTORY', { tab: 'LIST' })} />
                <MobileNavItem label="Reports" onClick={() => navigateTo('INVENTORY', { tab: 'REPORT' })} />
                <MobileNavItem label="Brands" onClick={() => navigateTo('INVENTORY', { tab: 'BRANDS' })} />
              </MobileFolder>

              <MobileFolder label="Accounting" icon={Calculator}>
                <MobileNavItem label="General Ledger" onClick={() => navigateTo('ACCOUNTING')} />
                <MobileNavItem label="Cash Book" onClick={() => navigateTo('FINANCIAL', { tab: 'CASH' })} />
                <MobileNavItem label="Bank Book" onClick={() => navigateTo('FINANCIAL', { tab: 'BANK' })} />
              </MobileFolder>

              <MobileFolder label="Reports" icon={FileBarChart}>
                <MobileNavItem label="Balance Sheet" onClick={() => navigateTo('REPORTS', { tab: 'BS' })} />
                <MobileNavItem label="Profit & Loss" onClick={() => navigateTo('REPORTS', { tab: 'PL' })} />
              </MobileFolder>

              {currentUser.role === 'ADMIN' && (
                <MobileFolder label="Settings" icon={Settings}>
                  <MobileNavItem label="Users" onClick={() => navigateTo('USERS')} />
                  <MobileNavItem label="Company" onClick={() => navigateTo('COMPANY_PROFILE')} />
                  <MobileNavItem label="Sync" onClick={() => navigateTo('SYNC_SETTINGS')} />
                </MobileFolder>
              )}

              <div className="pt-4 pb-2 border-t border-slate-100 dark:border-slate-800 mt-4">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors font-bold"
                >
                  <LogOut size={18} />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full mx-auto p-4 md:p-6 lg:p-8 animate-in fade-in slide-in-from-bottom-2 duration-500 flex flex-col">
        <div className="flex-1">
          {renderPage()}
        </div>
        {/* Developer Footer */}
        <div className="text-center py-6 mt-4 opacity-50 hover:opacity-100 transition-opacity no-print">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            DEVELOPED BY PASHA ERP
          </p>
          <p className="text-[9px] font-bold text-slate-400 mt-1">
            +92-3119212031
          </p>
          <p className="text-[8px] text-slate-400 mt-1 uppercase tracking-wider">
            © 2025–2026 PASHA ERP. All rights reserved.
          </p>
        </div>
      </main>

      <AIChatModal isOpen={isAIModalOpen} onClose={() => setIsAIModalOpen(false)} onNavigate={navigateTo} />
    </div>
  );
};

// --- MOBILE COMPONENTS ---

const MobileNavItem = ({ label, page, icon: Icon, onClick, active }: { label: string, page?: Page, icon?: any, onClick?: () => void, active?: boolean }) => {
  return (
    <button
      onClick={onClick || (() => page && (window as any).navigateTo(page))}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${active
        ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 dark:shadow-none font-bold'
        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
        }`}
    >
      {Icon && <Icon size={18} />}
      <span className="text-sm">{label}</span>
      {active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_white]"></div>}
    </button>
  );
};

const MobileFolder = ({ label, icon: Icon, children }: { label: string, icon: any, children: React.ReactNode }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="space-y-1">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-3 px-4 py-3 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-all group"
      >
        <Icon size={18} className="text-slate-400 group-hover:text-blue-500" />
        <span className="text-sm font-semibold">{label}</span>
        <ChevronRight size={16} className={`ml-auto transition-transform duration-200 ${isOpen ? 'rotate-90' : 'opacity-40'}`} />
      </button>
      {isOpen && (
        <div className="ml-9 border-l-2 border-slate-100 dark:border-slate-800 pl-2 space-y-1 animate-in slide-in-from-top-2 duration-200">
          {children}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <NotificationProvider>
      <AppContent />
    </NotificationProvider>
  );
}
