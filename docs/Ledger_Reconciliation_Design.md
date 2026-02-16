# Ledger Reconciliation with OCR - Technical Design

## 1. Overview
This feature allows users to reconcile internal ERP ledgers with external statements uploaded in CSV, Excel, PDF, or Image (JPG/PNG) formats. Images are processed via OCR (Optical Character Recognition) to extract transaction data, which is then normalized and compared against internal records.

## 2. Database Schema (PostgreSQL)

```sql
-- Store the reconciliation session metadata
CREATE TABLE reconciliation_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    internal_account_id VARCHAR(50) NOT NULL,
    external_file_url TEXT, -- Path to stored JPG/PDF/CSV
    status VARCHAR(20) DEFAULT 'PENDING', -- PENDING, PROCESSING, COMPLETED, REVIEW_REQUIRED
    created_at TIMESTAMP DEFAULT NOW()
);

-- Store extracted external ledger entries (Staging Area)
CREATE TABLE external_ledger_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES reconciliation_sessions(id),
    
    -- Extracted Fields
    entry_date DATE,
    description TEXT,
    reference VARCHAR(100),
    debit DECIMAL(18, 2) DEFAULT 0,
    credit DECIMAL(18, 2) DEFAULT 0,
    
    -- OCR Metadata
    ocr_confidence DECIMAL(5, 2), -- 0.00 to 100.00
    ocr_raw_text TEXT, -- Original line text for debugging
    needs_manual_review BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMP DEFAULT NOW()
);

-- Store reconciliation results
CREATE TABLE reconciliation_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES reconciliation_sessions(id),
    internal_entry_id UUID, -- Link to internal ledger table
    external_entry_id UUID REFERENCES external_ledger_entries(id),
    
    match_status VARCHAR(20), -- MATCHED, PARTIAL, UNMATCHED
    match_score DECIMAL(5, 2), -- 0-100
    match_reason TEXT,
    
    amount_diff DECIMAL(18, 2),
    date_diff_days INT
);
```

## 3. Backend Logic (Python / FastAPI / Pandas)

### OCR Processing Service
```python
import pytesseract
from PIL import Image
import pandas as pd
import cv2

def process_image_ledger(image_path: str):
    # 1. Preprocessing
    img = cv2.imread(image_path)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]
    
    # 2. OCR Extraction
    # Assuming Tesseract is configured
    data = pytesseract.image_to_data(thresh, output_type=pytesseract.Output.DICT)
    
    # 3. Structure Parsing (Simplified)
    # Convert unstructured text to DataFrame based on Y-coordinates (lines)
    # Logic to identify Date, Debit, Credit columns based on regex patterns
    
    df = parse_ocr_text_to_dataframe(data)
    
    # 4. Confidence Check
    min_confidence = df['confidence'].min()
    needs_review = min_confidence < 80.0
    
    return {
        "data": df.to_dict('records'),
        "metadata": {
            "needs_review": needs_review,
            "avg_confidence": df['confidence'].mean()
        }
    }
```

### Reconciliation Algorithm
```python
def reconcile_ledgers(internal_df, external_df):
    results = []
    
    # Pass 1: Exact Match
    # Merge on Date + Amount (Debit/Credit)
    
    # Pass 2: Tolerance Match
    # Iterate remaining unmatched records
    # Check if Amount diff <= 1.0 AND Date diff <= 2 days
    
    # Pass 3: Fuzzy Description Match (Optional)
    # Use Levenshtein distance on Description if amounts match exactly
    
    return results
```

## 4. API Specification

### Upload & Process Endpoint
**POST** `/api/reconciliation/upload`

**Request:** `Multipart/Form-Data` (File: `.jpg`, `.png`, `.pdf`)

**Response:**
```json
{
  "sessionId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "PROCESSED",
  "ocrMetadata": {
    "confidence": 92.5,
    "needsReview": false
  },
  "extractedEntries": [
    {
      "date": "2024-01-15",
      "description": "Payment to Supplier X",
      "debit": 5000.00,
      "credit": 0.00,
      "confidence": 98.0
    }
    // ...
  ]
}
```

## 5. Security & Audit Controls
1.  **Original File Storage:** All uploaded images are stored in a secure S3 bucket (or local encrypted volume) with read-only access for audit trails.
2.  **No Auto-Posting:** OCR data is strictly for reconciliation comparison. No journal entries are created automatically from OCR data to prevent fraud or errors.
3.  **Confidence Flagging:** Any row with OCR confidence < 80% is flagged UI red for mandatory user verification.
