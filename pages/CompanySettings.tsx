import React, { useState, useRef, useEffect } from 'react';
import { Save, Upload, Building, Image as ImageIcon, ShieldCheck, RefreshCw, AlertTriangle } from 'lucide-react';
import { getCompanyProfile, updateCompanyProfile, getAuditLogs, resetERPData, getSessionUser } from '../services/erpService';
import { CompanyProfile, AuditLogEntry } from '../types';
import { useNotification } from '../contexts/NotificationContext';

interface CompanySettingsProps {
  onUpdate: () => void;
}

const CompanySettings: React.FC<CompanySettingsProps> = ({ onUpdate }) => {
  const [profile, setProfile] = useState<CompanyProfile>(getCompanyProfile());
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'EDITED' | 'DELETED'>('ALL');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showNotification } = useNotification();

  const currentUser = getSessionUser();
  const isAdmin = currentUser?.role === 'ADMIN';

  useEffect(() => {
    setLogs(getAuditLogs());
  }, []);

  const refreshLogs = () => {
    setLogs(getAuditLogs());
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setProfile(prev => ({ ...prev, logoUrl: result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateCompanyProfile(profile);
    showNotification('Company settings updated successfully.', 'SUCCESS');
    onUpdate(); // Trigger parent refresh to update Header logo
  };

  const filteredLogs = logs.filter(log => {
    if (filter === 'ALL') return true;
    if (filter === 'EDITED') return log.action === 'UPDATE' && (log.module === 'SALES' || log.details.toLowerCase().includes('invoice'));
    if (filter === 'DELETED') return log.action === 'DELETE' && (log.module === 'SALES' || log.details.toLowerCase().includes('invoice'));
    return true;
  });

  const displayLogs = filter === 'ALL' ? filteredLogs.slice(0, 50) : filteredLogs;

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center space-x-3 border-b pb-4">
        <div className="p-2 bg-blue-100 rounded-lg text-blue-600">
          <Building size={24} />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Company Profile</h2>
          <p className="text-gray-500 text-sm">Manage your company branding and details for invoices and reports.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 md:p-8">

        {/* Logo Section */}
        <div className="mb-8 flex flex-col items-center sm:flex-row sm:items-start sm:space-x-8">
          <div className="mb-4 sm:mb-0">
            <label className="block text-sm font-bold text-gray-700 mb-2">Company Logo</label>
            <div
              className="w-40 h-40 border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center bg-gray-50 overflow-hidden relative group cursor-pointer hover:border-blue-400 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              {profile.logoUrl ? (
                <img src={profile.logoUrl} alt="Company Logo" className="w-full h-full object-contain p-2" />
              ) : (
                <ImageIcon className="text-gray-400 w-12 h-12" />
              )}
              <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs font-medium">
                <Upload size={20} className="mb-1" />
                <span>Click to Upload</span>
              </div>
            </div>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept="image/png, image/jpeg"
              onChange={handleImageUpload}
            />
            <p className="text-xs text-gray-400 mt-2 text-center sm:text-left">Recommended: 200x200px PNG</p>
          </div>

          <div className="flex-1 w-full grid grid-cols-1 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Company Name</label>
              <input
                type="text"
                name="name"
                value={profile.name}
                onChange={handleChange}
                className="w-full border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2.5"
                required
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tax ID / GST / VAT</label>
                <input
                  type="text"
                  name="taxId"
                  value={profile.taxId}
                  onChange={handleChange}
                  className="w-full border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2.5"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  name="phone"
                  value={profile.phone}
                  onChange={handleChange}
                  className="w-full border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2.5"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
              <input
                type="email"
                name="email"
                value={profile.email}
                onChange={handleChange}
                className="w-full border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2.5"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
              <input
                type="text"
                name="website"
                value={profile.website}
                onChange={handleChange}
                className="w-full border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2.5"
              />
            </div>
          </div>
        </div>

        <div className="border-t pt-6">
          <label className="block text-sm font-medium text-gray-700 mb-1">Address (For Invoices)</label>
          <textarea
            name="address"
            rows={3}
            value={profile.address}
            onChange={handleChange}
            className="w-full border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-3"
          />
        </div>

        <div className="mt-8 flex justify-end">
          <button
            type="submit"
            className="flex items-center bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 shadow-md transform hover:scale-105 transition-all font-semibold"
          >
            <Save size={20} className="mr-2" />
            Save Changes
          </button>
        </div>
      </form>

      {/* Audit Log Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 md:p-8 mt-8">
        <div className="flex flex-col md:flex-row justify-between items-center mb-6 space-y-4 md:space-y-0">
          <div className="flex items-center space-x-3">
            <ShieldCheck className="text-emerald-600" size={24} />
            <div>
              <h3 className="text-lg font-bold text-gray-800">Audit & Activity Log</h3>
              <p className="text-sm text-gray-500">Track who created, edited, or deleted records.</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <div className="flex bg-gray-100 p-1 rounded-lg">
              <button
                onClick={() => setFilter('ALL')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${filter === 'ALL' ? 'bg-white shadow text-gray-800' : 'text-gray-500 hover:bg-gray-200'}`}
              >
                All Activity
              </button>
              <button
                onClick={() => setFilter('EDITED')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${filter === 'EDITED' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:bg-gray-200'}`}
              >
                Edited Invoices
              </button>
              <button
                onClick={() => setFilter('DELETED')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${filter === 'DELETED' ? 'bg-white shadow text-red-600' : 'text-gray-500 hover:bg-gray-200'}`}
              >
                Deleted Invoices
              </button>
            </div>
            <button onClick={refreshLogs} className="p-2 hover:bg-gray-100 rounded-full text-gray-500 transition-colors" title="Refresh Logs">
              <RefreshCw size={20} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border rounded-lg">
          <table className="w-full text-sm text-left min-w-[700px]">
            <thead className="bg-gray-50 text-gray-600 font-semibold border-b">
              <tr>
                <th className="px-4 py-3">Date & Time</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Module</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {displayLogs.length > 0 ? (
                displayLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {new Date(log.date).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-700">
                      {log.username}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${log.action === 'CREATE' ? 'bg-green-100 text-green-700' :
                          log.action === 'UPDATE' ? 'bg-blue-100 text-blue-700' :
                            log.action === 'DELETE' ? 'bg-red-100 text-red-700' :
                              'bg-gray-100 text-gray-700'
                        }`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{log.module}</td>
                    <td className="px-4 py-3 text-gray-800 max-w-md truncate" title={log.details}>
                      {log.details}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                    No activity logs found for this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-gray-400 mt-2 text-right">
          {filter === 'ALL' ? 'Showing last 50 activities.' : `Showing ${displayLogs.length} filtered records.`}
        </p>
      </div>

      {/* Danger Zone - ADMIN ONLY */}
      {isAdmin && (
        <div className="bg-red-50 rounded-xl shadow-sm border border-red-200 p-6 md:p-8 mt-8">
          <div className="flex items-center space-x-3 mb-4">
            <AlertTriangle className="text-red-600" size={24} />
            <div>
              <h3 className="text-lg font-bold text-red-800">Danger Zone</h3>
              <p className="text-sm text-red-600">These actions are permanent and cannot be undone.</p>
            </div>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-center bg-white p-4 rounded-lg border border-red-100">
            <div className="mb-4 md:mb-0">
              <h4 className="font-bold text-slate-800 text-sm">Reset All ERP Data</h4>
              <p className="text-xs text-slate-500 max-w-md mt-1">
                This will delete all Invoices, Products, Customers, Suppliers, Claims, and Ledger entries.
                The Chart of Accounts and User accounts will be preserved.
              </p>
            </div>
            <button
              onClick={async () => {
                if (window.confirm("CRITICAL WARNING: Are you sure you want to WIPE ALL DATA? This will delete every transaction, product, and partner record.")) {
                  if (window.confirm("LAST CHANCE: This action is destructive and IRREVERSIBLE. Proceed with 0 data reset?")) {
                    try {
                      await resetERPData();
                      showNotification("System reset successful. All data cleared.", "SUCCESS");
                      setTimeout(() => {
                        window.location.reload();
                      }, 1500);
                    } catch (e: any) {
                      showNotification("Reset failed: " + e.message, "ERROR");
                    }
                  }
                }
              }}
              className="bg-red-600 text-white px-6 py-2 rounded-lg text-sm font-bold hover:bg-red-700 transition-colors shadow-md whitespace-nowrap"
            >
              Factory Reset Data
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanySettings;