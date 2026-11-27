const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const { triageCase, comparePlates } = require('./lib/legalEngine');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Disable caching so browser always gets the latest OCR and UI updates
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

app.use(express.static(path.join(__dirname, 'public'), { etag: false, maxAge: 0 }));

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

// Health check endpoint (Strictly 100% Zero-Key Mode)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'ChallanMitra Backend',
    version: '1.0.0',
    mode: 'zero_key_statutory_engine',
    hasApiKey: false,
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

// Automated Optical Number-Plate Comparison Endpoint
app.post('/api/evidence/compare', (req, res) => {
  const { challanPlate, vehiclePlate, actualPlate } = req.body;
  const targetVehiclePlate = vehiclePlate || actualPlate;
  if (!challanPlate || !targetVehiclePlate) {
    return res.status(400).json({
      status: 'error',
      message: 'Both challanPlate and vehiclePlate (or actualPlate) are required for comparison.'
    });
  }

  const comparison = comparePlates(challanPlate, targetVehiclePlate);
  res.json({
    status: 'success',
    source: 'local_optical_engine',
    data: comparison
  });
});

// Legal Triage Backend Route (Powered by Validated Statutory Legal Engine)
app.post('/api/triage', (req, res) => {
  const { transcript, vehicleNumber, challanNumber, attachedEvidence } = req.body;

  if (!transcript || transcript.trim().length === 0) {
    return res.status(400).json({
      status: 'error',
      message: 'Spoken transcript or grievance description is required.'
    });
  }

  try {
    // Pure local statutory legal evaluation - Zero external API keys, 100% offline
    const legalResult = triageCase(transcript, vehicleNumber, challanNumber, attachedEvidence);
    return res.json({
      status: 'success',
      source: 'local_legal_engine',
      notice: 'Processed via Built-in Statutory Legal Engine (Zero API Keys Mode)',
      data: legalResult
    });
  } catch (error) {
    console.error('Legal triage error:', error.message);
    return res.status(500).json({
      status: 'error',
      message: 'Internal legal triage error: ' + error.message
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
  console.log(`Mode: 100% Zero-Key Statutory Engine (Fully Offline)`);
  console.log(`Virtual Court Target: vcourts.gov.in`);
  console.log(`====================================================`);
});
