
import React, { useState, useEffect } from 'react';
import { Package, Search, Plus, Save, ArrowLeft, Filter, MoreHorizontal, Settings, FileText, Calculator, X, Printer, Tag, RefreshCw, Edit2, Layers, DollarSign, Trash2, ChevronDown, AlertTriangle, Upload, Download } from 'lucide-react';
import { getProducts, createProduct, updateProduct, getCompanyProfile, getBrands, createBrand, deleteBrand, getPartners, deleteProduct } from '../services/erpService';
import { Product, Brand } from '../types';
import { read, utils, writeFile } from 'xlsx';
import { useNotification } from '../contexts/NotificationContext';

const Inventory = ({ initialTab, initialFilter, initialEntityId, setIsDirty }: { initialTab?: 'LIST' | 'REPORT' | 'BRANDS' | 'LEDGER', initialFilter?: string, initialEntityId?: string, setIsDirty: (d: boolean) => void }) => {
  const { showNotification } = useNotification();
  const [view, setView] = useState<'LIST' | 'FORM' | 'PRICE_FORM' | 'REPORT' | 'BRANDS' | 'LEDGER'>('LIST');
  const [products, setProducts] = useState<Product[]>(getProducts());
  const [editingItem, setEditingItem] = useState<Product | undefined>(undefined);
  const [activeFilter, setActiveFilter] = useState<string | undefined>(initialFilter);

  useEffect(() => {
    setActiveFilter(initialFilter);
    if (initialTab === 'REPORT') setView('REPORT');
    else if (initialTab === 'BRANDS') setView('BRANDS');
    else if (initialTab === 'LEDGER') setView('LEDGER');
    else setView('LIST');
    setIsDirty(false);
  }, [initialTab]);

  const refreshList = () => {
    setProducts([...getProducts()]);
    setView('LIST');
    setEditingItem(undefined);
    setIsDirty(false);
  };

  const handleEdit = (item: Product) => {
    setEditingItem(item);
    setView('FORM');
  };

  const handleCreate = () => {
    setEditingItem(undefined);
    setView('FORM');
  };

  const handleProductDelete = async (id: string) => {
    const product = products.find(p => p.id === id);
    if (product && product.stockQuantity !== 0) {
      showNotification(`Cannot delete "${product.name}" because stock is currently ${product.stockQuantity}. Please adjust the stock to 0 before deleting.`, "ERROR");
      return;
    }

    if (!window.confirm("Are you sure you want to delete this item? This action cannot be undone.")) return;
    try {
      await deleteProduct(id);
      setProducts([...getProducts()]);
      showNotification("Item Deleted Successfully", "SUCCESS");
    } catch (e: any) {
      showNotification(e.message, "ERROR");
    }
  };

  return (
    <div className="h-full flex flex-col animate-in fade-in duration-300 bg-slate-50">
      {view === 'LIST' ? (
        <InventoryList
          products={products}
          onCreateClick={handleCreate}
          onEditClick={handleEdit}
          onDeleteClick={handleProductDelete}
          onPriceFormClick={() => setView('PRICE_FORM')}
          initialFilter={activeFilter}
        />
      ) : view === 'FORM' ? (
        <ItemForm
          initialData={editingItem}
          onBack={() => { setIsDirty(false); setView('LIST'); }}
          onSave={refreshList}
          setIsDirty={setIsDirty}
        />
      ) : view === 'PRICE_FORM' ? (
        <PriceForm
          onBack={() => setView('LIST')}
          initialProducts={products}
        />
      ) : view === 'BRANDS' ? (
        <BrandManager
          onBack={() => setView('LIST')}
        />
      ) : view === 'LEDGER' ? (
        <ItemLedgerReport
          products={products}
          onBack={() => setView('LIST')}
          initialProductId={initialEntityId}
        />
      ) : (
        <InventoryReport
          products={products}
          onBack={() => setView('LIST')}
        />
      )}
    </div>
  );
};

// ==========================================
// 5️⃣ BRAND MANAGER (NEW)
// ==========================================

const BrandManager = ({ onBack }: { onBack: () => void }) => {
  const [brands, setBrands] = useState<Brand[]>(getBrands());
  const [newBrandName, setNewBrandName] = useState('');
  const { showNotification } = useNotification();

  const handleAdd = async () => {
    if (!newBrandName.trim()) return;
    try {
      await createBrand(newBrandName.trim());
      setBrands([...getBrands()]);
      setNewBrandName('');
      showNotification('Brand Added', 'SUCCESS');
    } catch (e: any) {
      showNotification(e.message || 'Error adding brand', 'ERROR');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this brand?')) return;
    try {
      await deleteBrand(id);
      setBrands([...getBrands()]);
      showNotification('Brand Deleted', 'SUCCESS');
    } catch (e: any) {
      showNotification('Error deleting brand', 'ERROR');
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 p-6">
      <div className="flex items-center mb-6">
        <button onClick={onBack} className="mr-4 text-slate-400 hover:text-slate-600 p-2 rounded-full hover:bg-slate-200 transition-colors">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Brand Management</h2>
          <p className="text-slate-500 text-sm">Manage product brands and companies.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto w-full">
        {/* Create Card */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
          <h3 className="font-bold text-lg text-slate-700 mb-4">Add New Brand</h3>
          <div className="flex space-x-2">
            <input
              type="text"
              value={newBrandName}
              onChange={e => setNewBrandName(e.target.value)}
              className="flex-1 border border-slate-300 rounded-lg px-4 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Panasonic"
              onKeyDown={e => e.key === 'Enter' && handleAdd()}
            />
            <button
              onClick={handleAdd}
              className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg font-bold hover:bg-indigo-700 transition-colors shadow-md"
            >
              <Plus size={20} />
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-2">These brands will appear in the item creation dropdown.</p>
        </div>

        {/* List Card */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
            <h3 className="font-bold text-slate-700">Existing Brands ({brands.length})</h3>
          </div>
          <div className="max-h-[500px] overflow-y-auto divide-y divide-slate-100">
            {brands.length === 0 ? (
              <div className="p-8 text-center text-slate-400 italic">No brands found. Add one to get started.</div>
            ) : (
              brands.map(brand => (
                <div key={brand.id} className="p-4 flex justify-between items-center hover:bg-slate-50 transition-colors group">
                  <div className="flex items-center">
                    <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs mr-3">
                      {brand.name.substring(0, 2).toUpperCase()}
                    </div>
                    <span className="font-medium text-slate-800">{brand.name}</span>
                  </div>
                  <button
                    onClick={() => handleDelete(brand.id)}
                    className="text-slate-300 hover:text-red-500 p-2 rounded hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 4️⃣ INVENTORY REPORT VIEW
// ==========================================

const InventoryReport = ({ products, onBack }: { products: Product[], onBack: () => void }) => {
  const [availableOnly, setAvailableOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [brands] = useState<Brand[]>(getBrands());
  const [isCompanyWise, setIsCompanyWise] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState('');
  const company = getCompanyProfile();

  const filtered = products.filter(p => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      p.name.toLowerCase().includes(term) ||
      p.sku.toLowerCase().includes(term) ||
      (p.brand && p.brand.toLowerCase().includes(term)) ||
      (p.category && p.category.toLowerCase().includes(term));

    const matchesStock = availableOnly ? p.stockQuantity > 0 : true;
    const matchesCompany = isCompanyWise && selectedCompany ? p.brand === selectedCompany : true;

    return matchesSearch && matchesStock && matchesCompany;
  });

  const totalStock = filtered.reduce((acc, p) => acc + p.stockQuantity, 0);
  const totalCostValue = filtered.reduce((acc, p) => acc + (p.stockQuantity * p.purchasePrice), 0);
  const totalSalesValue = filtered.reduce((acc, p) => acc + (p.stockQuantity * p.salesPrice), 0);

  return (
    <div className="flex flex-col h-full bg-slate-50/50">

      {/* Controls Header (No Print) */}
      <div className="p-4 mb-4 bg-white border border-slate-200 rounded-xl shadow-sm no-print flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center space-x-4 w-full md:w-auto">
          <button onClick={onBack} className="text-slate-400 hover:text-slate-600">
            <ArrowLeft size={20} />
          </button>
          <h2 className="text-lg font-bold text-slate-800">Inventory Status Report</h2>
        </div>

        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
            <input
              type="text"
              placeholder="Search Items..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <label className="flex items-center space-x-2 cursor-pointer select-none bg-slate-100 px-3 py-2 rounded-lg hover:bg-slate-200 transition-colors">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={e => setAvailableOnly(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <span className="text-sm font-bold text-slate-700">Available Stock Only</span>
          </label>

          <div className="flex items-center space-x-2 bg-slate-100 px-3 py-2 rounded-lg transition-colors">
            <label className="flex items-center space-x-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isCompanyWise}
                onChange={e => {
                  setIsCompanyWise(e.target.checked);
                  if (!e.target.checked) setSelectedCompany('');
                }}
                className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              <span className="text-sm font-bold text-slate-700">Company Wise</span>
            </label>

            {isCompanyWise && (
              <select
                value={selectedCompany}
                onChange={e => setSelectedCompany(e.target.value)}
                className="ml-2 border border-slate-300 rounded-md py-1 px-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">Select Company</option>
                {brands.map(brand => (
                  <option key={brand.id} value={brand.name}>{brand.name}</option>
                ))}
              </select>
            )}
          </div>

          <button onClick={() => window.print()} className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-md hover:bg-slate-800 flex items-center">
            <Printer size={16} className="mr-2" /> Print Report
          </button>
        </div>
      </div>

      {/* Report Content */}
      <div className="flex-1 overflow-auto">
        <div className="bg-white max-w-5xl mx-auto shadow-lg border border-slate-200 print:shadow-none print:border-none print:w-full min-h-[800px] relative flex flex-col">

          {/* Report Header */}
          <div className="p-8 pb-4 border-b border-slate-100">
            <div className="flex justify-between items-start">
              <div>
                <img
                  src={company.logoUrl || "/logo.png"}
                  alt="Logo"
                  className="h-12 mb-2 object-contain"
                  onError={(e: any) => e.target.style.display = 'none'}
                />
                <h1 className="text-xl font-bold text-slate-900">{company.name}</h1>
                <div className="text-xs text-slate-500">{company.address}</div>
              </div>
              <div className="text-right">
                <h2 className="text-2xl font-bold text-slate-800 uppercase tracking-wide">Stock Valuation</h2>
                <p className="text-slate-400 text-xs font-bold mt-1 uppercase">Generated: {new Date().toLocaleDateString()}</p>
              </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-3 gap-4 mt-6">
              <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                <div className="text-[10px] font-bold text-blue-500 uppercase">Total Items</div>
                <div className="text-lg font-bold text-slate-800">{filtered.length}</div>
              </div>
              <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-100">
                <div className="text-[10px] font-bold text-emerald-600 uppercase">Total Stock Value (Cost)</div>
                <div className="text-lg font-bold text-slate-800">Rs. {totalCostValue.toLocaleString()}</div>
              </div>
              <div className="bg-indigo-50 p-3 rounded-lg border border-indigo-100">
                <div className="text-[10px] font-bold text-indigo-600 uppercase">Total Retail Value</div>
                <div className="text-lg font-bold text-slate-800">Rs. {totalSalesValue.toLocaleString()}</div>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-6 text-left w-24">Item Code</th>
                  <th className="py-3 px-6 text-left">Item Name</th>
                  <th className="py-3 px-6 text-left">Brand</th>
                  <th className="py-3 px-6 text-right">Cost Price</th>
                  <th className="py-3 px-6 text-right">Sale Price</th>
                  <th className="py-3 px-6 text-center">Stock</th>
                  <th className="py-3 px-6 text-right bg-slate-100">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="py-12 text-center text-slate-400 italic">No items found matching criteria.</td></tr>
                ) : (
                  filtered.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-6 font-mono text-xs font-bold text-slate-600">{item.sku}</td>
                      <td className="py-3 px-6 font-medium text-slate-800">
                        {item.name}
                        <div className="text-[10px] text-slate-400 font-normal">{item.category}</div>
                      </td>
                      <td className="py-3 px-6 text-slate-600">{item.brand}</td>
                      <td className="py-3 px-6 text-right font-mono text-slate-500">{item.purchasePrice.toLocaleString()}</td>
                      <td className="py-3 px-6 text-right font-mono text-slate-500">{item.salesPrice.toLocaleString()}</td>
                      <td className="py-3 px-6 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${item.stockQuantity > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                          {item.stockQuantity}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right font-bold text-slate-900 font-mono bg-slate-50">
                        {(item.stockQuantity * item.purchasePrice).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-slate-900 text-white border-t-2 border-slate-800 text-sm">
                <tr>
                  <td colSpan={5} className="py-4 px-6 text-right font-bold uppercase tracking-wider text-slate-400">Inventory Totals</td>
                  <td className="py-4 px-6 text-center font-bold">{totalStock} Units</td>
                  <td className="py-4 px-6 text-right font-bold text-lg">Rs. {totalCostValue.toLocaleString()}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Report Footer */}
          <div className="p-6 border-t border-slate-100 text-center text-[10px] text-slate-400 uppercase tracking-widest bg-slate-50">
            Internal Document &bull; {company.name} &bull; Confidential
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 1️⃣ INVENTORY LIST VIEW
// ==========================================

const InventoryList = ({
  products,
  onCreateClick,
  onEditClick,
  onDeleteClick,
  onPriceFormClick,
  initialFilter
}: {
  products: Product[],
  onCreateClick: () => void,
  onEditClick: (p: Product) => void,
  onDeleteClick: (id: string) => void,
  onPriceFormClick: () => void,
  initialFilter?: string
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showLowStockAlert, setShowLowStockAlert] = useState(true);

  const lowStockItems = products.filter(p => p.stockQuantity <= 10);
  const hasLowStock = lowStockItems.length > 0;

  const { showNotification } = useNotification();

  const handleDownloadTemplate = () => {
    const headers = ["Item Code", "Item Name", "Item Series", "Company (Brand)", "Plates", "Sale Price", "Purchase Price", "Category", "Unit", "Item Weight", "Stock Quantity", "Retail Price", "Fix Price", "Description"];
    const ws = utils.aoa_to_sheet([headers]);
    const wb = utils.book_new();
    utils.book_append_sheet(wb, ws, "Inventory_Template");
    writeFile(wb, "Inventory_Upload_Template.xlsx");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = utils.sheet_to_json(worksheet, { header: 1 });

      const rows = jsonData.slice(1) as any[];
      let createdCount = 0;
      let updatedCount = 0;
      let errors: string[] = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (!row[0]) continue; // Skip empty rows

        // Validation
        const missingFields = [];
        if (!row[0]) missingFields.push("Item Code");
        if (!row[1]) missingFields.push("Item Name");
        if (!row[2]) missingFields.push("Item Series"); // Actually making it optional or adjusting index
        // Since we added Series at index 2, we need to shift others.

        if (!row[3]) missingFields.push("Company (Brand)");
        if (!row[4]) missingFields.push("Plates");
        if (!row[5]) missingFields.push("Sale Price");
        if (!row[6]) missingFields.push("Purchase Price");

        if (missingFields.length > 0) {
          errors.push(`Row ${i + 2}: Missing ${missingFields.join(", ")}`);
          continue;
        }

        const productData: Partial<Product> = {
          sku: String(row[0]),
          name: String(row[1]),
          series: String(row[2] || ''),
          brand: String(row[3]),
          plates: String(row[4]),
          salesPrice: Number(row[5]),
          purchasePrice: Number(row[6]),
          category: row[7] ? String(row[7]) : 'Car Battery',
          unit: row[8] ? String(row[8]) : 'pcs',
          weight: row[9] ? Number(row[9]) : 0,
          stockQuantity: row[10] ? Number(row[10]) : 0,
          retailPrice: row[11] ? Number(row[11]) : 0,
          fixPrice: row[12] ? Number(row[12]) : 0,
          description: row[13] ? String(row[13]) : '',
          taxRate: 18, // Default
          saleTaxPercent: 0 // Default
        };

        // Check if Brand exists, if not create it (optional, but good for UX)
        const brands = getBrands();
        if (!brands.some(b => b.name.toLowerCase() === productData.brand!.toLowerCase())) {
          await createBrand(productData.brand!);
        }

        const existing = products.find(p => p.sku.toLowerCase() === productData.sku!.toLowerCase());

        if (existing) {
          await updateProduct({ ...existing, ...productData } as Product);
          updatedCount++;
        } else {
          await createProduct(productData as any);
          createdCount++;
        }
      }

      if (errors.length > 0) {
        showNotification(`Processed with errors:\n${errors.slice(0, 3).join("\n")}${errors.length > 3 ? `\n...and ${errors.length - 3} more.` : ''}`, 'ERROR');
      } else {
        showNotification(`Success: ${createdCount} Created, ${updatedCount} Updated`, 'SUCCESS');
      }

      // Refresh list
      window.dispatchEvent(new CustomEvent('erp-data-updated'));

    } catch (err: any) {
      showNotification("Error processing file: " + err.message, 'ERROR');
    }
    e.target.value = '';
  };

  const filtered = products.filter(p => {
    // 1. Check Smart Filters
    if (initialFilter === 'LOW_STOCK' && p.stockQuantity > 10) return false;
    if (initialFilter === 'NEGATIVE' && p.stockQuantity >= 0) return false;

    const term = searchTerm.toLowerCase();
    return (
      p.name.toLowerCase().includes(term) ||
      p.sku.toLowerCase().includes(term) ||
      (p.series && p.series.toLowerCase().includes(term)) ||
      (p.brand && p.brand.toLowerCase().includes(term)) ||
      (p.category && p.category.toLowerCase().includes(term))
    );
  });

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Low Stock Alert Bar */}
      {hasLowStock && showLowStockAlert && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg shadow-sm animate-in slide-in-from-top duration-300 no-print">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <AlertTriangle className="text-red-500 mr-3" size={20} />
              <div>
                <h4 className="text-red-800 font-bold text-sm">Low Stock Warning</h4>
                <p className="text-red-600 text-xs">{lowStockItems.length} items have stock quantity 10 or less.</p>
              </div>
            </div>
            <button
              onClick={() => setShowLowStockAlert(false)}
              className="bg-red-600 text-white px-4 py-1.5 rounded-md text-xs font-bold hover:bg-red-700 transition-colors shadow-sm"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-4 rounded-lg border border-gray-200 shadow-sm no-print gap-4">
        <div className="flex items-center space-x-3">
          <div className="bg-indigo-100 p-2 rounded-lg text-indigo-700">
            <Package size={24} />
          </div>
          <div>
            <h2 className="text-lg md:text-xl font-bold text-gray-800">Inventory</h2>
            <p className="text-[10px] md:text-xs text-gray-500">Manage stock & products.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          <button onClick={() => window.print()} className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200">
            <Printer size={18} />
          </button>
          <button onClick={handleDownloadTemplate} className="flex-1 md:flex-none bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center transition-colors">
            <Download size={14} className="mr-1.5" /> Template
          </button>
          <label className="flex-1 md:flex-none cursor-pointer bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center transition-colors">
            <Upload size={14} className="mr-1.5" /> Upload
            <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleFileUpload} />
          </label>
          <button
            onClick={onPriceFormClick}
            className="flex-1 md:flex-none flex items-center bg-white text-indigo-700 border border-indigo-200 px-3 py-1.5 rounded-lg hover:bg-indigo-50 text-xs font-bold shadow-sm transition-transform active:scale-95 justify-center"
          >
            <Calculator size={14} className="mr-1.5" /> Matrix
          </button>
          <button
            onClick={onCreateClick}
            className="flex-1 md:flex-none flex items-center bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 text-xs font-bold shadow-sm transition-transform active:scale-95 justify-center"
          >
            <Plus size={14} className="mr-1.5" /> Create
          </button>
        </div>
      </div>

      {/* Table & Controls */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex-1 flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-gray-200 flex flex-col md:flex-row justify-between items-center bg-gray-50/50 no-print gap-4">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search Items..."
              className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex space-x-2 w-full md:w-auto justify-end">
            <button className="p-2 border border-gray-300 rounded-lg bg-white text-gray-600 hover:bg-gray-50 shrink-0">
              <Filter size={16} />
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-x-auto overflow-y-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead className="bg-gray-50 text-gray-500 border-b border-gray-200 sticky top-0 z-10">
              <tr>
                <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider">Item Code</th>
                <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider">Item Name</th>
                <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider">Series</th>
                <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider">Category</th>
                <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider">Brand</th>
                <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-right">Sale Price</th>
                <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-right">Stock</th>
                <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-center no-print">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-indigo-50/30 transition-colors group">
                  <td className="px-6 py-4 text-sm font-mono font-medium text-indigo-600">{p.sku}</td>
                  <td className="px-6 py-4 text-sm font-medium text-gray-800">
                    {p.name}
                    <div className="text-[10px] text-gray-400 font-normal">{p.description}</div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 font-bold">{p.series || '-'}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
                      {p.category || '-'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{p.brand || '-'}</td>
                  <td className="px-6 py-4 text-sm text-right font-medium text-gray-900">Rs. {p.salesPrice.toLocaleString()}</td>
                  <td className="px-6 py-4 text-sm text-right">
                    <span className={`px-2 py-1 rounded-full text-xs font-bold ${p.stockQuantity < 10 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                      {p.stockQuantity} {p.unit}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center no-print">
                    <div className="flex justify-center space-x-1">
                      <button
                        onClick={() => onEditClick(p)}
                        className="text-gray-400 hover:text-indigo-600 p-2 rounded hover:bg-indigo-50 transition-colors"
                        title="Edit Item"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        onClick={() => onDeleteClick(p.id)}
                        className="text-gray-400 hover:text-red-600 p-2 rounded hover:bg-red-50 transition-colors"
                        title="Delete Item"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-400">
                    No items found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2️⃣ ITEM FORM (CREATE / EDIT)
// ==========================================

const ItemForm = ({ onBack, onSave, initialData, setIsDirty }: { onBack: () => void, onSave: () => void, initialData?: Product, setIsDirty: (d: boolean) => void }) => {
  const [form, setForm] = useState<Partial<Product>>({
    // ... (omitted default values)
    sku: '',
    name: '',
    series: '',
    category: 'Car Battery',
    brand: '',
    unit: 'pcs',
    plates: '',
    weight: 0,
    salesPrice: 0,
    purchasePrice: 0,
    retailPrice: 0,
    fixPrice: 0,
    taxRate: 18,
    saleTaxPercent: 0,
    stockQuantity: 0,
    description: '',
    ...initialData
  });

  // FETCH BRANDS
  // ...
  const [brands, setBrands] = useState<Brand[]>([]);
  useEffect(() => {
    setBrands(getBrands());
    // Set default brand if creating new item and brands exist
    if (!initialData && getBrands().length > 0 && !form.brand) {
      setForm(f => ({ ...f, brand: getBrands()[0].name }));
    }
  }, []);

  const { showNotification } = useNotification();

  const handleSave = async () => {
    // Validation
    if (!form.sku) {
      showNotification("Item Code is mandatory", 'ERROR');
      return;
    }
    if (!form.name) {
      showNotification("Item Name is mandatory", 'ERROR');
      return;
    }
    if (!form.brand) {
      showNotification("Company (Brand) is mandatory", 'ERROR');
      return;
    }
    if ((form.salesPrice || 0) <= 0) {
      showNotification("Sale Price must be greater than zero", 'ERROR');
      return;
    }
    if ((form.purchasePrice || 0) <= 0) {
      showNotification("Purchase Price must be greater than zero", 'ERROR');
      return;
    }

    try {
      if (initialData && initialData.id) {
        await updateProduct({ ...form, id: initialData.id } as Product);
        showNotification("Item Updated Successfully", 'SUCCESS');
      } else {
        await createProduct(form as any);
        showNotification("Item Created Successfully", 'SUCCESS');
      }
      setIsDirty(false);
      onSave();
    } catch (error) {
      showNotification("Failed to save item.", 'ERROR');
    }
  };

  const handleChange = (field: keyof Product, value: any) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setIsDirty(true);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50">

      {/* Top Header Bar */}
      <div className="bg-sky-50 border-b border-sky-100 px-6 py-4 flex justify-between items-center shadow-sm">
        <div className="flex items-center">
          <button onClick={onBack} className="mr-4 text-slate-500 hover:text-slate-700">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-800">{initialData ? 'Edit Item' : 'Create Item'}</h2>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Items – Primary Information</p>
          </div>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={onBack}
            className="px-5 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex items-center px-6 py-2 rounded-lg text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 shadow-md hover:shadow-lg transition-all"
          >
            <Save size={16} className="mr-2" />
            {initialData ? 'Update Item' : 'Create Item'}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto p-6 md:p-8">
        <div className="max-w-6xl mx-auto bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">

          {/* Card Title */}
          <div className="bg-gray-50 px-8 py-4 border-b border-gray-100 flex items-center">
            <FileText size={18} className="text-indigo-500 mr-2" />
            <h3 className="font-bold text-gray-700 text-sm uppercase">General Details</h3>
          </div>

          <div className="p-8 grid grid-cols-1 md:grid-cols-3 gap-8">

            {/* COLUMN 1 */}
            <div className="space-y-6">
              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Item Code <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.sku}
                  onChange={e => handleChange('sku', e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  placeholder="BAT-001"
                  autoFocus={!initialData}
                />
              </div>

              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Category
                </label>
                <div className="relative">
                  <select
                    value={form.category}
                    onChange={e => handleChange('category', e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white appearance-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  >
                    <option value="Car Battery">Car Battery</option>
                    <option value="UPS Battery">UPS Battery</option>
                    <option value="Solar Battery">Solar Battery</option>
                    <option value="Inverter Battery">Inverter Battery</option>
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500">
                    <Filter size={14} />
                  </div>
                </div>
              </div>

              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Sale Price <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-xs">Rs.</span>
                  <input
                    type="number"
                    min="0"
                    value={form.salesPrice}
                    onChange={e => handleChange('salesPrice', parseFloat(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg pl-8 pr-3 py-2.5 text-sm font-bold text-gray-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Purchase Price <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-xs">Rs.</span>
                  <input
                    type="number"
                    min="0"
                    value={form.purchasePrice}
                    onChange={e => handleChange('purchasePrice', parseFloat(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg pl-8 pr-3 py-2.5 text-sm font-bold text-gray-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Minimum Fix Price
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-xs">Rs.</span>
                  <input
                    type="number"
                    min="0"
                    value={form.fixPrice}
                    onChange={e => handleChange('fixPrice', parseFloat(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg pl-8 pr-3 py-2.5 text-sm font-medium text-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            {/* COLUMN 2 */}
            <div className="space-y-6">
              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Item Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => handleChange('name', e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  placeholder="N100 Plus"
                />
              </div>

              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Item Series
                </label>
                <input
                  type="text"
                  value={form.series}
                  onChange={e => handleChange('series', e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  placeholder="NS40 / N50"
                />
              </div>

              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Plates
                </label>
                <input
                  type="number"
                  value={form.plates}
                  onChange={e => handleChange('plates', e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  placeholder="17"
                />
              </div>

              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Retail Price (RP)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-xs">Rs.</span>
                  <input
                    type="number"
                    min="0"
                    value={form.retailPrice}
                    onChange={e => handleChange('retailPrice', parseFloat(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg pl-8 pr-3 py-2.5 text-sm font-bold text-gray-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={e => handleChange('description', e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all resize-none"
                  placeholder="Additional details..."
                />
              </div>
            </div>

            {/* COLUMN 3 */}
            <div className="space-y-6">
              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Company (Brand) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={form.brand}
                    onChange={e => handleChange('brand', e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all appearance-none"
                  >
                    <option value="" disabled>-- Select Brand --</option>
                    {brands.length > 0 ? (
                      brands.map(b => (
                        <option key={b.id} value={b.name}>{b.name}</option>
                      ))
                    ) : (
                      <option value="Local Brand">Local Brand (Default)</option>
                    )}
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500">
                    <ChevronDown size={14} />
                  </div>
                </div>
                {brands.length === 0 && <p className="text-[10px] text-red-500 mt-1">No brands found. Please add brands in Inventory &gt; Brands.</p>}
              </div>

              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Measuring Unit
                </label>
                <select
                  value={form.unit}
                  onChange={e => handleChange('unit', e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="pcs">Pieces (Pcs)</option>
                  <option value="kg">Kilogram (Kg)</option>
                  <option value="ltr">Liter (Ltr)</option>
                  <option value="box">Box</option>
                </select>
              </div>

              <div className="group">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                  Item Weight (KG)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.weight}
                  onChange={e => handleChange('weight', parseFloat(e.target.value))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  placeholder="0.0"
                />
              </div>

              <div className="flex space-x-4">
                <div className="group w-1/2">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">GST %</label>
                  <input
                    type="number"
                    value={form.taxRate}
                    onChange={e => handleChange('taxRate', parseFloat(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="group w-1/2">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Add. Tax %</label>
                  <input
                    type="number"
                    value={form.saleTaxPercent}
                    onChange={e => handleChange('saleTaxPercent', parseFloat(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-4 mt-auto">
                <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
                  <h4 className="text-blue-800 font-bold text-xs uppercase mb-2">Stock Summary</h4>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm text-blue-600">Current Qty</span>
                    {/* Manual Stock Adjustment can be done here if needed, usually done via Purchase */}
                    <input
                      type="number"
                      value={form.stockQuantity}
                      onChange={e => handleChange('stockQuantity', parseFloat(e.target.value))}
                      className="w-24 text-right border border-blue-200 rounded px-2 py-1 text-sm font-bold"
                      title="Manual adjustment for opening stock or correction"
                    />
                  </div>
                </div>
              </div>

            </div>

          </div>
        </div>
      </div>

    </div>
  );
};

// ==========================================
// 3️⃣ PRICE FORM / PRICE LIST CALCULATOR
// ==========================================

const PriceForm = ({ onBack, initialProducts }: { onBack: () => void, initialProducts: Product[] }) => {
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [items, setItems] = useState(initialProducts);
  const [globalDiscount, setGlobalDiscount] = useState(1); // Default to 1% adjustment
  const [matrixItem, setMatrixItem] = useState<Product | null>(null);

  const brands = ['All', ...Array.from(new Set(initialProducts.map(p => p.brand || 'Other')))];

  const filteredItems = selectedBrand === 'All'
    ? items
    : items.filter(p => p.brand === selectedBrand);

  const handleUpdateItem = (id: string, field: keyof Product, val: number) => {
    setItems(prev => prev.map(item => {
      if (item.id === id) return { ...item, [field]: val };
      return item;
    }));
  };

  const calculatePriceWithTax = (item: Product) => {
    const retail = item.retailPrice || 0; // Base Price
    const gst = item.taxRate || 0;
    // Sales Tax = Base Price * Tax Rate / 100
    const taxAmount = (retail * gst) / 100;
    // Price With Tax = Base Price + Sales Tax
    return retail + taxAmount;
  }

  const calculateFinalPrice = (item: Product, discPercent: number) => {
    const retail = item.retailPrice || 0; // Base Price
    const priceWithTax = calculatePriceWithTax(item);

    // Adjustment = Base Price * Adjustment % / 100
    const adjustment = (retail * discPercent) / 100;

    // Final Price = Price With Tax - Adjustment
    const finalPrice = priceWithTax - adjustment;

    return Number(finalPrice.toFixed(2));
  };

  return (
    <div className="flex flex-col h-full bg-slate-50">

      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center shadow-sm z-20 no-print">
        <div className="flex items-center">
          <button onClick={onBack} className="mr-4 text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-full hover:bg-slate-100">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-800 flex items-center">
              Price Calculation Matrix
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Define Retail Prices & Generate Adjustment Sheets</p>
          </div>
        </div>

        <div className="flex items-center space-x-6">
          {/* Global Controls */}
          <div className="flex items-center space-x-4 bg-gray-50 p-2 rounded-lg border border-gray-200">

            {/* Brand Filter */}
            <div className="flex items-center space-x-2 border-r border-gray-300 pr-4">
              <span className="text-xs font-bold text-gray-500 uppercase flex items-center">
                <Filter size={14} className="mr-1" /> Filter Brand
              </span>
              <select
                className="bg-white border border-gray-300 rounded-md py-1.5 px-3 text-sm font-semibold text-gray-700 focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm cursor-pointer hover:border-indigo-300 transition-all"
                value={selectedBrand}
                onChange={e => setSelectedBrand(e.target.value)}
              >
                {brands.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>

            {/* Global Adjustment */}
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-indigo-600 uppercase flex items-center">
                <Tag size={14} className="mr-1" /> Test Adjustment
              </span>
              <div className="relative">
                <input
                  type="number"
                  value={globalDiscount}
                  onChange={e => setGlobalDiscount(Number(e.target.value))}
                  className="w-20 pl-3 pr-6 py-1.5 text-center font-bold text-indigo-700 bg-white border border-indigo-200 rounded-md focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-indigo-400">%</span>
              </div>
            </div>
          </div>

          <button onClick={() => window.print()} className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-full transition-colors">
            <Printer size={20} />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto p-6">
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden flex flex-col h-full">

          {/* Formula Legend */}
          <div className="bg-gradient-to-r from-gray-50 to-white px-6 py-3 border-b border-gray-200 flex items-center justify-between text-xs text-gray-500 font-mono">
            <div className="flex items-center">
              <span className="font-bold text-indigo-600 mr-2">FORMULA:</span>
              <span>(Retail + (Retail × GST%)) - (Retail × Adj%) = Final Price</span>
            </div>
            <div className="flex items-center space-x-4">
              <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-blue-400 mr-1"></div> Input</span>
              <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-gray-400 mr-1"></div> Calculated</span>
              <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-indigo-500 mr-1"></div> Result</span>
            </div>
          </div>

          <div className="flex-1 overflow-auto">
            <table className="w-full text-left text-sm border-separate border-spacing-0">
              <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                <tr>
                  <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider text-xs border-b border-gray-200">Code</th>
                  <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider text-xs border-b border-gray-200 w-64">Item Name</th>
                  <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider text-xs border-b border-gray-200 text-right w-40">
                    Retail Price <span className="text-[10px] text-gray-400 normal-case block">(Base)</span>
                  </th>
                  <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider text-xs border-b border-gray-200 text-right w-24">GST %</th>
                  <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider text-xs border-b border-gray-200 text-right w-40 bg-gray-50/50">
                    Price w/ Tax <span className="text-[10px] text-gray-400 normal-case block">(Base + Tax)</span>
                  </th>
                  <th className="px-6 py-4 font-bold text-indigo-700 uppercase tracking-wider text-xs border-b border-gray-200 text-right w-40 bg-indigo-50/30 border-l border-indigo-100">
                    Final Price <span className="text-[10px] text-indigo-400 normal-case block">@{globalDiscount}% Adj</span>
                  </th>
                  <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider text-xs border-b border-gray-200 text-center w-24 no-print">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {filteredItems.map((item, idx) => {
                  const priceWithTax = calculatePriceWithTax(item);
                  const final = calculateFinalPrice(item, globalDiscount);

                  return (
                    <tr key={item.id} className="hover:bg-blue-50/20 transition-colors group">
                      <td className="px-6 py-3 font-mono text-gray-500 text-xs">{item.sku}</td>
                      <td className="px-6 py-3">
                        <div className="font-semibold text-gray-700">{item.name}</div>
                        <div className="text-[10px] text-gray-400 font-medium uppercase tracking-wide">{item.brand || '-'}</div>
                      </td>

                      {/* Retail Price Input */}
                      <td className="px-6 py-3 text-right">
                        <div className="relative group/input">
                          <input
                            type="number"
                            className="w-full text-right bg-transparent border-b border-transparent group-hover/input:border-gray-300 focus:border-indigo-500 rounded-sm px-1 py-1 outline-none font-bold text-gray-800 transition-all"
                            value={item.retailPrice}
                            onChange={e => handleUpdateItem(item.id, 'retailPrice', Number(e.target.value))}
                          />
                          <span className="text-[10px] text-gray-300 absolute right-full top-2 mr-2 opacity-0 group-hover/input:opacity-100 transition-opacity no-print">Rs.</span>
                        </div>
                      </td>

                      {/* GST Input */}
                      <td className="px-6 py-3 text-right">
                        <div className="relative group/input">
                          <input
                            type="number"
                            className="w-full text-right bg-transparent border-b border-transparent group-hover/input:border-gray-300 focus:border-indigo-500 rounded-sm px-1 py-1 outline-none text-gray-600 transition-all"
                            value={item.taxRate}
                            onChange={e => handleUpdateItem(item.id, 'taxRate', Number(e.target.value))}
                          />
                        </div>
                      </td>

                      {/* Price With Tax (Calc) */}
                      <td className="px-6 py-3 text-right font-medium text-gray-500 bg-gray-50/30 font-mono">
                        {priceWithTax.toFixed(2)}
                      </td>

                      {/* Final Price (Result) */}
                      <td className="px-6 py-3 text-right font-bold text-indigo-700 bg-indigo-50/30 border-l border-indigo-50 font-mono text-base">
                        {final.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Matrix Button */}
                      <td className="px-6 py-3 text-center no-print">
                        <button
                          onClick={() => setMatrixItem(item)}
                          className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-all"
                          title="View Detailed Matrix"
                        >
                          <FileText size={18} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MATRIX MODAL */}
      {matrixItem && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200 no-print">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden">

            {/* Modal Header */}
            <div className="px-8 py-5 border-b border-gray-200 flex justify-between items-start bg-gray-50">
              <div>
                <div className="flex items-center space-x-2 mb-1">
                  <span className="bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wide">Matrix View</span>
                  <h3 className="font-bold text-xl text-gray-800">{matrixItem.name}</h3>
                </div>
                <div className="flex space-x-6 text-sm text-gray-600 mt-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase font-bold text-gray-400">Retail Price</span>
                    <span className="font-mono font-semibold">Rs. {matrixItem.retailPrice?.toLocaleString()}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase font-bold text-gray-400">GST</span>
                    <span className="font-mono font-semibold">{matrixItem.taxRate}%</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase font-bold text-gray-400">Price w/ Tax</span>
                    <span className="font-mono font-semibold text-indigo-600">Rs. {calculatePriceWithTax(matrixItem).toFixed(2)}</span>
                  </div>
                </div>
              </div>
              <button onClick={() => setMatrixItem(null)} className="p-2 hover:bg-gray-200 rounded-full text-gray-500 transition-colors">
                <X size={24} />
              </button>
            </div>

            {/* Matrix Grid */}
            <div className="flex-1 overflow-auto p-8 bg-slate-50">
              <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12 gap-3">
                {Array.from({ length: 100 }, (_, i) => i + 1).map(disc => {
                  const price = calculateFinalPrice(matrixItem, disc);
                  return (
                    <div key={disc} className="bg-white border border-gray-200 rounded-lg p-3 text-center hover:border-indigo-400 hover:shadow-md transition-all group cursor-default">
                      <div className="text-[10px] text-gray-400 font-bold uppercase mb-1 group-hover:text-indigo-500">{disc}% Adj</div>
                      <div className="font-bold text-sm text-gray-800 font-mono tracking-tight">{price.toFixed(2)}</div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-white p-4 border-t border-gray-200 flex justify-end space-x-3">
              <button
                onClick={() => setMatrixItem(null)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-100 transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold shadow hover:bg-indigo-700 flex items-center transition-colors"
              >
                <Printer size={16} className="mr-2" /> Print Matrix
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// 6️⃣ ITEM LEDGER REPORT (DETAILED ERP VERSION)
// ==========================================

const ItemLedgerReport = ({ products, onBack, initialProductId }: { products: Product[], onBack: () => void, initialProductId?: string }) => {
  const [selectedProductId, setSelectedAccountId] = useState<string>(initialProductId || '');
  const [fromDate, setFromDate] = useState('2025-01-01'); // Expanded range for historical data
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);
  const [ledgerData, setLedgerData] = useState<any[]>([]);
  const [generated, setGenerated] = useState(false);

  const [openingQty, setOpeningQty] = useState(0);
  const [openingValue, setOpeningValue] = useState(0);
  const [openingRate, setOpeningRate] = useState(0);

  const company = getCompanyProfile();
  const { showNotification } = useNotification();
  const [partners] = useState(getPartners());

  useEffect(() => {
    if (initialProductId) {
      handleGenerate();
    }
  }, [initialProductId]);

  const getPartnerName = (id?: string) => {
    if (!id) return '-';
    const p = partners.find(x => x.id === id);
    return p ? p.name : 'Unknown';
  };

  const getTransactionType = (desc: string, txId: string) => {
    const id = txId.toUpperCase();
    if (id.startsWith('INV')) return 'SALE';
    if (id.startsWith('PUR')) return 'PURCHASE';
    if (id.startsWith('CLM')) return 'CLAIM';
    if (id.startsWith('RCV')) return 'RECEIVED';
    if (id.startsWith('RET')) return 'RETURN';
    if (desc.toLowerCase().includes('opening')) return 'OPENING';
    return 'ADJUST';
  };

  const handleGenerate = () => {
    if (!selectedProductId) {
      showNotification("Please select an item first", 'ERROR');
      return;
    }

    // Get ALL entries for this product to calculate running weighted average from start
    const allEntries = (window as any).getLedgerEntries()
      .filter((e: any) => e.productId === selectedProductId && e.accountId === '1300'); // Only Inventory Account

    const fromTime = new Date(fromDate).getTime();
    const toTime = new Date(toDate).getTime();

    // Sort by date then by ID (for stable sort if dates are same)
    allEntries.sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let rQty = 0;
    let rVal = 0;
    let rRate = 0;

    let opQty = 0;
    let opVal = 0;
    let opRate = 0;

    const filtered: any[] = [];

    allEntries.forEach((entry: any) => {
      const entryTime = new Date(entry.date).getTime();
      const qty = entry.quantity || 0;

      const isIn = entry.debit > 0;
      const isOut = entry.credit > 0;
      const amount = isIn ? entry.debit : (isOut ? entry.credit : 0);
      const txRate = qty > 0 ? amount / qty : 0;

      const oldRate = rRate;

      if (isIn) {
        rQty += qty;
        rVal += amount;
        rRate = rQty > 0 ? rVal / rQty : 0;
      } else if (isOut) {
        rQty -= qty;
        // In most ERPs, inventory is issued at the CURRENT average rate
        // The ledger entry 'amount' (credit) should ideally match (qty * oldRate)
        rVal -= amount;
        rRate = rQty > 0 ? rVal / rQty : oldRate;
      }

      if (entryTime < fromTime) {
        opQty = rQty;
        opVal = rVal;
        opRate = rRate;
      } else if (entryTime >= fromTime && entryTime <= toTime) {
        filtered.push({
          ...entry,
          type: getTransactionType(entry.description, entry.transactionId),
          entityName: getPartnerName(entry.entityId),
          txRate,
          oldRate,
          actualRate: rRate,
          inQty: isIn ? qty : 0,
          inAmount: isIn ? amount : 0,
          outQty: isOut ? qty : 0,
          outAmount: isOut ? amount : 0,
          balQty: rQty,
          balVal: rVal
        });
      }
    });

    setOpeningQty(opQty);
    setOpeningValue(opVal);
    setOpeningRate(opRate);
    setLedgerData(filtered);
    setGenerated(true);
  };

  const selectedProduct = products.find(p => p.id === selectedProductId);

  return (
    <div className="flex flex-col h-full bg-slate-50/50">
      <div className="p-4 mb-4 bg-white border border-slate-200 rounded-xl shadow-sm no-print flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center space-x-4 w-full md:w-auto">
          <button onClick={onBack} className="text-slate-400 hover:text-slate-600 p-2 rounded-full hover:bg-slate-100 transition-all">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 className="text-lg font-bold text-slate-800">ERP Detailed Ledger</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Item Transaction History</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
          <select
            className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 min-w-[240px] h-10"
            value={selectedProductId}
            onChange={e => { setSelectedAccountId(e.target.value); setGenerated(false); }}
          >
            <option value="">-- Select Product --</option>
            {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
          </select>
          <div className="flex items-center bg-white border border-slate-300 rounded-lg px-2 h-10">
            <span className="text-[10px] font-bold text-slate-400 uppercase px-2">From</span>
            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="text-sm font-medium outline-none bg-transparent h-full" />
          </div>
          <div className="flex items-center bg-white border border-slate-300 rounded-lg px-2 h-10">
            <span className="text-[10px] font-bold text-slate-400 uppercase px-2">To</span>
            <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="text-sm font-medium outline-none bg-transparent h-full" />
          </div>

          <button onClick={handleGenerate} className="bg-indigo-600 hover:bg-indigo-700 text-white w-10 h-10 flex items-center justify-center rounded-lg shadow-md transition-all active:scale-95">
            <Search size={20} />
          </button>
          {generated && (
            <button onClick={() => window.print()} className="bg-slate-800 hover:bg-slate-900 text-white w-10 h-10 flex items-center justify-center rounded-lg shadow-md transition-all active:scale-95">
              <Printer size={20} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {!generated ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-50 py-20">
            <div className="bg-white p-8 rounded-full shadow-inner mb-4">
              <Package size={64} className="text-slate-200" />
            </div>
            <p className="text-lg font-bold">Select an item and date range to view detailed ledger</p>
            <p className="text-sm">Comprehensive tracking of stock movements and rates</p>
          </div>
        ) : (
          <div className="bg-white max-w-[1600px] mx-auto shadow-2xl border border-slate-200 print:shadow-none print:border-none print:w-full min-h-[1000px] relative pb-20 mb-10 flex flex-col rounded-2xl overflow-hidden">
            <div className="p-10 pb-6 border-b border-slate-100 bg-slate-50/50">
              <div className="flex justify-between items-start">
                <div className="w-1/2">
                  <img src={company.logoUrl || "/logo.png"} alt="Logo" className="h-16 mb-4 object-contain" onError={(e: any) => e.target.style.display = 'none'} />
                  <h1 className="text-2xl font-black text-slate-900 tracking-tighter">{company.name}</h1>
                  <div className="text-sm text-slate-500 mt-2 whitespace-pre-line leading-relaxed">{company.address}</div>
                  <div className="text-sm text-slate-500 mt-1 font-medium">Phone: {company.phone}</div>
                </div>
                <div className="text-right w-1/2">
                  <h2 className="text-4xl font-black text-slate-800 uppercase tracking-tighter opacity-90">Item Detailed Ledger</h2>
                  <p className="text-slate-400 font-bold text-xs mt-1 uppercase tracking-widest">WAC Inventory Valuation Method</p>

                  <div className="mt-8 flex flex-col items-end">
                    <div className="bg-white p-5 rounded-2xl border-2 border-indigo-100 text-left w-full max-w-md shadow-lg shadow-indigo-500/5">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-1">Product Description</div>
                          <div className="font-extrabold text-slate-800 text-xl leading-none">{selectedProduct?.name}</div>
                        </div>
                        <div className="bg-indigo-50 px-3 py-1 rounded-full text-indigo-600 font-mono text-xs font-bold border border-indigo-100">
                          {selectedProduct?.sku}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-4 border-t border-slate-50 pt-3 mt-1">
                        <div>
                          <div className="text-[9px] font-bold text-slate-400 uppercase">Brand</div>
                          <div className="text-sm font-bold text-slate-700">{selectedProduct?.brand}</div>
                        </div>
                        <div>
                          <div className="text-[9px] font-bold text-slate-400 uppercase">Unit</div>
                          <div className="text-sm font-bold text-slate-700 uppercase">{selectedProduct?.unit}</div>
                        </div>
                        <div>
                          <div className="text-[9px] font-bold text-slate-400 uppercase">Curr. Rate</div>
                          <div className="text-sm font-bold text-indigo-600">Rs. {selectedProduct?.purchasePrice.toLocaleString()}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex justify-between items-center bg-slate-900 text-white px-8 py-4 rounded-xl print:bg-slate-100 print:text-slate-900 print:border print:border-slate-300 shadow-xl shadow-slate-900/20">
                <div className="flex items-center space-x-3">
                  <Calculator size={18} className="text-indigo-400" />
                  <span className="text-xs font-bold uppercase tracking-widest opacity-80">Report Generation Period</span>
                </div>
                <span className="font-mono font-bold text-base flex items-center">
                  {new Date(fromDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  <ArrowLeft size={14} className="mx-4 opacity-30 rotate-180" />
                  {new Date(toDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>
            </div>

            <div className="p-8 pt-4 flex-1 overflow-x-auto">
              <table className="w-full text-[11px] border-collapse min-w-[1200px]">
                <thead>
                  <tr className="bg-slate-100 border-b-2 border-slate-800 text-slate-600 font-bold uppercase tracking-tight">
                    <th className="py-4 px-3 text-left w-24">Date</th>
                    <th className="py-4 px-3 text-center w-20">Type</th>
                    <th className="py-4 px-3 text-left w-40">Entity / Particulars</th>
                    <th className="py-4 px-3 text-left">Description</th>
                    <th className="py-4 px-3 text-right w-24 bg-slate-200/50">Tx Rate</th>
                    <th className="py-4 px-3 text-right w-24">Old Rate</th>

                    <th className="py-4 px-3 text-center border-l-2 border-white w-28 bg-emerald-100/50 text-emerald-900">Rec. Qty</th>
                    <th className="py-4 px-3 text-right w-32 bg-emerald-100/50 text-emerald-900">Rec. Amount</th>

                    <th className="py-4 px-3 text-center border-l-2 border-white w-28 bg-rose-100/50 text-rose-900">Iss. Qty</th>
                    <th className="py-4 px-3 text-right w-32 bg-rose-100/50 text-rose-900">Iss. Amount</th>

                    <th className="py-4 px-3 text-right w-24 bg-indigo-50 text-indigo-900 border-l-2 border-indigo-100 font-black">Actual Rate</th>
                    <th className="py-4 px-3 text-center w-24 bg-slate-200 text-slate-900 border-l-2 border-white font-black">Bal. Qty</th>
                    <th className="py-4 px-3 text-right w-32 bg-slate-200 text-slate-900 font-black">Bal. Value</th>
                  </tr>
                </thead>
                <tbody className="text-slate-700">
                  {/* Opening Balance Row */}
                  <tr className="border-b-2 border-slate-200 bg-amber-50/40">
                    <td className="py-4 px-3 text-slate-400 font-mono font-bold italic">Brought Fwd</td>
                    <td className="py-4 px-3 text-center"><span className="bg-amber-200 text-amber-800 px-2 py-0.5 rounded-full text-[9px] font-black">OPENING</span></td>
                    <td className="py-4 px-3 text-slate-500 font-bold italic">Opening Stock Balance</td>
                    <td className="py-4 px-3 text-slate-400 italic">Pre-period accumulated total</td>
                    <td className="bg-slate-50/50"></td>
                    <td className="py-4 px-3 text-right font-mono text-slate-400">-</td>

                    <td className="bg-emerald-50/20"></td><td className="bg-emerald-50/20"></td>
                    <td className="bg-rose-50/20"></td><td className="bg-rose-50/20"></td>

                    <td className="py-4 px-3 text-right font-bold font-mono bg-indigo-50/50 text-indigo-600 border-l-2 border-indigo-100">{openingRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-4 px-3 text-center font-black font-mono bg-slate-100 border-l-2 border-white text-base">{openingQty}</td>
                    <td className="py-4 px-3 text-right font-black font-mono bg-slate-100 text-base">{openingValue.toLocaleString()}</td>
                  </tr>

                  {ledgerData.length === 0 ? (
                    <tr><td colSpan={13} className="py-20 text-center text-slate-300 italic text-lg font-light">No movements recorded during this period.</td></tr>
                  ) : (
                    ledgerData.map((entry, idx) => {
                      return (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-blue-50/40 transition-colors group">
                          <td className="py-4 px-3 font-mono text-slate-500 font-medium">{new Date(entry.date).toLocaleDateString()}</td>
                          <td className="py-4 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded-md text-[9px] font-black tracking-tighter ${entry.type === 'SALE' ? 'bg-blue-100 text-blue-700' :
                              entry.type === 'PURCHASE' ? 'bg-emerald-100 text-emerald-700' :
                                entry.type === 'CLAIM' ? 'bg-orange-100 text-orange-700' :
                                  entry.type === 'RECEIVED' ? 'bg-purple-100 text-purple-700' :
                                    'bg-slate-100 text-slate-600'
                              }`}>
                              {entry.type}
                            </span>
                          </td>
                          <td className="py-4 px-3 font-extrabold text-slate-800 truncate max-w-[160px]" title={entry.entityName}>{entry.entityName}</td>
                          <td className="py-4 px-3 text-slate-500 font-medium truncate max-w-[220px]" title={entry.description}>{entry.description}</td>
                          <td className="py-4 px-3 text-right font-mono font-bold text-slate-900 bg-slate-50/50">{entry.txRate > 0 ? entry.txRate.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}</td>
                          <td className="py-4 px-3 text-right font-mono text-slate-400">{entry.oldRate > 0 ? entry.oldRate.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}</td>

                          {/* RECEIVE */}
                          <td className="py-4 px-3 text-center font-mono font-black text-emerald-700 bg-emerald-50/30 border-l-2 border-white">
                            {entry.inQty > 0 ? entry.inQty : <span className="text-slate-200">0</span>}
                          </td>
                          <td className="py-4 px-3 text-right font-mono font-bold text-emerald-700 bg-emerald-50/30">
                            {entry.inAmount > 0 ? entry.inAmount.toLocaleString() : <span className="text-slate-200">0</span>}
                          </td>

                          {/* ISSUE */}
                          <td className="py-4 px-3 text-center font-mono font-black text-rose-700 bg-rose-50/30 border-l-2 border-white">
                            {entry.outQty > 0 ? entry.outQty : <span className="text-slate-200">0</span>}
                          </td>
                          <td className="py-4 px-3 text-right font-mono font-bold text-rose-700 bg-rose-50/30">
                            {entry.outAmount > 0 ? entry.outAmount.toLocaleString() : <span className="text-slate-200">0</span>}
                          </td>

                          {/* VALUATION RATES & BALANCES */}
                          <td className="py-4 px-3 text-right font-mono font-black text-indigo-700 bg-indigo-50 border-l-2 border-indigo-100">
                            {entry.actualRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-3 text-center font-mono font-black text-slate-900 bg-slate-100 border-l-2 border-white text-sm">
                            {entry.balQty}
                          </td>
                          <td className="py-4 px-3 text-right font-mono font-black text-slate-900 bg-slate-100 text-sm">
                            {entry.balVal.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                <tfoot className="sticky bottom-0 z-10">
                  <tr className="bg-slate-900 text-white shadow-[0_-10px_30px_rgba(0,0,0,0.2)] border-t-4 border-indigo-500">
                    <td colSpan={11} className="py-6 px-8 text-right font-black uppercase tracking-widest text-slate-400 text-sm">Summary Closing Balance</td>
                    <td className="py-6 px-3 text-center font-black font-mono text-2xl bg-slate-800 text-indigo-400 border-l-2 border-slate-700">
                      {(ledgerData.length > 0 ? ledgerData[ledgerData.length - 1].balQty : openingQty).toLocaleString()}
                    </td>
                    <td className="py-6 px-6 text-right font-black font-mono text-2xl bg-slate-800 text-white">
                      Rs. {(ledgerData.length > 0 ? ledgerData[ledgerData.length - 1].balVal : openingValue).toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="p-8 border-t border-slate-100 text-center bg-slate-50 flex justify-between items-center">
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">System Generated Detailed Inventory Report</div>
              <div className="flex space-x-4 text-[9px] font-black uppercase text-slate-300">
                <span>Valuation: Weighted Average Cost</span>
                <span>Security: Internal Only</span>
                <span>Page 1 of 1</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Inventory;
