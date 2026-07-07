-- 1. Configuration & Access
CREATE TABLE IF NOT EXISTS company_profile (
    id TEXT PRIMARY KEY,
    name TEXT,
    address TEXT,
    phone TEXT,
    email TEXT,
    website TEXT,
    tax_id TEXT,
    logo_url TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    password TEXT NOT NULL,
    role TEXT CHECK(role IN ('ADMIN', 'USER')),
    permissions TEXT, -- JSON Array string
    valid_until TEXT,
    created_at TEXT
);

-- 2. Master Data (Inventory & Partners)
CREATE TABLE IF NOT EXISTS brands (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    sku TEXT UNIQUE,
    name TEXT NOT NULL,
    series TEXT,
    description TEXT,
    plates TEXT,
    weight REAL,
    unit TEXT,
    sales_price REAL,
    purchase_price REAL,
    tax_rate REAL,
    stock_quantity INTEGER DEFAULT 0,
    category TEXT,
    brand_id TEXT,
    retail_price REAL,
    fix_price REAL,
    sale_tax_percent REAL,
    is_synced INTEGER DEFAULT 0,
    updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand_id);

CREATE TABLE IF NOT EXISTS partners (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    company_name TEXT,
    owner_name TEXT,
    email TEXT,
    phone TEXT,
    alternate_phone TEXT,
    gst_no TEXT,
    address TEXT,
    city TEXT,
    area TEXT,
    province TEXT,
    type TEXT CHECK(type IN ('CUSTOMER', 'SUPPLIER', 'CLAIM')),
    claim_account_type TEXT, -- 'RECEIVABLE', 'PAYABLE'
    customer_type TEXT, -- 'DEALER', 'RETAIL', 'DISTRIBUTOR'
    credit_limit REAL,
    payment_terms INTEGER,
    opening_balance REAL DEFAULT 0,
    account_id TEXT, -- Link to GL
    status TEXT DEFAULT 'ACTIVE',
    is_synced INTEGER DEFAULT 0,
    updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_partners_type ON partners(type);
CREATE INDEX IF NOT EXISTS idx_partners_phone ON partners(phone);

-- 3. Accounting Core
CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    type TEXT CHECK(type IN ('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE')),
    is_bank INTEGER DEFAULT 0,
    is_system INTEGER DEFAULT 0,
    is_synced INTEGER DEFAULT 0,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS ledger_entries (
    id TEXT PRIMARY KEY,
    transaction_id TEXT,
    account_id TEXT NOT NULL,
    entity_id TEXT, -- Partner ID
    product_id TEXT, -- Product ID (for Inventory Ledger)
    quantity REAL DEFAULT 0,
    date TEXT NOT NULL, -- ISO Date YYYY-MM-DD
    description TEXT,
    debit REAL DEFAULT 0,
    credit REAL DEFAULT 0,
    is_synced INTEGER DEFAULT 0,
    updated_at TEXT,
    FOREIGN KEY (account_id) REFERENCES accounts(id)
);
CREATE INDEX IF NOT EXISTS idx_ledger_tx ON ledger_entries(transaction_id);
CREATE INDEX IF NOT EXISTS idx_ledger_account ON ledger_entries(account_id);
CREATE INDEX IF NOT EXISTS idx_ledger_entity ON ledger_entries(entity_id);
CREATE INDEX IF NOT EXISTS idx_ledger_date ON ledger_entries(date);

-- 4. Transactions (Invoices)
CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    invoice_no TEXT,
    date TEXT NOT NULL,
    due_date TEXT,
    partner_id TEXT NOT NULL,
    partner_name TEXT,
    type TEXT CHECK(type IN ('SALES', 'PURCHASE', 'QUOTATION')),
    payment_mode TEXT CHECK(payment_mode IN ('CASH', 'CREDIT')),
    
    total_qty REAL,
    total_weight REAL,
    sub_total REAL,
    discount_total REAL,
    tax_total REAL,
    transport_charges REAL,
    other_charges REAL,
    grand_total REAL,
    paid_amount REAL DEFAULT 0,
    
    status TEXT CHECK(status IN ('PAID', 'UNPAID', 'PARTIAL', 'OPEN')),
    narration TEXT,
    created_at INTEGER, -- Timestamp
    is_synced INTEGER DEFAULT 0,
    updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_invoices_partner ON invoices(partner_id);
CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(date);
CREATE INDEX IF NOT EXISTS idx_invoices_type ON invoices(type);

CREATE TABLE IF NOT EXISTS invoice_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    product_name TEXT,
    brand TEXT,
    description TEXT,
    plates TEXT,
    quantity REAL,
    unit TEXT,
    rate REAL,
    item_weight REAL,
    total_weight REAL,
    discount_percent REAL,
    tax_amount REAL,
    gross_amount REAL,
    total REAL,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_inv_items_invoice ON invoice_items(invoice_id);


-- 6. Audit
CREATE TABLE IF NOT EXISTS audit_log (
    id TEXT PRIMARY KEY,
    date TEXT,
    user_id TEXT,
    username TEXT,
    action TEXT,
    module TEXT,
    entity_id TEXT,
    details TEXT,
    changes_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_date ON audit_log(date);