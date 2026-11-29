# 🛡️ ChallanMitra: Voice-First Traffic Dispute Assistant

> **Built for Scaler × Wispr Flow National Hackathon ("India Runs on Voice")**  
> *Track:* Civic Services & Public Good  
> *Target Forum:* Virtual Traffic Court (`vcourts.gov.in`)

---

## 📌 Executive Summary

**ChallanMitra** is a prototype for drivers who want help explaining and reviewing a disputed traffic challan. It accepts a spoken or typed grievance, maps selected phrases to a small set of local case categories, and prepares a draft petition for review. It is not connected to a court and does not decide whether a challan is wrong.

The prototype uses browser speech recognition where available and a deterministic rules engine for its supported examples. Generated legal text and citations are drafts; users should check them against current official sources and seek qualified advice where needed. Uploading a file does not establish that its contents are authentic or legally sufficient.

---

## ⚡ Zero-Key Quickstart with Docker (Port 3000:3000)

The app runs without API keys:

```bash
# 1. Clone repository
git clone https://github.com/Jaswanthyeddula/challan-mitra.git
cd challan-mitra

# 2. Start container with one command
docker compose up --build
```

Open **`http://localhost:3000`** in your browser.

* The application immediately displays the driver cockpit.
* The four presets load illustrative benchmark examples.
* Browser speech recognition and OCR depend on browser support and network access to their external assets.
* The local rules engine generates a draft response; it does not submit or track a court case.

---

## 💻 Local Quickstart (Without Docker)

```bash
# Install dependencies
npm install

# Run the rules-engine test suite (56 tests)
npm test

# Start server on http://localhost:3000
npm start
```

---

## 📑 Pitch Deck & Documentation (PDF & Interactive)

* **Pitch Deck (Direct PDF):** [`ChallanMitra_Pitch_Deck.pdf`](./ChallanMitra_Pitch_Deck.pdf) *(also available at `http://localhost:3000/ChallanMitra_Pitch_Deck.pdf`)*
* **Interactive Slide Deck:** Open `http://localhost:3000/pitch-deck.html` in your browser.
* **Pitch Deck Text:** [`docs/PITCH_DECK.md`](./docs/PITCH_DECK.md)

## Example Rule Mappings

The local rules engine contains example mappings for the following scenarios. This table describes prototype logic, not legal verification or advice:

| Sample scenario | Example alleged notice | Rules engine output (check before use) |
| :--- | :--- | :--- |
| **1. Emergency Vehicle Yield** | **Section 119, Motor Vehicles Act, 1988** *(Disobedience of mandatory traffic signs / red light)* | **Section 194E, Motor Vehicles Act, 1988 (as inserted by the Motor Vehicles (Amendment) Act, 2019)** *(Mandatory duty of driver to draw to the side and allow free passage to emergency vehicles under penal sanction of ₹10,000 fine / 6 months imprisonment)* read with **Regulation 27(5)(a), Motor Vehicles (Driving) Regulations, 2017** & **Doctrine of Necessity (Section 19, Bharatiya Nyaya Sanhita, 2023 / Section 81, Indian Penal Code, 1860)**. |
| **2. Camera Plate OCR Glitch** | **Automated Camera Notice** *(e.g. under Section 119 / 183 / 184, Motor Vehicles Act, 1988)* | **Rule 50, Central Motor Vehicles Rules (CMVR), 1989** *(Form and manner of display of High Security Registration Plates)* read with **Section 63, Bharatiya Sakshya Adhiniyam, 2023** *(formerly Section 65B, Indian Evidence Act, 1872 — authentication of electronic camera records)* and **Section 2(21) vs Section 2(27), Motor Vehicles Act, 1988** *(Light Motor Vehicle car vs Two-Wheeler motorcycle classification distinction)*. |
| **3. Amber Light Dilemma Zone** | **Section 119, Motor Vehicles Act, 1988** *(Failure to stop before stop line)* | **Regulation 12(3)(b), Motor Vehicles (Driving) Regulations, 2017** *(Statutory safety exemption: a vehicle facing a steady amber light is exempted from stopping abruptly if it is so close to the stop line that stopping would create a hazard or rear-end collision)* read with **IRC:93-1985 Guidelines, Section 5.3 & Table 1 (Indian Roads Congress)** *(Mandatory 3.0s to 4.0s minimum amber clearance interval; an interval < 1.5s creates an unavoidable kinematic dilemma zone)*. |
| **4. Obscured Road Sign** | **Section 119, Motor Vehicles Act, 1988** *(Alleged non-compliance with traffic signage)* | **Section 116, Motor Vehicles Act, 1988** *(Statutory duty to erect and maintain traffic signs according to specifications)* read with **IRC:67-2012 Code of Practice for Road Signs (Clause 14: Visibility and maintenance standards)**. Under established principles of fair notice, an obscured or invisible sign board cannot sustain penal liability. |

---

## 📷 Evidence Upload and OCR

The browser interface supports image uploads and OCR when the browser can load Tesseract.js and its assets:

1. OCR attempts to read text from uploaded images; users should verify the result against the original.
2. The plate comparison helper highlights character differences. It does not identify vehicle class from an image.
3. Only uploaded filenames are listed as annexures. The app does not authenticate documents or determine whether they support a claim.

---

## 📂 Project Structure

```
challan-mitra/
├── .gitignore                # Git exclusion rules
├── Dockerfile                # Production Node 20 Alpine container image
├── docker-compose.yml        # Zero-key container setup on port 3000:3000
├── package.json              # Express, dependencies, and test runner scripts
├── server.js                 # Express server with /api/triage and /api/presets
├── data/
│   └── presets.json          # Demonstration scenarios
├── lib/
│   └── legalEngine.js        # Deterministic statutory rules engine and plate comparison
├── public/
│   ├── index.html            # Streamlined 3-card driver cockpit UI (Voice, Evidence, Petition)
│   ├── app.js                # Client voice STT/TTS engine, OCR, and PDF export
│   └── styles.css            # High-contrast driver theme & print formatting
├── test/
│   └── legalEngine.test.js   # Rules engine behavior tests
└── docs/
    └── PITCH_DECK.md         # Text-based pitch deck notes for Round 2 evaluation
```

---

## 🧪 Rules Engine Tests

Run the rules-engine tests:
```bash
npm test
```

Checks:
* Category selection for example grievance text and supported scripts.
* Output formatting and interpolation of vehicle and notice numbers.
* Plate string comparison and common character-confusion reporting.

These tests exercise software behavior; they do not validate legal interpretations, citations, or likely court outcomes.

---

## 📜 Legal Disclaimer

*ChallanMitra is an assistive legal drafting tool and does not constitute formal legal representation, advocacy, or advice. Generated documents are draft petitions for the Virtual Traffic Court and must be reviewed, verified, and officially submitted by the registered vehicle owner via the official portal ([vcourts.gov.in](https://vcourts.gov.in)).*
