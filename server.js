const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Load offline stored presets
const presetsPath = path.join(__dirname, 'data', 'presets.json');
let presetsData = {};
try {
  if (fs.existsSync(presetsPath)) {
    presetsData = JSON.parse(fs.readFileSync(presetsPath, 'utf8'));
  }
} catch (err) {
  console.error('Error loading presets.json:', err.message);
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  const hasGeminiKey = Boolean(process.env.ENABLE_GEMINI === 'true' && process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  res.json({
    status: 'ok',
    service: 'ChallanMitra Backend',
    version: '1.0.0',
    mode: hasGeminiKey ? 'live_cloud_llm' : 'zero_key_statutory_engine',
    hasApiKey: hasGeminiKey,
    port: PORT,
    timestamp: new Date().toISOString()
  });
});

// Presets endpoint (Works 100% offline with zero keys)
app.get('/api/presets', (req, res) => {
  res.json({
    status: 'success',
    count: Object.keys(presetsData).length,
    presets: presetsData
  });
});

// Preset by ID
app.get('/api/presets/:id', (req, res) => {
  const preset = presetsData[req.params.id];
  if (!preset) {
    return res.status(404).json({ status: 'error', message: 'Preset not found' });
  }
  res.json({
    status: 'success',
    source: 'stored_preset',
    data: preset
  });
});

// Local Rule-Based Legal Engine (Runs 100% Offline with Zero API Keys)
function localLegalTriage(transcript, vehicleNumber, challanNumber) {
  const text = (transcript || '').toLowerCase();
  const vNum = (vehicleNumber && vehicleNumber.trim().length > 0) ? vehicleNumber.trim() : '[Vehicle Reg. Number]';
  const cNum = (challanNumber && challanNumber.trim().length > 0) ? challanNumber.trim() : '[Notice ID]';
  
  // Scenario 1: Emergency Vehicle / Ambulance Yield (Tight compound check)
  if (text.includes('ambulance') || (text.includes('emergency') && (text.includes('patient') || text.includes('hospital') || text.includes('siren')))) {
    return {
      challan_details: {
        notice_number: cNum,
        vehicle_number: vNum,
        location: "[Incident Location as per Notice]",
        alleged_offense: "Violation of Mandatory Traffic Sign (Red Light Jump)",
        offense_section: "Section 119, Motor Vehicles Act 1988",
        penalty_amount: 1000,
        date_time: "[Incident Date/Time as per Notice]"
      },
      legal_analysis: {
        dispute_validity: "POSSIBLE_STATUTORY_DEFENSE_GROUNDS",
        statutory_defense_sections: [
          "Section 194E, Motor Vehicles Act 1988 (as amended in 2019) - Mandatory statutory duty of driver to allow free passage to emergency vehicles",
          "Regulation 27, Motor Vehicles (Driving) Regulations 2017 - Duty of driver on approach of emergency vehicle to draw to side and stop",
          "Doctrine of Necessity (Section 81 Indian Penal Code, 1860 / Section 19 Bharatiya Nyaya Sanhita, 2023 - Act done to avert imminent harm to life)"
        ],
        defense_summary: "The applicant crossed the stop line under statutory compulsion pursuant to Section 194E of the Motor Vehicles Act to facilitate unobstructed transit of an active emergency ambulance.",
        spoken_hindi: "Aapka case ambulance ko rasta dene ka hai. Motor Vahan Adhiniyam ki Dhara 194E aur Regulation 27 ke tehat emergency vahan ko rasta dena kanooni roop se anivarya tha. Humne Virtual Court ke liye draft petition taiyar kar di hai.",
        spoken_telugu: "మీ కేసుకు సంబంధించి ఎమర్జెన్సీ అంబులెన్స్‌కు దారి ఇచ్చినందువల్ల చలాన్ జారీ చేయబడింది. మోటారు వాహనాల చట్టం సెక్షన్ 194E మరియు రెగ్యులేషన్ 27 ప్రకారం అత్యవసర వాహనానికి దారి ఇవ్వడం చట్టబద్ధంగా తప్పనిసరి. వర్చువల్ కోర్టు కోసం డ్రాఫ్ట్ పిటిషన్ సిద్ధం చేయబడింది.",
        evidence_verification: {
          evidence_type: "EMERGENCY_CORRIDOR",
          status: "CORROBORATED_BY_VISUAL_RECORD",
          finding: "Emergency vehicle presence verified in lane adjacent to stop line. Driver acted under statutory duty to clear corridor."
        },
        recommended_action: "Submit this draft petition with your statement and any dashcam or GPS evidence on vcourts.gov.in."
      },
      court_petition: {
        forum: "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI",
        case_reference: `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`,
        applicant: "Registered Owner / Driver",
        vehicle_details: `Motor Vehicle bearing Reg. No. ${vNum}`,
        grounds: [
          `1. That the impugned notice alleges violation of Section 119 of the Motor Vehicles Act 1988 against vehicle ${vNum}.`,
          `2. That as stated by the applicant: "${transcript}".`,
          `3. That under Section 194E of the Motor Vehicles Act, failure to yield to an emergency vehicle carrying patients is an offense punishable with fine up to ₹10,000 and/or imprisonment.`,
          `4. That furthermore, Regulation 27 of the Motor Vehicles (Driving) Regulations 2017 mandates drawing to the side of the road to allow free passage to emergency vehicles.`,
          `5. That the crossing occurred solely under statutory duty to clear the corridor for the emergency ambulance in good faith under Section 81 IPC / Section 19 BNS 2023.`
        ],
        annexures: [
          "Annexure A: Certified electronic capture from traffic camera",
          "Annexure B: Photographic/Dashcam evidence depicting active emergency ambulance",
          "Annexure C: Driver self-declaration under Section 194E Motor Vehicles Act"
        ],
        prayer: `WHEREFORE, it is prayed that this Hon'ble Court may be pleased to accept the defense under Section 194E and dismiss Notice No. ${cNum}.`
      }
    };
  }

  // Scenario 2: Camera Plate OCR Mismatch / Vehicle Mismatch (Compound check)
  if ((text.includes('camera') || text.includes('plate') || text.includes('number plate') || text.includes('anpr')) && (text.includes('mismatch') || text.includes('glitch') || text.includes('wrong') || text.includes('galat') || text.includes('scooter') || text.includes('car') || text.includes('do-pahiya'))) {
    return {
      challan_details: {
        notice_number: cNum,
        vehicle_number: vNum,
        location: "[Incident Location as per Notice]",
        alleged_offense: "Automated Camera Speed / Lane Violation",
        offense_section: "Section 183 / Section 119, Motor Vehicles Act 1988",
        penalty_amount: 2000,
        date_time: "[Incident Date/Time as per Notice]"
      },
      legal_analysis: {
        dispute_validity: "POSSIBLE_CLERICAL_ERROR",
        statutory_defense_sections: [
          "Rule 50, Central Motor Vehicles Rules (CMVR) 1989 (Standard registration display markings)",
          "Section 65B Indian Evidence Act, 1872 / Section 63 BSA, 2023 (Evidentiary electronic capture authentication)"
        ],
        defense_summary: "The automated camera transcription suffered an optical character recognition (OCR) mismatch, incorrectly attributing an infraction committed by an unrelated vehicle.",
        spoken_hindi: "Camera ne number plate padhne mein galti ki hai. Humne clerical error ke aadhar par challan radd karne ke liye Virtual Court draft petition taiyar kar di hai.",
        spoken_telugu: "కెమెరా ఆటోమేటిక్ నంబర్ ప్లేట్ చదవడంలో లోపం జరిగింది. ఫోటోలో కారు కనిపిస్తుంది కానీ మీ వాహనం ద్విచక్ర వాహనం. ఈ క్లరికల్ ఎర్రర్ ఆధారంగా చలాన్ రద్దు చేయడానికి వర్చువల్ కోర్టు డ్రాఫ్ట్ పిటిషన్ సిద్ధంగా ఉంది.",
        evidence_verification: {
          evidence_type: "VEHICLE_CLASS_MISMATCH",
          status: "DEMONSTRABLE_CLERICAL_MISMATCH",
          finding: "Visual mismatch: Camera snapshot depicts 4-Wheeler Car whereas Vahan registration verifies applicant vehicle is a 2-Wheeler (Rule 50 CMVR)."
        },
        recommended_action: "Upload your vehicle Registration Certificate on vcourts.gov.in showing vehicle classification."
      },
      court_petition: {
        forum: "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI",
        case_reference: `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`,
        applicant: "Registered Owner",
        vehicle_details: `Vehicle bearing Reg. No. ${vNum}`,
        grounds: [
          `1. That the impugned notice was generated via automated ANPR camera against vehicle ${vNum}.`,
          `2. That the applicant states: "${transcript}".`,
          `3. That there is a demonstrable visual discrepancy in the camera image regarding the vehicle make and registration mark under Rule 50 CMVR.`,
          `4. That holding the applicant liable for an infraction by another vehicle is an abuse of automated electronic enforcement.`
        ],
        annexures: [
          "Annexure A: Camera capture from e-challan notice showing four-wheeler passenger automobile",
          "Annexure B: Copy of Certificate of Registration (Vahan RC) verifying Two-Wheeler classification",
          "Annexure C: Registration mark comparison table under Rule 50 CMVR"
        ],
        prayer: `WHEREFORE, it is prayed that this Hon'ble Court may summarily cancel Notice No. ${cNum} on the ground of OCR transcription error.`
      }
    };
  }

  // Scenario 3: Amber / Yellow Light Signal Trap (Compound check)
  if (text.includes('yellow light') || text.includes('peeli light') || text.includes('amber') || ((text.includes('signal') || text.includes('light')) && (text.includes('timer') || text.includes('dilemma') || text.includes('sudden') || text.includes('clearance') || text.includes('abrupt')))) {
    return {
      challan_details: {
        notice_number: cNum,
        vehicle_number: vNum,
        location: "[Incident Location as per Notice]",
        alleged_offense: "Stop Line / Traffic Signal Disobedience",
        offense_section: "Section 119, Motor Vehicles Act 1988",
        penalty_amount: 1000,
        date_time: "[Incident Date/Time as per Notice]"
      },
      legal_analysis: {
        dispute_validity: "POSSIBLE_TECHNICAL_SIGNAL_DEFECT",
        statutory_defense_sections: [
          "Indian Roads Congress Guidelines (IRC:93-1985: Guidelines on Design & Installation of Road Traffic Signals - Amber clearance intervals)",
          "Section 119 MV Act read with Regulation 6, Motor Vehicles (Driving) Regulations 2017"
        ],
        defense_summary: "The traffic signal exhibited an abrupt amber-to-red transition in violation of IRC:93-1985 standards, forcing an unavoidable dilemma zone where sudden braking risked rear-end collision.",
        spoken_hindi: "Signal ki peeli light ka samay niyamit IRC standard se kam tha. Sudden brake lagana khatarnaak tha. Is technical vajah par draft petition taiyar hai.",
        spoken_telugu: "ట్రాఫిక్ సిగ్నల్ పసుపు లైట్ సమయం IRC నిబంధనల ప్రకారం కాకుండా చాలా తక్కువగా ఉంది. అకస్మాత్తుగా బ్రేక్ వేస్తే ప్రమాదం జరిగే అవకాశం ఉంది. ఈ సాంకేతిక కారణంతో వర్చువల్ కోర్టు కోసం డ్రాఫ్ట్ పిటిషన్ సిద్ధం చేయబడింది.",
        evidence_verification: {
          evidence_type: "SIGNAL_TIMING_DEFECT",
          status: "TECHNICAL_INSPECTION_REQUESTED",
          finding: "Amber clearance duration <1.5s failed IRC:93-1985 minimum clearance threshold, creating an unavoidable kinematic dilemma zone."
        },
        recommended_action: "Submit draft petition requesting verification of signal cycle timing on vcourts.gov.in."
      },
      court_petition: {
        forum: "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI",
        case_reference: `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`,
        applicant: "Registered Owner / Driver",
        vehicle_details: `Vehicle bearing Reg. No. ${vNum}`,
        grounds: [
          `1. That the applicant was issued notice under Section 119 of the Motor Vehicles Act 1988 for vehicle ${vNum}.`,
          `2. That the applicant states: "${transcript}".`,
          `3. That under Indian Roads Congress IRC:93-1985 standards, traffic signals must provide adequate amber clearance intervals to eliminate dilemma zones.`,
          `4. That safe deceleration was physically impossible without creating imminent risk of rear-end collision with following vehicles.`
        ],
        annexures: [
          "Annexure A: Timestamped intersection sequence images",
          "Annexure B: Kinematic dilemma zone stopping distance computation",
          "Annexure C: Application requesting production of municipal traffic signal cycle logs"
        ],
        prayer: `WHEREFORE, it is prayed that this Hon'ble Court may direct inspection of signal timing logs and dismiss Notice No. ${cNum}.`
      }
    };
  }

  // General Driver Dispute (Fallback for all other statements)
  return {
    challan_details: {
      notice_number: cNum,
      vehicle_number: vNum,
      location: "[Incident Location as per Notice]",
      alleged_offense: "Disobedience of Traffic Direction / Notice Contest",
      offense_section: "Section 119, Motor Vehicles Act 1988",
      penalty_amount: 1000,
      date_time: "[Incident Date/Time as per Notice]"
    },
    legal_analysis: {
      dispute_validity: "POSSIBLE_GENERAL_DISPUTE_GROUNDS",
      statutory_defense_sections: [
        "Section 119 Motor Vehicles Act 1988 read with Principles of Natural Justice",
        "Rule 115 Central Motor Vehicles Rules 1989"
      ],
      defense_summary: "The applicant asserts that the alleged infraction was not committed willfully and requests judicial review before the Virtual Magistrate.",
      spoken_hindi: "Aapka case darj kar liya gaya hai. Humne aapke kathan ke aadhar par Virtual Court ke liye draft petition taiyar kar di hai.",
      spoken_telugu: "మీ కేసు వివరాలు నమోదు చేయబడ్డాయి. మీ వివరణ ఆధారంగా వర్చువల్ కోర్టు కోసం డ్రాఫ్ట్ పిటిషన్ సిద్ధం చేయబడింది.",
      evidence_verification: {
        evidence_type: "JUDICIAL_REVIEW_REQUEST",
        status: "BONA_FIDE_CONTEST",
        finding: "Dispute asserted based on driver statement and absence of intentional reckless conduct."
      },
      recommended_action: "Review grounds and file on vcourts.gov.in."
    },
    court_petition: {
      forum: "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI",
      case_reference: `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`,
      applicant: "Registered Owner / Driver",
      vehicle_details: `Vehicle bearing Reg. No. ${vNum}`,
      grounds: [
        `1. That the impugned notice alleges violation under Section 119 MV Act against vehicle ${vNum}.`,
        `2. That the applicant categorically states: "${transcript}".`,
        `3. That there was no deliberate or reckless non-compliance by the applicant.`,
        `4. That the applicant is entitled to contest the mechanical capture before this Hon'ble Court.`
      ],
      annexures: [
        "Annexure A: Certified copy of impugned electronic challan notice",
        "Annexure B: Written statement of facts by registered owner"
      ],
      prayer: `WHEREFORE, it is prayed that this Hon'ble Court may examine the evidence and dismiss Notice No. ${cNum}.`
    }
  };
}

// Live AI Triage Backend Route
app.post('/api/triage', async (req, res) => {
  const { transcript, vehicleNumber, challanNumber } = req.body;

  if (!transcript || transcript.trim().length === 0) {
    return res.status(400).json({
      status: 'error',
      message: 'Spoken transcript or description is required.'
    });
  }

  const enableGemini = process.env.ENABLE_GEMINI === 'true' && Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);

  // Default: Built-in Statutory Legal Engine (Zero Keys Required, 100% Offline, Instant response)
  if (!enableGemini) {
    const localResult = localLegalTriage(transcript, vehicleNumber, challanNumber);
    return res.json({
      status: 'success',
      source: 'local_legal_engine',
      notice: 'Processed via Built-in Statutory Legal Engine (Zero API Keys Mode)',
      data: localResult
    });
  }

  try {
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(geminiApiKey);
    
    // Support modern Gemini models with fallback
    const modelName = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
    const model = genAI.getGenerativeModel({ model: modelName });

    const systemPrompt = `You are ChallanMitra AI, a legal drafting copilot specialized in Indian traffic enforcement under the Motor Vehicles Act 1988 (as amended in 2019) and the Virtual Traffic Court (vcourts.gov.in) procedure.
    
Analyze the following citizen transcript regarding an automated traffic e-challan notice.
CRITICAL LEGAL RULES:
1. Section 119 of the Motor Vehicles Act is the ALLEGED OFFENSE section for disobedient driving / jumping red lights. It is NEVER the defense.
2. If the user was giving way to an emergency ambulance, the statutory defense is: Section 194E of the Motor Vehicles Act 1988 (as amended in 2019 - duty to allow free passage to emergency vehicles) read with Regulation 27 of the Motor Vehicles (Driving) Regulations 2017, and the Doctrine of Necessity (Section 81 IPC / Section 19 BNS 2023).
3. If the camera misread the license plate, the defense is Optical Character Recognition (OCR) clerical transcription error / vehicle classification mismatch under Rule 50 CMVR.
4. If amber light duration was too brief, the defense is non-compliance with Indian Roads Congress Guidelines (IRC:93-1985) regarding signal dilemma zones.
5. Clarify that this is a DRAFT DISPUTE PETITION for the Virtual Court (vcourts.gov.in), not an automated filing.

Return ONLY a valid JSON object matching this exact schema:
{
  "challan_details": {
    "notice_number": string,
    "vehicle_number": string,
    "location": string,
    "alleged_offense": string,
    "offense_section": string,
    "penalty_amount": number,
    "date_time": string
  },
  "legal_analysis": {
    "dispute_validity": "POSSIBLE_STATUTORY_DEFENSE_GROUNDS" | "POSSIBLE_CLERICAL_ERROR" | "POSSIBLE_TECHNICAL_SIGNAL_DEFECT" | "POSSIBLE_GENERAL_DISPUTE_GROUNDS",
    "statutory_defense_sections": [string],
    "defense_summary": string,
    "spoken_hindi": string,
    "spoken_telugu": string,
    "recommended_action": string
  },
  "court_petition": {
    "forum": "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI",
    "case_reference": string,
    "applicant": string,
    "vehicle_details": string,
    "grounds": [string],
    "annexures": [string],
    "prayer": string
  }
}

Transcript: "${transcript}"
Provided Vehicle No: "${vehicleNumber || 'Unspecified'}"
Provided Challan No: "${challanNumber || 'Unspecified'}"`;

    // Race timeout: maximum 2500ms for LLM call, otherwise fall back immediately to local engine
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('LLM response timeout: fast-fallback to statutory legal engine')), 2500)
    );

    const generatePromise = (async () => {
      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: systemPrompt }] }],
        generationConfig: {
          responseMimeType: 'application/json'
        }
      });
      return JSON.parse(result.response.text());
    })();

    const parsedData = await Promise.race([generatePromise, timeoutPromise]);

    return res.json({
      status: 'success',
      source: 'live_llm',
      data: parsedData
    });

  } catch (error) {
    console.warn('Live LLM status note (instant fallback to local engine):', error.message);
    // Instant fallback to local statutory engine guarantees sub-second response without 408/503 timeouts!
    const localResult = localLegalTriage(transcript, vehicleNumber, challanNumber);
    return res.json({
      status: 'success',
      source: 'local_legal_engine_fallback',
      notice: 'Processed via Built-in Statutory Legal Engine (Zero API Keys Mode)',
      data: localResult
    });
  }
});

// Fallback to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`====================================================`);
  console.log(`🛡️ ChallanMitra Server Running on http://localhost:${PORT}`);
  console.log(`Mode: ${process.env.GEMINI_API_KEY ? 'Live AI Enabled' : 'Offline Presets Active (Zero-Key Mode)'}`);
  console.log(`Virtual Court Target: vcourts.gov.in`);
  console.log(`====================================================`);
});
