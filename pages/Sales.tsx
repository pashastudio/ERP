
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
   Plus, Search, Users, FileText, Trash2, Save, X, Edit2, ChevronDown, Calendar, FileBox, Printer, BarChart3, Filter, ArrowRight, FileCheck, Eye, MessageCircle, AlertTriangle, ShieldAlert, Info, Download, Upload
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
   getPartners, getProducts, getBrands, createSalesInvoice, createPurchaseInvoice, getInvoices, getInvoicesPaginated, getInvoiceById, updateSalesInvoice, updatePurchaseInvoice, createPartner, updatePartner, getEntityLedger, getLedgerEntries, getPartnerBalance, getCompanyProfile, createQuotation, updateQuotation, checkEditPermission, deletePartner, deleteInvoice, getSessionUser
} from '../services/erpService';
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
      title = isSales ? 'Sales Invoices' : 'Purchase Bills';
      subtitle = isSales ? 'Create and manage customer invoices' : 'Record and track supplier bills';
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
      title = isSales ? 'Daily Sales Report' : 'Daily Purchase Report';
      subtitle = 'Track daily invoices and transactions';
   }

   return (
      <div className="h-full flex flex-col space-y-6">
         {/* Dynamic Header - Tabs Removed */}
         <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 no-print border-b border-slate-200 pb-4">
            <div>
               <h2 className="text-3xl font-heading font-extrabold text-slate-800 tracking-tight flex items-center">
                  {title}
               </h2>
               <p className="text-slate-500 font-medium text-sm mt-1">
                  {subtitle}
               </p>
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
   const docTitle = invoice.type === 'QUOTATION' ? 'SALES QUOTATION' : (invoice.type === 'SALES' ? 'INVOICE' : 'PURCHASE ORDER');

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
   doc.text("BILL TO", 25, 67);
   doc.setFontSize(12);
   doc.setTextColor(40);
   doc.text(invoice.partnerName || 'N/A', 25, 75);

   // 4. Table
   const tableData = invoice.items.map((item, index) => [
      index + 1,
      item.productName || '-',
      item.brand || '-',
      item.quantity || 0,
      item.rate?.toLocaleString() || '0',
      item.discountPercent || 0,
      item.total?.toLocaleString() || '0'
   ]);

   autoTable(doc, {
      startY: 100,
      head: [['#', 'Item Details', 'Brand', 'Qty', 'Price', 'Disc%', 'Total']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
         0: { cellWidth: 10 },
         1: { cellWidth: 'auto' },
         2: { cellWidth: 25 },
         3: { cellWidth: 20, halign: 'right' },
         4: { cellWidth: 30, halign: 'right' },
         5: { cellWidth: 20, halign: 'right' },
         6: { cellWidth: 35, halign: 'right' },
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
   doc.text("Generated by PASHA ERP", pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });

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

            <div className="grid grid-cols-2 gap-4">
               <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Owner Name</label>
                  <input type="text" value={form.ownerName} onChange={e => updateField('ownerName', e.target.value)} className="w-full border border-slate-300 rounded-lg p-3 outline-none" placeholder="Owner Name" />
               </div>
               <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Phone Number</label>
                  <input type="text" value={form.phone} onChange={e => updateField('phone', e.target.value)} className="w-full border border-slate-300 rounded-lg p-3 outline-none" placeholder="0300-1234567" />
               </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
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
                  <span className={`absolute left-4 top-1/2 -translate-y-1/2 font-bold text-lg ${isOpeningBalanceDisabled ? 'text-slate-300' : 'text-blue-400'}`}>Rs.</span>
               </div>
               <p className="text-xs text-slate-500 mt-2 flex items-center gap-1">
                  <Info size={14} className="text-blue-500" />
                  {isCustomer ? "Positive: Customer owes you (Debit). Negative: You owe customer (Credit)." : "Positive: You owe supplier (Credit). Negative: Supplier owes you (Debit)."}
               </p>
            </div>
         </div>

         <div className="flex justify-end gap-3 mt-8">
            <button onClick={() => { setIsDirty(false); onCancel(); }} className="px-5 py-2.5 rounded-lg font-bold text-slate-600 hover:bg-slate-100 transition-colors">Cancel</button>
            <button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-2.5 rounded-lg font-bold shadow-lg shadow-blue-600/20 transition-all">Save {isCustomer ? 'Customer' : 'Supplier'}</button>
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
         <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm no-print">
            <div className="relative w-72">
               <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
               <input
                  type="text"
                  placeholder={`Search ${isSales ? 'Customers' : 'Suppliers'}...`}
                  className="w-full pl-10 pr-4 py-2 border-none bg-slate-100 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
               />
            </div>
            <div className="flex space-x-2">
               <button onClick={handleDownloadTemplate} className="bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 px-4 py-2.5 rounded-xl text-sm font-bold flex items-center transition-colors">
                  <Download size={18} className="mr-2" /> Template
               </button>
               <label className="cursor-pointer bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 px-4 py-2.5 rounded-xl text-sm font-bold flex items-center transition-colors">
                  <Upload size={18} className="mr-2" /> Upload
                  <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleFileUpload} />
               </label>
               <button onClick={handleCreate} className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-blue-600/20 flex items-center transition-transform active:scale-95">
                  <Plus size={18} className="mr-2" /> Add {isSales ? 'Customer' : 'Supplier'}
               </button>
            </div>
         </div>

         <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
               <table className="w-full text-left min-w-[800px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-bold">
                     <tr>
                        <th className="px-6 py-4">{isSales ? 'Business Name' : 'Supplier Name'}</th>
                        <th className="px-6 py-4">Owner Name</th>
                        <th className="px-6 py-4">Phone</th>
                        <th className="px-6 py-4">City</th>
                        <th className="px-6 py-4 text-right">Balance</th>
                        <th className="px-6 py-4 text-center">Action</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {filteredPartners.length === 0 ? (
                        <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-400 italic">No partners found.</td></tr>
                     ) : filteredPartners.map(p => {
                        const bal = getPartnerBalance(p.id);
                        return (
                           <tr key={p.id} className="hover:bg-blue-50/30 transition-colors group">
                              <td className="px-6 py-4 font-bold text-slate-800">{p.name}</td>
                              <td className="px-6 py-4 text-sm text-slate-600">{p.ownerName || '-'}</td>
                              <td className="px-6 py-4 text-sm text-slate-600 font-mono">{p.phone || '-'}</td>
                              <td className="px-6 py-4 text-sm text-slate-600">{p.city || '-'}</td>
                              <td className="px-6 py-4 text-right font-mono font-bold text-slate-700">
                                 {bal !== 0 ? Math.abs(bal).toLocaleString() : '-'} <span className="text-[10px] text-slate-400 font-normal">{bal > 0 ? 'Dr' : bal < 0 ? 'Cr' : ''}</span>
                              </td>
                              <td className="px-6 py-4 text-center">
                                 <div className="flex justify-center space-x-2">
                                    <button onClick={() => handleEdit(p.id)} className="p-2 text-slate-400 hover:text-blue-600 transition-colors hover:bg-blue-50 rounded-lg" title="Edit">
                                       <Edit2 size={16} />
                                    </button>
                                    <button onClick={() => handleDelete(p.id)} className="p-2 text-slate-400 hover:text-red-600 transition-colors hover:bg-red-50 rounded-lg" title="Delete">
                                       <Trash2 size={16} />
                                    </button>
                                 </div>
                              </td>
                           </tr>
                        );
                     })}
                  </tbody>
               </table>
            </div>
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

   let runningBalance = openingBal;
   const currentPartnerName = selectedPartner === 'ALL'
      ? (isSales ? 'All Customers' : 'All Suppliers')
      : partners.find(p => p.id === selectedPartner)?.name;

   return (
      <div className="bg-slate-50/50 rounded-xl shadow-none min-h-[600px] flex flex-col">
         {/* Controls Header */}
         <div className="p-6 mb-6 bg-white border border-slate-200 rounded-xl shadow-sm no-print">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
               <div className="flex flex-wrap items-end gap-3 w-full">
                  <div className="w-full md:w-64">
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">{isSales ? 'Customer' : 'Supplier'}</label>
                     <select
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500"
                        value={selectedPartner}
                        onChange={(e) => { setSelectedPartner(e.target.value); setGenerated(false); }}
                     >
                        <option value="ALL">All {isSales ? 'Customers' : 'Suppliers'}</option>
                        {partners.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                     </select>
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">From</label>
                     <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium outline-none" />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">To</label>
                     <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium outline-none" />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Search</label>
                     <div className="relative">
                        <input
                           type="text"
                           placeholder="Desc or Amount..."
                           value={searchTerm}
                           onChange={e => setSearchTerm(e.target.value)}
                           className="bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-2 text-sm font-medium outline-none w-40"
                        />
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                     </div>
                  </div>
                  <button onClick={() => handleGenerate()} className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-lg shadow-md transition-colors">
                     <Search size={20} />
                  </button>
                  {generated && (
                     <div className="flex space-x-2">
                        <button onClick={() => window.print()} className="bg-slate-800 hover:bg-slate-900 text-white p-2 rounded-lg shadow-md transition-colors" title="Print Report">
                           <Printer size={20} />
                        </button>
                        {selectedPartner !== 'ALL' && (
                           <button onClick={handleWhatsAppShare} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg shadow-md transition-colors" title="Send via WhatsApp">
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
                              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Bill To</div>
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
                     <div className="mt-8 flex justify-between items-center bg-slate-900 text-white px-6 py-3 rounded-lg print:bg-slate-100 print:text-slate-900 print:border print:border-slate-300">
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
                                       <td className="py-4 text-right font-mono font-bold text-slate-900 bg-slate-50 border-l border-slate-100">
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
                              <tr className="bg-slate-900 text-white text-base shadow-md">
                                 <td colSpan={3} className="py-5 px-6 font-bold text-right uppercase tracking-wider text-slate-300">Closing Balance</td>
                                 <td colSpan={3} className="py-5 px-6 font-bold font-mono text-right text-xl">
                                    Rs. {runningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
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

   const handleGenerate = () => {
      setGenerated(true);
      const allInvoices = getInvoices(type);
      const fromTime = new Date(fromDate).getTime();
      const toTime = new Date(toDate).getTime();

      const filtered = allInvoices.filter(inv => {
         const invTime = new Date(inv.date).getTime();
         const dateMatch = invTime >= fromTime && invTime <= toTime;
         const partnerMatch = selectedPartner ? inv.partnerId === selectedPartner : true;
         return dateMatch && partnerMatch;
      });

      setSalesData(filtered);
   };

   const handleWhatsAppShare = () => {
      if (!selectedPartner) {
         showNotification("Please select a specific partner to send the report.", "ERROR");
         return;
      }
      const partner = partners.find(p => p.id === selectedPartner);
      const msg = `Dear ${partner?.name}, please find attached your Daily ${isSales ? 'Sales' : 'Purchase'} Report from ${fromDate} to ${toDate}.`;
      openWhatsApp(partner?.phone, msg, (err) => showNotification(err, 'ERROR'));
   };

   return (
      <div className="bg-slate-50/50 rounded-xl shadow-none min-h-[600px] flex flex-col">
         {/* Controls Header */}
         <div className="p-6 mb-6 bg-white border border-slate-200 rounded-xl shadow-sm no-print">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
               <div className="flex flex-wrap items-end gap-3 w-full">
                  <div className="w-full md:w-64">
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">{isSales ? 'Customer' : 'Supplier'}</label>
                     <select
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500"
                        value={selectedPartner}
                        onChange={(e) => { setSelectedPartner(e.target.value); setGenerated(false); }}
                     >
                        <option value="">{isSales ? 'All Customers' : 'All Suppliers'}</option>
                        {partners.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                     </select>
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">From</label>
                     <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium outline-none" />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">To</label>
                     <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium outline-none" />
                  </div>
                  <button onClick={handleGenerate} className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-lg shadow-md transition-colors">
                     <Search size={20} />
                  </button>
                  {generated && (
                     <div className="flex space-x-2">
                        <button onClick={() => window.print()} className="bg-slate-800 hover:bg-slate-900 text-white p-2 rounded-lg shadow-md transition-colors">
                           <Printer size={20} />
                        </button>
                        {/* Only show WhatsApp if a specific partner is selected */}
                        {selectedPartner && (
                           <button onClick={handleWhatsAppShare} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg shadow-md transition-colors" title="Send via WhatsApp">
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
                  <p className="text-lg font-bold">Set filters to generate sales report</p>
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
                     <div className="mt-8 flex justify-between items-center bg-slate-900 text-white px-6 py-3 rounded-lg print:bg-slate-100 print:text-slate-900 print:border print:border-slate-300">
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
                        <table className="w-full text-sm border-collapse min-w-[800px]">
                           <thead>
                              <tr className="border-b-2 border-slate-800 text-slate-600 font-bold uppercase text-[11px] tracking-wider">
                                 <th className="py-4 text-left w-24">Date</th>
                                 <th className="py-4 text-left w-32">Ref #</th>
                                 <th className="py-4 text-left">Customer Name</th>
                                 <th className="py-4 text-center w-24">Qty</th>
                                 <th className="py-4 text-center w-32">Status</th>
                                 <th className="py-4 text-right w-40">Amount</th>
                              </tr>
                           </thead>
                           <tbody className="text-slate-700">
                              {salesData.length === 0 ? (
                                 <tr><td colSpan={6} className="py-12 text-center text-slate-400 italic">No invoices found matching criteria.</td></tr>
                              ) : (
                                 salesData.map((inv, idx) => (
                                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50 transition-colors group">
                                       <td className="py-4 font-mono text-xs text-slate-500">{new Date(inv.date).toLocaleDateString()}</td>
                                       <td className="py-4 font-bold text-blue-600 text-xs font-mono">{inv.invoiceNo}</td>
                                       <td className="py-4 text-slate-800 font-bold group-hover:text-blue-700">{inv.partnerName}</td>
                                       <td className="py-4 text-center text-slate-600 font-mono">{inv.totalQty}</td>
                                       <td className="py-4 text-center">
                                          <span className={`text-[10px] px-3 py-1 rounded-full font-bold uppercase tracking-wide ${inv.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                             {inv.status}
                                          </span>
                                       </td>
                                       <td className="py-4 text-right font-bold text-slate-900 font-mono">Rs. {inv.grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    </tr>
                                 ))
                              )}
                           </tbody>
                           <tfoot>
                              <tr><td colSpan={6} className="h-8"></td></tr>
                              <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                                 <td colSpan={3} className="py-4 px-6 text-right uppercase tracking-wide text-slate-500">Total Sales</td>
                                 <td className="py-4 px-6 text-center font-mono">{salesData.reduce((s, i) => s + i.totalQty, 0)} Units</td>
                                 <td></td>
                                 <td className="py-4 px-6 text-right text-xl text-blue-700 font-mono">Rs. {salesData.reduce((s, i) => s + i.grandTotal, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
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
                        This report summarizes sales activity for the specified period.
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
      return isSales ? 'Invoice' : 'Bill';
   }

   const filteredInvoices = invoices.filter(inv => {
      // 1. Smart Filters
      if (initialFilter === 'UNPAID' && inv.status === 'PAID') return false;
      if (initialFilter === 'HIGH_DISCOUNT') {
         const hasHighDisc = inv.items.some(it => (it.discountPercent || 0) > 20);
         if (!hasHighDisc) return false;
      }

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
         <div className="flex flex-col md:flex-row justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm no-print gap-4">
            <div className="flex flex-1 items-center gap-4 w-full">
               <div className="relative w-full md:w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                     type="text"
                     placeholder={`Search ${getLabel()}s...`}
                     className="w-full pl-10 pr-4 py-2 border-none bg-slate-100 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                     value={searchTerm}
                     onChange={(e) => setSearchTerm(e.target.value)}
                  />
               </div>
               <div className="flex items-center gap-2">
                  <input
                     type="date"
                     value={fromDate}
                     onChange={e => { setFromDate(e.target.value); setCurrentPage(1); }}
                     className="bg-slate-100 border-none rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-slate-400 font-bold text-xs">to</span>
                  <input
                     type="date"
                     value={toDate}
                     onChange={e => { setToDate(e.target.value); setCurrentPage(1); }}
                     className="bg-slate-100 border-none rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                  />
               </div>
            </div>
            <button onClick={handleCreate} className="w-full md:w-auto bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-blue-600/20 flex items-center justify-center transition-transform active:scale-95">
               <Plus size={18} className="mr-2" /> New {getLabel()}
            </button>
         </div>

         <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-bold">
                     <tr>
                        <th className="px-6 py-4">Ref No</th>
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">{isSales || isQuotation ? 'Customer' : 'Supplier'}</th>
                        <th className="px-6 py-4 text-center">Total Qty</th>
                        <th className="px-6 py-4 text-right">Amount</th>
                        <th className="px-6 py-4 text-center">Status</th>
                        <th className="px-6 py-4 text-center no-print">Action</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {isLoading ? (
                        <tr><td colSpan={7} className="px-6 py-12 text-center text-slate-400 italic">Loading records...</td></tr>
                     ) : filteredInvoices.length === 0 ? (
                        <tr><td colSpan={7} className="px-6 py-8 text-center text-slate-400 italic">No {getLabel().toLowerCase()}s found.</td></tr>
                     ) : filteredInvoices.map(inv => (
                        <tr key={inv.id} className="hover:bg-blue-50/30 transition-colors group cursor-pointer" onClick={() => handleEdit(inv.id)}>
                           <td className="px-6 py-4 font-mono text-xs font-bold text-blue-600">{inv.invoiceNo}</td>
                           <td className="px-6 py-4 text-sm text-slate-600">{inv.date}</td>
                           <td className="px-6 py-4 text-sm font-semibold text-slate-800">{inv.partnerName}</td>
                           <td className="px-6 py-4 text-sm text-center font-mono text-slate-500">{inv.totalQty}</td>
                           <td className="px-6 py-4 text-sm font-bold text-slate-900 text-right">Rs. {inv.grandTotal.toLocaleString()}</td>
                           <td className="px-6 py-4 text-center">
                              <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide 
                              ${inv.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' :
                                    inv.status === 'OPEN' ? 'bg-blue-100 text-blue-700' :
                                       'bg-amber-100 text-amber-700'}`}>
                                 {inv.status}
                              </span>
                           </td>
                           <td className="px-6 py-4 text-center no-print">
                              <div className="flex justify-center space-x-1" onClick={(e) => e.stopPropagation()}>
                                 <button
                                    onClick={() => handleView(inv.id)}
                                    className="p-2 text-slate-400 hover:text-teal-600 transition-colors bg-white hover:bg-teal-50 rounded-lg border border-transparent hover:border-teal-100"
                                    title="View Details"
                                 >
                                    <Eye size={16} />
                                 </button>
                                 <button
                                    onClick={() => handleEdit(inv.id)}
                                    className="p-2 text-slate-400 hover:text-blue-600 transition-colors bg-white hover:bg-blue-50 rounded-lg border border-transparent hover:border-blue-100"
                                    title="Edit"
                                 >
                                    <Edit2 size={16} />
                                 </button>
                                 <button
                                    onClick={() => generateInvoicePDF(inv, getCompanyProfile(), 'print')}
                                    className="p-2 text-slate-400 hover:text-indigo-600 transition-colors bg-white hover:bg-indigo-50 rounded-lg border border-transparent hover:border-indigo-100"
                                    title="Print"
                                 >
                                    <Printer size={16} />
                                 </button>
                                 <button
                                    onClick={() => generateInvoicePDF(inv, getCompanyProfile())}
                                    className="p-2 text-slate-400 hover:text-blue-600 transition-colors bg-white hover:bg-blue-50 rounded-lg border border-transparent hover:border-blue-100"
                                    title="Download PDF"
                                 >
                                    <Download size={16} />
                                 </button>
                                 <button
                                    onClick={() => handleDelete(inv.id)}
                                    className="p-2 text-slate-400 hover:text-red-600 transition-colors bg-white hover:bg-red-50 rounded-lg border border-transparent hover:border-red-100"
                                    title="Delete"
                                 >
                                    <Trash2 size={16} />
                                 </button>
                              </div>
                           </td>
                        </tr>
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
                     className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:bg-blue-50 disabled:opacity-50 transition-colors"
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
                              className={`w-10 h-10 rounded-lg text-sm font-bold transition-all ${currentPage === pageNum ? 'bg-blue-600 text-white shadow-lg' : 'bg-white border border-slate-200 text-slate-600 hover:bg-blue-50'}`}
                           >
                              {pageNum}
                           </button>
                        );
                     })}
                  </div>
                  <button
                     disabled={currentPage === totalPages || totalPages === 0}
                     onClick={() => setCurrentPage(prev => prev + 1)}
                     className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:bg-blue-50 disabled:opacity-50 transition-colors"
                  >
                     Next
                  </button>
               </div>
            </div>
         </div>
      </div>
   ) : (
      <InvoiceForm type={type} editId={editingId} onCancel={() => { setIsDirty(false); setView('LIST'); }} onSuccess={handleSuccess} readOnly={readOnlyMode} setIsDirty={setIsDirty} />
   );
};

// ... (ProductSelect and InvoiceForm remain unchanged, skipped for brevity)
// Custom Product Select Component
const ProductSelect = ({ products, value, onChange, disabled }: { products: Product[], value: string, onChange: (val: string) => void, disabled?: boolean }) => {
   const [isOpen, setIsOpen] = useState(false);
   const [searchTerm, setSearchTerm] = useState('');
   const [coords, setCoords] = useState({ top: 0, left: 0, width: 320 });
   const wrapperRef = useRef<HTMLDivElement>(null);
   const dropdownRef = useRef<HTMLDivElement>(null);
   const inputRef = useRef<HTMLInputElement>(null);

   const selectedProduct = products.find(p => p.id === value);

   useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
         const target = event.target as Node;
         if (
            wrapperRef.current &&
            !wrapperRef.current.contains(target) &&
            dropdownRef.current &&
            !dropdownRef.current.contains(target)
         ) {
            setIsOpen(false);
         }
      };
      document.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("scroll", () => setIsOpen(false), true);

      return () => {
         document.removeEventListener("mousedown", handleClickOutside);
         window.removeEventListener("scroll", () => setIsOpen(false), true);
      };
   }, []);

   useEffect(() => {
      if (selectedProduct) {
         setSearchTerm(selectedProduct.name);
      } else {
         setSearchTerm('');
      }
   }, [selectedProduct]);

   const updateCoords = () => {
      if (inputRef.current) {
         const rect = inputRef.current.getBoundingClientRect();
         const isMobile = window.innerWidth < 768;
         setCoords({
            top: rect.bottom + window.scrollY + 4,
            left: isMobile ? 16 : rect.left + window.scrollX,
            width: isMobile ? window.innerWidth - 32 : 400
         });
      }
   };

   const handleOpen = () => {
      if (disabled) return;
      updateCoords();
      setIsOpen(true);
      if (selectedProduct && searchTerm === selectedProduct.name) {
         setSearchTerm('');
      }
   };

   const filtered = products.filter(p => {
      const term = searchTerm.toLowerCase();
      return (
         p.name.toLowerCase().includes(term) ||
         p.sku.toLowerCase().includes(term) ||
         (p.brand && p.brand.toLowerCase().includes(term)) ||
         (p.category && p.category.toLowerCase().includes(term))
      );
   });

   return (
      <div className="relative w-full h-full" ref={wrapperRef}>
         <input
            ref={inputRef}
            type="text"
            className={`excel-input w-full h-10 px-4 bg-transparent outline-none font-medium text-slate-700 placeholder-slate-400 ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
            placeholder={disabled ? '' : "Select Item..."}
            value={isOpen ? searchTerm : (selectedProduct?.name || '')}
            onChange={e => {
               if (disabled) return;
               setSearchTerm(e.target.value);
               if (!isOpen) handleOpen();
            }}
            onClick={handleOpen}
            onFocus={handleOpen}
            readOnly={disabled}
         />

         {!isOpen && !value && !disabled && <ChevronDown className="absolute right-3 top-3 text-slate-300 pointer-events-none" size={14} />}

         {isOpen && createPortal(
            <div
               ref={dropdownRef}
               className="fixed bg-white border border-slate-200 rounded-lg shadow-2xl max-h-72 overflow-y-auto z-[9999] animate-in fade-in zoom-in-95 duration-100"
               style={{
                  top: coords.top - window.scrollY, // Adjust for fixed positioning logic
                  left: coords.left,
                  width: coords.width
               }}
            >
               <div className="sticky top-0 bg-slate-50 px-3 py-2 border-b border-slate-100 text-[10px] font-bold text-slate-500 flex justify-between uppercase tracking-wide">
                  <span>Item Details</span>
                  <span>Stock</span>
               </div>
               {filtered.length > 0 ? filtered.map(p => (
                  <div
                     key={p.id}
                     className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 flex justify-between items-center border-b border-slate-50 last:border-0 transition-colors"
                     onMouseDown={(e) => {
                        e.preventDefault(); // Prevent input blur
                        onChange(p.id);
                        setIsOpen(false);
                        setSearchTerm(p.name);
                     }}
                  >
                     <div className="flex flex-col">
                        <span className="font-bold text-slate-700">{p.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{p.sku} • {p.brand}</span>
                     </div>
                     <span className={`text-xs font-bold px-2 py-0.5 rounded ${p.stockQuantity > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                        {p.stockQuantity}
                     </span>
                  </div>
               )) : (
                  <div className="p-3 text-xs text-slate-400 text-center italic">No items found</div>
               )}
            </div>,
            document.body
         )}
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
      dueDate: string;
      partnerId: string;
      paymentMode: 'CASH' | 'CREDIT';
      narration: string;
   }>({
      date: new Date().toISOString().split('T')[0],
      dueDate: new Date().toISOString().split('T')[0],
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
               dueDate: inv.dueDate || inv.date,
               partnerId: inv.partnerId,
               paymentMode: inv.paymentMode,
               narration: inv.narration || ''
            });
            setRows(inv.items.map(i => ({ ...i })));
            setCurrentBalance(getPartnerBalance(inv.partnerId));
         }
      } else {
         setRows([{ productId: '', quantity: 0, rate: 0, grossAmount: 0, discountPercent: 0 }]);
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
            row.quantity = 1;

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
      setRows([...rows, { productId: '', quantity: 0, rate: 0, grossAmount: 0, discountPercent: 0 }]);
   };

   const removeRow = (i: number) => {
      if (readOnly) return;
      setRows(rows.filter((_, idx) => idx !== i));
   };

   const totalAmount = rows.reduce((s, r) => s + (r.grossAmount || 0), 0);
   const totalQuantity = rows.reduce((s, r) => s + (r.quantity || 0), 0);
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
            total: (Number(r.grossAmount) || 0) + (Number(r.taxAmount) || 0)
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
         dueDate: header.dueDate,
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
            taxAmount: 0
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
         dueDate: header.dueDate,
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
            taxAmount: 0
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
      if (isSales) return 'INVOICE';
      return 'PURCHASE ORDER';
   }

   return (
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col h-[calc(100vh-200px)] print:h-auto print:overflow-visible print:shadow-none print:border-none">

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
                     <div className="text-xs text-slate-400 font-bold uppercase mb-1">Bill To</div>
                     <div className="font-bold text-slate-800">{partners.find(p => p.id === header.partnerId)?.name || 'Select Partner'}</div>
                     <div className="text-xs text-slate-500">{partners.find(p => p.id === header.partnerId)?.city || ''}</div>
                  </div>
               </div>
            </div>
         </div>

         {/* 1. DOCUMENT HEADER (Screen Only) */}
         <div className="bg-slate-50 border-b border-slate-200 p-3 md:p-6 grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-6 no-print">
            <div className="md:col-span-2 space-y-3 md:space-y-4">
               {/* Partner Select */}
               <div className="relative group">
                  <div className="flex justify-between items-center mb-1">
                     <label className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wide">
                        {isSales || isQuotation ? 'Bill To Customer' : 'Supplier'}
                     </label>
                     {/* CURRENT BALANCE DISPLAY */}
                     {header.partnerId && (
                        <span className={`text-[9px] md:text-[10px] font-bold px-1.5 py-0.5 rounded border shadow-sm ${currentBalance > 0 ? 'bg-red-50 text-red-600 border-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                           Bal: {currentBalance.toLocaleString()} {currentBalance > 0 ? 'Dr' : 'Cr'}
                        </span>
                     )}
                  </div>
                  <div className="relative">
                     <select
                        disabled={readOnly}
                        className={`w-full appearance-none bg-white border border-slate-300 rounded-xl px-3 py-2 md:px-4 md:py-3 pr-10 font-bold text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none transition-shadow ${readOnly ? 'bg-slate-50 text-slate-500 cursor-default' : ''}`}
                        value={header.partnerId}
                        onChange={(e) => {
                           setHeader({ ...header, partnerId: e.target.value });
                           setCurrentBalance(getPartnerBalance(e.target.value));
                        }}
                     >
                        <option value="">-- Select Partner --</option>
                        {partners.map(p => (
                           <option key={p.id} value={p.id} disabled={p.status === 'INACTIVE'}>
                              {p.name} {p.status === 'INACTIVE' ? '(Inactive)' : ''}
                           </option>
                        ))}
                     </select>
                     {!readOnly && <ChevronDown className="absolute right-3 top-2.5 md:top-3.5 text-slate-400 pointer-events-none" size={16} />}
                  </div>
               </div>
            </div>

            <div className="space-y-3 md:space-y-4">
               <div className="grid grid-cols-2 gap-3 md:gap-4">
                  <div>
                     <label className="text-[10px] md:text-xs font-bold text-slate-500 uppercase mb-1 block tracking-wide">Date</label>
                     <input
                        disabled={readOnly}
                        type="date"
                        className={`w-full bg-white border border-slate-300 rounded-xl px-2 py-2 md:px-3 md:py-3 text-xs md:text-sm font-medium text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none ${readOnly ? 'bg-slate-50 text-slate-500 cursor-default' : ''}`}
                        value={header.date}
                        onChange={e => setHeader({ ...header, date: e.target.value })}
                     />
                  </div>
                  <div>
                     <label className="text-[10px] md:text-xs font-bold text-slate-500 uppercase mb-1 block tracking-wide">Mode</label>
                     <select
                        disabled={readOnly}
                        className={`w-full bg-white border border-slate-300 rounded-xl px-2 py-2 md:px-3 md:py-3 text-xs md:text-sm font-medium text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none ${readOnly ? 'bg-slate-50 text-slate-500 cursor-default' : ''}`}
                        value={header.paymentMode}
                        onChange={e => setHeader({ ...header, paymentMode: e.target.value as 'CASH' | 'CREDIT' })}
                     >
                        <option value="CREDIT">Credit</option>
                        <option value="CASH">Cash</option>
                     </select>
                  </div>
               </div>

               <div className="hidden md:block">
                  <label className="text-xs font-bold text-slate-500 uppercase mb-1.5 block tracking-wide">{isQuotation ? 'Valid Until' : 'Due Date'}</label>
                  <div className="relative">
                     <input
                        disabled={readOnly}
                        type="date"
                        className={`w-full bg-white border border-slate-300 rounded-xl px-4 py-3 font-medium text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none ${readOnly ? 'bg-slate-50 text-slate-500 cursor-default' : ''}`}
                        value={header.dueDate}
                        onChange={e => setHeader({ ...header, dueDate: e.target.value })}
                     />
                     {!readOnly && <Calendar className="absolute right-3 top-3.5 text-slate-400 pointer-events-none" size={16} />}
                  </div>
               </div>
            </div>
         </div>

         {/* 2. EXCEL GRID / MOBILE CARDS */}
         <div ref={tableContainerRef} className="flex-1 overflow-auto bg-white relative print:overflow-visible print:h-auto custom-scrollbar border-b border-slate-100">

            {/* MOBILE CARD VIEW (Shown on screens smaller than lg) */}
            <div className="lg:hidden space-y-4 p-4 bg-slate-50/30">
               {rows.map((row, i) => {
                  const product = products.find(p => p.id === row.productId);
                  return (
                     <div key={i} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-4 relative animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {!readOnly && (
                           <button
                              onClick={() => removeRow(i)}
                              className="absolute top-2 right-2 text-slate-300 hover:text-red-500 p-2"
                           >
                              <Trash2 size={18} />
                           </button>
                        )}

                        <div className="space-y-1">
                           <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Item Details</label>
                           <div className="bg-slate-50 rounded-lg p-1 border border-slate-100">
                              <ProductSelect
                                 products={products}
                                 value={row.productId || ''}
                                 onChange={(val) => updateRow(i, 'productId', val)}
                                 disabled={readOnly}
                              />
                           </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                           <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Brand</label>
                              <div className="text-sm font-bold text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-100 min-h-[38px]">
                                 {row.brand || '-'}
                              </div>
                           </div>
                           <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Plates</label>
                              <input
                                 disabled={readOnly}
                                 type="text"
                                 className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 text-center"
                                 value={row.plates || ''}
                                 placeholder="-"
                                 onChange={e => updateRow(i, 'plates', e.target.value)}
                              />
                           </div>
                           <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Weight</label>
                              <div className="text-sm font-bold text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-100 text-right min-h-[38px]">
                                 {row.itemWeight ? row.itemWeight + ' kg' : '-'}
                              </div>
                           </div>
                           <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Stock</label>
                              <div className={`text-sm font-bold p-2 rounded-lg border border-slate-100 text-center min-h-[38px] ${product && product.stockQuantity > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                                 {product ? product.stockQuantity : '-'}
                              </div>
                           </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                           <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Qty</label>
                              <input
                                 disabled={readOnly}
                                 type="number"
                                 className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                                 value={row.quantity || ''}
                                 placeholder="0"
                                 onChange={e => updateRow(i, 'quantity', e.target.value)}
                              />
                           </div>
                           <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Disc%</label>
                              <input
                                 disabled={readOnly}
                                 type="number"
                                 className="w-full bg-blue-50/30 border border-blue-100 rounded-lg p-2 text-sm font-bold text-blue-700 outline-none focus:ring-2 focus:ring-blue-500"
                                 value={row.discountPercent || ''}
                                 placeholder="0"
                                 onChange={e => updateRow(i, 'discountPercent', e.target.value)}
                              />
                           </div>
                           <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Rate (Price)</label>
                              <input
                                 disabled={readOnly}
                                 type="number"
                                 className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 text-right"
                                 value={row.rate || ''}
                                 placeholder="0"
                                 onChange={e => updateRow(i, 'rate', e.target.value)}
                              />
                           </div>
                           <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total</label>
                              <div className="w-full bg-slate-900 text-white rounded-lg p-2 text-sm font-bold text-center border border-slate-800 min-h-[38px]">
                                 {(row.grossAmount || 0).toLocaleString()}
                              </div>
                           </div>
                        </div>
                     </div>
                  );
               })}

               {!readOnly && (
                  <button
                     onClick={addRow}
                     className="w-full py-4 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 font-bold hover:border-blue-400 hover:text-blue-500 transition-all flex items-center justify-center gap-2"
                  >
                     <Plus size={20} /> Add Another Item
                  </button>
               )}
            </div>

            {/* DESKTOP TABLE VIEW (Shown on lg and up) */}
            <div className="hidden lg:block min-w-[1250px]">
               <table className="w-full text-left border-collapse table-fixed">
                  <thead className="sticky top-0 bg-slate-100 z-20 shadow-sm">
                     <tr>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase border-r border-slate-200 w-12 text-center">#</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase border-r border-slate-200 w-[350px]">Item Details</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase border-r border-slate-200 w-28">Brand</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase border-r border-slate-200 w-24 text-center">Plates</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase border-r border-slate-200 w-28 text-right">Weight</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase border-r border-slate-200 w-24 text-right">Stock</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase border-r border-slate-200 w-28 text-right">Qty</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase border-r border-slate-200 w-24 text-right">Disc %</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase border-r border-slate-200 w-32 text-right">Price</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase border-r border-slate-200 w-44 text-right">Total</th>
                        <th className="py-3 px-4 w-12 text-center print-hide"></th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {rows.map((row, i) => {
                        const product = products.find(p => p.id === row.productId);
                        return (
                           <tr key={i} className="group hover:bg-blue-50/10 transition-colors">
                              <td className="py-2 px-4 text-center text-xs text-slate-400 font-mono border-r border-slate-100">{i + 1}</td>
                              <td className="p-0 border-r border-slate-100">
                                 <ProductSelect
                                    products={products}
                                    value={row.productId || ''}
                                    onChange={(val) => updateRow(i, 'productId', val)}
                                    disabled={readOnly}
                                 />
                              </td>
                              <td className="p-0 border-r border-slate-100 bg-slate-50/30">
                                 <input
                                    readOnly
                                    type="text"
                                    className="excel-input w-full h-10 px-4 bg-transparent outline-none text-xs font-semibold text-slate-500"
                                    value={row.brand || ''}
                                    placeholder="-"
                                 />
                              </td>
                              <td className="p-0 border-r border-slate-100">
                                 <input
                                    disabled={readOnly}
                                    type="text"
                                    className="excel-input w-full h-10 px-4 text-center bg-transparent outline-none font-mono text-slate-600 text-xs"
                                    value={row.plates || ''}
                                    onChange={e => updateRow(i, 'plates', e.target.value)}
                                    placeholder="-"
                                 />
                              </td>
                              <td className="py-2 px-4 text-right text-xs text-slate-500 border-r border-slate-100">
                                 {row.itemWeight ? row.itemWeight + ' kg' : '-'}
                              </td>
                              <td className="py-2 px-4 text-right text-xs font-mono font-bold text-slate-500 border-r border-slate-100 bg-slate-50/30">
                                 {product ? product.stockQuantity : '-'}
                              </td>
                              <td className="p-0 border-r border-slate-100">
                                 <input
                                    disabled={readOnly}
                                    type="number"
                                    className={`excel-input w-full h-10 px-4 text-right bg-transparent outline-none font-mono text-slate-700 font-bold ${readOnly ? 'cursor-default' : ''}`}
                                    value={row.quantity || ''}
                                    placeholder="0"
                                    onChange={e => updateRow(i, 'quantity', e.target.value)}
                                 />
                              </td>
                              <td className="p-0 border-r border-slate-100 bg-blue-50/20">
                                 <input
                                    disabled={readOnly}
                                    type="number"
                                    className={`excel-input w-full h-10 px-4 text-right bg-transparent outline-none font-mono text-blue-700 font-medium ${readOnly ? 'cursor-default' : ''}`}
                                    value={row.discountPercent || ''}
                                    placeholder="0"
                                    onChange={e => updateRow(i, 'discountPercent', e.target.value)}
                                 />
                              </td>
                              <td className="p-0 border-r border-slate-100">
                                 <input
                                    disabled={readOnly}
                                    type="number"
                                    className={`excel-input w-full h-10 px-4 text-right bg-transparent outline-none font-mono text-slate-700 ${readOnly ? 'cursor-default' : ''}`}
                                    value={row.rate || ''}
                                    onChange={e => updateRow(i, 'rate', e.target.value)}
                                 />
                              </td>
                              <td className="py-2 px-4 text-right font-bold text-slate-800 border-r border-slate-100 bg-slate-50/50">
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
                           <td colSpan={11} className="p-2 bg-slate-50 border-t border-slate-200">
                              <button onClick={addRow} className="flex items-center text-xs font-bold text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-100 transition-colors">
                                 <Plus size={14} className="mr-1" /> Add Line
                              </button>
                           </td>
                        </tr>
                     )}
                  </tbody>
               </table>
            </div>
         </div>

         {/* 3. FOOTER TOTALS */}
         <div className="bg-slate-50 border-t border-slate-200 p-6 shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.1)] z-20">
            <div className="flex flex-col md:flex-row justify-between items-end gap-6">
               <div className="w-full md:w-1/2">
                  <textarea
                     disabled={readOnly}
                     className={`w-full bg-white border border-slate-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none ${readOnly ? 'bg-slate-50 text-slate-500 cursor-default' : ''}`}
                     rows={2}
                     placeholder="Notes or payment instructions..."
                     value={header.narration}
                     onChange={e => setHeader({ ...header, narration: e.target.value })}
                  />
               </div>
               <div className="w-full md:w-auto min-w-[300px] space-y-3">
                  <div className="flex justify-between items-center text-sm text-slate-500">
                     <span>Total Items</span>
                     <span className="font-mono">{totalQuantity} Units</span>
                  </div>
                  <div className="flex justify-between items-center text-sm text-slate-500 border-b border-slate-200 pb-2">
                     <span>Total Weight</span>
                     <span className="font-mono">{totalWeight.toFixed(1)} Kg</span>
                  </div>

                  {header.partnerId && (
                     <div className="flex justify-between items-center px-4 py-2.5 bg-blue-50/50 rounded-lg border border-blue-100/50 transition-all">
                        <span className="text-xs font-bold text-blue-700 uppercase tracking-wider">Previous Balance</span>
                        <div className="text-right">
                           <span className="font-mono font-bold text-blue-800">
                              Rs. {Math.abs(currentBalance).toLocaleString()}
                           </span>
                           <span className="ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-blue-200 text-blue-600 uppercase">
                              {currentBalance >= 0 ? 'Dr' : 'Cr'}
                           </span>
                        </div>
                     </div>
                  )}

                  <div className="flex justify-between items-center">
                     <span className="text-base font-bold text-slate-800">Grand Total</span>
                     <span className="text-3xl font-extrabold text-blue-600 tracking-tight">Rs. {totalAmount.toLocaleString()}</span>
                  </div>

                  {/* ACTIONS - HIDDEN IN PRINT */}
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-2 no-print">
                     <button onClick={onCancel} className="py-3 rounded-xl border border-slate-300 font-bold text-slate-600 hover:bg-white hover:shadow-sm transition-all">{readOnly ? 'Close' : 'Cancel'}</button>
                     <button onClick={handlePrintPDF} className="py-3 rounded-xl border border-slate-300 font-bold text-slate-600 hover:bg-white hover:shadow-sm transition-all flex justify-center items-center" title="Print">
                        <Printer size={18} />
                     </button>
                     <button onClick={handleDownloadPDF} className="py-3 rounded-xl border border-slate-300 font-bold text-slate-600 hover:bg-white hover:shadow-sm transition-all flex justify-center items-center" title="Download PDF">
                        <Download size={18} />
                     </button>
                     <button onClick={handleWhatsAppShare} className="py-3 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 transition-all flex justify-center items-center" title="Send WhatsApp">
                        <MessageCircle size={18} />
                     </button>
                     {!readOnly && (
                        <button onClick={handleSave} className="py-3 rounded-xl bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/20 hover:bg-blue-700 hover:scale-[1.02] active:scale-[0.98] transition-all flex justify-center items-center">
                           <Save size={18} className="mr-2" />
                           {isQuotation ? 'Save Quotation' : 'Save'}
                        </button>
                     )}
                  </div>
               </div>
            </div>
         </div>

      </div>
   );
};

export default Sales;
