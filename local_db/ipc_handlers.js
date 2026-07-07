const { app } = require('electron');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// 1. SECURE STORAGE PATH
// We use 'userData' which is a protected system folder (e.g., AppData/Roaming).
// This persists even if you uninstall/reinstall the EXE (unless user selects 'Delete Data').
const userDataPath = app.getPath('userData');
const dbPath = path.join(userDataPath, 'erp_data_v2.sqlite');

let db;

const initDB = () => {
  try {
    // 2. CONNECT
    // verbose: null hides queries from console (Security)
    db = new Database(dbPath, { verbose: null }); 
    
    // 3. PERFORMANCE & SAFETY SETTINGS
    db.pragma('journal_mode = WAL'); 
    db.pragma('synchronous = NORMAL'); 
    // db.pragma('foreign_keys = ON'); // DISABLED to allow 'Repair DB' to work with legacy data

    console.log(`Database Connected: ${dbPath}`);
    
    // 4. SCHEMA INITIALIZATION
    const check = db.prepare("SELECT count(*) as count FROM sqlite_master WHERE type='table' AND name='products'").get();
    if (check.count === 0) {
        console.log("First Run: initializing database schema...");
        
        // Handle path differences between Dev and Production (Packaged)
        let schemaPath = path.join(__dirname, 'schema.sql');
        
        // If inside ASAR (production), we might need to adjust, but 'local_db' is in 'files' so __dirname works.
        // If strictly using extraResources, we would use process.resourcesPath.
        // Current setup with 'files' keeps it relative to this script.
        
        if (!fs.existsSync(schemaPath)) {
            // Fallback for some packer configurations
            schemaPath = path.join(process.resourcesPath, 'local_db', 'schema.sql');
        }

        if (fs.existsSync(schemaPath)) {
            const schema = fs.readFileSync(schemaPath, 'utf-8');
            db.exec(schema);
            console.log("Schema applied successfully.");
            seedDefaults();
        } else {
            console.error("CRITICAL: Schema file not found at", schemaPath);
        }
    }

    // DEBUG: Check row counts on startup
    try {
        const ledgerCount = db.prepare('SELECT count(*) as c FROM ledger_entries').get();
        console.log(`[DEBUG] Startup Ledger Entries: ${ledgerCount.c}`);
    } catch (e) {
        console.warn("Could not fetch ledger count:", e.message);
    }
  } catch (err) {
    console.error("Database initialization failed:", err);
  }
};

const seedDefaults = () => {
    // ... (Keep existing seed logic)
    const insertAccount = db.prepare(`INSERT OR IGNORE INTO accounts (id, code, name, type, is_bank, is_system) VALUES (@id, @code, @name, @type, @isBank, @isSystem)`);
    const defaults = [
        { id: '1001', code: '1001', name: 'Cash in Hand', type: 'ASSET', isBank: 0, isSystem: 1 },
        { id: '1200', code: '1200', name: 'Accounts Receivable', type: 'ASSET', isBank: 0, isSystem: 1 },
        { id: '1300', code: '1300', name: 'Inventory Asset', type: 'ASSET', isBank: 0, isSystem: 1 },
        { id: '2000', code: '2000', name: 'Accounts Payable', type: 'LIABILITY', isBank: 0, isSystem: 1 },
        { id: '2100', code: '2100', name: 'GST/Tax Payable', type: 'LIABILITY', isBank: 0, isSystem: 1 },
        { id: '3000', code: '3000', name: 'Owner Capital', type: 'EQUITY', isBank: 0, isSystem: 1 },
        { id: '3100', code: '3100', name: 'Retained Earnings', type: 'EQUITY', isBank: 0, isSystem: 1 },
        { id: '3900', code: '3900', name: 'Opening Balance Equity', type: 'EQUITY', isBank: 0, isSystem: 1 },
        { id: '4000', code: '4000', name: 'Sales Revenue', type: 'INCOME', isBank: 0, isSystem: 1 },
        { id: '5000', code: '5000', name: 'Cost of Goods Sold', type: 'EXPENSE', isBank: 0, isSystem: 1 },
        { id: '5100', code: '5100', name: 'Office Expenses', type: 'EXPENSE', isBank: 0, isSystem: 0 }
    ];
    
    const transaction = db.transaction((accounts) => {
        for (const acc of accounts) insertAccount.run(acc);
    });
    transaction(defaults);
};

// --- GENERIC HELPERS ---
const ensureDB = () => {
    if (!db) {
        console.log("DB not initialized, attempting lazy init...");
        initDB();
        if (!db) throw new Error("Database initialization failed. DB instance is null.");
    }
};

const all = (sql, params = []) => {
    ensureDB();
    return db.prepare(sql).all(params);
};

const get = (sql, params = []) => {
    ensureDB();
    return db.prepare(sql).get(params);
};

// --- SECURE FACTORY RESET ---
const resetDatabase = (password) => {
    // 1. Security Check
    // In production, you might hash this. For now, matching the hardcoded App Admin password.
    // 'Poaceae' (SHA256 hash or plain check).
    // Let's assume the frontend sends the plain text for this local IPC check.
    const ADMIN_PASS = 'Poaceae'; 
    
    if (password !== ADMIN_PASS) {
        return { success: false, message: 'Invalid Admin Password. Access Denied.' };
    }

    try {
        console.warn("FACTORY RESET INITIATED BY ADMIN");
        
        // 2. Truncate All Tables
        const tables = ['invoice_items', 'invoices', 'ledger_entries', 'products', 'partners', 'brands', 'audit_log'];
        
        const tx = db.transaction(() => {
            for (const table of tables) {
                db.prepare(`DELETE FROM ${table}`).run();
            }
            // Optional: Re-seed defaults
            // seedDefaults(); 
        });
        
        tx();
        
        // Re-seed defaults immediately so the app isn't broken
        seedDefaults();

        return { success: true, message: 'Factory Reset Complete. All data has been wiped.' };
    } catch (error) {
        console.error("Factory Reset Error:", error);
        return { success: false, message: 'Reset failed: ' + error.message };
    }
};

// --- SPECIFIC HANDLERS FOR IPC ---

// 1. PRODUCTS
const getProducts = (search = '') => {
    let sql = `SELECT * FROM products`;
    if (search) {
        sql += ` WHERE name LIKE '%${search}%' OR sku LIKE '%${search}%'`;
    }
    return all(sql);
};

const saveProduct = (product) => {
    const stmt = db.prepare(`
        INSERT INTO products (id, sku, name, sales_price, purchase_price, stock_quantity, category, brand_id, updated_at)
        VALUES (@id, @sku, @name, @salesPrice, @purchasePrice, @stockQuantity, @category, @brand, @updatedAt)
        ON CONFLICT(id) DO UPDATE SET
        name=@name, sales_price=@salesPrice, stock_quantity=@stockQuantity, updated_at=@updatedAt
    `);
    return stmt.run({
        ...product,
        updatedAt: new Date().toISOString()
    });
};

// 2. INVOICES (High Volume)
const saveInvoice = (invoice) => {
    const tx = db.transaction(() => {
        // 1. Insert/Update Header
        db.prepare(`
            INSERT INTO invoices (id, invoice_no, date, partner_id, partner_name, type, grand_total, status, updated_at)
            VALUES (@id, @invoiceNo, @date, @partnerId, @partnerName, @type, @grandTotal, @status, @updatedAt)
            ON CONFLICT(id) DO UPDATE SET status=@status, grand_total=@grandTotal
        `).run({
            ...invoice,
            updatedAt: new Date().toISOString()
        });

        // 2. Delete Old Items (if update)
        db.prepare(`DELETE FROM invoice_items WHERE invoice_id = ?`).run(invoice.id);

        // 3. Insert New Items
        const insertItem = db.prepare(`
            INSERT INTO invoice_items (invoice_id, product_id, product_name, quantity, rate, total)
            VALUES (@invoiceId, @productId, @productName, @quantity, @rate, @total)
        `);
        
        for (const item of invoice.items) {
            insertItem.run({
                invoiceId: invoice.id,
                productId: item.productId,
                productName: item.productName,
                quantity: item.quantity,
                rate: item.rate,
                total: item.total
            });
        }
    });
    
    tx();
    return { success: true, id: invoice.id };
};

const getInvoicesPaginated = (page = 1, pageSize = 50, type = 'SALES') => {
    const offset = (page - 1) * pageSize;
    const data = all(`SELECT * FROM invoices WHERE type = ? ORDER BY date DESC LIMIT ? OFFSET ?`, [type, pageSize, offset]);
    const count = get(`SELECT count(*) as total FROM invoices WHERE type = ?`, [type]);
    return { data, total: count.total };
};

// 3. PARTNERS
const getPartners = (type) => {
    if (type) return all(`SELECT * FROM partners WHERE type = ?`, [type]);
    return all(`SELECT * FROM partners`);
};

// 4. DASHBOARD STATS (Fast Aggregation)
const getDashboardStats = () => {
    const sales = get(`SELECT SUM(grand_total) as total FROM invoices WHERE type='SALES'`).total || 0;
    const purchases = get(`SELECT SUM(grand_total) as total FROM invoices WHERE type='PURCHASE'`).total || 0;
    const receivables = get(`SELECT SUM(debit - credit) as balance FROM ledger_entries WHERE account_id='1200'`).balance || 0;
    
    return { sales, purchases, receivables };
};

// 5. GENERIC SAVE
const saveRecord = (table, record) => {
    // Convert object to SQL columns and values
    const keys = Object.keys(record);
    const cols = keys.join(', ');
    const placeholders = keys.map(k => '@' + k).join(', ');
    
    const sql = `INSERT OR REPLACE INTO ${table} (${cols}) VALUES (${placeholders})`;
    return db.prepare(sql).run(record);
};

// 6. REPORTING AGGREGATIONS
const getBalanceSheetBreakdown = () => {
    // Break down AR (1200) and AP (2000) by Partner Type
    const sql = `
        SELECT 
            l.account_id,
            COALESCE(p.type, 'OTHER') as partner_type,
            p.claim_account_type,
            SUM(l.debit) as total_debit,
            SUM(l.credit) as total_credit
        FROM ledger_entries l
        LEFT JOIN partners p ON l.entity_id = p.id
        WHERE l.account_id IN ('1200', '2000')
        GROUP BY l.account_id, p.type, p.claim_account_type
    `;
    const result = all(sql);
    console.log("[DEBUG] Balance Sheet Breakdown:", result);
    return result;
};

// 7. ACCOUNT BALANCES (General)
const getAccountBalances = () => {
    const sql = `
        SELECT account_id, SUM(debit) as total_debit, SUM(credit) as total_credit
        FROM ledger_entries
        GROUP BY account_id
    `;
    return all(sql);
};

// 8. DB STATUS CHECK
const getDatabaseStatus = () => {
    const ledger = db.prepare('SELECT count(*) as c FROM ledger_entries').get().c;
    const invoices = db.prepare('SELECT count(*) as c FROM invoices').get().c;
    const partners = db.prepare('SELECT count(*) as c FROM partners').get().c;
    return { ledger, invoices, partners };
};

const deleteRecord = (table, field, value) => {
    ensureDB();
    const sql = `DELETE FROM ${table} WHERE ${field} = ?`;
    return db.prepare(sql).run(value);
};

module.exports = {
    initDB,
    getProducts,
    saveProduct,
    saveInvoice,
    getInvoicesPaginated,
    getPartners,
    getDashboardStats,
    resetDatabase,
    saveRecord,
    getBalanceSheetBreakdown,
    getAccountBalances,
    getDatabaseStatus,
    deleteRecord
};
