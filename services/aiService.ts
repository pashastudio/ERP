
import { AIIntent } from './erpService';

const ZHIPU_API_KEY = '5c1088d9f9e64ce697623ebfd20fed4a.k39juElpOu7M4jMF';
const API_URL = `https://open.bigmodel.cn/api/paas/v4/chat/completions`;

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
                return cleanAIResponse(data[0].generated_text);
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

  // Use ZhipuAI API
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ZHIPU_API_KEY}`
      },
      body: JSON.stringify({
        model: "glm-5-turbo",
        messages: [
            {
                role: "system",
                content: "You are an intelligent ERP Assistant for PASHA ERP. Your goal is to help users manage their business efficiently. Provide concise, helpful, and professional responses. DO NOT use markdown bolding like **text**."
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
        if (text) return cleanAIResponse(text);
    }
    
    console.warn("AI Service hit an issue, switching to Fallback AI...");
  } catch (error) {
    console.warn("AI Service failed, switching to Fallback AI...");
  }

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
        'Authorization': `Bearer ${ZHIPU_API_KEY}`
      },
      body: JSON.stringify({
        model: "glm-5-turbo",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.1,
        // BigModel supports tools or json_object depending on model, but glm-4 works well with direct prompts too.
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
