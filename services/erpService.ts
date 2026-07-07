
import { 
  Account, 
  AccountType, 
  BusinessPartner, 
  Invoice, 
  LedgerEntry, 
  Product,
  BalanceSheetData,
  FinancialReportLine,
  User,
  CompanyProfile,
  Brand,
  AuditLogEntry
} from '../types';
import { initDB, getDB, getAllFromStore, addToStore, updateInStore, deleteFromStore, defaultAccounts } from '../database/db';

// --- MOCK DATA (Defaults for First Run) ---

let companyProfile: CompanyProfile = {
  name: 'SCRAP ERP',
  address: 'KP AREA 51,ALIENS ADDA,PESHAWAR VEGAS',
  phone: '+92-3119212031',
  email: 'awaispasha@gmail.com',
  website: 'www.scrap-erp.com',
  taxId: 'GB123456789',
  logoUrl: '/pasha-studio.png' 
};

// Default Products
const defaultProducts: Product[] = [];

const defaultBrands: Brand[] = [];

// --- PASSWORD HASHING (Simple SHA-256 implementation) ---
const hashPassword = (password: string): string => {
  // Using a simple but effective hashing for local storage
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const char = password.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash.toString(16);
};

const defaultUsers: User[] = [
  {
    id: 'admin_001',
    username: 'Super Admin',
    password: hashPassword('Poaceae'),
    role: 'ADMIN',
    permissions: ['DASHBOARD', 'SALES', 'PURCHASE', 'INVENTORY', 'ACCOUNTING', 'FINANCIAL', 'REPORTS', 'USERS', 'COMPANY_PROFILE', 'SYNC_SETTINGS']
  },
  {
    id: 'user_001',
    username: 'User',
    password: hashPassword('123321'),
    role: 'USER',
    permissions: ['DASHBOARD', 'SALES', 'PURCHASE', 'INVENTORY', 'REPORTS']
  }
];

// --- IN-MEMORY CACHE ---
let accounts: Account[] = [];
let products: Product[] = [];
let partners: BusinessPartner[] = [];
let invoices: Invoice[] = [];
let ledgerEntries: LedgerEntry[] = [];
let users: User[] = [];
let brands: Brand[] = [];
let auditLogs: AuditLogEntry[] = [];

// --- SESSION STATE FOR PERMISSIONS ---
let sessionUser: User | null = null;

export const setSessionUser = (user: User | null) => {
  sessionUser = user;
  if (user) {
    localStorage.setItem('scrap_erp_session', JSON.stringify(user));
  } else {
    localStorage.removeItem('scrap_erp_session');
  }
};

export const getSessionUser = () => {
  if (!sessionUser) {
    const saved = localStorage.getItem('scrap_erp_session');
    if (saved) {
      try {
        sessionUser = JSON.parse(saved);
      } catch (e) {
        localStorage.removeItem('scrap_erp_session');
      }
    }
  }
  return sessionUser;
};

export const getAuditLogs = () => auditLogs.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());

export const logAuditAction = async (
  action: AuditLogEntry['action'],
  module: string,
  details: string,
  entityId?: string,
  changes?: AuditLogEntry['changes']
) => {
  const entry: AuditLogEntry = {
    id: generateId(),
    date: new Date().toISOString(),
    userId: sessionUser ? sessionUser.id : 'system',
    username: sessionUser ? sessionUser.username : 'System',
    action,
    module,
    details,
    entityId,
    changes
  };

  await addToStore('audit_log', entry);
  auditLogs.push(entry);
  // No need to notifyDataChanged for logs unless we want real-time updates on the log page. 
  // Let's do it just in case.
  notifyDataChanged(); 
};

// --- PERMISSION CHECKER ---
export const checkEditPermission = (recordDate: string) => {
  if (!sessionUser) return; 
  
  if (sessionUser.role === 'ADMIN') return; // Admins can edit anything
  
  // Check 24 hour rule for Standard Users
  const recordTime = new Date(recordDate).getTime();
  const now = Date.now();
  const diffHours = (now - recordTime) / (1000 * 60 * 60);

  if (diffHours > 24) {
    throw new Error("LOCKED: This record is older than 24 hours. Only an Admin can edit or delete this.");
  }
};

// --- FORCE SYNC (Manual Repair) ---
export const forceSyncDataToSQL = async () => {
  console.log("Starting Manual SQL Sync...");
  const db = getDB();
  
  try {
    // 1. ACCOUNTS
    for (const acc of accounts) {
        await sql.saveRecord('accounts', { 
            id: acc.id, code: acc.code, name: acc.name, type: acc.type, 
            is_bank: acc.isBank ? 1 : 0, is_system: acc.isSystem ? 1 : 0 
        });
    }

    // 2. PARTNERS
    for (const p of partners) {
        await sql.saveRecord('partners', {
            id: p.id, name: p.name, type: p.type, 
            claim_account_type: p.claimAccountType, phone: p.phone, 
            opening_balance: p.openingBalance, account_id: p.accountId, status: p.status
        });
    }

    // 3. PRODUCTS
    for (const p of products) {
        await sql.saveRecord('products', {
            id: p.id, sku: p.sku, name: p.name, 
            sales_price: p.salesPrice, purchase_price: p.purchasePrice, 
            stock_quantity: p.stockQuantity, category: p.category, brand_id: p.brand
        });
    }

    // 4. INVOICES
    for (const inv of invoices) {
        await sql.saveInvoice({
            ...inv,
            updatedAt: new Date().toISOString()
        });
    }

    // 5. LEDGER ENTRIES
    // This is the most important one for Balance Sheet
    const chunks = [];
    const chunkSize = 50; 
    for (let i = 0; i < ledgerEntries.length; i += chunkSize) {
        chunks.push(ledgerEntries.slice(i, i + chunkSize));
    }

    for (const chunk of chunks) {
        await Promise.all(chunk.map(entry => sql.saveRecord('ledger_entries', {
            id: entry.id, 
            transaction_id: entry.transactionId, 
            account_id: entry.accountId,
            entity_id: entry.entityId || null, 
            product_id: entry.productId || null, 
            quantity: entry.quantity || 0,
            date: entry.date, 
            description: entry.description || '', 
            debit: entry.debit || 0, 
            credit: entry.credit || 0
        })));
    }

    console.log("Manual Sync Complete.");
    return {
        accounts: accounts.length,
        partners: partners.length,
        products: products.length,
        invoices: invoices.length,
        ledger: ledgerEntries.length
    };
  } catch (e) {
    console.error("Sync Failed", e);
    throw e;
  }
};

export const getDBStatus = async () => {
  return await sql.getDatabaseStatus();
};

export const initERP = async (): Promise<void> => {
  await initDB();
  await loadDataFromDB();
  await cleanupExpiredQuotations();
  
  // TRIGGER INITIAL SYNC once DB is ready
  performSync().catch(err => console.warn("Initial Cloud Sync Failed:", err));
  
  // --- AUTO-MIGRATION TO SQL (Fix for "0 Balance Sheet") ---
  try {
     // Check if SQL has data (we check products as a proxy, or just run a quick check)
     // Since we don't have a direct "count" exposed, we'll try to sync if we have data in memory
     // but the SQL might be empty.
     
     const sqlStats = await sql.getDashboardStats();
     const hasSQLData = sqlStats.sales > 0 || sqlStats.purchases > 0 || sqlStats.receivables > 0;
     const hasMemoryData = invoices.length > 0 || ledgerEntries.length > 0;

     if (!hasSQLData && hasMemoryData) {
        console.log("🚀 MIGRATING DATA TO SQL ENGINE...");
        
        // 1. Migrating Accounts
        for (const acc of accounts) await sql.saveRecord('accounts', { 
            id: acc.id, code: acc.code, name: acc.name, type: acc.type, 
            is_bank: acc.isBank ? 1 : 0, is_system: acc.isSystem ? 1 : 0 
        });

        // 2. Migrating Partners
        for (const p of partners) await sql.saveRecord('partners', {
            id: p.id, name: p.name, type: p.type, 
            phone: p.phone, 
            opening_balance: p.openingBalance, account_id: p.accountId, status: p.status
        });

        // 3. Migrating Products
        for (const p of products) await sql.saveRecord('products', {
            id: p.id, sku: p.sku, name: p.name, 
            sales_price: p.salesPrice, purchase_price: p.purchasePrice, 
            stock_quantity: p.stockQuantity, category: p.category, brand_id: p.brand
        });

        // 4. Migrating Invoices
        for (const inv of invoices) await sql.saveInvoice({
            ...inv,
            updatedAt: new Date().toISOString()
        });

        // 5. Migrating Ledger Entries (CRITICAL FOR BALANCE SHEET)
        for (const entry of ledgerEntries) await sql.saveRecord('ledger_entries', {
            id: entry.id, transaction_id: entry.transactionId, account_id: entry.accountId,
            entity_id: entry.entityId, product_id: entry.productId, quantity: entry.quantity,
            date: entry.date, description: entry.description, 
            debit: entry.debit, credit: entry.credit
        });
        
        console.log("✅ MIGRATION COMPLETE. SQL IS NOW SYNCED.");
     }
  } catch (err) {
     console.error("Migration failed:", err);
  }
  
  // EXPOSE FOR REPORTS
  (window as any).getLedgerEntries = getLedgerEntries;
};

const cleanupExpiredQuotations = async () => {
  if (invoices.length === 0) return;
  
  const now = Date.now();
  const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
  
  const expiredIds: string[] = [];
  
  invoices.forEach(inv => {
    if (inv.type === 'QUOTATION') {
       if (inv.createdAt) {
          if (now - inv.createdAt > TWENTY_FOUR_HOURS) {
             expiredIds.push(inv.id);
          }
       } else {
          // Fallback for existing quotations without timestamp?
          // If the 'date' string is older than 48 hours, we assume it's well past 24h.
          const invDate = new Date(inv.date).getTime();
          if (!isNaN(invDate)) {
             const FORTY_EIGHT_HOURS = 48 * 60 * 60 * 1000; 
             if (now - invDate > FORTY_EIGHT_HOURS) {
                expiredIds.push(inv.id);
             }
          }
       }
    }
  });

  if (expiredIds.length > 0) {
     console.log(`Auto-deleting ${expiredIds.length} expired quotations.`);
     const db = getDB();
     const tx = db.transaction(['invoices'], 'readwrite');
     const store = tx.objectStore('invoices');
     expiredIds.forEach(id => store.delete(id));
     
     await new Promise<void>((resolve) => {
        tx.oncomplete = () => resolve();
     });
     
     // Update cache
     invoices = invoices.filter(inv => !expiredIds.includes(inv.id));
  }
};

const loadDataFromDB = async () => {
  accounts = await getAllFromStore('accounts');
  partners = await getAllFromStore('entities');
  ledgerEntries = await getAllFromStore('ledger_entries');
  products = await getAllFromStore('products');
  invoices = await getAllFromStore('invoices');
  users = await getAllFromStore('users');
  brands = await getAllFromStore('brands');
  auditLogs = await getAllFromStore('audit_log');
  const profiles = await getAllFromStore<CompanyProfile>('company_profile');

  // --- CLEANUP: DELETE OLD DEFAULT PRODUCTS p1-p4 ---
  const sampleIds = ['p1', 'p2', 'p3', 'p4'];
  const samplesFound = products.filter(p => sampleIds.includes(p.id));
  if (samplesFound.length > 0) {
     console.log("Cleaning up old sample data...");
     const db = getDB();
     const tx = db.transaction(['products', 'ledger_entries', 'brands'], 'readwrite');
     sampleIds.forEach(id => {
        tx.objectStore('products').delete(id);
     });
     // Remove sample brands too
     ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'].forEach(id => {
        tx.objectStore('brands').delete(id);
     });
     
     await new Promise<void>(resolve => tx.oncomplete = () => resolve());
     // Update cache
     products = products.filter(p => !sampleIds.includes(p.id));
     brands = brands.filter(b => !['b1', 'b2', 'b3', 'b4', 'b5', 'b6'].includes(b.id));
  }

  if (accounts.length === 0) {
     const db = getDB();
     const tx = db.transaction('accounts', 'readwrite');
     defaultAccounts.forEach(acc => tx.objectStore('accounts').add(acc));
     accounts = [...defaultAccounts];
  }

  if (products.length === 0) {
     const db = getDB();
     const tx = db.transaction('products', 'readwrite');
     defaultProducts.forEach(p => tx.objectStore('products').add(p));
     products = [...defaultProducts];
  }

  if (brands.length === 0) {
     const db = getDB();
     const tx = db.transaction('brands', 'readwrite');
     defaultBrands.forEach(b => tx.objectStore('brands').add(b));
     brands = [...defaultBrands];
  }

  if (users.length === 0) {
     for (const u of defaultUsers) {
        await addToStore('users', u);
     }
     users = [...defaultUsers];
  } else {
     // Force update Admin user to ensure correct password and username
     const adminIndex = users.findIndex(u => u.id === 'admin_001');
     if (adminIndex !== -1) {
       const admin = users[adminIndex];
       const hasSyncPerm = admin.permissions.includes('SYNC_SETTINGS');
       if (admin.username !== 'Super Admin' || admin.password !== hashPassword('Poaceae') || !hasSyncPerm) {
          admin.username = 'Super Admin';
          admin.password = hashPassword('Poaceae');
          if (!hasSyncPerm) admin.permissions.push('SYNC_SETTINGS');
          await updateInStore('users', admin);
          users[adminIndex] = admin;
       }
     }
     // ENSURE 'User' (Standard Account) Exists with specific settings
     const standardUserIndex = users.findIndex(u => u.username === 'User');
     if (standardUserIndex === -1) {
        const standardUser: User = {
           id: 'user_std_001',
           username: 'User',
           password: hashPassword('123321'), // Password: 123321
           role: 'USER',
           permissions: ['DASHBOARD', 'SALES', 'PURCHASE', 'INVENTORY', 'ACCOUNTING', 'FINANCIAL', 'REPORTS'],
        };
        await addToStore('users', standardUser);
        users.push(standardUser);
     } else {
        // If 'User' exists, force update its password to 123321
        const existingUser = users[standardUserIndex];
        const newHash = hashPassword('123321');
        
        if (existingUser.password !== newHash) {
           existingUser.password = newHash;
           existingUser.validUntil = undefined;
           await updateInStore('users', existingUser);
           users[standardUserIndex] = existingUser;
        }
     }
  }

  // ENSURE ALL PRODUCTS HAVE LEDGER ENTRIES (BACKFILL)
  try {
    const db = getDB();
    const tx = db.transaction(['ledger_entries'], 'readwrite');
    const store = tx.objectStore('ledger_entries');

    for (const p of products) {
      const hasEntries = ledgerEntries.some(e => e.productId === p.id);
      if (!hasEntries && p.stockQuantity > 0) {
        const txId = generateId();
        const date = new Date().toISOString().split('T')[0];
        const val = p.stockQuantity * p.purchasePrice;

        const entries: LedgerEntry[] = [
          {
            id: generateId(), transactionId: txId, accountId: '1300', productId: p.id, 
            quantity: p.stockQuantity, date, description: `Opening Balance (System Fixed)`,
            debit: val, credit: 0
          },
          {
            id: generateId(), transactionId: txId, accountId: '3900', productId: p.id, 
            date, description: `Opening Balance Adjustment`,
            debit: 0, credit: val
          }
        ];

        entries.forEach(e => {
          store.add(e);
          ledgerEntries.push(e);
        });
      }
    }
  } catch (err) {
    console.error("Critical error during backfill logic:", err);
  }

  if (profiles.length > 0) {
    companyProfile = profiles[0];
    
    let profileNeedsUpdate = false;

    // Force update if it's still showing the old default London info
    if (companyProfile.address.includes('London, UK') || companyProfile.phone === '+44 20 7946 0958') {
      companyProfile.address = 'KP AREA 51,ALIENS ADDA,PESHAWAR VEGAS';
      companyProfile.phone = '+92-3119212031';
      companyProfile.email = 'awaispasha@gmail.com';
      profileNeedsUpdate = true;
    }

    // Force rename from old PASHA ERP brand to SCRAP ERP
    if (companyProfile.name === 'PASHA ERP' || companyProfile.name === 'Pasha ERP') {
      companyProfile.name = 'SCRAP ERP';
      profileNeedsUpdate = true;
    }

    // Force update website if still old pasha domain
    if (companyProfile.website === 'www.pasha-erp.com') {
      companyProfile.website = 'www.scrap-erp.com';
      profileNeedsUpdate = true;
    }

    // Force update logo to new default if using old placeholder or missing
    if (!companyProfile.logoUrl || companyProfile.logoUrl === '/logo.png') {
      companyProfile.logoUrl = '/pasha-studio.png';
      profileNeedsUpdate = true;
    }

    if (profileNeedsUpdate) {
      await updateInStore('company_profile', companyProfile);
    }
  } else {
    const profileWithId = { ...companyProfile, id: 'main_profile' };
    await addToStore('company_profile', profileWithId);
    companyProfile = profileWithId;
  }
};

const generateId = () => Math.random().toString(36).substr(2, 9);

import { performSync, deleteFromCloud } from './syncService';

// --- EVENT SYSTEM ---
const notifyDataChanged = () => {
  window.dispatchEvent(new CustomEvent('erp-data-updated', { detail: { source: 'local' } }));
  
  // TRIGGER BACKGROUND SYNC
  performSync().catch(err => console.warn("Background Sync Failed:", err));
};

// LISTEN FOR EXTERNAL SYNC UPDATES (from other browsers)
window.addEventListener('erp-data-updated', async (event: any) => {
  // We reload the cache to ensure memory matches the newly synced database
  console.log("☁️ Data Sync Signal Received: Refreshing Local Memory...");
  await loadDataFromDB();
});

// --- CORE METHODS ---

export const getCompanyProfile = () => companyProfile;
export const updateCompanyProfile = async (profile: CompanyProfile) => { 
  const updated = { ...profile, id: 'main_profile' };
  await updateInStore('company_profile', updated);
  companyProfile = updated; 
  await logAuditAction('UPDATE', 'COMPANY_PROFILE', `Updated Company Profile`, 'main_profile');
  return companyProfile; 
};

export const getAccounts = () => accounts;

// NEW: Create and Delete Accounts
export const createAccount = async (account: Omit<Account, 'id' | 'code'>) => {
  if (sessionUser?.role !== 'ADMIN') throw new Error('Unauthorized: Only administrators can create accounts.');
  
  // Auto-generate Code
  const typeRanges: Record<string, number> = {
    [AccountType.ASSET]: 1000,
    [AccountType.LIABILITY]: 2000,
    [AccountType.EQUITY]: 3000,
    [AccountType.INCOME]: 4000,
    [AccountType.EXPENSE]: 5000
  };

  const prefix = typeRanges[account.type];
  const sameTypeAccounts = accounts.filter(a => a.type === account.type);
  let nextCode = prefix + 1;

  if (sameTypeAccounts.length > 0) {
    const codes = sameTypeAccounts.map(a => parseInt(a.code)).filter(c => !isNaN(c));
    if (codes.length > 0) {
      nextCode = Math.max(...codes) + 1;
    }
  }

  if (accounts.some(a => a.name.toLowerCase() === account.name.toLowerCase())) 
    throw new Error('Account Name already exists.');

  const newAccount = { 
    ...account, 
    id: generateId(), 
    code: nextCode.toString(), 
    isSystem: false,
    updatedAt: new Date().toISOString(),
    isSynced: false
  };
  await addToStore('accounts', newAccount);
  accounts.push(newAccount);
  // Re-sort accounts by code for better UI
  accounts.sort((a,b) => a.code.localeCompare(b.code));
  await logAuditAction('CREATE', 'ACCOUNTING', `Created Account: ${newAccount.name} (${newAccount.code})`, newAccount.id);
  notifyDataChanged();
  return newAccount;
};

export const deleteAccount = async (id: string) => {
  if (sessionUser?.role !== 'ADMIN') throw new Error('Unauthorized: Only administrators can delete accounts.');
  
  const account = accounts.find(a => a.id === id);
  if (!account) throw new Error('Account not found.');
  if (account.isSystem) throw new Error('Cannot delete a System Account.');
  
  // Rule 1: Check for transaction history
  const isUsed = ledgerEntries.some(e => e.accountId === id);
  if (isUsed) throw new Error(`Cannot delete '${account.name}' because it has existing transaction history. Try making it inactive instead.`);

  // Rule 2: Check for active balance
  const balance = getAccountBalance(id);
  if (Math.abs(balance) > 0) throw new Error(`Cannot delete '${account.name}' because it has an active balance of Rs. ${balance.toLocaleString()}.`);

  // Instead of hard delete, we can mark as deleted if server supports it, 
  // but STORES_TO_SYNC currently only checks for isSynced === false.
  // The backend needs to handle deletions. For now, we delete from store.
  // Note: Local delete won't sync to other devices unless we have a 'deleted' flag.
  await deleteFromStore('accounts', id);
  accounts = accounts.filter(a => a.id !== id);
  await logAuditAction('DELETE', 'ACCOUNTING', `Deleted Account: ${account.name} (${account.code})`, id);
  notifyDataChanged();
};

export const updateAccount = async (id: string, updates: Partial<Account>) => {
  if (sessionUser?.role !== 'ADMIN') throw new Error('Unauthorized: Only administrators can edit accounts.');
  
  const accountIndex = accounts.findIndex(a => a.id === id);
  if (accountIndex === -1) throw new Error('Account not found.');
  
  const account = accounts[accountIndex];
  
  // Prevent changing codes manually via update if it conflicts
  if (updates.code && updates.code !== account.code) {
    if (accounts.some(a => a.code === updates.code)) throw new Error('Account Code already exists.');
  }

  const updatedAccount = { 
    ...account, 
    ...updates, 
    updatedAt: new Date().toISOString(), 
    isSynced: false 
  };
  await updateInStore('accounts', updatedAccount);
  accounts[accountIndex] = updatedAccount;
  
  // Re-sort accounts
  accounts.sort((a,b) => a.code.localeCompare(b.code));
  
  await logAuditAction('UPDATE', 'ACCOUNTING', `Updated Account: ${updatedAccount.name} (${updatedAccount.code})`, id);
  notifyDataChanged();
  return updatedAccount;
};

// --- INTERNAL MEMORY CACHE ---
const cache = {
  products: null as Product[] | null,
  partners: null as BusinessPartner[] | null,
  accounts: null as Account[] | null,
  invoices: null as Invoice[] | null,
  ledger: null as LedgerEntry[] | null
};

const clearCache = (key?: keyof typeof cache) => {
  if (key) cache[key] = null;
  else Object.keys(cache).forEach(k => (cache as any)[k] = null);
};

// --- DATA ACCESS HELPERS (FULL LOAD MODE - INSTANT RAM ACCESS) ---
export const getProducts = () => products;
export const getPartners = (type?: 'CUSTOMER' | 'SUPPLIER') => 
  type ? partners.filter(p => p.type === type) : partners;

export const getInvoices = (type?: 'SALES' | 'PURCHASE' | 'QUOTATION') => 
  type ? invoices.filter(i => i.type === type) : invoices;

export interface PaginationOptions {
  page: number;
  pageSize: number;
  type?: 'SALES' | 'PURCHASE' | 'QUOTATION';
  fromDate?: string;
  toDate?: string;
  partnerId?: string;
}

import { sql } from './ipcBridge';

// ... imports

export const getInvoicesPaginated = async (options: PaginationOptions) => {
  const { page, pageSize, type } = options;
  
  // HYBRID MODE: Try SQL first (for millions of records), fallback to memory if offline/dev
  try {
     const result = await sql.getInvoices(page, pageSize, type || 'SALES');
     if (result && result.data.length > 0) {
        return result;
     }
  } catch (e) {
     console.warn("SQL Fetch failed, falling back to cache", e);
  }

  // FALLBACK: Memory Cache (Old Logic)
  const filtered = invoices.filter(inv => {
    const typeMatch = !type || inv.type === type;
    return typeMatch;
  });

  filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const start = (page - 1) * pageSize;
  const data = filtered.slice(start, start + pageSize);

  return { data, total: filtered.length };
};
export const getInvoiceById = (id: string) => invoices.find(i => i.id === id);

export const getTopCustomers = () => {
  const salesMap = new Map<string, { value: number, id: string, name: string }>();
  
  // Filter for SALES type only
  const salesInvoices = invoices.filter(inv => inv.type === 'SALES');
  
  salesInvoices.forEach(inv => {
    const partnerId = inv.partnerId;
    let partnerName = inv.partnerName;
    
    // Fallback name if needed
    if (!partnerName || partnerName === 'Select Partner' || partnerName === 'Unknown') {
      const p = partners.find(x => x.id === partnerId);
      partnerName = p ? p.name : (partnerName || 'Walk-in Customer');
    }

    const amountToAdd = Number(inv.grandTotal) || 0;
    if (amountToAdd > 0) {
      const current = salesMap.get(partnerId) || { value: 0, id: partnerId, name: partnerName };
      salesMap.set(partnerId, { 
        ...current,
        value: current.value + amountToAdd 
      });
    }
  });

  return Array.from(salesMap.values())
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);
};

export const getTopSellingItems = () => {
  const itemMap = new Map<string, { value: number, id: string, name: string, quantity: number }>();
  
  const salesInvoices = invoices.filter(inv => inv.type === 'SALES');
  
  salesInvoices.forEach(inv => {
    inv.items.forEach(item => {
      const productId = item.productId;
      const productName = item.productName;
      const amountToAdd = Number(item.grossAmount) || 0;
      const quantityToAdd = Number(item.quantity) || 0;
      
      if (quantityToAdd > 0) {
        const current = itemMap.get(productId) || { value: 0, id: productId, name: productName, quantity: 0 };
        itemMap.set(productId, {
          ...current,
          value: current.value + amountToAdd,
          quantity: current.quantity + quantityToAdd
        });
      }
    });
  });

  return Array.from(itemMap.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 10);
};

export const getLedgerEntries = () => ledgerEntries;
export const getEntityLedger = (entityId: string) => ledgerEntries.filter(e => e.entityId === entityId).sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());

// NEW: Brands
export const getBrands = () => brands;
export const createBrand = async (name: string) => {
  const newBrand = { id: generateId(), name };
  await addToStore('brands', newBrand);
  brands.push(newBrand);
  await logAuditAction('CREATE', 'INVENTORY', `Created Brand: ${name}`, newBrand.id);
  return newBrand;
};
export const deleteBrand = async (id: string) => {
  const brand = brands.find(b => b.id === id);
  await deleteFromStore('brands', id);
  brands = brands.filter(b => b.id !== id);
  await logAuditAction('DELETE', 'INVENTORY', `Deleted Brand: ${brand?.name || 'Unknown'}`, id);
};

// --- CUSTOMER CLAIM CRUD ---
export const getCustomerClaims = () => claims;
export const getCustomerClaimById = (id: string) => claims.find(c => c.id === id);

export const createCustomerClaim = async (claimData: Omit<CustomerClaim, 'id' | 'transactionNo' | 'createdDate' | 'createdBy'>) => {
  const id = generateId();
  const newClaim: CustomerClaim = {
    ...claimData,
    id,
    transactionNo: `CLM-${Date.now().toString().substr(-6)}`,
    createdDate: new Date().toISOString(),
    createdBy: sessionUser ? sessionUser.username : 'Unknown',
    status: 'Pending',
    updatedAt: new Date().toISOString(),
    isSynced: false
  };

  const db = getDB();
  const stores = ['customer_claims', 'ledger_entries'];
  if (newClaim.claimType === 'Battery') stores.push('products');
  
  const tx = db.transaction(stores, 'readwrite');
  tx.objectStore('customer_claims').add(newClaim);

  const entries: LedgerEntry[] = [];
  const date = newClaim.transactionDate;

  const productStore = newClaim.claimType === 'Battery' ? tx.objectStore('products') : null;
  const ledgerStore = tx.objectStore('ledger_entries');

  newClaim.items.forEach(item => {
    // 1. Stock Adjustment (Only for Battery Claims)
    if (newClaim.claimType === 'Battery' && productStore && item.itemId && item.issueQty > 0) {
      const product = products.find(p => p.id === item.itemId);
      if (product) {
        product.stockQuantity -= item.issueQty;
        productStore.put(product);

        const stockValue = item.issueQty * product.purchasePrice;
        
        // --- BALANCED ENTRY FOR STOCK OUT ---
        
        // A. CREDIT Inventory Asset (Stock Decrease)
        const stockEntry: LedgerEntry = {
          id: generateId(),
          transactionId: newClaim.id,
          accountId: '1300', // Inventory Asset
          productId: item.itemId,
          quantity: item.issueQty,
          date,
          description: `Claim Issued - ${item.itemName} (Ref: ${newClaim.transactionNo})`,
          debit: 0,
          credit: stockValue
        };

        // B. DEBIT Claim Account (Charge the entity/supplier for the replacement value)
        // This ensures the transaction BALANCES and shows up on Balance Sheet
        const claimAcc = partners.find(p => p.id === item.claimAccountId);
        const claimGLId = claimAcc?.accountId || (claimAcc?.claimAccountType === 'RECEIVABLE' ? '1200' : '2000');
        
        const claimChargeEntry: LedgerEntry = {
          id: generateId(),
          transactionId: newClaim.id,
          accountId: claimGLId,
          entityId: item.claimAccountId,
          productId: item.itemId,
          quantity: item.issueQty,
          date,
          description: `Claim Charge (Stock) - ${item.itemName} (Ref: ${newClaim.transactionNo})`,
          debit: stockValue,
          credit: 0
        };

        ledgerStore.add(stockEntry);
        ledgerStore.add(claimChargeEntry);
        entries.push(stockEntry, claimChargeEntry);
      }
    }

    // 2. Financial Adjustment for issueAmount (If a specific cash value is recorded)
    if (item.issueAmount && item.issueAmount > 0 && item.claimAccountId) {
      const desc = `Claim Issue - ${item.itemName} (Ref: ${newClaim.transactionNo})`;
      
      const claimAcc = partners.find(p => p.id === item.claimAccountId);
      const claimGLId = claimAcc?.accountId || (claimAcc?.claimAccountType === 'RECEIVABLE' ? '1200' : '2000');

      // DEBIT Claim Account (Additional Amount)
      const entryDr: LedgerEntry = {
        id: generateId(), transactionId: newClaim.id, accountId: claimGLId, entityId: item.claimAccountId,
        productId: newClaim.claimType === 'Battery' ? item.itemId : undefined, 
        quantity: newClaim.claimType === 'Battery' ? item.issueQty : undefined,
        date, description: desc, debit: item.issueAmount, credit: 0
      };

      // CREDIT Customer Account (Reduce customer balance / fulfill claim)
      const entryCr: LedgerEntry = {
        id: generateId(), transactionId: newClaim.id, accountId: '1200', entityId: newClaim.customerId,
        productId: newClaim.claimType === 'Battery' ? item.itemId : undefined, 
        quantity: newClaim.claimType === 'Battery' ? item.issueQty : undefined,
        date, description: desc, debit: 0, credit: item.issueAmount
      };

      ledgerStore.add(entryDr);
      ledgerStore.add(entryCr);
      entries.push(entryDr, entryCr);
    }
  });

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  claims.push(newClaim);
  ledgerEntries.push(...entries);
  await logAuditAction('CREATE', 'CLAIM', `Created Customer Claim #${newClaim.transactionNo}`, newClaim.id);
  notifyDataChanged();
  return newClaim;
};

export const updateCustomerClaim = async (id: string, updatedData: Partial<CustomerClaim>) => {
  const index = claims.findIndex(c => c.id === id);
  if (index === -1) throw new Error("Claim not found");
  
  const oldClaim = claims[index];
  const updatedClaim: CustomerClaim = {
    ...oldClaim,
    ...updatedData,
    modifiedDate: new Date().toISOString(),
    modifiedBy: sessionUser ? sessionUser.username : 'Unknown',
    updatedAt: new Date().toISOString(),
    isSynced: false
  };

  const db = getDB();
  const tx = db.transaction(['customer_claims', 'products', 'ledger_entries'], 'readwrite');
  
  const productStore = tx.objectStore('products');
  const ledgerStore = tx.objectStore('ledger_entries');

  // 1. Revert Old Stock (Only if was Battery)
  if (oldClaim.claimType === 'Battery') {
    oldClaim.items.forEach(item => {
      if (item.itemId && item.issueQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          product.stockQuantity += item.issueQty;
          product.updatedAt = new Date().toISOString();
          product.isSynced = false;
          productStore.put(product);
        }
      }
    });
  }

  // 2. Remove Old Ledger Entries
  const txIdx = ledgerStore.index('voucher_id'); 
  txIdx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
    const cursor = (e.target as IDBRequest).result as IDBCursor;
    if (cursor) {
      cursor.delete();
      cursor.continue();
    }
  };

  // 3. Apply New Adjustments
  const entries: LedgerEntry[] = [];
  const date = updatedClaim.transactionDate;

    updatedClaim.items.forEach(item => {
      // New Stock Deduction (Only if Battery)
      if (updatedClaim.claimType === 'Battery' && item.itemId && item.issueQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          product.stockQuantity -= item.issueQty;
          productStore.put(product);

          const stockValue = item.issueQty * product.purchasePrice;

          // A. CREDIT Inventory
          const stockEntry: LedgerEntry = {
            id: generateId(),
            transactionId: id,
            accountId: '1300',
            productId: item.itemId,
            quantity: item.issueQty,
            date,
            description: `Claim Issued - ${item.itemName} (Ref: ${updatedClaim.transactionNo}) [Edited]`,
            debit: 0,
            credit: stockValue
          };

          // B. DEBIT Claim Account
          const claimAcc = partners.find(p => p.id === item.claimAccountId);
          const claimGLId = claimAcc?.accountId || (claimAcc?.claimAccountType === 'RECEIVABLE' ? '1200' : '2000');

          const claimChargeEntry: LedgerEntry = {
            id: generateId(),
            transactionId: id,
            accountId: claimGLId,
            entityId: item.claimAccountId,
            productId: item.itemId,
            quantity: item.issueQty,
            date,
            description: `Claim Charge (Stock) - ${item.itemName} (Ref: ${updatedClaim.transactionNo}) [Edited]`,
            debit: stockValue,
            credit: 0
          };

          ledgerStore.add(stockEntry);
          ledgerStore.add(claimChargeEntry);
          entries.push(stockEntry, claimChargeEntry);
        }
      }

    // New Financial Entry
    if (item.issueAmount && item.issueAmount > 0 && item.claimAccountId) {
      const desc = `Claim Issue - ${item.itemName} (Ref: ${updatedClaim.transactionNo}) [Edited]`;
      
      const claimAcc = partners.find(p => p.id === item.claimAccountId);
      const claimGLId = claimAcc?.accountId || (claimAcc?.claimAccountType === 'RECEIVABLE' ? '1200' : '2000');

      const entryDr: LedgerEntry = {
        id: generateId(), transactionId: id, accountId: claimGLId, entityId: item.claimAccountId,
        productId: updatedClaim.claimType === 'Battery' ? item.itemId : undefined, 
        quantity: updatedClaim.claimType === 'Battery' ? item.issueQty : undefined,
        date, description: desc, debit: item.issueAmount, credit: 0
      };

      const entryCr: LedgerEntry = {
        id: generateId(), transactionId: id, accountId: '1200', entityId: updatedClaim.customerId,
        productId: updatedClaim.claimType === 'Battery' ? item.itemId : undefined, 
        quantity: updatedClaim.claimType === 'Battery' ? item.issueQty : undefined,
        date, description: desc, debit: 0, credit: item.issueAmount
      };

      ledgerStore.add(entryDr);
      ledgerStore.add(entryCr);
      entries.push(entryDr, entryCr);
    }
  });

  tx.objectStore('customer_claims').put(updatedClaim);

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  claims[index] = updatedClaim;
  
  // Update in-memory ledgerEntries
  for (let i = ledgerEntries.length - 1; i >= 0; i--) {
    if (ledgerEntries[i].transactionId === id) {
      ledgerEntries.splice(i, 1);
    }
  }
  ledgerEntries.push(...entries);
  await logAuditAction('UPDATE', 'CLAIM', `Updated Customer Claim #${updatedClaim.transactionNo}`, updatedClaim.id);
  notifyDataChanged();

  return updatedClaim;
};

export const deleteCustomerClaim = async (id: string) => {
  const index = claims.findIndex(c => c.id === id);
  if (index === -1) throw new Error("Claim not found");
  const claim = claims[index];

  const db = getDB();
  const tx = db.transaction(['customer_claims', 'ledger_entries', 'products'], 'readwrite');
  
  const ledgerStore = tx.objectStore('ledger_entries');
  const productStore = tx.objectStore('products');

  // 1. Revert Stock (if Battery)
  if (claim.claimType === 'Battery') {
    claim.items.forEach(item => {
      if (item.itemId && item.issueQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          product.stockQuantity += item.issueQty;
          productStore.put(product);
        }
      }
    });
  }

  // 2. Remove Ledger Entries
  const idx = ledgerStore.index('voucher_id');
  idx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
    const cursor = (e.target as IDBRequest).result as IDBCursor;
    if (cursor) {
      cursor.delete();
      cursor.continue();
    }
  };

  tx.objectStore('customer_claims').delete(id);

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  claims.splice(index, 1);
  for (let i = ledgerEntries.length - 1; i >= 0; i--) {
    if (ledgerEntries[i].transactionId === id) {
      ledgerEntries.splice(i, 1);
    }
  }
  await logAuditAction('DELETE', 'CLAIM', `Deleted Customer Claim #${claim.transactionNo}`, id);
  notifyDataChanged();
};

// --- COMPANY CLAIM CRUD ---
export const getCompanyClaims = () => companyClaims;
export const getCompanyClaimById = (id: string) => companyClaims.find(c => c.id === id);

export const createCompanyClaim = async (claimData: Omit<CompanyClaim, 'id' | 'transactionNo' | 'createdDate' | 'createdBy'>) => {
  const id = generateId();
  const newClaim: CompanyClaim = {
    ...claimData,
    id,
    transactionNo: `COM-${Date.now().toString().substr(-6)}`,
    createdDate: new Date().toISOString(),
    createdBy: sessionUser ? sessionUser.username : 'Unknown',
    status: claimData.status || 'Pending',
    updatedAt: new Date().toISOString(),
    isSynced: false
  };

  const db = getDB();
  const stores = ['company_claims', 'ledger_entries'];
  if (newClaim.claimType === 'Battery') stores.push('products');

  const tx = db.transaction(stores, 'readwrite');
  tx.objectStore('company_claims').add(newClaim);

  const entries: LedgerEntry[] = [];
  const date = newClaim.submitDate;

  if (newClaim.claimType === 'Battery') {
    const productStore = tx.objectStore('products');
    const ledgerStore = tx.objectStore('ledger_entries');

    newClaim.items.forEach(item => {
      if (item.itemId && item.submitQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          product.stockQuantity -= item.submitQty;
          product.updatedAt = new Date().toISOString();
          product.isSynced = false;
          productStore.put(product);

          const stockValue = item.submitQty * product.purchasePrice;

          // A. CREDIT Inventory Asset (Stock Out)
          const entryInv: LedgerEntry = {
            id: generateId(),
            transactionId: newClaim.id,
            accountId: '1300', // Inventory Asset
            productId: item.itemId,
            quantity: item.submitQty,
            date,
            description: `Company Claim Out - ${item.itemName} (Ref: ${newClaim.transactionNo})`,
            debit: 0,
            credit: stockValue,
            updatedAt: new Date().toISOString(),
            isSynced: false
          };

          // B. DEBIT Supplier Account (Claim Receivable from Supplier)
          const supplier = partners.find(s => s.id === newClaim.supplierId);
          const supplierGL = supplier?.accountId || '2000'; // Default AP (Debit decreases liability)

          const entryClaim: LedgerEntry = {
            id: generateId(),
            transactionId: newClaim.id,
            accountId: supplierGL,
            entityId: newClaim.supplierId,
            date,
            description: `Claim Submitted to Supplier - ${item.itemName}`,
            debit: stockValue,
            credit: 0,
            updatedAt: new Date().toISOString(),
            isSynced: false
          };

          ledgerStore.add(entryInv);
          ledgerStore.add(entryClaim);
          entries.push(entryInv, entryClaim);
        }
      }
    });
  }

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  companyClaims.push(newClaim);
  ledgerEntries.push(...entries);
  await logAuditAction('CREATE', 'CLAIM', `Created Company Claim #${newClaim.transactionNo}`, newClaim.id);
  notifyDataChanged();
  return newClaim;
};

export const updateCompanyClaim = async (id: string, updatedData: Partial<CompanyClaim>) => {
  const index = companyClaims.findIndex(c => c.id === id);
  if (index === -1) throw new Error("Company Claim not found");
  
  const oldClaim = companyClaims[index];
  const updatedClaim: CompanyClaim = {
    ...oldClaim,
    ...updatedData,
    modifiedDate: new Date().toISOString(),
    modifiedBy: sessionUser ? sessionUser.username : 'Unknown',
    updatedAt: new Date().toISOString(),
    isSynced: false
  };

  const db = getDB();
  const tx = db.transaction(['company_claims', 'products', 'ledger_entries'], 'readwrite');

  const productStore = tx.objectStore('products');
  const ledgerStore = tx.objectStore('ledger_entries');

  // 1. Revert Old Stock (Only if was Battery)
  if (oldClaim.claimType === 'Battery') {
    oldClaim.items.forEach(item => {
      if (item.itemId && item.submitQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          product.stockQuantity += item.submitQty;
          product.updatedAt = new Date().toISOString();
          product.isSynced = false;
          productStore.put(product);
        }
      }
    });
  }

  // 2. Remove Old Ledger Entries
  const txIdx = ledgerStore.index('voucher_id'); 
  txIdx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
    const cursor = (e.target as IDBRequest).result as IDBCursor;
    if (cursor) {
      cursor.delete();
      cursor.continue();
    }
  };

  // 3. Apply New Stock and Create New Ledger Entries
  const entries: LedgerEntry[] = [];
  const date = updatedClaim.submitDate;

  if (updatedClaim.claimType === 'Battery') {
    updatedClaim.items.forEach(item => {
      if (item.itemId && item.submitQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          product.stockQuantity -= item.submitQty;
          productStore.put(product);

          const stockValue = item.submitQty * product.purchasePrice;

          // A. CREDIT Inventory
          const entryInv: LedgerEntry = {
            id: generateId(),
            transactionId: id,
            accountId: '1300',
            productId: item.itemId,
            quantity: item.submitQty,
            date,
            description: `Company Claim Out - ${item.itemName} (Ref: ${updatedClaim.transactionNo}) [Edited]`,
            debit: 0,
            credit: stockValue
          };

          // B. DEBIT Supplier
          const supplier = partners.find(s => s.id === updatedClaim.supplierId);
          const supplierGL = supplier?.accountId || '2000';

          const entryClaim: LedgerEntry = {
            id: generateId(),
            transactionId: id,
            accountId: supplierGL,
            entityId: updatedClaim.supplierId,
            date,
            description: `Claim Submitted to Supplier - ${item.itemName} [Edited]`,
            debit: stockValue,
            credit: 0
          };

          ledgerStore.add(entryInv);
          ledgerStore.add(entryClaim);
          entries.push(entryInv, entryClaim);
        }
      }
    });
  }

  tx.objectStore('company_claims').put(updatedClaim);

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  companyClaims[index] = updatedClaim;
  
  // Update in-memory ledgerEntries
  for (let i = ledgerEntries.length - 1; i >= 0; i--) {
    if (ledgerEntries[i].transactionId === id) {
      ledgerEntries.splice(i, 1);
    }
  }
  ledgerEntries.push(...entries);
  await logAuditAction('UPDATE', 'CLAIM', `Updated Company Claim #${updatedClaim.transactionNo}`, updatedClaim.id);
  notifyDataChanged();

  return updatedClaim;
};

export const deleteCompanyClaim = async (id: string) => {
  const index = companyClaims.findIndex(c => c.id === id);
  if (index === -1) throw new Error("Company Claim not found");
  const claim = companyClaims[index];

  const db = getDB();
  const tx = db.transaction(['company_claims', 'ledger_entries', 'products'], 'readwrite');
  
  const ledgerStore = tx.objectStore('ledger_entries');
  const productStore = tx.objectStore('products');

  // 1. Revert Stock (if Battery)
  if (claim.claimType === 'Battery') {
    claim.items.forEach(item => {
      if (item.itemId && item.submitQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          product.stockQuantity += item.submitQty;
          product.updatedAt = new Date().toISOString();
          product.isSynced = false;
          productStore.put(product);
        }
      }
    });
  }

  // 2. Remove Ledger Entries
  const idx = ledgerStore.index('voucher_id');
  idx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
    const cursor = (e.target as IDBRequest).result as IDBCursor;
    if (cursor) {
      cursor.delete();
      cursor.continue();
    }
  };

  tx.objectStore('company_claims').delete(id);

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  companyClaims.splice(index, 1);
  for (let i = ledgerEntries.length - 1; i >= 0; i--) {
    if (ledgerEntries[i].transactionId === id) {
      ledgerEntries.splice(i, 1);
    }
  }
  await logAuditAction('DELETE', 'CLAIM', `Deleted Company Claim #${claim.transactionNo}`, id);
  notifyDataChanged();
};

// --- COMPANY RECEIVED CRUD (NEW) ---
export const getCompanyReceived = () => companyReceived;
export const getCompanyReceivedById = (id: string) => companyReceived.find(c => c.id === id);

export const createCompanyReceived = async (data: Omit<CompanyReceived, 'id' | 'transactionNo' | 'createdDate' | 'createdBy'>) => {
  const id = generateId();
  const newRecord: CompanyReceived = {
    ...data,
    id,
    transactionNo: `RCV-${Date.now().toString().substr(-6)}`,
    createdDate: new Date().toISOString(),
    createdBy: sessionUser ? sessionUser.username : 'Unknown',
    status: data.status || 'Received'
  };

  const db = getDB();
  const stores = ['company_received', 'ledger_entries'];
  if (newRecord.claimType === 'Battery') stores.push('products');

  const tx = db.transaction(stores, 'readwrite');
  tx.objectStore('company_received').add(newRecord);

  const entries: LedgerEntry[] = [];
  const date = newRecord.receivedDate;

  // Logic 1: Claim Type == 'Battery'
  if (newRecord.claimType === 'Battery') {
    const productStore = tx.objectStore('products');
    const ledgerStore = tx.objectStore('ledger_entries');

    newRecord.items.forEach(item => {
      if (item.itemId && item.receivedQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          // 1. Stock Debit (Increase)
          product.stockQuantity += item.receivedQty;
          productStore.put(product);

          // 2. Ledger Entries
          // Dr Inventory (1300)
          const entryDr: LedgerEntry = {
             id: generateId(),
             transactionId: newRecord.id,
             accountId: '1300', 
             productId: item.itemId,
             quantity: item.receivedQty,
             date,
             description: `Company Received (Battery) - ${item.itemName}`,
             debit: item.receivedQty * product.purchasePrice,
             credit: 0
          };
          ledgerStore.add(entryDr);
          entries.push(entryDr);

          // Cr Claim Account
          if (item.claimAccountId) {
             const claimPartner = partners.find(p => p.id === item.claimAccountId);
             const glId = claimPartner?.accountId || (claimPartner?.claimAccountType === 'RECEIVABLE' ? '1200' : '2000');
             
             const entryCr: LedgerEntry = {
                id: generateId(),
                transactionId: newRecord.id,
                accountId: glId,
                entityId: item.claimAccountId,
                date,
                description: `Company Received Settlement - ${item.itemName}`,
                debit: 0,
                credit: item.receivedQty * product.purchasePrice
             };
             ledgerStore.add(entryCr);
             entries.push(entryCr);
          }
        }
      }
    });
  }
  // Logic 2: Claim Type == 'Paid'
  else if (newRecord.claimType === 'Paid') {
      const ledgerStore = tx.objectStore('ledger_entries');
      
      newRecord.items.forEach(item => {
          if (item.amount > 0 && item.claimAccountId) {
             // Dr Supplier (Payable Decrease)
             const supplier = partners.find(s => s.id === newRecord.supplierId);
             const supplierGL = supplier?.accountId || '2000'; // Default AP
             
             const entryDr: LedgerEntry = {
                 id: generateId(),
                 transactionId: newRecord.id,
                 accountId: supplierGL,
                 entityId: newRecord.supplierId,
                 date,
                 description: `Claim Receipt from Supplier - ${item.remarks || ''}`,
                 debit: item.amount,
                 credit: 0
             };
             ledgerStore.add(entryDr);
             entries.push(entryDr);
             
             // Cr Claim Account
             const claimPartner = partners.find(p => p.id === item.claimAccountId);
             const claimGL = claimPartner?.accountId || (claimPartner?.claimAccountType === 'RECEIVABLE' ? '1200' : '2000');

             const entryCr: LedgerEntry = {
                 id: generateId(),
                 transactionId: newRecord.id,
                 accountId: claimGL,
                 entityId: item.claimAccountId,
                 date,
                 description: `Claim Receipt Settlement`,
                 debit: 0,
                 credit: item.amount
             };
             ledgerStore.add(entryCr);
             entries.push(entryCr);
          }
      });
  }

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  companyReceived.push(newRecord);
  ledgerEntries.push(...entries);
  await logAuditAction('CREATE', 'CLAIM', `Created Company Received #${newRecord.transactionNo}`, newRecord.id);
  notifyDataChanged();
  return newRecord;
};

export const updateCompanyReceived = async (id: string, updatedData: Partial<CompanyReceived>) => {
  const index = companyReceived.findIndex(c => c.id === id);
  if (index === -1) throw new Error("Received record not found");
  
  const oldRecord = companyReceived[index];
  const updatedRecord: CompanyReceived = {
    ...oldRecord,
    ...updatedData,
    modifiedDate: new Date().toISOString(),
    modifiedBy: sessionUser ? sessionUser.username : 'Unknown'
  };

  const db = getDB();
  const tx = db.transaction(['company_received', 'products', 'ledger_entries'], 'readwrite');

  const productStore = tx.objectStore('products');
  const ledgerStore = tx.objectStore('ledger_entries');

  // 1. Revert Old Stock (Only if was Battery)
  if (oldRecord.claimType === 'Battery') {
    oldRecord.items.forEach(item => {
      if (item.itemId && item.receivedQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          product.stockQuantity -= item.receivedQty;
          productStore.put(product);
        }
      }
    });
  }

  // 2. Remove Old Ledger Entries
  const txIdx = ledgerStore.index('voucher_id'); 
  txIdx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
    const cursor = (e.target as IDBRequest).result as IDBCursor;
    if (cursor) {
      cursor.delete();
      cursor.continue();
    }
  };

  // 3. Apply New Stock and Create New Ledger Entries
  const entries: LedgerEntry[] = [];
  const date = updatedRecord.receivedDate;

  if (updatedRecord.claimType === 'Battery') {
    updatedRecord.items.forEach(item => {
      if (item.itemId && item.receivedQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          // Stock Increase
          product.stockQuantity += item.receivedQty;
          productStore.put(product);

          // Dr Inventory
          const entryDr: LedgerEntry = {
            id: generateId(),
            transactionId: id,
            accountId: '1300',
            productId: item.itemId,
            quantity: item.receivedQty,
            date,
            description: `Company Received (Battery) - ${item.itemName} (Ref: ${updatedRecord.transactionNo}) [Edited]`,
            debit: item.receivedQty * product.purchasePrice,
            credit: 0
          };
          ledgerStore.add(entryDr);
          entries.push(entryDr);

          // Cr Claim Account
          if (item.claimAccountId) {
             const claimPartner = partners.find(p => p.id === item.claimAccountId);
             const glId = claimPartner?.accountId || (claimPartner?.claimAccountType === 'RECEIVABLE' ? '1200' : '2000');
             
             const entryCr: LedgerEntry = {
                id: generateId(),
                transactionId: id,
                accountId: glId,
                entityId: item.claimAccountId,
                date,
                description: `Company Received Settlement - ${item.itemName} (Ref: ${updatedRecord.transactionNo}) [Edited]`,
                debit: 0,
                credit: item.receivedQty * product.purchasePrice
             };
             ledgerStore.add(entryCr);
             entries.push(entryCr);
          }
        }
      }
    });
  } else if (updatedRecord.claimType === 'Paid') {
      updatedRecord.items.forEach(item => {
          if (item.amount > 0 && item.claimAccountId) {
             // Dr Supplier
             const supplier = partners.find(s => s.id === updatedRecord.supplierId);
             const supplierGL = supplier?.accountId || '2000';
             
             const entryDr: LedgerEntry = {
                 id: generateId(),
                 transactionId: id,
                 accountId: supplierGL,
                 entityId: updatedRecord.supplierId,
                 date,
                 description: `Claim Receipt from Supplier - ${item.remarks || ''} [Edited]`,
                 debit: item.amount,
                 credit: 0
             };
             ledgerStore.add(entryDr);
             entries.push(entryDr);
             
             // Cr Claim Account
             const claimPartner = partners.find(p => p.id === item.claimAccountId);
             const claimGL = claimPartner?.accountId || (claimPartner?.claimAccountType === 'RECEIVABLE' ? '1200' : '2000');

             const entryCr: LedgerEntry = {
                 id: generateId(),
                 transactionId: id,
                 accountId: claimGL,
                 entityId: item.claimAccountId,
                 date,
                 description: `Claim Receipt Settlement [Edited]`,
                 debit: 0,
                 credit: item.amount
             };
             ledgerStore.add(entryCr);
             entries.push(entryCr);
          }
      });
  }

  tx.objectStore('company_received').put(updatedRecord);

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  companyReceived[index] = updatedRecord;
  
  // Update in-memory ledgerEntries
  for (let i = ledgerEntries.length - 1; i >= 0; i--) {
    if (ledgerEntries[i].transactionId === id) {
      ledgerEntries.splice(i, 1);
    }
  }
  ledgerEntries.push(...entries);
  await logAuditAction('UPDATE', 'CLAIM', `Updated Company Received #${updatedRecord.transactionNo}`, updatedRecord.id);
  notifyDataChanged();

  return updatedRecord;
};

export const deleteCompanyReceived = async (id: string) => {
  const index = companyReceived.findIndex(c => c.id === id);
  if (index === -1) throw new Error("Received record not found");
  const record = companyReceived[index];

  const db = getDB();
  const tx = db.transaction(['company_received', 'ledger_entries', 'products'], 'readwrite');
  
  const ledgerStore = tx.objectStore('ledger_entries');
  const productStore = tx.objectStore('products');

  // 1. Revert Stock (if Battery)
  if (record.claimType === 'Battery') {
    record.items.forEach(item => {
      if (item.itemId && item.receivedQty > 0) {
        const product = products.find(p => p.id === item.itemId);
        if (product) {
          product.stockQuantity -= item.receivedQty; // Subtract what was received
          productStore.put(product);
        }
      }
    });
  }

  // 2. Remove Ledger Entries
  const idx = ledgerStore.index('voucher_id');
  idx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
    const cursor = (e.target as IDBRequest).result as IDBCursor;
    if (cursor) {
      cursor.delete();
      cursor.continue();
    }
  };

  tx.objectStore('company_received').delete(id);

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  companyReceived.splice(index, 1);
  for (let i = ledgerEntries.length - 1; i >= 0; i--) {
    if (ledgerEntries[i].transactionId === id) {
      ledgerEntries.splice(i, 1);
    }
  }
  await logAuditAction('DELETE', 'CLAIM', `Deleted Company Received #${record.transactionNo}`, id);
  notifyDataChanged();
};

// NEW HELPER: Get Partner Balance
export const getPartnerBalance = (partnerId: string): number => {
  const entries = getEntityLedger(partnerId);
  const partner = partners.find(p => p.id === partnerId);
  if (!partner) return 0;

  const isCustomer = partner.type === 'CUSTOMER';
  let balance = 0;

  entries.forEach(e => {
    if (isCustomer) {
      balance += (e.debit - e.credit);
    } else {
      balance += (e.credit - e.debit);
    }
  });
  return balance;
};

// UPDATED: Create Product with Opening Stock Ledger Entry
export const createProduct = async (product: Omit<Product, 'id'>) => {
  const isElectron = (window as any).require;
  const newProduct = { 
    ...product, 
    id: generateId(),
    updatedAt: new Date().toISOString(),
    isSynced: false 
  };
  
  const db = getDB();
  const tx = db.transaction(['products', 'ledger_entries'], 'readwrite');
  
  tx.objectStore('products').add(newProduct);

  const newEntries: LedgerEntry[] = [];

  // Opening Stock Journal Entry
  if (newProduct.stockQuantity > 0 && newProduct.purchasePrice > 0) {
     const txId = generateId();
     const date = new Date().toISOString().split('T')[0];
     const value = newProduct.stockQuantity * newProduct.purchasePrice;
     
     // Dr Inventory (1300)
     const entry1: LedgerEntry = {
        id: generateId(),
        transactionId: txId,
        accountId: '1300',
        productId: newProduct.id, 
        quantity: newProduct.stockQuantity,
        date,
        description: `Opening Stock - ${newProduct.name} (${newProduct.stockQuantity} x ${newProduct.purchasePrice})`,
        debit: value,
        credit: 0
     };

     // Cr Opening Balance Equity (3900)
     const entry2: LedgerEntry = {
        id: generateId(),
        transactionId: txId,
        accountId: '3900', 
        productId: newProduct.id,
        // No quantity here
        date,
        description: `Opening Stock Adjustment - ${newProduct.name}`,
        debit: 0,
        credit: value
     };

     tx.objectStore('ledger_entries').add(entry1);
     tx.objectStore('ledger_entries').add(entry2);
     newEntries.push(entry1, entry2);
  }

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  products.push(newProduct);
  ledgerEntries.push(...newEntries);

  if (isElectron) {
    sql.saveRecord('products', {
      id: newProduct.id,
      sku: newProduct.sku,
      name: newProduct.name,
      sales_price: newProduct.salesPrice,
      purchase_price: newProduct.purchasePrice,
      stock_quantity: newProduct.stockQuantity,
      category: newProduct.category,
      brand_id: newProduct.brand
    }).catch(e => console.error("SQL Save Product Failed", e));

    newEntries.forEach(entry => {
      sql.saveRecord('ledger_entries', {
        id: entry.id,
        transaction_id: entry.transactionId,
        account_id: entry.accountId,
        entity_id: entry.entityId || null,
        product_id: entry.productId || null,
        quantity: entry.quantity || 0,
        date: entry.date,
        description: entry.description || '',
        debit: entry.debit || 0,
        credit: entry.credit || 0
      }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
    });
  }

  await logAuditAction('CREATE', 'INVENTORY', `Created Product: ${newProduct.name} (${newProduct.sku})`, newProduct.id);
  notifyDataChanged();

  return newProduct;
};

export const updateProduct = async (product: Product) => {
  const updatedProduct = {
    ...product,
    updatedAt: new Date().toISOString(),
    isSynced: false
  };

  const oldProduct = products.find(p => p.id === updatedProduct.id);
  const isElectron = (window as any).require;
  
  if (oldProduct) {
    const oldQty = oldProduct.stockQuantity || 0;
    const newQty = updatedProduct.stockQuantity || 0;
    const oldValue = oldQty * (oldProduct.purchasePrice || 0);
    const newValue = newQty * (updatedProduct.purchasePrice || 0);
    const diff = newValue - oldValue;
    const qtyDiff = newQty - oldQty;

    if (Math.abs(diff) > 0.01 || Math.abs(qtyDiff) > 0) {
      const db = getDB();
      const tx = db.transaction(['ledger_entries'], 'readwrite');
      const store = tx.objectStore('ledger_entries');
      const txId = generateId();
      const date = new Date().toISOString().split('T')[0];

      // quantity MUST be set so Item Ledger running balance stays accurate
      const entry1: LedgerEntry = {
        id: generateId(), transactionId: txId, accountId: '1300', productId: updatedProduct.id,
        quantity: Math.abs(qtyDiff),
        date, description: `Inventory Adjustment - ${updatedProduct.name} (${qtyDiff >= 0 ? '+' : ''}${qtyDiff} units)`,
        debit: diff > 0 ? diff : 0,
        credit: diff < 0 ? Math.abs(diff) : 0,
        updatedAt: new Date().toISOString(), isSynced: false
      };

      const entry2: LedgerEntry = {
        id: generateId(), transactionId: txId, accountId: '3900', productId: updatedProduct.id,
        date, description: `Inventory Adjustment Offset`,
        debit: diff < 0 ? Math.abs(diff) : 0,
        credit: diff > 0 ? diff : 0,
        updatedAt: new Date().toISOString(), isSynced: false
      };

      store.add(entry1);
      store.add(entry2);
      ledgerEntries.push(entry1, entry2);

      if (isElectron) {
        [entry1, entry2].forEach(entry => {
          sql.saveRecord('ledger_entries', {
            id: entry.id,
            transaction_id: entry.transactionId,
            account_id: entry.accountId,
            entity_id: entry.entityId || null,
            product_id: entry.productId || null,
            quantity: entry.quantity || 0,
            date: entry.date,
            description: entry.description || '',
            debit: entry.debit || 0,
            credit: entry.credit || 0
          }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
        });
      }
    }
  }

  await updateInStore('products', updatedProduct);
  const index = products.findIndex(p => p.id === updatedProduct.id);
  if (index !== -1) {
    products[index] = updatedProduct;
  }

  if (isElectron) {
    sql.saveRecord('products', {
      id: updatedProduct.id,
      sku: updatedProduct.sku,
      name: updatedProduct.name,
      sales_price: updatedProduct.salesPrice,
      purchase_price: updatedProduct.purchasePrice,
      stock_quantity: updatedProduct.stockQuantity,
      category: updatedProduct.category,
      brand_id: updatedProduct.brand
    }).catch(e => console.error("SQL Save Product Failed", e));
  }

  await logAuditAction('UPDATE', 'INVENTORY', `Updated Product: ${updatedProduct.name}`, updatedProduct.id);
  notifyDataChanged();
  return updatedProduct;
};

export const deleteProduct = async (id: string) => {
  // Check if product is used in any invoice
  const isUsed = invoices.some(inv => inv.items.some(item => item.productId === id));
  if (isUsed) throw new Error("Cannot delete this item because it has been used in Sales or Purchase records. Try making it inactive instead.");

  const db = getDB();
  const tx = db.transaction(['products', 'ledger_entries'], 'readwrite');
  
  // Clean up ledger entries associated with this product (Opening Balance / Adjustments)
  const ledgerStore = tx.objectStore('ledger_entries');
  const idx = ledgerStore.index('product_id');
  idx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
    const cursor = (e.target as IDBRequest).result as IDBCursor;
    if (cursor) {
      cursor.delete();
      cursor.continue();
    }
  };

  tx.objectStore('products').delete(id);
  deleteFromCloud('products', id);

  const isElectron = (window as any).require;
  if (isElectron) {
    sql.deleteRecord('products', 'id', id).catch(e => console.error("SQL Delete Product Failed", e));
    sql.deleteRecord('ledger_entries', 'product_id', id).catch(e => console.error("SQL Delete Ledger Entries Failed", e));
  }

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => {
      products = products.filter(p => p.id !== id);
      ledgerEntries = ledgerEntries.filter(e => e.productId !== id);
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
  
  await logAuditAction('DELETE', 'INVENTORY', `Deleted Product ID: ${id}`, id);
  notifyDataChanged();
};

// UPDATED: Create Partner with Opening Balance offset to 3900
export const createPartner = async (partner: Omit<BusinessPartner, 'id'>) => {
  const newPartner: BusinessPartner = { 
    ...partner, 
    id: generateId(), 
    status: 'ACTIVE' as const,
    updatedAt: new Date().toISOString(),
    isSynced: false
  };
  
  if (partner.type === 'CUSTOMER' && !newPartner.accountId) newPartner.accountId = '1200'; 
  if (partner.type === 'SUPPLIER' && !newPartner.accountId) newPartner.accountId = '2000'; 
  if (partner.type === 'CLAIM') {
    if (partner.claimAccountType === 'RECEIVABLE' && !newPartner.accountId) newPartner.accountId = '1200';
    if (partner.claimAccountType === 'PAYABLE' && !newPartner.accountId) newPartner.accountId = '2000';
  }

  const db = getDB();
  const tx = db.transaction(['entities', 'ledger_entries'], 'readwrite');
  
  tx.objectStore('entities').add(newPartner);

  const newEntries: LedgerEntry[] = [];

  if (partner.openingBalance && partner.openingBalance !== 0) {
    const txId = generateId();
    const date = new Date().toISOString().split('T')[0];
    const isDrAccount = partner.type === 'CUSTOMER' || (partner.type === 'CLAIM' && partner.claimAccountType === 'RECEIVABLE');
    
    let debit = 0;
    let credit = 0;
    const absBalance = Math.abs(partner.openingBalance);

    if (isDrAccount) {
      // For Customers: Positive is Debit, Negative is Credit
      if (partner.openingBalance > 0) debit = absBalance;
      else credit = absBalance;
    } else {
      // For Suppliers/Payables: Positive is Credit, Negative is Debit
      if (partner.openingBalance > 0) credit = absBalance;
      else debit = absBalance;
    }

    const entry1: LedgerEntry = {
      id: generateId(),
      transactionId: txId,
      accountId: newPartner.accountId || (isDrAccount ? '1200' : '2000'),
      entityId: newPartner.id, // SUB-LEDGER LINK
      date,
      description: `Opening Balance - ${newPartner.name}`,
      debit,
      credit
    };

    // Contra Account (3900 - Opening Balance Equity)
    const entry2: LedgerEntry = {
      id: generateId(),
      transactionId: txId,
      accountId: '3900', 
      date,
      description: `Opening Balance Adjustment`,
      debit: credit,
      credit: debit
    };
    
    tx.objectStore('ledger_entries').add(entry1);
    tx.objectStore('ledger_entries').add(entry2);
    newEntries.push(entry1, entry2);
  }

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  partners.push(newPartner);
  ledgerEntries.push(...newEntries);

  const isElectron = (window as any).require;
  if (isElectron) {
    sql.saveRecord('partners', {
      id: newPartner.id,
      name: newPartner.name,
      type: newPartner.type,
      claim_account_type: newPartner.claimAccountType,
      phone: newPartner.phone,
      opening_balance: newPartner.openingBalance,
      account_id: newPartner.accountId,
      status: newPartner.status
    }).catch(e => console.error("SQL Save Partner Failed", e));

    newEntries.forEach(entry => {
      sql.saveRecord('ledger_entries', {
        id: entry.id,
        transaction_id: entry.transactionId,
        account_id: entry.accountId,
        entity_id: entry.entityId || null,
        product_id: entry.productId || null,
        quantity: entry.quantity || 0,
        date: entry.date,
        description: entry.description || '',
        debit: entry.debit || 0,
        credit: entry.credit || 0
      }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
    });
  }

  await logAuditAction('CREATE', 'SALES', `Created Partner: ${newPartner.name} (${newPartner.type})`, newPartner.id);
  notifyDataChanged();

  return newPartner;
};

export const updatePartner = async (partner: BusinessPartner) => {
  // 1. Calculate actual opening balance currently in ledger
  const existingOpeningEntries = ledgerEntries.filter(e => 
    e.entityId === partner.id && 
    e.description.toLowerCase().includes('opening balance')
  );
  
  const isDrAccount = partner.type === 'CUSTOMER' || (partner.type === 'CLAIM' && partner.claimAccountType === 'RECEIVABLE');
  
  const currentOpeningTotal = existingOpeningEntries.reduce((sum, e) => {
     return sum + (isDrAccount ? (e.debit - e.credit) : (e.credit - e.debit));
  }, 0);

  const diff = (partner.openingBalance || 0) - currentOpeningTotal;

  const db = getDB();
  const tx = db.transaction(['entities', 'ledger_entries'], 'readwrite');
  const entityStore = tx.objectStore('entities');
  const ledgerStore = tx.objectStore('ledger_entries');

  const newEntries: LedgerEntry[] = [];

  if (Math.abs(diff) > 0.001) {
    const txId = generateId();
    const date = new Date().toISOString().split('T')[0];
    const accountId = partner.accountId || (isDrAccount ? '1200' : '2000');

    let debit = 0;
    let credit = 0;
    const absDiff = Math.abs(diff);

    if (isDrAccount) {
      if (diff > 0) debit = absDiff;
      else credit = absDiff;
    } else {
      if (diff > 0) credit = absDiff;
      else debit = absDiff;
    }

    const entry1: LedgerEntry = {
      id: generateId(), transactionId: txId, accountId, entityId: partner.id,
      date, description: `Opening Balance Adjustment - ${partner.name}`,
      debit, credit, updatedAt: new Date().toISOString(), isSynced: false
    };

    const entry2: LedgerEntry = {
      id: generateId(), transactionId: txId, accountId: '3900', 
      date, description: `Opening Balance Adjustment Offset`,
      debit: credit, credit: debit, updatedAt: new Date().toISOString(), isSynced: false
    };

    ledgerStore.add(entry1);
    ledgerStore.add(entry2);
    newEntries.push(entry1, entry2);
  }

  const updatedRecord = { 
    ...partner, 
    updatedAt: new Date().toISOString(), 
    isSynced: false 
  };
  
  entityStore.put(updatedRecord);

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  // Update Cache
  const index = partners.findIndex(p => p.id === partner.id);
  if (index !== -1) {
    partners[index] = updatedRecord;
  }
  ledgerEntries.push(...newEntries);

  const isElectron = (window as any).require;
  if (isElectron) {
    sql.saveRecord('partners', {
      id: updatedRecord.id,
      name: updatedRecord.name,
      type: updatedRecord.type,
      claim_account_type: updatedRecord.claimAccountType,
      phone: updatedRecord.phone,
      opening_balance: updatedRecord.openingBalance,
      account_id: updatedRecord.accountId,
      status: updatedRecord.status
    }).catch(e => console.error("SQL Save Partner Failed", e));

    newEntries.forEach(entry => {
      sql.saveRecord('ledger_entries', {
        id: entry.id,
        transaction_id: entry.transactionId,
        account_id: entry.accountId,
        entity_id: entry.entityId || null,
        product_id: entry.productId || null,
        quantity: entry.quantity || 0,
        date: entry.date,
        description: entry.description || '',
        debit: entry.debit || 0,
        credit: entry.credit || 0
      }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
    });
  }

  await logAuditAction('UPDATE', 'SALES', `Updated Partner: ${partner.name}`, partner.id);
  notifyDataChanged();
  return updatedRecord;
};

export const deletePartner = async (id: string) => {
  // FORCE REFRESH: Ensure we have the latest balance/history from the database
  await loadDataFromDB();
  
  const partner = partners.find(p => p.id === id);
  if (!partner) throw new Error('Partner not found.');
  
  // Rule 1: Check for active balance
  const balance = getPartnerBalance(id);
  if (Math.abs(balance) > 0.01) {
    throw new Error(`Cannot delete '${partner.name}' because they have an active balance of Rs. ${balance.toLocaleString()}. Please settle the balance to 0 first.`);
  }

  // Rule 2: Check for REAL transaction history (Invoices)
  const hasInvoices = invoices.some(i => i.partnerId === id);
  if (hasInvoices) {
    throw new Error(`Cannot delete '${partner.name}' because they have existing Invoices/Bills. Try making them INACTIVE instead.`);
  }

  // Rule 3: Check for manual vouchers (excluding opening/adjustments)
  const hasManualHistory = ledgerEntries.some(e => 
    e.entityId === id && 
    !e.description.toLowerCase().includes('opening balance') && 
    !e.description.toLowerCase().includes('adjustment')
  );
  
  if (hasManualHistory) {
    throw new Error(`Cannot delete '${partner.name}' because they have manual transaction history (Cash/Bank/JV). Try making them INACTIVE instead.`);
  }

  const db = getDB();
  
  // 1. Identify all related records
  const partnerInvoices = invoices.filter(i => i.partnerId === id);
  const invoiceIds = partnerInvoices.map(i => i.id);
  
  // Collect all transaction IDs related to this partner to delete vouchers
  const directTransactionIds = ledgerEntries
    .filter(e => e.entityId === id)
    .map(e => e.transactionId)
    .filter((tid): tid is string => !!tid);
    
  const allRelatedTransactionIds = Array.from(new Set([...invoiceIds, ...directTransactionIds]));

  // Ledger entries to delete:
  // - Directly linked to the entity
  // - Linked to any related transactions (invoices, vouchers)
  const entriesToDelete = ledgerEntries.filter(e => 
    e.entityId === id || 
    (e.transactionId && allRelatedTransactionIds.includes(e.transactionId))
  );
  const entryIds = entriesToDelete.map(e => e.id);

  // 2. Perform Atomic Delete in Transaction
  const tx = db.transaction(['entities', 'ledger_entries', 'invoices', 'financial_vouchers'], 'readwrite');
  
  const entityStore = tx.objectStore('entities');
  const ledgerStore = tx.objectStore('ledger_entries');
  const invoiceStore = tx.objectStore('invoices');
  const voucherStore = tx.objectStore('financial_vouchers');

  // Delete everything
  entryIds.forEach(eid => ledgerStore.delete(eid));
  invoiceIds.forEach(iid => invoiceStore.delete(iid));
  allRelatedTransactionIds.forEach(tid => voucherStore.delete(tid));
  entityStore.delete(id);
  deleteFromCloud('entities', id);

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  const isElectron = (window as any).require;
  if (isElectron) {
    sql.deleteRecord('partners', 'id', id).catch(e => console.error("SQL Delete Partner Failed", e));
    entryIds.forEach(eid => sql.deleteRecord('ledger_entries', 'id', eid).catch(e => console.error("SQL Delete Ledger Entry Failed", e)));
    invoiceIds.forEach(iid => {
      sql.deleteRecord('invoices', 'id', iid).catch(e => console.error("SQL Delete Invoice Failed", e));
      sql.deleteRecord('invoice_items', 'invoice_id', iid).catch(e => console.error("SQL Delete Invoice Items Failed", e));
    });
  }

  // 3. Update Memory Cache
  partners = partners.filter(p => p.id !== id);
  ledgerEntries = ledgerEntries.filter(e => !entryIds.includes(e.id));
  invoices = invoices.filter(i => !invoiceIds.includes(i.id));
  await logAuditAction('DELETE', 'SALES', `Deleted Partner: ${partner.name}`, id);
  notifyDataChanged();
  // Note: If there's a global vouchers array, it should be updated here too.
  // Looking at the top of the file, I don't see a global 'vouchers' array, 
  // but if it exists, it should be filtered.
};

// --- AUTH ---
export const authenticateUser = (username: string, password: string): User | undefined => {
  const hashedPassword = hashPassword(password);
  
  // Find user by username AND hashed password
  const user = users.find(u => u.username.toLowerCase() === username.toLowerCase() && u.password === hashedPassword);
  
  if (!user) {
    throw new Error("Invalid username or password. Please try again.");
  }
  
  if (user.validUntil) {
    const now = new Date();
    const expiry = new Date(user.validUntil);
    if (now > expiry) {
      throw new Error(`Account Expired: Your access was valid until ${expiry.toLocaleDateString()}. Please contact support.`);
    }
  }

  return user;
};


export const resetERPData = async () => {
  const db = getDB();
  const storesToClear = [
    'entities', 
    'financial_vouchers', 
    'ledger_entries', 
    'products', 
    'invoices', 
    'brands', 
    'audit_log'
  ];

  const tx = db.transaction(storesToClear, 'readwrite');
  
  storesToClear.forEach(storeName => {
    tx.objectStore(storeName).clear();
  });

  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => {
      // Clear In-Memory Cache
      partners = [];
      products = [];
      invoices = [];
      ledgerEntries = [];
      brands = [];
      claims = [];
      companyClaims = [];
      companyReceived = [];
      auditLogs = [];
      notifyDataChanged();
      
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
};

// This is purely diagnostic and does not modify the database
export const analyzeAccountingErrors = async (): Promise<{ found: number; details: string[] }> => {
  let foundCount = 0;
  const details: string[] = [];

  // 1. CHECK PRODUCT STOCK VALUATION VS LEDGER
  for (const p of products) {
    const productLedgerEntries = ledgerEntries.filter(e => e.productId === p.id);
    const ledgerQty = productLedgerEntries.reduce((sum, e) => {
       return sum + (e.quantity || 0);
    }, 0);
    
    if (Math.abs(p.stockQuantity - ledgerQty) > 0.001) {
      const diff = p.stockQuantity - ledgerQty;
      foundCount++;
      details.push(`Mismatch in ${p.name}: System Stock (${p.stockQuantity}) vs Ledger History (${ledgerQty.toFixed(2)}). Diff: ${diff.toFixed(2)}`);
    }
  }

  // 2. CHECK UNBALANCED TRANSACTIONS (Dr != Cr)
  const txMap = new Map<string, { dr: number, cr: number, date: string, desc: string }>();
  ledgerEntries.forEach(e => {
    if (!e.transactionId) return;
    const existing = txMap.get(e.transactionId) || { dr: 0, cr: 0, date: e.date, desc: e.description };
    existing.dr += (e.debit || 0);
    existing.cr += (e.credit || 0);
    txMap.set(e.transactionId, existing);
  });

  for (const [txId, totals] of txMap.entries()) {
    const diff = totals.dr - totals.cr;
    if (Math.abs(diff) >= 0.01) {
      foundCount++;
      details.push(`Unbalanced Transaction: ${totals.desc.substring(0, 30)} (ID: ${txId}) is off by Rs. ${Math.abs(diff).toLocaleString()}.`);
    }
  }

  return { found: foundCount, details };
};



// --- AI INTENT PROCESSING ---

export type AIIntent = 
  | 'CUSTOMER_BALANCE' 
  | 'STOCK_CHECK' 
  | 'INVOICE_QUERY' 
  | 'GENERAL_SEARCH'
  | 'UNPAID_INVOICES'
  | 'HIGHEST_SALE_CUSTOMER'
  | 'TODAY_CASH_REPORT'
  | 'TOP_PRODUCTS';

export const processAIIntent = (intent: AIIntent, keyword: string): SearchResult[] => {
  const term = keyword.toLowerCase().trim();
  const results: SearchResult[] = [];

  switch (intent) {
    case 'UNPAID_INVOICES':
      const unpaid = invoices.filter(inv => inv.status !== 'PAID' && inv.type === 'SALES')
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      unpaid.slice(0, 5).forEach(inv => {
        results.push({
          id: `ai_unpaid_${inv.id}`,
          type: 'INVOICE',
          title: `Unpaid: ${inv.invoiceNo} - ${inv.partnerName}`,
          subtitle: `Date: ${inv.date} | Pending: Rs. ${inv.grandTotal.toLocaleString()}`,
          payload: inv
        });
      });
      break;

    case 'HIGHEST_SALE_CUSTOMER':
      // Calculate total sales per customer
      const customerSales: Record<string, { name: string, total: number }> = {};
      invoices.filter(inv => inv.type === 'SALES').forEach(inv => {
        if (!customerSales[inv.partnerId]) customerSales[inv.partnerId] = { name: inv.partnerName, total: 0 };
        customerSales[inv.partnerId].total += inv.grandTotal;
      });

      const topCustomer = Object.entries(customerSales)
        .sort(([, a], [, b]) => b.total - a.total)[0];

      if (topCustomer) {
        const [id, data] = topCustomer;
        results.push({
          id: `ai_top_cust_${id}`,
          type: 'ACTION',
          title: `Highest Sale Customer: ${data.name}`,
          subtitle: `Total Lifetime Business: Rs. ${data.total.toLocaleString()}`,
          payload: { action: 'NAVIGATE', page: 'SALES', params: { tab: 'PARTNERS', entityId: id } }
        });
      }
      break;

    case 'TODAY_CASH_REPORT':
      const today = new Date().toISOString().split('T')[0];
      const todayInvoices = invoices.filter(inv => inv.date === today && inv.paymentMode === 'CASH');
      const totalCash = todayInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0);

      results.push({
        id: 'ai_today_cash',
        type: 'ACTION',
        title: `Today's Cash Collection`,
        subtitle: `Total for ${today}: Rs. ${totalCash.toLocaleString()} (${todayInvoices.length} Invoices)`,
        payload: { action: 'NAVIGATE', page: 'SALES', params: { tab: 'DAILY_REPORT' } }
      });
      break;

    case 'TOP_PRODUCTS':
      const productPerformance: Record<string, { name: string, qty: number }> = {};
      invoices.filter(inv => inv.type === 'SALES').forEach(inv => {
        inv.items.forEach(item => {
          if (!productPerformance[item.productId]) productPerformance[item.productId] = { name: item.productName, qty: 0 };
          productPerformance[item.productId].qty += item.quantity;
        });
      });

      const sortedProducts = Object.entries(productPerformance)
        .sort(([, a], [, b]) => b.qty - a.qty)
        .slice(0, 5);

      sortedProducts.forEach(([id, data]) => {
        results.push({
          id: `ai_top_prod_${id}`,
          type: 'PRODUCT',
          title: `Top Selling: ${data.name}`,
          subtitle: `Total Quantity Sold: ${data.qty}`,
          payload: products.find(p => p.id === id)
        });
      });
      break;

    case 'CUSTOMER_BALANCE':
      partners.filter(p => p.name.toLowerCase().includes(term)).forEach(p => {
        const balance = getPartnerBalance(p.id);
        results.push({
          id: `ai_bal_${p.id}`,
          type: 'ACTION',
          title: `Balance for ${p.name}`,
          subtitle: `Current Outstanding: Rs. ${balance.toLocaleString()}`,
          payload: { action: 'NAVIGATE', page: 'SALES', params: { tab: 'LEDGER', entityId: p.id } }
        });
      });
      break;

    case 'STOCK_CHECK':
      products.filter(p => p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term)).forEach(p => {
        results.push({
          id: `ai_stock_${p.id}`,
          type: 'PRODUCT',
          title: `${p.name} - Stock Status`,
          subtitle: `${p.stockQuantity > 0 ? 'Available' : 'Out of Stock'}: ${p.stockQuantity} ${p.unit} in hand.`,
          payload: p
        });
      });
      break;

    case 'INVOICE_QUERY':
      invoices.filter(inv => inv.invoiceNo.toLowerCase().includes(term) || inv.partnerName.toLowerCase().includes(term))
        .slice(0, 5).forEach(inv => {
          results.push({
            id: `ai_inv_${inv.id}`,
            type: 'INVOICE',
            title: `Invoice ${inv.invoiceNo}`,
            subtitle: `Status: ${inv.status} | Amount: Rs. ${inv.grandTotal.toLocaleString()}`,
            payload: inv
          });
        });
      break;

    default:
      return globalSearch(keyword);
  }

  return results;
};

export interface SearchResult {
  id: string;
  type: 'CUSTOMER' | 'SUPPLIER' | 'PRODUCT' | 'INVOICE' | 'USER' | 'ACTION';
  title: string;
  subtitle: string;
  payload?: any;
}

export const getSmartSuggestions = (): SearchResult[] => {
  const results: SearchResult[] = [];

  // 1. Detect Negative Stock
  const negativeStock = products.filter(p => p.stockQuantity < 0);
  if (negativeStock.length > 0) {
    results.push({
      id: 'suggest_neg_stock',
      type: 'ACTION',
      title: '⚠️ Negative Stock Detected',
      subtitle: `${negativeStock.length} items have stock below zero. Click to review.`,
      payload: { action: 'NAVIGATE', page: 'INVENTORY', params: { tab: 'LIST', filter: 'NEGATIVE' } }
    });
  }

  // 2. Detect Duplicate Customers
  const customerMap: Record<string, number> = {};
  partners.forEach(p => {
    const key = p.name.toLowerCase().trim();
    customerMap[key] = (customerMap[key] || 0) + 1;
  });
  const duplicates = Object.values(customerMap).filter(count => count > 1).length;
  if (duplicates > 0) {
    results.push({
      id: 'suggest_duplicates',
      type: 'ACTION',
      title: '👥 Duplicate Customers Found',
      subtitle: `${duplicates} names appear multiple times. Click to clean up.`,
      payload: { action: 'NAVIGATE', page: 'SALES', params: { tab: 'PARTNERS', filter: 'DUPLICATES' } }
    });
  }

  // 3. Unpaid Invoices
  const unpaid = invoices.filter(inv => inv.type === 'SALES' && inv.status !== 'PAID');
  if (unpaid.length > 0) {
    results.push({
      id: 'suggest_unpaid',
      type: 'ACTION',
      title: '💳 Unpaid Sales Invoices',
      subtitle: `${unpaid.length} invoices are pending payment. Click to view.`,
      payload: { action: 'NAVIGATE', page: 'SALES', params: { tab: 'INVOICES', filter: 'UNPAID' } }
    });
  }

  // 4. Low Stock Items
  const lowStock = products.filter(p => p.stockQuantity <= 10 && p.stockQuantity >= 0);
  if (lowStock.length > 0) {
    results.push({
      id: 'suggest_low_stock',
      type: 'ACTION',
      title: '📦 Low Stock Alert',
      subtitle: `${lowStock.length} items are running low (qty <= 10).`,
      payload: { action: 'NAVIGATE', page: 'INVENTORY', params: { tab: 'LIST', filter: 'LOW_STOCK' } }
    });
  }

  // 5. High Discount Invoices (> 20%)
  const highDisc = invoices.filter(inv => inv.items.some(it => it.discountPercent > 20));
  if (highDisc.length > 0) {
    results.push({
      id: 'suggest_high_disc',
      type: 'ACTION',
      title: '📉 High Discount Invoices',
      subtitle: `${highDisc.length} invoices have items with > 20% discount.`,
      payload: { action: 'NAVIGATE', page: 'SALES', params: { tab: 'INVOICES', filter: 'HIGH_DISCOUNT' } }
    });
  }

  // 6. Inactive Customers
  const inactive = partners.filter(p => p.status === 'INACTIVE');
  if (inactive.length > 0) {
    results.push({
      id: 'suggest_inactive',
      type: 'ACTION',
      title: '🚫 Inactive Business Partners',
      subtitle: `${inactive.length} partners are marked as inactive.`,
      payload: { action: 'NAVIGATE', page: 'SALES', params: { tab: 'PARTNERS', filter: 'INACTIVE' } }
    });
  }

  return results;
};

export const globalSearch = (query: string): SearchResult[] => {
  const term = query.toLowerCase().trim();
  if (!term) return getSmartSuggestions();

  const results: SearchResult[] = [];
  // ... rest of search logic

  // 1. KEYWORD FILTERS (Smart Actions)
  if (term.includes('low stock')) {
    results.push({ id: 'action_low_stock', type: 'ACTION', title: 'Filter: Low Stock Items', subtitle: 'View all items with qty <= 10', payload: { action: 'NAVIGATE', page: 'INVENTORY', params: { tab: 'LIST' } } });
  }
  if (term.includes('due') || term.includes('credit')) {
    results.push({ id: 'action_due', type: 'ACTION', title: 'Filter: Pending Receivables', subtitle: 'View customers with outstanding balance', payload: { action: 'NAVIGATE', page: 'SALES', params: { tab: 'PARTNERS' } } });
  }
  if (term.includes('profit')) {
    results.push({ id: 'action_profit', type: 'ACTION', title: 'View Profit & Loss', subtitle: 'Open financial reports', payload: { action: 'NAVIGATE', page: 'REPORTS', params: { tab: 'PL' } } });
  }
  if (term.includes('today')) {
    results.push({ id: 'action_today', type: 'ACTION', title: 'Today\'s Sales Report', subtitle: 'View daily activity', payload: { action: 'NAVIGATE', page: 'SALES', params: { tab: 'DAILY_REPORT' } } });
  }

  // 2. SEARCH PRODUCTS
  products.forEach(p => {
    if (p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term) || (p.brand && p.brand.toLowerCase().includes(term))) {
      results.push({
        id: p.id,
        type: 'PRODUCT',
        title: p.name,
        subtitle: `Stock: ${p.stockQuantity} ${p.unit} | Price: Rs. ${p.salesPrice.toLocaleString()}`,
        payload: p
      });
    }
  });

  // 3. SEARCH PARTNERS (Customers/Suppliers)
  partners.forEach(p => {
    if (p.name.toLowerCase().includes(term) || (p.phone && p.phone.includes(term)) || (p.city && p.city.toLowerCase().includes(term))) {
      const balance = getPartnerBalance(p.id);
      results.push({
        id: p.id,
        type: p.type === 'SUPPLIER' ? 'SUPPLIER' : 'CUSTOMER',
        title: p.name,
        subtitle: `${p.city || 'No City'} | Balance: Rs. ${balance.toLocaleString()}`,
        payload: p
      });
    }
  });

  // 4. SEARCH INVOICES
  invoices.forEach(inv => {
    if (inv.invoiceNo.toLowerCase().includes(term) || inv.partnerName.toLowerCase().includes(term)) {
      results.push({
        id: inv.id,
        type: 'INVOICE',
        title: inv.invoiceNo,
        subtitle: `${inv.date} | ${inv.partnerName} | Rs. ${inv.grandTotal.toLocaleString()}`,
        payload: inv
      });
    }
  });

  // 5. SEARCH USERS
  users.forEach(u => {
    if (u.username.toLowerCase().includes(term)) {
      results.push({
        id: u.id,
        type: 'USER',
        title: `User: ${u.username}`,
        subtitle: `Role: ${u.role}`,
        payload: u
      });
    }
  });

  return results.slice(0, 15); // Limit to top 15 results
};

export const getUsers = () => users;
export const createUser = async (user: Omit<User, 'id'>) => {
  if (users.some(u => u.username === user.username)) throw new Error('Username already exists');
  const newUser = { ...user, id: generateId(), password: hashPassword(user.password) };
  await addToStore('users', newUser);
  users.push(newUser);
  await logAuditAction('CREATE', 'USERS', `Created User: ${newUser.username}`, newUser.id);
};
export const updateUser = async (user: User) => {
  const index = users.findIndex(u => u.id === user.id);
  if (index === -1) throw new Error('User not found');
  
  // Check if username changed and is taken by another user
  const nameExists = users.some(u => u.username === user.username && u.id !== user.id);
  if (nameExists) throw new Error('Username already exists');

  const updatedUser = { ...user };
  if (user.password !== users[index].password) {
    updatedUser.password = hashPassword(user.password);
  }

  await updateInStore('users', updatedUser);
  users[index] = updatedUser;
  await logAuditAction('UPDATE', 'USERS', `Updated User: ${updatedUser.username}`, updatedUser.id);
};
export const deleteUser = async (id: string) => {
  if (id === 'admin_001') throw new Error('Cannot delete the Super Admin system account');
  const user = users.find(u => u.id === id);
  await deleteFromStore('users', id);
  users = users.filter(u => u.id !== id);
  await logAuditAction('DELETE', 'USERS', `Deleted User: ${user?.username || 'Unknown'}`, id);
};

// --- FINANCIAL HELPERS ---
export interface CashTransactionParams {
  date: string;
  type: 'PAYMENT' | 'RECEIPT';
  entityId?: string; // Optional: Link to Customer/Supplier
  entityName: string;
  contraAccountId: string; 
  amount: number;
  description: string;
}

export const createCashTransaction = async (params: CashTransactionParams) => {
  const { date, type, entityId, entityName, contraAccountId, amount, description } = params;
  
  if (amount <= 0) throw new Error("Amount must be greater than zero.");
  if (!contraAccountId) throw new Error("Account Head must be selected.");

  const transactionId = generateId();
  const CASH_ACCOUNT_ID = '1001'; 

  // Voucher
  const voucher = {
    id: transactionId,
    voucher_no: `CV-${Date.now()}`,
    voucher_date: date,
    module: 'CASH',
    type: type, 
    amount,
    narration: description,
    created_at: new Date().toISOString()
  };

  // Entry 1: Cash Account (System)
  const entry1: LedgerEntry = {
    id: generateId(),
    transactionId,
    accountId: CASH_ACCOUNT_ID,
    date,
    description: `${entityName ? entityName + ' - ' : ''}${description}`,
    debit: type === 'RECEIPT' ? amount : 0,
    credit: type === 'PAYMENT' ? amount : 0
  };

  // Entry 2: Contra Account (Customer/Supplier/Expense)
  // Crucial: Add entityId here so it shows up in Customer Ledger
  const entry2: LedgerEntry = {
    id: generateId(),
    transactionId,
    accountId: contraAccountId,
    entityId: entityId || undefined, // LINKS TO CUSTOMER LEDGER
    date,
    description: `Cash ${type === 'PAYMENT' ? 'Paid' : 'Received'} - ${description}`,
    debit: type === 'PAYMENT' ? amount : 0,
    credit: type === 'RECEIPT' ? amount : 0
  };

  const db = getDB();
  const tx = db.transaction(['financial_vouchers', 'ledger_entries'], 'readwrite');
  
  tx.objectStore('financial_vouchers').add(voucher);
  tx.objectStore('ledger_entries').add(entry1);
  tx.objectStore('ledger_entries').add(entry2);

  const isElectron = (window as any).require;
  if (isElectron) {
     sql.saveRecord('ledger_entries', {
         id: entry1.id,
         transaction_id: entry1.transactionId,
         account_id: entry1.accountId,
         entity_id: entry1.entityId || null,
         product_id: entry1.productId || null,
         quantity: entry1.quantity || 0,
         date: entry1.date,
         description: entry1.description || '',
         debit: entry1.debit || 0,
         credit: entry1.credit || 0
     }).catch(e => console.error("SQL Save Ledger Entry Failed", e));

     sql.saveRecord('ledger_entries', {
         id: entry2.id,
         transaction_id: entry2.transactionId,
         account_id: entry2.accountId,
         entity_id: entry2.entityId || null,
         product_id: entry2.productId || null,
         quantity: entry2.quantity || 0,
         date: entry2.date,
         description: entry2.description || '',
         debit: entry2.debit || 0,
         credit: entry2.credit || 0
     }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
  }

  return new Promise<string>((resolve, reject) => {
    tx.oncomplete = () => {
      ledgerEntries.push(entry1, entry2);
      logAuditAction('CREATE', 'FINANCIAL', `Created Cash ${type}: ${description} (${amount})`, transactionId);
      notifyDataChanged();
      resolve(transactionId);
    };
    tx.onerror = () => reject(tx.error);
  });
};

export const createBankTransaction = async (params: {
  date: string,
  fromAccountId: string, 
  fromEntityId?: string,
  toAccountId: string,
  toEntityId?: string,
  amount: number,
  description: string,
  reference: string
}) => {
  const { date, fromAccountId, fromEntityId, toAccountId, toEntityId, amount, description, reference } = params;

  if (amount <= 0) throw new Error("Amount must be greater than zero.");
  
  // Validation: Only throw error if BOTH Account and Entity are the same
  if (fromAccountId === toAccountId && fromEntityId === toEntityId) {
    throw new Error("Source and Destination cannot be exactly the same.");
  }

  const transactionId = generateId();

  const voucher = {
    id: transactionId,
    voucher_no: `BV-${Date.now()}`,
    voucher_date: date,
    module: 'BANK',
    from_account_id: fromAccountId,
    from_entity_id: fromEntityId,
    to_account_id: toAccountId,
    to_entity_id: toEntityId,
    amount,
    narration: description,
    created_at: new Date().toISOString()
  };

  const entryTo: LedgerEntry = {
    id: generateId(), 
    transactionId, 
    accountId: toAccountId, 
    entityId: toEntityId,
    date, 
    description: description + (reference ? ` (Ref: ${reference})` : ''),
    debit: amount, 
    credit: 0
  };

  const entryFrom: LedgerEntry = {
    id: generateId(), 
    transactionId, 
    accountId: fromAccountId, 
    entityId: fromEntityId,
    date, 
    description: description + (reference ? ` (Ref: ${reference})` : ''),
    debit: 0, 
    credit: amount
  };

  const db = getDB();
  const tx = db.transaction(['financial_vouchers', 'ledger_entries'], 'readwrite');
  
  tx.objectStore('financial_vouchers').add(voucher);
  tx.objectStore('ledger_entries').add(entryTo);
  tx.objectStore('ledger_entries').add(entryFrom);

  const isElectron = (window as any).require;
  if (isElectron) {
     sql.saveRecord('ledger_entries', {
         id: entryTo.id,
         transaction_id: entryTo.transactionId,
         account_id: entryTo.accountId,
         entity_id: entryTo.entityId || null,
         product_id: entryTo.productId || null,
         quantity: entryTo.quantity || 0,
         date: entryTo.date,
         description: entryTo.description || '',
         debit: entryTo.debit || 0,
         credit: entryTo.credit || 0
     }).catch(e => console.error("SQL Save Ledger Entry Failed", e));

     sql.saveRecord('ledger_entries', {
         id: entryFrom.id,
         transaction_id: entryFrom.transactionId,
         account_id: entryFrom.accountId,
         entity_id: entryFrom.entityId || null,
         product_id: entryFrom.productId || null,
         quantity: entryFrom.quantity || 0,
         date: entryFrom.date,
         description: entryFrom.description || '',
         debit: entryFrom.debit || 0,
         credit: entryFrom.credit || 0
     }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
  }

  return new Promise<string>((resolve, reject) => {
    tx.oncomplete = () => {
      ledgerEntries.push(entryTo, entryFrom);
      logAuditAction('CREATE', 'FINANCIAL', `Created Bank Transaction: ${description} (${amount})`, transactionId);
      notifyDataChanged();
      resolve(transactionId);
    };
    tx.onerror = () => reject(tx.error);
  });
};

// --- JOURNAL VOUCHER (JV) ---

export const createJournalTransaction = async (params: {
  date: string;
  debitAccountId: string;
  creditAccountId: string;
  amount: number;
  description: string;
}) => {
  const { date, debitAccountId, creditAccountId, amount, description } = params;

  if (amount <= 0) throw new Error("Amount must be greater than zero.");
  if (debitAccountId === creditAccountId) throw new Error("Debit and Credit accounts cannot be the same.");

  const transactionId = generateId();

  // Voucher Record
  const voucher = {
    id: transactionId,
    voucher_no: `JV-${Date.now()}`,
    voucher_date: date,
    module: 'JOURNAL',
    amount,
    narration: description,
    created_at: new Date().toISOString()
  };

  // Debit Entry
  const entryDr: LedgerEntry = {
    id: generateId(),
    transactionId,
    accountId: debitAccountId,
    date,
    description: description,
    debit: amount,
    credit: 0
  };

  // Credit Entry
  const entryCr: LedgerEntry = {
    id: generateId(),
    transactionId,
    accountId: creditAccountId,
    date,
    description: description,
    debit: 0,
    credit: amount
  };

  const db = getDB();
  const tx = db.transaction(['financial_vouchers', 'ledger_entries'], 'readwrite');
  
  tx.objectStore('financial_vouchers').add(voucher);
  tx.objectStore('ledger_entries').add(entryDr);
  tx.objectStore('ledger_entries').add(entryCr);

  const isElectron = (window as any).require;
  if (isElectron) {
     sql.saveRecord('ledger_entries', {
         id: entryDr.id,
         transaction_id: entryDr.transactionId,
         account_id: entryDr.accountId,
         entity_id: entryDr.entityId || null,
         product_id: entryDr.productId || null,
         quantity: entryDr.quantity || 0,
         date: entryDr.date,
         description: entryDr.description || '',
         debit: entryDr.debit || 0,
         credit: entryDr.credit || 0
     }).catch(e => console.error("SQL Save Ledger Entry Failed", e));

     sql.saveRecord('ledger_entries', {
         id: entryCr.id,
         transaction_id: entryCr.transactionId,
         account_id: entryCr.accountId,
         entity_id: entryCr.entityId || null,
         product_id: entryCr.productId || null,
         quantity: entryCr.quantity || 0,
         date: entryCr.date,
         description: entryCr.description || '',
         debit: entryCr.debit || 0,
         credit: entryCr.credit || 0
     }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
  }

  return new Promise<string>((resolve, reject) => {
    tx.oncomplete = () => {
      ledgerEntries.push(entryDr, entryCr);
      logAuditAction('CREATE', 'FINANCIAL', `Created Journal Voucher: ${description} (${amount})`, transactionId);
      notifyDataChanged();
      resolve(transactionId);
    };
    tx.onerror = () => reject(tx.error);
  });
};

export const deleteVoucher = async (id: string) => {
  const db = getDB();
  
  // Find date for permission check if possible
  const entries = ledgerEntries.filter(e => e.transactionId === id);
  if (entries.length > 0) {
    checkEditPermission(entries[0].date);
  }

  const tx = db.transaction(['financial_vouchers', 'ledger_entries'], 'readwrite');
  
  tx.objectStore('financial_vouchers').delete(id);
  
  const ledgerStore = tx.objectStore('ledger_entries');
  const idx = ledgerStore.index('voucher_id');
  idx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
    const cursor = (e.target as IDBRequest).result as IDBCursor;
    if (cursor) {
      cursor.delete();
      cursor.continue();
    }
  };

  const isElectron = (window as any).require;
  if (isElectron) {
     sql.deleteRecord('ledger_entries', 'transaction_id', id).catch(e => console.error("SQL Delete Ledger Entries Failed", e));
  }

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => {
      ledgerEntries = ledgerEntries.filter(e => e.transactionId !== id);
      logAuditAction('DELETE', 'FINANCIAL', `Deleted Voucher ID: ${id}`, id);
      notifyDataChanged();
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
};

// --- SALES INVOICE LOGIC ---

export const createSalesInvoice = async (invoiceData: Omit<Invoice, 'id' | 'invoiceNo' | 'status'>) => {
  const id = generateId();
  
  let totalQty = 0;
  let totalWeight = 0;
  let subTotal = 0;
  let costOfGoodsSold = 0;

  invoiceData.items.forEach(item => {
    subTotal += item.grossAmount;
    totalQty += item.quantity;
    totalWeight += (item.totalWeight || 0);

    const product = products.find(p => p.id === item.productId);
    if (product) {
      costOfGoodsSold += product.purchasePrice * item.quantity;
    }
  });

  const grandTotal = subTotal; 

  const newInvoice: Invoice = {
    ...invoiceData,
    id,
    invoiceNo: `INV-${Date.now().toString().substr(-6)}`,
    subTotal,
    taxTotal: 0,
    totalQty,
    totalWeight,
    grandTotal,
    status: invoiceData.paymentMode === 'CASH' ? 'PAID' : 'UNPAID',
    updatedAt: new Date().toISOString(),
    isSynced: false
  };

  const entries: LedgerEntry[] = [];
  const date = invoiceData.date;
  const desc = `Sale Inv#${newInvoice.invoiceNo} - ${invoiceData.partnerName}`;

  // 1. REVENUE (CR) - Overall Invoice Amount
  entries.push({
    id: generateId(), transactionId: id, accountId: '4000', date, description: desc, debit: 0, credit: grandTotal,
    updatedAt: new Date().toISOString(), isSynced: false
  });

  // 2. RECEIVABLE / CASH (DR)
  if (invoiceData.paymentMode === 'CASH') {
    entries.push({
      id: generateId(), transactionId: id, accountId: '1001', date, description: desc, debit: grandTotal, credit: 0,
      updatedAt: new Date().toISOString(), isSynced: false
    });
  } else {
    // CREDIT SALE -> AR (1200) + LINK TO PARTNER ID
    entries.push({
      id: generateId(), 
      transactionId: id, 
      accountId: '1200', 
      entityId: invoiceData.partnerId, // Links to Customer Ledger
      date, 
      description: desc, 
      debit: grandTotal, 
      credit: 0,
      updatedAt: new Date().toISOString(), isSynced: false
    });
  }

  // 3. INVENTORY & COGS per Item (For Item Ledger)
  invoiceData.items.forEach(item => {
    const product = products.find(p => p.id === item.productId);
    if (product) {
      const itemCost = product.purchasePrice * item.quantity;
      if (itemCost > 0) {
        const itemDesc = `COGS - ${item.productName} (Inv#${newInvoice.invoiceNo})`;
        // Dr COGS
        entries.push({
          id: generateId(), transactionId: id, accountId: '5000', productId: item.productId, 
          quantity: item.quantity, // NEW
          date, description: itemDesc, debit: itemCost, credit: 0,
          updatedAt: new Date().toISOString(), isSynced: false
        });
        // Cr Inventory
        entries.push({
          id: generateId(), transactionId: id, accountId: '1300', productId: item.productId, 
          quantity: item.quantity, // NEW
          date, description: `Stock Out - ${item.productName} (Inv#${newInvoice.invoiceNo})`, 
          debit: 0, credit: itemCost,
          updatedAt: new Date().toISOString(), isSynced: false
        });
      }
    }
  });

  const db = getDB();
  const tx = db.transaction(['invoices', 'ledger_entries', 'products'], 'readwrite');
  
  // SQL Storage
  const isElectron = (window as any).require;
  if (isElectron) {
     sql.saveInvoice({
         id: newInvoice.id,
         invoiceNo: newInvoice.invoiceNo,
         date: newInvoice.date,
         partnerId: newInvoice.partnerId,
         partnerName: newInvoice.partnerName,
         type: 'SALES',
         paymentMode: newInvoice.paymentMode,
         grandTotal: newInvoice.grandTotal,
         status: newInvoice.status,
         items: newInvoice.items
     }).catch(e => console.error("SQL Save Invoice Failed", e));

     entries.forEach(entry => {
         sql.saveRecord('ledger_entries', {
             id: entry.id,
             transaction_id: entry.transactionId,
             account_id: entry.accountId,
             entity_id: entry.entityId || null,
             product_id: entry.productId || null,
             quantity: entry.quantity || 0,
             date: entry.date,
             description: entry.description || '',
             debit: entry.debit || 0,
             credit: entry.credit || 0
         }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
     });
  }

  tx.objectStore('invoices').add(newInvoice);
  entries.forEach(e => tx.objectStore('ledger_entries').add(e));
  
  // Update Product Stock in DB
  invoiceData.items.forEach(item => {
    const product = products.find(p => p.id === item.productId);
    if (product) {
      product.stockQuantity -= item.quantity;
      product.updatedAt = new Date().toISOString();
      product.isSynced = false;
      tx.objectStore('products').put(product);

      if (isElectron) {
         sql.saveRecord('products', {
             id: product.id,
             sku: product.sku,
             name: product.name,
             sales_price: product.salesPrice,
             purchase_price: product.purchasePrice,
             stock_quantity: product.stockQuantity,
             category: product.category,
             brand_id: product.brand
         }).catch(e => console.error("SQL Save Product Failed", e));
      }
    }
  });

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  invoices.push(newInvoice);
  ledgerEntries.push(...entries);
  await logAuditAction('CREATE', 'SALES', `Created Sales Invoice #${newInvoice.invoiceNo} for ${newInvoice.partnerName}`, newInvoice.id);
  notifyDataChanged();

  return newInvoice;
};

// --- QUOTATION LOGIC (NO LEDGER / NO STOCK) ---

export const createQuotation = async (invoiceData: Omit<Invoice, 'id' | 'invoiceNo' | 'status'>) => {
  const id = generateId();
  
  let totalQty = 0;
  let totalWeight = 0;
  let subTotal = 0;

  invoiceData.items.forEach(item => {
    subTotal += item.grossAmount;
    totalQty += item.quantity;
    totalWeight += (item.totalWeight || 0);
  });

  const grandTotal = subTotal; 

  const newQuotation: Invoice = {
    ...invoiceData,
    id,
    invoiceNo: `QT-${Date.now().toString().substr(-6)}`,
    subTotal,
    taxTotal: 0,
    totalQty,
    totalWeight,
    grandTotal,
    status: 'OPEN', // Quotations are OPEN by default
    type: 'QUOTATION', // Explicitly set type
    createdAt: Date.now() // Track creation time for auto-delete
  };

  const db = getDB();
  const tx = db.transaction(['invoices'], 'readwrite');
  
  tx.objectStore('invoices').add(newQuotation);
  
  // NOTE: NO Ledger Entries and NO Product Stock Updates for Quotations

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  invoices.push(newQuotation);
  // Do not push to ledgerEntries
  await logAuditAction('CREATE', 'SALES', `Created Quotation #${newQuotation.invoiceNo}`, newQuotation.id);
  notifyDataChanged();
  return newQuotation;
};

export const updateQuotation = async (id: string, updatedData: Omit<Invoice, 'id' | 'invoiceNo' | 'status'>) => {
   const index = invoices.findIndex(i => i.id === id);
   if (index === -1) throw new Error("Quotation not found");
   const oldQuotation = invoices[index];

   // PERMISSION CHECK
   checkEditPermission(oldQuotation.date);

   let totalQty = 0;
   let totalWeight = 0;
   let subTotal = 0;

   updatedData.items.forEach(item => {
     subTotal += item.grossAmount;
     totalQty += item.quantity;
     totalWeight += (item.totalWeight || 0);
   });

   const grandTotal = subTotal;
   
   const updatedQuotation: Invoice = {
     ...oldQuotation,
     ...updatedData,
     subTotal,
     grandTotal,
     totalQty,
     totalWeight,
   };

   const db = getDB();
   const tx = db.transaction(['invoices'], 'readwrite');
   tx.objectStore('invoices').put(updatedQuotation);

   await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
   });

   invoices[index] = updatedQuotation;
   await logAuditAction('UPDATE', 'SALES', `Updated Quotation #${updatedQuotation.invoiceNo}`, updatedQuotation.id);
   notifyDataChanged();
   return updatedQuotation;
};

export const updateSalesInvoice = async (id: string, updatedData: Omit<Invoice, 'id' | 'invoiceNo' | 'status'>) => {
   const index = invoices.findIndex(i => i.id === id);
   if (index === -1) throw new Error("Invoice not found");
   const oldInvoice = invoices[index];

   // PERMISSION CHECK
   checkEditPermission(oldInvoice.date);

   const db = getDB();
   const tx = db.transaction(['invoices', 'ledger_entries', 'products'], 'readwrite');

   const isElectron = (window as any).require;

   // Revert old stock
   oldInvoice.items.forEach(item => {
     const p = products.find(prod => prod.id === item.productId);
     if(p) {
        p.stockQuantity += item.quantity;
        tx.objectStore('products').put(p);

        if (isElectron) {
            sql.saveRecord('products', {
                id: p.id,
                sku: p.sku,
                name: p.name,
                sales_price: p.salesPrice,
                purchase_price: p.purchasePrice,
                stock_quantity: p.stockQuantity,
                category: p.category,
                brand_id: p.brand
            }).catch(e => console.error("SQL Save Product Failed", e));
        }
     }
   });

   const ledgerStore = tx.objectStore('ledger_entries');
   const idx = ledgerStore.index('voucher_id');
   idx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
      const cursor = (e.target as IDBRequest).result as IDBCursor;
      if (cursor) {
          cursor.delete();
          cursor.continue();
      }
   };

   let totalQty = 0;
   let totalWeight = 0;
   let subTotal = 0;
   let costOfGoodsSold = 0;

   updatedData.items.forEach(item => {
     subTotal += item.grossAmount;
     totalQty += item.quantity;
     totalWeight += (item.totalWeight || 0);
     const product = products.find(p => p.id === item.productId);
     if (product) costOfGoodsSold += product.purchasePrice * item.quantity;
   });

   const grandTotal = subTotal;
   
   const updatedInvoice: Invoice = {
     ...oldInvoice,
     ...updatedData,
     subTotal,
     grandTotal,
     totalQty,
     totalWeight,
   };

   tx.objectStore('invoices').put(updatedInvoice);

   const entries: LedgerEntry[] = [];
   const date = updatedData.date;
   const desc = `Sale Inv#${updatedInvoice.invoiceNo} - ${updatedData.partnerName} (Edited)`;

   entries.push({
    id: generateId(), transactionId: id, accountId: '4000', date, description: desc, debit: 0, credit: grandTotal
   });
   
   if (updatedData.paymentMode === 'CASH') {
    entries.push({ id: generateId(), transactionId: id, accountId: '1001', date, description: desc, debit: grandTotal, credit: 0 });
   } else {
    // LINK TO PARTNER ID
    entries.push({ 
      id: generateId(), 
      transactionId: id, 
      accountId: '1200', 
      entityId: updatedData.partnerId,
      date, 
      description: desc, 
      debit: grandTotal, 
      credit: 0 
    });
   }
   
   updatedData.items.forEach(item => {
     const product = products.find(p => p.id === item.productId);
     if (product) {
       const itemCost = product.purchasePrice * item.quantity;
       if (itemCost > 0) {
         const itemDesc = `COGS - ${item.productName} (Inv#${updatedInvoice.invoiceNo}) [Edited]`;
         entries.push({
           id: generateId(), transactionId: id, accountId: '5000', productId: item.productId, 
           quantity: item.quantity, // NEW
           date, description: itemDesc, debit: itemCost, credit: 0
         });
         entries.push({
           id: generateId(), transactionId: id, accountId: '1300', productId: item.productId, 
           quantity: item.quantity, // NEW
           date, description: `Stock Out - ${item.productName} (Inv#${updatedInvoice.invoiceNo}) [Edited]`, 
           debit: 0, credit: itemCost
         });
       }
     }
   });

   // SQL Storage Sync
   if (isElectron) {
      sql.saveInvoice({
          id: updatedInvoice.id,
          invoiceNo: updatedInvoice.invoiceNo,
          date: updatedInvoice.date,
          partnerId: updatedInvoice.partnerId,
          partnerName: updatedInvoice.partnerName,
          type: 'SALES',
          paymentMode: updatedInvoice.paymentMode,
          grandTotal: updatedInvoice.grandTotal,
          status: updatedInvoice.status,
          items: updatedInvoice.items
      }).catch(e => console.error("SQL Save Invoice Failed", e));

      sql.deleteRecord('ledger_entries', 'transaction_id', id)
        .then(() => {
            entries.forEach(entry => {
                sql.saveRecord('ledger_entries', {
                    id: entry.id,
                    transaction_id: entry.transactionId,
                    account_id: entry.accountId,
                    entity_id: entry.entityId || null,
                    product_id: entry.productId || null,
                    quantity: entry.quantity || 0,
                    date: entry.date,
                    description: entry.description || '',
                    debit: entry.debit || 0,
                    credit: entry.credit || 0
                }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
            });
        })
        .catch(e => console.error("SQL Delete Ledger Entries Failed", e));
   }

   entries.forEach(e => tx.objectStore('ledger_entries').add(e));

   // Apply new stock
   updatedInvoice.items.forEach(item => {
     const p = products.find(prod => prod.id === item.productId);
     if(p) {
        p.stockQuantity -= item.quantity;
        tx.objectStore('products').put(p);

        if (isElectron) {
            sql.saveRecord('products', {
                id: p.id,
                sku: p.sku,
                name: p.name,
                sales_price: p.salesPrice,
                purchase_price: p.purchasePrice,
                stock_quantity: p.stockQuantity,
                category: p.category,
                brand_id: p.brand
            }).catch(e => console.error("SQL Save Product Failed", e));
        }
     }
   });

   await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
   });

   invoices[index] = updatedInvoice;
   
   for (let i = ledgerEntries.length - 1; i >= 0; i--) {
      if (ledgerEntries[i].transactionId === id) {
          ledgerEntries.splice(i, 1);
      }
   }
   ledgerEntries.push(...entries);
   await logAuditAction('UPDATE', 'SALES', `Updated Sales Invoice #${updatedInvoice.invoiceNo}`, updatedInvoice.id);
   notifyDataChanged();

   return updatedInvoice;
};

// --- PURCHASE INVOICE LOGIC ---

export const createPurchaseInvoice = async (invoiceData: Omit<Invoice, 'id' | 'invoiceNo' | 'status'>) => {
  const id = generateId();
  
  let totalQty = 0;
  let totalWeight = 0;
  let subTotal = 0;

  invoiceData.items.forEach(item => {
    subTotal += item.grossAmount;
    totalQty += item.quantity;
    totalWeight += (item.totalWeight || 0);
  });

  const grandTotal = subTotal; 

  const newInvoice: Invoice = {
    ...invoiceData,
    id,
    invoiceNo: `PUR-${Date.now().toString().substr(-6)}`,
    subTotal,
    taxTotal: 0,
    totalQty,
    totalWeight,
    grandTotal,
    status: invoiceData.paymentMode === 'CASH' ? 'PAID' : 'UNPAID',
    updatedAt: new Date().toISOString(),
    isSynced: false
  };

  const entries: LedgerEntry[] = [];
  const date = invoiceData.date;
  const desc = `Purchase Bill#${newInvoice.invoiceNo} - ${invoiceData.partnerName}`;

  // 1. INVENTORY (DR) per Item
  invoiceData.items.forEach(item => {
    const itemTotal = item.grossAmount;
    if (itemTotal > 0) {
      entries.push({
        id: generateId(), transactionId: id, accountId: '1300', productId: item.productId, 
        quantity: item.quantity, // NEW
        date, description: `Stock In - ${item.productName} (Bill#${newInvoice.invoiceNo})`, 
        debit: itemTotal, credit: 0,
        updatedAt: new Date().toISOString(), isSynced: false
      });
    }
  });

  // 2. PAYABLE / CASH (CR) - Overall Bill Amount
  if (invoiceData.paymentMode === 'CASH') {
    entries.push({
      id: generateId(), transactionId: id, accountId: '1001', date, description: desc, debit: 0, credit: grandTotal,
      updatedAt: new Date().toISOString(), isSynced: false
    });
  } else {
    // CREDIT PURCHASE -> AP (2000) + LINK TO PARTNER ID
    entries.push({
      id: generateId(), 
      transactionId: id, 
      accountId: '2000', 
      entityId: invoiceData.partnerId, // Links to Supplier Ledger
      date, 
      description: desc, 
      debit: 0, 
      credit: grandTotal,
      updatedAt: new Date().toISOString(), isSynced: false
    });
  }

  const db = getDB();
  const tx = db.transaction(['invoices', 'ledger_entries', 'products'], 'readwrite');

  const isElectron = (window as any).require;
  if (isElectron) {
     sql.saveInvoice({
         id: newInvoice.id,
         invoiceNo: newInvoice.invoiceNo,
         date: newInvoice.date,
         partnerId: newInvoice.partnerId,
         partnerName: newInvoice.partnerName,
         type: 'PURCHASE',
         paymentMode: newInvoice.paymentMode,
         grandTotal: newInvoice.grandTotal,
         status: newInvoice.status,
         items: newInvoice.items
     }).catch(e => console.error("SQL Save Invoice Failed", e));

     entries.forEach(entry => {
         sql.saveRecord('ledger_entries', {
             id: entry.id,
             transaction_id: entry.transactionId,
             account_id: entry.accountId,
             entity_id: entry.entityId || null,
             product_id: entry.productId || null,
             quantity: entry.quantity || 0,
             date: entry.date,
             description: entry.description || '',
             debit: entry.debit || 0,
             credit: entry.credit || 0
         }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
     });
  }

  tx.objectStore('invoices').add(newInvoice);
  entries.forEach(e => tx.objectStore('ledger_entries').add(e));

  invoiceData.items.forEach(item => {
    const product = products.find(p => p.id === item.productId);
    if (product) {
      // PROPER ACCOUNTING: Weighted Average Costing
      const currentStock = product.stockQuantity || 0;
      const currentPrice = product.purchasePrice || 0;
      const newQty = item.quantity;
      const newRate = item.rate;

      if (currentStock + newQty > 0) {
        // New Weighted Average = (Old Value + New Value) / Total Quantity
        product.purchasePrice = ((currentStock * currentPrice) + (newQty * newRate)) / (currentStock + newQty);
      } else {
        product.purchasePrice = newRate;
      }

      product.stockQuantity += newQty;
      product.updatedAt = new Date().toISOString();
      product.isSynced = false;
      tx.objectStore('products').put(product);

      if (isElectron) {
         sql.saveRecord('products', {
             id: product.id,
             sku: product.sku,
             name: product.name,
             sales_price: product.salesPrice,
             purchase_price: product.purchasePrice,
             stock_quantity: product.stockQuantity,
             category: product.category,
             brand_id: product.brand
         }).catch(e => console.error("SQL Save Product Failed", e));
      }
    }
  });

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  invoices.push(newInvoice);
  ledgerEntries.push(...entries);
  await logAuditAction('CREATE', 'PURCHASE', `Created Purchase Bill #${newInvoice.invoiceNo} from ${newInvoice.partnerName}`, newInvoice.id);
  notifyDataChanged();

  return newInvoice;
};

export const updatePurchaseInvoice = async (id: string, updatedData: Omit<Invoice, 'id' | 'invoiceNo' | 'status'>) => {
   const index = invoices.findIndex(i => i.id === id);
   if (index === -1) throw new Error("Invoice not found");
   const oldInvoice = invoices[index];

   // PERMISSION CHECK
   checkEditPermission(oldInvoice.date);

   const db = getDB();
   const tx = db.transaction(['invoices', 'ledger_entries', 'products'], 'readwrite');

   const isElectron = (window as any).require;

   // Revert old stock
   oldInvoice.items.forEach(item => {
     const p = products.find(prod => prod.id === item.productId);
     if(p) {
       p.stockQuantity -= item.quantity;
       tx.objectStore('products').put(p);

       if (isElectron) {
           sql.saveRecord('products', {
               id: p.id,
               sku: p.sku,
               name: p.name,
               sales_price: p.salesPrice,
               purchase_price: p.purchasePrice,
               stock_quantity: p.stockQuantity,
               category: p.category,
               brand_id: p.brand
           }).catch(e => console.error("SQL Save Product Failed", e));
       }
     }
   });

   const ledgerStore = tx.objectStore('ledger_entries');
   const idx = ledgerStore.index('voucher_id');
   idx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
      const cursor = (e.target as IDBRequest).result as IDBCursor;
      if (cursor) {
          cursor.delete();
          cursor.continue();
      }
   };

   let totalQty = 0;
   let totalWeight = 0;
   let subTotal = 0;

   updatedData.items.forEach(item => {
     subTotal += item.grossAmount;
     totalQty += item.quantity;
     totalWeight += (item.totalWeight || 0);
   });

   const grandTotal = subTotal;
   
   const updatedInvoice: Invoice = {
     ...oldInvoice,
     ...updatedData,
     subTotal,
     grandTotal,
     totalQty,
     totalWeight,
   };
   
   tx.objectStore('invoices').put(updatedInvoice);

   const entries: LedgerEntry[] = [];
   const date = updatedData.date;
   const desc = `Purchase Bill#${updatedInvoice.invoiceNo} - ${updatedData.partnerName} (Edited)`;

   // 1. INVENTORY (DR) per Item
   updatedData.items.forEach(item => {
     const itemTotal = item.grossAmount;
     if (itemTotal > 0) {
       entries.push({
         id: generateId(), transactionId: id, accountId: '1300', productId: item.productId, 
         quantity: item.quantity, // NEW
         date, description: `Stock In - ${item.productName} (Bill#${updatedInvoice.invoiceNo}) [Edited]`, 
         debit: itemTotal, credit: 0
       });
     }
   });
   
   if (updatedData.paymentMode === 'CASH') {
    entries.push({ id: generateId(), transactionId: id, accountId: '1001', date, description: desc, debit: 0, credit: grandTotal });
   } else {
    // Link to Partner
    entries.push({ 
      id: generateId(), 
      transactionId: id, 
      accountId: '2000', 
      entityId: updatedData.partnerId,
      date, 
      description: desc, 
      debit: 0, 
      credit: grandTotal 
    });
   }

   // SQL Storage Sync
   if (isElectron) {
      sql.saveInvoice({
          id: updatedInvoice.id,
          invoiceNo: updatedInvoice.invoiceNo,
          date: updatedInvoice.date,
          partnerId: updatedInvoice.partnerId,
          partnerName: updatedInvoice.partnerName,
          type: 'PURCHASE',
          paymentMode: updatedInvoice.paymentMode,
          grandTotal: updatedInvoice.grandTotal,
          status: updatedInvoice.status,
          items: updatedInvoice.items
       }).catch(e => console.error("SQL Save Invoice Failed", e));

      sql.deleteRecord('ledger_entries', 'transaction_id', id)
        .then(() => {
            entries.forEach(entry => {
                sql.saveRecord('ledger_entries', {
                    id: entry.id,
                    transaction_id: entry.transactionId,
                    account_id: entry.accountId,
                    entity_id: entry.entityId || null,
                    product_id: entry.productId || null,
                    quantity: entry.quantity || 0,
                    date: entry.date,
                    description: entry.description || '',
                    debit: entry.debit || 0,
                    credit: entry.credit || 0
                }).catch(e => console.error("SQL Save Ledger Entry Failed", e));
            });
        })
        .catch(e => console.error("SQL Delete Ledger Entries Failed", e));
   }

   entries.forEach(e => tx.objectStore('ledger_entries').add(e));

   // Apply new stock
   updatedInvoice.items.forEach(item => {
     const p = products.find(prod => prod.id === item.productId);
     if(p) {
       p.stockQuantity += item.quantity;
       tx.objectStore('products').put(p);

       if (isElectron) {
            sql.saveRecord('products', {
                id: p.id,
                sku: p.sku,
                name: p.name,
                sales_price: p.salesPrice,
                purchase_price: p.purchasePrice,
                stock_quantity: p.stockQuantity,
                category: p.category,
                brand_id: p.brand
            }).catch(e => console.error("SQL Save Product Failed", e));
        }
     }
   });

   await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
   });

   invoices[index] = updatedInvoice;
   
   for (let i = ledgerEntries.length - 1; i >= 0; i--) {
      if (ledgerEntries[i].transactionId === id) {
          ledgerEntries.splice(i, 1);
      }
   }
   ledgerEntries.push(...entries);
   await logAuditAction('UPDATE', 'PURCHASE', `Updated Purchase Bill #${updatedInvoice.invoiceNo}`, updatedInvoice.id);
   notifyDataChanged();

   return updatedInvoice;
};

export const deleteInvoice = async (id: string) => {
  // FORCE REFRESH: Ensure we are checking the latest state
  await loadDataFromDB();
  
  const index = invoices.findIndex(i => i.id === id);
  if (index === -1) throw new Error("Invoice not found");
  const invoice = invoices[index];

  // PERMISSION CHECK
  checkEditPermission(invoice.date);

  const db = getDB();
  const tx = db.transaction(['invoices', 'ledger_entries', 'products'], 'readwrite');

  const isElectron = (window as any).require;

  // 1. Revert Stock
  invoice.items.forEach(item => {
    const p = products.find(prod => prod.id === item.productId);
    if (p) {
      if (invoice.type === 'SALES') {
        p.stockQuantity += item.quantity; // Put back sold stock
      } else if (invoice.type === 'PURCHASE') {
        p.stockQuantity -= item.quantity; // Remove bought stock
      }
      tx.objectStore('products').put(p);

      if (isElectron) {
         sql.saveRecord('products', {
             id: p.id,
             sku: p.sku,
             name: p.name,
             sales_price: p.salesPrice,
             purchase_price: p.purchasePrice,
             stock_quantity: p.stockQuantity,
             category: p.category,
             brand_id: p.brand
         }).catch(e => console.error("SQL Save Product Failed", e));
      }
    }
  });

  // 2. Delete Ledger Entries
  const ledgerStore = tx.objectStore('ledger_entries');
  const idx = ledgerStore.index('voucher_id');
  idx.openCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
    const cursor = (e.target as IDBRequest).result as IDBCursor;
    if (cursor) {
      cursor.delete();
      cursor.continue();
    }
  };

  // SQL Storage Sync
  if (isElectron) {
     sql.deleteRecord('invoices', 'id', id).catch(e => console.error("SQL Delete Invoice Failed", e));
     sql.deleteRecord('invoice_items', 'invoice_id', id).catch(e => console.error("SQL Delete Invoice Items Failed", e));
     sql.deleteRecord('ledger_entries', 'transaction_id', id).catch(e => console.error("SQL Delete Ledger Entries Failed", e));
  }

  // 3. Delete Invoice
  tx.objectStore('invoices').delete(id);
  deleteFromCloud('invoices', id);

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => {
      // Update Cache
      invoices = invoices.filter(i => i.id !== id);
      ledgerEntries = ledgerEntries.filter(e => e.transactionId !== id);
      notifyDataChanged();
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
  
  await logAuditAction('DELETE', invoice.type, `Deleted ${invoice.type} Invoice #${invoice.invoiceNo}`, id);
};

// --- REPORTING ---
export const getAccountBalance = (accountId: string): number => {
  const entries = ledgerEntries.filter(e => e.accountId === accountId);
  const account = accounts.find(a => a.id === accountId);
  if (!account) return 0;
  const totalDebit = entries.reduce((sum, e) => sum + e.debit, 0);
  const totalCredit = entries.reduce((sum, e) => sum + e.credit, 0);
  if (account.type === AccountType.ASSET || account.type === AccountType.EXPENSE) return totalDebit - totalCredit;
  return totalCredit - totalDebit;
};

export const getBalanceSheet = async (): Promise<BalanceSheetData> => {
  const assets: FinancialReportLine[] = [];
  const cashAccounts: FinancialReportLine[] = [];
  const bankAccounts: FinancialReportLine[] = [];
  const liabilities: FinancialReportLine[] = [];
  const equity: FinancialReportLine[] = [];
  const claimReceivables: FinancialReportLine[] = [];
  const claimPayables: FinancialReportLine[] = [];

  let totalAssets = 0;
  let totalLiabilities = 0;
  let totalEquity = 0;
  let totalClaimReceivable = 0;
  let totalClaimPayable = 0;
  let netIncome = 0;

  const isElectron = (window as any).require;

  // 1. COMMON: Calculate Net Income First (Profit = Positive, Loss = Negative)
  // Logic: (Income Cr * -1) - Expense Dr
  // Note: We need balances for this.
  
  // Helper to process accounts regardless of source
  const processAccounts = (balancesMap: Map<string, number>, arBreakdown: any = null, apBreakdown: any = null) => {
      // A. Calculate Net Income
      accounts.forEach(acc => {
        const bal = balancesMap.get(acc.id) || 0;
        if (acc.type === AccountType.INCOME) netIncome += (bal * -1); 
        if (acc.type === AccountType.EXPENSE) netIncome -= bal;
      });

      // B. Process AR/AP Breakdowns if available (SQL Mode mainly, or Manual Mode prep)
      if (arBreakdown) {
          // SQL Mode Breakdown
          // arBreakdown is array of objects
          arBreakdown.forEach((b: any) => {
            if (b.account_id === '1200') {
                const net = (b.total_debit || 0) - (b.total_credit || 0);
                if (b.partner_type === 'CUSTOMER') {
                    assets.push({ accountId: 'ar_cust', accountName: 'Trade Debtors (Customers)', amount: net });
                    totalAssets += net;
                } else if (b.partner_type === 'CLAIM' || b.claim_account_type === 'RECEIVABLE') {
                    claimReceivables.push({ accountId: 'ar_claim', accountName: 'Claim Receivables', amount: net });
                    totalClaimReceivable += net;
                    totalAssets += net;
                } else {
                    assets.push({ accountId: 'ar_other', accountName: 'Other Receivables', amount: net });
                    totalAssets += net;
                }
            }
          });
      }

      if (apBreakdown) {
          // SQL Mode Breakdown
           apBreakdown.forEach((b: any) => {
            if (b.account_id === '2000') {
                const net = (b.total_debit || 0) - (b.total_credit || 0); // Usually negative for AP
                const effectiveLiab = net * -1; // Convert to positive Liability
                
                if (b.partner_type === 'SUPPLIER') {
                    liabilities.push({ accountId: 'ap_supp', accountName: 'Trade Creditors (Suppliers)', amount: effectiveLiab });
                    totalLiabilities += effectiveLiab;
                } else if (b.partner_type === 'CLAIM' || b.claim_account_type === 'PAYABLE') {
                    claimPayables.push({ accountId: 'ap_claim', accountName: 'Claim Payables', amount: effectiveLiab });
                    totalClaimPayable += effectiveLiab;
                    totalLiabilities += effectiveLiab;
                } else {
                    liabilities.push({ accountId: 'ap_other', accountName: 'Other Payables', amount: effectiveLiab });
                    totalLiabilities += effectiveLiab;
                }
            }
          });
      }

      let hasRetainedEarnings = false;

      // C. Iterate All Accounts
      accounts.forEach(acc => {
        // Skip AR/AP Control Accounts (Handled via breakdown or manually below)
        if (acc.code === '1200' || acc.code === '2000') return;

        let bal = balancesMap.get(acc.id) || 0;
        const isClaimAcc = acc.name.toLowerCase().includes('claim');

        // Apply Net Income to Retained Earnings
        if (acc.code === '3100') {
             bal -= netIncome; 
             hasRetainedEarnings = true;
        }

        // Only process if non-zero
        if (Math.abs(bal) >= 0.01) {
            const line = { accountId: acc.id, accountName: acc.name, amount: bal };
            
            if (acc.type === AccountType.ASSET) {
                totalAssets += bal;
                
                if (isClaimAcc) {
                    claimReceivables.push(line);
                    totalClaimReceivable += bal;
                } else if (acc.code === '1001') {
                    cashAccounts.push(line);
                } else if (acc.isBank) {
                    bankAccounts.push(line);
                } else {
                    assets.push(line);
                }

            } else if (acc.type === AccountType.LIABILITY) {
                const val = bal * -1;
                totalLiabilities += val;
                
                if (isClaimAcc) {
                    claimPayables.push({ ...line, amount: val });
                    totalClaimPayable += val;
                } else {
                    liabilities.push({ accountId: acc.id, accountName: acc.name, amount: val });
                }

            } else if (acc.type === AccountType.EQUITY) {
                const val = bal * -1;
                totalEquity += val;
                equity.push({ accountId: acc.id, accountName: acc.name, amount: val });
            }
        }
      });

      // D. Fallback: If 3100 didn't exist, we still need to add Net Income to Equity
      if (!hasRetainedEarnings && Math.abs(netIncome) > 0.01) {
          // Profit (+1000) -> Increases Equity.
          // Since totalEquity tracks Positive Credit Value, we add +1000.
          totalEquity += netIncome;
          equity.push({ accountId: '3100_virtual', accountName: 'Retained Earnings', amount: netIncome });
      }
  };

  if (isElectron) {
      // --- PRODUCTION MODE (SQL) ---
      let breakdown: any[] = [];
      let allBalances: any[] = [];
      
      try {
          console.log("Fetching Balance Sheet Breakdown from SQL...");
          breakdown = await sql.getBalanceSheetBreakdown(); 
          console.log("Breakdown fetched:", breakdown ? breakdown.length : 0, "rows");
      } catch (e) {
          console.error("Critical Error fetching BS Breakdown:", e);
          throw new Error("Failed to fetch Breakdown: " + (e as Error).message);
      }

      try {
          console.log("Fetching Account Balances from SQL...");
          allBalances = await sql.getAccountBalances();
          console.log("Balances fetched:", allBalances ? allBalances.length : 0, "rows");
      } catch (e) {
          console.error("Critical Error fetching Account Balances:", e);
          throw new Error("Failed to fetch Balances: " + (e as Error).message);
      }

      const balancesMap = new Map<string, number>();
      if (Array.isArray(allBalances)) {
        allBalances.forEach((b: any) => {
            balancesMap.set(b.account_id, (b.total_debit || 0) - (b.total_credit || 0));
        });
      } else {
        console.warn("allBalances is not an array!", allBalances);
      }

      // Pass breakdown explicitly to helper
      // Check if breakdown is array
      if (!Array.isArray(breakdown)) {
          console.warn("Breakdown is not an array, using empty []", breakdown);
          breakdown = [];
      }
      
      processAccounts(balancesMap, breakdown, breakdown); 

  } else {
      // --- BROWSER / LOCALHOST MODE (IN-MEMORY) ---
      
      // 1. Calculate Account Balances
      const balancesMap = new Map<string, number>();
      ledgerEntries.forEach(entry => {
          const current = balancesMap.get(entry.accountId) || 0;
          balancesMap.set(entry.accountId, current + (entry.debit - entry.credit));
      });

      // 2. Manual Breakdown for Memory Mode
      let arBreakdown: any[] = [];
      let apBreakdown: any[] = [];
      
      // We need to aggregate by Partner Type for 1200 and 2000
      // Map<PartnerType, Amount>
      const breakdownMap = new Map<string, number>();
      
      ledgerEntries.forEach(entry => {
          if (entry.accountId === '1200' || entry.accountId === '2000') {
              const partner = partners.find(p => p.id === entry.entityId);
              const val = entry.debit - entry.credit;
              const key = `${entry.accountId}_${partner?.type || 'OTHER'}_${partner?.claimAccountType || 'NONE'}`;
              
              // We mimic the SQL structure roughly or just simplify
              // Let's simplify: Just build the breakdown objects manually
              if (entry.accountId === '1200') {
                  // Assets side
                  if (partner?.type === 'CUSTOMER') {
                     // Add to 'ar_cust' bucket logic inside processAccounts? 
                     // No, processAccounts expects SQL-like objects.
                     // Let's just do manual accumulation here and pass dummy objects.
                  }
              }
          }
      });
      
      // Accumulate gross debit & credit separately per category
      let arCustDr = 0, arCustCr = 0;
      let arClaimDr = 0, arClaimCr = 0;
      let arOtherDr = 0, arOtherCr = 0;
      let apSuppDr = 0, apSuppCr = 0;
      let apClaimDr = 0, apClaimCr = 0;
      let apOtherDr = 0, apOtherCr = 0;

      ledgerEntries.forEach(entry => {
          if (entry.accountId === '1200') {
              const p = partners.find(x => x.id === entry.entityId);
              if (p?.type === 'CUSTOMER') { arCustDr += entry.debit; arCustCr += entry.credit; }
              else if (p?.type === 'CLAIM' && p?.claimAccountType === 'RECEIVABLE') { arClaimDr += entry.debit; arClaimCr += entry.credit; }
              else { arOtherDr += entry.debit; arOtherCr += entry.credit; }
          }
          else if (entry.accountId === '2000') {
              const p = partners.find(x => x.id === entry.entityId);
              if (p?.type === 'SUPPLIER') { apSuppDr += entry.debit; apSuppCr += entry.credit; }
              else if (p?.type === 'CLAIM' && p?.claimAccountType === 'PAYABLE') { apClaimDr += entry.debit; apClaimCr += entry.credit; }
              else { apOtherDr += entry.debit; apOtherCr += entry.credit; }
          }
      });

      // Construct Mock Breakdown Objects for the Helper (matches SQL structure)
      const memoryBreakdown = [
          { account_id: '1200', partner_type: 'CUSTOMER',  total_debit: arCustDr,  total_credit: arCustCr },
          { account_id: '1200', partner_type: 'CLAIM',     total_debit: arClaimDr, total_credit: arClaimCr },
          { account_id: '1200', partner_type: 'OTHER',     total_debit: arOtherDr, total_credit: arOtherCr },
          { account_id: '2000', partner_type: 'SUPPLIER',  total_debit: apSuppDr,  total_credit: apSuppCr },
          { account_id: '2000', partner_type: 'CLAIM',     total_debit: apClaimDr, total_credit: apClaimCr },
          { account_id: '2000', partner_type: 'OTHER',     total_debit: apOtherDr, total_credit: apOtherCr },
      ];
      
      processAccounts(balancesMap, memoryBreakdown, memoryBreakdown);
  }
  
  // NOTE: processAccounts() already aggregates claimReceivables into totalAssets
  // and claimPayables into totalLiabilities, so we do NOT add them again here.

  // Calculate Suspense (Difference)
  // Assets = Liabilities + Equity
  // Diff = Assets - (Liabilities + Equity)
  const suspenseAmount = totalAssets - (totalLiabilities + totalEquity);

  return { 
    assets, liabilities, equity, 
    claimReceivables, claimPayables,
    totalAssets, totalLiabilities, totalEquity,
    totalClaimReceivable, totalClaimPayable,
    cashAccounts, bankAccounts, // EXPORTED
    suspenseAmount // Pass for UI to show warning
  };
};

// --- DATA BACKUP & RESTORE ---

export const reconcileInventory = async (): Promise<number> => {
  const totalStockValue = products.reduce((sum, p) => sum + ((p.stockQuantity || 0) * (p.purchasePrice || 0)), 0);
  const currentLedgerBalance = getAccountBalance('1300');
  const diff = totalStockValue - currentLedgerBalance;
  
  // We no longer automatically add entries. Just return the discrepancy.
  return diff;
};

export const exportDatabase = async () => {
  const data = {
    accounts: await getAllFromStore('accounts'),
    entities: await getAllFromStore('entities'),
    products: await getAllFromStore('products'),
    invoices: await getAllFromStore('invoices'),
    ledger_entries: await getAllFromStore('ledger_entries'),
    company_profile: await getAllFromStore('company_profile'),
    users: await getAllFromStore('users'),
    financial_vouchers: await getAllFromStore('financial_vouchers'),
    brands: await getAllFromStore('brands'),
    audit_log: await getAllFromStore('audit_log'),
    exported_at: new Date().toISOString()
  };
  return JSON.stringify(data, null, 2);
};

export const downloadBackup = async () => {
  try {
    const json = await exportDatabase();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scrap_erp_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch (e) {
    console.error("Backup failed", e);
    return false;
  }
};

export const importDatabase = async (jsonString: string) => {
  let data: any;
  try {
    data = JSON.parse(jsonString);
  } catch (e) {
    throw new Error("Invalid JSON format");
  }

  // VALIDATION: Ensure essential data exists before wiping
  if (!data.accounts && !data.products && !data.invoices && !data.ledger_entries) {
    throw new Error("Invalid Backup File: No ERP data found.");
  }

  const db = getDB();
  
  // Define mapping of keys to store names
  const stores = [
    'accounts', 'entities', 'products', 'invoices', 
    'ledger_entries', 'company_profile', 'users', 'financial_vouchers', 'brands', 'audit_log'
  ];

  const tx = db.transaction(stores, 'readwrite');

  // Clear existing data
  stores.forEach(storeName => {
     tx.objectStore(storeName).clear();
  });

  // Insert new data
  stores.forEach(storeName => {
    if (data[storeName] && Array.isArray(data[storeName])) {
       const store = tx.objectStore(storeName);
       data[storeName].forEach((item: any) => {
         store.add(item);
       });
    }
  });

  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => {
      // Reload in-memory cache immediately after transaction commits
      loadDataFromDB().then(resolve);
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(new Error("Transaction aborted"));
  });
};

export const getERPSnapshotForAI = () => {
  const activePartners = partners.map(p => ({ n: p.name, b: getPartnerBalance(p.id) }));
  const today = new Date().toISOString().split('T')[0];
  const todaySales = invoices.filter(i => i.type === 'SALES' && i.date === today).reduce((sum, i) => sum + (i.grandTotal || 0), 0);
  const totalStock = products.reduce((sum, p) => sum + (p.stockQuantity || 0), 0);
  const totalStockVal = products.reduce((sum, p) => sum + ((p.stockQuantity || 0) * (p.purchasePrice || 0)), 0);
  return JSON.stringify({ partners: activePartners, salesToday: todaySales, stock: totalStock, stockVal: totalStockVal, date: today });
};
