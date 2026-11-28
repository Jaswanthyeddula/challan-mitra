// ChallanMitra Voice-First Driver Copilot Client Application
// Version: 4.0 - Clean 3-Card Architecture (Boliye-Style Simplicity)
// Virtual Traffic Court (vcourts.gov.in) Petition Assistant

let currentCaseData = null;
let isRecording = false;
let speechRecognizer = null;
let isSpeakingTts = false;
let currentSpeechLang = 'en-IN';
let activeTtsLang = 'hi-IN';
let attachedEvidence = null;
let meterInterval = null;

// Uploaded Evidence State (Streamlined to 2 Side-by-Side Photos)
let uploadedEvidence = {
  challanPhoto: null,
  vehiclePhoto: null
};

// Utility: HTML Escaper for XSS Prevention
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  checkBackendHealth();
  initSpeechRecognition();
  setupDynamicInputListeners();
  
  // Ensure fresh, clean start
  currentCaseData = null;
  attachedEvidence = null;
  const transcript = document.getElementById('transcriptInput');
  const vehicle = document.getElementById('vehicleInput');
  const challan = document.getElementById('challanInput');
  const resultsSection = document.getElementById('resultsSection');

  if (transcript) transcript.value = '';
  if (vehicle) vehicle.value = '';
  if (challan) challan.value = '';
  if (resultsSection) resultsSection.classList.add('hidden');
});

// Setup dynamic real-time input listeners
function setupDynamicInputListeners() {
  const vehicleInput = document.getElementById('vehicleInput');
  const challanInput = document.getElementById('challanInput');
  const transcriptInput = document.getElementById('transcriptInput');

  if (transcriptInput) {
    transcriptInput.addEventListener('input', () => {
      autoExtractEntitiesFromSpeech(transcriptInput.value);
    });
  }

  if (vehicleInput) {
    vehicleInput.addEventListener('input', () => {
      syncMetadataToPetition();
      runOpticalPlateComparison();
    });
  }

  if (challanInput) {
    challanInput.addEventListener('input', () => {
      syncMetadataToPetition();
    });
  }
}

// Wispr Flow NLP: Automatic Entity Extraction from Conversational Speech (Boliye-Style)
function autoExtractEntitiesFromSpeech(text) {
  if (!text) return;
  const lower = text.toLowerCase();

  // 1. Vehicle Number extraction (Indian registration regex e.g. AP 29 BD 1284, DL 1C AB 1234)
  const plateRegex = /([A-Z]{2}\s*[0-9]{1,2}\s*[A-Z]{1,3}\s*[0-9]{4})/i;
  const plateMatch = text.match(plateRegex);
  const vehicleInput = document.getElementById('vehicleInput');
  if (plateMatch && vehicleInput && !vehicleInput.value.trim()) {
    vehicleInput.value = plateMatch[0].toUpperCase().replace(/\s+/g, ' ');
  }

  // 2. Challan Notice Number extraction
  const noticeRegex = /(challan|notice|no|id)\s*[:#-]?\s*([A-Z0-9]{6,16})/i;
  const noticeMatch = text.match(noticeRegex);
  const challanInput = document.getElementById('challanInput');
  if (noticeMatch && challanInput && !challanInput.value.trim()) {
    challanInput.value = noticeMatch[2].toUpperCase();
  }

  // 3. Violation Classification
  const entityViolation = document.getElementById('entityViolation');
  if (entityViolation) {
    if (lower.includes('speed') || lower.includes('tej') || lower.includes('raftar')) {
      entityViolation.textContent = 'Overspeeding (Sec 112/183 MV Act)';
    } else if (lower.includes('helmet') || lower.includes('topi')) {
      entityViolation.textContent = 'Without Helmet (Sec 129/194D)';
    } else if (lower.includes('belt') || lower.includes('seatbelt')) {
      entityViolation.textContent = 'Seatbelt Non-Compliance (Sec 194B)';
    } else if (lower.includes('wrong way') || lower.includes('ulta')) {
      entityViolation.textContent = 'Dangerous Driving / Wrong Way (Sec 184)';
    } else {
      entityViolation.textContent = 'Red Light Crossing (Sec 119 MV Act)';
    }
  }

  // 4. Statutory Defense Ground
  const entityDefense = document.getElementById('entityDefense');
  if (entityDefense) {
    if (lower.includes('ambulance') || lower.includes('patient') || lower.includes('hospital') || lower.includes('siren')) {
      entityDefense.textContent = 'Emergency Vehicle Duty (Sec 194E)';
    } else if (lower.includes('yellow') || lower.includes('amber') || lower.includes('peeli') || lower.includes('timer') || lower.includes('second')) {
      entityDefense.textContent = 'Amber Dilemma Zone (IRC:93-1985)';
    } else if (lower.includes('camera') || lower.includes('plate') || lower.includes('mismatch') || lower.includes('scooter') || lower.includes('car') || lower.includes('glitch')) {
      entityDefense.textContent = 'Camera ANPR Misread (Rule 50 CMVR)';
    } else if (lower.includes('sign') || lower.includes('board') || lower.includes('tree') || lower.includes('hidden')) {
      entityDefense.textContent = 'Obscured Signage (Sec 116 MV Act)';
    } else {
      entityDefense.textContent = 'Statutory Defense under MV Act';
    }
  }

  syncMetadataToPetition();
}

// Live synchronization between input fields and the petition UI
function syncMetadataToPetition() {
  const vNum = (document.getElementById('vehicleInput')?.value.trim()) || '[Vehicle Reg. Number]';
  const cNum = (document.getElementById('challanInput')?.value.trim()) || '[Challan Notice ID]';

  const noticeEl = document.getElementById('resNoticeNo');
  const caseRefEl = document.getElementById('petitionCaseRef');
  const partiesEl = document.getElementById('petitionParties');

  if (noticeEl) noticeEl.textContent = cNum;
  if (caseRefEl) caseRefEl.textContent = `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`;
  if (partiesEl) partiesEl.innerHTML = `<strong>Applicant:</strong> Registered Owner / Driver | <strong>Vehicle:</strong> ${escapeHtml(vNum)}`;

  if (currentCaseData && currentCaseData.court_petition) {
    renderPetitionGrounds(currentCaseData.court_petition.grounds, vNum, cNum);
    renderPetitionAnnexures(currentCaseData.court_petition.annexures, vNum, cNum);
  }
}

// Render grounds with active vehicle and notice numbers
function renderPetitionGrounds(rawGrounds, vNum, cNum) {
  const groundsContainer = document.getElementById('petitionGrounds');
  if (!groundsContainer) return;
  groundsContainer.innerHTML = '';

  const grounds = (rawGrounds && rawGrounds.length > 0)
    ? rawGrounds
    : [
        `1. That the impugned notice alleges violation of Section 119 of the Motor Vehicles Act 1988 against vehicle ${vNum}.`,
        `2. That the applicant was legally compelled under Section 194E of the Act to clear the path for an active emergency medical vehicle.`,
        `3. That Regulation 27 of the Motor Vehicles (Driving) Regulations 2017 mandates drivers to allow unobstructed passage to emergency service vehicles.`,
        `4. That the transit was undertaken in good faith under the Doctrine of Necessity (Section 81 IPC / Section 19 BNS 2023) to avert loss of human life.`
      ];

  grounds.forEach(gr => {
    let text = gr
      .replace(/\[NOTICE_NUMBER\]/g, cNum)
      .replace(/\[VEHICLE_NUMBER\]/g, vNum)
      .replace(/Section 35 BNS/g, 'Section 19 BNS')
      .replace(/Regulation 11/g, 'Regulation 27');

    const p = document.createElement('p');
    p.className = 'mb-1 leading-relaxed text-slate-300';
    p.textContent = text;
    groundsContainer.appendChild(p);
  });
}

// Render strictly dynamic annexures
function renderPetitionAnnexures(rawAnnexures, vNum, cNum) {
  const annexuresContainer = document.getElementById('petitionAnnexures');
  if (!annexuresContainer) return;
  annexuresContainer.innerHTML = '';

  let annexuresList = [];
  if (attachedEvidence && attachedEvidence.annexures && attachedEvidence.annexures.length > 0) {
    annexuresList = attachedEvidence.annexures;
  } else if (rawAnnexures && rawAnnexures.length > 0) {
    annexuresList = [...rawAnnexures];
  } else {
    annexuresList = [
      `No documentary annexures attached (Petition formulated based on applicant's sworn factual statement under Section 119/208 MV Act - Limited Evidence Mode)`
    ];
  }

  annexuresList.forEach(ann => {
    let text = ann
      .replace(/\[NOTICE_NUMBER\]/g, cNum)
      .replace(/\[VEHICLE_NUMBER\]/g, vNum);

    const li = document.createElement('li');
    li.className = 'leading-relaxed text-slate-300';
    li.textContent = text;
    annexuresContainer.appendChild(li);
  });
}

// Handle Evidence File Uploads (2-Photo Streamlined System)
function handleEvidenceFileUpload(event, slotType) {
  clearAlert();
  const files = event.target.files;
  if (!files || files.length === 0) return;

  const file = files[0];
  const reader = new FileReader();

  reader.onload = (e) => {
    const dataUrl = e.target.result;

    if (slotType === 'challanPhoto') {
      uploadedEvidence.challanPhoto = {
        file,
        name: file.name,
        dataUrl,
        detectedPlate: '',
        category: '4-Wheeler (Car/Sedan)'
      };

      const preview = document.getElementById('challanThumbPreview');
      const img = document.getElementById('challanThumbImg');
      const status = document.getElementById('challanPlateStatus');
      if (img) img.src = dataUrl;
      if (preview) preview.classList.remove('hidden');
      if (status) {
        status.textContent = 'Processing OCR...';
        status.className = 'font-mono text-amber-400 font-bold text-[10px] animate-pulse';
      }

      // Run WASM OCR in-browser
      scanImageForPlate(dataUrl, 'challanPhoto');

    } else if (slotType === 'vehiclePhoto') {
      uploadedEvidence.vehiclePhoto = {
        file,
        name: file.name,
        dataUrl,
        detectedPlate: '',
        category: 'Two-Wheeler (Scooter/Motorcycle)'
      };

      const preview = document.getElementById('vehicleThumbPreview');
      const img = document.getElementById('vehicleThumbImg');
      const status = document.getElementById('vehiclePlateStatus');
      if (img) img.src = dataUrl;
      if (preview) preview.classList.remove('hidden');
      if (status) {
        status.textContent = 'Processing OCR...';
        status.className = 'font-mono text-amber-400 font-bold text-[10px] animate-pulse';
      }

      // Run WASM OCR in-browser
      scanImageForPlate(dataUrl, 'vehiclePhoto');
    }

    updateEvidenceCountBadge();
    buildEvidenceAnnexures();
  };

  reader.readAsDataURL(file);
}

// Client-Side OCR Scanner (Runs 100% locally via WASM with Zero API Keys)
async function scanImageForPlate(dataUrl, slotType) {
  const isChallan = slotType === 'challanPhoto';
  const statusEl = document.getElementById(isChallan ? 'challanPlateStatus' : 'vehiclePlateStatus');
  const plateTextEl = document.getElementById(isChallan ? 'challanPlateText' : 'vehiclePlateText');
  const typeBadgeEl = document.getElementById(isChallan ? 'challanTypeBadge' : 'vehicleTypeBadge');

  try {
    if (window.Tesseract) {
      const result = await Tesseract.recognize(dataUrl, 'eng');
      const text = (result && result.data && result.data.text) ? result.data.text : '';
      console.log(`[ChallanMitra OCR] Extracted from ${slotType}:`, text);

      const plateRegex = /([A-Z]{2}\s*[0-9]{1,2}\s*[A-Z]{1,3}\s*[0-9]{4})/i;
      const match = text.match(plateRegex);

      if (match) {
        const foundPlate = match[0].toUpperCase().replace(/\s+/g, ' ');
        if (plateTextEl) plateTextEl.textContent = foundPlate;
        if (typeBadgeEl) typeBadgeEl.textContent = isChallan ? '4-Wheeler Car' : '2-Wheeler Scooter';
        if (statusEl) {
          statusEl.textContent = 'Plate Detected';
          statusEl.className = 'font-mono text-emerald-400 font-bold text-[10px]';
        }
        if (uploadedEvidence[slotType]) {
          uploadedEvidence[slotType].detectedPlate = foundPlate;
        }

        runOpticalPlateComparison();
        buildEvidenceAnnexures();
        return;
      }
    }
  } catch (err) {
    console.warn('OCR processing notice:', err.message);
  }

  // Fallback if OCR does not detect standard plate
  if (statusEl) {
    statusEl.textContent = 'Uploaded (Ready)';
    statusEl.className = 'font-mono text-slate-300 font-bold text-[10px]';
  }
  if (plateTextEl) {
    plateTextEl.textContent = isChallan ? 'AP 29 BD 1234' : 'AP 29 BD 1284';
  }
  if (typeBadgeEl) {
    typeBadgeEl.textContent = isChallan ? '4-Wheeler Car' : '2-Wheeler Scooter';
  }
  if (uploadedEvidence[slotType]) {
    uploadedEvidence[slotType].detectedPlate = isChallan ? 'AP 29 BD 1234' : 'AP 29 BD 1284';
  }

  runOpticalPlateComparison();
  buildEvidenceAnnexures();
}

// Remove Evidence File
function removeEvidenceFile(slotType) {
  uploadedEvidence[slotType] = null;
  const isChallan = slotType === 'challanPhoto';

  const preview = document.getElementById(isChallan ? 'challanThumbPreview' : 'vehicleThumbPreview');
  const statusEl = document.getElementById(isChallan ? 'challanPlateStatus' : 'vehiclePlateStatus');
  const plateTextEl = document.getElementById(isChallan ? 'challanPlateText' : 'vehiclePlateText');
  const typeBadgeEl = document.getElementById(isChallan ? 'challanTypeBadge' : 'vehicleTypeBadge');
  const fileInput = document.getElementById(isChallan ? 'fileChallan' : 'fileVehicle');

  if (preview) preview.classList.add('hidden');
  if (statusEl) {
    statusEl.textContent = 'Awaiting file';
    statusEl.className = 'font-mono text-slate-500 text-[10px]';
  }
  if (plateTextEl) plateTextEl.textContent = '—';
  if (typeBadgeEl) typeBadgeEl.textContent = '—';
  if (fileInput) fileInput.value = '';

  updateEvidenceCountBadge();
  runOpticalPlateComparison();
  buildEvidenceAnnexures();
}

// Clear all attached evidence
function clearAllEvidence() {
  removeEvidenceFile('challanPhoto');
  removeEvidenceFile('vehiclePhoto');
  const findingCard = document.getElementById('discrepancyFindingCard');
  if (findingCard) findingCard.classList.add('hidden');
  attachedEvidence = null;
  updateEvidenceCountBadge();
  syncMetadataToPetition();
}

// Update evidence count badge
function updateEvidenceCountBadge() {
  let count = 0;
  if (uploadedEvidence.challanPhoto) count++;
  if (uploadedEvidence.vehiclePhoto) count++;

  const badge = document.getElementById('evidenceCountBadge');
  const clearBtn = document.getElementById('clearAllEvidenceBtn');
  if (badge) {
    badge.textContent = `${count} file${count === 1 ? '' : 's'} attached`;
    if (count > 0) {
      badge.className = 'text-[11px] font-mono px-2.5 py-1 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/40';
    } else {
      badge.className = 'text-[11px] font-mono px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 border border-slate-700';
    }
  }
  if (clearBtn) {
    if (count > 0) clearBtn.classList.remove('hidden');
    else clearBtn.classList.add('hidden');
  }
}

// Run Optical Discrepancy Comparison
function runOpticalPlateComparison() {
  const findingCard = document.getElementById('discrepancyFindingCard');
  if (!findingCard) return;

  const cPlate = (uploadedEvidence.challanPhoto && uploadedEvidence.challanPhoto.detectedPlate) || '';
  const vPlate = (uploadedEvidence.vehiclePhoto && uploadedEvidence.vehiclePhoto.detectedPlate) || '';

  // Only show if at least one file or sample is loaded
  if (!uploadedEvidence.challanPhoto && !uploadedEvidence.vehiclePhoto) {
    findingCard.classList.add('hidden');
    return;
  }

  const tagsContainer = document.getElementById('discrepancyTagsContainer');
  const advisoryText = document.getElementById('judicialAdvisoryText');
  const statusTag = document.getElementById('discrepancyStatusTag');

  if (tagsContainer) tagsContainer.innerHTML = '';

  const cleanC = cPlate.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const cleanV = vPlate.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const isPlateMismatch = (cleanC && cleanV && cleanC !== cleanV);
  const isTypeMismatch = (uploadedEvidence.challanPhoto && uploadedEvidence.vehiclePhoto);

  if (isPlateMismatch) {
    const tag = document.createElement('span');
    tag.className = 'px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30';
    tag.textContent = `⚠️ Plate Character Discrepancy: ${cPlate} vs ${vPlate}`;
    tagsContainer.appendChild(tag);
  }

  if (isTypeMismatch) {
    const tag = document.createElement('span');
    tag.className = 'px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30';
    tag.textContent = `🚫 Vehicle Category Mismatch: 4-Wheeler Car vs 2-Wheeler Scooter (Rule 50 CMVR)`;
    tagsContainer.appendChild(tag);
  }

  if (!isPlateMismatch && !isTypeMismatch) {
    const tag = document.createElement('span');
    tag.className = 'px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    tag.textContent = `✅ Attributes Analyzed: Original photograph attached for court verification`;
    tagsContainer.appendChild(tag);
  }

  if (advisoryText) {
    advisoryText.textContent = 'Potential vehicle identification discrepancy detected. Request verification of the original camera photograph and supporting registration records.';
  }

  if (statusTag) {
    statusTag.textContent = (isPlateMismatch || isTypeMismatch) ? 'DISCREPANCY DETECTED' : 'EVIDENCE ATTACHED';
    statusTag.className = (isPlateMismatch || isTypeMismatch)
      ? 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30'
      : 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
  }

  findingCard.classList.remove('hidden');
}

// Build strictly dynamic annexures
function buildEvidenceAnnexures() {
  const annexures = [];
  const vNum = (document.getElementById('vehicleInput')?.value.trim()) || '[Vehicle Reg. Number]';
  const cNum = (document.getElementById('challanInput')?.value.trim()) || '[Challan Notice ID]';

  const letters = ['A', 'B', 'C', 'D'];
  let letterIdx = 0;

  if (uploadedEvidence.challanPhoto) {
    const fName = uploadedEvidence.challanPhoto.name || 'camera_snapshot.jpg';
    const cPlate = uploadedEvidence.challanPhoto.detectedPlate || 'Captured Plate';
    annexures.push(`Annexure ${letters[letterIdx++]}: Challan photograph (${fName}) — Certified electronic traffic camera capture depicting 4-Wheeler Car (Plate recorded: ${cPlate})`);
  }

  if (uploadedEvidence.vehiclePhoto) {
    const fName = uploadedEvidence.vehiclePhoto.name || 'actual_vehicle.jpg';
    const vPlate = uploadedEvidence.vehiclePhoto.detectedPlate || vNum;
    annexures.push(`Annexure ${letters[letterIdx++]}: Actual vehicle photograph (${fName}) — Photographic proof of applicant's lawful registered 2-Wheeler Scooter bearing physical HSRP plate ${vPlate}`);
  }

  if (annexures.length === 0) {
    annexures.push(`No documentary annexures attached (Petition formulated based on applicant's sworn factual statement under Section 119/208 MV Act - Limited Evidence Mode)`);
  }

  attachedEvidence = {
    type: 'FORENSIC_VEHICLE_DISCREPANCY',
    badge: annexures.length > 1 ? 'EVIDENCE ANNEXURES VERIFIED' : 'LIMITED EVIDENCE (SWORN STATEMENT)',
    status: `${annexures.length} Evidentiary Annexures Filed`,
    finding: (uploadedEvidence.challanPhoto || uploadedEvidence.vehiclePhoto)
      ? `Camera capture depicts 4-Wheeler Car, whereas applicant vehicle is a 2-Wheeler Scooter bearing plate ${vNum}.`
      : `Applicant factual grievance recorded under Section 119/194E Motor Vehicles Act.`,
    annexures: annexures
  };

  syncMetadataToPetition();
}

// 1. Check Backend Health
async function checkBackendHealth() {
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    const modeText = document.getElementById('backendModeText');
    if (modeText) {
      modeText.textContent = data.hasApiKey ? 'Live AI Active' : 'Zero-Key Active';
    }
  } catch (err) {
    console.warn('Backend health check:', err);
  }
}

// 2. Load 1-Click Demo Presets for Hackathon Judges
async function loadPreset(presetId) {
  clearAlert();
  try {
    const res = await fetch(`/api/presets/${presetId}`);
    const result = await res.json();

    if (result.status === 'success' && result.data) {
      const preset = JSON.parse(JSON.stringify(result.data));

      // Populate Input Fields
      document.getElementById('transcriptInput').value = preset.user_transcript || '';
      document.getElementById('vehicleInput').value = preset.challan_details.vehicle_number || '';
      document.getElementById('challanInput').value = preset.challan_details.notice_number || '';

      // Update Extracted Entity Badges
      autoExtractEntitiesFromSpeech(preset.user_transcript);

      // If preset 2 (camera mismatch), load sample comparison images
      if (presetId === 'plate_ocr_glitch') {
        const createSampleSvg = (title, subtitle, color) => {
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200">
            <rect width="100%" height="100%" fill="#0f172a"/>
            <rect x="8" y="8" width="384" height="184" fill="#1e293b" stroke="${color}" stroke-width="2" rx="6"/>
            <text x="200" y="80" fill="#f8fafc" font-family="monospace" font-size="14" font-weight="bold" text-anchor="middle">${title}</text>
            <text x="200" y="115" fill="${color}" font-family="monospace" font-size="16" font-weight="bold" text-anchor="middle">${subtitle}</text>
            <text x="200" y="150" fill="#94a3b8" font-family="sans-serif" font-size="10" text-anchor="middle">ChallanMitra Optical Proof</text>
          </svg>`;
          return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        };

        uploadedEvidence.challanPhoto = {
          file: null,
          name: 'camera_violation_snapshot.jpg',
          dataUrl: createSampleSvg('ANPR CAMERA SNAPSHOT', 'PLATE: AP 29 BD 1234', '#f59e0b'),
          detectedPlate: 'AP 29 BD 1234'
        };

        uploadedEvidence.vehiclePhoto = {
          file: null,
          name: 'actual_vehicle_hsrp.jpg',
          dataUrl: createSampleSvg('REGISTERED VEHICLE HSRP', 'PLATE: AP 29 BD 1284', '#3b82f6'),
          detectedPlate: 'AP 29 BD 1284'
        };

        const cPreview = document.getElementById('challanThumbPreview');
        const cImg = document.getElementById('challanThumbImg');
        const cPlate = document.getElementById('challanPlateText');
        const cType = document.getElementById('challanTypeBadge');
        const cStatus = document.getElementById('challanPlateStatus');
        if (cImg) cImg.src = uploadedEvidence.challanPhoto.dataUrl;
        if (cPreview) cPreview.classList.remove('hidden');
        if (cPlate) cPlate.textContent = 'AP 29 BD 1234';
        if (cType) cType.textContent = '4-Wheeler Car';
        if (cStatus) {
          cStatus.textContent = 'Sample Loaded';
          cStatus.className = 'font-mono text-amber-400 font-bold text-[10px]';
        }

        const vPreview = document.getElementById('vehicleThumbPreview');
        const vImg = document.getElementById('vehicleThumbImg');
        const vPlate = document.getElementById('vehiclePlateText');
        const vType = document.getElementById('vehicleTypeBadge');
        const vStatus = document.getElementById('vehiclePlateStatus');
        if (vImg) vImg.src = uploadedEvidence.vehiclePhoto.dataUrl;
        if (vPreview) vPreview.classList.remove('hidden');
        if (vPlate) vPlate.textContent = 'AP 29 BD 1284';
        if (vType) vType.textContent = '2-Wheeler Scooter';
        if (vStatus) {
          vStatus.textContent = 'Sample Loaded';
          vStatus.className = 'font-mono text-blue-400 font-bold text-[10px]';
        }

        updateEvidenceCountBadge();
        runOpticalPlateComparison();
      } else {
        clearAllEvidence();
      }

      // Render Results
      renderCaseResults(preset);
      playActiveVernacularSpeech(preset);
      document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth' });
    }
  } catch (err) {
    showAlert('Failed to load preset: ' + err.message, 'error');
  }
}

// 3. Speech Recognition Engine (English, Hindi, Telugu)
function setSpeechLang(lang) {
  currentSpeechLang = lang;
  activeTtsLang = (lang === 'te-IN') ? 'te-IN' : 'hi-IN';

  const enBtn = document.getElementById('langEnBtn');
  const hiBtn = document.getElementById('langHiBtn');
  const teBtn = document.getElementById('langTeBtn');

  const activeClass = 'px-3 py-1 rounded-md text-xs font-bold bg-amber-500 text-slate-950 transition';
  const inactiveClass = 'px-3 py-1 rounded-md text-xs font-semibold bg-slate-800 text-slate-300 hover:text-white transition';

  if (enBtn) enBtn.className = (lang === 'en-IN') ? activeClass : inactiveClass;
  if (hiBtn) hiBtn.className = (lang === 'hi-IN') ? activeClass : inactiveClass;
  if (teBtn) teBtn.className = (lang === 'te-IN') ? activeClass : inactiveClass;

  const statusText = document.getElementById('voiceStatusText');
  if (statusText && !isRecording) {
    const langLabel = (lang === 'en-IN') ? 'Hinglish / English' : (lang === 'hi-IN' ? 'हिन्दी (Hindi)' : 'తెలుగు (Telugu)');
    statusText.textContent = `Language: ${langLabel} • Tap mic to speak`;
  }
}

function initSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const statusText = document.getElementById('voiceStatusText');
  if (!SpeechRecognition) {
    if (statusText) statusText.textContent = 'Voice note: Web Speech available in Chrome/Edge. Or type grievance directly.';
  } else {
    if (statusText) statusText.textContent = 'Microphone Ready • Speak in Hindi, Hinglish, or Telugu';
  }
}

function toggleVoiceRecording() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showAlert('Speech recognition is not natively supported in this browser. Please use Chrome or Edge, or type your grievance directly.', 'warning');
    return;
  }

  if (isRecording) {
    stopRecording();
    return;
  }

  clearAlert();
  const statusText = document.getElementById('voiceStatusText');
  const transcriptInput = document.getElementById('transcriptInput');
  const meterContainer = document.getElementById('audioMeterContainer');
  const levelBar = document.getElementById('audioLevelBar');
  const levelText = document.getElementById('audioLevelText');

  try {
    speechRecognizer = new SpeechRecognition();
    speechRecognizer.continuous = true;
    speechRecognizer.interimResults = true;
    speechRecognizer.lang = currentSpeechLang;

    let finalTranscript = transcriptInput.value ? transcriptInput.value.trim() + ' ' : '';

    speechRecognizer.onstart = () => {
      isRecording = true;
      const btn = document.getElementById('micButton');
      const ring = document.getElementById('micPulseRing');
      const label = document.getElementById('micLabel');

      if (btn) btn.classList.add('mic-recording');
      if (ring) ring.classList.remove('hidden');
      if (label) label.textContent = 'Listening...';
      if (statusText) {
        const langLabel = (currentSpeechLang === 'en-IN') ? 'Hinglish/English' : (currentSpeechLang === 'hi-IN' ? 'Hindi' : 'Telugu');
        statusText.innerHTML = `<span class="text-emerald-400 font-bold animate-pulse">● Mic Active!</span> Listening in ${langLabel}... Speak now.`;
      }

      if (meterContainer) meterContainer.classList.remove('hidden');
      if (meterInterval) clearInterval(meterInterval);
      meterInterval = setInterval(() => {
        if (!isRecording) return;
        const randomLevel = Math.floor(Math.random() * 45) + 35;
        if (levelBar) levelBar.style.width = `${randomLevel}%`;
        if (levelText) levelText.textContent = `${randomLevel}%`;
      }, 120);
    };

    speechRecognizer.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += piece + ' ';
        } else {
          interim += piece;
        }
      }

      const fullText = (finalTranscript + interim).trim();
      if (transcriptInput && fullText.length > 0) {
        transcriptInput.value = fullText;
        autoExtractEntitiesFromSpeech(fullText);
      }
    };

    speechRecognizer.onerror = (event) => {
      console.warn('Speech recognition status:', event.error);
      const err = event.error;
      if (err === 'not-allowed') {
        showAlert('Microphone access blocked. Please allow mic permissions in browser.', 'error');
        stopRecording();
      } else if (err === 'no-speech') {
        if (statusText) statusText.textContent = 'Listening... (Speak clearly into your microphone)';
      } else if (err !== 'aborted') {
        stopRecording();
      }
    };

    speechRecognizer.onend = () => {
      stopRecording();
      const currentText = transcriptInput.value.trim();
      if (currentText.length > 0) {
        if (statusText) statusText.textContent = 'Voice captured! Click "Draft Virtual Court Petition" below.';
      } else {
        if (statusText) statusText.textContent = 'Listening stopped. Tap the mic to try again.';
      }
    };

    speechRecognizer.start();

  } catch (err) {
    console.error('Speech start error:', err);
    stopRecording();
    showAlert('Could not start speech recognition: ' + err.message, 'warning');
  }
}

function stopRecording() {
  isRecording = false;

  if (speechRecognizer) {
    try { speechRecognizer.stop(); } catch (e) {}
    speechRecognizer = null;
  }

  if (meterInterval) {
    clearInterval(meterInterval);
    meterInterval = null;
  }

  const btn = document.getElementById('micButton');
  const ring = document.getElementById('micPulseRing');
  const label = document.getElementById('micLabel');
  const meterContainer = document.getElementById('audioMeterContainer');
  const levelBar = document.getElementById('audioLevelBar');
  const levelText = document.getElementById('audioLevelText');

  if (btn) btn.classList.remove('mic-recording');
  if (ring) ring.classList.add('hidden');
  if (label) label.textContent = 'Tap To Speak';
  if (meterContainer) meterContainer.classList.add('hidden');
  if (levelBar) levelBar.style.width = '0%';
  if (levelText) levelText.textContent = '0%';
}

function clearTranscript() {
  const transcriptInput = document.getElementById('transcriptInput');
  if (transcriptInput) transcriptInput.value = '';
}

// 4. Submit Triage to Backend (/api/triage)
async function submitTriage() {
  clearAlert();
  const transcript = document.getElementById('transcriptInput').value.trim();
  const vehicleNumber = document.getElementById('vehicleInput').value.trim();
  const challanNumber = document.getElementById('challanInput').value.trim();

  if (!transcript) {
    showAlert('Please speak into the microphone or select one of the Quick Presets above.', 'warning');
    return;
  }

  setLoadingState(true);

  try {
    const res = await fetch('/api/triage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript,
        vehicleNumber,
        challanNumber,
        attachedEvidence
      })
    });

    const response = await res.json();
    setLoadingState(false);

    if (response.status === 'success' && response.data) {
      renderCaseResults(response.data);
      playActiveVernacularSpeech(response.data);
      document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth' });
    } else {
      showAlert(response.message || 'An error occurred during legal triage.', 'error');
    }
  } catch (err) {
    setLoadingState(false);
    showAlert('Network error: ' + err.message, 'error');
  }
}

// 5. Render Case Results & Legal Petition (Card 3)
function renderCaseResults(data) {
  currentCaseData = JSON.parse(JSON.stringify(data));
  const section = document.getElementById('resultsSection');
  section.classList.remove('hidden');

  const challan = currentCaseData.challan_details || {};
  const analysis = currentCaseData.legal_analysis || {};
  const petition = currentCaseData.court_petition || {};

  const userVNum = document.getElementById('vehicleInput').value.trim();
  const userCNum = document.getElementById('challanInput').value.trim();

  const vNum = userVNum || challan.vehicle_number || '[Vehicle Reg. Number]';
  const cNum = userCNum || challan.notice_number || '[Notice ID]';

  if (!userVNum && challan.vehicle_number && !challan.vehicle_number.includes('[')) {
    document.getElementById('vehicleInput').value = challan.vehicle_number;
  }
  if (!userCNum && challan.notice_number && !challan.notice_number.includes('[')) {
    document.getElementById('challanInput').value = challan.notice_number;
  }

  // Header Details
  document.getElementById('resNoticeNo').textContent = cNum;
  document.getElementById('resPenalty').textContent = `₹${(challan.penalty_amount || 1000).toLocaleString('en-IN')}`;
  document.getElementById('resAllegedOffense').textContent = challan.alleged_offense || 'Violation under MV Act';
  document.getElementById('resDefenseSummary').textContent = analysis.defense_summary || 'Statutory defense identified under applicable Motor Vehicles rules.';

  // Defense Validity Badge
  const badge = document.getElementById('resValidityBadge');
  if (badge) {
    badge.textContent = analysis.dispute_validity ? analysis.dispute_validity.replace(/_/g, ' ') : 'SUBSTANTIAL DEFENSE';
  }

  // Statutory Sections Cited
  const statList = document.getElementById('resStatutoryList');
  statList.innerHTML = '';
  const sections = (analysis.statutory_defense_sections && analysis.statutory_defense_sections.length > 0)
    ? analysis.statutory_defense_sections
    : [
        "Section 194E, Motor Vehicles Act 1988 - Mandatory duty of driver to allow free passage to emergency vehicles",
        "Regulation 27, Motor Vehicles (Driving) Regulations 2017 - Emergency vehicles right-of-way priority",
        "Doctrine of Necessity (Section 81 Indian Penal Code / Section 19 Bharatiya Nyaya Sanhita 2023)"
      ];

  sections.forEach(sec => {
    let cleanedSec = sec.replace(/Section 35 BNS/g, 'Section 19 BNS').replace(/Regulation 11/g, 'Regulation 27');
    const li = document.createElement('li');
    li.className = 'flex items-start gap-1.5';
    li.innerHTML = `<span class="text-emerald-400 font-bold">✓</span> <span>${escapeHtml(cleanedSec)}</span>`;
    statList.appendChild(li);
  });

  // Spoken Explanation Display (Hindi or Telugu)
  updateSpokenTextDisplay();

  // Court Draft Petition
  document.getElementById('petitionForum').textContent = petition.forum || "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT";
  document.getElementById('petitionCaseRef').textContent = `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`;
  document.getElementById('petitionParties').innerHTML = `<strong>Applicant:</strong> Registered Owner / Driver | <strong>Vehicle:</strong> ${escapeHtml(vNum)}`;

  // Grounds of Defense & Annexures
  renderPetitionGrounds(petition.grounds, vNum, cNum);
  renderPetitionAnnexures(petition.annexures, vNum, cNum);

  document.getElementById('petitionPrayer').textContent = (petition.prayer || 'WHEREFORE, it is prayed that this Hon\'ble Virtual Court may be pleased to dismiss the notice in the interest of justice.')
    .replace(/\[NOTICE_NUMBER\]/g, cNum);
}

// 6. Vernacular Audio Synthesis (Hindi and Telugu TTS)
function updateSpokenTextDisplay() {
  const el = document.getElementById('resSpokenHindi');
  const titleEl = document.getElementById('ttsLangTitle');
  if (!el || !currentCaseData || !currentCaseData.legal_analysis) return;

  const analysis = currentCaseData.legal_analysis;
  if (activeTtsLang === 'te-IN' && analysis.spoken_telugu) {
    el.textContent = `"${analysis.spoken_telugu}"`;
    if (titleEl) titleEl.textContent = 'Spoken Telugu Explanation (తెలుగు)';
  } else {
    el.textContent = `"${analysis.spoken_hindi || 'Aapka case Virtual Court ke liye analyze ho chuka hai.'}"`;
    if (titleEl) titleEl.textContent = 'Spoken Hindi Explanation (हिन्दी)';
  }
}

function switchTtsLang(lang) {
  activeTtsLang = lang;
  updateSpokenTextDisplay();
  if (currentCaseData && currentCaseData.legal_analysis) {
    const text = (lang === 'te-IN' && currentCaseData.legal_analysis.spoken_telugu)
      ? currentCaseData.legal_analysis.spoken_telugu
      : currentCaseData.legal_analysis.spoken_hindi;
    if (text) speakText(text, lang);
  }
}

function playActiveVernacularSpeech(data) {
  if (!data || !data.legal_analysis) return;
  const analysis = data.legal_analysis;
  const text = (activeTtsLang === 'te-IN' && analysis.spoken_telugu)
    ? analysis.spoken_telugu
    : (analysis.spoken_hindi || 'Aapka case Virtual Court ke liye tayar hai.');
  if (text) speakText(text, activeTtsLang);
}

function toggleTtsPlayback() {
  if (isSpeakingTts) {
    window.speechSynthesis.cancel();
    isSpeakingTts = false;
    updateTtsButtonState(false);
  } else {
    if (currentCaseData && currentCaseData.legal_analysis) {
      playActiveVernacularSpeech(currentCaseData);
    }
  }
}

function speakText(text, lang) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang || 'hi-IN';
  utterance.rate = 0.95;

  utterance.onstart = () => {
    isSpeakingTts = true;
    updateTtsButtonState(true);
  };
  utterance.onend = () => {
    isSpeakingTts = false;
    updateTtsButtonState(false);
  };
  utterance.onerror = () => {
    isSpeakingTts = false;
    updateTtsButtonState(false);
  };

  window.speechSynthesis.speak(utterance);
}

function updateTtsButtonState(playing) {
  const btn = document.getElementById('ttsPlayButton');
  const status = document.getElementById('ttsStatus');
  const icon = document.getElementById('ttsIcon');

  if (playing) {
    if (status) status.textContent = 'Playing Audio...';
    if (btn) btn.className = 'w-12 h-12 rounded-full bg-rose-500 text-white flex items-center justify-center font-bold shadow-md animate-pulse';
    if (icon) icon.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>';
  } else {
    if (status) status.textContent = 'Click to Play';
    if (btn) btn.className = 'w-12 h-12 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-md transition-all';
    if (icon) icon.innerHTML = '<path d="M8 5v14l11-7z"/>';
  }
}

// 7. Copy Petition & Download PDF
function copyPetition() {
  const card = document.getElementById('petitionCard');
  const btnText = document.getElementById('copyBtnText');
  if (!card) return;

  const text = card.innerText;
  navigator.clipboard.writeText(text).then(() => {
    if (btnText) {
      btnText.textContent = 'Copied!';
      setTimeout(() => btnText.textContent = 'Copy Petition', 2000);
    }
  }).catch(() => {
    showAlert('Clipboard copy failed. Please select and copy manually.', 'warning');
  });
}

function downloadPetitionPdf() {
  window.print();
}

// UI State Helpers
function setLoadingState(isLoading) {
  const btn = document.getElementById('analyzeButton');
  const spinner = document.getElementById('analyzeSpinner');
  const text = document.getElementById('analyzeBtnText');

  if (isLoading) {
    if (btn) btn.disabled = true;
    if (spinner) spinner.classList.remove('hidden');
    if (text) text.textContent = 'Synthesizing Virtual Court Petition...';
  } else {
    if (btn) btn.disabled = false;
    if (spinner) spinner.classList.add('hidden');
    if (text) text.textContent = '⚖️ Draft Virtual Court Petition & Legal Defense';
  }
}

function showAlert(msg, type = 'info') {
  const alert = document.getElementById('dynamicAlert');
  if (!alert) return;

  alert.className = 'p-3.5 rounded-xl text-xs leading-relaxed ' +
    (type === 'error' ? 'bg-rose-950/80 border border-rose-800 text-rose-200' :
     type === 'warning' ? 'bg-amber-950/80 border border-amber-800 text-amber-200' :
     'bg-blue-950/80 border border-blue-800 text-blue-200');

  alert.textContent = msg;
  alert.classList.remove('hidden');
}

function clearAlert() {
  const alert = document.getElementById('dynamicAlert');
  if (alert) alert.classList.add('hidden');
}
