const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// 1. Setup the Database Connection
// The database file will be created in this directory as 'erp_data.sqlite'
const dbPath = path.join(__dirname, 'erp_data.sqlite');
const db = new Database(dbPath, { verbose: console.log });

// 2. Initialize the Database (Run Schema)
const initDB = () => {
    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
    db.exec(schema);
    console.log('Database initialized and ready for millions of records.');
};

// 3. Optimized Functions for Large Data

// INSERT: Use Transactions for bulk inserts (much faster)
const bulkInsertSales = (salesData) => {
    const insert = db.prepare('INSERT INTO invoices (id, partner_id, type, date, total_amount, status) VALUES (@id, @partner_id, @type, @date, @total, @status)');
    const insertMany = db.transaction((sales) => {
        for (const sale of sales) insert.run(sale);
    });
    insertMany(salesData);
};

// READ: Pagination is KEY for millions of rows.
// Never fetch ALL. Fetch a "page" (e.g., 50 rows).
const getSalesPage = (limit = 50, offset = 0) => {
    const stmt = db.prepare('SELECT * FROM invoices ORDER BY date DESC LIMIT ? OFFSET ?');
    return stmt.all(limit, offset);
};

// SEARCH: Use Indexes (automatically used by SQLite if defined in schema)
const searchProduct = (query) => {
    const stmt = db.prepare('SELECT * FROM products WHERE name LIKE ? OR sku = ?');
    return stmt.all(`%${query}%`, query);
};

// STATISTICS: Aggregations are fast in SQL, slow in JavaScript loops
const getTotalSalesStartToFinish = (startDate, endDate) => {
    const stmt = db.prepare('SELECT SUM(total_amount) as total FROM invoices WHERE type = "SALE" AND date BETWEEN ? AND ?');
    return stmt.get(startDate, endDate);
};

module.exports = {
    db,
    initDB,
    getSalesPage,
    bulkInsertSales,
    searchProduct,
    getTotalSalesStartToFinish
};
