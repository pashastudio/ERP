
import { Account, AccountType } from '../types';

const DB_NAME = 'ERP_DB';
const DB_VERSION = 12; // Upgraded for scalable indexing
let db: IDBDatabase | null = null;

export const defaultAccounts: Account[] = [
  { id: '1001', code: '1001', name: 'Cash in Hand', type: AccountType.ASSET, isBank: false, isSystem: true },
  // 1002 Bank Account Removed
  { id: '1200', code: '1200', name: 'Accounts Receivable', type: AccountType.ASSET, isBank: false, isSystem: true },
  { id: '1300', code: '1300', name: 'Inventory Asset', type: AccountType.ASSET, isBank: false, isSystem: true },
  { id: '2000', code: '2000', name: 'Accounts Payable', type: AccountType.LIABILITY, isBank: false, isSystem: true },
  { id: '2100', code: '2100', name: 'GST/Tax Payable', type: AccountType.LIABILITY, isBank: false, isSystem: true },
  { id: '3000', code: '3000', name: 'Owner Capital', type: AccountType.EQUITY, isBank: false, isSystem: true },
  { id: '3100', code: '3100', name: 'Retained Earnings', type: AccountType.EQUITY, isBank: false, isSystem: true },
  { id: '3900', code: '3900', name: 'Opening Balance Equity', type: AccountType.EQUITY, isBank: false, isSystem: true }, 
  { id: '4000', code: '4000', name: 'Sales Revenue', type: AccountType.INCOME, isBank: false, isSystem: true },
  { id: '5000', code: '5000', name: 'Cost of Goods Sold', type: AccountType.EXPENSE, isBank: false, isSystem: true },
  { id: '5100', code: '5100', name: 'Office Expenses', type: AccountType.EXPENSE, isBank: false, isSystem: false },
];

export const initDB = (): Promise<void> => {
  if (db) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const database = (event.target as IDBOpenDBRequest).result;
      const transaction = (event.currentTarget as IDBOpenDBRequest).transaction;
      console.log(`Upgrading DB to version ${DB_VERSION}...`);
      
      // 1. Accounts Table
      let accountStore;
      if (!database.objectStoreNames.contains('accounts')) {
        accountStore = database.createObjectStore('accounts', { keyPath: 'id' });
        defaultAccounts.forEach(acc => accountStore.add(acc));
      } else {
        accountStore = transaction!.objectStore('accounts');
        try {
           accountStore.delete('1002'); 
        } catch (e) {
           console.log("Account 1002 not found or already deleted");
        }
      }

      // Ensure 3900 exists
      const openingEquity = defaultAccounts.find(a => a.id === '3900');
      if (openingEquity) {
         try {
            accountStore.put(openingEquity);
         } catch (e) {
            console.warn("Could not auto-add Opening Equity account", e);
         }
      }

      // 2. Entities Table (Partners)
      if (!database.objectStoreNames.contains('entities')) {
        const store = database.createObjectStore('entities', { keyPath: 'id' });
        store.createIndex('type', 'type', { unique: false });
        store.createIndex('status', 'status', { unique: false });
      } else {
        const store = transaction!.objectStore('entities');
        if (!store.indexNames.contains('type')) store.createIndex('type', 'type', { unique: false });
        if (!store.indexNames.contains('status')) store.createIndex('status', 'status', { unique: false });
      }

      // 3. Financial Vouchers Table
      if (!database.objectStoreNames.contains('financial_vouchers')) {
        const store = database.createObjectStore('financial_vouchers', { keyPath: 'id' });
        store.createIndex('date', 'voucher_date', { unique: false });
      } else {
        const store = transaction!.objectStore('financial_vouchers');
        if (!store.indexNames.contains('date')) store.createIndex('date', 'voucher_date', { unique: false });
      }

      // 4. Ledger Entries Table
      if (!database.objectStoreNames.contains('ledger_entries')) {
        const store = database.createObjectStore('ledger_entries', { keyPath: 'id' });
        store.createIndex('account_id', 'accountId', { unique: false });
        store.createIndex('voucher_id', 'transactionId', { unique: false });
        store.createIndex('entity_id', 'entityId', { unique: false });
        store.createIndex('product_id', 'productId', { unique: false });
        store.createIndex('date', 'date', { unique: false });
      } else {
        if (transaction) {
           const store = transaction.objectStore('ledger_entries');
           if (!store.indexNames.contains('entity_id')) store.createIndex('entity_id', 'entityId', { unique: false });
           if (!store.indexNames.contains('product_id')) store.createIndex('product_id', 'productId', { unique: false });
           if (!store.indexNames.contains('date')) store.createIndex('date', 'date', { unique: false });
        }
      }

      // 5. Products
      if (!database.objectStoreNames.contains('products')) {
         const store = database.createObjectStore('products', { keyPath: 'id' });
         store.createIndex('category', 'category', { unique: false });
         store.createIndex('brand', 'brand', { unique: false });
      } else {
        const store = transaction!.objectStore('products');
        if (!store.indexNames.contains('category')) store.createIndex('category', 'category', { unique: false });
        if (!store.indexNames.contains('brand')) store.createIndex('brand', 'brand', { unique: false });
      }

      // 6. Invoices
      if (!database.objectStoreNames.contains('invoices')) {
         const store = database.createObjectStore('invoices', { keyPath: 'id' });
         store.createIndex('date', 'date', { unique: false });
         store.createIndex('partner_id', 'partnerId', { unique: false });
         store.createIndex('type', 'type', { unique: false });
         store.createIndex('status', 'status', { unique: false });
      } else {
        const store = transaction!.objectStore('invoices');
        if (!store.indexNames.contains('date')) store.createIndex('date', 'date', { unique: false });
        if (!store.indexNames.contains('partner_id')) store.createIndex('partner_id', 'partnerId', { unique: false });
        if (!store.indexNames.contains('type')) store.createIndex('type', 'type', { unique: false });
        if (!store.indexNames.contains('status')) store.createIndex('status', 'status', { unique: false });
      }

      // 7. Users
      if (!database.objectStoreNames.contains('users')) {
         database.createObjectStore('users', { keyPath: 'id' });
      }

       // 8. Company Profile
      if (!database.objectStoreNames.contains('company_profile')) {
         database.createObjectStore('company_profile', { keyPath: 'id' });
      }

      // 9. Brands
      if (!database.objectStoreNames.contains('brands')) {
         database.createObjectStore('brands', { keyPath: 'id' });
      }

      // 10. Customer Claims
      if (!database.objectStoreNames.contains('customer_claims')) {
         database.createObjectStore('customer_claims', { keyPath: 'id' });
      }

      // 11. Company Claims
      if (!database.objectStoreNames.contains('company_claims')) {
         database.createObjectStore('company_claims', { keyPath: 'id' });
      }

      // 12. Company Received (NEW)
      if (!database.objectStoreNames.contains('company_received')) {
         database.createObjectStore('company_received', { keyPath: 'id' });
      }

      // 13. Audit Log
      if (!database.objectStoreNames.contains('audit_log')) {
         const store = database.createObjectStore('audit_log', { keyPath: 'id' });
         store.createIndex('date', 'date', { unique: false });
         store.createIndex('module', 'module', { unique: false });
         store.createIndex('user', 'username', { unique: false });
      }
    };

    request.onsuccess = (event) => {
      db = (event.target as IDBOpenDBRequest).result;
      
      db.onversionchange = () => {
        db?.close();
        db = null;
        console.warn("Database is being deleted or upgraded in another tab.");
      };

      console.log("ERP Database Connected Successfully.");
      resolve();
    };

    request.onerror = (event) => {
      console.error("IndexedDB initialization failed. Data will not save.", event);
      reject((event.target as IDBOpenDBRequest).error);
    };
    
    request.onblocked = (event) => {
       console.warn("Database initialization blocked. Close other tabs of this app.", event);
    };
  });
};

export const getDB = (): IDBDatabase => {
  if (!db) {
    throw new Error("Database connection lost. Please reload the page.");
  }
  return db;
};

export const getAllFromStore = <T>(storeName: string): Promise<T[]> => {
  return new Promise((resolve, reject) => {
    try {
      const database = getDB();
      const transaction = database.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    } catch (error) {
      reject(error);
    }
  });
};

export const addToStore = (storeName: string, item: any): Promise<void> => {
  return new Promise((resolve, reject) => {
    try {
      const database = getDB();
      const transaction = database.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.add(item);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    } catch (error) {
      reject(error);
    }
  });
};

export const updateInStore = (storeName: string, item: any): Promise<void> => {
  return new Promise((resolve, reject) => {
    try {
      const database = getDB();
      const transaction = database.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.put(item); 
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    } catch (error) {
      reject(error);
    }
  });
};

export const deleteFromStore = (storeName: string, key: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    try {
      const database = getDB();
      const transaction = database.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    } catch (error) {
      reject(error);
    }
  });
};
