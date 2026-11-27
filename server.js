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
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  res.json({
    status: 'ok',
    service: 'ChallanMitra Backend',
    version: '1.0.0',
    mode: hasGeminiKey ? 'live_ai_enabled' : 'offline_presets_only',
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

// Live AI Triage Backend Route
app.post('/api/triage', async (req, res) => {
  const { transcript, vehicleNumber, challanNumber } = req.body;

  if (!transcript || transcript.trim().length === 0) {
    return res.status(400).json({
      status: 'error',
      message: 'Spoken transcript or description is required.'
    });
  }

  const geminiApiKey = process.env.GEMINI_API_KEY;

  // Strict Requirement: Show "key not set" message if API key is missing
  if (!geminiApiKey || geminiApiKey.trim().length === 0 || geminiApiKey === 'your_gemini_api_key_here') {
    return res.status(200).json({
      status: 'key_not_set',
      message: 'API Key Not Set: Live AI analysis requires a valid GEMINI_API_KEY in your environment. Please select one of the 3 stored presets above to evaluate the complete end-to-end legal workflow offline, or add your key to .env.',
      fallback_available: true,
      suggested_presets: Object.keys(presetsData)
    });
  }

  try {
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(geminiApiKey);
    
    // Support common Gemini model aliases
    const modelName = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
    const model = genAI.getGenerativeModel({ model: modelName });

    const systemPrompt = `You are ChallanMitra AI, a legal drafting copilot specialized in Indian traffic enforcement under the Motor Vehicles Act 1988 (as amended in 2019) and the Virtual Traffic Court (vcourts.gov.in) procedure.
    
Analyze the following citizen transcript regarding an automated traffic e-challan notice.
CRITICAL LEGAL RULES:
1. Section 119 of the Motor Vehicles Act is the OFFENSE section for disobedient driving / jumping red lights. It is NOT a defense.
2. If the user was giving way to an emergency ambulance, the statutory defense is: Section 194E of the Motor Vehicles Act (duty to yield to emergency vehicles) read with Regulation 11 of the Motor Vehicles (Driving) Regulations 2017, and the Doctrine of Necessity (Section 81 IPC / Section 35 BNS).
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
    "dispute_validity": "STRONG_GROUNDS" | "PATENT_CLERICAL_ERROR" | "TECHNICAL_SIGNAL_DEFECT" | "INSUFFICIENT_GROUNDS",
    "statutory_defense_sections": [string],
    "defense_summary": string,
    "spoken_hindi": string,
    "recommended_action": string
  },
  "court_petition": {
    "forum": "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI",
    "case_reference": string,
    "applicant": string,
    "vehicle_details": string,
    "grounds": [string],
    "prayer": string
  }
}

Transcript: "${transcript}"
Provided Vehicle No: "${vehicleNumber || 'Unspecified'}"
Provided Challan No: "${challanNumber || 'Unspecified'}"`;

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: systemPrompt }] }],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    });

    const responseText = result.response.text();
    const parsedData = JSON.parse(responseText);

    return res.json({
      status: 'success',
      source: 'live_llm',
      data: parsedData
    });

  } catch (error) {
    console.error('Error during live LLM processing:', error.message);
    // Return 200 with clear error explanation and fallback guidance
    return res.status(200).json({
      status: 'ai_unavailable',
      message: 'Live AI Model Unavailable (' + (error.message || 'API error') + '). Please test with one of the 3 stored offline presets above.',
      fallback_available: true,
      suggested_preset: 'ambulance_yield'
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
