# High-Performance Database Setup for PashaERP

You asked for a database folder to handle **millions of records** (Sales, Purchase, Claims, etc.).

## How It Works

To handle this scale, we cannot use simple JSON files or the browser's built-in storage (IndexedDB) as the primary storage, because they will become slow or run out of memory.

Instead, we use **SQLite**.

1.  **The "Folder":** The data lives in `local_db/erp_data.sqlite`. This single file can grow to terabytes in size and handle concurrent reads efficiently.
2.  **The Engine:** We use a library called `better-sqlite3` which connects your Electron App directly to this file on the hard drive.
3.  **Speed:** SQL databases use "Indexes". Finding 1 specific sale among 10 million takes about 0.0001 seconds because it doesn't look at every row; it uses a mathematical tree structure (B-Tree).

## Setup Instructions

Since you are running `win32`, you need to install the SQLite driver.

1. Open your terminal in `G:\ERP_PROJECT`.
2. Run:
   ```bash
   npm install better-sqlite3
   ```
   *(Note: This requires build tools. If it fails, try `npm install sqlite3` as an alternative).*

## How to Connect

In your `main.js` (Electron Backend), you can import the handler I created:

```javascript
const { initDB, getSalesPage } = require('./local_db/db_handler');

// Initialize on startup
initDB();

// Example: Listen for requests from Frontend
const { ipcMain } = require('electron');
ipcMain.on('get-sales', (event, { page }) => {
    const data = getSalesPage(50, page * 50);
    event.reply('get-sales-response', data);
});
```

This keeps your frontend fast because the heavy lifting happens on the disk, not in the browser's memory.
