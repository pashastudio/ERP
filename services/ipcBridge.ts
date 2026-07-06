
const ipc = (window as any).require ? (window as any).require('electron').ipcRenderer : null;

// Helper to add timeout to promises
const withTimeout = <T>(promise: Promise<T>, timeoutMs: number = 10000, errorMsg: string): Promise<T> => {
    let timer: any;
    const timeoutPromise = new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(errorMsg)), timeoutMs);
    });
    return Promise.race([
        promise.then(res => { clearTimeout(timer); return res; }),
        timeoutPromise
    ]);
};

export const sql = {
  // PRODUCTS
  getProducts: async (search: string = '') => {
    if (!ipc) return [];
    return await withTimeout(ipc.invoke('db-get-products', search), 5000, 'DB Timeout: Get Products');
  },
  
  // INVOICES
  saveInvoice: async (invoice: any) => {
    if (!ipc) return;
    return await withTimeout(ipc.invoke('db-save-invoice', invoice), 10000, 'DB Timeout: Save Invoice');
  },
  
  getInvoices: async (page: number, pageSize: number, type: string) => {
    if (!ipc) return { data: [], total: 0 };
    return await withTimeout(ipc.invoke('db-get-invoices', { page, pageSize, type }), 5000, 'DB Timeout: Get Invoices');
  },
  
  // PARTNERS
  getPartners: async (type?: string) => {
    if (!ipc) return [];
    return await withTimeout(ipc.invoke('db-get-partners', type), 5000, 'DB Timeout: Get Partners');
  },
  
  // DASHBOARD
  getDashboardStats: async () => {
    if (!ipc) return { sales: 0, purchases: 0, receivables: 0 };
    return await withTimeout(ipc.invoke('db-get-dashboard'), 5000, 'DB Timeout: Dashboard');
  },
  
  // SYSTEM
  factoryReset: async (password: string) => {
    if (!ipc) return { success: false, message: 'IPC not available' };
    return await withTimeout(ipc.invoke('db-factory-reset', password), 10000, 'DB Timeout: Factory Reset');
  },
  
  saveRecord: async (table: string, record: any) => {
    if (!ipc) return;
    return await withTimeout(ipc.invoke('db-save-record', { table, record }), 5000, 'DB Timeout: Save Record');
  },
  
  deleteRecord: async (table: string, field: string, value: any) => {
    if (!ipc) return;
    return await withTimeout(ipc.invoke('db-delete-record', { table, field, value }), 5000, 'DB Timeout: Delete Record');
  },

  // REPORTS
  getBalanceSheetBreakdown: async () => {
    if (!ipc) return [];
    return await withTimeout(ipc.invoke('db-get-bs-breakdown'), 15000, 'DB Timeout: Balance Sheet Breakdown');
  },
  
  getAccountBalances: async () => {
    if (!ipc) return [];
    return await withTimeout(ipc.invoke('db-get-account-balances'), 15000, 'DB Timeout: Account Balances');
  },
  
  getDatabaseStatus: async () => {
    if (!ipc) return { ledger: 0, invoices: 0, partners: 0 };
    return await withTimeout(ipc.invoke('db-get-status'), 2000, 'DB Timeout: Status');
  }
};
