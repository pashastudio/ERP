import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Bot, User, WifiOff, Loader2, Sparkles } from 'lucide-react';
import { chatWithGemini } from '../services/aiService';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

interface AIChatModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AIChatModal: React.FC<AIChatModalProps> = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: 'Hello! I am your Pasha ERP AI Assistant. How can I help you today?',
      timestamp: Date.now()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const ACCOUNTING_BATTERY_QUESTIONS = [
    "How to account for battery warranty claims?",
    "What is the correct accounting entry for battery replacement under warranty?",
    "How to handle dead-on-arrival (DOA) battery claims in accounts?",
    "How to record battery scrap or damaged stock in accounting?",
    "How GST applies on battery sales and replacements?",
    "How to manage battery stock loss in ERP accounting?",
    "What accounting treatment for customer battery return?"
  ];

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (manualText?: string) => {
    const textToSend = manualText || inputValue;
    if (!textToSend.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: textToSend,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMsg]);
    if (!manualText) setInputValue('');
    setIsLoading(true);

    try {
      if (!navigator.onLine) {
        throw new Error("Please connect to the internet to use the AI.");
      }

      const aiResponseText = await chatWithGemini(userMsg.content);
      
      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: aiResponseText,
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, aiMsg]);
    } catch (error: any) {
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: error.message || "Connection failed. Please check your internet.",
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center sm:justify-end sm:items-end sm:p-6 bg-black/20 backdrop-blur-sm sm:bg-transparent sm:backdrop-blur-none pointer-events-auto">
      <div className="bg-white dark:bg-slate-900 w-full h-full sm:w-[400px] sm:h-[600px] sm:rounded-2xl shadow-2xl flex flex-col border border-slate-200 dark:border-slate-700 overflow-hidden animate-in slide-in-from-bottom-10 fade-in duration-300">
        
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-blue-600 to-indigo-600 flex items-center justify-between text-white shadow-md shrink-0">
          <div className="flex items-center gap-2">
            <div className="bg-white/20 p-1.5 rounded-lg backdrop-blur-sm">
                <Sparkles size={18} className="text-yellow-300" />
            </div>
            <div>
                <h3 className="font-bold text-sm">Pasha AI Assistant</h3>
                <p className="text-[10px] text-blue-100 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Powered by Google Gemini
                </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

                {/* Messages Area */}

                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-950/50 custom-scrollbar">

                  {messages.map((msg) => (

                    <div 

                      key={msg.id} 

                      className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}

                    >

                      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${

                        msg.role === 'assistant' 

                          ? 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg' 

                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'

                      }`}>

                        {msg.role === 'assistant' ? <Bot size={16} /> : <User size={16} />}

                      </div>

                      

                      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${

                        msg.role === 'assistant'

                          ? 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-100 dark:border-slate-700 rounded-tl-none'

                          : 'bg-blue-600 text-white rounded-tr-none'

                      }`}>

                         {msg.content.includes("connect to the internet") ? (

                            <div className="flex items-center gap-2 text-red-500 dark:text-red-400 font-medium">

                                <WifiOff size={16} />

                                {msg.content}

                            </div>

                         ) : (

                            msg.content.split('\n').map((line, i) => (

                                <p key={i} className="mb-1 last:mb-0">{line}</p>

                            ))

                         )}

                      </div>

                    </div>

                  ))}

        

                  {/* Quick Suggestions Chips */}

                  {messages.length === 1 && (

                    <div className="pt-2 animate-in fade-in slide-in-from-bottom-2 duration-700 delay-300">

                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 ml-1 flex items-center gap-2">

                         <Sparkles size={10} className="text-blue-500" />

                         Suggested Questions

                       </p>

                                      <div className="flex flex-col gap-2">

                                        {ACCOUNTING_BATTERY_QUESTIONS.map((q, idx) => (

                                          <button

                                            key={idx}

                                            onClick={() => handleSendMessage(q)}

                                            className="text-left px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 rounded-xl text-[11px] text-slate-600 dark:text-slate-300 transition-all hover:bg-blue-50 dark:hover:bg-blue-900/20 shadow-sm group"

                                          >

                                            {q}

                                          </button>

                                        ))}

                                      </div>

                       

                    </div>

                  )}

                  

                  {isLoading && (

        
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-lg">
                <Bot size={16} />
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-2xl rounded-tl-none px-4 py-3 shadow-sm border border-slate-100 dark:border-slate-700">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce"></span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <div className="relative flex items-center gap-2">
             <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask me anything..."
                className="w-full bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-xl pl-4 pr-12 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all placeholder:text-slate-400"
                disabled={isLoading}
             />
             <button 
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || isLoading}
                className="absolute right-2 p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:hover:bg-blue-600"
             >
                {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
             </button>
          </div>
          <div className="text-center mt-2">
             <p className="text-[10px] text-slate-400">
                AI can make mistakes. Please verify important information.
             </p>
          </div>
        </div>

      </div>
    </div>
  );
};
