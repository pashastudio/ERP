import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  getProducts, getBrands, createProduct, updateProduct, deleteProduct, 
  getCompanyProfile, deleteBrand, createBrand, getStockLedger, getStockMovements, deleteProductForce, getPartners, getLedgerEntries 
} from '../services/erpService';
import { ItemSearchSelect, GenericSearchSelect } from '../components/SearchableSelects';
import { Product, Brand, StockMovement } from '../types';
import { read, utils, writeFile } from 'xlsx';
import { useNotification } from '../contexts/NotificationContext';
import { 
  Plus, ArrowLeft, Trash2, Search, Printer, FileText, ChevronDown, ChevronUp, Filter, 
  Package, Database, Calculator, ShoppingCart, AlertTriangle, Download, Upload, 
  Edit2, Save, Tag, Layers, X 
} from 'lucide-react';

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
  }, [initialTab, initialFilter]);

  useEffect(() => {
    const handleSyncRefresh = () => setProducts(getProducts());
    window.addEventListener('erp-data-updated', handleSyncRefresh);
    return () => window.removeEventListener('erp-data-updated', handleSyncRefresh);
  }, []);

  useEffect(() => {
    const interceptor = () => {
      if (view === 'FORM' || view === 'PRICE_FORM') {
        setIsDirty(false);
        setView('LIST');
        return true;
      }
      return false;
    };
    (window as any).__erp_back_interceptor = interceptor;
    return () => {
      if ((window as any).__erp_back_interceptor === interceptor) {
        (window as any).__erp_back_interceptor = undefined;
      }
    };
  }, [view, setIsDirty]);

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
              className="flex-1 border border-slate-300 rounded-3xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Panasonic"
              onKeyDown={e => e.key === 'Enter' && handleAdd()}
            />
            <button
              onClick={handleAdd}
              className="erp-button erp-button-primary px-6 py-2.5 active:scale-95"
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

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const company = getCompanyProfile();
    
    // Header
    doc.setFontSize(22);
    doc.setTextColor(40);
    doc.text(company.name, 20, 20);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("Inventory Status Report / Stock Valuation", 20, 27);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth - 20, 20, { align: 'right' });

    // Summary
    doc.setFontSize(10);
    doc.setTextColor(50);
    doc.text(`Total Items: ${filtered.length}`, 20, 35);
    doc.text(`Total Value (Cost): Rs. ${totalCostValue.toLocaleString()}`, 20, 40);
    doc.text(`Total Value (Retail): Rs. ${totalSalesValue.toLocaleString()}`, 20, 45);

    const tableData = filtered.map(item => [
      item.sku,
      item.name,
      item.brand,
      item.purchasePrice.toLocaleString(),
      item.salesPrice.toLocaleString(),
      item.stockQuantity.toString(),
      (item.stockQuantity * item.purchasePrice).toLocaleString()
    ]);

    autoTable(doc, {
      startY: 55,
      head: [['Code', 'Item Name', 'Brand', 'Cost', 'Sale', 'Stock', 'Value']],
      body: tableData,
      headStyles: { fillColor: [145, 70, 255] }
    });

    doc.save(`${company.name.replace(/\s+/g, '_')}_Inventory_Report.pdf`);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50 p-2 md:p-0">

      {/* Controls Header (No Print) */}
      <div className="p-4 mb-4 bg-white border border-slate-200 rounded-xl shadow-sm no-print flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
           {/* MOBILE BACK BUTTON */}
           <button 
             onClick={onBack}
             className="md:hidden w-10 h-10 flex items-center justify-center bg-slate-100 rounded-xl text-slate-600 active:scale-95 transition-all"
           >
             <ArrowLeft size={20} strokeWidth={3} />
           </button>

          <div className="flex items-center space-x-4">
            <button onClick={onBack} className="hidden md:block text-slate-400 hover:text-slate-600">
              <ArrowLeft size={20} strokeWidth={2.5} />
            </button>
            <h2 className="text-lg font-bold text-slate-800 uppercase tracking-tight">Stock Report</h2>
          </div>
        </div>
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
            <input
              type="text"
              placeholder="Search Items..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-3xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <label className="flex items-center space-x-2 cursor-pointer select-none bg-slate-100 px-3 py-2 rounded-3xl hover:bg-slate-200 transition-colors">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={e => setAvailableOnly(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <span className="text-sm font-bold text-slate-700">Available Stock Only</span>
          </label>

          <div className="flex items-center space-x-2 bg-slate-100 px-3 py-2 rounded-3xl transition-colors">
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
              <div className="w-48 ml-2 h-9">
                <GenericSearchSelect
                  options={brands.map(b => ({ id: b.name, name: b.name }))}
                  value={selectedCompany}
                  onChange={val => setSelectedCompany(val)}
                  placeholder="Select Company"
                />
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <button 
              onClick={handleDownloadPDF} 
              className="bg-emerald-100 hover:bg-emerald-200 text-emerald-700 h-10 px-4 rounded-full text-sm font-bold shadow-sm flex items-center transition-all active:scale-95 border border-emerald-200"
            >
              <Download size={16} className="mr-2" /> Save PDF
            </button>
            <button 
              onClick={() => window.print()} 
              className="bg-purple-100 hover:bg-purple-200 text-[#9146ff] h-10 px-4 rounded-full text-sm font-bold shadow-sm flex items-center transition-all active:scale-95 border border-purple-200"
            >
              <Printer size={16} className="mr-2" /> Print Report
            </button>
          </div>
        </div>
      </div>

      {/* Report Content */}
      <div className="flex-1 overflow-auto p-2 md:p-0">
        <div className="bg-white max-w-5xl mx-auto shadow-lg border border-slate-200 print:shadow-none print:border-none print:w-full min-h-screen md:min-h-[800px] relative flex flex-col rounded-2xl md:rounded-none overflow-hidden">

          {/* Report Header */}
          <div className="p-4 md:p-8 pb-4 border-b border-slate-100">
            <div className="flex flex-col md:flex-row justify-between items-start gap-4">
              <div>
                <img
                  src={company.logoUrl || "/logo.png"}
                  alt="Logo"
                  className="h-8 md:h-12 mb-2 object-contain"
                  onError={(e: any) => e.target.style.display = 'none'}
                />
                <h1 className="text-base md:text-xl font-bold text-slate-900">{company.name}</h1>
                <div className="text-[10px] text-slate-500">{company.address}</div>
              </div>
              <div className="text-left md:text-right">
                <h2 className="text-lg md:text-2xl font-bold text-slate-800 uppercase tracking-wide">Stock Valuation</h2>
                <p className="text-slate-400 text-[10px] font-bold mt-1 uppercase">Generated: {new Date().toLocaleDateString()}</p>
              </div>
            </div>

            {/* Summary Analytics Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-4 mt-8">
              <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 shadow-xl">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-lg bg-indigo-500 flex items-center justify-center text-white">
                    <Package size={14} />
                  </div>
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Total SKU</span>
                </div>
                <div className="text-xl font-black text-white">{filtered.length}</div>
              </div>

              <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100 shadow-sm">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-lg bg-emerald-500 flex items-center justify-center text-white">
                    <Database size={14} />
                  </div>
                  <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest">Total Units</span>
                </div>
                <div className="text-xl font-black text-slate-800">{totalStock}</div>
              </div>

              <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100 shadow-sm">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-lg bg-indigo-500 flex items-center justify-center text-white">
                    <Calculator size={14} />
                  </div>
                  <span className="text-[9px] font-black text-indigo-600 uppercase tracking-widest">Cost Value</span>
                </div>
                <div className="text-xl font-black text-slate-800">{totalCostValue.toLocaleString()}</div>
              </div>

              <div className="bg-[#9146ff]/5 p-4 rounded-2xl border border-[#9146ff]/10 shadow-sm">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-lg bg-[#9146ff] flex items-center justify-center text-white">
                    <ShoppingCart size={14} />
                  </div>
                  <span className="text-[9px] font-black text-[#9146ff] uppercase tracking-widest">Sales Value</span>
                </div>
                <div className="text-xl font-black text-slate-800">{totalSalesValue.toLocaleString()}</div>
              </div>
            </div>
          </div>

          {/* Desktop Table - Hidden on Mobile for best UX */}
          <div className="hidden md:block flex-1 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 font-black uppercase text-[10px] tracking-widest">
                  <th className="py-4 px-6 text-left">Code</th>
                  <th className="py-4 px-6 text-left">Product / Brand</th>
                  <th className="py-4 px-6 text-right">Cost Price</th>
                  <th className="py-4 px-6 text-right">Sale Price</th>
                  <th className="py-4 px-6 text-center">In-Stock</th>
                  <th className="py-4 px-6 text-right bg-black/20 text-indigo-400">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors border-b border-slate-50">
                    <td className="py-3 px-6 font-mono font-black text-indigo-600">{item.sku}</td>
                    <td className="py-3 px-6">
                      <div className="font-bold text-slate-800">{item.name}</div>
                      <div className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{item.brand || 'No Brand'}</div>
                    </td>
                    <td className="py-3 px-6 text-right font-mono text-slate-500">{item.purchasePrice.toLocaleString()}</td>
                    <td className="py-3 px-6 text-right font-mono text-slate-500">{item.salesPrice.toLocaleString()}</td>
                    <td className="py-3 px-6 text-center">
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-black ${item.stockQuantity > 0 ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-rose-50 text-rose-600 border border-rose-100'}`}>
                        {item.stockQuantity}
                      </span>
                    </td>
                    <td className="py-3 px-6 text-right font-black text-slate-900 font-mono bg-slate-50">
                      Rs. {(item.stockQuantity * item.purchasePrice).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Status Cards - Optimizing for 'small space' */}
          <div className="md:hidden flex-1 overflow-y-auto bg-slate-50/30 p-3 space-y-3">
             {filtered.map(item => (
                <div key={item.id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 relative">
                   <div className="flex justify-between items-start mb-2">
                       <div>
                          <p className="text-[9px] font-black text-indigo-500 uppercase mb-0.5 leading-none">{item.sku}</p>
                          <h4 className="text-[13px] font-black text-slate-800 leading-tight">{item.name}</h4>
                          <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase leading-none">{item.brand}</p>
                       </div>
                       <div className={`px-2 py-1 rounded-lg text-[10px] font-black ${item.stockQuantity > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                          {item.stockQuantity} UNITS
                       </div>
                   </div>
                   
                   <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-50 pt-3">
                      <div>
                         <span className="block text-[8px] font-black text-slate-400 uppercase tracking-tighter mb-0.5">Asset Value (Cost)</span>
                         <span className="text-xs font-black text-slate-700 font-mono">{(item.stockQuantity * item.purchasePrice).toLocaleString()}</span>
                      </div>
                      <div className="text-right border-l border-slate-100 pl-3">
                         <span className="block text-[8px] font-black text-[#9146ff] uppercase tracking-tighter mb-0.5">Retail Potential</span>
                         <span className="text-xs font-black text-[#9146ff] font-mono">{(item.stockQuantity * item.salesPrice).toLocaleString()}</span>
                      </div>
                   </div>
                </div>
             ))}
          </div>

          {/* Report Footer Summary */}
          <div className="bg-slate-900 text-white p-4 md:p-6 mt-auto">
             <div className="flex justify-between items-center">
                <div className="hidden md:block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Inventory Cumulative Totals</div>
                <div className="flex gap-4 md:gap-12 w-full md:w-auto justify-between md:justify-end">
                   <div className="text-right">
                      <div className="text-[8px] md:text-[10px] font-black text-slate-500 uppercase">Stock Count</div>
                      <div className="text-sm md:text-xl font-black">{totalStock} Units</div>
                   </div>
                   <div className="text-right">
                      <div className="text-[8px] md:text-[10px] font-black text-primary uppercase">Valuation (Cost)</div>
                      <div className="text-sm md:text-xl font-black text-primary">{totalCostValue.toLocaleString()}</div>
                   </div>
                </div>
             </div>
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
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW' | 'OUT' | 'NEGATIVE'>('ALL');

  const toggleExpand = (id: string) => {
    const next = new Set(expandedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedIds(next);
  };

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
    
    // 2. Stock Filter
    if (stockFilter === 'LOW' && p.stockQuantity > 10) return false;
    if (stockFilter === 'OUT' && p.stockQuantity !== 0) return false;
    if (stockFilter === 'NEGATIVE' && p.stockQuantity >= 0) return false;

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
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-3xl shadow-sm animate-in slide-in-from-top duration-300 no-print">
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
              className="bg-red-600 text-white px-4 py-1.5 rounded-2xl text-xs font-bold hover:bg-red-700 transition-colors shadow-sm"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-white border border-slate-200 rounded-2xl p-3 md:p-8 no-print gap-4 shadow-sm mb-4">
        <div className="flex items-center space-x-3 w-full md:w-auto">
          {/* MOBILE BACK BUTTON */}
          <button 
            onClick={() => (window as any).navigateTo('DASHBOARD')}
            className="md:hidden w-10 h-10 flex items-center justify-center bg-slate-100 rounded-xl text-slate-600 active:scale-95 transition-all"
          >
            <ArrowLeft size={20} strokeWidth={3} />
          </button>

          <div className="bg-slate-900 p-2 rounded-xl text-[#9146ff] shrink-0">
            <Package size={20} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base md:text-3xl font-black text-slate-800 tracking-tight leading-none uppercase truncate">Warehouse</h2>
          </div>

          <div className="ml-auto flex md:hidden items-center gap-2">
            <button
               onClick={onCreateClick}
               className="h-10 w-10 flex items-center justify-center bg-[#9146ff] text-white rounded-xl shadow-lg active:scale-90"
            >
               <Plus size={22} strokeWidth={3} />
            </button>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center justify-start md:justify-end gap-2 w-full lg:w-auto overflow-x-auto no-scrollbar pb-1">
           <div className="flex bg-slate-100 p-1 rounded-xl">
             <button onClick={handleDownloadTemplate} className="h-8 px-3 text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 text-slate-600 hover:text-slate-900">
               <Download size={14} /> Template
             </button>
             <label className="h-8 px-3 text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 cursor-pointer text-slate-600 hover:text-slate-900">
               <Upload size={14} /> Upload
               <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleFileUpload} />
             </label>
             <button onClick={onPriceFormClick} className="h-8 px-3 text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 text-slate-600 hover:text-slate-900 border-l border-slate-200">
               <Calculator size={14} /> Matrix
             </button>
           </div>
           
           <button onClick={() => window.print()} className="hidden md:flex h-9 w-9 items-center justify-center bg-white border border-slate-200 rounded-full text-slate-400 hover:text-indigo-600 shadow-sm">
             <Printer size={16} />
           </button>
           
           <button
             onClick={onCreateClick}
             className="hidden md:flex h-9 px-6 bg-[#9146ff] text-white rounded-full text-xs font-black uppercase tracking-widest shadow-xl shadow-[#9146ff]/20 active:scale-95 items-center gap-2"
           >
             <Plus size={18} strokeWidth={3} />
             <span>New Product</span>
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
              className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-3xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
             <div className="relative group">
               <select 
                 className="h-9 pl-10 pr-8 bg-white border border-slate-200 rounded-full text-[10px] font-black uppercase tracking-widest text-slate-600 focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer shadow-sm hover:bg-slate-50 transition-all font-mono py-0 leading-tight"
                 value={stockFilter}
                 onChange={(e) => setStockFilter(e.target.value as any)}
               >
                 <option value="ALL">All Products</option>
                 <option value="LOW">Low Stock</option>
                 <option value="OUT">Out of Stock</option>
                 <option value="NEGATIVE">Negative Stock</option>
               </select>
               <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-indigo-500" size={14} />
               <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" size={12} />
             </div>
          </div>
        </div>

        {/* Desktop Table - Hidden on Mobile */}
        <div className="hidden md:block erp-table-wrapper flex-1 custom-scrollbar">
          <table className="erp-table min-w-full">
            <thead>
              <tr className="text-[7px] md:text-xs">
                <th className="px-1 md:px-6">Code</th>
                <th className="px-1 md:px-6">Name</th>
                <th className="px-1 md:px-6 hidden sm:table-cell">Brand</th>
                <th className="px-1 md:px-6 text-right">Cost</th>
                <th className="px-1 md:px-6 text-right">Sale</th>
                <th className="px-1 md:px-6 text-center">Stock</th>
                <th className="px-2 md:px-6 text-center no-print min-w-[100px] md:min-w-0">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors group border-b border-slate-100 text-[8px] md:text-sm">
                  <td className="px-1 md:px-6 py-2 md:py-4 font-mono font-bold text-indigo-600 truncate max-w-[40px] md:max-w-none" data-label="Code">{p.sku}</td>
                  <td className="px-1 md:px-6 py-2 md:py-4 font-medium text-gray-800" data-label="Item">
                    <div className="truncate max-w-[100px] md:max-w-none">{p.name}</div>
                    <div className="text-[7px] text-gray-400 sm:hidden">{p.brand}</div>
                  </td>
                  <td className="px-1 md:px-6 py-2 md:py-4 text-gray-600 hidden sm:table-cell" data-label="Brand">{p.brand || '-'}</td>
                  <td className="px-1 md:px-6 py-2 md:py-4 text-right font-mono text-slate-500" data-label="Cost">{p.purchasePrice.toLocaleString()}</td>
                  <td className="px-1 md:px-6 py-2 md:py-4 text-right font-medium text-gray-900" data-label="Sale">{p.salesPrice.toLocaleString()}</td>
                  <td className="px-1 md:px-6 py-2 md:py-4 text-center" data-label="Stock">
                    <span className={`px-1 py-0.5 rounded-full text-[7px] md:text-xs font-bold ${p.stockQuantity < 10 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                      {p.stockQuantity}
                    </span>
                  </td>
                  <td className="px-2 md:px-6 py-4 md:py-4 text-center no-print">
                    <div className="flex flex-row md:justify-center items-center gap-1 w-full justify-end">
                      <button 
                        onClick={() => onEditClick(p)} 
                        className="p-2 text-gray-400 hover:text-indigo-600 rounded-full hover:bg-indigo-50 transition-all active:scale-95"
                        title="Edit Item"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button 
                        onClick={() => onDeleteClick(p.id)} 
                        className="p-2 text-gray-400 hover:text-red-600 rounded-full hover:bg-red-50 transition-all active:scale-95"
                        title="Delete Item"
                      >
                        <Trash2 size={14} />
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

        {/* Mobile Product Cards - Premium & Compact for small spaces */}
        <div className="md:hidden flex-1 overflow-y-auto bg-slate-50/50 p-2 space-y-2">
          {filtered.length === 0 ? (
            <div className="py-20 text-center text-slate-400 italic">No products found.</div>
          ) : (
            filtered.map((p) => (
              <div key={p.id} className="bg-white rounded-xl p-2.5 shadow-sm border border-slate-200 active:bg-slate-50 transition-colors flex items-center gap-3">
                {/* Compact Info Section */}
                <div className="w-9 h-9 rounded-lg bg-slate-900 flex items-center justify-center text-[#9146ff] shrink-0 shadow-sm">
                  <Package size={14} />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start mb-0.5 gap-2">
                    <span className="text-[10px] font-black text-indigo-600 uppercase tracking-tighter truncate shrink-0">{p.sku}</span>
                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md shrink-0 ${p.stockQuantity <= 10 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                      STK: {p.stockQuantity}
                    </span>
                  </div>
                  <div className="text-[13px] font-bold text-slate-800 line-clamp-2 leading-tight">{p.name}</div>
                  <div className="flex items-center gap-3 mt-1">
                     <div className="flex flex-col">
                       <span className="text-[6px] font-black text-slate-400 uppercase leading-none">Cost</span>
                       <span className="text-[10px] font-bold text-slate-600">{p.purchasePrice.toLocaleString()}</span>
                     </div>
                     <div className="flex flex-col">
                       <span className="text-[6px] font-black text-[#9146ff] uppercase leading-none">Retail</span>
                       <span className="text-[10px] font-black text-[#9146ff]">{p.salesPrice.toLocaleString()}</span>
                     </div>
                  </div>
                </div>

                {/* Vertical Actions to save mobile width */}
                <div className="flex flex-col gap-1 border-l border-slate-100 pl-2">
                   <button 
                     onClick={() => onEditClick(p)}
                     className="w-8 h-8 flex items-center justify-center bg-indigo-50 text-indigo-600 rounded-lg active:scale-90"
                   >
                     <Edit2 size={12} />
                   </button>
                   <button 
                     onClick={() => onDeleteClick(p.id)}
                     className="w-8 h-8 flex items-center justify-center bg-rose-50 text-rose-600 rounded-lg active:scale-90"
                   >
                     <Trash2 size={12} />
                   </button>
                </div>
              </div>
            ))
          )}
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

  const [mobileSections, setMobileSections] = useState({
    basic: true,
    pricing: false,
    stock: false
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

      {/* Top Header Bar - Optimized for small space */}
      <div className="bg-sky-50 border-b border-sky-100 px-3 py-2 md:px-6 md:py-4 flex justify-between items-center shadow-sm sticky top-0 z-[50]">
        <div className="flex items-center min-w-0">
          <button onClick={onBack} className="mr-2 md:mr-4 text-slate-500 hover:text-slate-700 shrink-0 p-1.5 bg-white rounded-lg shadow-sm border border-sky-100 active:scale-90">
            <ArrowLeft size={20} />
          </button>
          <div className="truncate">
            <h2 className="text-xs md:text-xl font-black text-slate-800 tracking-tight leading-none uppercase truncate">{initialData ? 'Update Item' : 'Create Item'}</h2>
          </div>
        </div>
        <div className="flex items-center gap-1.5 md:gap-3">
          <button
            onClick={handleSave}
            className="h-9 px-4 bg-[#9146ff] text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-[#9146ff]/20 active:scale-95 flex items-center gap-1.5"
          >
            <Save size={14} />
            {initialData ? 'Update' : 'Create'}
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

          <div className="p-4 md:p-8 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            
            {/* SECTION 1: BASIC INFO */}
            <div className="bg-slate-50/50 md:bg-transparent p-4 md:p-0 rounded-2xl md:rounded-none">
              <button 
                onClick={() => setMobileSections(prev => ({ ...prev, basic: !prev.basic }))}
                className="w-full flex md:hidden items-center justify-between mb-4"
              >
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>
                  <span className="text-xs font-black text-slate-800 uppercase tracking-widest">Primary Identity</span>
                </div>
                <ChevronDown size={18} className={`text-slate-400 transition-transform ${mobileSections.basic ? 'rotate-180' : ''}`} />
              </button>
              
              <div className={`space-y-6 ${mobileSections.basic ? 'block' : 'hidden md:block'}`}>
                <div className="group">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                    Item Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={e => handleChange('sku', e.target.value)}
                    className="erp-input text-sm font-medium"
                    placeholder="BAT-001"
                    autoFocus={!initialData}
                  />
                </div>

                <div className="group">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                    Item Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={e => handleChange('name', e.target.value)}
                    className="erp-input text-sm font-medium"
                    placeholder="N100 Plus"
                  />
                </div>

                <div className="group">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 group-focus-within:text-indigo-600 transition-colors">
                    Company (Brand) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <select
                      value={form.brand}
                      onChange={e => handleChange('brand', e.target.value)}
                      className="w-full border border-gray-300 rounded-3xl px-3 py-2.5 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all appearance-none"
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
                </div>
              </div>
            </div>

            {/* SECTION 2: PRICING & CLASSIFICATION */}
            <div className="bg-slate-50/50 md:bg-transparent p-4 md:p-0 rounded-2xl md:rounded-none">
              <button 
                onClick={() => setMobileSections(prev => ({ ...prev, pricing: !prev.pricing }))}
                className="w-full flex md:hidden items-center justify-between mb-4"
              >
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                  <span className="text-xs font-black text-slate-800 uppercase tracking-widest">Financial & Spec</span>
                </div>
                <ChevronDown size={18} className={`text-slate-400 transition-transform ${mobileSections.pricing ? 'rotate-180' : ''}`} />
              </button>

              <div className={`space-y-6 ${mobileSections.pricing ? 'block' : 'hidden md:block'}`}>
                <div className="grid grid-cols-2 gap-4">
                  <div className="group">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Sale Price *</label>
                    <div className="currency-input-container">
                      <span className="currency-symbol"></span>
                      <input
                        type="number"
                        min="0"
                        value={form.salesPrice}
                        onChange={e => handleChange('salesPrice', parseFloat(e.target.value))}
                        onFocus={(e) => e.target.select()}
                        className="erp-input erp-input-with-symbol font-bold text-xs"
                      />
                    </div>
                  </div>
                  <div className="group">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Purch. Price *</label>
                    <div className="currency-input-container">
                      <span className="currency-symbol"></span>
                      <input
                        type="number"
                        min="0"
                        value={form.purchasePrice}
                        onChange={e => handleChange('purchasePrice', parseFloat(e.target.value))}
                        onFocus={(e) => e.target.select()}
                        className="erp-input erp-input-with-symbol font-bold text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="group">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Category</label>
                  <div className="relative">
                    <select
                      value={form.category}
                      onChange={e => handleChange('category', e.target.value)}
                      className="erp-input text-sm bg-white appearance-none"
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

                <div className="grid grid-cols-2 gap-4">
                  <div className="group">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Series</label>
                    <input
                      type="text"
                      value={form.series}
                      onChange={e => handleChange('series', e.target.value)}
                      className="erp-input text-sm font-medium"
                      placeholder="NS40"
                    />
                  </div>
                  <div className="group">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Plates</label>
                    <input
                      type="number"
                      value={form.plates}
                      onChange={e => handleChange('plates', e.target.value)}
                      className="erp-input text-sm"
                      placeholder="17"
                    />
                  </div>
                </div>

                <div className="group">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 tracking-tightest">Min Fix Price (Optional)</label>
                  <div className="currency-input-container">
                    <span className="currency-symbol"></span>
                    <input
                      type="number"
                      min="0"
                      value={form.fixPrice}
                      onChange={e => handleChange('fixPrice', parseFloat(e.target.value))}
                      onFocus={(e) => e.target.select()}
                      className="erp-input erp-input-with-symbol font-bold"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 3: STOCK & LOGISTICS */}
            <div className="bg-slate-50/50 md:bg-transparent p-4 md:p-0 rounded-2xl md:rounded-none">
              <button 
                onClick={() => setMobileSections(prev => ({ ...prev, stock: !prev.stock }))}
                className="w-full flex md:hidden items-center justify-between mb-4"
              >
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-500"></div>
                  <span className="text-xs font-black text-slate-800 uppercase tracking-widest">Stock & Logistics</span>
                </div>
                <ChevronDown size={18} className={`text-slate-400 transition-transform ${mobileSections.stock ? 'rotate-180' : ''}`} />
              </button>

              <div className={`space-y-6 ${mobileSections.stock ? 'block' : 'hidden md:block'}`}>
                <div className="group">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 tracking-tightest">Retail Price (Market Base)</label>
                    <div className="currency-input-container">
                      <span className="currency-symbol"></span>
                      <input
                        type="number"
                        min="0"
                        value={form.retailPrice}
                        onChange={e => handleChange('retailPrice', parseFloat(e.target.value))}
                        onFocus={(e) => e.target.select()}
                        className="erp-input erp-input-with-symbol font-bold"
                      />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="group">
                      <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Unit</label>
                      <select
                        value={form.unit}
                        onChange={e => handleChange('unit', e.target.value)}
                        className="erp-input text-sm bg-white"
                      >
                        <option value="pcs">Pcs</option>
                        <option value="kg">Kg</option>
                        <option value="box">Box</option>
                      </select>
                    </div>
                    <div className="group">
                      <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Weight (KG)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={form.weight}
                        onChange={e => handleChange('weight', parseFloat(e.target.value))}
                        className="erp-input text-sm"
                        placeholder="0.0"
                      />
                    </div>
                </div>

                <div className="flex space-x-4">
                  <div className="group w-1/2">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">GST %</label>
                    <input
                      type="number"
                      value={form.taxRate}
                      onChange={e => handleChange('taxRate', parseFloat(e.target.value))}
                      className="erp-input text-sm font-bold"
                    />
                  </div>
                  <div className="group w-1/2">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Add. Tax %</label>
                    <input
                      type="number"
                      value={form.saleTaxPercent}
                      onChange={e => handleChange('saleTaxPercent', parseFloat(e.target.value))}
                      className="erp-input text-sm font-bold"
                    />
                  </div>
                </div>

                <div className="pt-4 mt-auto">
                  <div className="bg-blue-50 border border-blue-100 rounded-[1.5rem] p-4">
                    <div className="flex justify-between items-center">
                      <div>
                        <h4 className="text-blue-800 font-bold text-[10px] uppercase">Active Quantity</h4>
                        <p className="text-[9px] text-blue-500 font-medium">Opening Stock Bal.</p>
                      </div>
                      <input
                        type="number"
                        value={form.stockQuantity}
                        onChange={e => handleChange('stockQuantity', parseFloat(e.target.value))}
                        className="w-20 text-right bg-white border border-blue-200 rounded-xl px-2 py-1.5 text-xs font-black text-blue-700 shadow-sm"
                        onFocus={(e) => e.target.select()}
                      />
                    </div>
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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6 mb-6 no-print">
         <div className="flex items-center space-x-3">
            <button onClick={onBack} className="p-2 text-slate-400 hover:text-primary hover:bg-primary/5 rounded-xl transition-all bg-white border border-slate-100 shadow-sm">
               <ArrowLeft size={20} />
            </button>
            <div>
               <h2 className="text-lg md:text-3xl font-black text-slate-800 uppercase tracking-tight leading-none mb-1">Price Matrix</h2>
               <p className="text-slate-500 text-[8px] md:text-sm font-bold uppercase tracking-wider leading-none">Global valuation control</p>
            </div>
         </div>
         <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            <div className="flex items-center space-x-2 bg-slate-100 p-1.5 rounded-[1rem] shadow-inner ring-1 ring-slate-200 shrink-0">
               <div className="flex items-center space-x-2 pl-2 border-r border-slate-200 pr-2">
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest flex items-center">
                     <Filter size={12} className="mr-1" /> Seg.
                  </span>
                  <select
                    className="bg-white border-0 rounded-lg py-1 px-2 text-[10px] font-black text-slate-700 focus:ring-1 focus:ring-primary outline-none shadow-sm cursor-pointer"
                    value={selectedBrand}
                    onChange={e => setSelectedBrand(e.target.value)}
                  >
                    {brands.map(b => <option key={b} value={b}>{b}</option>)}
                  </select>
               </div>
  
               <div className="flex items-center space-x-2 px-2">
                  <span className="text-[8px] font-black text-primary uppercase tracking-widest flex items-center">
                     <Tag size={12} className="mr-1" /> Adj.
                  </span>
                  <div className="relative">
                    <input
                      type="number"
                      value={globalDiscount}
                      onChange={e => setGlobalDiscount(Number(e.target.value))}
                      className="w-14 pl-2 pr-5 py-1 text-center font-black text-primary bg-white border border-primary/20 rounded-lg focus:ring-1 focus:ring-primary outline-none shadow-sm text-[10px]"
                    />
                    <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[8px] font-black text-primary/40">%</span>
                  </div>
               </div>
            </div>
  
            <button onClick={() => window.print()} className="md:flex hidden erp-button erp-button-outline px-4 py-2 text-[10px] font-black uppercase tracking-widest shadow-sm">
               <Printer size={14} className="mr-2" /> Print Sheet
            </button>
         </div>
      </div>

      <div className="flex-1 overflow-auto p-0 no-print">
        <div className="erp-card bg-white rounded-[2rem] border-slate-200 overflow-hidden flex flex-col h-full shadow-2xl shadow-slate-200/50">
 
          <div className="bg-slate-900 px-4 md:px-8 py-3 md:py-4 flex flex-col md:flex-row items-center justify-between gap-3 text-[9px] md:text-[10px] text-slate-400 font-extrabold uppercase tracking-[0.1em] md:tracking-[0.2em]">
            <div className="flex items-center text-center md:text-left">
              <span className="text-primary mr-2 md:mr-3 flex items-center shrink-0"><Calculator size={12} className="mr-1.5 md:mr-2" /> Algo:</span>
              <span className="opacity-80 truncate">
                <span className="hidden md:inline">(Retail + (Retail × GST%)) - (Retail × Adj%) = </span>
                <span className="text-white ml-1">Terminal Price</span>
              </span>
            </div>
            <div className="flex items-center space-x-4 md:space-x-6 shrink-0 border-t border-white/5 pt-2 md:pt-0 md:border-t-0 w-full md:w-auto justify-center">
              <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-primary mr-2 shadow-[0_0_8px_rgba(201,176,240,0.6)]"></div> Variable</span>
              <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-slate-600 mr-2"></div> Reference</span>
            </div>
          </div>
 
          <div className="hidden md:block erp-table-wrapper flex-1 overflow-auto custom-scrollbar border-0 rounded-0">
            <table className="erp-table border-separate border-spacing-0 w-full min-w-[600px]">
              <thead className="sticky top-0 z-20 transition-all bg-white shadow-sm">
                <tr>
                   <th className="w-16 px-2 text-center text-[9px]">SKU</th>
                   <th className="w-48 px-2 text-[9px]">Item</th>
                   <th className="text-right w-24 px-2 text-[9px] bg-slate-50/10">Base</th>
                   <th className="text-center w-16 px-2 text-[9px]">GST %</th>
                   <th className="text-right w-24 px-2 text-[9px] bg-slate-50/10 border-r border-slate-100">Taxed</th>
                   <th className="text-right w-24 px-2 text-[9px] bg-primary/5 border-l-2 border-primary/20 text-primary">Terminal</th>
                   <th className="text-center w-16 px-2 text-[9px] no-print">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {filteredItems.map((item, idx) => {
                  const priceWithTax = calculatePriceWithTax(item);
                  const final = calculateFinalPrice(item, globalDiscount);

                  return (
                    <tr key={item.id} className="hover:bg-blue-50/20 transition-colors group">
                      <td className="px-2 py-3 font-mono text-gray-500 text-[10px]">{item.sku}</td>
                      <td className="px-2 py-3">
                        <div className="font-semibold text-gray-700 text-[11px] truncate max-w-[150px]">{item.name}</div>
                        <div className="text-[9px] text-gray-400 font-medium uppercase tracking-wide">{item.brand || '-'}</div>
                      </td>

                      <td className="px-2 py-3 text-right">
                          <input
                            type="number"
                            className="w-16 text-right bg-transparent border-b border-gray-200 focus:border-indigo-500 rounded-sm px-1 py-0.5 outline-none font-bold text-gray-800 text-[11px] transition-all"
                            value={item.retailPrice}
                            onChange={e => handleUpdateItem(item.id, 'retailPrice', Number(e.target.value))}
                          />
                      </td>

                      <td className="px-2 py-3 text-right">
                          <input
                            type="number"
                            className="w-12 text-center bg-transparent border-b border-gray-200 focus:border-indigo-500 rounded-sm px-1 py-0.5 outline-none text-gray-600 text-[11px] transition-all"
                            value={item.taxRate}
                            onChange={e => handleUpdateItem(item.id, 'taxRate', Number(e.target.value))}
                          />
                      </td>

                      <td className="px-2 py-3 text-right font-medium text-gray-500 bg-gray-50/30 font-mono text-[11px]">
                        {priceWithTax.toFixed(0)}
                      </td>

                      <td className="px-2 py-3 text-right font-bold text-indigo-700 bg-indigo-50/30 border-l border-indigo-50 font-mono text-[12px]">
                        {final.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </td>

                      <td className="px-2 py-3 text-center no-print">
                        <button
                          onClick={() => setMatrixItem(item)}
                          className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-all"
                          title="View Detailed Matrix"
                        >
                          <FileText size={14} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Pricing Matrix - Card Based for small spaces */}
          <div className="md:hidden flex-1 overflow-y-auto bg-slate-50/80 p-3 space-y-3">
             {filteredItems.map((item) => {
                const priceWithTax = calculatePriceWithTax(item);
                const final = calculateFinalPrice(item, globalDiscount);
                return (
                  <div key={item.id} className="bg-white rounded-[1.5rem] p-4 shadow-md border border-slate-200 active:scale-[0.98] transition-all">
                     {/* Card Header: Product Identifiers & Terminal Price */}
                     <div className="flex flex-row items-start gap-2 mb-3 pb-3 border-b border-slate-100">
                        <div className="flex-1 min-w-0">
                           <div className="text-[10px] font-black text-indigo-500 uppercase tracking-tight mb-0.5 truncate">{item.sku}</div>
                           <div className="text-[13px] font-black text-slate-800 leading-tight line-clamp-2 mb-1">{item.name}</div>
                           <div className="inline-flex px-2 py-0.5 bg-slate-100 rounded-full text-[8px] font-black text-slate-500 uppercase tracking-widest">{item.brand || 'No Brand'}</div>
                        </div>
                        <div className="flex flex-col items-end shrink-0">
                           <div className="text-[8px] font-black text-primary uppercase tracking-widest mb-1">Terminal</div>
                           <div className="text-base font-black text-primary leading-none">{final.toLocaleString()}</div>
                        </div>
                     </div>

                     {/* Core Settings: Base & GST */}
                     <div className="grid grid-cols-2 gap-2.5 mb-3">
                        <div className="bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
                           <label className="text-[8px] font-black text-slate-400 uppercase block mb-1 px-1">Base Price</label>
                           <div className="relative">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[9px] font-bold text-slate-400"></span>
                              <input
                                 type="number"
                                 value={item.retailPrice}
                                 onChange={e => handleUpdateItem(item.id, 'retailPrice', Number(e.target.value))}
                                 onFocus={(e) => e.target.select()}
                                 className="w-full bg-white border border-slate-200 rounded-xl py-2 pl-7 pr-2 text-xs font-black text-slate-800 focus:ring-2 focus:ring-primary outline-none shadow-sm transition-all"
                              />
                           </div>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
                           <label className="text-[8px] font-black text-slate-400 uppercase block mb-1 px-1 text-center">GST %</label>
                           <input
                              type="number"
                              value={item.taxRate}
                              onChange={e => handleUpdateItem(item.id, 'taxRate', Number(e.target.value))}
                              onFocus={(e) => e.target.select()}
                              className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs font-black text-slate-800 focus:ring-2 focus:ring-primary outline-none text-center shadow-sm transition-all"
                           />
                        </div>
                     </div>

                     {/* Footer Stats & Actions */}
                     <div className="flex items-center justify-between mt-1 px-1">
                        <div className="flex flex-col">
                           <span className="text-[8px] font-black text-slate-400 uppercase leading-none mb-1">Taxed Amt</span>
                           <span className="text-[11px] font-black text-slate-600 leading-none">{priceWithTax.toLocaleString()}</span>
                        </div>
                        <button 
                           onClick={() => setMatrixItem(item)}
                           className="flex items-center gap-1.5 bg-slate-900 text-white px-3.5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest active:scale-90 transition-all shadow-premium"
                        >
                           <FileText size={12} /> Matrix
                        </button>
                     </div>
                  </div>
                );
             })}
          </div>
        </div>
      </div>

      {matrixItem && (
        <div className="fixed inset-0 bg-slate-900/80 z-[100] flex items-center justify-center p-4 md:p-8 backdrop-blur-xl animate-in fade-in duration-300 no-print">
          <div className="erp-card bg-white rounded-[3rem] shadow-[0_64px_128px_-16px_rgba(0,0,0,0.5)] w-full max-w-7xl max-h-[92vh] flex flex-col overflow-hidden border-white">
 
            <div className="px-10 py-8 border-b border-slate-100 flex justify-between items-start bg-slate-50/50">
              <div className="flex gap-6">
                <div className="p-5 bg-primary/20 text-primary rounded-[2rem] shadow-premium">
                   <Layers size={32} strokeWidth={2.5} />
                </div>
                <div>
                   <div className="flex items-center space-x-3 mb-1.5">
                     <span className="bg-primary text-white text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-[0.2em] shadow-sm">Matrix Intelligence</span>
                     <h3 className="font-black text-2xl text-slate-900 tracking-tight">{matrixItem.name}</h3>
                   </div>
                   <div className="flex flex-wrap gap-8 text-xs font-black uppercase tracking-widest text-slate-400 mt-4">
                     <div className="flex flex-col gap-1">
                       <span className="text-[9px] opacity-60">Base Retail</span>
                       <span className="text-slate-800 font-mono">{matrixItem.retailPrice?.toLocaleString()}</span>
                     </div>
                     <div className="flex flex-col gap-1 border-l border-slate-200 pl-8">
                       <span className="text-[9px] opacity-60">Tax Config</span>
                       <span className="text-slate-800 font-mono">{matrixItem.taxRate}% GST</span>
                     </div>
                     <div className="flex flex-col gap-1 border-l border-slate-200 pl-8">
                       <span className="text-[9px] opacity-60">Taxed Base</span>
                       <span className="text-primary font-mono text-base">{calculatePriceWithTax(matrixItem).toFixed(2)}</span>
                     </div>
                   </div>
                </div>
              </div>
              <button 
                onClick={() => setMatrixItem(null)} 
                className="p-3 bg-slate-100 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-2xl transition-all shadow-inner active:scale-90"
              >
                <X size={24} strokeWidth={3} />
              </button>
            </div>
 
            <div className="flex-1 overflow-auto p-10 bg-white custom-scrollbar">
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12 gap-4">
                {Array.from({ length: 100 }, (_, i) => i + 1).map(disc => {
                   const price = calculateFinalPrice(matrixItem, disc);
                   return (
                     <div key={disc} className="bg-slate-50/50 border border-slate-100 rounded-2xl p-4 text-center hover:border-primary hover:bg-primary/5 hover:scale-110 transition-all group cursor-pointer shadow-sm">
                       <div className="text-[9px] text-slate-400 font-black uppercase mb-1.5 group-hover:text-primary tracking-tighter">{disc}% ADJ</div>
                       <div className="font-black text-xs text-slate-900 font-mono tracking-tighter">{price.toFixed(2)}</div>
                     </div>
                   )
                })}
              </div>
            </div>
 
            <div className="bg-slate-50 p-6 px-10 border-t border-slate-100 flex justify-end items-center gap-6">
               <div className="mr-auto text-[10px] font-black text-slate-400 uppercase tracking-widest bg-white px-4 py-2 rounded-full border border-slate-100">
                  Ref: {matrixItem.sku} | Generated by Pasha AI Valuation Layer
               </div>
               <button
                 onClick={() => setMatrixItem(null)}
                 className="text-slate-400 hover:text-slate-600 font-black text-[10px] uppercase tracking-widest px-6"
               >
                 Dismiss
               </button>
               <button
                 onClick={() => window.print()}
                 className="erp-button erp-button-primary px-10 py-3.5 shadow-2xl shadow-primary/20 h-auto text-[10px] font-black uppercase tracking-widest"
               >
                 <Printer size={18} className="mr-3" strokeWidth={3} /> Print Valuation Matrix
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
  const [fromDate, setFromDate] = useState('2025-01-01');
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);
  const [ledgerData, setLedgerData] = useState<any[]>([]);
  const [generated, setGenerated] = useState(false);

  const [openingQty, setOpeningQty] = useState(0);
  const [openingValue, setOpeningValue] = useState(0);
  const [openingRate, setOpeningRate] = useState(0);

  const company = getCompanyProfile();
  const { showNotification } = useNotification();

  // Keep refs so the event listener always sees latest values
  const selectedProductIdRef = React.useRef(selectedProductId);
  const fromDateRef = React.useRef(fromDate);
  const toDateRef = React.useRef(toDate);
  const generatedRef = React.useRef(generated);
  useEffect(() => { selectedProductIdRef.current = selectedProductId; }, [selectedProductId]);
  useEffect(() => { fromDateRef.current = fromDate; }, [fromDate]);
  useEffect(() => { toDateRef.current = toDate; }, [toDate]);
  useEffect(() => { generatedRef.current = generated; }, [generated]);

  const getPartnerName = (id?: string) => {
    if (!id) return '-';
    const p = getPartners().find((x: any) => x.id === id);
    return p ? p.name : 'Unknown';
  };

  const getTransactionType = (desc: string, txId: string) => {
    const id = txId.toUpperCase();
    if (id.startsWith('INV')) return 'SALE';
    if (id.startsWith('PUR')) return 'PURCHASE';
    if (id.startsWith('CLM')) return 'CUST CLAIM';
    if (id.startsWith('RCV')) return 'CO RECEIVED';
    if (id.startsWith('COM')) return 'CO CLAIM';
    if (id.startsWith('RET')) return 'RETURN';
    if (desc.toLowerCase().includes('opening')) return 'OPENING';
    return 'ADJUST';
  };

  const runGenerate = React.useCallback((productId: string, from: string, to: string) => {
    if (!productId) return;

    // getLedgerEntries() always returns the LIVE in-memory array – deleted entries are gone
    const allEntries = getLedgerEntries()
      .filter((e: any) => e.productId === productId && e.accountId === '1300');

    const fromTime = new Date(from).getTime();
    const toTime = new Date(to).getTime();

    allEntries.sort((a: any, b: any) => {
      const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });

    let rQty = 0, rVal = 0, rRate = 0;
    let opQty = 0, opVal = 0, opRate = 0;
    const filtered: any[] = [];

    allEntries.forEach((entry: any) => {
      const entryTime = new Date(entry.date).getTime();
      const isIn = entry.debit > 0;
      const isOut = entry.credit > 0;
      const amount = isIn ? entry.debit : (isOut ? entry.credit : 0);

      // Derive quantity: use the stored quantity if present, otherwise derive from rate
      // This handles legacy entries that were saved without a quantity field
      let qty = entry.quantity || 0;
      if (qty === 0 && amount > 0 && rRate > 0) {
        qty = Math.round(amount / rRate); // derive from running avg rate
      }

      const txRate = qty > 0 ? amount / qty : 0;
      const oldRate = rRate;

      if (isIn) {
        rQty += qty; rVal += amount;
        rRate = rQty > 0 ? rVal / rQty : 0;
      } else if (isOut) {
        rQty -= qty; rVal -= amount;
        rRate = rQty > 0 ? rVal / rQty : oldRate;
      }

      if (entryTime < fromTime) {
        opQty = rQty; opVal = rVal; opRate = rRate;
      } else if (entryTime >= fromTime && entryTime <= toTime) {
        filtered.push({
          ...entry,
          type: getTransactionType(entry.description, entry.transactionId),
          entityName: getPartnerName(entry.entityId),
          txRate, oldRate, actualRate: rRate,
          inQty: isIn ? qty : 0, inAmount: isIn ? amount : 0,
          outQty: isOut ? qty : 0, outAmount: isOut ? amount : 0,
          balQty: rQty, balVal: rVal
        });
      }
    });

    setOpeningQty(opQty); setOpeningValue(opVal); setOpeningRate(opRate);
    setLedgerData(filtered);
    setGenerated(true);
  }, []);

  const handleGenerate = () => {
    if (!selectedProductId) {
      showNotification("Please select an item first", 'ERROR');
      return;
    }
    runGenerate(selectedProductId, fromDate, toDate);
  };

  // Auto-refresh whenever ANY ERP data changes (deletions, edits, new records)
  useEffect(() => {
    const handleDataChange = () => {
      if (generatedRef.current && selectedProductIdRef.current) {
        runGenerate(selectedProductIdRef.current, fromDateRef.current, toDateRef.current);
      }
    };
    window.addEventListener('erp-data-updated', handleDataChange);
    return () => window.removeEventListener('erp-data-updated', handleDataChange);
  }, [runGenerate]);

  useEffect(() => {
    if (initialProductId) {
      runGenerate(initialProductId, fromDate, toDate);
    }
  }, [initialProductId]);

  const selectedProduct = products.find(p => p.id === selectedProductId);

  return (
    <div className="flex flex-col h-full bg-slate-50/50">
      <div className="p-4 md:p-6 mb-4 md:mb-8 bg-white border border-slate-200 rounded-3xl md:rounded-[2rem] shadow-premium no-print flex flex-col lg:flex-row justify-between items-center gap-4 md:gap-6">
        <div className="flex items-center space-x-3 md:space-x-6 w-full lg:w-auto">
          {/* MOBILE BACK BUTTON */}
          <button 
            onClick={onBack}
            className="md:hidden w-10 h-10 flex items-center justify-center bg-slate-100 rounded-xl text-slate-600 active:scale-95 transition-all"
          >
            <ArrowLeft size={20} strokeWidth={3} />
          </button>

          <div className="flex items-center space-x-3 md:space-x-6">
            <div className="hidden md:flex p-3 text-slate-400 bg-primary/5 rounded-[1.25rem]">
              <Package size={24} strokeWidth={2.5} />
            </div>
            <div>
              <h2 className="text-lg md:text-2xl font-black text-slate-900 uppercase tracking-tight leading-none">Ledger Analysis</h2>
              <p className="hidden md:block text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1.5">Granular Transaction Flow & Valuation Audit</p>
            </div>
          </div>
        </div>
 
          <div className="flex-1 lg:flex-none">
            <ItemSearchSelect
              products={products}
              value={selectedProductId}
              onChange={val => { setSelectedAccountId(val); setGenerated(false); }}
              placeholder="Search Specification..."
            />
          </div>
 
          <div className="flex items-center bg-slate-50 rounded-2xl px-4 py-1.5 shadow-inner border border-slate-100">
            <div className="flex flex-col items-center border-r border-slate-200 pr-4">
               <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Start</span>
               <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="text-xs font-black text-slate-700 outline-none bg-transparent" />
            </div>
            <div className="flex flex-col items-center pl-4">
               <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">End</span>
               <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="text-xs font-black text-slate-700 outline-none bg-transparent" />
            </div>
          </div>
 
          <button
            onClick={handleGenerate}
            className="erp-button erp-button-primary w-12 h-12 rounded-2xl shadow-xl shadow-primary/20"
            title="Execute Intelligence Query"
          >
            <Search size={20} strokeWidth={3} />
          </button>
          {generated && (
            <button
              onClick={() => window.print()}
              className="erp-button erp-button-outline w-12 h-12 rounded-2xl"
              title="Print Audit Document"
            >
              <Printer size={20} strokeWidth={2.5} />
            </button>
          )}
        </div>
 
      <div className="flex-1 overflow-auto custom-scrollbar">
        {!generated ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-50 py-32">
            <div className="bg-slate-100 p-12 rounded-[3rem] shadow-inner mb-8 transform hover:rotate-12 transition-transform duration-500">
              <Package size={80} className="text-slate-300" strokeWidth={1} />
            </div>
            <p className="text-2xl font-black text-slate-300 uppercase tracking-widest">Awaiting Parameters</p>
            <p className="text-sm font-bold text-slate-400 mt-2 uppercase tracking-tight">Select specification context to initiate audit</p>
          </div>
        ) : (
          <div className="bg-white max-w-7xl mx-auto shadow-2xl rounded-2xl md:rounded-[3rem] border border-slate-200 overflow-hidden print:shadow-none print:border-none print:w-full min-h-screen md:min-h-[1000px] flex flex-col mb-12">
            
            <div className="p-4 md:p-12 border-b border-slate-100 bg-slate-50/30">
               <div className="flex flex-col md:flex-row justify-between items-start gap-6">
                  <div className="flex gap-4 md:gap-6">
                    <img 
                      src={company.logoUrl || "/logo.png"} 
                      alt="Logo" 
                      className="h-12 md:h-20 w-auto object-contain rounded-xl md:rounded-2xl shadow-premium p-2 bg-white"
                      onError={(e: any) => e.target.style.display = 'none'}
                    />
                    <div>
                       <h1 className="text-xl md:text-3xl font-black text-slate-900 tracking-tight">{company.name}</h1>
                       <div className="text-[9px] text-slate-400 font-black uppercase tracking-[0.1em] md:tracking-[0.2em] mt-1 truncate max-w-[200px] md:max-w-none">{company.address}</div>
                       <div className="mt-4 flex gap-2 md:gap-4 text-[8px] md:text-[9px] font-black uppercase">
                          <span className="bg-slate-900 text-white px-2 md:px-3 py-1 rounded-full tracking-widest">Inventory Ledger</span>
                          <span className="bg-primary/20 text-primary px-2 md:px-3 py-1 rounded-full tracking-widest hidden sm:inline">WAC Mode</span>
                       </div>
                    </div>
                  </div>
                  <div className="text-left md:text-right">
                     <div className="text-[9px] font-black text-slate-400 uppercase tracking-[0.1em] md:tracking-[0.3em] mb-1">Fiscal Record Period</div>
                     <div className="text-sm md:text-lg font-black text-slate-800">{new Date(fromDate).toLocaleDateString()} &mdash; {new Date(toDate).toLocaleDateString()}</div>
                     <p className="text-primary text-[9px] font-black uppercase mt-2 tracking-widest">Audit Generated: {new Date().toLocaleDateString()}</p>
                  </div>
               </div>
 
               <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 mt-8 md:mt-12">
                  <div className="bg-white p-3 md:p-5 rounded-2xl md:rounded-3xl border border-slate-100 shadow-sm flex flex-col group hover:border-primary transition-all">
                    <span className="text-[8px] md:text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 md:2 flex justify-between">SKU Identification</span>
                    <span className="text-sm md:text-lg font-black text-slate-800 truncate">{selectedProduct?.sku}</span>
                    <span className="text-[9px] text-slate-500 font-bold mt-1 uppercase tracking-tighter truncate">{selectedProduct?.name}</span>
                  </div>
                  <div className="bg-slate-900 p-3 md:p-5 rounded-2xl md:rounded-3xl shadow-xl flex flex-col">
                    <span className="text-[8px] md:text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 md:2">Opening Qty</span>
                    <span className="text-base md:text-2xl font-black text-white font-mono">{openingQty.toLocaleString()} <span className="text-[10px] font-bold text-slate-500">Units</span></span>
                    <span className="text-[9px] text-primary font-black mt-1 uppercase tracking-wider hidden sm:inline">Historical Basis</span>
                  </div>
                  <div className="bg-white p-3 md:p-5 rounded-2xl md:rounded-3xl border border-slate-100 shadow-sm flex flex-col border-l-4 border-l-primary">
                    <span className="text-[8px] md:text-[9px] font-black text-primary uppercase tracking-widest mb-1.5 md:2">Opening Value</span>
                    <span className="text-base md:text-2xl font-black text-slate-800 font-mono">{openingValue.toLocaleString()}</span>
                    <span className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-wider">@ {openingRate.toFixed(1)} Avg</span>
                  </div>
                  <div className="bg-slate-50 p-3 md:p-5 rounded-2xl md:rounded-3xl flex flex-col border border-slate-200">
                    <span className="text-[8px] md:text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 md:2">Segment</span>
                    <span className="text-sm md:text-lg font-black text-slate-800 uppercase tracking-widest italic truncate">{selectedProduct?.category || 'General'}</span>
                    <span className="text-[9px] text-slate-500 font-bold mt-1 uppercase tracking-widest truncate">{selectedProduct?.brand || 'Unbranded'}</span>
                  </div>
               </div>
            </div>
 
            <div className="flex-1 overflow-x-auto custom-scrollbar no-scroll-mobile">
              <table className="erp-table w-full border-separate border-spacing-0 min-w-full md:min-w-[1200px]">
                <thead className="sticky top-0 z-10 transition-all">
                  <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 font-black uppercase text-[8px] md:text-[9px] tracking-[0.1em] md:tracking-[0.15em]">
                    <th className="py-3 md:py-5 px-3 md:px-6 text-left border-r border-slate-800/50">Date</th>
                    <th className="py-3 md:py-5 px-2 md:px-4 text-center border-r border-slate-800/50">Type</th>
                    <th className="py-3 md:py-5 px-2 md:px-4 text-left border-r border-slate-800/50">Stakeholder</th>
                    <th className="py-3 md:py-5 px-2 md:px-4 text-left border-r border-slate-800/50 min-w-[200px]">Description</th>
                    <th className="py-3 md:py-5 px-2 md:px-4 text-right bg-slate-800/50">Rate</th>
                    <th className="py-3 md:py-5 px-2 md:px-4 text-right border-r border-slate-800/50 hidden lg:table-cell">Hist.</th>
 
                    <th className="py-3 md:py-5 px-2 md:px-4 text-center bg-emerald-900/20 text-emerald-400">IN</th>
                    <th className="py-3 md:py-5 px-2 md:px-4 text-right bg-emerald-900/30 text-emerald-400 border-r border-slate-800/50 hidden md:table-cell">Val IN</th>
 
                    <th className="py-3 md:py-5 px-2 md:px-4 text-center bg-rose-900/20 text-rose-400">OUT</th>
                    <th className="py-3 md:py-5 px-2 md:px-4 text-right bg-rose-900/30 text-rose-400 border-r border-slate-800/50 hidden md:table-cell">Val OUT</th>
 
                    <th className="py-3 md:py-5 px-2 md:px-4 text-right bg-primary/10 text-primary border-l border-primary/20">WAC</th>
                    <th className="py-3 md:py-5 px-2 md:px-4 text-center bg-slate-800 text-white border-l border-slate-700 min-w-[80px]">Closing Qty</th>
                    <th className="py-3 md:py-5 px-3 md:px-6 text-right bg-slate-800 text-white">Closing Value</th>
                  </tr>
                </thead>
                <tbody className="text-[10px] md:text-xs">
                  {/* Opening Balance Row */}
                  <tr className="border-b-2 border-slate-200 bg-amber-50/40">
                    <td className="py-4 md:py-6 px-3 md:px-6 font-mono font-black text-slate-400 italic text-[9px]">Start</td>
                    <td className="py-4 md:py-6 px-2 text-center"><span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full text-[8px] font-black tracking-widest border border-amber-200">OPENING</span></td>
                    <td className="py-4 md:py-6 px-2 md:px-4 text-slate-500 font-black italic text-[10px] uppercase tracking-tighter">Inventory Carry-Forward</td>
                    <td className="py-4 md:py-6 px-4 text-slate-400 italic text-xs hidden md:table-cell">Accumulated historical balance at start of period</td>
                    <td className="bg-slate-50/30"></td>
                    <td className="py-4 md:py-6 px-4 text-right font-mono text-slate-300 font-black hidden lg:table-cell">---</td>
 
                    <td className="bg-emerald-50/30 border-r border-slate-100/50"></td><td className="bg-emerald-50/30 hidden md:table-cell"></td>
                    <td className="bg-rose-50/30 border-r border-slate-100/50"></td><td className="bg-rose-50/30 hidden md:table-cell"></td>
 
                    <td className="py-4 md:py-6 px-2 md:px-4 text-right font-black font-mono bg-primary/5 text-primary border-l border-primary/20">{openingRate.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td>
                    <td className="py-4 md:py-6 px-2 md:px-4 text-center font-black font-mono bg-slate-900 text-white border-l border-slate-700">{openingQty}</td>
                    <td className="py-4 md:py-6 px-3 md:px-6 text-right font-black font-mono bg-slate-900 text-primary/50">{openingValue.toLocaleString()}</td>
                  </tr>
 
                  {ledgerData.length === 0 ? (
                    <tr><td colSpan={13} className="py-20 text-center text-slate-300 font-black uppercase tracking-[0.2em] text-sm opacity-50">Zero Movement</td></tr>
                  ) : (
                    ledgerData.map((entry, idx) => {
                      return (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/80 transition-all group">
                          <td className="py-3 md:py-5 px-3 md:px-6 font-mono text-slate-400 font-bold text-[9px]">{new Date(entry.date).toLocaleDateString(undefined, {month: 'numeric', day: 'numeric'})}</td>
                          <td className="py-3 md:py-5 px-2 text-center">
                            <span className={`px-2 py-0.5 rounded-lg text-[8px] font-black tracking-widest border ${entry.type === 'SALE' ? 'bg-primary/5 text-primary border-primary/20' :
                              entry.type === 'PURCHASE' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                                entry.type === 'CUST CLAIM' ? 'bg-orange-50 text-orange-700 border-orange-100' :
                                  entry.type === 'CO RECEIVED' ? 'bg-purple-50 text-purple-700 border-purple-100' :
                                    entry.type === 'CO CLAIM' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                                      'bg-slate-100 text-slate-600 border-slate-200'
                              }`}>
                              {entry.type}
                            </span>
                          </td>
                          <td className="py-3 md:py-5 px-2 md:px-4 font-black text-slate-800 text-[10px] uppercase tracking-tight truncate max-w-[120px] md:max-w-[200px]" title={entry.entityName}>{entry.entityName}</td>
                          <td className="py-3 md:py-5 px-2 md:px-4 text-slate-500 font-medium text-[11px] leading-relaxed" title={entry.description}>{entry.description}</td>
                          <td className="py-3 md:py-5 px-2 md:px-4 text-right font-mono font-black text-slate-900 bg-slate-50/50">{entry.txRate > 0 ? entry.txRate.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '-'}</td>
                          <td className="py-3 md:py-5 px-4 text-right font-mono text-slate-400 font-bold hidden lg:table-cell">{entry.oldRate > 0 ? entry.oldRate.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '-'}</td>
 
                          {/* RECEIVE */}
                          <td className="py-3 md:py-5 px-2 md:px-4 text-center font-mono font-black text-emerald-600 bg-emerald-50/20">
                            {entry.inQty > 0 ? entry.inQty : '0'}
                          </td>
                          <td className="py-3 md:py-5 px-4 text-right font-mono font-black text-emerald-700 bg-emerald-50/30 border-r border-slate-100/50 hidden md:table-cell">
                            {entry.inAmount > 0 ? entry.inAmount.toLocaleString() : '0'}
                          </td>
 
                          {/* ISSUE */}
                          <td className="py-3 md:py-5 px-2 md:px-4 text-center font-mono font-black text-rose-600 bg-rose-50/20">
                            {entry.outQty > 0 ? entry.outQty : '0'}
                          </td>
                          <td className="py-3 md:py-5 px-4 text-right font-mono font-black text-rose-700 bg-rose-50/30 border-r border-slate-100/50 hidden md:table-cell">
                            {entry.outAmount > 0 ? entry.outAmount.toLocaleString() : '0'}
                          </td>
 
                          {/* VALUATION RATES & BALANCES */}
                          <td className="py-3 md:py-5 px-2 md:px-4 text-right font-mono font-black text-primary bg-primary/5 border-l border-primary/10">
                            {entry.actualRate.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                          </td>
                          <td className="py-3 md:py-5 px-2 md:px-4 text-center font-mono font-black text-slate-900 bg-slate-100 border-l border-slate-200">
                            {entry.balQty}
                          </td>
                          <td className="py-3 md:py-5 px-3 md:px-6 text-right font-mono font-black text-slate-900 bg-slate-100">
                            {entry.balVal.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                <tfoot className="sticky bottom-0 z-10 transition-all">
                  <tr className="bg-slate-900 text-white shadow-premium border-t-4 border-primary text-[8px] md:text-sm">
                    <td colSpan={11} className="py-4 md:py-8 px-2 md:px-10 text-right font-black uppercase tracking-widest text-slate-500">Audit Result</td>
                    <td className="py-4 md:py-8 px-2 md:px-4 text-center font-black font-mono md:text-3xl bg-slate-800 text-primary border-l border-slate-700 shadow-inner">
                      {(ledgerData.length > 0 ? ledgerData[ledgerData.length - 1].balQty : openingQty).toLocaleString()}
                    </td>
                    <td className="py-4 md:py-8 px-2 md:px-8 text-right font-black font-mono md:text-3xl bg-slate-800 text-white">
                      <span className="text-[7px] md:text-xs font-black text-slate-500 mr-1 md:mr-2"></span>
                      {(ledgerData.length > 0 ? ledgerData[ledgerData.length - 1].balVal : openingValue).toLocaleString()}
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
