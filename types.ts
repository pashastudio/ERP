
export interface SyncMetadata {
  updatedAt?: string; // ISO Date for conflict resolution
  sourceId?: string; // Originating PC/Branch ID
  isSynced?: boolean; // True if uploaded to central server
  deleted?: boolean; // Soft delete flag for sync propagation
}

export enum AccountType {
  ASSET = 'ASSET',
  LIABILITY = 'LIABILITY',
  EQUITY = 'EQUITY',
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE',
}

export interface Account extends SyncMetadata {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  isBank?: boolean; // NEW: Indicates if this is a bank account for reporting
  isSystem?: boolean; // If true, cannot be deleted (e.g., Cash, Sales, AR)
}

export interface LedgerEntry extends SyncMetadata {
  id: string;
  transactionId: string;
  accountId: string;
  entityId?: string; // NEW: To track specific Customer/Supplier sub-ledger
  productId?: string; // NEW: To track item-specific ledger (Inventory Ledger)
  quantity?: number; // NEW: To track physical quantity for inventory ledger
  date: string;
  description: string;
  debit: number;
  credit: number;
}

export interface Brand extends SyncMetadata {
  id: string;
  name: string;
}

export interface Product extends SyncMetadata {
  id: string;
  sku: string; // Item Code
  name: string; // Item Name
  series?: string; // NEW: Item Series (e.g., "NS40", "N50")
  description?: string; // Auto-fill field
  plates?: string; // Battery Plates (e.g., "17") - keeping string for flexibility but treated as number in UI
  weight?: number; // Kg per unit
  unit: string;
  salesPrice: number; // Sale Price (Dealer/Wholesale)
  purchasePrice: number;
  taxRate: number; // GST Percentage
  stockQuantity: number;
  
  // New Fields for Battery ERP
  category?: string;
  brand?: string; // Company
  retailPrice?: number; // Retail / Counter Price
  fixPrice?: number; // Minimum Selling Price
  
  // Price Form Specific
  saleTaxPercent?: number; // Additional Sales Tax %
}

export interface BusinessPartner extends SyncMetadata {
  id: string;
  name: string; // Business Name / Claim Account Name
  companyName?: string; // NEW: Manual Company Name for Claim Accounts
  ownerName?: string; // Contact Person
  email?: string;
  phone?: string;
  alternatePhone?: string;
  gstNo?: string; // NTN
  address?: string; // Location
  city?: string;
  area?: string;
  province?: string;
  type: 'CUSTOMER' | 'SUPPLIER' | 'CLAIM';
  claimAccountType?: 'RECEIVABLE' | 'PAYABLE'; // Specific for CLAIM type
  customerType?: 'DEALER' | 'RETAIL' | 'DISTRIBUTOR';
  creditLimit?: number;
  paymentTerms?: number; // Days
  openingBalance?: number;
  accountId?: string; // Linked General Ledger Account
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface InvoiceItem {
  productId: string;
  productName: string;
  brand?: string; // NEW: Snapshot of brand at time of invoice
  description?: string;
  plates?: string;
  quantity: number;
  unit?: string;
  rate: number; // Unit Price
  itemWeight?: number; // Per Unit Weight
  totalWeight?: number; // qty * itemWeight
  discountPercent?: number;
  taxAmount: number;
  grossAmount: number; // (qty * rate) - discount
  total: number; // gross + tax
}

export interface Invoice extends SyncMetadata {
  id: string;
  invoiceNo: string;
  date: string;
  dueDate: string;
  partnerId: string; // Customer or Supplier ID
  partnerName: string;
  type: 'SALES' | 'PURCHASE' | 'QUOTATION'; // Added QUOTATION
  paymentMode: 'CASH' | 'CREDIT'; // Payment Terms
  items: InvoiceItem[];
  
  // Totals
  totalQty: number;
  totalWeight?: number;
  subTotal: number; // Gross Total
  discountTotal?: number;
  taxTotal: number;
  transportCharges?: number;
  otherCharges?: number;
  
  grandTotal: number; // Final Payable
  
  paidAmount?: number; 
  status: 'PAID' | 'UNPAID' | 'PARTIAL' | 'OPEN';
  narration?: string;
  
  createdAt?: number; // Timestamp for auto-deletion logic (Quotation 24h rule)
}

// --- CLAIM MODULE TYPES ---

export interface CustomerClaimItem {
  id: string;
  itemId: string;
  itemName: string;
  batteryCode: string;
  itemWeight?: number;
  stockDisplay?: number;
  submitDate: string;
  submitQty: number;
  issueDate: string;
  issueQty: number;
  issueAmount?: number; // NEW: Amount to be added to customer and deducted from claim account
  balanceQty: number;
  lineStatus: 'Claim' | 'Broken';
  remarks?: string;
  claimAccountId?: string;
}

export interface CustomerClaim extends SyncMetadata {
  id: string;
  transactionNo: string;
  transactionDate: string;
  claimDate: string;
  customerId: string;
  customerName: string;
  billNo?: string;
  claimType: 'Battery' | 'Paid'; 
  memo?: string;
  locationId?: string; // Branch/Warehouse
  status: 'Draft' | 'Issued' | 'Pending' | 'Approved' | 'Rejected';
  
  items: CustomerClaimItem[];
  
  // Audit
  createdBy: string;
  createdDate: string;
  modifiedBy?: string;
  modifiedDate?: string;
}

// --- COMPANY CLAIM TYPES ---

export interface CompanyClaimItem {
  id: string;
  itemId: string;
  itemName: string;
  batteryCode: string;
  btrNo?: string;
  submitQty: number;
  lineStatus: string;
  remarks?: string;
}

export interface CompanyClaim extends SyncMetadata {
  id: string;
  transactionNo: string;
  submitDate: string;
  supplierId: string;
  supplierName: string;
  claimType: 'Battery' | 'Paid';
  invoiceNo?: string;
  referenceClaimId?: string; // Link to Customer Claim
  memo?: string;
  status: 'Draft' | 'Issued' | 'Pending' | 'Submitted' | 'Approved' | 'Rejected';
  
  items: CompanyClaimItem[];
  
  // Audit
  createdBy: string;
  createdDate: string;
  modifiedBy?: string;
  modifiedDate?: string;
}

// --- COMPANY RECEIVED TYPES (NEW) ---

export interface CompanyReceivedItem {
  id: string;
  itemId: string;
  itemName: string;
  receiveDate: string;
  receivedQty: number;
  unitPrice: number;
  receiveAmount: number; // receivedQty * unitPrice
  amount: number; // Informational
  btrNo: string;
  lineStatus: string;
  remarks: string;
  claimAccountId?: string; // Re-added for future reference
}

export interface CompanyReceived extends SyncMetadata {
  id: string;
  transactionNo: string;
  receivedDate: string;
  supplierId: string;
  supplierName: string;
  refCompanyClaimId: string;
  claimType: 'Battery' | 'Paid';
  memo?: string;
  status: 'Draft' | 'Issued' | 'Received' | 'Approved';
  
  items: CompanyReceivedItem[];
  
  // Audit
  createdBy: string;
  createdDate: string;
  modifiedBy?: string;
  modifiedDate?: string;
}

export interface AuditLogEntry extends SyncMetadata {
  id: string;
  date: string;
  userId: string;
  username: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'RESTORE' | 'RESET' | 'BACKUP';
  module: string;
  entityId?: string;
  details: string;
  changes?: { field: string; old: any; new: any }[]; 
}

export interface FinancialReportLine {
  accountId: string;
  accountName: string;
  amount: number; // Absolute value for display
}

export interface BalanceSheetData {
  assets: FinancialReportLine[];
  cashAndBank: FinancialReportLine[]; // NEW
  liabilities: FinancialReportLine[];
  equity: FinancialReportLine[];
  claimReceivables: FinancialReportLine[];
  claimPayables: FinancialReportLine[];
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  totalClaimReceivable: number;
  totalClaimPayable: number;
  suspenseAmount: number; // NEW: To show difference
}

export type ModuleType = 'DASHBOARD' | 'SALES' | 'PURCHASE' | 'CLAIM' | 'INVENTORY' | 'ACCOUNTING' | 'FINANCIAL' | 'REPORTS' | 'USERS' | 'COMPANY_PROFILE' | 'SYNC_SETTINGS' | string;

export interface User extends SyncMetadata {
  id: string;
  username: string;
  password: string; // In a real app, this should be hashed
  role: 'ADMIN' | 'USER';
  permissions: ModuleType[];
  validUntil?: string; // ISO Date string for account expiration
}

export interface CompanyProfile extends SyncMetadata {
  name: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  taxId: string;
  logoUrl: string;
}

export interface SyncStatus {
  lastSyncTime: string | null;
  status: 'IDLE' | 'SYNCING' | 'ERROR' | 'OFFLINE';
  pendingUploads: number;
  message?: string;
}
