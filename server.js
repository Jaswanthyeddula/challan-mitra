const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { triageCase, comparePlates, scanDocumentEvidence } = require('./lib/legalEngine');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Avoid stale cached assets during testing
app.use((req, res, next) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  });
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

// Load offline preset cases
let presetsData = {};
try {
  const presetsPath = path.join(__dirname, 'data', 'presets.json');
  if (fs.existsSync(presetsPath)) {
    presetsData = JSON.parse(fs.readFileSync(presetsPath, 'utf8'));
  }
} catch (err) {
  console.error('Failed to load presets.json:', err.message);
}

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

app.get('/api/presets', (req, res) => {
  res.json({
    status: 'success',
    count: Object.keys(presetsData).length,
    presets: presetsData
  });
});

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

app.post('/api/evidence/scan', (req, res) => {
  const { dataUrl, fileName, slotKey, caseType } = req.body || {};
  let buffer = null;
  if (typeof dataUrl === 'string' && dataUrl.includes('base64,')) {
    try {
      const base64Data = dataUrl.split('base64,')[1];
      buffer = Buffer.from(base64Data, 'base64');
    } catch (e) {
      buffer = null;
    }
  }

  const doc = scanDocumentEvidence(buffer, fileName, slotKey, caseType);
  res.json({
    status: 'success',
    data: doc
  });
});

app.post('/api/evidence/compare', (req, res) => {
  const { challanPlate, vehiclePlate, actualPlate } = req.body || {};
  const targetPlate = vehiclePlate || actualPlate;

  if (typeof challanPlate !== 'string' || typeof targetPlate !== 'string' || !challanPlate.trim() || !targetPlate.trim()) {
    return res.status(400).json({
      status: 'error',
      message: 'Both challanPlate and vehiclePlate are required.'
    });
  }

  const comparison = comparePlates(challanPlate, targetPlate);
  res.json({
    status: 'success',
    source: 'local_optical_engine',
    data: comparison
  });
});

app.post('/api/triage', (req, res) => {
  const { transcript, vehicleNumber, challanNumber, attachedEvidence } = req.body || {};

  if (typeof transcript !== 'string' || !transcript.trim()) {
    return res.status(400).json({
      status: 'error',
      message: 'Grievance description or transcript is required.'
    });
  }

  if ((vehicleNumber != null && typeof vehicleNumber !== 'string') ||
      (challanNumber != null && typeof challanNumber !== 'string')) {
    return res.status(400).json({
      status: 'error',
      message: 'Vehicle and notice numbers must be text.'
    });
  }

  const annexures = attachedEvidence && Array.isArray(attachedEvidence.annexures)
    ? attachedEvidence.annexures.filter(item => typeof item === 'string')
    : [];
  const safeEvidence = annexures.length ? { annexures } : null;

  try {
    const result = triageCase(transcript.trim(), vehicleNumber, challanNumber, safeEvidence);
    return res.json({
      status: 'success',
      source: 'local_legal_engine',
      data: result
    });
  } catch (error) {
    console.error('Triage error:', error.message);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to process case: ' + error.message
    });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ChallanMitra running at http://localhost:${PORT}`);
});
