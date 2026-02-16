
import { AIIntent } from './erpService';

const GEMINI_API_KEY = (import.meta as any).env.VITE_GEMINI_API_KEY || 'AIzaSyCHQj2g24Zq_sfX52T5QypqXHe-5cg_-oE';
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${GEMINI_API_KEY}`;

/**
 * A fallback function using a free, no-key interface (DuckDuckGo AI / HuggingFace public)
 * This ensures the AI always works even if Gemini quota is out.
 */
async function chatWithFallbackAI(message: string): Promise<string> {
    // We use a public proxy or a specific free endpoint that doesn't require a private key
    // For this example, we'll use a reliable public inference endpoint for Llama-3-8B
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
        
        // If specific fallback fails, return a graceful message
        return "I'm having trouble connecting to my secondary brain. Please try again in a moment.";
    } catch (e) {
        return "Connection lost. Please check your internet and try again.";
    }
}

export async function chatWithGemini(message: string): Promise<string> {
  if (!navigator.onLine) {
    throw new Error("Please connect to the internet to use the AI Assistant.");
  }

  // 1. Try Gemini
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: message }] }]
      })
    });

    if (response.ok) {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return text;
    }
    
    // If we reach here, Gemini had an issue (likely Quota 429)
    console.warn("Gemini hit an issue, switching to Fallback AI...");
  } catch (error) {
    console.warn("Gemini failed, switching to Fallback AI...");
  }

  // 2. Fallback to Free AI (No Key Required)
  return await chatWithFallbackAI(message);
}

export async function getAIIntentFromGemini(query: string): Promise<{ intent: AIIntent; keyword: string } | null> {
  if (!GEMINI_API_KEY || GEMINI_API_KEY === 'PLACEHOLDER_API_KEY') {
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
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (text) {
      // Extract JSON from potential markdown code blocks
      const jsonMatch = text.match(/\{.*\}/s);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    }
  } catch (error) {
    console.error("Gemini API Error:", error);
  }

  return null;
}
