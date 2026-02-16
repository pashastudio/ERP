
import React, { createContext, useContext, useState, ReactNode, useCallback, useEffect } from 'react';
import { X, CheckCircle, AlertTriangle, Info } from 'lucide-react';

type NotificationType = 'SUCCESS' | 'ERROR' | 'INFO';

export interface NotificationItem {
  id: string;
  message: string;
  type: NotificationType;
  timestamp: number;
  read: boolean;
}

interface NotificationContextType {
  showNotification: (message: string, type: NotificationType) => void;
  notifications: NotificationItem[];
  unreadCount: number;
  markAllAsRead: () => void;
  removeNotification: (id: string) => void;
  clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider = ({ children }: { children?: ReactNode }) => {
  const [toast, setToast] = useState<{ message: string; type: NotificationType } | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Cleanup notifications older than 24 hours on mount
  useEffect(() => {
    const cleanOldNotifications = () => {
      const now = Date.now();
      const twentyFourHours = 24 * 60 * 60 * 1000;
      setNotifications(prev => prev.filter(n => (now - n.timestamp) < twentyFourHours));
    };
    
    cleanOldNotifications();
    // Optional: Run cleanup periodically (e.g., every hour) if the app stays open long
    const interval = setInterval(cleanOldNotifications, 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const showNotification = useCallback((message: string, type: NotificationType) => {
    // 1. Show the Toast (Floating Banner)
    setToast({ message, type });
    
    // Auto-dismiss Toast
    const duration = type === 'ERROR' ? 5000 : 3000;
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, duration);

    // 2. Add to Notification History (Bell Icon)
    const newItem: NotificationItem = {
      id: Math.random().toString(36).substr(2, 9),
      message,
      type,
      timestamp: Date.now(),
      read: false
    };

    setNotifications(prev => [newItem, ...prev]);
  }, []);

  const dismissToast = () => setToast(null);

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const clearAll = () => {
    setNotifications([]);
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <NotificationContext.Provider value={{ 
      showNotification, 
      notifications, 
      unreadCount, 
      markAllAsRead, 
      removeNotification,
      clearAll
    }}>
      {children}
      
      {/* Floating Notification Banner (Toast) */}
      {toast && (
        <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-[9999] animate-in slide-in-from-top-2 fade-in duration-300">
          <div className={`flex items-center space-x-3 px-6 py-4 rounded-xl shadow-2xl min-w-[320px] max-w-lg border ${
            toast.type === 'ERROR' ? 'bg-white border-red-100 text-red-700' : 
            toast.type === 'SUCCESS' ? 'bg-white border-emerald-100 text-emerald-700' : 
            'bg-white border-blue-100 text-blue-700'
          }`}>
             <div className={`p-2 rounded-full flex-shrink-0 ${
               toast.type === 'ERROR' ? 'bg-red-100' : 
               toast.type === 'SUCCESS' ? 'bg-emerald-100' : 'bg-blue-100'
             }`}>
               {toast.type === 'ERROR' && <AlertTriangle size={20} />}
               {toast.type === 'SUCCESS' && <CheckCircle size={20} />}
               {toast.type === 'INFO' && <Info size={20} />}
             </div>
             <div className="flex-1">
               <h4 className="font-bold text-sm uppercase tracking-wide mb-0.5">{toast.type}</h4>
               <p className="text-sm font-medium text-slate-600 leading-tight">{toast.message}</p>
             </div>
             <button onClick={dismissToast} className="text-slate-400 hover:text-slate-600 transition-colors">
               <X size={18} />
             </button>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
};

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotification must be used within a NotificationProvider');
  return context;
};
