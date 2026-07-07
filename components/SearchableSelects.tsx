
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, User, Package } from 'lucide-react';
import { Product, BusinessPartner } from '../types';

export const ItemSearchSelect = ({ 
  products, 
  value, 
  onChange, 
  placeholder = "Select Item...", 
  disabled = false,
  plain = false
}: { 
  products: Product[], 
  value: string, 
  onChange: (val: string) => void, 
  placeholder?: string, 
  disabled?: boolean,
  plain?: boolean
}) => {
   const [isOpen, setIsOpen] = useState(false);
   const [searchTerm, setSearchTerm] = useState('');
  const [coords, setCoords] = useState({ top: 0, left: 8, width: 320, maxHeight: 320 });
   const wrapperRef = useRef<HTMLDivElement>(null);
   const dropdownRef = useRef<HTMLDivElement>(null);
   const inputRef = useRef<HTMLInputElement>(null);

   const selectedProduct = products.find(p => p.id === value);

   useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
         const target = event.target as Node;
         if (wrapperRef.current && !wrapperRef.current.contains(target) && dropdownRef.current && !dropdownRef.current.contains(target)) {
            setIsOpen(false);
         }
      };
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
   }, []);

   useEffect(() => {
      if (selectedProduct) setSearchTerm(selectedProduct.name);
      else if (!isOpen) setSearchTerm('');
   }, [selectedProduct, isOpen]);

   const updateCoords = () => {
      if (inputRef.current) {
         const rect = inputRef.current.getBoundingClientRect();
         const viewportWidth = window.innerWidth;
         const viewportHeight = window.innerHeight;
         const gutter = 8;
         const width = Math.min(Math.max(rect.width, 280), viewportWidth - gutter * 2);
         const left = Math.min(Math.max(rect.left, gutter), viewportWidth - width - gutter);
         const top = Math.min(rect.bottom + 4, viewportHeight - 180);
         const maxHeight = Math.max(180, viewportHeight - top - 12);
         setCoords({ 
          top,
          left,
          width,
          maxHeight
         });
      }
   };

   const handleOpen = () => {
      if (disabled) return;
      updateCoords();
      setIsOpen(true);
      if (selectedProduct && searchTerm === selectedProduct.name) setSearchTerm('');
   };

   useEffect(() => {
      if (!isOpen) return;
      const handler = () => updateCoords();
      window.addEventListener('resize', handler);
      window.addEventListener('scroll', handler, true);
      return () => {
         window.removeEventListener('resize', handler);
         window.removeEventListener('scroll', handler, true);
      };
   }, [isOpen]);

   const filtered = products.filter(p => {
      const term = searchTerm.toLowerCase();
      return p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term) || (p.brand && p.brand.toLowerCase().includes(term));
   });

   return (
      <div className="relative w-full h-full" ref={wrapperRef}>
         <div 
            className={plain 
              ? `flex items-center w-full h-full bg-transparent px-3 transition-all ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer'}`
              : `flex items-center bg-white border border-slate-200 rounded-2xl px-4 py-2 shadow-inner transition-all ${isOpen ? 'ring-2 ring-primary/20 border-primary' : ''} ${disabled ? 'opacity-80 bg-slate-50' : ''}`
            }
            onClick={handleOpen}
         >
            <Search size={16} className="text-slate-400 mr-2 shrink-0" />
            <input
               ref={inputRef}
               type="text"
               className={`w-full bg-transparent outline-none font-bold text-slate-700 placeholder-slate-400 text-sm truncate ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
               placeholder={placeholder}
               value={isOpen ? searchTerm : (selectedProduct ? selectedProduct.name : '')}
               onChange={e => { setSearchTerm(e.target.value); if (!isOpen) handleOpen(); }}
               readOnly={disabled}
            />
            <ChevronDown size={14} className={`text-slate-300 transition-transform shrink-0 ml-1 ${isOpen ? 'rotate-180' : ''}`} />
         </div>

         {isOpen && createPortal(
            <div 
              ref={dropdownRef} 
              className="fixed bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-y-auto z-[9999] animate-in fade-in zoom-in-95 duration-100" 
              style={{ top: coords.top, left: coords.left, width: coords.width, maxHeight: coords.maxHeight }}
            >
               <div className="sticky top-0 bg-slate-50 px-4 py-2 border-b border-slate-100 text-[10px] font-black text-slate-400 flex justify-between uppercase tracking-widest">
                  <span>Product Specifications</span>
                  <span>Balance</span>
               </div>
               {filtered.length > 0 ? filtered.map(p => (
                  <div 
                    key={p.id} 
                    className="px-4 py-3 text-sm cursor-pointer hover:bg-primary/5 flex justify-between items-center border-b border-slate-50 last:border-0 transition-colors" 
                    onMouseDown={(e) => { e.preventDefault(); onChange(p.id); setIsOpen(false); setSearchTerm(p.name); }}
                  >
                     <div className="flex flex-col">
                        <span className="font-black text-slate-800">{p.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono font-bold">{p.sku} • {p.brand}</span>
                     </div>
                     <span className={`text-[10px] font-black px-2 py-1 rounded-lg ${p.stockQuantity > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {p.stockQuantity}
                     </span>
                  </div>
               )) : <div className="p-6 text-sm text-slate-400 text-center italic font-bold">No specifications found</div>}
            </div>, document.body
         )}
      </div>
   );
};

export const PartnerSearchSelect = ({ 
  partners, 
  value, 
  onChange, 
  placeholder = "Select Partner...", 
  disabled = false,
  plain = false
}: { 
  partners: BusinessPartner[], 
  value: string, 
  onChange: (val: string) => void, 
  placeholder?: string, 
  disabled?: boolean,
  plain?: boolean
}) => {
   const [isOpen, setIsOpen] = useState(false);
   const [searchTerm, setSearchTerm] = useState('');
  const [coords, setCoords] = useState({ top: 0, left: 8, width: 320, maxHeight: 320 });
   const wrapperRef = useRef<HTMLDivElement>(null);
   const dropdownRef = useRef<HTMLDivElement>(null);
   const inputRef = useRef<HTMLInputElement>(null);

   const selectedPartner = partners.find(p => p.id === value);

   useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
         const target = event.target as Node;
         if (wrapperRef.current && !wrapperRef.current.contains(target) && dropdownRef.current && !dropdownRef.current.contains(target)) {
            setIsOpen(false);
         }
      };
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
   }, []);

   useEffect(() => {
      if (selectedPartner) setSearchTerm(selectedPartner.name);
      else if (!isOpen) setSearchTerm('');
   }, [selectedPartner, isOpen]);

   const updateCoords = () => {
      if (inputRef.current) {
         const rect = inputRef.current.getBoundingClientRect();
         const viewportWidth = window.innerWidth;
         const viewportHeight = window.innerHeight;
         const gutter = 8;
         const width = Math.min(Math.max(rect.width, 280), viewportWidth - gutter * 2);
         const left = Math.min(Math.max(rect.left, gutter), viewportWidth - width - gutter);
         const top = Math.min(rect.bottom + 4, viewportHeight - 180);
         const maxHeight = Math.max(180, viewportHeight - top - 12);
         setCoords({ 
          top,
          left,
          width,
          maxHeight
         });
      }
   };

   const handleOpen = () => {
      if (disabled) return;
      updateCoords();
      setIsOpen(true);
      if (selectedPartner && searchTerm === selectedPartner.name) setSearchTerm('');
   };

   useEffect(() => {
      if (!isOpen) return;
      const handler = () => updateCoords();
      window.addEventListener('resize', handler);
      window.addEventListener('scroll', handler, true);
      return () => {
         window.removeEventListener('resize', handler);
         window.removeEventListener('scroll', handler, true);
      };
   }, [isOpen]);

   const filtered = partners.filter(p => {
      const term = searchTerm.toLowerCase();
      return p.name.toLowerCase().includes(term) || (p.phone && p.phone.includes(term));
   });

   return (
      <div className="relative w-full h-full" ref={wrapperRef}>
         <div 
            className={plain 
              ? `flex items-center w-full h-full bg-transparent px-3 transition-all ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer'}`
              : `flex items-center bg-white border border-slate-200 rounded-2xl px-4 py-2 shadow-inner transition-all ${isOpen ? 'ring-2 ring-primary/20 border-primary' : ''} ${disabled ? 'opacity-80 bg-slate-50' : ''}`
            }
            onClick={handleOpen}
         >
            <User size={16} className="text-slate-400 mr-2 shrink-0" />
            <input
               ref={inputRef}
               type="text"
               className={`w-full bg-transparent outline-none font-bold text-slate-700 placeholder-slate-400 text-sm ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
               placeholder={placeholder}
               value={isOpen ? searchTerm : (selectedPartner?.name || '')}
               onChange={e => { setSearchTerm(e.target.value); if (!isOpen) handleOpen(); }}
               readOnly={disabled}
            />
            <ChevronDown size={14} className={`text-slate-300 transition-transform shrink-0 ml-1 ${isOpen ? 'rotate-180' : ''}`} />
         </div>

         {isOpen && createPortal(
            <div 
              ref={dropdownRef} 
              className="fixed bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-y-auto z-[9999] animate-in fade-in zoom-in-95 duration-100" 
              style={{ top: coords.top, left: coords.left, width: coords.width, maxHeight: coords.maxHeight }}
            >
               <div className="sticky top-0 bg-slate-50 px-4 py-2 border-b border-slate-100 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Stakeholders
               </div>
               {filtered.length > 0 ? filtered.map(p => (
                  <div 
                    key={p.id} 
                    className="px-4 py-3 text-sm cursor-pointer hover:bg-primary/5 flex justify-between items-center border-b border-slate-50 last:border-0 transition-colors" 
                    onMouseDown={(e) => { e.preventDefault(); onChange(p.id); setIsOpen(false); setSearchTerm(p.name); }}
                  >
                     <div className="flex flex-col">
                        <span className="font-black text-slate-800">{p.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono font-bold">{p.phone || 'No Phone'} • {p.type}</span>
                     </div>
                  </div>
               )) : <div className="p-6 text-sm text-slate-400 text-center italic font-bold">No stakeholders found</div>}
            </div>, document.body
         )}
      </div>
   );
};

export const GenericSearchSelect = ({ 
  options, 
  value, 
  onChange, 
  placeholder = "Select Option...", 
  label,
  icon: Icon,
  disabled = false,
  plain = false
}: { 
  options: { id: string, name: string, type?: string }[], 
  value: string, 
  onChange: (val: string) => void, 
  placeholder?: string, 
  label?: string,
  icon?: any,
  disabled?: boolean,
  plain?: boolean
}) => {
   const [isOpen, setIsOpen] = useState(false);
   const [searchTerm, setSearchTerm] = useState('');
  const [coords, setCoords] = useState({ top: 0, left: 8, width: 320, maxHeight: 320 });
   const wrapperRef = useRef<HTMLDivElement>(null);
   const dropdownRef = useRef<HTMLDivElement>(null);
   const inputRef = useRef<HTMLInputElement>(null);

   const selectedOption = options.find(o => o.id === value);

   useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
         const target = event.target as Node;
         if (wrapperRef.current && !wrapperRef.current.contains(target) && dropdownRef.current && !dropdownRef.current.contains(target)) {
            setIsOpen(false);
         }
      };
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
   }, []);

   useEffect(() => {
      if (selectedOption) setSearchTerm(selectedOption.name);
      else if (!isOpen) setSearchTerm('');
   }, [selectedOption, isOpen]);

   const updateCoords = () => {
      if (inputRef.current) {
         const rect = inputRef.current.getBoundingClientRect();
         const viewportWidth = window.innerWidth;
         const viewportHeight = window.innerHeight;
         const gutter = 8;
         const width = Math.min(Math.max(rect.width, 280), viewportWidth - gutter * 2);
         const left = Math.min(Math.max(rect.left, gutter), viewportWidth - width - gutter);
         const top = Math.min(rect.bottom + 4, viewportHeight - 180);
         const maxHeight = Math.max(180, viewportHeight - top - 12);
         setCoords({ 
          top,
          left,
          width,
          maxHeight
         });
      }
   };

   const handleOpen = () => {
      if (disabled) return;
      updateCoords();
      setIsOpen(true);
      if (selectedOption && searchTerm === selectedOption.name) setSearchTerm('');
   };

   useEffect(() => {
      if (!isOpen) return;
      const handler = () => updateCoords();
      window.addEventListener('resize', handler);
      window.addEventListener('scroll', handler, true);
      return () => {
         window.removeEventListener('resize', handler);
         window.removeEventListener('scroll', handler, true);
      };
   }, [isOpen]);

   const filtered = options.filter(o => {
      const term = searchTerm.toLowerCase();
      return o.name.toLowerCase().includes(term) || (o.type && o.type.toLowerCase().includes(term));
   });

   return (
      <div className="relative w-full h-full" ref={wrapperRef}>
         {label && <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1 tracking-widest">{label}</label>}
         <div 
            className={plain 
              ? `flex items-center w-full h-full bg-transparent px-3 transition-all ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer'}`
              : `flex items-center bg-white border border-slate-200 rounded-2xl px-4 py-2 shadow-inner transition-all ${isOpen ? 'ring-2 ring-primary/20 border-primary' : ''} ${disabled ? 'opacity-80 bg-slate-50' : ''}`
            }
            onClick={handleOpen}
         >
            {Icon ? <Icon size={16} className="text-slate-400 mr-2 shrink-0" /> : <Search size={16} className="text-slate-400 mr-2 shrink-0" />}
            <input
               ref={inputRef}
               type="text"
               className={`w-full bg-transparent outline-none font-bold text-slate-700 placeholder-slate-400 text-sm ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
               placeholder={placeholder}
               value={isOpen ? searchTerm : (selectedOption?.name || '')}
               onChange={e => { setSearchTerm(e.target.value); if (!isOpen) handleOpen(); }}
               readOnly={disabled}
            />
            <ChevronDown size={14} className={`text-slate-300 transition-transform shrink-0 ml-1 ${isOpen ? 'rotate-180' : ''}`} />
         </div>

         {isOpen && createPortal(
            <div 
              ref={dropdownRef} 
              className="fixed bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-y-auto z-[9999] animate-in fade-in zoom-in-95 duration-100" 
              style={{ top: coords.top, left: coords.left, width: coords.width, maxHeight: coords.maxHeight }}
            >
               {filtered.length > 0 ? filtered.map(opt => (
                  <div 
                    key={opt.id} 
                    className="px-4 py-3 text-sm cursor-pointer hover:bg-primary/5 flex justify-between items-center border-b border-slate-50 last:border-0 transition-colors" 
                    onMouseDown={(e) => { e.preventDefault(); onChange(opt.id); setIsOpen(false); setSearchTerm(opt.name); }}
                  >
                     <div className="flex flex-col">
                        <span className="font-black text-slate-800">{opt.name}</span>
                        {opt.type && <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider">{opt.type}</span>}
                     </div>
                  </div>
               )) : <div className="p-6 text-sm text-slate-400 text-center italic font-bold">No options found</div>}
            </div>, document.body
         )}
      </div>
   );
};
