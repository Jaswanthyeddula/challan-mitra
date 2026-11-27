# 🛡️ ChallanMitra: Voice-First Traffic Dispute Copilot

> **Built for Scaler × Wispr Flow National Hackathon ("India Runs on Voice")**  
> *Track:* Civic Services  
> *Target Forum:* Virtual Traffic Court (`vcourts.gov.in`)

---

## 📌 Executive Summary

**ChallanMitra** is a voice-first legal drafting assistant designed for India's 15+ million commercial drivers (auto drivers, cabbies, and delivery riders). It allows drivers to contest unfair camera-generated e-challans (such as yielding to an ambulance or camera OCR errors) simply by speaking in their mother tongue (Hindi, Hinglish, or regional dialects). 

The system maps spoken grievances to applicable provisions of the **Motor Vehicles Act 1988** and generates a structured, formal **Draft Dispute Petition** ready for review and submission on the official **Virtual Traffic Court (`vcourts.gov.in`)**.

---

## ⚡ Zero-Key Quickstart with Docker (Port 3000:3000)

Per hackathon requirements, the app starts and displays the complete interface with **NO secret keys and NO `.env` file**:

```bash
# 1. Clone repository
git clone https://github.com/<your-username>/challan-mitra.git
cd challan-mitra

# 2. Start container with one command
docker compose up --build
```

Open **`http://localhost:3000`** in your browser.

* The application will immediately display the driver cockpit interface.
* The **3 Quick Presets** work completely offline from stored legal responses.
* Click any preset (e.g., *"Ambulance Yield"*) to see the statutory legal analysis, hear the spoken Hindi voice explanation, preview the formal court draft, and download the petition PDF.

---

## 💻 Local Quickstart (Without Docker)

```bash
# Install dependencies
npm install

# Start server on http://localhost:3000
npm start
```

---

## 🔑 Live AI Mode (Optional)

If you wish to test custom voice inputs using live Gemini AI:

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Add your Gemini API Key:
   ```env
   PORT=3000
   GEMINI_API_KEY=AIzaSy...your_actual_key_here
   ```
3. Restart the server (`npm start` or `docker compose up`).

*Note: If no API key is provided, typing or speaking custom input gracefully alerts the user that live AI requires a key, and suggests testing one of the 3 offline presets without failing or crashing.*

---

## ⚖️ Statutory Legal Mapping

ChallanMitra accurately distinguishes between the alleged infraction and statutory defense grounds:

| Case Scenario | Alleged Violation Notice | Statutory Legal Defense Ground |
| :--- | :--- | :--- |
| **1. Emergency Vehicle Yield** | **Section 119, MV Act 1988** *(Disobedience of mandatory traffic sign / red light)* | **Section 194E, MV (Amendment) Act 2019** *(Mandatory statutory duty of driver to allow free passage to emergency vehicles)* read with **Regulation 27, MV (Driving) Regulations 2017** & **Doctrine of Necessity (Section 19 BNS / Section 81 IPC)**. |
| **2. Camera Plate OCR Glitch** | **Section 183 / Section 119, MV Act 1988** | **Patent Clerical Error under Rule 50, CMVR 1989 & Section 63 BSA / Section 65B IEA** *(Multi-attribute forensic comparison: camera photo depicts vehicle classification mismatch, e.g., 4-wheeler car vs 2-wheeler scooter, or color discrepancy)*. |
| **3. Amber Light Dilemma Trap** | **Section 119, MV Act 1988** | **IRC:93-1985 Guidelines (Indian Roads Congress)** *(Signal clearance interval &lt;1.5s created an unavoidable dilemma zone where abrupt braking risked rear-end collision)* read with **Regulation 6, MV (Driving) Regulations 2017**. |
| **4. Obscured Road Sign** | **Section 119, MV Act 1988** | **Section 116(1), MV Act 1988** *(Statutory obligation of authorities to maintain visible road markings and non-obstructed traffic signs)*. |

---

## 📷 Forensic Evidence Upload & Multi-Attribute Verification

ChallanMitra includes a client-side Evidence Upload Studio with zero API keys:

1. **Operation-Specific Document Checklist**: Dynamically highlights required documents based on the chosen dispute (e.g. ANPR Glitch requires Challan Photo + Vehicle Photo + RC Document, while Emergency Corridor requires Dashcam Footage).
2. **Multi-Attribute Vehicle Verification**: Traffic cameras don't just misread plates—they often photograph a 4-Wheeler Car and fine a 2-Wheeler Scooter owner. ChallanMitra cross-checks:
   - Registration Mark (HSRP plate OCR via Tesseract.js WASM)
   - Vehicle Body Classification (Section 2(21) vs 2(27) MV Act)
   - Vehicle Body Color
   - Vahan RC Record (Form 23)
3. **Real In-Browser OCR**: Scans images on the client side without paid cloud APIs. Random non-vehicle images (such as certificates or receipts) are honestly marked as `No plate recognized` without fabricating false data.
4. **Automated Annexures**: Generates formal court annexures (Annexure A to D) embedded directly in the Virtual Traffic Court petition.

---

## 📂 Project Structure

```
challan-mitra/
├── .env.example          # Sample environment variables
├── .gitignore            # Git exclusion rules
├── Dockerfile            # Production Node 20 alpine image
├── docker-compose.yml    # Port mapping 3000:3000 zero-key setup
├── package.json          # Dependencies (Express, @google/generative-ai, cors)
├── server.js             # Express backend with /api/triage and /api/presets
├── data/
│   └── presets.json      # Stored offline legal responses (Ambulance, Plate Glitch, Amber Dilemma)
├── public/
│   ├── index.html        # Mobile driver cockpit UI
│   ├── app.js            # Voice STT/TTS engine, preset loader, PDF generator
│   └── styles.css        # High-contrast driver theme & print styles
└── docs/
    └── PITCH_DECK.md     # Text-based pitch deck points for Round 2
```

---

## 📜 Legal Disclaimer

*ChallanMitra is an AI-powered legal drafting assistant and does not constitute formal legal counsel or advocacy. Draft petitions must be independently verified and submitted by the vehicle owner via the official Virtual Court portal ([vcourts.gov.in](https://vcourts.gov.in)).*
