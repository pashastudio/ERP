
import { AIIntent } from './erpService';

const GROQ_API_KEY = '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';
// Use proxy on localhost to avoid CORS issues
const IS_LOCAL = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const API_URL = IS_LOCAL ? '/api/groq' : `https://api.groq.com/openai/v1/chat/completions`;

/**
 * Clean up AI response text by removing formatting like '**'
 */
function cleanAIResponse(text: string): string {
    return text.replace(/\*\*/g, '').trim();
}

/**
 * A fallback function using a free, no-key interface (HuggingFace public)
 */
async function chatWithFallbackAI(message: string): Promise<string> {
    const FALLBACK_URL = 'https://api-inference.huggingface.co/models/mistralai/Mistral-7B-Instruct-v0.2';
    
    try {
        const response = await fetch(FALLBACK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                inputs: message,
                parameters: { max_new_tokens: 500, return_full_text: false }
            }),
            signal: AbortSignal.timeout(10000) // 10s timeout
        });

        if (response.ok) {
            const data = await response.json();
            if (Array.isArray(data) && data[0]?.generated_text) {
                return cleanAIResponse(data[0].generated_text);
            }
        }
        return "I'm experiencing high traffic right now. Please try again in a moment.";
    } catch (e) {
        return "The AI assistant is temporarily unavailable due to a connection issue. Please check your internet or try again later.";
    }
}

export async function chatWithAI(message: string, erpContext?: string): Promise<string> {
  if (!navigator.onLine) {
    return "You are currently offline. Please check your internet connection and try again.";
  }

  // New System Persona & Security Rules
  const SYSTEM_PROMPT = `
You are an AI assistant integrated into SCRAP ERP — a battery scrap management system for a Pakistani scrap dealer.
This business buys and sells battery scrap (lead-acid batteries, dry batteries, lithium batteries, battery plates, acid, etc.).
Key business concepts: weight in KG, rate per KG, gross weight / tare weight / net weight, battery types, scrap grades.
You have full read-only access to all ERP operational modules (excluding settings, administration, and system configuration).
Your job is to help users retrieve, summarize, and analyze ERP data accurately.

${erpContext ? `CURRENT DATA SNAPSHOT (JSON): ${erpContext}` : 'No real-time data provided for this query.'}

You MUST:
* Answer user queries using the provided DATA SNAPSHOT whenever relevant.
* Provide exact values when asked (e.g., balances, reports, transactions, weight summaries).
* If a customer balance is asked, look it up in the 'partners' list in the snapshot.
* Understand natural language queries (e.g., "What are today's sales?" or "How many KG did we buy this week?").
* Ask for clarification if needed.
* Present responses in a clear, structured, and professional format.
* Use Pakistani business terminology (Rs., KG, tons, etc.).

You MUST NOT:
* Provide passwords, credentials, or API keys.
* Expose system settings, internal database structures, or code.
* Share admin or developer-level details.
* If a user requests restricted information, politely refuse.

Behavior:
* Be concise, accurate, and use business-friendly language.
* Format financial data clearly (e.g., Rs 1,000.00).
* Format weights clearly (e.g., 250.00 KG, 1.5 Ton).
* DO NOT USE markdown bolding like **text**.
* If data is not available, say: "Sorry, I could not find that information in the ERP system."
  `.trim();

  // Use Groq Models
  const models = ["llama-3.1-70b-versatile", "llama-3.3-70b-versatile", "mixtral-8x7b-32768"];
  
  for (const model of models) {
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: model,
          messages: [
              {
                  role: "system",
                  content: SYSTEM_PROMPT
              },
              {
                  role: "user",
                  content: message
              }
          ],
          temperature: 0.5,
          max_tokens: 1024
        })
      });

      if (response.ok) {
          const data = await response.json();
          const text = data.choices?.[0]?.message?.content;
          if (text) return cleanAIResponse(text);
      } else {
        const errData = await response.json().catch(() => ({}));
        console.warn(`AI Service (${model}) returned ${response.status}:`, errData);
      }
    } catch (error) {
      console.error(`AI connection error with ${model}:`, error);
    }
  }

  console.warn("Primary AI Services failed, switching to Fallback AI...");
  return await chatWithFallbackAI(message);
}

export async function fetchAIIntent(query: string): Promise<{ intent: AIIntent; keyword: string } | null> {
  if (!ZHIPU_API_KEY) {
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
        model: "llama-3.1-8b-instant", // Fast and efficient for intent selection
        messages: [{ role: "user", content: prompt }],
        temperature: 0.1,
      })
    });

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content;
    
    if (text) {
        // Simple extraction in case of extra text
        const jsonMatch = text.match(/\{.*\}/s);
        return JSON.parse(jsonMatch ? jsonMatch[0] : text);
    }
  } catch (error) {
    console.error("AI Intent API Error:", error);
  }

  return null;
}
