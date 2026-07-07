const { app, BrowserWindow, ipcMain } = require('electron');
const { initDB, getProducts, saveInvoice, getInvoicesPaginated, getPartners, getDashboardStats, resetDatabase } = require('./local_db/ipc_handlers');

// Initialize the Database (SQLite) for high-performance storage
try {
  // Wait for app to be ready to get correct paths
  app.whenReady().then(() => {
     initDB();
  });
} catch (err) {
  console.error("Failed to initialize database:", err);
}

// --- IPC HANDLERS FOR DATABASE ---
ipcMain.handle('db-get-products', (event, search) => getProducts(search));
ipcMain.handle('db-save-invoice', (event, invoice) => saveInvoice(invoice));
ipcMain.handle('db-get-invoices', (event, { page, pageSize, type }) => getInvoicesPaginated(page, pageSize, type));
ipcMain.handle('db-get-partners', (event, type) => getPartners(type));
ipcMain.handle('db-get-dashboard', (event) => getDashboardStats());
ipcMain.handle('db-factory-reset', (event, password) => resetDatabase(password));
ipcMain.handle('db-save-record', (event, { table, record }) => {
    const { saveRecord } = require('./local_db/ipc_handlers');
    return saveRecord(table, record);
});
ipcMain.handle('db-delete-record', (event, { table, field, value }) => {
    const { deleteRecord } = require('./local_db/ipc_handlers');
    return deleteRecord(table, field, value);
});
ipcMain.handle('db-get-bs-breakdown', (event) => {
    const { getBalanceSheetBreakdown } = require('./local_db/ipc_handlers');
    return getBalanceSheetBreakdown();
});
ipcMain.handle('db-get-account-balances', (event) => {
    const { getAccountBalances } = require('./local_db/ipc_handlers');
    return getAccountBalances();
});
ipcMain.handle('db-get-status', (event) => {
    const { getDatabaseStatus } = require('./local_db/ipc_handlers');
    return getDatabaseStatus();
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: __dirname + '/PASHA.png',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  win.maximize();
  win.loadFile('pasha-erp/dist/index.html');

  // Inject Print Override to fix "App does not support print preview"
  win.webContents.on('did-finish-load', () => {
    win.webContents.executeJavaScript(`
      if (typeof require !== 'undefined') {
        const { ipcRenderer } = require('electron');
        window.print = () => {
          ipcRenderer.send('print-request');
        };
      }
    `);
  });
}

// Handle Print Request from Renderer
ipcMain.on('print-request', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) {
    // silent: false opens the system dialog directly, bypassing Chrome's internal preview
    win.webContents.print({ silent: false, printBackground: true }, (success, errorType) => {
      if (!success && errorType) console.error("Print failed:", errorType);
    });
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
