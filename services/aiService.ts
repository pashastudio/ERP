
import { AIIntent } from './erpService';

const GROQ_API_KEY = (import.meta as any).env.VITE_GROQ_API_KEY || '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';
const API_URL = `https://api.groq.com/openai/v1/chat/completions`;

/**
 * A fallback function using a free, no-key interface (HuggingFace public)
 */
async function chatWithFallbackAI(message: string): Promise<string> {
    const FALLBACK_URL = 'https://api-inference.huggingface.co/models/meta-llama/Meta-Llama-3-8B-Instruct';
    
    try {
        const response = await fetch(FALLBACK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                inputs: message,
                parameters: { max_new_tokens: 500, return_full_text: false }
            })
        });

        if (response.ok) {
            const data = await response.json();
            if (Array.isArray(data) && data[0]?.generated_text) {
                return data[0].generated_text;
            }
        }
        return "I'm having trouble connecting to my secondary brain. Please try again in a moment.";
    } catch (e) {
        return "Connection lost. Please check your internet and try again.";
    }
}

export async function chatWithAI(message: string): Promise<string> {
  if (!navigator.onLine) {
    throw new Error("Please connect to the internet to use the AI Assistant.");
  }

  // Use Groq API
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
            {
                role: "system",
                content: "You are an intelligent ERP Assistant for PASHA ERP. Your goal is to help users manage their business efficiently. Provide concise, helpful, and professional responses."
            },
            {
                role: "user",
                content: message
            }
        ],
        temperature: 0.7,
        max_tokens: 1024
      })
    });

    if (response.ok) {
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content;
        if (text) return text;
    }
    
    console.warn("Groq hit an issue, switching to Fallback AI...");
  } catch (error) {
    console.warn("Groq failed, switching to Fallback AI...");
  }

  return await chatWithFallbackAI(message);
}

export async function fetchAIIntent(query: string): Promise<{ intent: AIIntent; keyword: string } | null> {
  if (!GROQ_API_KEY) {
    return null;
  }

  const prompt = `
    You are an ERP Assistant. Analyze the user's natural language query and map it to one of the following intents:
    - CUSTOMER_BALANCE: If asking about how much a customer owes or their balance.
    - STOCK_CHECK: If asking about product stock levels or quantities.
    - INVOICE_QUERY: If asking for specific invoices or bills.
    - UNPAID_INVOICES: If asking for pending, unpaid, or overdue payments/invoices.
    - HIGHEST_SALE_CUSTOMER: If asking who is the best customer or has the most sales.
    - TODAY_CASH_REPORT: If asking about today's cash, sales, or collections.
    - GENERAL_SEARCH: For everything else.

    Return ONLY a JSON object in this format:
    {"intent": "INTENT_NAME", "keyword": "extracted_subject_or_name"}

    Query: "${query}"
  `;

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.1,
        response_format: { type: "json_object" }
      })
    });

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content;
    
    if (text) {
        return JSON.parse(text);
    }
  } catch (error) {
    console.error("Groq Intent API Error:", error);
  }

  return null;
}
