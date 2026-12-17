# JobLens — Premium Job Circular Scanner

## Requirements
- Node.js 18 or newer
- Google Gemini API key (recommended) or DeepSeek API key

## Run locally
1. Extract the ZIP.
2. Open a terminal in this folder.
3. Run `npm install`
4. Run `npm start`
5. Open `http://localhost:3000`
6. In AI Agent Setup, choose Gemini, enter your API key, then click **Save & Connect**.
7. Click **Test connection**. Upload a job circular PDF and click **তথ্য বের করুন**.

## Default models
- Gemini: `gemini-3.8-flash` (or choose `gemini-3.5-flash-lite`)
- DeepSeek: `deepseek-chat` (or `deepseek-reasoner`)

Model availability and free quotas vary by provider, region, and account. Use the exact model IDs available to your API account.

## Security notes
- API key is saved server-side to `.env` with restrictive file permissions; it is not saved in browser local storage.
- Never commit `.env` to Git or expose it to the public.
- The settings page is intended for a private/local deployment. Before public deployment, protect settings with admin login/authentication, add HTTPS, stronger upload validation, per-user quotas, and audit provider data handling.
- Extracted PDF text is sent to your configured AI provider for analysis.
- PDF text extraction and OCR use PDF.js and Tesseract.js loaded from CDNs; internet is needed.
- OCR is a fallback for scanned/image-only pages. Check critical dates, fees, and eligibility against the original circular.
