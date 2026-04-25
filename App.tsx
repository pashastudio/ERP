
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
  ChevronRight,
  ArrowLeft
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
  logAuditAction,
  getSessionUser
} from './services/erpService';
import { getSyncStatus } from './services/syncService';
import { SyncStatus } from './types';
import { NotificationProvider, useNotification } from './contexts/NotificationContext';
import { fetchAIIntent } from './services/aiService';

type Page = ModuleType;

const AppContent = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(getSessionUser());
  const [currentPage, setCurrentPage] = useState<Page>(() => {
    // Restore page after reload
    const saved = localStorage.getItem('erp_reload_page');
    if (saved) {
      localStorage.removeItem('erp_reload_page');
      return saved as Page;
    }
    return 'DASHBOARD';
  });
  const [financialTab, setFinancialTab] = useState<'CASH' | 'BANK'>(() => {
    const saved = localStorage.getItem('erp_reload_tabs');
    if (saved) { try { return JSON.parse(saved).financialTab || 'CASH'; } catch { return 'CASH'; } }
    return 'CASH';
  });
  const [salesTab, setSalesTab] = useState<'INVOICES' | 'PARTNERS' | 'QUOTATIONS' | 'LEDGER' | 'DAILY_REPORT'>(() => {
    const saved = localStorage.getItem('erp_reload_tabs');
    if (saved) { try { return JSON.parse(saved).salesTab || 'INVOICES'; } catch { return 'INVOICES'; } }
    return 'INVOICES';
  });
  const [inventoryTab, setInventoryTab] = useState<'LIST' | 'REPORT' | 'BRANDS' | 'LEDGER'>(() => {
    const saved = localStorage.getItem('erp_reload_tabs');
    if (saved) { try { return JSON.parse(saved).inventoryTab || 'LIST'; } catch { return 'LIST'; } }
    return 'LIST';
  });
  const [reportTab, setReportTab] = useState<'BS' | 'PL'>(() => {
    const saved = localStorage.getItem('erp_reload_tabs');
    if (saved) { try { return JSON.parse(saved).reportTab || 'BS'; } catch { return 'BS'; } }
    return 'BS';
  });
  const [claimTab, setClaimTab] = useState<'ACCOUNTS' | 'CUSTOMER' | 'COMPANY' | 'RECEIVED' | 'REPORT'>(() => {
    const saved = localStorage.getItem('erp_reload_tabs');
    if (saved) {
      try {
        const t = JSON.parse(saved).claimTab || 'CUSTOMER';
        localStorage.removeItem('erp_reload_tabs'); // Clean up after restoring
        return t;
      } catch { return 'CUSTOMER'; }
    }
    return 'CUSTOMER';
  });
  const [salesReportEntityId, setSalesReportEntityId] = useState<string | null>(null);
  const [initialFilter, setInitialFilter] = useState<string | undefined>(undefined);
  const [companyProfile, setCompanyProfile] = useState(getCompanyProfile());
  const [isDBReady, setIsDBReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const storedTheme = localStorage.getItem('erp_theme');
    if (storedTheme === 'light' || storedTheme === 'dark') {
      return storedTheme;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  // Navigation & Dirty State Control
  const [navigationCounter, setNavigationCounter] = useState(0);
  const [navigationHistory, setNavigationHistory] = useState<{page: Page, params: any}[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');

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

  // Save current page before reload so it can be restored after
  const handleReload = () => {
    localStorage.setItem('erp_reload_page', currentPage);
    localStorage.setItem('erp_reload_tabs', JSON.stringify({
      financialTab,
      salesTab,
      inventoryTab,
      reportTab,
      claimTab
    }));
    window.location.reload();
  };

  // MOBILE MENU SCROLL LOCK
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.width = '100%';
      document.body.style.height = '100%';
    } else {
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.width = '';
      document.body.style.height = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.width = '';
      document.body.style.height = '';
    };
  }, [isMobileMenuOpen]);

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

  const [isMobileSearchActive, setIsMobileSearchActive] = useState(false);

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
  }, [searchQuery, isOnline]);

  useEffect(() => {
    if (!isMobileSearchOpen) return;
    setMobileSearchQuery(searchQuery);
  }, [isMobileSearchOpen, searchQuery]);

  // Simulated AI Intent Extractor
  // In a real app, this would be a fetch() call to a secure backend or edge function
  const getAIIntent = async (query: string) => {
    const q = query.toLowerCase().trim();

    // 1. Online Mode: Try Gemini
    if (isOnline) {
      const groqResult = await fetchAIIntent(query);
      if (groqResult) return groqResult;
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
    localStorage.setItem('erp_theme', theme);
  }, [theme]);

  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (isMobileSearchOpen) {
        setIsMobileSearchOpen(false);
        setMobileSearchQuery('');
      }
      if (isMobileMenuOpen) setIsMobileMenuOpen(false);
      if (showNotifications) setShowNotifications(false);
      if (showUserMenu) setShowUserMenu(false);
      if (showSearchResults) setShowSearchResults(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isMobileMenuOpen, isMobileSearchOpen, showNotifications, showSearchResults, showUserMenu]);

  const openMobileMenu = () => {
    setShowNotifications(false);
    setShowUserMenu(false);
    setIsMobileSearchOpen(false);
    setIsMobileMenuOpen(prev => !prev);
  };

  const openMobileSearch = () => {
    setIsMobileMenuOpen(false);
    setShowNotifications(false);
    setShowUserMenu(false);
    setIsMobileSearchOpen(true);
  };

  const openMobileNotifications = () => {
    setIsMobileMenuOpen(false);
    setShowUserMenu(false);
    setIsMobileSearchOpen(false);
    setShowNotifications(prev => !prev);
  };

  const openMobileUserMenu = () => {
    setIsMobileMenuOpen(false);
    setShowNotifications(false);
    setIsMobileSearchOpen(false);
    setShowUserMenu(prev => !prev);
  };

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
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600 dark:bg-[#1a1a1a] dark:text-slate-300">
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

    const getCurrentTab = (page: Page) => {
      if (page === 'FINANCIAL') return financialTab;
      if (page === 'INVENTORY') return inventoryTab;
      if (page === 'REPORTS') return reportTab;
      if (page === 'CLAIM') return claimTab;
      if (['SALES', 'PURCHASE', 'ACCOUNTING'].includes(page)) return salesTab;
      return undefined;
    };

    setNavigationHistory(prev => {
      // Prevent duplicate consecutive history entries
      const lastEntry = prev[prev.length - 1];
      const newTab = getCurrentTab(currentPage);
      
      if (lastEntry && lastEntry.page === currentPage && 
          lastEntry.params?.tab === newTab && 
          lastEntry.params?.entityId === salesReportEntityId) {
        return prev;
      }
      
      return [...prev, {
        page: currentPage, 
        params: { tab: newTab, entityId: salesReportEntityId, filter: initialFilter }
      }];
    });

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

  const handleBack = () => {
    if ((window as any).__erp_back_interceptor && typeof (window as any).__erp_back_interceptor === 'function') {
      if ((window as any).__erp_back_interceptor()) {
        return; // The child module handled the back navigation internally
      }
    }

    if (isDirty) {
      if (!window.confirm("You have unsaved changes. Are you sure you want to leave without saving?")) {
        return;
      }
      setIsDirty(false);
    }

    if (navigationHistory.length > 0) {
      const historyCopy = [...navigationHistory];
      const previousState = historyCopy.pop()!;
      
      // Update history state
      setNavigationHistory(historyCopy);
      
      // Navigate without pushing to history (since we are going back)
      setNavigationCounter(prev => prev + 1);
      setCurrentPage(previousState.page);
      setInitialFilter(previousState.params?.filter);
      
      if (previousState.page === 'FINANCIAL' && previousState.params?.tab) setFinancialTab(previousState.params.tab);
      if (previousState.page === 'INVENTORY') setInventoryTab(previousState.params?.tab || 'LIST');
      if (previousState.page === 'REPORTS' && previousState.params?.tab) setReportTab(previousState.params.tab);
      if (previousState.page === 'CLAIM' && previousState.params?.tab) setClaimTab(previousState.params.tab);
      if (['SALES', 'PURCHASE', 'ACCOUNTING'].includes(previousState.page)) {
        setSalesTab(previousState.params?.tab || 'INVOICES');
        setSalesReportEntityId(previousState.params?.entityId || null);
      }
    } else {
      // Fallback
      setCurrentPage('DASHBOARD');
    }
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
      <div className="relative group flex items-center">
        <button
          onClick={() => page !== 'NONE' && navigateTo(page)}
          className={`flex items-center space-x-2.5 px-4 py-2.5 rounded-xl transition-all duration-500 relative overflow-hidden ${isActive
            ? 'text-[#9146ff] bg-white dark:bg-[#1a1a1a] shadow-[0_4px_12px_rgba(145,70,255,0.15)] ring-1 ring-[#9146ff]/10'
            : 'text-slate-500 hover:text-[#9146ff] hover:bg-white/50 dark:text-slate-400 dark:hover:text-[#9146ff] dark:hover:bg-white/5'
            }`}
        >
          {/* Subtle animated highlight for active state */}
          {isActive && (
            <div className="absolute inset-0 bg-gradient-to-tr from-[#9146ff]/5 to-transparent pointer-events-none"></div>
          )}
          
          <Icon size={18} className={`transition-all duration-500 ${isActive ? 'scale-110 text-[#9146ff] stroke-[2.5]' : 'group-hover:scale-110 group-hover:text-[#9146ff] opacity-80'}`} />
          <span className={`text-[10px] uppercase tracking-[0.15em] transition-all duration-500 ${isActive ? 'font-black' : 'font-extrabold'}`}>
            {label}
          </span>
          
          {subItems && (
            <ChevronDown size={12} className={`transition-all duration-300 ${isActive ? 'text-[#9146ff]' : 'opacity-40 group-hover:opacity-100 group-hover:text-[#9146ff]'} group-hover:rotate-180`} />
          )}

          {/* Premium Bottom Indicator */}
          <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-[2px] bg-gradient-to-r from-[#9146ff] to-indigo-500 transition-all duration-500 rounded-full ${isActive ? 'w-2/3' : 'group-hover:w-1/3'}`}></div>
        </button>

        {subItems && (
          <div className="absolute top-full left-1/2 -translate-x-1/2 pt-4 w-64 opacity-0 translate-y-4 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto transition-all duration-500 z-50">
            <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-3xl rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.2)] border border-slate-100 dark:border-slate-800 p-2 overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-50 dark:border-slate-800 mb-1">
                <span className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">{label} Options</span>
              </div>
              {subItems.map((item, idx) => (
                <button
                  key={idx}
                  onClick={(e) => { e.stopPropagation(); item.onClick(); }}
                  className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-[#9146ff] hover:bg-[#9146ff]/5 rounded-xl transition-all flex items-center group/item dark:text-slate-300 dark:hover:text-white"
                >
                  <ChevronRight size={10} className="mr-2 opacity-0 -translate-x-2 group-hover/item:opacity-100 group-hover/item:translate-x-0 transition-all text-[#9146ff]" />
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-transparent font-sans text-slate-900 dark:text-slate-100 selection:bg-[#9146ff]/20 selection:text-black transition-colors duration-300">

      {/* 1. PREMIUM TOP NAVIGATION */}
      <header className={`no-print sticky top-0 z-[100] transition-all duration-300 ${
        currentPage !== 'DASHBOARD' 
          ? 'hidden md:flex erp-overlay-surface md:border-b md:border-[#ebe2ff] md:dark:border-[#3a334a]' 
          : (scrolled ? 'erp-overlay-surface shadow-sm border-b border-white/20 dark:border-neutral-800' : 'bg-white/85 dark:bg-[#1a1a1a]/85 backdrop-blur-xl border-b border-[#ebe2ff] dark:border-[#3a334a]')
      }`}>
        <div className={`w-full mx-auto px-4 sm:px-6 lg:px-16 flex items-center justify-between ${currentPage !== 'DASHBOARD' ? 'h-16' : 'h-14 md:h-16'}`}>

          {/* Brand Logo & Name - HIDDEN ON MOBILE */}
          <div className="hidden md:flex items-center gap-3 group">
            {currentPage !== 'DASHBOARD' && (
              <button onClick={handleBack} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full text-slate-600 dark:text-slate-300 hover:bg-[#9146ff] hover:text-white transition-all shadow-sm active:scale-95">
                <ArrowLeft size={18} strokeWidth={3} />
              </button>
            )}
            <div className="relative flex-shrink-0 cursor-pointer" onClick={() => navigateTo('DASHBOARD')}>
              {companyProfile.logoUrl ? (
                <img
                  src={companyProfile.logoUrl}
                  alt="Company Logo"
                  className="h-10 w-auto max-w-[150px] object-contain transition-transform duration-300 group-hover:scale-105"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <div className="h-10 w-10 bg-gradient-to-br from-[#9146ff] to-indigo-700 rounded-xl flex items-center justify-center text-white shadow-lg shrink-0">
                  <Calculator size={20} />
                </div>
              )}
            </div>
            <div className="hidden md:block">
              <h1 className="text-lg font-extrabold font-heading text-slate-800 dark:text-white leading-tight">
                {currentPage === 'DASHBOARD' ? companyProfile.name : 
                  (currentPage === 'COMPANY_PROFILE' ? 'User Settings' : 
                   currentPage === 'SYNC_SETTINGS' ? 'Cloud Sync' : 
                   currentPage.charAt(0).toUpperCase() + currentPage.slice(1).toLowerCase().replace('_', ' '))
                }
              </h1>
            </div>
          </div>

          {/* Mobile Header Title — Only shown on Dashboard, hidden on other pages for full screen */}
          {currentPage === 'DASHBOARD' ? (
            <div className="flex md:hidden items-center justify-between w-full">
              <div className="flex items-center gap-2">
                {companyProfile.logoUrl ? (
                  <img
                    src={companyProfile.logoUrl}
                    alt="Company Logo"
                    className="h-8 w-auto max-w-[120px] object-contain"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                ) : (
                  <div className="h-8 w-8 bg-gradient-to-br from-[#9146ff] to-indigo-700 rounded-lg flex items-center justify-center text-white shadow-sm shrink-0">
                    <Calculator size={16} />
                  </div>
                )}
                <span className="text-sm font-black text-slate-800 dark:text-white truncate">{companyProfile.name}</span>
              </div>
              {/* Online/Offline indicator + Reload on mobile — Dashboard only */}
              <div className="flex items-center gap-2">
                <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-black uppercase ${isOnline ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400' : 'bg-orange-50 text-orange-500 dark:bg-orange-900/20'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-orange-500'}`}></span>
                  {isOnline ? 'Online' : 'Offline'}
                </div>
                <button
                  onClick={handleReload}
                  className="p-1.5 rounded-full text-slate-500 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-800 active:scale-90 transition-all"
                  title="Reload & Sync"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex md:hidden items-center justify-between w-full">
              <button 
                onClick={handleBack}
                className="w-10 h-10 flex items-center justify-center bg-white/95 dark:bg-[#1a1a1a]/95 backdrop-blur-md border border-slate-200 dark:border-neutral-800 rounded-xl text-slate-800 dark:text-slate-200 active:scale-90 transition-all shadow-lg pointer-events-auto"
              >
                <ArrowLeft size={20} strokeWidth={3} />
              </button>
              <button
                  onClick={handleReload}
                className="w-9 h-9 flex items-center justify-center rounded-full text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 active:scale-90 transition-all shadow-sm"
                title="Reload & Sync"
              >
                <RefreshCw size={16} />
              </button>
            </div>
          )}

          {/* Mobile Menu Toggle - HIDDEN ON TOP FOR MOBILE, MOVED TO BOTTOM */}
          <div className="hidden lg:hidden items-center ml-2">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            >
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>

          {/* Nav Menu */}
          <nav className="hidden lg:flex items-center space-x-1 mx-8 bg-slate-50/50 dark:bg-[#1a1a1a]/50 backdrop-blur-xl p-1 rounded-2xl border border-slate-200/40 dark:border-neutral-800/40 shadow-[inset_0_1px_2px_rgba(0,0,0,0.02)]">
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

          {/* Right Actions — HIDDEN on mobile, all controls are in bottom bar */}
          <div className="hidden md:flex items-center gap-3 lg:gap-6 pr-2 lg:pr-4">
            {/* Sync Settings Accessible via Settings -> Sync Settings for Admins only */}

            {/* GLOBAL SEARCH BAR */}
            <div className="relative flex items-center gap-2 shrink" ref={searchRef}>
              <div className={`${(isMobileSearchActive || searchQuery) ? 'flex' : 'hidden'} md:flex xl:flex items-center ${isOnline ? 'bg-slate-100/50' : 'bg-orange-50/50'} hover:bg-slate-100 dark:bg-[#222] dark:hover:bg-[#2a2a2a] border border-transparent hover:border-slate-200 dark:border-neutral-800 rounded-full px-3 py-1.5 transition-all w-full max-w-[180px] xl:max-w-[300px] group`}>
                <div className="relative">
                  <Search size={14} className={`${isOnline ? 'text-slate-400' : 'text-orange-400'} group-hover:text-[#9146ff] transition-colors shrink-0`} />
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
                  <RefreshCw size={12} className="text-[#9146ff] animate-spin ml-2 shrink-0" />
                )}
              </div>

              {/* Ask AI Button - Compact Bot UI - HIDDEN ON MOBILE TOP */}
              <button
                onClick={() => setIsAIModalOpen(true)}
                className="hidden md:flex erp-button erp-button-primary px-2.5 py-1.5 active:scale-95 group shrink-0 gap-1.5"
                title="Ask AI Assistant"
              >
                <img src="/BOT.png" alt="AI Bot" className="w-6 h-6 object-contain" style={{filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.15))'}} />
                <span className="text-[10px] font-black uppercase tracking-wider hidden md:inline">Ask AI</span>
              </button>

              {/* Search Results Dropdown */}
              {showSearchResults && (
                <div className="fixed inset-x-4 top-16 md:absolute md:inset-auto md:top-full md:right-0 md:mt-2 md:w-[450px] erp-overlay-surface rounded-2xl shadow-2xl border border-slate-200 dark:border-neutral-800 overflow-hidden z-[150] animate-in fade-in zoom-in-95 duration-200">
                  <div className="p-3 border-b border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-[#222] flex justify-between items-center">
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
                            className={`w-full text-left p-4 transition-colors flex items-start justify-start gap-3 rounded-2xl mb-1 ${index === selectedIndex ? 'bg-[#9146ff] text-white' : 'hover:bg-[#9146ff]/10 dark:hover:bg-[#222]'
                              }`}
                          >
                            <div className={`mt-0.5 p-2 rounded-xl flex-shrink-0 ${index === selectedIndex ? 'bg-white/20 text-white' : (
                              result.type === 'CUSTOMER' ? 'bg-emerald-100 text-emerald-600' :
                                result.type === 'SUPPLIER' ? 'bg-amber-100 text-amber-600' :
                                  result.type === 'PRODUCT' ? 'bg-violet-100 text-violet-600' :
                                    result.type === 'INVOICE' ? 'bg-purple-100 text-purple-600' :
                                      result.type === 'ACTION' ? 'bg-fuchsia-600 text-white' :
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
                              <p className={`text-sm font-bold truncate ${index === selectedIndex ? 'text-white' : 'text-slate-800 dark:text-slate-100'}`}>{result.title}</p>
                              <p className={`text-xs mt-0.5 truncate ${index === selectedIndex ? 'text-white/70' : 'text-slate-500 dark:text-slate-400'}`}>{result.subtitle}</p>
                            </div>
                            <div className={`text-[10px] font-bold uppercase mt-1 shrink-0 ${index === selectedIndex ? 'text-white/60' : 'text-slate-300'}`}>{result.type}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Action Group */}
            <div className="flex items-center gap-2 lg:gap-4 shrink-0">

            {/* Theme Toggle - HIDDEN ON MOBILE TOP */}
            <button
              onClick={toggleTheme} className="hidden md:flex p-2 rounded-full text-slate-500 hover:text-amber-500 dark:text-slate-400 dark:hover:text-amber-300 transition-colors"
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
            </button>

            <button
              onClick={handleReload}
              className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all active:scale-95 group"
              title="Reload Page & Sync Data"
            >
              <RefreshCw size={20} className="group-active:rotate-180 transition-transform duration-500" />
            </button>

            <div className="hidden md:block relative" ref={notifDropdownRef}>
              <button
                onClick={handleBellClick}
                className="relative p-2 rounded-full text-slate-500 dark:text-slate-400 hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-all active:scale-95 shrink-0"
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-white dark:border-slate-900"></span>
                )}
              </button>

              {showNotifications && (
                <div className="fixed inset-x-4 top-16 sm:absolute sm:-right-4 sm:top-full sm:mt-2 sm:w-80 erp-overlay-surface rounded-2xl shadow-2xl border border-slate-100 dark:border-neutral-800 overflow-hidden z-[110] animate-in fade-in zoom-in-95 duration-200">
                  <div className="p-3 border-b border-slate-50 dark:border-neutral-800 bg-slate-50 dark:bg-[#222] flex justify-between items-center">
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
                      <div className="divide-y divide-slate-50 dark:divide-neutral-800">
                        {notifications.map(notif => (
                          <div key={notif.id} className={`p-4 hover:bg-slate-50 dark:hover:bg-[#222] transition-colors relative group ${notif.read ? 'opacity-70' : 'bg-violet-50/30 dark:bg-violet-900/20'}`}>
                            <div className="flex items-start justify-start gap-3">
                              <div className={`mt-0.5 p-1.5 rounded-full flex-shrink-0 ${notif.type === 'ERROR' ? 'bg-red-100 text-red-600' :
                                notif.type === 'SUCCESS' ? 'bg-emerald-100 text-emerald-600' :
                                  'bg-violet-100 text-violet-600'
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

            <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 mx-2 hidden md:block"></div>

            <div className="hidden md:block relative" ref={userMenuRef}>
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 group cursor-pointer ml-1"
              >
                <div className="text-right hidden xl:block">
                  <div className="text-[10px] font-black text-slate-700 dark:text-slate-200 group-hover:text-[#9146ff] transition-colors uppercase tracking-wider">{currentUser.username}</div>
                  <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{currentUser.role}</div>
                </div>
                <div className="h-8 w-8 md:h-10 md:w-10 bg-gradient-to-br from-[#9146ff] to-indigo-600 rounded-full flex items-center justify-center text-white text-xs md:text-sm font-black shadow-lg ring-2 ring-white dark:ring-slate-800 group-hover:ring-[#9146ff]/20 transition-all shrink-0">
                  {currentUser.username.charAt(0).toUpperCase()}
                </div>
              </button>

              {showUserMenu && (
                <div className="fixed inset-x-4 top-16 sm:absolute sm:inset-auto sm:-right-4 sm:top-full sm:mt-2 sm:w-64 erp-overlay-surface rounded-xl shadow-2xl border border-slate-100 dark:border-neutral-800 overflow-hidden z-[150] animate-in fade-in zoom-in-95 duration-200">
                  <div className="p-4 border-b border-slate-50 dark:border-neutral-800 bg-slate-50 dark:bg-[#222]">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">User Profile</p>
                    <p className="text-sm font-bold text-slate-800 dark:text-white">{currentUser.username}</p>
                    <p className="text-[10px] font-bold text-[#9146ff] uppercase">{currentUser.role} Account</p>
                  </div>

                  <div className="p-4 border-b border-slate-50 dark:border-neutral-800">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Preferences</p>
                    <button
                      onClick={toggleTheme}
                      className="w-full flex items-center justify-between px-3 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-lg transition-colors font-semibold"
                    >
                      <div className="flex items-center gap-2">
                        {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
                        <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
                      </div>
                      <div className={`w-8 h-4 rounded-full p-0.5 transition-colors ${theme === 'dark' ? 'bg-[#9146ff]' : 'bg-slate-300'}`}>
                        <div className={`w-3 h-3 bg-white rounded-full transition-transform ${theme === 'dark' ? 'translate-x-4' : 'translate-x-0'}`} />
                      </div>
                    </button>
                  </div>

                  <div className="p-4 border-b border-slate-50 dark:border-neutral-800">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Permissions</p>
                    <div className="flex flex-wrap gap-1">
                      {currentUser.role === 'ADMIN' ? (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 text-[9px] font-bold rounded-full uppercase">Full System Access</span>
                      ) : (
                        currentUser.permissions.map(p => (
                          <span key={p} className="px-2 py-0.5 bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400 text-[9px] font-bold rounded-full uppercase">{p}</span>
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
      </div>
    </header>

      {/* MOBILE NAVIGATION DRAWER - MOVED OUTSIDE HEADER TO PREVENT TRANSFORM CLIPPING */}
      <div className={`lg:hidden fixed inset-0 z-[150] transition-all duration-500 ${isMobileMenuOpen ? 'visible' : 'invisible'}`}>
        <div 
          className={`absolute inset-0 bg-black/60 backdrop-blur-md transition-opacity duration-500 ${isMobileMenuOpen ? 'opacity-100' : 'opacity-0'}`} 
          onClick={() => setIsMobileMenuOpen(false)}
          style={{ touchAction: 'none' }}
        ></div>
        <div className={`absolute left-0 top-0 bottom-0 w-[300px] max-w-[85vw] bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-[0_0_50px_rgba(0,0,0,0.5)] transition-transform duration-500 transform flex flex-col overflow-hidden ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="p-5 border-b border-slate-100 dark:border-neutral-800 flex items-center justify-between bg-white/50 dark:bg-slate-900/50 backdrop-blur-md sticky top-0 z-10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-gradient-to-br from-[#9146ff] to-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shrink-0">
                <Calculator size={20} />
              </div>
              <span className="font-black text-slate-800 dark:text-white truncate tracking-tight">{companyProfile.name}</span>
            </div>
            <button 
              onClick={() => setIsMobileMenuOpen(false)} 
              className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-red-500 transition-colors shrink-0 active:scale-90"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar bg-white dark:bg-slate-900">
            <MobileNavItem label="Dashboard" page="DASHBOARD" icon={LayoutDashboard} active={currentPage === 'DASHBOARD'} />

            <MobileFolder label="Sales" icon={ShoppingCart} active={currentPage === 'SALES'}>
              <MobileNavItem label="Customers" onClick={() => navigateTo('SALES', { tab: 'PARTNERS' })} />
              <MobileNavItem label="Invoices" onClick={() => navigateTo('SALES', { tab: 'INVOICES' })} />
              <MobileNavItem label="Quotations" onClick={() => navigateTo('SALES', { tab: 'QUOTATIONS' })} />
              <MobileNavItem label="Customer Ledger" onClick={() => navigateTo('SALES', { tab: 'LEDGER' })} />
              <MobileNavItem label="Daily Sales Report" onClick={() => navigateTo('SALES', { tab: 'DAILY_REPORT' })} />
            </MobileFolder>

            <MobileFolder label="Purchase" icon={Briefcase} active={currentPage === 'PURCHASE'}>
              <MobileNavItem label="Suppliers" onClick={() => navigateTo('PURCHASE', { tab: 'PARTNERS' })} />
              <MobileNavItem label="Bills" onClick={() => navigateTo('PURCHASE', { tab: 'INVOICES' })} />
              <MobileNavItem label="Supplier Ledger" onClick={() => navigateTo('PURCHASE', { tab: 'LEDGER' })} />
              <MobileNavItem label="Daily Purchase Report" onClick={() => navigateTo('PURCHASE', { tab: 'DAILY_REPORT' })} />
            </MobileFolder>

            <MobileFolder label="Claim" icon={ClipboardList} active={currentPage === 'CLAIM'}>
              <MobileNavItem label="Accounts" onClick={() => navigateTo('CLAIM', { tab: 'ACCOUNTS' })} />
              <MobileNavItem label="Customer Claim" onClick={() => navigateTo('CLAIM', { tab: 'CUSTOMER' })} />
              <MobileNavItem label="Company Received" onClick={() => navigateTo('CLAIM', { tab: 'RECEIVED' })} />
              <MobileNavItem label="Claim Reports" onClick={() => navigateTo('CLAIM', { tab: 'REPORT' })} />
            </MobileFolder>

            <MobileFolder label="Inventory" icon={Package} active={currentPage === 'INVENTORY'}>
              <MobileNavItem label="Stock Management" onClick={() => navigateTo('INVENTORY', { tab: 'LIST' })} />
              <MobileNavItem label="Inventory Reports" onClick={() => navigateTo('INVENTORY', { tab: 'REPORT' })} />
              <MobileNavItem label="Item Ledger" onClick={() => navigateTo('INVENTORY', { tab: 'LEDGER' })} />
              <MobileNavItem label="Brands" onClick={() => navigateTo('INVENTORY', { tab: 'BRANDS' })} />
            </MobileFolder>

            <MobileFolder label="Accounting" icon={Calculator} active={currentPage === 'ACCOUNTING' || currentPage === 'FINANCIAL'}>
              <MobileNavItem label="General Ledger" onClick={() => navigateTo('ACCOUNTING')} />
              <MobileNavItem label="Cash Book" onClick={() => navigateTo('FINANCIAL', { tab: 'CASH' })} />
              <MobileNavItem label="Bank Book" onClick={() => navigateTo('FINANCIAL', { tab: 'BANK' })} />
            </MobileFolder>

            <MobileFolder label="Reports" icon={FileBarChart} active={currentPage === 'REPORTS'}>
              <MobileNavItem label="Balance Sheet" onClick={() => navigateTo('REPORTS', { tab: 'BS' })} />
              <MobileNavItem label="Profit & Loss" onClick={() => navigateTo('REPORTS', { tab: 'PL' })} />
              <MobileNavItem label="Reconciliation" onClick={() => navigateTo('REPORTS', { tab: 'RECONCILIATION' })} />
            </MobileFolder>

            {currentUser.role === 'ADMIN' && (
              <MobileFolder label="Settings" icon={Settings} active={currentPage === 'USERS' || currentPage === 'COMPANY_PROFILE' || currentPage === 'SYNC_SETTINGS'}>
                <MobileNavItem label="Users" onClick={() => navigateTo('USERS')} />
                <MobileNavItem label="Company Profile" onClick={() => navigateTo('COMPANY_PROFILE')} />
                <MobileNavItem label="Sync Settings" onClick={() => navigateTo('SYNC_SETTINGS')} />
              </MobileFolder>
            )}

            <div className="pt-6 pb-2 border-t border-slate-100 dark:border-neutral-800 mt-6">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-2xl transition-colors font-black uppercase text-xs tracking-widest"
              >
                <LogOut size={18} />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className={`flex-1 w-full max-w-[100vw] overflow-x-visible mx-auto pb-24 lg:pb-8 animate-in fade-in slide-in-from-bottom-2 duration-500 flex flex-col ${
        currentPage !== 'DASHBOARD'
          ? 'p-2 md:p-6 lg:p-8'  // Tighter padding on mobile non-dashboard (full screen)
          : 'p-4 md:p-6 lg:p-8'
      }`}>
        <div className="flex-1 w-full max-w-full">
          {renderPage()}
        </div>
        {/* Developer Footer */}
        {currentPage === 'DASHBOARD' && (
          <div className="text-center py-5 mt-auto opacity-55 hover:opacity-100 transition-opacity no-print">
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
        )}
      </main>

      <AIChatModal isOpen={isAIModalOpen} onClose={() => setIsAIModalOpen(false)} onNavigate={navigateTo} />

      {/* SMART MOBILE BOTTOM NAV DOCK: Permanently visible fixed bottom bar */}
      <div className="lg:hidden fixed bottom-0 left-0 w-full z-[98]">
        <nav
          className="no-print bg-white/95 dark:bg-[#1a1a1a]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-neutral-800 shadow-[0_-4px_24px_rgba(0,0,0,0.08)] pb-safe"
        >
          <div className="flex items-center justify-around py-1 px-2">

            {/* 1. Hamburger Menu */}
            <button
              onClick={openMobileMenu}
              className={`flex flex-col items-center justify-center px-4 py-2 rounded-xl transition-all active:scale-95 ${
                isMobileMenuOpen ? 'bg-[#9146ff]/10 text-[#9146ff]' : 'text-slate-400 dark:text-slate-500'
              }`}
              aria-label="Open navigation menu"
            >
              <Menu size={24} strokeWidth={2.5} />
              <span className="text-[9px] font-black uppercase mt-1">Menu</span>
            </button>

            {/* 2. Global Search */}
            <button
              onClick={openMobileSearch}
              className={`flex flex-col items-center justify-center px-2 py-1.5 rounded-xl transition-all active:scale-95 ${
                isMobileSearchOpen ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30' : 'text-slate-400 dark:text-slate-500'
              }`}
              aria-label="Open global search"
            >
              <Search size={16} strokeWidth={2.5} />
              <span className="text-[8px] font-bold uppercase mt-0.5">Search</span>
            </button>

            {/* 3. Ask AI (Centerpiece) */}
            <button
              onClick={() => setIsAIModalOpen(true)}
              className="flex flex-col items-center justify-center px-2 py-1 rounded-xl active:scale-95 transition-all"
            >
              <img src="/BOT.png" alt="AI Bot" className="w-8 h-8 object-contain" style={{filter: 'drop-shadow(0 1px 2px rgba(145,70,255,0.3))'}} />
              <span className="text-[8px] font-bold text-[#9146ff] uppercase mt-0.5">Ask AI</span>
            </button>

            {/* 4. Notifications */}
            <button
              onClick={openMobileNotifications}
              className={`relative flex flex-col items-center justify-center px-2 py-1.5 rounded-xl transition-all active:scale-95 ${
                showNotifications ? 'bg-violet-100 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400' : 'text-slate-400 dark:text-slate-500'
              }`}
              aria-label="Open notifications"
            >
              <Bell size={16} strokeWidth={2.5} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border border-white dark:border-slate-900 animate-pulse" />
              )}
              <span className="text-[8px] font-bold uppercase mt-0.5">Inbox</span>
            </button>

            {/* 5. User / Me */}
            <button
              onClick={openMobileUserMenu}
              className={`flex flex-col items-center justify-center px-2 py-1.5 rounded-xl transition-all active:scale-95 ${
                showUserMenu ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30' : 'text-slate-400 dark:text-slate-500'
              }`}
              aria-label="Open user menu"
            >
              <div className="w-4 h-4 rounded-md bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-[8px] font-bold text-white shadow-sm">
                {currentUser.username.charAt(0).toUpperCase()}
              </div>
              <span className="text-[8px] font-bold uppercase mt-0.5">Me</span>
            </button>

          </div>
        </nav>
      </div>

      {/* MOBILE SEARCH OVERLAY */}
      {isMobileSearchOpen && (
        <div className="lg:hidden fixed inset-0 z-[200] flex flex-col bg-white/95 dark:bg-[#1a1a1a]/98 backdrop-blur-xl animate-in fade-in duration-200">
          {/* Search Header */}
          <div className="flex items-center gap-3 px-4 pt-12 pb-3 border-b border-slate-100 dark:border-neutral-800">
            <div className="flex-1 flex items-center gap-2 bg-slate-100 dark:bg-[#222] rounded-2xl px-4 py-3">
              <Search size={16} className="text-[#9146ff] shrink-0" />
              <input
                type="text"
                autoFocus
                placeholder="Search anything..."
                className="bg-transparent border-none outline-none text-sm w-full placeholder-slate-400 font-medium dark:text-slate-200"
                value={mobileSearchQuery}
                onChange={(e) => {
                  setMobileSearchQuery(e.target.value);
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim()) setShowSearchResults(true);
                }}
              />
              {mobileSearchQuery && (
                <button onClick={() => { setMobileSearchQuery(''); setSearchQuery(''); setSearchResults([]); }}
                  className="text-slate-400 hover:text-red-500 shrink-0">
                  <X size={16} />
                </button>
              )}
            </div>
            <button
              onClick={() => { setIsMobileSearchOpen(false); setMobileSearchQuery(''); setSearchQuery(''); setSearchResults([]); setShowSearchResults(false); }}
              className="text-slate-500 font-bold text-sm px-2 py-1"
            >
              Cancel
            </button>
          </div>
          {/* Search Results */}
          <div className="flex-1 overflow-y-auto">
            {searchResults.length === 0 && !mobileSearchQuery ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-3">
                <Search size={40} className="opacity-20" />
                <p className="text-sm font-semibold">Type to search invoices, customers, products...</p>
              </div>
            ) : searchResults.length === 0 && mobileSearchQuery ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-3">
                <Search size={40} className="opacity-20" />
                <p className="text-sm font-semibold">No results for "{mobileSearchQuery}"</p>
              </div>
            ) : (
              <div className="p-3 space-y-1">
                {searchResults.map((result, index) => (
                  <button
                    key={result.id}
                    onClick={() => { handleSearchResultClick(result); setIsMobileSearchOpen(false); setMobileSearchQuery(''); }}
                    className="w-full text-left flex items-center gap-3 p-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-[#222] transition-colors"
                  >
                    <div className={`p-2 rounded-xl shrink-0 ${
                      result.type === 'CUSTOMER' ? 'bg-emerald-100 text-emerald-600' :
                      result.type === 'SUPPLIER' ? 'bg-amber-100 text-amber-600' :
                      result.type === 'PRODUCT' ? 'bg-violet-100 text-violet-600' :
                      result.type === 'ACTION' ? 'bg-fuchsia-600 text-white' :
                      'bg-slate-100 text-slate-600'
                    }`}>
                      {result.type === 'CUSTOMER' || result.type === 'SUPPLIER' ? <Users size={16} /> :
                       result.type === 'PRODUCT' ? <Package size={16} /> :
                       result.type === 'ACTION' ? <TrendingUp size={16} /> : <Info size={16} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">{result.title}</p>
                      <p className="text-xs text-slate-400 truncate">{result.subtitle}</p>
                    </div>
                    <span className="text-[9px] font-bold text-slate-300 uppercase shrink-0">{result.type}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MOBILE NOTIFICATIONS PANEL */}
      {showNotifications && (
        <div className="lg:hidden fixed inset-0 z-[200] flex flex-col bg-white/95 dark:bg-[#1a1a1a]/98 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="flex items-center justify-between px-5 pt-12 pb-4 border-b border-slate-100 dark:border-neutral-800">
            <h2 className="text-lg font-black text-slate-800 dark:text-white">Notifications</h2>
            <button onClick={() => setShowNotifications(false)} className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
              <X size={18} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-3">
                <Bell size={40} className="opacity-20" />
                <p className="text-sm font-semibold">No notifications yet.</p>
              </div>
            ) : (
              <div className="p-3 space-y-1">
                {notifications.map(notif => (
                  <div key={notif.id} className={`flex items-start gap-3 p-4 rounded-2xl ${notif.read ? 'opacity-70' : 'bg-violet-50/50 dark:bg-violet-900/10'}`}>
                    <div className={`p-2 rounded-full shrink-0 ${
                      notif.type === 'ERROR' ? 'bg-red-100 text-red-600' :
                      notif.type === 'SUCCESS' ? 'bg-emerald-100 text-emerald-600' :
                      'bg-violet-100 text-violet-600'
                    }`}>
                      {notif.type === 'ERROR' ? <AlertTriangle size={14} /> :
                       notif.type === 'SUCCESS' ? <CheckCircle size={14} /> : <Info size={14} />}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-slate-700 dark:text-slate-200">{notif.message}</p>
                      <p className="text-[10px] text-slate-400 mt-1">{timeAgo(notif.timestamp)}</p>
                    </div>
                    <button onClick={() => removeNotification(notif.id)} className="text-slate-300 hover:text-red-500">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          {notifications.length > 0 && (
            <div className="p-4 border-t border-slate-100 dark:border-neutral-800">
              <button onClick={clearAll} className="w-full py-3 text-sm font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-2xl transition-colors">
                Clear All Notifications
              </button>
            </div>
          )}
        </div>
      )}

      {/* MOBILE USER MENU PANEL — shows when Me is tapped on mobile */}
      {showUserMenu && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="lg:hidden fixed inset-0 z-[200] flex flex-col bg-white dark:bg-[#1a1a1a] animate-in fade-in duration-200">
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-12 pb-4 border-b border-slate-100 dark:border-neutral-800">
            <h2 className="text-lg font-black text-slate-800 dark:text-white">My Account</h2>
            <button onClick={() => setShowUserMenu(false)} className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
              <X size={18} />
            </button>
          </div>

          {/* User Profile Card */}
          <div className="mx-4 mt-5 p-5 rounded-2xl bg-gradient-to-br from-[#9146ff]/10 to-indigo-500/10 border border-[#9146ff]/20 flex items-center gap-4">
            <div className="h-14 w-14 bg-gradient-to-br from-violet-500 to-fuchsia-600 rounded-2xl flex items-center justify-center text-white text-2xl font-black shadow-lg ring-4 ring-white dark:ring-slate-800 shrink-0">
              {currentUser.username.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-base font-black text-slate-800 dark:text-white truncate">{currentUser.username}</p>
              <p className="text-[10px] font-bold text-[#9146ff] uppercase tracking-widest mt-0.5">{currentUser.role} Account</p>
              {currentUser.role === 'ADMIN' ? (
                <span className="inline-block mt-1 px-2 py-0.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 text-[9px] font-bold rounded-full uppercase">Full System Access</span>
              ) : (
                <div className="flex flex-wrap gap-1 mt-1">
                  {currentUser.permissions.slice(0, 3).map(p => (
                    <span key={p} className="px-2 py-0.5 bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 text-[9px] font-bold rounded-full uppercase">{p}</span>
                  ))}
                  {currentUser.permissions.length > 3 && (
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-[9px] font-bold rounded-full">+{currentUser.permissions.length - 3} more</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Preferences */}
          <div className="mx-4 mt-4 p-4 rounded-2xl bg-slate-50 dark:bg-[#222] border border-slate-100 dark:border-neutral-800">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Preferences</p>
            <button
              onClick={toggleTheme}
              className="w-full flex items-center justify-between px-3 py-3 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors font-semibold"
            >
              <div className="flex items-center gap-3">
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
                <span>{theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}</span>
              </div>
              <div className={`w-10 h-5 rounded-full p-0.5 transition-colors ${theme === 'dark' ? 'bg-[#9146ff]' : 'bg-slate-300'}`}>
                <div className={`w-4 h-4 bg-white rounded-full transition-transform shadow-sm ${theme === 'dark' ? 'translate-x-5' : 'translate-x-0'}`} />
              </div>
            </button>
          </div>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Sign Out */}
          <div className="p-4 border-t border-slate-100 dark:border-neutral-800">
            <button
              onClick={() => { setShowUserMenu(false); handleLogout(); }}
              className="w-full flex items-center justify-center gap-3 py-4 text-base font-black text-white bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 rounded-2xl transition-all active:scale-95 shadow-lg shadow-red-500/30 uppercase tracking-widest"
            >
              <LogOut size={20} />
              Sign Out
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

// --- MOBILE COMPONENTS ---

const MobileNavItem = ({ label, page, icon: Icon, onClick, active }: { label: string, page?: Page, icon?: any, onClick?: () => void, active?: boolean }) => {
  return (
    <button
      onClick={onClick || (() => page && (window as any).navigateTo(page))}
      className={`w-full flex items-center text-left justify-start gap-3 px-4 py-2.5 min-h-[44px] hover:bg-slate-50 dark:hover:bg-[#222] transition-all rounded-xl font-bold ${active
        ? 'bg-[#9146ff]/10 !text-[#9146ff] font-black border-l-4 border-[#9146ff]'
        : 'text-slate-600 dark:text-slate-400'
        }`}
    >
      {Icon && <Icon size={16} className={`shrink-0 ${active ? 'text-[#9146ff]' : ''}`} />}
      <span className={`text-sm truncate flex-1 leading-none ${active ? 'font-black text-[#9146ff]' : 'font-bold'}`}>{label}</span>
      {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#9146ff] shrink-0 animate-pulse" />}
    </button>
  );
};

const MobileFolder = ({ label, icon: Icon, children, active }: { label: string, icon: any, children: React.ReactNode, active?: boolean }) => {
  const [isOpen, setIsOpen] = useState(active || false);
  
  // Auto-expand if this is the active section
  React.useEffect(() => { 
    if (active) setIsOpen(true); 
  }, [active]);

  // Accordion behavior: close when another folder is opened
  React.useEffect(() => {
    const handleOtherOpened = (e: any) => {
      if (e.detail !== label) {
        setIsOpen(false);
      }
    };
    window.addEventListener('mobile-folder-toggle', handleOtherOpened);
    return () => window.removeEventListener('mobile-folder-toggle', handleOtherOpened);
  }, [label]);

  const toggleOpen = () => {
    const nextState = !isOpen;
    setIsOpen(nextState);
    if (nextState) {
      // Announce this folder is opening to close others
      window.dispatchEvent(new CustomEvent('mobile-folder-toggle', { detail: label }));
    }
  };

  return (
    <div className="space-y-2">
      <button
        onClick={toggleOpen}
        className={`w-full flex items-center text-left justify-start gap-3 px-4 py-3 min-h-[44px] rounded-xl transition-all group ${
          active
            ? 'bg-[#9146ff]/10 text-[#9146ff] font-black border-l-4 border-[#9146ff]'
            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#111] hover:text-black dark:hover:text-white'
        }`}
      >
        <Icon size={18} className={`shrink-0 ${active ? 'text-[#9146ff]' : 'text-slate-400 group-hover:text-[#9146ff]'}`} />
        <span className={`text-sm truncate flex-1 leading-none ${active ? 'font-black text-[#9146ff]' : 'font-semibold'}`}>{label}</span>
        {active && <span className="w-1.5 h-1.5 rounded-full bg-[#9146ff] animate-pulse mr-1 shrink-0" />}
        <ChevronRight size={16} className={`shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-90 text-slate-800 dark:text-slate-200' : 'opacity-40'} ${active && !isOpen ? 'text-[#9146ff] opacity-100' : ''}`} />
      </button>
      <div 
        className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? 'max-h-[500px] opacity-100 mt-1' : 'max-h-0 opacity-0 mt-0 pointer-events-none'}`}
      >
        <div className={`ml-8 border-l-2 pl-2 space-y-1 ${active ? 'border-[#9146ff]/30' : 'border-slate-100 dark:border-neutral-800'}`}>
          {children}
        </div>
      </div>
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
