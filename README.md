# 🛡️ ChallanMitra: Voice-First Traffic Dispute Copilot

> **Built for Scaler × Wispr Flow National Hackathon ("India Runs on Voice")**  
> *Track:* Civic Services & Public Good  
> *Target Forum:* Virtual Traffic Court (`vcourts.gov.in`)

---

## 📌 Executive Summary

**ChallanMitra** is an assistive voice-first legal drafting copilot designed for India's 15+ million commercial drivers (auto drivers, cabbies, delivery riders) and everyday motorists. It allows citizens to contest erroneous, automated traffic camera challans (such as yielding to an emergency ambulance, optical character recognition errors, or defective yellow-light signals) simply by speaking in natural conversational speech (Hinglish, Hindi, or Telugu).

The system decomposes spoken grievances into structured legal fields (Wispr Flow NLP entity extraction) and maps them to applicable provisions of the **Motor Vehicles Act 1988**, the **Motor Vehicles (Driving) Regulations 2017**, and the **Central Motor Vehicles Rules 1989**. It then generates a formal, formatted **Draft Dispute Petition** with strictly verified documentary annexures ready for review and submission on the official **Virtual Traffic Court (`vcourts.gov.in`)**.

---

## ⚡ Zero-Key Quickstart with Docker (Port 3000:3000)

Per hackathon requirements, the app runs and presents the complete interface with **zero secret keys and zero `.env` setup required**:

```bash
# 1. Clone repository
git clone https://github.com/Jaswanthyeddula/challan-mitra.git
cd challan-mitra

# 2. Start container with one command
docker compose up --build
```

Open **`http://localhost:3000`** in your browser.

* The application immediately displays the driver cockpit.
* The **3 Quick Presets** run completely offline using the deterministic statutory legal engine.
* Click any preset (e.g., *"Ambulance Yield"*) to see the statutory legal analysis, hear the spoken vernacular voice explanation, preview the formal court draft, and export the petition PDF.

---

## 💻 Local Quickstart (Without Docker)

```bash
# Install dependencies
npm install

# Run automated statutory fact-checking test suite (24/24 tests)
npm test

# Start server on http://localhost:3000
npm start
```

---

## 🔑 Live AI Mode (Optional)

If you wish to test custom voice inputs using live Gemini AI instead of the offline statutory engine:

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

*Note: If no API key is provided, the application automatically runs in **Zero-Key Statutory Engine Mode**, allowing full evaluation via speech recognition and offline presets without failing or crashing.*

---

## ⚖️ Statutory Legal Mapping & Verification

ChallanMitra accurately distinguishes between the alleged infraction and statutory defense grounds based on official Indian legal gazettes:

| Offline Preset | Alleged Notice Citation | Verified Statutory Defense Ground |
| :--- | :--- | :--- |
| **1. Emergency Vehicle Yield** | **Section 119, Motor Vehicles Act, 1988** *(Disobedience of mandatory traffic signs / red light)* | **Section 194E, Motor Vehicles Act, 1988 (as inserted by the Motor Vehicles (Amendment) Act, 2019)** *(Mandatory duty of driver to draw to the side and allow free passage to emergency vehicles under penal sanction of ₹10,000 fine / 6 months imprisonment)* read with **Regulation 27(5)(a), Motor Vehicles (Driving) Regulations, 2017** & **Doctrine of Necessity (Section 19, Bharatiya Nyaya Sanhita, 2023 / Section 81, Indian Penal Code, 1860)**. |
| **2. Camera Plate OCR Glitch** | **Automated Camera Notice** *(e.g. under Section 119 / 183 / 184, Motor Vehicles Act, 1988)* | **Rule 50, Central Motor Vehicles Rules (CMVR), 1989** *(Form and manner of display of High Security Registration Plates)* read with **Section 63, Bharatiya Sakshya Adhiniyam, 2023** *(formerly Section 65B, Indian Evidence Act, 1872 — authentication of electronic camera records)* and **Section 2(21) vs Section 2(27), Motor Vehicles Act, 1988** *(Light Motor Vehicle car vs Two-Wheeler motorcycle classification distinction)*. |
| **3. Amber Light Dilemma Zone** | **Section 119, Motor Vehicles Act, 1988** *(Failure to stop before stop line)* | **Regulation 12(3)(b), Motor Vehicles (Driving) Regulations, 2017** *(Statutory safety exemption: a vehicle facing a steady amber light is exempted from stopping abruptly if it is so close to the stop line that stopping would create a hazard or rear-end collision)* read with **IRC:93-1985 Guidelines, Section 5.3 & Table 1 (Indian Roads Congress)** *(Mandatory 3.0s to 4.0s minimum amber clearance interval; an interval < 1.5s creates an unavoidable kinematic dilemma zone)*. |

---

## 📷 Forensic Evidence Studio & In-Browser OCR

ChallanMitra includes a client-side Evidence Studio running 100% locally with zero external API calls:

1. **Side-by-Side Optical Verification**:
   - Compares the camera violation snapshot against the driver's registered vehicle or RC proof.
   - Detects character-level optical confusions (e.g. `3` vs `8`, `O` vs `0`, `D` vs `0`).
   - Identifies vehicle classification mismatches (e.g. 4-Wheeler Car vs 2-Wheeler Scooter under Rule 50 CMVR).
2. **Soft Judicial Advisory**:
   - Formulates measured, legally sound recommendations: *"Potential vehicle identification discrepancy detected. Request verification of the original camera photograph and supporting registration records under Rule 50 CMVR and Section 63 BSA 2023."*
3. **Real In-Browser WASM OCR**:
   - Employs Tesseract.js running locally in WebAssembly. Random or non-vehicle images are honestly marked as `No plate recognized` rather than hallucinating false numbers.
4. **Strict Dynamic Annexures**:
   - The court petition dynamically generates Annexures A, B, C... **strictly** for documents actually uploaded. If no files are attached, the petition explicitly notes: *"No documentary annexures attached (Formulated based on applicant's sworn factual statement — Limited Evidence Mode)"*.

---

## 📂 Project Structure

```
challan-mitra/
├── .env.example              # Sample environment variables template
├── .gitignore                # Git exclusion rules
├── Dockerfile                # Production Node 20 Alpine container image
├── docker-compose.yml        # Zero-key container setup on port 3000:3000
├── package.json              # Express, dependencies, and test runner scripts
├── server.js                 # Express server with /api/triage and /api/presets
├── data/
│   └── presets.json          # Verified offline benchmark cases (Ambulance, OCR, Amber)
├── lib/
│   ├── legalEngine.js        # Deterministic statutory rules engine & multi-attribute comparison
│   ├── geminiService.js      # Live Gemini AI client (optional fallback)
│   └── presetData.js         # Verified benchmark response payloads
├── public/
│   ├── index.html            # Streamlined 3-card driver cockpit UI (Voice, Evidence, Petition)
│   ├── app.js                # Wispr Flow voice STT/TTS engine, WASM OCR, and PDF export
│   └── styles.css            # High-contrast driver theme & print formatting
├── test/
│   └── legalEngine.test.js   # 24/24 passing statutory gazette validation tests
└── docs/
    └── PITCH_DECK.md         # Text-based pitch deck notes for Round 2 evaluation
```

---

## 🧪 Automated Fact-Checking Test Suite

Run the statutory fact-checking test suite:
```bash
npm test
```

Verifies:
* Accuracy of legal citations against Indian gazettes (MV Act 1988, CMVR 1989, Driving Regulations 2017).
* Total absence of hallucinated citations (Regulation 11, Regulation 6 for lights, Section 35 BNS, IRC:SP:12).
* Proper distinction between alleged offenses and affirmative statutory defenses.
* Dynamic interpolation of live vehicle registration numbers and notice IDs.
* Correct character-level optical discrepancy and classification matching.

---

## 📜 Legal Disclaimer

*ChallanMitra is an AI-powered legal drafting assistant and does not constitute formal legal representation, advocacy, or advice. Generated documents are draft petitions for the Virtual Traffic Court and must be reviewed, verified, and officially submitted by the registered vehicle owner via the official portal ([vcourts.gov.in](https://vcourts.gov.in)).*
