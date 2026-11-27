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
| **1. Emergency Vehicle Yield** | **Section 119, MV Act 1988** *(Disobedience of mandatory traffic sign / red light)* | **Section 194E, MV (Amendment) Act 2019** *(Mandatory statutory duty of driver to allow free passage to emergency vehicles)* read with **Regulation 27, MV (Driving) Regulations 2017** & **Doctrine of Necessity (Sec 81 IPC / Sec 35 BNS)**. |
| **2. Camera Plate OCR Glitch** | **Section 183 / Section 119, MV Act 1988** | **Patent Clerical Error under Rule 50, CMVR 1989** *(Photographic capture clearly depicts vehicle classification mismatch, e.g., car vs two-wheeler)*. |
| **3. Amber Light Dilemma Trap** | **Section 119, MV Act 1988** | **IRC:93-1985 Guidelines (Indian Roads Congress)** *(Signal controller clearance interval &lt;1.5s created an unavoidable dilemma zone where stopping risked rear-end collision)*. |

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
