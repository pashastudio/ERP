
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
   Plus, Search, Users, FileText, Trash2, Save, X, Edit2, ChevronDown, Calendar, FileBox, Printer, BarChart3, Filter, ArrowRight, FileCheck, Eye, MessageCircle, AlertTriangle, ShieldAlert, Info, Download, Upload, Home, Settings, ShoppingCart, ArrowLeft
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
   getPartners, getProducts, getBrands, createSalesInvoice, createPurchaseInvoice, getInvoices, getInvoicesPaginated, getInvoiceById, updateSalesInvoice, updatePurchaseInvoice, createPartner, updatePartner, getEntityLedger, getLedgerEntries, getPartnerBalance, getCompanyProfile, createQuotation, updateQuotation, checkEditPermission, deletePartner, deleteInvoice, getSessionUser
} from '../services/erpService';
import { ItemSearchSelect, PartnerSearchSelect } from '../components/SearchableSelects';
import { read, utils, writeFile } from 'xlsx';
import { InvoiceItem, Invoice, BusinessPartner, Product, LedgerEntry } from '../types';
import { useNotification } from '../contexts/NotificationContext';

interface SalesProps {
   type: 'SALES' | 'PURCHASE';
   initialTab?: 'INVOICES' | 'PARTNERS' | 'QUOTATIONS' | 'LEDGER' | 'DAILY_REPORT';
   initialPartnerId?: string | null;
   initialFilter?: string;
   setIsDirty: (dirty: boolean) => void;
}

const Sales: React.FC<SalesProps> = ({ type, initialTab, initialPartnerId, initialFilter, setIsDirty }) => {
   const [activeTab, setActiveTab] = useState<'INVOICES' | 'PARTNERS' | 'QUOTATIONS' | 'LEDGER' | 'DAILY_REPORT'>('INVOICES');
   const [activeFilter, setActiveFilter] = useState<string | undefined>(initialFilter);
   const isSales = type === 'SALES';

   useEffect(() => {
      setActiveFilter(initialFilter);
      if (initialPartnerId) {
         setActiveTab('LEDGER');
      } else if (initialTab) {
         setActiveTab(initialTab);
      } else {
         setActiveTab('INVOICES');
      }
   }, [type, initialTab, initialPartnerId, initialFilter]);

   // Dynamic Title Logic
   let title = '';
   let subtitle = '';

   if (activeTab === 'INVOICES') {
      title = isSales ? 'Scrap Invoices' : 'Scrap Bills';
      subtitle = isSales ? 'Create and manage scrap sale invoices' : 'Record and track scrap purchase bills';
   } else if (activeTab === 'QUOTATIONS') {
      title = 'Sales Quotations';
      subtitle = 'Create non-binding quotes for customers';
   } else if (activeTab === 'PARTNERS') {
      title = isSales ? 'Customer Database' : 'Supplier Database';
      subtitle = isSales ? 'Manage customer details and balances' : 'Manage supplier contact info';
   } else if (activeTab === 'LEDGER') {
      title = isSales ? 'Customer Ledger' : 'Supplier Ledger';
      subtitle = 'View detailed transaction history and statements';
   } else if (activeTab === 'DAILY_REPORT') {
      title = isSales ? 'Daily Scrap Sale Report' : 'Daily Scrap Purchase Report';
      subtitle = 'Track daily invoices and transactions';
   }

   return (
      <div className="h-full flex flex-col space-y-4 md:space-y-6">
         {/* Dynamic Header - Tabs Removed */}
         <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 no-print border-b border-slate-200 pb-4 md:pb-6">
            <div className="flex items-center gap-3 w-full md:w-auto overflow-hidden">
               {/* MOBILE BACK BUTTON */}
               <button 
                  onClick={() => (window as any).navigateTo('DASHBOARD')}
                  className="md:hidden w-10 h-10 flex items-center justify-center bg-white rounded-xl text-slate-600 shadow-sm active:scale-95 transition-all border border-slate-200 shrink-0"
               >
                  <ArrowLeft size={20} strokeWidth={3} />
               </button>

               <div className="truncate">
                  <h2 className="text-lg md:text-3xl font-heading font-extrabold text-slate-800 tracking-tight flex items-center truncate">
                     {title}
                  </h2>
                  <p className="text-slate-500 font-medium text-[9px] md:text-sm mt-0.5 md:mt-1 truncate">
                     {subtitle}
                  </p>
               </div>
            </div>
         </div>

         <div className="flex-1 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {activeTab === 'INVOICES' && <InvoiceManager type={type} initialFilter={activeFilter} setIsDirty={setIsDirty} />}
            {activeTab === 'QUOTATIONS' && isSales && <InvoiceManager type="QUOTATION" initialFilter={activeFilter} setIsDirty={setIsDirty} />}
            {activeTab === 'PARTNERS' && <CustomerMaster type={type} initialFilter={activeFilter} setIsDirty={setIsDirty} />}
            {activeTab === 'LEDGER' && <CustomerLedger type={type} initialPartnerId={initialPartnerId} />}
            {activeTab === 'DAILY_REPORT' && <DailySalesReport type={type} />}
         </div>
      </div>
   );
};

// HELPER: WhatsApp Logic
const openWhatsApp = (phone: string | undefined, message: string, onError: (msg: string) => void) => {
   if (!phone) {
      onError("Phone number not found for this contact.");
      return;
   }

   // Sanitize number: remove spaces, dashes, parentheses
   let sanitizedNumber = phone.replace(/\D/g, '');

   // Basic check for length
   if (sanitizedNumber.length < 10) {
      onError("Invalid phone number format. Please check the customer details.");
      return;
   }

   // If number starts with '0', assume local format and replace with '92' (Example for PK, can be generic)
   if (sanitizedNumber.startsWith('0')) {
      sanitizedNumber = sanitizedNumber.substring(1);
      sanitizedNumber = '92' + sanitizedNumber;
   }

   const url = `https://wa.me/${sanitizedNumber}?text=${encodeURIComponent(message)}`;
   window.open(url, '_blank');
};

// HELPER: PDF Generation Logic
const generateInvoicePDF = (invoice: Invoice, company: any, action: 'download' | 'print' = 'download') => {
   const doc = new jsPDF();
   const pageWidth = doc.internal.pageSize.getWidth();
   const docTitle = invoice.type === 'QUOTATION' ? 'SALES QUOTATION' : (invoice.type === 'SALES' ? 'SCRAP INVOICE' : 'SCRAP BILL');

   // ... (rest of the PDF generation code is same until save)
   // 1. Company Header
   doc.setFontSize(20);
   doc.setTextColor(40);
   doc.setFont("helvetica", "bold");
   doc.text(company.name, 20, 20);

   doc.setFontSize(10);
   doc.setFont("helvetica", "normal");
   doc.setTextColor(100);
   const addressLines = doc.splitTextToSize(company.address, 100);
   doc.text(addressLines, 20, 28);
   doc.text(`Phone: ${company.phone}`, 20, 28 + (addressLines.length * 5));

   // 2. Document Info
   doc.setFontSize(24);
   doc.setFont("helvetica", "bold");
   doc.setTextColor(20, 80, 200); // Blue
   doc.text(docTitle, pageWidth - 20, 25, { align: 'right' });

   doc.setFontSize(12);
   doc.setTextColor(100);
   doc.text(`#${invoice.invoiceNo}`, pageWidth - 20, 35, { align: 'right' });
   doc.text(`Date: ${invoice.date}`, pageWidth - 20, 42, { align: 'right' });

   // 3. Bill To
   doc.setFillColor(245, 247, 250);
   doc.rect(20, 60, 80, 30, 'F');
   doc.setFontSize(10);
   doc.setFont("helvetica", "bold");
   doc.setTextColor(100);
   doc.text("SCRAP BUYER", 25, 67);
   doc.setFontSize(12);
   doc.setTextColor(40);
   doc.text(invoice.partnerName || 'N/A', 25, 75);

   // 4. Table
   const tableData = invoice.items.map((item, index) => [
      index + 1,
      item.productName ? `${item.productName} (${item.scrapType === 'REPAIR' ? 'Repair' : 'Genuine'})` : '-',
      (item.quantity || 0).toFixed(2) + ' KG',
      (item.rate || 0).toLocaleString(),
      item.total?.toLocaleString() || '0'
   ]);

   autoTable(doc, {
      startY: 100,
      head: [['#', 'Scrap Item', 'QTY (KG)', 'Rate/KG', 'Total (Rs.)']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
         0: { cellWidth: 10 },
         1: { cellWidth: 'auto' },
         2: { cellWidth: 30, halign: 'right' },
         3: { cellWidth: 30, halign: 'right' },
         4: { cellWidth: 40, halign: 'right' },
      }
   });

   // 5. Totals
   const finalY = (doc as any).lastAutoTable.finalY + 10;
   doc.setFontSize(12);
   doc.setFont("helvetica", "bold");
   doc.text(`Grand Total: Rs. ${invoice.grandTotal.toLocaleString()}`, pageWidth - 20, finalY, { align: 'right' });

   // 6. Footer
   doc.setFontSize(10);
   doc.setFont("helvetica", "italic");
   doc.setTextColor(150);
   doc.text("Generated by SCRAP ERP", pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });

   if (action === 'print') {
      doc.autoPrint();
      const hiddFrame = document.createElement('iframe');
      hiddFrame.style.position = 'fixed';
      hiddFrame.style.width = '1px';
      hiddFrame.style.height = '1px';
      hiddFrame.style.opacity = '0.01';
      const blob = doc.output('bloburl');
      hiddFrame.src = blob as unknown as string;
      document.body.appendChild(hiddFrame);
   } else {
      const safeName = (invoice.partnerName || 'Customer').replace(/[^a-z0-9]/gi, '_');
      doc.save(`${safeName}_${docTitle}_${invoice.invoiceNo}.pdf`);
   }
};

// --- SHARED FORM COMPONENT ---
const PartnerForm = ({ type, editId, onCancel, onSuccess, setIsDirty }: any) => {
   const isCustomer = type === 'CUSTOMER';
   const [form, setForm] = useState<Partial<BusinessPartner>>({
      name: '', ownerName: '', phone: '', city: '', area: '', address: '', type: type, openingBalance: 0
   });
   const { showNotification } = useNotification();

   const currentUser = getSessionUser();
   const isAdmin = currentUser?.role === 'ADMIN';
   const isOpeningBalanceDisabled = !!editId && !isAdmin;

   useEffect(() => {
      if (editId) {
         const p = getPartners().find(x => x.id === editId);
         if (p) setForm(p);
      }
   }, [editId]);

   const updateField = (field: keyof BusinessPartner, value: any) => {
      setForm(prev => ({ ...prev, [field]: value }));
      setIsDirty(true);
   };

   const handleSave = async () => {
      if (!form.name) return showNotification('Name is required', 'ERROR');
      try {
         if (editId) await updatePartner({ ...form, id: editId } as BusinessPartner);
         else await createPartner(form as any);
         showNotification('Saved Successfully', 'SUCCESS');
         setIsDirty(false);
         onSuccess();
      } catch (e: any) {
         showNotification(e.message, 'ERROR');
      }
   };

   return (
      <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-8 w-full max-w-4xl mx-auto">
         <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center">
            {editId ? 'Edit' : 'Add New'} {isCustomer ? 'Customer' : 'Supplier'}
         </h3>

         <div className="space-y-4">
            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">{isCustomer ? 'Business Name' : 'Supplier Name'}</label>
               <input type="text" value={form.name} onChange={e => updateField('name', e.target.value)} className="w-full border border-slate-300 rounded-lg p-3 font-bold text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none" placeholder={`Enter ${isCustomer ? 'Business' : 'Supplier'} Name`} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Owner Name</label>
                  <input type="text" value={form.ownerName} onChange={e => updateField('ownerName', e.target.value)} className="w-full border border-slate-300 rounded-lg p-3 outline-none" placeholder="Owner Name" />
               </div>
               <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Phone Number</label>
                  <input type="text" value={form.phone} onChange={e => updateField('phone', e.target.value)} className="w-full border border-slate-300 rounded-lg p-3 outline-none" placeholder="0300-1234567" />
               </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">City</label>
                  <input type="text" value={form.city} onChange={e => updateField('city', e.target.value)} className="w-full border border-slate-300 rounded-lg p-3 outline-none" placeholder="Lahore" />
               </div>
               <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Area</label>
                  <input type="text" value={form.area} onChange={e => updateField('area', e.target.value)} className="w-full border border-slate-300 rounded-lg p-3 outline-none" placeholder="Model Town" />
               </div>
            </div>

            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Address</label>
               <input type="text" value={form.address} onChange={e => updateField('address', e.target.value)} className="w-full border border-slate-300 rounded-lg p-3 outline-none" placeholder="Full Address" />
            </div>

            <div className="pt-6 mt-6 border-t-2 border-slate-100">
               <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                     <div className="w-1.5 h-6 bg-blue-600 rounded-full"></div>
                     <label className="text-sm font-bold text-slate-800 uppercase tracking-wide">Initial Opening Balance</label>
                  </div>
                  {isOpeningBalanceDisabled && (
                     <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded font-bold uppercase border border-slate-200">Locked</span>
                  )}
               </div>
               <div className="relative">
                  <input
                     type="number"
                     value={form.openingBalance}
                     onChange={e => {
                        const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                        updateField('openingBalance', val);
                     }}
                     disabled={isOpeningBalanceDisabled}
                     className={`w-full border-2 rounded-xl p-4 pl-12 font-mono text-lg font-bold outline-none transition-all ${isOpeningBalanceDisabled
                        ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                        : 'border-blue-100 bg-blue-50/30 text-blue-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500'
                        }`}
                     placeholder="0.00"
                  />
                  <span className={`absolute left-4 top-1/2 -translate-y-1/2 font-bold text-lg ${isOpeningBalanceDisabled ? 'text-slate-300' : 'text-blue-400'}`}></span>
               </div>
               <p className="text-xs text-slate-500 mt-2 flex items-center gap-1">
                  <Info size={14} className="text-blue-500" />
                  {isCustomer ? "Positive: Customer owes you (Debit). Negative: You owe customer (Credit)." : "Positive: You owe supplier (Credit). Negative: Supplier owes you (Debit)."}
               </p>
            </div>
         </div>

         <div className="flex flex-wrap justify-end gap-2 md:gap-3 mt-8">
            <button onClick={() => { setIsDirty(false); onCancel(); }} className="erp-button erp-button-outline px-4 md:px-6 py-2 md:py-2.5 text-xs md:text-sm">Cancel</button>
            <button onClick={handleSave} className="erp-button erp-button-primary px-6 md:px-10 py-2.5 md:py-3 text-xs md:text-sm active:scale-95">Save {isCustomer ? 'Customer' : 'Supplier'}</button>
         </div>
      </div>
   );
};

// ==========================================
// 2️⃣ CUSTOMER / SUPPLIER MASTER
// ==========================================

const CustomerMaster = ({ type, initialFilter, setIsDirty }: { type: 'SALES' | 'PURCHASE', initialFilter?: string, setIsDirty: (dirty: boolean) => void }) => {
   const isSales = type === 'SALES';
   const partnerType = isSales ? 'CUSTOMER' : 'SUPPLIER';

   const { showNotification } = useNotification();
   const [partners, setPartners] = useState(getPartners(partnerType));
   const [view, setView] = useState<'LIST' | 'FORM'>('LIST');
   const [editingId, setEditingId] = useState<string | null>(null);
   const [searchTerm, setSearchTerm] = useState('');
   const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

   useEffect(() => {
      const interceptor = () => {
         if (view === 'FORM') {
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

   const toggleExpand = (id: string) => {
      const next = new Set(expandedIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setExpandedIds(next);
   };

   const handleSuccess = () => {
      setPartners(getPartners(partnerType));
      setView('LIST');
      setEditingId(null);
      setIsDirty(false);
   };

   const handleCreate = () => {
      setEditingId(null);
      setView('FORM');
   };

   const handleEdit = (id: string) => {
      setEditingId(id);
      setView('FORM');
   };

   const handleDelete = async (id: string) => {
      if (!window.confirm("Are you sure you want to delete this partner? This action cannot be undone.")) return;
      try {
         await deletePartner(id);
         showNotification("Partner deleted successfully", 'SUCCESS');
         setPartners(getPartners(partnerType));
      } catch (err: any) {
         console.error("Deletion Error:", err);
         showNotification(err.message || "Failed to delete partner", 'ERROR');
      }
   };

   const handleDownloadTemplate = () => {
      const headers = [isSales ? "Business Name" : "Supplier Name", "Owner Name", "Phone", "City", "Area", "Address", "Opening Balance"];
      const ws = utils.aoa_to_sheet([headers]);
      const wb = utils.book_new();
      utils.book_append_sheet(wb, ws, "Template");
      writeFile(wb, `${isSales ? 'Customer' : 'Supplier'}_Upload_Template.xlsx`);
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

         for (const row of rows) {
            if (!row[0]) continue;

            const partnerData: Partial<BusinessPartner> = {
               name: row[0],
               ownerName: row[1] || '',
               phone: row[2] || '',
               city: row[3] || '',
               area: row[4] || '',
               address: row[5] || '',
               openingBalance: row[6] ? Number(row[6]) : 0,
               type: partnerType as any,
               status: 'ACTIVE'
            };

            const existing = partners.find(p => p.name.toLowerCase() === partnerData.name!.toLowerCase());

            if (existing) {
               await updatePartner({ ...existing, ...partnerData } as BusinessPartner);
               updatedCount++;
            } else {
               await createPartner(partnerData as any);
               createdCount++;
            }
         }

         showNotification(`Processed: ${createdCount} Created, ${updatedCount} Updated`, 'SUCCESS');
         setPartners(getPartners(partnerType));
      } catch (err: any) {
         showNotification("Error processing file: " + err.message, 'ERROR');
      }
      e.target.value = '';
   };

   useEffect(() => {
      setPartners(getPartners(partnerType));
      setView('LIST');
      setEditingId(null);
      setSearchTerm('');
      setIsDirty(false);
   }, [type, initialFilter]);

   const filteredPartners = partners.filter(p => {
      // 1. Smart Filters
      if (initialFilter === 'INACTIVE' && p.status !== 'INACTIVE') return false;
      if (initialFilter === 'DUPLICATES') {
         const dups = partners.filter(x => x.name.toLowerCase().trim() === p.name.toLowerCase().trim());
         if (dups.length <= 1) return false;
      }

      const term = searchTerm.toLowerCase();
      return (
         p.name.toLowerCase().includes(term) ||
         (p.ownerName && p.ownerName.toLowerCase().includes(term)) ||
         (p.phone && p.phone.includes(term)) ||
         (p.city && p.city.toLowerCase().includes(term))
      );
   });

   return view === 'LIST' ? (
      // ... existing list code ...
      <div className="space-y-4">
         <div className="flex flex-col md:flex-row md:items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm no-print gap-4">
            <div className="relative w-full md:w-72">
               <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
               <input
                  type="text"
                  placeholder={`Search ${isSales ? 'Customers' : 'Suppliers'}...`}
                  className="w-full pl-10 pr-4 py-2 border-none bg-slate-100 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
               />
            </div>
            <div className="flex items-center justify-end gap-2 w-full md:w-auto mt-4 md:mt-0">
               <button 
                  onClick={handleDownloadTemplate} 
                  className="h-9 px-3 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 bg-white/40 hover:bg-white/80 backdrop-blur-md border border-slate-200 rounded-xl transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-95 group text-slate-600 hover:text-slate-900 shrink-0"
               >
                  <Download size={14} className="group-hover:translate-y-0.5 transition-transform" />
                  <span className="hidden sm:inline">Template</span>
               </button>
               <label 
                  className="h-9 px-3 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 bg-white/40 hover:bg-white/80 backdrop-blur-md border border-slate-200 rounded-xl transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-95 group cursor-pointer text-slate-600 hover:text-slate-900 shrink-0"
               >
                  <Upload size={14} className="group-hover:translate-y-[-2px] transition-transform" />
                  <span className="hidden sm:inline">Upload</span>
                  <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleFileUpload} />
               </label>
               <button 
                  onClick={handleCreate} 
                  className="h-9 px-5 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 bg-[#9146ff] !text-white rounded-full shadow-lg shadow-[#9146ff]/30 hover:shadow-[#9146ff]/50 hover:-translate-y-0.5 active:scale-95 transition-all group overflow-hidden shrink-0"
               >
                  <Plus size={16} className="group-hover:rotate-90 transition-transform duration-500" />
                  <span>New {isSales ? 'Customer' : 'Supplier'}</span>
                  <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/5 to-white/0 -translate-x-[100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
               </button>
            </div>
         </div>

         {/* Unified Responsive Table (No Drag on Mobile) */}
         <div className="erp-table-wrapper no-scroll-mobile">
            <table className="erp-table min-w-full">
               <thead className="hidden md:table-header-group">
                  <tr>
                     <th>{isSales ? 'Business Name' : 'Supplier Name'}</th>
                     <th>Owner Name</th>
                     <th>Phone</th>
                     <th>City</th>
                     <th className="text-right">Balance</th>
                     <th className="text-center">Action</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                  {filteredPartners.length === 0 ? (
                     <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-400 italic bg-white rounded-xl">No partners found.</td></tr>
                  ) : filteredPartners.map(p => {
                     const bal = getPartnerBalance(p.id);
                     return (
                        <React.Fragment key={p.id}>
                           {/* DESKTOP ROW */}
                           <tr className="hidden md:table-row hover:bg-blue-50/30 transition-colors group">
                              <td className="px-6 py-4 font-bold text-slate-800">{p.name}</td>
                              <td className="px-6 py-4 text-sm text-slate-600">{p.ownerName || '-'}</td>
                              <td className="px-6 py-4 text-sm text-slate-600 font-mono">{p.phone || '-'}</td>
                              <td className="px-6 py-4 text-sm text-slate-600">{p.city || '-'}</td>
                              <td className="px-6 py-4 text-right font-mono font-bold">
                                 <span className={bal > 0 ? 'amount-negative' : bal < 0 ? 'amount-positive' : 'amount-zero'}>
                                    {bal !== 0 ? Math.abs(bal).toLocaleString() : '-'} 
                                    <span className="text-[10px] text-slate-400 font-normal ml-1">{bal > 0 ? 'Dr' : bal < 0 ? 'Cr' : ''}</span>
                                 </span>
                              </td>
                              <td className="px-6 py-4 text-center">
                                 <div className="flex justify-center lg:justify-center space-x-2">
                                    <button onClick={() => handleEdit(p.id)} className="p-2 text-slate-400 hover:text-blue-600 transition-colors hover:bg-blue-50 rounded-lg" title="Edit"><Edit2 size={16} /></button>
                                    <button onClick={() => handleDelete(p.id)} className="p-2 text-slate-400 hover:text-red-600 transition-colors hover:bg-red-50 rounded-lg" title="Delete"><Trash2 size={16} /></button>
                                 </div>
                              </td>
                           </tr>

                           {/* MOBILE ROW (Name Only) */}
                           <tr className="md:hidden hover:bg-slate-50 transition-colors border-b border-slate-100 flex flex-col">
                              <td className="px-5 py-4 w-full">
                                 <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                       <div className={`w-2 h-2 rounded-full ${bal > 0 ? 'bg-amber-400' : bal < 0 ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                                       <span className="font-bold text-slate-800 text-sm tracking-tight">{p.name}</span>
                                    </div>
                                    <button 
                                       onClick={() => toggleExpand(p.id)}
                                       className="w-10 h-10 flex items-center justify-center bg-blue-50 text-blue-600 rounded-2xl active:scale-95 transition-all"
                                    >
                                       <ChevronDown size={18} className={`transition-transform duration-500 ${expandedIds.has(p.id) ? 'rotate-180' : ''}`} />
                                    </button>
                                 </div>
                              </td>
                           </tr>

                           {/* MOBILE EXPANDED CARD */}
                           {expandedIds.has(p.id) && (
                              <tr className="md:hidden bg-blue-50/20 border-b border-blue-50 flex flex-col">
                                 <td className="p-0 w-full">
                                    <div className="px-6 py-6 space-y-5 animate-in slide-in-from-top-4 duration-500">
                                       <div className="grid grid-cols-2 gap-6">
                                          <div>
                                             <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Owner / Contact</div>
                                             <div className="text-xs font-bold text-slate-800 leading-tight">{p.ownerName || 'N/A'}</div>
                                          </div>
                                          <div>
                                             <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Phone Number</div>
                                             <div className="text-xs font-black text-slate-600 font-mono tracking-tighter">{p.phone || 'No Phone'}</div>
                                          </div>
                                          <div>
                                             <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">City & Area</div>
                                             <div className="text-xs font-bold text-slate-600">{p.city || '-'} &bull; {p.area || '-'}</div>
                                          </div>
                                          <div>
                                             <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Ledger Balance</div>
                                             <div className={`text-[13px] font-black ${bal > 0 ? 'text-red-600' : bal < 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                                                {Math.abs(bal).toLocaleString()} 
                                                <span className="text-[9px] font-normal ml-1">{bal > 0 ? 'DEBIT' : bal < 0 ? 'CREDIT' : ''}</span>
                                             </div>
                                          </div>
                                       </div>

                                       <div>
                                          <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Full Address</div>
                                          <div className="text-xs text-slate-500 italic">{p.address || 'Address not provided'}</div>
                                       </div>

                                       <div className="flex justify-end gap-3 pt-5 border-t border-blue-100">
                                          <button onClick={() => handleEdit(p.id)} className="px-6 h-10 flex items-center justify-center bg-blue-600 text-white rounded-full shadow-lg shadow-blue-100 active:scale-90 transition-all font-bold text-xs uppercase tracking-widest">Edit Profile</button>
                                          <button onClick={() => handleDelete(p.id)} className="w-11 h-10 flex items-center justify-center bg-rose-500 text-white rounded-full shadow-lg shadow-rose-100 active:scale-90 transition-all"><Trash2 size={18} /></button>
                                       </div>
                                    </div>
                                 </td>
                              </tr>
                           )}
                        </React.Fragment>
                     );
                  })}
               </tbody>
            </table>
         </div>
         </div>
      ) : (
      <PartnerForm type={partnerType} editId={editingId} onCancel={() => { setIsDirty(false); setView('LIST'); }} onSuccess={handleSuccess} setIsDirty={setIsDirty} />
   );
};


const CustomerLedger = ({ type, initialPartnerId }: { type: 'SALES' | 'PURCHASE', initialPartnerId?: string | null }) => {
   const isSales = type === 'SALES';
   const partnerType = isSales ? 'CUSTOMER' : 'SUPPLIER';

   const [partners] = useState(getPartners(partnerType));
   const [selectedPartner, setSelectedPartner] = useState<string>('ALL');
   const [fromDate, setFromDate] = useState(new Date().toISOString().split('T')[0]);
   const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);
   const [searchTerm, setSearchTerm] = useState('');

   const [ledgerData, setLedgerData] = useState<any[]>([]);
   const [generated, setGenerated] = useState(false);
   const [openingBal, setOpeningBal] = useState(0);

   const { showNotification } = useNotification();
   const company = getCompanyProfile();

   useEffect(() => {
      if (initialPartnerId) {
         setSelectedPartner(initialPartnerId);
         // Auto-generate if partner is passed
         setTimeout(() => handleGenerate(initialPartnerId), 100);
      }
   }, [initialPartnerId]);

   const handleGenerate = (pid = selectedPartner) => {
      if (!pid) {
         showNotification(`Please select a ${isSales ? 'Customer' : 'Supplier'} first`, 'ERROR');
         return;
      }

      setGenerated(true);

      let allEntries: LedgerEntry[] = [];

      if (pid === 'ALL') {
         // Fetch ALL entries for ALL partners of this type
         const partnerIds = partners.map(p => p.id);
         // Filter global ledger entries where entityId matches one of our partners
         // Note: getLedgerEntries() must return the full list.
         const rawEntries = getLedgerEntries();
         allEntries = rawEntries.filter(e => e.entityId && partnerIds.includes(e.entityId));
         // Sort by Date
         allEntries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      } else {
         allEntries = getEntityLedger(pid);
      }

      let op = 0;
      const filtered: LedgerEntry[] = [];

      const fromTime = new Date(fromDate).getTime();
      const toTime = new Date(toDate).getTime();

      allEntries.forEach(entry => {
         const entryTime = new Date(entry.date).getTime();
         const isCustomer = partnerType === 'CUSTOMER';
         // Check if debit/credit logic holds for all. Yes, standard GL logic.
         // For Customer: Debit (Increase) - Credit (Decrease)
         // For Supplier: Credit (Increase) - Debit (Decrease)
         const net = isCustomer ? (entry.debit - entry.credit) : (entry.credit - entry.debit);

         if (entryTime < fromTime) {
            op += net;
         } else if (entryTime >= fromTime && entryTime <= toTime) {
            filtered.push(entry);
         }
      });

      setOpeningBal(op);
      setLedgerData(filtered);
   };

   const handleWhatsAppShare = () => {
      if (selectedPartner === 'ALL') {
         showNotification("Cannot share consolidated report via WhatsApp. Please select a specific partner.", "ERROR");
         return;
      }
      const partner = partners.find(p => p.id === selectedPartner);
      const msg = `Dear ${partner?.name}, please find attached your Statement of Account from ${fromDate} to ${toDate}.`;
      openWhatsApp(partner?.phone, msg, (err) => showNotification(err, 'ERROR'));
   };

   const handleDownloadPDF = () => {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const company = getCompanyProfile();
      const t = isSales ? 'Customer Ledger Statement' : 'Supplier Ledger Statement';
      
      // Header
      doc.setFontSize(22);
      doc.setTextColor(40);
      doc.text(company.name, 20, 20);
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(t, 20, 27);
      doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth - 20, 20, { align: 'right' });

      doc.setFontSize(10);
      doc.setTextColor(50);
      doc.text(`Statement for: ${currentPartnerName}`, 20, 35);
      doc.text(`Period: ${fromDate} to ${toDate}`, 20, 40);

      let rBal = openingBal;
      const tableData = [
         ['Opening Balance', 'B/F', '', openingBal > 0 ? openingBal.toLocaleString() : '-', openingBal < 0 ? Math.abs(openingBal).toLocaleString() : '-', openingBal.toLocaleString()],
         ...ledgerData.map(entry => {
            const n = partnerType === 'CUSTOMER' ? (entry.debit - entry.credit) : (entry.credit - entry.debit);
            rBal += n;
            return [
               new Date(entry.date).toLocaleDateString(),
               entry.description,
               entry.description.includes('Inv#') ? 'INV' : (entry.description.includes('Cash') ? 'CASH' : 'JV'),
               entry.debit > 0 ? entry.debit.toLocaleString() : '-',
               entry.credit > 0 ? entry.credit.toLocaleString() : '-',
               rBal.toLocaleString()
            ];
         })
      ];

      autoTable(doc, {
         startY: 50,
         head: [['Date', 'Description', 'Type', 'Debit', 'Credit', 'Balance']],
         body: tableData,
         headStyles: { fillColor: [145, 70, 255] }
      });

      doc.save(`${company.name.replace(/\s+/g, '_')}_Ledger_${(currentPartnerName || 'All').replace(/\s+/g, '_')}.pdf`);
   };

   let runningBalance = openingBal;
   const currentPartnerName = selectedPartner === 'ALL'
      ? (isSales ? 'All Customers' : 'All Suppliers')
      : partners.find(p => p.id === selectedPartner)?.name;

   return (
      <div className="bg-slate-50/50 rounded-xl shadow-none min-h-[600px] flex flex-col">
         {/* Controls Header */}
         <div className="p-6 mb-6 bg-white border border-slate-200 rounded-xl shadow-sm no-print">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="flex flex-wrap items-end gap-2 w-full">
                  <div className="w-full md:w-56">
                     <label className="text-[10px] font-black text-slate-400 uppercase mb-1.5 block px-1">Source {isSales ? 'Customer' : 'Supplier'}</label>
                     <select
                        className="w-full bg-slate-50 border border-slate-200 rounded-full px-4 py-0 text-xs font-bold outline-none focus:ring-2 focus:ring-primary/20 transition-all appearance-none h-9 leading-tight"
                        value={selectedPartner}
                        onChange={(e) => { setSelectedPartner(e.target.value); setGenerated(false); }}
                     >
                        <option value="ALL">All {isSales ? 'Customers' : 'Suppliers'}</option>
                        {partners.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                     </select>
                  </div>
                  <div>
                     <label className="text-[10px] font-black text-slate-400 uppercase mb-1.5 block px-1">From</label>
                     <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-full px-4 py-2 text-xs font-bold outline-none h-9" />
                  </div>
                  <div>
                     <label className="text-[10px] font-black text-slate-400 uppercase mb-1.5 block px-1">To</label>
                     <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-full px-4 py-2 text-xs font-bold outline-none h-9" />
                  </div>
                  <div className="relative group flex-1 md:flex-none md:w-40">
                     <label className="text-[10px] font-black text-slate-400 uppercase mb-1.5 block px-1">Search</label>
                     <div className="relative">
                        <input
                           type="text"
                           placeholder="Filter..."
                           value={searchTerm}
                           onChange={e => setSearchTerm(e.target.value)}
                           className="bg-slate-50 border border-slate-200 rounded-full pl-9 pr-3 py-2 text-xs font-bold outline-none w-full h-9"
                        />
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                     </div>
                  </div>
                  <button onClick={() => handleGenerate()} className="bg-gradient-to-r from-[#9146ff] to-[#7c3ae2] text-white p-2.5 rounded-full shadow-[0_4px_10px_rgba(145, 70, 255, 0.4)] transition-all transform hover:-translate-y-0.5 active:scale-95">
                     <Search size={20} />
                  </button>
                  {generated && (
                     <div className="flex space-x-2">
                        <button onClick={() => window.print()} className="bg-[#7c3aed] text-white p-2.5 rounded-full shadow-[0_4px_15px_rgba(124,58,237,0.4)] transition-all transform hover:-translate-y-0.5 active:scale-95" title="Print Report">
                           <Printer size={20} />
                        </button>
                        {selectedPartner !== 'ALL' && (
                           <button onClick={handleWhatsAppShare} className="bg-green-500 text-white p-2.5 rounded-full shadow-lg shadow-green-200 transition-all transform hover:-translate-y-0.5 active:scale-95" title="Send via WhatsApp">
                              <MessageCircle size={20} />
                           </button>
                        )}
                     </div>
                  )}
               </div>
            </div>
         </div>

         {/* Report Content */}
         <div className="flex-1 overflow-auto">
            {!generated ? (
               <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-50 py-20">
                  <FileText size={64} className="mb-4 text-slate-300" />
                  <p className="text-lg font-bold">Select {isSales ? 'customer' : 'supplier'} to generate ledger</p>
               </div>
            ) : (
               <div className="bg-white w-full shadow-lg border border-slate-200 print:shadow-none print:border-none print:w-full min-h-[1100px] relative">
                  {/* PROFESSIONAL PRINT HEADER */}
                  <div className="p-12 pb-6 border-b-2 border-slate-100">
                     <div className="flex justify-between items-start">
                        <div className="w-1/2">
                           <img
                              src={company.logoUrl || "/logo.png"}
                              alt="Logo"
                              className="h-16 mb-4 object-contain"
                              onError={(e: any) => e.target.style.display = 'none'}
                           />
                           <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{company.name}</h1>
                           <div className="text-sm text-slate-500 mt-2 leading-relaxed whitespace-pre-line">
                              {company.address}
                           </div>
                           <div className="text-sm text-slate-500 mt-1 font-medium">
                              Phone: {company.phone} &bull; Email: {company.email}
                           </div>
                        </div>
                        <div className="text-right w-1/2">
                           <h2 className="text-3xl font-bold text-slate-800 uppercase tracking-widest text-opacity-90">
                              Statement of Account
                           </h2>
                           <p className="text-slate-400 font-medium text-sm mt-1 uppercase tracking-wide">
                              Generated on {new Date().toLocaleDateString()}
                           </p>

                           <div className="mt-6 bg-slate-50 p-5 rounded-xl border border-slate-200 text-left inline-block w-72 shadow-sm">
                              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Scrap Buyer</div>
                              <div className="font-bold text-slate-800 text-lg leading-tight">
                                 {currentPartnerName}
                              </div>
                              <div className="text-sm text-slate-500 mt-1">
                                 {selectedPartner === 'ALL' ? 'Consolidated Ledger' : partners.find(p => p.id === selectedPartner)?.city || 'N/A'}
                              </div>
                              <div className="text-xs text-slate-400 mt-1">
                                 {selectedPartner === 'ALL' ? '' : partners.find(p => p.id === selectedPartner)?.phone || ''}
                              </div>
                           </div>
                        </div>
                     </div>

                     {/* Date Range Bar */}
                     <div className="mt-8 flex justify-between items-center bg-[#9146ff] !text-white px-6 py-3 rounded-full shadow-lg shadow-[#9146ff]/20 print:bg-slate-100 print:text-slate-900 print:border print:border-slate-300">
                        <span className="text-xs font-bold uppercase tracking-widest opacity-80">Statement Period</span>
                        <span className="font-mono font-bold text-sm">
                           {new Date(fromDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                           <span className="mx-3 opacity-50">&rarr;</span>
                           {new Date(toDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                     </div>
                  </div>

                  <div className="p-12 pt-8">
                     <div className="overflow-x-auto">
                        <table className="w-full text-sm border-collapse min-w-[800px]">
                           <thead>
                              <tr className="border-b-2 border-slate-800 text-slate-600 font-bold uppercase text-[11px] tracking-wider">
                                 <th className="py-4 text-left w-24">Date</th>
                                 <th className="py-4 text-left">Description / Reference</th>
                                 <th className="py-4 text-center w-20">Type</th>
                                 <th className="py-4 text-right w-32">Debit</th>
                                 <th className="py-4 text-right w-32">Credit</th>
                                 <th className="py-4 text-right w-40 bg-slate-50 text-slate-800 border-l border-slate-100">Balance</th>
                              </tr>
                           </thead>
                           <tbody className="text-slate-700">
                              {/* Opening Balance Row */}
                              <tr className="border-b border-slate-200 bg-slate-50/60">
                                 <td className="py-4 px-2 text-slate-400 text-xs italic font-mono">B/F</td>
                                 <td className="py-4 font-medium text-slate-600 italic">Opening Balance Brought Forward</td>
                                 <td></td>
                                 <td className="py-4 text-right font-mono text-slate-500 font-medium">{openingBal > 0 ? openingBal.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}</td>
                                 <td className="py-4 text-right font-mono text-slate-500 font-medium">{openingBal < 0 ? Math.abs(openingBal).toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}</td>
                                 <td className="py-4 text-right font-mono font-bold bg-slate-50 border-l border-slate-100">{openingBal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                              </tr>

                              {/* Entries */}
                              {ledgerData.length === 0 && (
                                 <tr><td colSpan={6} className="py-12 text-center text-slate-400 italic">No transactions found in this period.</td></tr>
                              )}

                              {ledgerData.map((entry, idx) => {
                                 const isCustomer = partnerType === 'CUSTOMER';
                                 const net = isCustomer ? (entry.debit - entry.credit) : (entry.credit - entry.debit);
                                 runningBalance += net;

                                 if (searchTerm) {
                                    const term = searchTerm.toLowerCase();
                                    const matches =
                                       entry.description.toLowerCase().includes(term) ||
                                       entry.debit.toString().includes(term) ||
                                       entry.credit.toString().includes(term);
                                    if (!matches) return null;
                                 }

                                 let typeLabel = 'JV';
                                 let typeColor = 'text-slate-500 bg-slate-100';

                                 if (entry.accountId === '1001') { typeLabel = 'CASH'; typeColor = 'text-emerald-700 bg-emerald-50'; }
                                 if (entry.accountId === '4000') { typeLabel = 'INV'; typeColor = 'text-blue-700 bg-blue-50'; }
                                 if (entry.accountId === '1300' && entry.debit > 0) { typeLabel = 'BILL'; typeColor = 'text-orange-700 bg-orange-50'; }

                                 if (entry.description.includes('Inv#')) { typeLabel = 'INV'; typeColor = 'text-blue-700 bg-blue-50'; }
                                 if (entry.description.includes('Cash Received')) { typeLabel = 'RCPT'; typeColor = 'text-emerald-700 bg-emerald-50'; }
                                 if (entry.description.includes('Cash Paid')) { typeLabel = 'PYMT'; typeColor = 'text-rose-700 bg-rose-50'; }

                                 // If ALL is selected, prepend Partner Name to Description for clarity if needed?
                                 // But the user didn't explicitly ask for it. The logic "All ERP Detailed Ledger" implies one big list.
                                 // I will add the partner name if 'ALL' is selected to make it useful.
                                 let displayDesc = entry.description;
                                 if (selectedPartner === 'ALL' && entry.entityId) {
                                    const pName = partners.find(p => p.id === entry.entityId)?.name;
                                    if (pName && !displayDesc.includes(pName)) {
                                       displayDesc = `[${pName}] ${displayDesc}`;
                                    }
                                 }

                                 return (
                                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50 transition-colors group">
                                       <td className="py-4 px-1 font-mono text-xs text-slate-500 group-hover:text-slate-800">{new Date(entry.date).toLocaleDateString()}</td>
                                       <td className="py-4 font-medium text-slate-800 group-hover:text-blue-700 transition-colors pr-4">{displayDesc}</td>
                                       <td className="py-4 text-center">
                                          <span className={`text-[10px] px-2 py-1 rounded font-bold uppercase tracking-wide ${typeColor}`}>
                                             {typeLabel}
                                          </span>
                                       </td>
                                       <td className="py-4 text-right font-mono text-slate-600 font-medium">
                                          {entry.debit > 0 ? entry.debit.toLocaleString(undefined, { minimumFractionDigits: 2 }) : <span className="text-slate-200">-</span>}
                                       </td>
                                       <td className="py-4 text-right font-mono text-slate-600 font-medium">
                                          {entry.credit > 0 ? entry.credit.toLocaleString(undefined, { minimumFractionDigits: 2 }) : <span className="text-slate-200">-</span>}
                                       </td>
                                       <td className={`py-4 text-right font-mono font-bold bg-slate-50 border-l border-slate-100 ${runningBalance > 0 ? 'amount-positive' : runningBalance < 0 ? 'amount-negative' : 'amount-zero'}`}>
                                          {runningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                       </td>
                                    </tr>
                                 );
                              })}
                           </tbody>
                           <tfoot>
                              <tr>
                                 <td colSpan={6} className="h-8"></td>
                              </tr>
                              <tr className="bg-[#9146ff] !text-white text-base shadow-md">
                                 <td colSpan={3} className="py-5 px-6 font-bold text-right uppercase tracking-wider text-slate-300">Closing Balance</td>
                                 <td colSpan={3} className={`py-5 px-6 font-bold font-mono text-right text-xl ${runningBalance > 0 ? 'amount-positive' : runningBalance < 0 ? 'amount-negative' : 'amount-zero'}`}>
                                    {runningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                 </td>
                              </tr>
                           </tfoot>
                        </table>
                     </div>
                  </div>

                  {/* Footer */}
                  <div className="absolute bottom-0 w-full p-8 border-t border-slate-100 text-center">
                     <div className="text-xs text-slate-400 font-medium uppercase tracking-widest mb-1">
                        {company.name} &bull; ERP Generated Document
                     </div>
                     <div className="text-[10px] text-slate-300">
                        This statement serves as an official record of account history. Please notify us of any discrepancies within 7 days.
                     </div>
                  </div>
               </div>
            )}
         </div>
      </div>
   );
};

const DailySalesReport = ({ type }: { type: 'SALES' | 'PURCHASE' }) => {
   // ... (DailySalesReport implementation remains similar)
   // Included fully for file integrity
   const isSales = type === 'SALES';
   const partnerType = isSales ? 'CUSTOMER' : 'SUPPLIER';

   const [partners] = useState(getPartners(partnerType));
   const [selectedPartner, setSelectedPartner] = useState<string>('');
   const [fromDate, setFromDate] = useState(new Date().toISOString().split('T')[0]);
   const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);

   const [salesData, setSalesData] = useState<Invoice[]>([]);
   const [generated, setGenerated] = useState(false);
   const { showNotification } = useNotification();

   const company = getCompanyProfile();
   const [statusFilter, setStatusFilter] = useState('ALL');

   const handleGenerate = () => {
      const allInvoices = getInvoices(type);
      const fromTime = new Date(fromDate).getTime();
      const toTime = new Date(toDate).getTime();

      const filtered = allInvoices.filter(inv => {
         const invTime = new Date(inv.date).getTime();
         const dateMatch = invTime >= fromTime && invTime <= toTime;
         const partnerMatch = selectedPartner ? inv.partnerId === selectedPartner : true;
         const statusMatch = statusFilter === 'ALL' || inv.status === statusFilter;
         return dateMatch && partnerMatch && statusMatch;
      });

      setSalesData(filtered);
      setGenerated(true);
   };

   const handleWhatsAppShare = () => {
      if (!selectedPartner) {
         showNotification("Please select a specific partner to send the report.", "ERROR");
         return;
      }
      const partner = partners.find(p => p.id === selectedPartner);
      const msg = `Dear ${partner?.name}, here is your Scrap ${isSales ? 'Sale' : 'Purchase'} Report from ${fromDate} to ${toDate}.`;
      openWhatsApp(partner?.phone, msg, (err) => showNotification(err, 'ERROR'));
   };

   return (
      <div className="bg-slate-50/50 rounded-xl shadow-none min-h-[600px] flex flex-col">
         {/* Controls Header */}
         <div className="p-6 mb-6 bg-white border border-slate-200 rounded-xl shadow-sm no-print">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
               <div className="flex flex-wrap items-end gap-2 w-full">
                  <div className="w-full md:w-56">
                     <label className="text-[10px] font-black text-slate-400 uppercase mb-1.5 block px-1">{isSales ? 'Customer' : 'Supplier'}</label>
                     <select
                        className="w-full bg-slate-50 border border-slate-200 rounded-full px-4 py-0 text-xs font-bold outline-none focus:ring-2 focus:ring-primary/20 transition-all appearance-none h-9 leading-tight"
                        value={selectedPartner}
                        onChange={(e) => { setSelectedPartner(e.target.value); setGenerated(false); }}
                     >
                        <option value="">{isSales ? 'All Customers' : 'All Suppliers'}</option>
                        {partners.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                     </select>
                  </div>
                  <div>
                     <label className="text-[10px] font-black text-slate-400 uppercase mb-1.5 block px-1">From</label>
                     <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-full px-4 py-2 text-xs font-bold outline-none h-9" />
                  </div>
                  <div>
                     <label className="text-[10px] font-black text-slate-400 uppercase mb-1.5 block px-1">To</label>
                     <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-full px-4 py-2 text-xs font-bold outline-none h-9" />
                  </div>
                  <div className="relative group">
                     <label className="text-[10px] font-black text-slate-400 uppercase mb-1.5 block px-1">Show Status</label>
                     <select
                        className="w-full md:w-32 bg-slate-50 border border-slate-200 rounded-full px-8 py-0 text-xs font-bold outline-none focus:ring-2 focus:ring-primary/20 transition-all appearance-none h-9 leading-tight"
                        value={statusFilter}
                        onChange={e => { setStatusFilter(e.target.value); setGenerated(false); }}
                     >
                        <option value="ALL">All Status</option>
                        <option value="PAID">PAID</option>
                        <option value="OPEN">OPEN</option>
                     </select>
                     <Filter className="absolute left-3 top-[34px] text-slate-300 pointer-events-none" size={12} />
                     <ChevronDown className="absolute right-3 top-[34px] text-slate-300 pointer-events-none" size={12} />
                  </div>
                  <button onClick={handleGenerate} className="bg-gradient-to-r from-[#9146ff] to-[#7c3ae2] text-white w-9 h-9 rounded-full shadow-[0_4px_10px_rgba(145, 70, 255, 0.4)] transition-all transform hover:-translate-y-0.5 active:scale-95 flex items-center justify-center shrink-0">
                     <Search size={16} />
                  </button>
                  {generated && (
                     <div className="flex space-x-2">
                        <button onClick={() => window.print()} className="bg-[#7c3aed] text-white p-2.5 rounded-full shadow-[0_4px_15px_rgba(124,58,237,0.4)] transition-all transform hover:-translate-y-0.5 active:scale-95">
                           <Printer size={20} />
                        </button>
                        {/* Only show WhatsApp if a specific partner is selected */}
                        {selectedPartner && (
                           <button onClick={handleWhatsAppShare} className="bg-green-500 text-white p-2.5 rounded-full shadow-lg shadow-green-200 transition-all transform hover:-translate-y-0.5 active:scale-95" title="Send via WhatsApp">
                              <MessageCircle size={20} />
                           </button>
                        )}
                     </div>
                  )}
               </div>
            </div>
         </div>

         {/* Report Content */}
         <div className="flex-1 overflow-auto">
            {!generated ? (
               <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-50 py-20">
                  <BarChart3 size={64} className="mb-4 text-slate-300" />
                  <p className="text-lg font-bold">Set filters to generate {isSales ? 'scrap sale' : 'scrap purchase'} report</p>
               </div>
            ) : (
               <div className="bg-white w-full shadow-lg border border-slate-200 print:shadow-none print:border-none print:w-full min-h-[1100px] relative">
                  {/* PROFESSIONAL PRINT HEADER */}
                  <div className="p-12 pb-6 border-b-2 border-slate-100">
                     <div className="flex justify-between items-start">
                        <div className="w-1/2">
                           <img
                              src={company.logoUrl || "/logo.png"}
                              alt="Logo"
                              className="h-16 mb-4 object-contain"
                              onError={(e: any) => e.target.style.display = 'none'}
                           />
                           <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{company.name}</h1>
                           <div className="text-sm text-slate-500 mt-2 leading-relaxed whitespace-pre-line">
                              {company.address}
                           </div>
                           <div className="text-sm text-slate-500 mt-1 font-medium">
                              Phone: {company.phone} &bull; Email: {company.email}
                           </div>
                        </div>
                        <div className="text-right w-1/2">
                           <h2 className="text-3xl font-bold text-slate-800 uppercase tracking-widest text-opacity-90">
                              {isSales ? 'Sales Report' : 'Purchase Report'}
                           </h2>
                           <p className="text-slate-400 font-medium text-sm mt-1 uppercase tracking-wide">
                              Generated on {new Date().toLocaleDateString()}
                           </p>
                        </div>
                     </div>

                     {/* Date Range Bar */}
                     <div className="mt-8 flex justify-between items-center bg-[#9146ff] !text-white px-6 py-3 rounded-full shadow-lg shadow-[#9146ff]/20 print:bg-slate-100 print:text-slate-900 print:border print:border-slate-300">
                        <span className="text-xs font-bold uppercase tracking-widest opacity-80">Report Period</span>
                        <span className="font-mono font-bold text-sm">
                           {new Date(fromDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                           <span className="mx-3 opacity-50">&rarr;</span>
                           {new Date(toDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                     </div>
                  </div>

                  <div className="p-12 pt-8">
                     <div className="overflow-x-auto">
                        <table className="w-full text-sm border-collapse min-w-[850px]">
                           <thead>
                              <tr className="border-b-2 border-slate-800 text-slate-600 font-bold uppercase text-[11px] tracking-wider">
                                 <th className="py-4 text-left w-24">Date</th>
                                 <th className="py-4 text-left w-32">Invoice #</th>
                                 <th className="py-4 text-left">{isSales ? 'Scrap Buyer' : 'Scrap Supplier'}</th>
                                 <th className="py-4 text-right w-32">Total KG</th>
                                 <th className="py-4 text-right w-32">Rate/KG</th>
                                 <th className="py-4 text-center w-24">Status</th>
                                 <th className="py-4 text-right w-40">Amount (Rs.)</th>
                              </tr>
                           </thead>
                           <tbody className="text-slate-700">
                              {salesData.length === 0 ? (
                                 <tr><td colSpan={7} className="py-12 text-center text-slate-400 italic">No records found matching criteria.</td></tr>
                              ) : (
                                 salesData.map((inv, idx) => {
                                    const totalKg = inv.totalWeight ?? inv.items.reduce((s, it) => s + ((it.totalWeight || 0) || (it.itemWeight || 0) * it.quantity), 0);
                                    const avgRate = totalKg > 0 ? inv.grandTotal / totalKg : 0;
                                    return (
                                       <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50 transition-colors group">
                                          <td className="py-4 font-mono text-xs text-slate-500">{new Date(inv.date).toLocaleDateString()}</td>
                                          <td className="py-4 font-bold text-[#9146ff] text-xs font-mono">{inv.invoiceNo}</td>
                                          <td className="py-4 text-slate-800 font-bold group-hover:text-[#9146ff]">{inv.partnerName}</td>
                                          <td className="py-4 text-right font-mono font-bold text-emerald-700">{totalKg.toFixed(2)} KG</td>
                                          <td className="py-4 text-right font-mono text-slate-600 text-xs">{avgRate > 0 ? `Rs. ${avgRate.toFixed(2)}` : '-'}</td>
                                          <td className="py-4 text-center">
                                             <span className={`text-[10px] px-3 py-1 rounded-full font-bold uppercase tracking-wide ${inv.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                                {inv.status}
                                             </span>
                                          </td>
                                          <td className="py-4 text-right font-bold text-slate-900 font-mono">{inv.grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                       </tr>
                                    );
                                 })
                              )}
                           </tbody>
                           <tfoot>
                              <tr><td colSpan={7} className="h-8"></td></tr>
                              <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                                 <td colSpan={3} className="py-4 px-6 text-right uppercase tracking-wide text-slate-500">{isSales ? 'Total Scrap Sold' : 'Total Scrap Purchased'}</td>
                                 <td className="py-4 px-4 text-right font-mono text-emerald-700">
                                    {salesData.reduce((s, i) => {
                                       const kg = i.totalWeight ?? i.items.reduce((ss, it) => ss + ((it.totalWeight || 0) || (it.itemWeight || 0) * it.quantity), 0);
                                       return s + kg;
                                    }, 0).toFixed(2)} KG
                                 </td>
                                 <td></td><td></td>
                                 <td className="py-4 px-6 text-right text-xl text-[#9146ff] font-mono">{salesData.reduce((s, i) => s + i.grandTotal, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                              </tr>
                           </tfoot>
                        </table>
                     </div>
                  </div>

                  {/* Footer */}
                  <div className="absolute bottom-0 w-full p-8 border-t border-slate-100 text-center">
                     <div className="text-xs text-slate-400 font-medium uppercase tracking-widest mb-1">
                        {company.name} &bull; Scrap ERP — Battery Scrap Management
                     </div>
                     <div className="text-[10px] text-slate-300">
                        This report summarizes {isSales ? 'scrap sale' : 'scrap purchase'} activity for the specified period.
                     </div>
                  </div>
               </div>
            )}
         </div>
      </div>
   );
};

// ==========================================
// 1️⃣ INVOICE MANAGER & FORM
// ==========================================

const InvoiceManager = ({ type, initialFilter, setIsDirty }: { type: 'SALES' | 'PURCHASE' | 'QUOTATION', initialFilter?: string, setIsDirty: (d: boolean) => void }) => {
   const isSales = type === 'SALES';
   const isQuotation = type === 'QUOTATION';
   const partnerType = (isSales || isQuotation) ? 'CUSTOMER' : 'SUPPLIER';

   const [view, setView] = useState<'LIST' | 'FORM'>('LIST');
   const [invoices, setInvoices] = useState<Invoice[]>([]);
   const [editingId, setEditingId] = useState<string | null>(null);
   const [readOnlyMode, setReadOnlyMode] = useState(false);
   const [searchTerm, setSearchTerm] = useState('');

   useEffect(() => {
      const interceptor = () => {
         if (view === 'FORM') {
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

   // Pagination State
   const [currentPage, setCurrentPage] = useState(1);
   const [pageSize] = useState(25);
   const [totalRecords, setTotalRecords] = useState(0);
   const [isLoading, setIsLoading] = useState(false);

   // Date Filter State
   const [fromDate, setFromDate] = useState(() => {
      const d = new Date();
      d.setMonth(d.getMonth() - 1); // Default to last 30 days
      return d.toISOString().split('T')[0];
   });
   const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);

   const { showNotification } = useNotification();

   const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
   const [statusFilter, setStatusFilter] = useState('ALL');

   const toggleExpand = (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const newExpanded = new Set(expandedIds);
      if (newExpanded.has(id)) newExpanded.delete(id);
      else newExpanded.add(id);
      setExpandedIds(newExpanded);
   };

   const fetchData = async () => {
      setIsLoading(true);
      try {
         const result = await getInvoicesPaginated({
            page: currentPage,
            pageSize,
            type,
            fromDate,
            toDate
         }) as any;
         setInvoices(result.data);
         setTotalRecords(result.total);
      } catch (e: any) {
         showNotification("Failed to fetch records: " + e.message, 'ERROR');
      } finally {
         setIsLoading(false);
      }
   };

   useEffect(() => {
      fetchData();
      setIsDirty(false);
   }, [type, initialFilter, currentPage, fromDate, toDate]);

   const handleEdit = (id: string) => {
      const inv = getInvoiceById(id);
      if (inv) {
         try {
            checkEditPermission(inv.date);
            setReadOnlyMode(false); // Can Edit
         } catch (e: any) {
            showNotification("View Only Mode: " + e.message, 'INFO');
            setReadOnlyMode(true); // Force Read Only
         }
         setEditingId(id);
         setView('FORM');
      }
   };
   const handleView = (id: string) => { setEditingId(id); setView('FORM'); setReadOnlyMode(true); };
   const handleCreate = () => { setEditingId(null); setView('FORM'); setReadOnlyMode(false); };
   const handleSuccess = () => { fetchData(); setView('LIST'); setEditingId(null); setReadOnlyMode(false); setIsDirty(false); };

   const handleDelete = async (id: string) => {
      if (!window.confirm("Are you sure you want to delete this transaction? This will revert stock and ledger entries. This action cannot be undone.")) return;
      try {
         await deleteInvoice(id);
         fetchData();
         showNotification("Transaction Deleted Successfully", "SUCCESS");
      } catch (e: any) {
         showNotification(e.message, "ERROR");
      }
   };

   const getLabel = () => {
      if (isQuotation) return 'Quotation';
      return isSales ? 'Scrap Invoice' : 'Scrap Bill';
   }

   const filteredInvoices = invoices.filter(inv => {
      // 1. Smart Filters
      if (initialFilter === 'UNPAID' && inv.status === 'PAID') return false;
      if (initialFilter === 'HIGH_DISCOUNT') {
         const hasHighDisc = inv.items.some(it => (it.discountPercent || 0) > 20);
         if (!hasHighDisc) return false;
      }

      // 2. Status Filter
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;

      const term = searchTerm.toLowerCase();
      return (
         inv.invoiceNo.toLowerCase().includes(term) ||
         inv.partnerName.toLowerCase().includes(term)
      );
   });

   const totalPages = Math.ceil(totalRecords / pageSize);

   return view === 'LIST' ? (
      // ... existing list code ...
      <div className="space-y-4">
         <div className="flex flex-col lg:flex-row lg:items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm no-print gap-4">
            <div className="flex flex-col md:flex-row flex-1 items-stretch md:items-center gap-3 w-full">
               <div className="relative w-full md:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                     type="text"
                     placeholder={`Search ${getLabel()}s...`}
                     className="w-full pl-10 pr-4 py-2 border-none bg-slate-100 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                     value={searchTerm}
                     onChange={(e) => setSearchTerm(e.target.value)}
                  />
               </div>
               <div className="flex items-center gap-2 justify-between">
                  <input
                     type="date"
                     value={fromDate}
                     onChange={e => { setFromDate(e.target.value); setCurrentPage(1); }}
                     className="flex-1 bg-slate-100 border-none rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-slate-400 font-bold text-[10px] uppercase">to</span>
                  <input
                     type="date"
                     value={toDate}
                     onChange={e => { setToDate(e.target.value); setCurrentPage(1); }}
                     className="flex-1 bg-slate-100 border-none rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                  />
               </div>
               <div className="relative group">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
                  <select
                     value={statusFilter}
                     onChange={(e) => setStatusFilter(e.target.value)}
                     className="w-full md:w-auto pl-9 pr-8 py-2 bg-slate-100 border-none rounded-lg text-xs font-bold appearance-none focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  >
                     <option value="ALL">All Status</option>
                     <option value="PAID">Paid Only</option>
                     <option value="PARTIAL">Partial</option>
                     <option value="OPEN">Open (Unpaid)</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
               </div>
            </div>
            <button 
               onClick={handleCreate} 
               className="erp-button erp-button-primary group overflow-hidden shrink-0 h-10 px-6 rounded-full"
            >
               <Plus size={16} className="group-hover:rotate-180 transition-transform duration-700" />
               <span className="hidden md:inline">New {getLabel()}</span>
               <span className="md:hidden">New Entry</span>
               <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/5 to-white/0 -translate-x-[100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
            </button>
         </div>

         <div className="erp-table-wrapper no-scroll-mobile rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <table className="erp-table">
               <thead>
                  <tr className="bg-slate-50">
                     <th className="hidden md:table-cell">Ref No</th>
                     <th className="md:table-cell">Details</th>
                     <th className="hidden md:table-cell">Date</th>
                     <th className="hidden md:table-cell">{isSales || isQuotation ? 'Customer' : 'Supplier'}</th>
                     <th className="hidden md:table-cell text-right">Total Amount</th>
                     <th className="hidden md:table-cell text-center">Status</th>
                     <th className="text-center no-print">Actions</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                     {isLoading ? (
                        <tr><td colSpan={7} className="px-6 py-12 text-center text-slate-400 italic">Loading records...</td></tr>
                     ) : filteredInvoices.length === 0 ? (
                        <tr><td colSpan={7} className="px-6 py-8 text-center text-slate-400 italic font-bold uppercase tracking-widest bg-slate-50/50">No {getLabel().toLowerCase()}s found.</td></tr>
                     ) : filteredInvoices.map(inv => (
                        <React.Fragment key={inv.id}>
                           {/* Main Row */}
                           <tr 
                              className={`hover:bg-blue-50/30 transition-colors group cursor-pointer ${expandedIds.has(inv.id) ? 'bg-blue-50/20' : ''}`} 
                              onClick={() => handleEdit(inv.id)}
                           >
                              <td className="hidden md:table-cell px-6 py-4 font-mono text-xs font-bold text-blue-600">{inv.invoiceNo}</td>
                              
                              <td className="md:table-cell px-4 py-3 md:px-6 md:py-4">
                                 <div className="flex items-center gap-3">
                                    <button 
                                       onClick={(e) => toggleExpand(inv.id, e)}
                                       className="md:hidden p-1.5 hover:bg-white rounded-lg transition-colors text-slate-400"
                                    >
                                       <ChevronDown size={18} className={`transition-transform duration-300 ${expandedIds.has(inv.id) ? 'rotate-180' : ''}`} />
                                    </button>
                                    <div className="flex flex-col">
                                       <span className="font-mono text-xs font-bold text-blue-600 md:hidden">{inv.invoiceNo}</span>
                                       <span className="font-semibold text-slate-800 text-sm md:hidden">{inv.partnerName}</span>
                                       <span className="text-[10px] text-slate-400 font-bold uppercase md:hidden">{inv.date}</span>
                                       
                                       <span className="hidden md:inline font-semibold text-slate-800 text-sm">{inv.partnerName}</span>
                                    </div>
                                 </div>
                              </td>

                              <td className="hidden md:table-cell px-6 py-4 text-sm text-slate-600">{inv.date}</td>
                              <td className="hidden md:table-cell px-6 py-4 text-sm font-semibold text-slate-800">{inv.partnerName}</td>
                              
                              <td className="px-6 py-4 text-sm font-bold text-slate-900 text-right">
                                 <div className="flex flex-col items-end">
                                    <span className="text-sm md:text-base">{inv.grandTotal.toLocaleString()}</span>
                                    <span className={`md:hidden mt-0.5 px-2 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wide 
                                       ${inv.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' :
                                          inv.status === 'OPEN' ? 'bg-blue-100 text-blue-700' :
                                             'bg-amber-100 text-amber-700'}`}>
                                       {inv.status}
                                    </span>
                                 </div>
                              </td>

                              <td className="hidden md:table-cell px-6 py-4 text-center">
                                 <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide 
                                 ${inv.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' :
                                       inv.status === 'OPEN' ? 'bg-blue-100 text-blue-700' :
                                          'bg-amber-100 text-amber-700'}`}>
                                    {inv.status}
                                 </span>
                              </td>
                              <td className="px-4 py-3 md:px-6 md:py-4 text-center no-print">
                                 <div className="flex justify-center space-x-1" onClick={(e) => e.stopPropagation()}>
                                    <button
                                       onClick={() => handleView(inv.id)}
                                       className="p-2 text-slate-400 hover:text-teal-600 transition-colors bg-white hover:bg-teal-50 rounded-lg border border-slate-200 md:border-transparent"
                                       title="View Details"
                                    >
                                       <Eye size={16} />
                                    </button>
                                    <button
                                       onClick={() => handleEdit(inv.id)}
                                       className="hidden md:flex p-2 text-slate-400 hover:text-blue-600 transition-colors bg-white hover:bg-blue-50 rounded-lg border border-transparent"
                                       title="Edit"
                                    >
                                       <Edit2 size={16} />
                                    </button>
                                    <button
                                       onClick={() => generateInvoicePDF(inv, getCompanyProfile(), 'print')}
                                       className="p-2 text-slate-400 hover:text-indigo-600 transition-colors bg-white hover:bg-indigo-50 rounded-lg border border-slate-200 md:border-transparent"
                                       title="Print"
                                    >
                                       <Printer size={16} />
                                    </button>
                                    <button
                                       onClick={() => generateInvoicePDF(inv, getCompanyProfile())}
                                       className="hidden md:flex p-2 text-slate-400 hover:text-blue-600 transition-colors bg-white hover:bg-blue-50 rounded-lg border border-transparent"
                                       title="Download PDF"
                                    >
                                       <Download size={16} />
                                    </button>
                                    <button
                                       onClick={() => handleDelete(inv.id)}
                                       className="p-2 text-slate-400 hover:text-red-600 transition-colors bg-white hover:bg-red-50 rounded-lg border border-slate-200 md:border-transparent"
                                       title="Delete"
                                    >
                                       <Trash2 size={16} />
                                    </button>
                                 </div>
                              </td>
                           </tr>

                           {/* Mobile Expansion Row */}
                           {expandedIds.has(inv.id) && (
                              <tr className="md:hidden bg-slate-50/80 animate-in slide-in-from-top-1 duration-200">
                                 <td colSpan={3} className="px-4 py-4">
                                    <div className="grid grid-cols-2 gap-4">
                                       <div className="flex flex-col gap-1">
                                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Transaction Date</span>
                                          <div className="flex items-center gap-2 text-slate-800 font-bold text-xs">
                                             <Calendar size={12} className="text-slate-400" />
                                             {inv.date}
                                          </div>
                                       </div>
                                       <div className="flex flex-col gap-1">
                                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{isSales ? 'Customer' : 'Supplier'} Name</span>
                                          <div className="flex items-center gap-2 text-slate-800 font-bold text-xs">
                                             <Users size={12} className="text-slate-400" />
                                             {inv.partnerName}
                                          </div>
                                       </div>
                                       <div className="flex flex-col gap-1">
                                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Payment Status</span>
                                          <div className="flex items-center gap-2 text-slate-800 font-bold text-xs">
                                             <div className={`w-2 h-2 rounded-full ${inv.status === 'PAID' ? 'bg-emerald-500' : 'bg-blue-500'}`}></div>
                                             {inv.status}
                                          </div>
                                       </div>
                                       <div className="flex flex-col gap-1">
                                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Quick Actions</span>
                                          <div className="flex items-center gap-2">
                                             <button 
                                                onClick={() => handleEdit(inv.id)}
                                                className="text-[10px] font-black text-blue-600 uppercase underline"
                                             >
                                                Edit Record
                                             </button>
                                             <button 
                                                onClick={() => generateInvoicePDF(inv, getCompanyProfile())}
                                                className="text-[10px] font-black text-indigo-600 uppercase underline"
                                             >
                                                Get PDF
                                             </button>
                                          </div>
                                       </div>
                                    </div>
                                 </td>
                              </tr>
                           )}
                        </React.Fragment>
                     ))}
               </tbody>
            </table>
         </div>

            {/* PAGINATION FOOTER */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4">
               <div className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                  Showing {Math.min(filteredInvoices.length, pageSize)} of {totalRecords} Records
               </div>
               <div className="flex items-center gap-2">
                  <button
                     disabled={currentPage === 1}
                     onClick={() => setCurrentPage(prev => prev - 1)}
                     className="px-6 py-2 bg-white border border-slate-200 rounded-full text-sm font-extrabold text-slate-600 hover:bg-violet-50 disabled:opacity-50 transition-all shadow-sm active:scale-95"
                  >
                     Previous
                  </button>
                  <div className="flex gap-1">
                     {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        const pageNum = i + 1;
                        return (
                           <button
                              key={pageNum}
                              onClick={() => setCurrentPage(pageNum)}
                              className={`w-10 h-10 rounded-full text-sm font-extrabold transition-all transform active:scale-90 ${currentPage === pageNum ? 'bg-[#9146ff] text-white shadow-[0_4px_15px_rgba(145, 70, 255, 0.4)]' : 'bg-white border border-slate-200 text-slate-600 hover:bg-violet-50'}`}
                           >
                              {pageNum}
                           </button>
                        );
                     })}
                  </div>
                  <button
                     disabled={currentPage === totalPages || totalPages === 0}
                     onClick={() => setCurrentPage(prev => prev + 1)}
                     className="px-6 py-2 bg-white border border-slate-200 rounded-full text-sm font-extrabold text-slate-600 hover:bg-violet-50 disabled:opacity-50 transition-all shadow-sm active:scale-95"
                  >
                     Next
                  </button>
               </div>
            </div>
         </div>
      ) : (
      <InvoiceForm type={type} editId={editingId} onCancel={() => { setIsDirty(false); setView('LIST'); }} onSuccess={handleSuccess} readOnly={readOnlyMode} setIsDirty={setIsDirty} />
   );
};

// ... (ProductSelect and InvoiceForm remain unchanged, skipped for brevity)


const MobileInvoiceItemCard = ({
   item,
   index,
   products,
   readOnly,
   onUpdate,
   onRemove,
   isSales,
   isQuotation
}: any) => {
   const [isExpanded, setIsExpanded] = useState(false);
   const product = products.find((p: any) => p.id === item.productId);

   const FieldRow = ({ label, value, colorClass }: { label: string, value: any, colorClass?: string }) => (
      <div className="flex justify-between items-center py-3 border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors px-1">
         <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</span>
         <span className={`text-xs font-black ${colorClass || 'text-slate-800'} font-mono`}>{value || '-'}</span>
      </div>
   );

   const EditRow = ({ label, field, type = "number", placeholder }: { label: string, field: string, type?: string, placeholder?: string }) => (
      <div className="flex flex-col space-y-1.5 py-4 border-b border-slate-50 last:border-0">
         <div className="flex justify-between items-center px-1">
             <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{label}</label>
             {field === 'quantity' && <span className="text-[9px] font-bold text-slate-400 opacity-50 uppercase tracking-tighter">Adjust Amount</span>}
         </div>
         <div className="relative group">
            <input
               disabled={readOnly}
               type={type}
               inputMode={type === 'number' ? 'decimal' : 'text'}
               className="erp-input h-14 text-lg font-black shadow-inner focus:ring-4 focus:ring-primary/20 transition-all text-right font-mono tracking-tight"
               value={item[field] || ''}
               placeholder={placeholder || "0"}
               onChange={e => onUpdate(index, field, e.target.value)}
               onFocus={(e) => e.target.select()}
            />
            {field === 'rate' && <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 font-bold text-xs pointer-events-none"></span>}
         </div>
      </div>
   );

   return (
      <div className="erp-card bg-white p-0 overflow-hidden relative shadow-md mb-4 border border-slate-200 animate-in fade-in slide-in-from-bottom-2 duration-300">
         {/* Collapsed Header (Summary) */}
         <div
            onClick={() => setIsExpanded(!isExpanded)}
            className={`p-5 cursor-pointer flex justify-between items-center transition-all ${isExpanded ? 'bg-slate-900 ring-2 ring-inset ring-primary/20' : 'bg-white hover:bg-slate-50'}`}
         >
            <div className="flex-1 min-w-0 pr-4">
               <div className="flex items-center gap-2 mb-1.5">
                  <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
                     <span className="text-[10px] font-black text-primary uppercase">#{index + 1}</span>
                  </div>
                  <h4 className={`text-sm font-black truncate leading-tight ${isExpanded ? '!text-white' : 'text-slate-800'}`}>
                     {item.productName || 'Select Product...'}
                  </h4>
                  {item.productId && (
                     <span className={`shrink-0 text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border ${
                        item.scrapType === 'REPAIR'
                           ? 'bg-amber-50 text-amber-700 border-amber-200'
                           : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                     }`}>
                        {item.scrapType === 'REPAIR' ? '🔧 Repair' : '✓ Genuine'}
                     </span>
                  )}
               </div>
               <div className="flex gap-4 items-center">
                  <div className="flex items-center gap-1.5">
                     <span className={`text-[9px] font-bold uppercase tracking-widest ${isExpanded ? 'text-slate-500' : 'text-slate-400'}`}>Qty</span>
                     <span className={`text-sm font-black ${isExpanded ? 'text-white' : 'text-slate-900'}`}>{item.quantity || 0}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                     <span className={`text-[9px] font-bold uppercase tracking-widest ${isExpanded ? 'text-slate-500' : 'text-slate-400'}`}>Total</span>
                     <span className={`text-sm font-black ${isExpanded ? 'text-primary' : 'text-blue-600'}`}>{(item.grossAmount || 0).toLocaleString()}</span>
                  </div>
               </div>
            </div>
            <div className="flex items-center gap-2">
               {!readOnly && (
                  <button
                     onClick={(e) => { e.stopPropagation(); onRemove(index); }}
                     className="p-2.5 rounded-full bg-rose-50 text-rose-500 hover:bg-rose-500 hover:text-white transition-all active:scale-90"
                  >
                     <Trash2 size={16} strokeWidth={2.5} />
                  </button>
               )}
               <div className={`transition-all duration-500 p-1.5 rounded-full ${isExpanded ? 'rotate-180 bg-primary/10' : 'rotate-0 bg-slate-100 text-slate-400'}`}>
                  <ChevronDown size={20} className={isExpanded ? 'text-primary' : ''} />
               </div>
            </div>
         </div>

         {/* Expanded Details Section (Z-Breakdown) */}
         <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isExpanded ? 'max-h-[1200px] opacity-100' : 'max-h-0 opacity-0'}`}>
            <div className="p-6 space-y-6 bg-white border-t border-slate-100">
               {/* Product Selection */}
               {!readOnly && (
                  <div className="space-y-1.5 bg-slate-50 p-4 rounded-2xl border border-slate-100 shadow-inner">
                     <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Scrap Item</label>
                     <ItemSearchSelect
                         products={products}
                         value={item.productId || ''}
                         onChange={(val) => onUpdate(index, 'productId', val)}
                         disabled={readOnly}
                         placeholder="Select Scrap Item..."
                      />
                  </div>
               )}

               {/* SCRAP TYPE TOGGLE — Genuine vs Repair */}
               {!readOnly && (
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Scrap Condition</label>
                     <div className="grid grid-cols-2 gap-3">
                        <button
                           type="button"
                           onClick={() => onUpdate(index, 'scrapType', 'GENUINE')}
                           className={`relative flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all duration-200 active:scale-95 ${
                              (item.scrapType ?? 'GENUINE') === 'GENUINE'
                                 ? 'bg-emerald-50 border-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.15)]'
                                 : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                           }`}
                        >
                           {(item.scrapType ?? 'GENUINE') === 'GENUINE' && (
                              <div className="absolute top-2 right-2 w-4 h-4 bg-emerald-500 rounded-full flex items-center justify-center">
                                 <svg width="8" height="8" viewBox="0 0 10 10" fill="none"><path d="M2 5l2.5 2.5L8 3" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                              </div>
                           )}
                           <span className="text-2xl">🔋</span>
                           <div className="text-center">
                              <div className={`text-[11px] font-black uppercase tracking-widest ${
                                 (item.scrapType ?? 'GENUINE') === 'GENUINE' ? 'text-emerald-700' : 'text-slate-500'
                              }`}>Genuine</div>
                              <div className="text-[9px] text-slate-400 font-medium mt-0.5">Original scrap</div>
                           </div>
                        </button>

                        <button
                           type="button"
                           onClick={() => onUpdate(index, 'scrapType', 'REPAIR')}
                           className={`relative flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all duration-200 active:scale-95 ${
                              item.scrapType === 'REPAIR'
                                 ? 'bg-amber-50 border-amber-400 shadow-[0_0_0_3px_rgba(245,158,11,0.15)]'
                                 : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                           }`}
                        >
                           {item.scrapType === 'REPAIR' && (
                              <div className="absolute top-2 right-2 w-4 h-4 bg-amber-500 rounded-full flex items-center justify-center">
                                 <svg width="8" height="8" viewBox="0 0 10 10" fill="none"><path d="M2 5l2.5 2.5L8 3" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                              </div>
                           )}
                           <span className="text-2xl">🔧</span>
                           <div className="text-center">
                              <div className={`text-[11px] font-black uppercase tracking-widest ${
                                 item.scrapType === 'REPAIR' ? 'text-amber-700' : 'text-slate-500'
                              }`}>Repair</div>
                              <div className="text-[9px] text-slate-400 font-medium mt-0.5">Repaired scrap</div>
                           </div>
                        </button>
                     </div>
                  </div>
               )}

               {/* READ-ONLY TYPE DISPLAY */}
               {readOnly && item.scrapType && (
                  <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border" style={{
                     background: item.scrapType === 'REPAIR' ? '#fffbeb' : '#f0fdf4',
                     borderColor: item.scrapType === 'REPAIR' ? '#fcd34d' : '#86efac'
                  }}>
                     <span className="text-lg">{item.scrapType === 'REPAIR' ? '🔧' : '🔋'}</span>
                     <div>
                        <div className={`text-[10px] font-black uppercase tracking-widest ${item.scrapType === 'REPAIR' ? 'text-amber-700' : 'text-emerald-700'}`}>{item.scrapType === 'REPAIR' ? 'Repair Scrap' : 'Genuine Scrap'}</div>
                     </div>
                  </div>
               )}

               {/* READ ONLY METADATA — Weight & Stock */}
               <div className="grid grid-cols-1 gap-1">
                  <FieldRow label="Weight Per Unit (KG)" value={item.itemWeight ? `${item.itemWeight} KG` : '0 KG'} />
                  <FieldRow
                     label="Current Active Stock"
                     value={product ? product.stockQuantity : 'N/A'}
                     colorClass={product?.stockQuantity > 10 ? 'text-emerald-600' : 'text-rose-600 animate-pulse'}
                  />
               </div>

               {/* EDITABLE FIELDS — QTY(KG) + Rate/KG only */}
               <div className="grid grid-cols-1 gap-2 bg-slate-50 p-6 rounded-3xl border border-slate-100 shadow-inner">
                  <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                     <div className="w-1 h-3 bg-primary rounded-full"></div>
                     Scrap Parameters
                  </h5>
                  <EditRow label="⚖ QTY (KG)" field="quantity" placeholder="0.00 KG" />
                  <EditRow label="Rate / KG" field="rate" placeholder="0.00" />
               </div>

               {/* VALUATION BREAKDOWN (Summary) */}
               <div className="bg-slate-900 text-white p-6 rounded-[2.5rem] shadow-2xl relative overflow-hidden group">
                  {/* Decorative Gradient Overlay */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 blur-[60px] pointer-events-none group-hover:bg-primary/20 transition-all"></div>

                  <div className="space-y-4 relative z-10">
                     <div className="flex justify-between items-center text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        <span>Pre-Valuation Gross</span>
                        <span className="font-mono text-slate-400">{((item.quantity || 0) * (item.rate || 0)).toLocaleString()}</span>
                     </div>
                     <div className="flex justify-between items-end pt-2 border-t border-slate-800">
                        <div className="flex flex-col">
                           <span className="text-[9px] font-black text-primary/80 uppercase tracking-widest leading-tight">Net Settlement Amount</span>
                           <span className="text-[8px] font-bold text-slate-500 italic mt-0.5">Weighted Final Calculation</span>
                        </div>
                        <div className="text-right">
                           <span className="text-[9px] font-black text-slate-500 mr-1.5 opacity-50"></span>
                           <span className="text-3xl font-black text-white font-mono tracking-tighter leading-none">
                              {(item.grossAmount || 0).toLocaleString()}
                           </span>
                        </div>
                     </div>
                  </div>
               </div>
            </div>
         </div>
      </div>
   );
};

const InvoiceForm = ({ type, editId, onCancel, onSuccess, readOnly, setIsDirty }: any) => {
   const isSales = type === 'SALES';
   const isQuotation = type === 'QUOTATION';
   const partnerType = (isSales || isQuotation) ? 'CUSTOMER' : 'SUPPLIER';

   const [partners] = useState(getPartners(partnerType));
   const [products] = useState(getProducts());
   const company = getCompanyProfile();
   const { showNotification } = useNotification();

   const [header, setHeader] = useState<{
      date: string;
      partnerId: string;
      paymentMode: 'CASH' | 'CREDIT';
      narration: string;
   }>({
      date: new Date().toISOString().split('T')[0],
      partnerId: '',
      paymentMode: 'CREDIT',
      narration: ''
   });
   const [rows, setRows] = useState<Partial<InvoiceItem>[]>([]);
   const [currentBalance, setCurrentBalance] = useState(0);
   const tableContainerRef = useRef<HTMLDivElement>(null);

   useEffect(() => {
      if (tableContainerRef.current) {
         tableContainerRef.current.scrollTo({
            top: tableContainerRef.current.scrollHeight,
            behavior: 'smooth'
         });
      }
   }, [rows.length]);

   useEffect(() => {
      if (editId) {
         const inv = getInvoiceById(editId);
         if (inv) {
            setHeader({
               date: inv.date,
               partnerId: inv.partnerId,
               paymentMode: inv.paymentMode,
               narration: inv.narration || ''
            });
            setRows(inv.items.map(i => ({ ...i })));
            setCurrentBalance(getPartnerBalance(inv.partnerId));
         }
      } else {
         setRows([{ productId: '', quantity: 0, rate: 0, grossAmount: 0, discountPercent: 0, scrapType: '' }]);
      }
   }, [editId]);

   // HELPER: Calculate Sales Price based on Matrix Rule
   const calculateSalesRate = (p: Product, discountPercent: number) => {
      // Rule: (Retail + (Retail * Tax%)) - (Retail * Disc%)
      const retail = p.retailPrice || 0;

      // If no retail price set, fallback to salesPrice and apply standard discount logic
      if (retail === 0) {
         return p.salesPrice * (1 - discountPercent / 100);
      }

      const gst = p.taxRate || 0;
      const priceWithTax = retail + (retail * gst / 100);
      const adjustment = retail * (discountPercent / 100);
      return priceWithTax - adjustment;
   };

   const updateRow = (idx: number, field: string, val: any) => {
      if (readOnly) return;
      const newRows: any = [...rows];
      const row = newRows[idx];

      if (field === 'productId') {
         const p = products.find(p => p.id === val);
         if (p) {
            row.productId = p.id;
            row.productName = p.name;
            row.brand = p.brand; // Auto-fill Brand
            row.unit = p.unit;
            row.plates = p.plates;
            row.itemWeight = p.weight;
            row.discountPercent = 0;
            row.quantity = 0;
            row.scrapType = '';

            // Low Stock Alert for Sales
            if (isSales && p.stockQuantity <= 10) {
               showNotification(`Low Stock Alert: ${p.name} (${p.sku}) has only ${p.stockQuantity} ${p.unit} left.`, 'ERROR');
            }

            if (isSales || isQuotation) {
               row.rate = calculateSalesRate(p, 0);
            } else {
               row.rate = p.purchasePrice;
            }
         }
      } else if (field === 'discountPercent') {
         row.discountPercent = Number(val);
         // If Sales/Quote, update the Price (Rate) based on matrix rule
         if ((isSales || isQuotation) && row.productId) {
            const p = products.find(p => p.id === row.productId);
            if (p) {
               row.rate = calculateSalesRate(p, Number(val));
            }
         }
         // For Purchase, we don't change Rate when Disc changes, we just reduce total (standard logic)
      } else {
         row[field] = val;
      }

      // Recalc Totals
      const qty = Number(row.quantity) || 0;
      const rate = Number(row.rate) || 0;
      const disc = Number(row.discountPercent) || 0;

      if (isSales || isQuotation) {
         // For Sales/Quote, Rate is already the "Final Price" after discount logic
         row.grossAmount = qty * rate;
      } else {
         // For Purchase, Rate is Gross Price. Total = Qty * Rate * (1 - Disc%)
         row.grossAmount = qty * rate * (1 - disc / 100);
      }

      row.totalWeight = qty * (row.itemWeight || 0);
      setRows(newRows);
   };

   const addRow = () => {
      if (readOnly) return;
      setRows([...rows, { productId: '', quantity: 0, rate: 0, grossAmount: 0, discountPercent: 0, scrapType: '' }]);
   };

   const removeRow = (i: number) => {
      if (readOnly) return;
      setRows(rows.filter((_, idx) => idx !== i));
   };

   const totalAmount = rows.reduce((s, r) => s + (r.grossAmount || 0), 0);
   const totalQuantity = rows.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
   const totalWeight = rows.reduce((s, r) => s + (r.totalWeight || 0), 0);

   const handleSave = async () => {
      if (readOnly) return;
      if (!header.partnerId) return showNotification('Please select a partner', 'ERROR');

      // Recalculate totals to ensure they are numbers
      const currentTotal = rows.reduce((s, r) => s + (Number(r.grossAmount) || 0), 0);

      // CREDIT LIMIT CHECK (Only for Sales and Credit Mode)
      // Only check if payment mode is CREDIT
      if (isSales && header.paymentMode === 'CREDIT') {
         // FETCH FRESH PARTNER DATA FROM SERVICE TO AVOID STALE STATE
         const freshPartners = getPartners();
         const partner = freshPartners.find(p => p.id === header.partnerId);

         if (partner && partner.creditLimit && partner.creditLimit > 0) {
            const limit = Number(partner.creditLimit);

            // Get latest balance synchronously from service (Global Store)
            const latestBalance = getPartnerBalance(header.partnerId);

            // Ledger Balance is DEBIT (Positive) for Customers who owe money
            // Projected Balance = Current Debt + New Invoice
            let balanceAfterInvoice = latestBalance + currentTotal;

            // If editing, subtract the original invoice amount to avoid double counting
            if (editId) {
               const oldInv = getInvoiceById(editId);
               if (oldInv) {
                  balanceAfterInvoice -= oldInv.grandTotal;
               }
            }

            if (balanceAfterInvoice > limit) {
               const exceedAmount = balanceAfterInvoice - limit;
               const confirmMessage =
                  `⚠️ CREDIT LIMIT EXCEEDED\n\n` +
                  `Customer: ${partner.name}\n` +
                  `Credit Limit: Rs. ${limit.toLocaleString()}\n` +
                  `Current Balance: Rs. ${latestBalance.toLocaleString()}\n` +
                  `This Invoice: Rs. ${currentTotal.toLocaleString()}\n\n` +
                  `Projected Balance: Rs. ${balanceAfterInvoice.toLocaleString()}\n` +
                  `(Exceeds Limit by Rs. ${exceedAmount.toLocaleString()})\n\n` +
                  `Do you want to authorize this transaction anyway?`;

               if (!window.confirm(confirmMessage)) {
                  return; // Abort save
               }
            }
         }
      }

      const payload = {
         ...header,
         partnerName: partners.find(p => p.id === header.partnerId)?.name || '',
         type: type as 'SALES' | 'PURCHASE' | 'QUOTATION',
         items: rows.map(r => ({
            productId: r.productId || '',
            productName: r.productName || '',
            brand: r.brand || '',
            description: r.description,
            plates: r.plates,
            quantity: Number(r.quantity) || 0,
            unit: r.unit,
            rate: Number(r.rate) || 0,
            itemWeight: r.itemWeight,
            totalWeight: r.totalWeight,
            discountPercent: r.discountPercent,
            taxAmount: Number(r.taxAmount) || 0,
            grossAmount: Number(r.grossAmount) || 0,
            total: (Number(r.grossAmount) || 0) + (Number(r.taxAmount) || 0),
            scrapType: r.scrapType || 'GENUINE'
         })) as InvoiceItem[],
         grandTotal: totalAmount,
         subTotal: totalAmount,
         totalQty: totalQuantity,
         totalWeight: totalWeight,
         taxTotal: 0
      };
      try {
         if (isQuotation) {
            if (editId) await updateQuotation(editId, payload);
            else await createQuotation(payload);
         } else if (isSales) {
            if (editId) await updateSalesInvoice(editId, payload);
            else await createSalesInvoice(payload);
         } else {
            if (editId) await updatePurchaseInvoice(editId, payload);
            else await createPurchaseInvoice(payload);
         }

         showNotification('Saved Successfully', 'SUCCESS');
         onSuccess();
      } catch (e: any) {
         showNotification(e.message, 'ERROR');
      }
   };

   const handleWhatsAppShare = () => {
      if (!header.partnerId) {
         showNotification('Please select a partner first.', 'ERROR');
         return;
      }
      const partner = partners.find(p => p.id === header.partnerId);
      if (!partner) return;

      let msg = "";

      if (type === 'SALES') {
         // Custom Format for Sales
         msg = `*Customer: ${partner.name}*\n\n`;
         msg += `*Items Purchased:*\n------------------\n`;

         rows.forEach(r => {
            // "Item Name" then "Qty" then "Item Total"
            msg += `${r.productName}\nQty: ${r.quantity}   Total: ${Number(r.grossAmount).toLocaleString()}\n\n`;
         });

         msg += `------------------\n`;
         msg += `*Grand Total: ${totalAmount.toLocaleString()}*\n`;

         // Calculate Balance
         // If editing, ledger already has the invoice. If new, we add it if Credit.
         const currentLedgerBalance = getPartnerBalance(partner.id);
         let closingBalance = currentLedgerBalance;

         if (!editId && header.paymentMode === 'CREDIT') {
            closingBalance += totalAmount;
         }

         msg += `*Total Balance: ${closingBalance.toLocaleString()}*`;

      } else {
         // Default Logic for Purchase/Quotation
         msg = `Dear ${partner.name}, please find attached `;
         if (isQuotation) msg += `Quotation`;
         else msg += `Purchase Order`;

         if (editId) {
            const inv = getInvoiceById(editId);
            if (inv) msg += ` #${inv.invoiceNo} dated ${inv.date} for Rs. ${inv.grandTotal.toLocaleString()}`;
         } else {
            msg += ` draft for Rs. ${totalAmount.toLocaleString()}`;
         }
      }

      openWhatsApp(partner.phone, msg, (err) => showNotification(err, 'ERROR'));
   };

   const handleDownloadPDF = () => {
      if (!header.partnerId) {
         showNotification('Please select a partner first.', 'ERROR');
         return;
      }

      const tempInvoice: Invoice = {
         id: editId || 'DRAFT',
         invoiceNo: editId ? getInvoiceById(editId)?.invoiceNo || 'DRAFT' : 'DRAFT',
         partnerId: header.partnerId,
         partnerName: partners.find(p => p.id === header.partnerId)?.name || '',
         date: header.date,
         dueDate: header.date,
         paymentMode: header.paymentMode,
         type: type as any,
         items: rows.map(r => ({
            productId: r.productId || '',
            productName: r.productName || '',
            brand: r.brand || '',
            quantity: Number(r.quantity) || 0,
            rate: Number(r.rate) || 0,
            discountPercent: r.discountPercent || 0,
            total: Number(r.grossAmount) || 0,
            grossAmount: Number(r.grossAmount) || 0,
            taxAmount: 0,
            scrapType: r.scrapType || 'GENUINE'
         })) as InvoiceItem[],
         grandTotal: totalAmount,
         subTotal: totalAmount,
         totalQty: totalQuantity,
         totalWeight: totalWeight,
         taxTotal: 0,
         status: 'OPEN'
      };

      generateInvoicePDF(tempInvoice, company);
   };

   const handlePrintPDF = () => {
      if (!header.partnerId) {
         showNotification('Please select a partner first.', 'ERROR');
         return;
      }

      const tempInvoice: Invoice = {
         id: editId || 'DRAFT',
         invoiceNo: editId ? getInvoiceById(editId)?.invoiceNo || 'DRAFT' : 'DRAFT',
         partnerId: header.partnerId,
         partnerName: partners.find(p => p.id === header.partnerId)?.name || '',
         date: header.date,
         dueDate: header.date,
         paymentMode: header.paymentMode,
         type: type as any,
         items: rows.map(r => ({
            productId: r.productId || '',
            productName: r.productName || '',
            brand: r.brand || '',
            quantity: Number(r.quantity) || 0,
            rate: Number(r.rate) || 0,
            discountPercent: r.discountPercent || 0,
            total: Number(r.grossAmount) || 0,
            grossAmount: Number(r.grossAmount) || 0,
            taxAmount: 0,
            scrapType: r.scrapType || 'GENUINE'
         })) as InvoiceItem[],
         grandTotal: totalAmount,
         subTotal: totalAmount,
         totalQty: totalQuantity,
         totalWeight: totalWeight,
         taxTotal: 0,
         status: 'OPEN'
      };

      generateInvoicePDF(tempInvoice, company, 'print');
   };

   const getDocTitle = () => {
      if (isQuotation) return 'SALES QUOTATION';
      if (isSales) return 'SCRAP INVOICE';
      return 'PURCHASE ORDER';
   }

   return (
      <div className="bg-[#EBE6F5] md:bg-[#EAE4F5] rounded-2xl md:rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-white/60 flex flex-col h-auto md:h-auto md:min-h-[calc(100dvh-170px)] print:h-auto print:overflow-visible print:shadow-none print:border-none uppercase-labels">

         {/* PRINT ONLY HEADER */}
         <div className="print-only p-8 pb-0">
            <div className="flex justify-between items-start border-b-2 border-slate-800 pb-6 mb-6">
               <div>
                  <img src={company.logoUrl || "/logo.png"} alt="Logo" className="h-16 mb-2 object-contain" onError={(e: any) => e.target.style.display = 'none'} />
                  <h1 className="text-2xl font-bold text-slate-900">{company.name}</h1>
                  <p className="text-sm text-slate-600 whitespace-pre-line">{company.address}</p>
                  <p className="text-sm text-slate-600 mt-1">Phone: {company.phone}</p>
               </div>
               <div className="text-right">
                  <h2 className="text-3xl font-extrabold text-slate-800 uppercase tracking-widest mb-1">{getDocTitle()}</h2>
                  <div className="text-sm text-slate-500 font-bold mb-4">#{editId ? getInvoiceById(editId)?.invoiceNo : 'DRAFT'}</div>

                  <div className="text-left bg-slate-50 p-3 rounded border border-slate-200 w-64">
                     <div className="text-xs text-slate-400 font-bold uppercase mb-1">Scrap Buyer</div>
                     <div className="font-bold text-slate-800">{partners.find(p => p.id === header.partnerId)?.name || 'Select Partner'}</div>
                     <div className="text-xs text-slate-500">{partners.find(p => p.id === header.partnerId)?.city || ''}</div>
                  </div>
               </div>
            </div>
         </div>

         {/* 1. DOCUMENT HEADER (Mockup Refined) */}
         <div className="p-4 md:p-8 no-print space-y-4 max-w-lg mx-auto xl:max-w-none">
            {/* Header Icons & Title */}
            <div className="flex justify-between items-center lg:hidden mb-4 pt-2">
               <button onClick={onCancel} className="w-10 h-10 rounded-full bg-[#EAE8F2] flex items-center justify-center text-slate-600 active:scale-95 transition-all border border-white/50 shadow-sm">
                  <ArrowRight className="rotate-180" size={20} />
               </button>
               <div className="text-center">
                  <h2 className="text-[22px] font-black text-slate-800 leading-tight tracking-tight">{getDocTitle()}</h2>
                  <p className="text-xs font-medium text-slate-500 mt-1">Create and manage {isSales ? 'customer ' : ''}invoices</p>
               </div>
               <button className="w-10 h-10 rounded-full bg-[#EAE8F2] flex items-center justify-center text-slate-600 active:scale-95 transition-all border border-white/50 shadow-sm">
                  <Users size={20} />
               </button>
            </div>

            {/* Unified Document Header - Optimized for small space */}
            <div className="bg-white/70 backdrop-blur-md border border-white opacity-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-[24px] p-4 lg:hidden space-y-3">
               <div className="flex justify-between items-center pb-2 border-b border-slate-100/50">
                  <span className="text-[12px] font-black text-slate-400 uppercase tracking-widest">Document Setup</span>
                  {header.partnerId && (
                     <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black ${ currentBalance > 0 ? 'bg-rose-50 text-rose-600' : currentBalance < 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                        <span className="text-[8px] uppercase tracking-widest opacity-70">Balance</span>
                        Rs. {Math.abs(currentBalance).toLocaleString()}
                     </div>
                  )}
               </div>

               <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase pl-1">Partner</label>
                  <div className="h-9 relative flex items-center bg-white rounded-xl shadow-sm border border-slate-100/50 overflow-hidden">
                     <PartnerSearchSelect
                        partners={partners}
                        value={header.partnerId}
                        onChange={val => {
                           setHeader({ ...header, partnerId: val });
                           setCurrentBalance(getPartnerBalance(val));
                        }}
                        disabled={readOnly}
                        placeholder="Select Contact..."
                        plain={true}
                     />
                  </div>
               </div>

               <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                     <label className="text-[10px] font-bold text-slate-400 uppercase pl-1">Date</label>
                     <div className="relative">
                        <input
                           disabled={readOnly}
                           type="date"
                           className="w-full text-[13px] font-bold h-9 rounded-xl px-3 bg-white border border-slate-100 shadow-sm focus:outline-none text-slate-800 appearance-none"
                           value={header.date}
                           onChange={e => setHeader({ ...header, date: e.target.value })}
                        />
                        <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
                     </div>
                  </div>
                  <div className="space-y-1">
                     <label className="text-[10px] font-bold text-slate-400 uppercase pl-1">Reference</label>
                     <input
                        disabled={readOnly}
                        type="text"
                        className="w-full text-[13px] h-9 rounded-xl px-3 bg-white border border-slate-100 shadow-sm focus:outline-none placeholder-slate-300 font-bold"
                        placeholder="Ref #"
                        value={header.narration}
                        onChange={e => setHeader({ ...header, narration: e.target.value })}
                     />
                  </div>
               </div>
            </div>

            {/* Desktop Only Header Group */}
            <div className="hidden xl:block mt-2 mb-2 rounded-3xl border border-[#e7ddff] dark:border-[#3b3350] bg-gradient-to-r from-white/90 to-[#f7f1ff]/80 dark:from-[#181826] dark:to-[#201a34] p-5 shadow-[0_14px_36px_-24px_rgba(145,70,255,0.65)]">
               <div className="flex items-start justify-between gap-5 mb-4">
                  <div>
                     <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#8d75bf]">Document</p>
                     <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1">{isSales ? 'Scrap Invoice' : 'Scrap Bill'} Workspace</h3>
                  </div>
                  {header.partnerId && (
                     <div className={`flex flex-col items-end gap-0.5`}>
                        <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">{isSales ? 'Customer' : 'Supplier'} Balance</span>
                        <span className={`text-lg font-black tabular-nums ${ currentBalance > 0 ? 'text-rose-600' : currentBalance < 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                           Rs. {Math.abs(currentBalance).toLocaleString()}
                        </span>
                        <span className="text-[8px] text-slate-400">{currentBalance > 0 ? '(owes you)' : currentBalance < 0 ? '(you owe)' : '(settled)'}</span>
                     </div>
                  )}
               </div>
               <div className="grid grid-cols-12 gap-4">
                  <div className="col-span-4">
                     <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 uppercase block mb-1.5 pl-1">Customer / Supplier</label>
                     <div className="h-11 rounded-2xl bg-white dark:bg-neutral-900 border border-[#e3d7ff] dark:border-[#443a60] shadow-sm overflow-hidden focus-within:ring-2 focus-within:ring-[#9146ff]/25 flex items-center">
                        <PartnerSearchSelect
                           partners={partners}
                           value={header.partnerId}
                           onChange={val => {
                              setHeader({ ...header, partnerId: val });
                              setCurrentBalance(getPartnerBalance(val));
                           }}
                           disabled={readOnly}
                           placeholder={isSales ? "Select Customer..." : "Select Supplier..."}
                           plain={true}
                        />
                     </div>
                  </div>
                  <div className="col-span-2">
                     <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 uppercase block mb-1.5 pl-1">Transaction Date</label>
                     <input
                        disabled={readOnly}
                        type="date"
                        className="erp-input w-full h-11 px-4 rounded-2xl bg-white dark:bg-neutral-900 border border-[#e3d7ff] dark:border-[#443a60] text-sm font-bold shadow-sm focus:border-[#9146ff] focus:ring-2 focus:ring-[#9146ff]/20 transition-all text-slate-800 dark:text-white"
                        value={header.date}
                        onChange={e => setHeader({ ...header, date: e.target.value })}
                     />
                  </div>
                  <div className="col-span-2">
                     <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 uppercase block mb-1.5 pl-1">{isSales ? 'Customer' : 'Supplier'} Balance</label>
                     <div className={`h-11 rounded-2xl flex items-center px-4 border font-black text-sm tabular-nums ${ currentBalance > 0 ? 'bg-rose-50 border-rose-200 text-rose-600 dark:bg-rose-900/20 dark:border-rose-800 dark:text-rose-400' : currentBalance < 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-600 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-400' : 'bg-slate-50 border-slate-200 text-slate-400 dark:bg-neutral-900 dark:border-neutral-800'}`}>
                        {header.partnerId ? `Rs. ${Math.abs(currentBalance).toLocaleString()}` : '— Select partner'}
                     </div>
                  </div>
                  <div className="col-span-4">
                     <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 uppercase block mb-1.5 pl-1">Reference / Notes</label>
                     <input
                        disabled={readOnly}
                        type="text"
                        className="erp-input w-full h-11 px-4 rounded-2xl bg-white dark:bg-neutral-900 border border-[#e3d7ff] dark:border-[#443a60] text-sm font-bold shadow-sm focus:border-[#9146ff] focus:ring-2 focus:ring-[#9146ff]/20 transition-all text-slate-800 dark:text-white"
                        placeholder="PO#, Reference, Note..."
                        value={header.narration}
                        onChange={e => setHeader({ ...header, narration: e.target.value })}
                     />
                  </div>
               </div>
            </div>
         </div>

         {/* 2. EXCEL GRID / MOBILE CARDS */}
         <div ref={tableContainerRef} className="flex-1 bg-white relative print:overflow-visible print:h-auto custom-scrollbar border-b border-slate-100">
            {/* MOBILE COMPACT VIEW (Mockup Specific) */}
            <div className="xl:hidden px-4 md:px-8 space-y-4 max-w-2xl mx-auto mt-4">
               <div className="bg-white/70 backdrop-blur-md border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-[24px] overflow-hidden">
                  <div className="p-5 pb-0 flex justify-between items-center mb-0">
                     <h3 className="text-[16px] font-bold text-slate-900 leading-none">Scrap Items</h3>
                     <ShoppingCart size={20} className="text-slate-700" strokeWidth={2} />
                  </div>

                  {/* COMPACT TABLE VIEW */}
                  {/* COMPACT CARD VIEW (Editable Fields) */}
                  <div className="mt-4 pb-2 w-full shrink-0 flex flex-col gap-4 px-4">
                     {rows.length === 0 && (
                        <div className="py-10 text-center text-slate-400 italic text-[15px]">No items added yet.</div>
                     )}
                     {rows.map((row, i) => {
                        const product = products.find(p => p.id === row.productId);
                        return (
                           <div key={i} className="flex flex-col bg-white border-2 border-slate-50 shadow-[0_4px_20px_rgba(0,0,0,0.03)] rounded-[28px] p-4 relative group mb-1">
                              {!readOnly && (
                                 <button onClick={() => removeRow(i)} className="absolute -top-3 -right-3 w-9 h-9 bg-white border border-slate-100 shadow-xl rounded-full flex items-center justify-center text-red-500 z-10 active:scale-75 transition-all">
                                    <Trash2 size={16} />
                                 </button>
                              )}
                              {/* S# indicator and Metadata tags enlarged */}
                              <div className="flex items-center gap-3 mb-4">
                                 <div className="w-9 h-9 bg-gradient-to-br from-[#9146ff] to-indigo-600 text-white rounded-full flex items-center justify-center font-black text-sm shadow-md shrink-0">
                                    {i + 1}
                                 </div>
                                 <div className="flex flex-wrap gap-1.5">
                                    <span className={`text-[10px] font-black px-2.5 py-1.5 rounded-lg border border-slate-200/50 ${product && product.stockQuantity > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-rose-50 text-rose-700 border-rose-100'}`}>STOCK: {product?.stockQuantity || '0'} kg</span>
                                    {row.quantity > 0 && <span className="bg-[#9146ff]/10 text-[#7b46db] text-[10px] font-black px-2.5 py-1.5 rounded-lg border border-[#9146ff]/20">{row.quantity} KG</span>}
                                 </div>
                              </div>

                              {/* Main Editable Fields - Redesigned for Mobile Spaciousness */}
                              <div className="space-y-3 mb-4">
                                 {/* Row 1: Scrap Item */}
                                 <div className="flex flex-col gap-1.5 w-full">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Scrap Item</label>
                                    <div className="h-[52px] bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-[1.25rem] flex items-center overflow-hidden focus-within:border-[#9146ff] focus-within:ring-4 focus-within:ring-[#9146ff]/10 shadow-sm transition-all group">
                                       <ItemSearchSelect
                                          products={products}
                                          value={row.productId || ''}
                                          onChange={(val) => updateRow(i, 'productId', val)}
                                          disabled={readOnly}
                                          placeholder="Select Scrap Item..."
                                          plain={true}
                                       />
                                    </div>
                                 </div>

                                 {/* Down Arrow pointing to Condition Toggle */}
                                 {row.productId && (
                                    <div className="flex justify-center items-center my-1 animate-bounce">
                                       <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 shadow-sm">
                                          <ArrowRight className="rotate-90 text-[#9146ff]" size={11} strokeWidth={3} />
                                       </div>
                                    </div>
                                 )}

                                 {/* Row 2: Scrap Condition Toggle (Only show if item is selected) */}
                                 {row.productId && (
                                    <div className="flex flex-col gap-1.5 w-full animate-in fade-in slide-in-from-top-1 duration-200">
                                       <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Scrap Condition</label>
                                       <div className="h-[52px] flex gap-2">
                                          <button
                                             type="button"
                                             disabled={readOnly}
                                             onClick={() => updateRow(i, 'scrapType', 'GENUINE')}
                                             className={`flex-1 h-full rounded-[1.25rem] border-2 flex items-center justify-center gap-2 font-black text-[11px] uppercase tracking-widest transition-all duration-200 active:scale-95 ${
                                                row.scrapType === 'GENUINE'
                                                   ? 'bg-emerald-500 border-emerald-500 text-white shadow-lg shadow-emerald-200'
                                                   : 'bg-white border-slate-200 text-slate-400 hover:border-emerald-300 hover:text-emerald-600 hover:bg-emerald-50'
                                             }`}
                                          >
                                             <span className="text-base leading-none">🔋</span>
                                             Genuine
                                             {row.scrapType === 'GENUINE' && (
                                                <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" fill="white" fillOpacity="0.25"/><path d="M5 8l2.5 2.5L11 5.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                                             )}
                                          </button>
                                          <button
                                             type="button"
                                             disabled={readOnly}
                                             onClick={() => updateRow(i, 'scrapType', 'REPAIR')}
                                             className={`flex-1 h-full rounded-[1.25rem] border-2 flex items-center justify-center gap-2 font-black text-[11px] uppercase tracking-widest transition-all duration-200 active:scale-95 ${
                                                row.scrapType === 'REPAIR'
                                                   ? 'bg-amber-500 border-amber-500 text-white shadow-lg shadow-amber-200'
                                                   : 'bg-white border-slate-200 text-slate-400 hover:border-amber-300 hover:text-amber-600 hover:bg-amber-50'
                                             }`}
                                          >
                                             <span className="text-base leading-none">🔧</span>
                                             Repair
                                             {row.scrapType === 'REPAIR' && (
                                                <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" fill="white" fillOpacity="0.25"/><path d="M5 8l2.5 2.5L11 5.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                                             )}
                                          </button>
                                       </div>
                                    </div>
                                 )}

                                 {/* Down Arrow pointing to QTY/Rate fields */}
                                 {row.productId && row.scrapType && (
                                    <div className="flex justify-center items-center my-1 animate-bounce">
                                       <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 shadow-sm">
                                          <ArrowRight className="rotate-90 text-[#9146ff]" size={11} strokeWidth={3} />
                                       </div>
                                    </div>
                                 )}

                                 {/* Row 3: QTY (KG) + Rate/KG (Only show if scrapType is selected) */}
                                 {row.productId && row.scrapType && (
                                    <div className="grid grid-cols-2 gap-3 animate-in fade-in slide-in-from-top-1 duration-200">
                                       <div className="flex flex-col gap-1.5">
                                          <label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest pl-1">⚖ QTY (KG)</label>
                                          <div className="h-[52px] bg-emerald-50/60 dark:bg-emerald-900/10 border-2 border-emerald-100 dark:border-emerald-900/30 rounded-xl flex items-center overflow-hidden w-full focus-within:bg-white dark:focus-within:bg-slate-800 focus-within:border-emerald-500 focus-within:ring-4 focus-within:ring-emerald-500/20 transition-all">
                                             <input
                                                disabled={readOnly}
                                                type="number"
                                                className="w-full bg-transparent text-[15px] font-black text-right px-4 focus:outline-none p-0 text-emerald-700 dark:text-emerald-300 font-mono"
                                                value={row.quantity || ''}
                                                onChange={e => updateRow(i, 'quantity', e.target.value)}
                                                onFocus={(e) => e.target.select()}
                                                placeholder="0.00"
                                             />
                                             <span className="pr-3 text-[11px] font-black text-emerald-500">KG</span>
                                          </div>
                                       </div>

                                       <div className="flex flex-col gap-1.5">
                                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Rate / KG</label>
                                          <div className="h-[52px] bg-slate-50 dark:bg-slate-900/50 border-2 border-slate-100 dark:border-slate-800 rounded-xl flex items-center relative overflow-hidden w-full focus-within:bg-white dark:focus-within:bg-slate-800 focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-400/20 transition-all">
                                             <span className="pl-3 text-[10px] font-black text-slate-400">Rs.</span>
                                             <input
                                                disabled={readOnly}
                                                type="number"
                                                className="w-full bg-transparent text-[15px] font-black text-right pr-4 pl-2 focus:outline-none p-0 text-slate-800 dark:text-slate-100 font-mono"
                                                value={row.rate || ''}
                                                onChange={e => updateRow(i, 'rate', e.target.value)}
                                                placeholder="0.00"
                                             />
                                          </div>
                                       </div>
                                    </div>
                                 )}
                              </div>
                              
                              {/* Total Output */}
                              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-2 flex justify-between items-center px-2">
                                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg">Line Total</span>
                                 <span className="text-[18px] font-black text-slate-800 dark:text-white flex items-center">
                                    <span className="text-[10px] text-slate-400 mr-1.5"></span>
                                    {(row.grossAmount || 0).toLocaleString()}
                                 </span>
                              </div>
                           </div>
                        );
                     })}
                  </div>

                  {/* Add Line Button - Scaled Down */}
                  {!readOnly && (
                     <div className="flex justify-start mt-3 mb-6 relative z-10 px-5">
                        <button 
                           onClick={addRow} 
                           className="h-[34px] px-4 bg-gradient-to-r from-[#9146ff] to-indigo-600 rounded-full text-white font-black text-[11px] uppercase tracking-wider shadow-md shadow-[#9146ff]/30 flex items-center justify-center gap-1.5 active:scale-95 transition-all w-auto"
                        >
                           <Plus size={14} strokeWidth={3} />
                           <span>Add Item</span>
                        </button>
                     </div>
                  )}
               </div>
            </div>

            {/* DESKTOP TABLE VIEW (Shown on lg and up) */}
            <div className="hidden xl:block min-w-[1250px] overflow-auto max-h-full bg-gradient-to-b from-white to-[#faf7ff] dark:from-[#141420] dark:to-[#171728]">
               <table className="w-full text-left border-collapse table-fixed">
                  <thead className="sticky top-0 z-20 bg-[#f0e8ff] dark:bg-[#2a2340] shadow-sm border-b border-[#d8c7ff] dark:border-[#3f355f]">
                     <tr>
                        <th className="py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-12 text-center border-r border-slate-300/50 dark:border-neutral-700/50">#</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-[22%] border-r border-slate-300/50 dark:border-neutral-700/50">Scrap Item</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-[16%] border-r border-slate-300/50 dark:border-neutral-700/50">Condition</th>
                        <th className="py-3 px-4 text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase w-[18%] text-right border-r border-slate-300/50 dark:border-neutral-700/50">⚖ QTY (KG)</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-[18%] text-right border-r border-slate-300/50 dark:border-neutral-700/50">Rate / KG</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-[20%] text-right">Total (Rs.)</th>
                        <th className="py-3 px-4 w-12 text-center print-hide"></th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {rows.map((row, i) => {
                        const product = products.find(p => p.id === row.productId);
                        return (
                           <tr key={i} className="group hover:bg-[#f5efff] dark:hover:bg-[#26203a] transition-colors">
                              <td className="py-3 px-4 text-center text-[11px] text-slate-400 font-mono font-bold tracking-widest">{i + 1}</td>
                              <td className="p-0 h-12">
                                 <ItemSearchSelect
                                    products={products}
                                    value={row.productId || ''}
                                    onChange={(val) => updateRow(i, 'productId', val)}
                                    disabled={readOnly}
                                    plain={true}
                                 />
                              </td>
                              <td className="p-0 border-r border-slate-100 dark:border-neutral-800">
                                 <select
                                    disabled={readOnly || !row.productId}
                                    className="w-full h-12 px-3 bg-transparent outline-none font-bold text-sm text-slate-700 dark:text-slate-200 cursor-pointer"
                                    value={row.scrapType || ''}
                                    onChange={e => updateRow(i, 'scrapType', e.target.value)}
                                 >
                                    <option value="" disabled className="dark:bg-neutral-900">Select Condition...</option>
                                    <option value="GENUINE" className="dark:bg-neutral-900">🔋 Genuine</option>
                                    <option value="REPAIR" className="dark:bg-neutral-900">🔧 Repair</option>
                                 </select>
                              </td>
                              <td className="p-0 bg-emerald-50/50 dark:bg-emerald-900/10 border-r border-slate-100 dark:border-neutral-800">
                                 <div className="flex items-center h-12">
                                    <input
                                       disabled={readOnly || !row.productId}
                                       type="number"
                                       className={`excel-input w-full h-12 px-3 text-right bg-transparent outline-none font-mono text-emerald-700 dark:text-emerald-300 font-black text-sm ${(readOnly || !row.productId) ? 'cursor-default opacity-40' : ''}`}
                                       value={row.quantity || ''}
                                       placeholder="0.00"
                                       onChange={e => updateRow(i, 'quantity', e.target.value)}
                                    />
                                    <span className="pr-3 text-[10px] font-black text-emerald-500 shrink-0">KG</span>
                                 </div>
                              </td>
                              <td className="p-0 border-r border-slate-100 dark:border-neutral-800">
                                 <div className="flex items-center h-12">
                                    <span className="pl-3 text-[10px] font-black text-slate-400 shrink-0">Rs.</span>
                                    <input
                                       disabled={readOnly || !row.productId}
                                       type="number"
                                       className={`excel-input w-full h-12 px-2 text-right bg-transparent outline-none font-mono text-slate-800 dark:text-white font-black ${(readOnly || !row.productId) ? 'cursor-default opacity-40' : ''}`}
                                       value={row.rate || ''}
                                       placeholder="0.00"
                                       onChange={e => updateRow(i, 'rate', e.target.value)}
                                    />
                                 </div>
                              </td>
                              <td className="py-3 px-4 text-right font-black text-slate-800 dark:text-white bg-[#f5efff]/80 dark:bg-[#241d36]/55">
                                 {(row.grossAmount || 0).toLocaleString()}
                              </td>
                              <td className="py-2 px-2 text-center print-hide">
                                 {!readOnly && <button onClick={() => removeRow(i)} className="text-slate-300 hover:text-red-500 transition-colors p-1"><Trash2 size={14} /></button>}
                              </td>
                           </tr>
                        );
                     })}
                     {!readOnly && (
                        <tr className="print-hide">
                           <td colSpan={7} className="p-2 bg-[#f7f1ff] dark:bg-[#211a34] border-t border-[#e3d7ff] dark:border-[#40345f]">
                              <button onClick={addRow} className="flex items-center text-xs font-bold text-[#7b46db] hover:text-[#6d28d9] px-3 py-1.5 rounded-full hover:bg-[#ede2ff] dark:hover:bg-[#312650] transition-colors">
                                 <Plus size={14} className="mr-1" /> Add Scrap Item
                              </button>
                           </td>
                        </tr>
                     )}
                  </tbody>
               </table>
            </div>
         </div>

         {/* 3. FOOTER TOTALS / SUMMARY (Mobile Optimized) */}
         <div className="xl:hidden px-4 md:px-8 space-y-4 pb-[104px] pt-4 max-w-2xl mx-auto">
            {/* Payment Instructions Card */}
            <div className="bg-white/70 backdrop-blur-md border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-[24px] p-5">
               <label className="text-[15px] font-bold text-slate-900 block mb-3">Payment Instructions</label>
               <textarea
                  disabled={readOnly}
                  rows={2}
                  className="w-full bg-white border border-slate-100/50 shadow-sm rounded-3xl p-4 text-[15px] font-medium text-slate-800 placeholder-slate-400 focus:outline-none resize-none"
                  placeholder="Notes or payment instructions..."
                  value={header.narration}
                  onChange={e => setHeader({ ...header, narration: e.target.value })}
               ></textarea>
            </div>

            {/* Summary Card */}
            <div className="bg-gradient-to-br from-[#f7f1ff] to-white border-2 border-[#e7ddff] shadow-md rounded-[32px] p-6 mb-4">
               <h3 className="text-[16px] font-black text-slate-900 mb-4 border-b border-[#e7ddff] pb-2 uppercase tracking-widest">Scrap Summary</h3>
               
               <div className="space-y-3">
                  {/* Total KG — most important */}
                  <div className="flex justify-between items-center bg-emerald-50 border border-emerald-100 rounded-2xl px-4 py-3">
                     <div className="flex items-center gap-2">
                        <span className="text-[18px]">⚖</span>
                        <span className="text-[14px] font-black text-emerald-800 uppercase tracking-tight">Total KG</span>
                     </div>
                     <span className="text-[22px] font-black text-emerald-700 tabular-nums">{(totalQuantity || 0).toFixed(2)} KG</span>
                  </div>
                  {/* Partner Balance */}
                  {header.partnerId && (
                     <div className={`flex justify-between items-center rounded-2xl px-4 py-3 border ${ currentBalance > 0 ? 'bg-rose-50 border-rose-100' : currentBalance < 0 ? 'bg-blue-50 border-blue-100' : 'bg-slate-50 border-slate-100'}`}>
                        <span className="text-[13px] font-black text-slate-600 uppercase">{isSales ? 'Customer' : 'Supplier'} Balance</span>
                        <span className={`text-[16px] font-black tabular-nums ${ currentBalance > 0 ? 'text-rose-600' : currentBalance < 0 ? 'text-blue-600' : 'text-slate-400'}`}>Rs. {Math.abs(currentBalance).toLocaleString()}</span>
                     </div>
                  )}
                  <div className="pt-3 border-t border-[#e7ddff] mt-1 flex justify-between items-center">
                     <span className="text-[16px] font-black text-slate-900 uppercase">Grand Total</span>
                     <span className="text-[28px] font-black text-[#9146ff] drop-shadow-sm">{(totalAmount || 0).toLocaleString()}</span>
                  </div>
               </div>
               <div className="flex gap-2 no-print pt-6">
                  <button onClick={handleDownloadPDF} className="w-10 h-10 bg-white border border-slate-200 shadow-sm rounded-full flex items-center justify-center active:scale-95 transition-all text-slate-600">
                     <Download size={18} />
                  </button>
                  <button onClick={handleWhatsAppShare} className="w-10 h-10 bg-white border border-slate-200 shadow-sm rounded-full flex items-center justify-center active:scale-95 transition-all text-[#A171EE]">
                     <MessageCircle size={18} />
                  </button>
                  {!readOnly && (
                     <button 
                        onClick={handleSave} 
                        disabled={rows.length === 0 || !header.partnerId}
                        className="flex-1 bg-[#9146ff] h-10 rounded-full active:scale-95 transition-all text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-[0_4px_12px_-3px_rgba(145, 70, 255, 0.4)] disabled:opacity-50 border-none px-4"
                     >
                        <Save size={16} strokeWidth={2.5} />
                        <span>Save Scrap Record</span>
                     </button>
                  )}
               </div>
            </div>
         </div>

         {/* Desktop Only Footer Totals */}
         <div className="hidden xl:block bg-gradient-to-r from-[#f6f1ff] to-[#efe6ff] dark:from-[#141323] dark:to-[#1d1a30] border-t border-[#e0d1ff] dark:border-[#3b3350] p-6 z-20 print-hide relative">
            <div className="flex justify-between items-stretch gap-6 max-w-[1400px] mx-auto">
                <div className="flex-1 flex flex-col">
                   <label className="text-[12px] font-black text-slate-700 dark:text-slate-300 uppercase mb-2 pl-1">Notes & Instructions</label>
                   <textarea
                      disabled={readOnly}
                      className="w-full flex-1 bg-white dark:bg-neutral-800 border border-[#dcccff] dark:border-[#443a60] rounded-2xl p-4 text-sm font-semibold text-slate-800 dark:text-slate-200 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#9146ff]/25 transition-all resize-none"
                      placeholder="Enter notes..."
                      value={header.narration}
                      onChange={e => setHeader({ ...header, narration: e.target.value })}
                   />
                </div>
                <div className="w-[420px] bg-white/95 dark:bg-[#1b1a2a] rounded-2xl p-6 shadow-[0_18px_36px_-24px_rgba(145,70,255,0.85)] border border-[#dcccff] dark:border-[#443a60] flex flex-col justify-between">
                   <div className="space-y-3">
                      <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-neutral-700">
                         <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Total Count</span>
                         <span className="text-sm font-black text-slate-800 dark:text-white px-2 py-1 bg-[#f1e9ff] dark:bg-[#352b55] rounded-md">{totalQuantity} Units</span>
                      </div>
                      <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-neutral-700">
                         <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Gross Weight</span>
                         <span className="text-sm font-black text-slate-800 dark:text-white px-2 py-1 bg-[#f1e9ff] dark:bg-[#352b55] rounded-md">{(totalWeight || 0).toFixed(1)} Kg</span>
                      </div>
                   </div>
                   <div className="mt-4 pt-2 flex justify-between items-end">
                      <span className="text-xs font-black text-slate-500 uppercase">Grand Total</span>
                      <span className="text-3xl font-black text-[#7b46db] dark:text-[#d7c1ff] tabular-nums leading-none">{totalAmount.toLocaleString()}</span>
                   </div>
                   <div className="flex gap-2 pt-6 mt-4 border-t border-slate-100 dark:border-neutral-700">
                      <button onClick={onCancel} className="w-10 h-10 flex items-center justify-center bg-slate-100 dark:bg-neutral-700 rounded-full hover:bg-slate-200 dark:hover:bg-neutral-600 text-slate-600 dark:text-slate-200 transition-all">
                         <X size={18} />
                      </button>
                      <button onClick={handleDownloadPDF} className="w-10 h-10 flex items-center justify-center bg-[#f1e9ff] dark:bg-[#352b55] rounded-full hover:bg-[#e8dcff] dark:hover:bg-[#413366] text-[#7b46db] dark:text-[#d7c1ff] transition-all">
                         <Download size={16} />
                      </button>
                      <button onClick={handleWhatsAppShare} className="w-10 h-10 flex items-center justify-center bg-[#f1e9ff] dark:bg-[#352b55] rounded-full hover:bg-[#e8dcff] dark:hover:bg-[#413366] text-[#7b46db] dark:text-[#d7c1ff] transition-all">
                         <MessageCircle size={16} />
                      </button>
                      {!readOnly && (
                         <button onClick={handleSave} className="flex-1 h-10 bg-gradient-to-r from-[#9146ff] to-[#7b46db] hover:from-[#8540ef] hover:to-[#6d35d2] text-white font-black uppercase tracking-widest rounded-full text-[10px] shadow-[0_10px_22px_-12px_rgba(145,70,255,0.95)] transition-all flex items-center justify-center gap-2">
                            <Save size={14} /> Save Record
                         </button>
                      )}
                      {readOnly && (
                         <button onClick={handlePrintPDF} className="flex-1 h-10 bg-slate-800 hover:bg-slate-700 dark:bg-slate-200 dark:hover:bg-white text-white dark:text-slate-900 font-black uppercase tracking-widest rounded-full text-[10px] shadow transition-all flex items-center justify-center gap-2">
                            <Download size={14} /> Print Record
                         </button>
                      )}
                   </div>
                </div>
            </div>
         </div>

         {/* Redundant Mobile Bottom Navigation Removed - Handled by Global App Bar */}
      </div>
   );
};

export default Sales;
