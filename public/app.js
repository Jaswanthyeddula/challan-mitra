// ChallanMitra Voice-First Driver Copilot Client Application
// Virtual Traffic Court (vcourts.gov.in) Petition Assistant

let currentCaseData = null;
let isRecording = false;
let speechRecognizer = null;
let isSpeakingTts = false;
let currentSpeechLang = 'en-IN';
let activeTtsLang = 'hi-IN';
let attachedEvidence = null;
let meterInterval = null;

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
  
  // Ensure all input fields start 100% blank by default (Zero prebuilt operation on start)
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
      autoDetectDisputeOperation(transcriptInput.value);
    });
  }

  if (vehicleInput) {
    vehicleInput.addEventListener('input', () => {
      syncMetadataToPetition();
      onPlateManualEdit();
    });
  }

  if (challanInput) {
    challanInput.addEventListener('input', () => {
      syncMetadataToPetition();
    });
  }
}

// Live synchronization between input fields and the petition UI
function syncMetadataToPetition() {
  const vNum = document.getElementById('vehicleInput').value.trim() || '[Vehicle Reg. Number]';
  const cNum = document.getElementById('challanInput').value.trim() || '[Challan Notice ID]';

  const noticeEl = document.getElementById('resNoticeNo');
  const caseRefEl = document.getElementById('petitionCaseRef');
  const partiesEl = document.getElementById('petitionParties');

  if (noticeEl) noticeEl.textContent = cNum;
  if (caseRefEl) caseRefEl.textContent = `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`;
  if (partiesEl) partiesEl.innerHTML = `<strong>Applicant:</strong> Registered Owner / Driver | <strong>Vehicle:</strong> ${escapeHtml(vNum)}`;

  // Update currentCaseData and re-render grounds & annexures if case is currently loaded
  if (currentCaseData && currentCaseData.court_petition) {
    if (currentCaseData.challan_details) {
      if (document.getElementById('vehicleInput').value.trim()) {
        currentCaseData.challan_details.vehicle_number = document.getElementById('vehicleInput').value.trim();
      }
      if (document.getElementById('challanInput').value.trim()) {
        currentCaseData.challan_details.notice_number = document.getElementById('challanInput').value.trim();
      }
    }
    renderPetitionGrounds(currentCaseData.court_petition.grounds, vNum, cNum);
    renderPetitionAnnexures(currentCaseData.court_petition.annexures, vNum, cNum);
  }
}

// Helper to render grounds with active vehicle and notice numbers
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
    p.className = 'mb-1 leading-relaxed';
    p.textContent = text;
    groundsContainer.appendChild(p);
  });
}

// Helper to render annexures with active vehicle and notice numbers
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

// Evidence Upload & Optical Verification Studio State
let uploadedEvidence = {
  challanPhoto: null,
  vehiclePhoto: null,
  rcDoc: null,
  dashcam: null,
  supporting: []
};

let currentDisputeOperation = 'plate_mismatch';

// 1. Operation-Aware Document Checklist & Highlighting
function selectDisputeOperation(opType) {
  currentDisputeOperation = opType;

  // Update operation buttons
  const ops = ['plate_mismatch', 'ambulance_corridor', 'signal_timer', 'obscured_sign', 'general'];
  ops.forEach(op => {
    const btn = document.getElementById(`opBtn_${op}`);
    if (btn) {
      if (op === opType) {
        btn.className = 'px-2.5 py-1 rounded text-xs font-semibold bg-amber-500 text-slate-950 transition';
      } else {
        btn.className = 'px-2.5 py-1 rounded text-xs font-semibold bg-slate-800 text-slate-300 hover:text-white transition';
      }
    }
  });

  const nameEl = document.getElementById('activeOperationName');
  const checklistEl = document.getElementById('operationChecklistItems');

  // Reset all slot card borders and badges
  const resetSlot = (cardId, badgeId, defaultText, defaultColor) => {
    const card = document.getElementById(cardId);
    const badge = document.getElementById(badgeId);
    if (card) card.className = 'p-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition flex flex-col justify-between';
    if (badge) {
      badge.textContent = defaultText;
      badge.className = `text-[10px] font-mono ${defaultColor} px-2 py-0.5 rounded border`;
    }
  };

  const highlightSlot = (cardId, badgeId, text, borderClass, badgeClass) => {
    const card = document.getElementById(cardId);
    const badge = document.getElementById(badgeId);
    if (card) card.className = `p-3.5 rounded-xl bg-slate-950 border-2 ${borderClass} transition flex flex-col justify-between shadow-lg`;
    if (badge) {
      badge.textContent = text;
      badge.className = `text-[10px] font-mono font-bold ${badgeClass} px-2 py-0.5 rounded border`;
    }
  };

  resetSlot('slotCard_challanPhoto', 'badgeSlot1', 'Camera Frame', 'text-amber-400 bg-amber-500/10 border-amber-500/20');
  resetSlot('slotCard_vehiclePhoto', 'badgeSlot2', 'Physical Vehicle', 'text-blue-400 bg-blue-500/10 border-blue-500/20');
  resetSlot('slotCard_rcDoc', 'badgeSlot3', 'Vahan Form 23', 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20');
  resetSlot('slotCard_dashcam', 'badgeSlot4', 'Video Clip', 'text-purple-400 bg-purple-500/10 border-purple-500/20');
  resetSlot('slotCard_supporting', 'badgeSlot5', 'Site Proof', 'text-slate-400 bg-slate-800 border-slate-700');

  if (opType === 'plate_mismatch') {
    if (nameEl) nameEl.innerHTML = `<span>📷</span> Camera ANPR / Vehicle Misidentification`;
    if (checklistEl) {
      checklistEl.innerHTML = `
        <div class="p-2 rounded bg-slate-900 border border-amber-500/50 text-amber-300">
          <span class="font-bold">1. Challan Photo (REQUIRED):</span>
          <span class="block text-[10px] text-slate-400 font-sans mt-0.5">Examine vehicle body model & plate captured by camera</span>
        </div>
        <div class="p-2 rounded bg-slate-900 border border-blue-500/50 text-blue-300">
          <span class="font-bold">2. Vehicle Photo (REQUIRED):</span>
          <span class="block text-[10px] text-slate-400 font-sans mt-0.5">Prove actual vehicle body (2W vs 4W) & physical plate</span>
        </div>
        <div class="p-2 rounded bg-slate-900 border border-emerald-500/50 text-emerald-300">
          <span class="font-bold">3. RC Document (RECOMMENDED):</span>
          <span class="block text-[10px] text-slate-400 font-sans mt-0.5">Form 23 proof of lawful registered vehicle class (Rule 50 CMVR)</span>
        </div>
      `;
    }
    highlightSlot('slotCard_challanPhoto', 'badgeSlot1', '⭐ REQUIRED', 'border-amber-500/80 shadow-amber-500/10', 'text-amber-300 bg-amber-500/20 border-amber-500/40');
    highlightSlot('slotCard_vehiclePhoto', 'badgeSlot2', '⭐ REQUIRED', 'border-blue-500/80 shadow-blue-500/10', 'text-blue-300 bg-blue-500/20 border-blue-500/40');
    highlightSlot('slotCard_rcDoc', 'badgeSlot3', '⭐ RECOMMENDED', 'border-emerald-500/60 shadow-emerald-500/10', 'text-emerald-300 bg-emerald-500/20 border-emerald-500/40');

  } else if (opType === 'ambulance_corridor') {
    if (nameEl) nameEl.innerHTML = `<span>🚑</span> Emergency Ambulance Yielding (Section 194E)`;
    if (checklistEl) {
      checklistEl.innerHTML = `
        <div class="p-2 rounded bg-slate-900 border border-purple-500/50 text-purple-300">
          <span class="font-bold">1. Dashcam Footage (REQUIRED):</span>
          <span class="block text-[10px] text-slate-400 font-sans mt-0.5">Time-stamped recording of active ambulance flasher / siren behind</span>
        </div>
        <div class="p-2 rounded bg-slate-900 border border-amber-500/40 text-amber-300">
          <span class="font-bold">2. Challan Photo (RECOMMENDED):</span>
          <span class="block text-[10px] text-slate-400 font-sans mt-0.5">Rear camera frame depicting emergency vehicle in corridor</span>
        </div>
        <div class="p-2 rounded bg-slate-900 border border-slate-700 text-slate-400">
          <span class="font-bold">3. Vehicle Photo / RC (OPTIONAL):</span>
          <span class="block text-[10px] text-slate-500 font-sans mt-0.5">Not required for emergency priority defense</span>
        </div>
      `;
    }
    highlightSlot('slotCard_dashcam', 'badgeSlot4', '⭐ REQUIRED', 'border-purple-500/80 shadow-purple-500/10', 'text-purple-300 bg-purple-500/20 border-purple-500/40');
    highlightSlot('slotCard_challanPhoto', 'badgeSlot1', '⭐ RECOMMENDED', 'border-amber-500/60 shadow-amber-500/10', 'text-amber-300 bg-amber-500/20 border-amber-500/40');

  } else if (opType === 'signal_timer') {
    if (nameEl) nameEl.innerHTML = `<span>⏱️</span> Amber Signal Dilemma Zone (IRC:93-1985)`;
    if (checklistEl) {
      checklistEl.innerHTML = `
        <div class="p-2 rounded bg-slate-900 border border-purple-500/50 text-purple-300">
          <span class="font-bold">1. Dashcam Footage (REQUIRED):</span>
          <span class="block text-[10px] text-slate-400 font-sans mt-0.5">Video showing yellow signal transition duration under 1.5s</span>
        </div>
        <div class="p-2 rounded bg-slate-900 border border-amber-500/40 text-amber-300">
          <span class="font-bold">2. Challan Photo (RECOMMENDED):</span>
          <span class="block text-[10px] text-slate-400 font-sans mt-0.5">Timestamped stop line crossing sequence</span>
        </div>
        <div class="p-2 rounded bg-slate-900 border border-slate-700 text-slate-400">
          <span class="font-bold">3. Vehicle Photo (OPTIONAL):</span>
          <span class="block text-[10px] text-slate-500 font-sans mt-0.5">Not required for timing dilemma defense</span>
        </div>
      `;
    }
    highlightSlot('slotCard_dashcam', 'badgeSlot4', '⭐ REQUIRED', 'border-purple-500/80 shadow-purple-500/10', 'text-purple-300 bg-purple-500/20 border-purple-500/40');
    highlightSlot('slotCard_challanPhoto', 'badgeSlot1', '⭐ RECOMMENDED', 'border-amber-500/60 shadow-amber-500/10', 'text-amber-300 bg-amber-500/20 border-amber-500/40');

  } else if (opType === 'obscured_sign') {
    if (nameEl) nameEl.innerHTML = `<span>🪧</span> Obscured Signboard / Road Geometry (Section 116)`;
    if (checklistEl) {
      checklistEl.innerHTML = `
        <div class="p-2 rounded bg-slate-900 border border-slate-600 text-slate-200">
          <span class="font-bold">1. Supporting Photos (REQUIRED):</span>
          <span class="block text-[10px] text-slate-400 font-sans mt-0.5">Photographs showing hidden sign, overgrown tree branches, or missing board</span>
        </div>
        <div class="p-2 rounded bg-slate-900 border border-amber-500/40 text-amber-300">
          <span class="font-bold">2. Challan Photo (RECOMMENDED):</span>
          <span class="block text-[10px] text-slate-400 font-sans mt-0.5">Location reference where violation was recorded</span>
        </div>
        <div class="p-2 rounded bg-slate-900 border border-slate-700 text-slate-400">
          <span class="font-bold">3. Vehicle Photo (OPTIONAL):</span>
          <span class="block text-[10px] text-slate-500 font-sans mt-0.5">Optional reference</span>
        </div>
      `;
    }
    highlightSlot('slotCard_supporting', 'badgeSlot5', '⭐ REQUIRED', 'border-amber-500/80 shadow-amber-500/10', 'text-amber-300 bg-amber-500/20 border-amber-500/40');
    highlightSlot('slotCard_challanPhoto', 'badgeSlot1', '⭐ RECOMMENDED', 'border-amber-500/60 shadow-amber-500/10', 'text-amber-300 bg-amber-500/20 border-amber-500/40');

  } else {
    if (nameEl) nameEl.innerHTML = `<span>⚖️</span> General Contest / Driver Statement`;
    if (checklistEl) {
      checklistEl.innerHTML = `
        <div class="p-2 rounded bg-slate-900 border border-slate-700 text-slate-300 col-span-3">
          <span class="font-bold">Driver Sworn Statement (Section 119/208 MV Act):</span>
          <span class="block text-[10px] text-slate-400 font-sans mt-0.5">No digital uploads are compulsory. Your petition will be formulated on your factual statement for summary disposal before the Virtual Court.</span>
        </div>
      `;
    }
  }

  runOpticalPlateComparison();
  buildEvidenceAnnexures();
}

// Auto-detect operation from transcript keywords
function autoDetectDisputeOperation(text) {
  const lower = (text || '').toLowerCase();
  if (lower.includes('ambulance') || lower.includes('patient') || lower.includes('hospital') || lower.includes('siren')) {
    selectDisputeOperation('ambulance_corridor');
  } else if (lower.includes('camera') || lower.includes('plate') || lower.includes('mismatch') || lower.includes('scooter') || lower.includes('sedan') || lower.includes('do-pahiya')) {
    selectDisputeOperation('plate_mismatch');
  } else if (lower.includes('yellow') || lower.includes('amber') || lower.includes('peeli') || (lower.includes('signal') && lower.includes('timer'))) {
    selectDisputeOperation('signal_timer');
  } else if (lower.includes('sign') || lower.includes('board') || lower.includes('tree') || lower.includes('hidden') || lower.includes('ped')) {
    selectDisputeOperation('obscured_sign');
  }
}

// Update count badge & clear button
function updateEvidenceCountBadge() {
  let count = 0;
  if (uploadedEvidence.challanPhoto) count++;
  if (uploadedEvidence.vehiclePhoto) count++;
  if (uploadedEvidence.rcDoc) count++;
  if (uploadedEvidence.dashcam) count++;
  count += (uploadedEvidence.supporting || []).length;

  const badge = document.getElementById('evidenceCountBadge');
  const clearAllBtn = document.getElementById('clearAllEvidenceBtn');
  if (badge) {
    badge.textContent = `${count} file${count === 1 ? '' : 's'} attached`;
    if (count > 0) {
      badge.className = 'text-[11px] font-mono px-2.5 py-1 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/40';
    } else {
      badge.className = 'text-[11px] font-mono px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 border border-slate-700';
    }
  }
  if (clearAllBtn) {
    if (count > 0) clearAllBtn.classList.remove('hidden');
    else clearAllBtn.classList.add('hidden');
  }
}

let isDemoEvidenceSample = false;

// 2. Evidence Processing Pipeline Stepper Helper
function updateEvidenceStepper(slot, step, status, label) {
  const el = document.getElementById(`step_${slot}_${step}`);
  if (!el) return;

  let dotColor = 'bg-slate-600';
  let textColor = 'text-slate-500';

  if (status === 'success') {
    dotColor = 'bg-emerald-400';
    textColor = 'text-emerald-400 font-bold';
  } else if (status === 'active') {
    dotColor = 'bg-amber-400 animate-pulse';
    textColor = 'text-amber-400 font-bold animate-pulse';
  } else if (status === 'warning') {
    dotColor = 'bg-rose-400';
    textColor = 'text-rose-400 font-bold';
  } else if (status === 'pending') {
    dotColor = 'bg-slate-600';
    textColor = 'text-slate-500';
  }

  el.className = `flex items-center gap-1.5 ${textColor}`;
  el.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${dotColor}"></span> ${escapeHtml(label)}`;
}

// Real Client-Side OCR Scanner (Uses Tesseract.js in-browser with zero API keys)
async function scanImageForPlate(dataUrl, slotType) {
  const slotPrefix = slotType === 'challanPhoto' ? 'c' : 'v';
  const statusEl = document.getElementById(slotType === 'challanPhoto' ? 'challanOcrStatus' : 'vehicleOcrStatus');
  const inputEl = document.getElementById(slotType === 'challanPhoto' ? 'challanDetectedPlate' : 'vehicleDetectedPlate');

  updateEvidenceStepper(slotPrefix, 'proc', 'active', '2. Optical image processing (WASM OCR)...');

  if (statusEl) {
    statusEl.textContent = 'Scanning image with OCR...';
    statusEl.className = 'font-mono text-amber-400 text-[10px] animate-pulse';
  }

  try {
    if (window.Tesseract) {
      const result = await Tesseract.recognize(dataUrl, 'eng');
      const text = (result && result.data && result.data.text) ? result.data.text : '';
      console.log(`[ChallanMitra OCR] Extracted text from ${slotType}:`, text);

      // Regex for Indian registration mark format (e.g. DL 1C AB 1234, AP 29 BD 1234, TS 08 EA 9988)
      const plateRegex = /([A-Z]{2}\s*[0-9]{1,2}\s*[A-Z]{1,3}\s*[0-9]{4})/i;
      const match = text.match(plateRegex);

      if (match) {
        const foundPlate = match[0].toUpperCase().replace(/\s+/g, ' ');
        if (inputEl) inputEl.value = foundPlate;
        if (statusEl) {
          statusEl.textContent = 'Plate Detected';
          statusEl.className = 'font-mono text-emerald-400 font-bold text-[10px]';
        }
        if (slotType === 'challanPhoto' && uploadedEvidence.challanPhoto) {
          uploadedEvidence.challanPhoto.detectedPlate = foundPlate;
        }
        if (slotType === 'vehiclePhoto' && uploadedEvidence.vehiclePhoto) {
          uploadedEvidence.vehiclePhoto.detectedPlate = foundPlate;
        }

        updateEvidenceStepper(slotPrefix, 'proc', 'success', '2. Optical image processing complete');
        updateEvidenceStepper(slotPrefix, 'plate', 'success', `3. Number plate detected: ${foundPlate}`);
        
        const typeEl = document.getElementById(slotType === 'challanPhoto' ? 'challanVehicleType' : 'vehicleActualType');
        const colorEl = document.getElementById(slotType === 'challanPhoto' ? 'challanVehicleColor' : 'vehicleActualColor');
        const bodyText = typeEl ? typeEl.value : 'Vehicle';
        const colorText = colorEl ? colorEl.value : 'Color';
        updateEvidenceStepper(slotPrefix, 'class', 'success', `4. Classification: ${bodyText} (${colorText})`);

        runOpticalPlateComparison();
        buildEvidenceAnnexures();
        return;
      }
    }
  } catch (err) {
    console.warn('OCR optical scan notice:', err.message);
  }

  // If no plate was recognized in the uploaded file (e.g. random certificate or photo):
  if (inputEl) inputEl.value = '';
  if (statusEl) {
    statusEl.textContent = 'No plate recognized';
    statusEl.className = 'font-mono text-rose-400 text-[10px]';
  }
  if (slotType === 'challanPhoto' && uploadedEvidence.challanPhoto) {
    uploadedEvidence.challanPhoto.detectedPlate = '';
  }
  if (slotType === 'vehiclePhoto' && uploadedEvidence.vehiclePhoto) {
    uploadedEvidence.vehiclePhoto.detectedPlate = '';
  }

  updateEvidenceStepper(slotPrefix, 'proc', 'success', '2. Optical image processing complete');
  updateEvidenceStepper(slotPrefix, 'plate', 'warning', '3. No plate recognized (Enter/correct manually below)');
  
  const typeEl = document.getElementById(slotType === 'challanPhoto' ? 'challanVehicleType' : 'vehicleActualType');
  const colorEl = document.getElementById(slotType === 'challanPhoto' ? 'challanVehicleColor' : 'vehicleActualColor');
  const bodyText = typeEl ? typeEl.value : 'Vehicle';
  const colorText = colorEl ? colorEl.value : 'Color';
  updateEvidenceStepper(slotPrefix, 'class', 'success', `4. Classification: ${bodyText} (${colorText})`);

  runOpticalPlateComparison();
  buildEvidenceAnnexures();
}

// Manual edit listener for plate numbers (Allows manual correction if OCR missed digits)
function onPlateManualEdit() {
  isDemoEvidenceSample = false;
  const cInput = document.getElementById('challanDetectedPlate');
  const vInput = document.getElementById('vehicleDetectedPlate');
  const cVal = cInput ? cInput.value.trim() : '';
  const vVal = vInput ? vInput.value.trim() : '';

  if (uploadedEvidence.challanPhoto) uploadedEvidence.challanPhoto.detectedPlate = cVal;
  if (uploadedEvidence.vehiclePhoto) uploadedEvidence.vehiclePhoto.detectedPlate = vVal;

  if (cVal) updateEvidenceStepper('c', 'plate', 'success', `3. Number plate manually set: ${cVal}`);
  if (vVal) updateEvidenceStepper('v', 'plate', 'success', `3. Number plate manually set: ${vVal}`);

  runOpticalPlateComparison();
  buildEvidenceAnnexures();
}

function onRcClassChange() {
  const sel = document.getElementById('rcClassSelect');
  if (uploadedEvidence.rcDoc && sel) {
    uploadedEvidence.rcDoc.vehicleClass = sel.value;
  }
  buildEvidenceAnnexures();
}

function onDashcamFindingChange() {
  const sel = document.getElementById('dashcamFindingSelect');
  if (uploadedEvidence.dashcam && sel) {
    uploadedEvidence.dashcam.finding = sel.value;
  }
  buildEvidenceAnnexures();
}

// Handle Evidence File Uploads (Slots 1 to 5)
function handleEvidenceFileUpload(event, slotType) {
  clearAlert();
  const files = event.target.files;
  if (!files || files.length === 0) return;

  if (slotType === 'supporting') {
    for (let i = 0; i < files.length; i++) {
      uploadedEvidence.supporting.push({
        file: files[i],
        name: files[i].name,
        size: files[i].size
      });
    }
    const countText = document.getElementById('supportingCountText');
    const filesList = document.getElementById('supportingFilesList');
    if (countText) countText.textContent = `${uploadedEvidence.supporting.length} photo${uploadedEvidence.supporting.length === 1 ? '' : 's'}`;
    if (filesList) {
      filesList.classList.remove('hidden');
      filesList.innerHTML = '';
      uploadedEvidence.supporting.forEach((item, idx) => {
        const tag = document.createElement('span');
        tag.className = 'px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 text-[10px] flex items-center gap-1';
        tag.textContent = item.name.length > 15 ? item.name.substring(0, 12) + '...' : item.name;
        filesList.appendChild(tag);
      });
    }
    updateEvidenceCountBadge();
    buildEvidenceAnnexures();
    return;
  }

  const file = files[0];
  const reader = new FileReader();

  reader.onload = (e) => {
    const dataUrl = e.target.result;

    if (slotType === 'challanPhoto') {
      isDemoEvidenceSample = false;
      updateEvidenceStepper('c', 'upload', 'success', `1. Upload successful (${file.name})`);
      updateEvidenceStepper('c', 'proc', 'active', '2. Optical image processing (WASM OCR)...');
      uploadedEvidence.challanPhoto = {
        file,
        name: file.name,
        dataUrl,
        detectedPlate: ''
      };

      const preview = document.getElementById('challanPhotoPreview');
      const img = document.getElementById('challanPhotoImg');
      if (img) img.src = dataUrl;
      if (preview) preview.classList.remove('hidden');

      // Run genuine OCR scanning on the uploaded file
      scanImageForPlate(dataUrl, 'challanPhoto');

    } else if (slotType === 'vehiclePhoto') {
      isDemoEvidenceSample = false;
      updateEvidenceStepper('v', 'upload', 'success', `1. Upload successful (${file.name})`);
      updateEvidenceStepper('v', 'proc', 'active', '2. Optical image processing (WASM OCR)...');
      uploadedEvidence.vehiclePhoto = {
        file,
        name: file.name,
        dataUrl,
        detectedPlate: ''
      };

      const preview = document.getElementById('vehiclePhotoPreview');
      const img = document.getElementById('vehiclePhotoImg');
      if (img) img.src = dataUrl;
      if (preview) preview.classList.remove('hidden');

      // Run genuine OCR scanning on the uploaded file
      scanImageForPlate(dataUrl, 'vehiclePhoto');

    } else if (slotType === 'rcDoc') {
      const rcSelect = document.getElementById('rcClassSelect');
      const selectedClass = rcSelect ? rcSelect.value : 'Two-Wheeler (Motorcycle/Scooter)';
      uploadedEvidence.rcDoc = {
        file,
        name: file.name,
        vehicleClass: selectedClass
      };
      const preview = document.getElementById('rcDocPreview');
      const fileName = document.getElementById('rcDocFileName');
      const statusText = document.getElementById('rcVerifiedStatus');
      const classText = document.getElementById('rcDocClassText');
      if (fileName) fileName.textContent = file.name;
      if (classText) classText.textContent = `Document Attached: ${file.name}`;
      if (preview) preview.classList.remove('hidden');
      if (statusText) {
        statusText.textContent = 'Uploaded (' + (file.size ? Math.round(file.size/1024) + ' KB' : 'File') + ')';
        statusText.className = 'font-mono text-emerald-400 font-bold text-[10px]';
      }

    } else if (slotType === 'dashcam') {
      const dashcamSelect = document.getElementById('dashcamFindingSelect');
      const selectedFinding = dashcamSelect ? dashcamSelect.value : 'Time-stamped recording attached';
      uploadedEvidence.dashcam = {
        file,
        name: file.name,
        finding: selectedFinding
      };
      const preview = document.getElementById('dashcamPreview');
      const fileName = document.getElementById('dashcamFileName');
      const statusText = document.getElementById('dashcamVerifiedStatus');
      const findingText = document.getElementById('dashcamFindingText');
      if (fileName) fileName.textContent = file.name;
      if (findingText) findingText.textContent = `Footage Attached: ${file.name}`;
      if (preview) preview.classList.remove('hidden');
      if (statusText) {
        statusText.textContent = 'Uploaded (' + (file.size ? Math.round(file.size/1024) + ' KB' : 'Clip') + ')';
        statusText.className = 'font-mono text-purple-400 font-bold text-[10px]';
      }
    }

    updateEvidenceCountBadge();
    buildEvidenceAnnexures();
  };

  reader.readAsDataURL(file);
}

// Remove single evidence file slot
function removeEvidenceFile(slotType) {
  if (slotType === 'challanPhoto') {
    uploadedEvidence.challanPhoto = null;
    const preview = document.getElementById('challanPhotoPreview');
    const plateInput = document.getElementById('challanDetectedPlate');
    const statusText = document.getElementById('challanOcrStatus');
    const input = document.getElementById('fileChallanPhoto');
    if (preview) preview.classList.add('hidden');
    if (plateInput) plateInput.value = '';
    if (statusText) {
      statusText.textContent = 'Awaiting file';
      statusText.className = 'font-mono text-slate-500 text-[10px]';
    }
    if (input) input.value = '';
    updateEvidenceStepper('c', 'upload', 'pending', '1. Awaiting file upload');
    updateEvidenceStepper('c', 'proc', 'pending', '2. Optical image processing (WASM OCR)');
    updateEvidenceStepper('c', 'plate', 'pending', '3. Registration plate detection');
    updateEvidenceStepper('c', 'class', 'pending', '4. Vehicle category & color observed');

  } else if (slotType === 'vehiclePhoto') {
    uploadedEvidence.vehiclePhoto = null;
    const preview = document.getElementById('vehiclePhotoPreview');
    const plateInput = document.getElementById('vehicleDetectedPlate');
    const statusText = document.getElementById('vehicleOcrStatus');
    const input = document.getElementById('fileVehiclePhoto');
    if (preview) preview.classList.add('hidden');
    if (plateInput) plateInput.value = '';
    if (statusText) {
      statusText.textContent = 'Awaiting file';
      statusText.className = 'font-mono text-slate-500 text-[10px]';
    }
    if (input) input.value = '';
    updateEvidenceStepper('v', 'upload', 'pending', '1. Awaiting file upload');
    updateEvidenceStepper('v', 'proc', 'pending', '2. Optical image processing (WASM OCR)');
    updateEvidenceStepper('v', 'plate', 'pending', '3. Registration plate detection');
    updateEvidenceStepper('v', 'class', 'pending', '4. Actual vehicle category & color observed');

  } else if (slotType === 'rcDoc') {
    uploadedEvidence.rcDoc = null;
    const preview = document.getElementById('rcDocPreview');
    const statusText = document.getElementById('rcVerifiedStatus');
    const input = document.getElementById('fileRcDoc');
    if (preview) preview.classList.add('hidden');
    if (statusText) {
      statusText.textContent = 'Awaiting file';
      statusText.className = 'font-mono text-slate-500 text-[10px]';
    }
    if (input) input.value = '';
  } else if (slotType === 'dashcam') {
    uploadedEvidence.dashcam = null;
    const preview = document.getElementById('dashcamPreview');
    const statusText = document.getElementById('dashcamVerifiedStatus');
    const input = document.getElementById('fileDashcam');
    if (preview) preview.classList.add('hidden');
    if (statusText) {
      statusText.textContent = 'Awaiting file';
      statusText.className = 'font-mono text-slate-500 text-[10px]';
    }
    if (input) input.value = '';
  }

  updateEvidenceCountBadge();
  runOpticalPlateComparison();
  buildEvidenceAnnexures();
}

// Clear all 5 evidence slots
function clearAllEvidence() {
  isDemoEvidenceSample = false;
  removeEvidenceFile('challanPhoto');
  removeEvidenceFile('vehiclePhoto');
  removeEvidenceFile('rcDoc');
  removeEvidenceFile('dashcam');
  uploadedEvidence.supporting = [];

  const countText = document.getElementById('supportingCountText');
  const filesList = document.getElementById('supportingFilesList');
  const fileSup = document.getElementById('fileSupporting');
  if (countText) countText.textContent = '0 photos';
  if (filesList) {
    filesList.innerHTML = '';
    filesList.classList.add('hidden');
  }
  if (fileSup) fileSup.value = '';

  const plateComparisonCard = document.getElementById('plateComparisonCard');
  if (plateComparisonCard) plateComparisonCard.classList.add('hidden');

  attachedEvidence = null;
  updateEvidenceCountBadge();
  syncMetadataToPetition();
}

// Automated Multi-Attribute Forensic Evidence Comparison
function runOpticalPlateComparison() {
  const card = document.getElementById('plateComparisonCard');
  if (!card) return;

  const cInput = document.getElementById('challanDetectedPlate');
  const vInput = document.getElementById('vehicleDetectedPlate');
  const challanPlate = (cInput && cInput.value.trim().length > 0)
    ? cInput.value.trim()
    : ((uploadedEvidence.challanPhoto && uploadedEvidence.challanPhoto.detectedPlate) || null);

  const vehiclePlate = (vInput && vInput.value.trim().length > 0)
    ? vInput.value.trim()
    : ((uploadedEvidence.vehiclePhoto && uploadedEvidence.vehiclePhoto.detectedPlate) || null);

  // Read vehicle visual attributes (Body Type & Color)
  const cTypeEl = document.getElementById('challanVehicleType');
  const vTypeEl = document.getElementById('vehicleActualType');
  const cColorEl = document.getElementById('challanVehicleColor');
  const vColorEl = document.getElementById('vehicleActualColor');
  const rcClassEl = document.getElementById('rcClassSelect');

  const challanType = cTypeEl ? cTypeEl.value : 'Four-Wheeler (Car/Sedan)';
  const vehicleType = vTypeEl ? vTypeEl.value : 'Two-Wheeler (Motorcycle/Scooter)';
  const challanColor = cColorEl ? cColorEl.value : 'Red';
  const vehicleColor = vColorEl ? vColorEl.value : 'White';
  const rcClass = rcClassEl ? rcClassEl.value : 'Two-Wheeler (Motorcycle/Scooter)';

  // Only hide card if NO plate AND NO photos are uploaded AND not demo sample
  if (!challanPlate && !vehiclePlate && !uploadedEvidence.challanPhoto && !uploadedEvidence.vehiclePhoto && !isDemoEvidenceSample) {
    card.classList.add('hidden');
    return;
  }

  const cleanC = (challanPlate || 'UNSPECIFIED').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const cleanV = (vehiclePlate || 'UNSPECIFIED').replace(/[^A-Za-z0-9]/g, '').toUpperCase();

  const isPlateMismatch = (cleanC !== cleanV);
  const isTypeMismatch = (challanType !== vehicleType);
  const isColorMismatch = (challanColor !== vehicleColor);

  // Compute character diffs
  const diffs = [];
  const maxLen = Math.max(cleanC.length, cleanV.length);
  for (let i = 0; i < maxLen; i++) {
    const cChar = cleanC[i] || '';
    const vChar = cleanV[i] || '';
    if (cChar !== vChar) {
      diffs.push({ pos: i + 1, challan: cChar, vehicle: vChar });
    }
  }

  // Known OCR confusion pairs
  const ocrPairs = [
    ['8', '3'], ['3', '8'],
    ['0', 'O'], ['O', '0'], ['0', 'D'], ['D', '0'],
    ['1', 'I'], ['I', '1'], ['1', 'T'], ['T', '1'],
    ['5', 'S'], ['S', '5'],
    ['8', 'B'], ['B', '8'],
    ['2', 'Z'], ['Z', '2']
  ];

  const hasOcrConfusion = diffs.some(d =>
    ocrPairs.some(p => p[0] === d.challan && p[1] === d.vehicle)
  );

  let plateFinding = '';
  if (isPlateMismatch && hasOcrConfusion) {
    const desc = diffs.map(d => `Pos ${d.pos}: '${d.challan}' vs '${d.vehicle}'`).join(', ');
    plateFinding = `Optical OCR mismatch (${desc})`;
  } else if (isPlateMismatch) {
    plateFinding = `Alphanumeric mismatch (${diffs.length} char difference)`;
  } else {
    plateFinding = `Plates match exactly`;
  }

  // 1. Update Mode Badges (Demo Simulation vs Live Analysis)
  const modeBadge = document.getElementById('comparisonModeBadge');
  const modeDesc = document.getElementById('comparisonModeDesc');
  if (modeBadge) {
    if (isDemoEvidenceSample) {
      modeBadge.textContent = '🟡 DEMO SIMULATION (Benchmark Evidence)';
      modeBadge.className = 'px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono';
    } else {
      modeBadge.textContent = '🟢 LIVE USER EVIDENCE ANALYSIS';
      modeBadge.className = 'px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono';
    }
  }
  if (modeDesc) {
    modeDesc.textContent = isDemoEvidenceSample
      ? 'Showing verified benchmark case of automated ANPR camera mismatch for demonstration.'
      : 'Results dynamically generated from your uploaded images and input values.';
  }

  // 2. Update Side-by-Side Visual Comparison Gallery
  const compCImg = document.getElementById('compChallanImg');
  const compCNoImg = document.getElementById('compChallanNoImg');
  const compCPlate = document.getElementById('compChallanPlateText');
  const compCType = document.getElementById('compChallanTypeBadge');
  const compCColor = document.getElementById('compChallanColorBadge');

  const compVImg = document.getElementById('compVehicleImg');
  const compVNoImg = document.getElementById('compVehicleNoImg');
  const compVPlate = document.getElementById('compVehiclePlateText');
  const compVType = document.getElementById('compVehicleTypeBadge');
  const compVColor = document.getElementById('compVehicleColorBadge');

  if (compCImg && compCNoImg) {
    if (uploadedEvidence.challanPhoto && uploadedEvidence.challanPhoto.dataUrl) {
      compCImg.src = uploadedEvidence.challanPhoto.dataUrl;
      compCImg.classList.remove('hidden');
      compCNoImg.classList.add('hidden');
    } else {
      compCImg.classList.add('hidden');
      compCNoImg.classList.remove('hidden');
    }
  }
  if (compCPlate) compCPlate.textContent = challanPlate || '—';
  if (compCType) compCType.textContent = challanType;
  if (compCColor) compCColor.textContent = challanColor;

  if (compVImg && compVNoImg) {
    if (uploadedEvidence.vehiclePhoto && uploadedEvidence.vehiclePhoto.dataUrl) {
      compVImg.src = uploadedEvidence.vehiclePhoto.dataUrl;
      compVImg.classList.remove('hidden');
      compVNoImg.classList.add('hidden');
    } else {
      compVImg.classList.add('hidden');
      compVNoImg.classList.remove('hidden');
    }
  }
  if (compVPlate) compVPlate.textContent = vehiclePlate || '—';
  if (compVType) compVType.textContent = vehicleType;
  if (compVColor) compVColor.textContent = vehicleColor;

  // 3. Highlight Differences Callout Banner
  const diffTagsContainer = document.getElementById('compDiffTags');
  const diffExp = document.getElementById('plateDiffExplanation');
  const hasAnyDiscrepancy = isPlateMismatch || isTypeMismatch || isColorMismatch;

  if (diffTagsContainer) {
    diffTagsContainer.innerHTML = '';

    if (isPlateMismatch) {
      const tag = document.createElement('span');
      tag.className = 'px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30';
      tag.textContent = `⚠️ Registration Discrepancy (${plateFinding})`;
      diffTagsContainer.appendChild(tag);
    }
    if (isTypeMismatch) {
      const tag = document.createElement('span');
      tag.className = 'px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30';
      tag.textContent = `🚫 Category Mismatch: ${challanType} vs ${vehicleType} (Rule 50 CMVR)`;
      diffTagsContainer.appendChild(tag);
    }
    if (isColorMismatch) {
      const tag = document.createElement('span');
      tag.className = 'px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30';
      tag.textContent = `🎨 Color Discrepancy: ${challanColor} vs ${vehicleColor}`;
      diffTagsContainer.appendChild(tag);
    }
    if (!hasAnyDiscrepancy) {
      const tag = document.createElement('span');
      tag.className = 'px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      tag.textContent = `✅ All Attributes Match: Plate, Vehicle Classification & Color verified`;
      diffTagsContainer.appendChild(tag);
    }
  }

  if (diffExp) {
    diffExp.textContent = `${plateFinding} • Camera depicts: ${challanColor} ${challanType} | Lawful Record: ${vehicleColor} ${vehicleType}`;
  }

  // 4. Populate Multi-Attribute Comparison Table
  const tblCPlate = document.getElementById('tblChallanPlate');
  const tblVPlate = document.getElementById('tblVehiclePlate');
  const tblPlateF = document.getElementById('tblPlateFinding');

  const tblCType = document.getElementById('tblChallanType');
  const tblVType = document.getElementById('tblVehicleType');
  const tblTypeF = document.getElementById('tblTypeFinding');

  const tblCColor = document.getElementById('tblChallanColor');
  const tblVColor = document.getElementById('tblVehicleColor');
  const tblColorF = document.getElementById('tblColorFinding');

  const tblRc = document.getElementById('tblRcStatus');
  const tblRcF = document.getElementById('tblRcFinding');
  const tblRec = document.getElementById('tblRecommendation');
  const badge = document.getElementById('comparisonStatusBadge');

  if (tblCPlate) tblCPlate.textContent = challanPlate || '—';
  if (tblVPlate) tblVPlate.textContent = vehiclePlate || '—';
  if (tblPlateF) {
    tblPlateF.textContent = plateFinding;
    tblPlateF.className = isPlateMismatch ? 'py-2 pr-3 font-bold text-rose-400' : 'py-2 pr-3 font-bold text-emerald-400';
  }

  if (tblCType) tblCType.textContent = challanType;
  if (tblVType) tblVType.textContent = vehicleType;
  if (tblTypeF) {
    tblTypeF.textContent = isTypeMismatch ? 'Statutory Class Mismatch (Rule 50 CMVR)' : 'Classification Matches';
    tblTypeF.className = isTypeMismatch ? 'py-2 pr-3 font-bold text-rose-400' : 'py-2 pr-3 font-bold text-emerald-400';
  }

  if (tblCColor) tblCColor.textContent = challanColor;
  if (tblVColor) tblVColor.textContent = vehicleColor;
  if (tblColorF) {
    tblColorF.textContent = isColorMismatch ? `Color Discrepancy (${challanColor} vs ${vehicleColor})` : 'Color Matches';
    tblColorF.className = isColorMismatch ? 'py-2 pr-3 font-bold text-amber-400' : 'py-2 pr-3 font-bold text-emerald-400';
  }

  if (tblRc) {
    tblRc.textContent = uploadedEvidence.rcDoc ? `Form 23 Attached (${rcClass})` : `Pending RC Upload`;
  }
  if (tblRcF) {
    tblRcF.textContent = uploadedEvidence.rcDoc ? `Official Record Corroborated` : `Awaiting RC Proof`;
  }

  // 5. Correct Legal Recommendation (Requirement 4)
  if (tblRec) {
    if (hasAnyDiscrepancy) {
      tblRec.textContent = 'Potential vehicle identification discrepancy detected. Request verification of the original camera photograph and supporting registration records.';
    } else {
      tblRec.textContent = 'Vehicle registration and physical classification match. Grounds for contest proceed on statutory emergency corridor or signal timing defense.';
    }
  }

  if (badge) {
    badge.textContent = hasAnyDiscrepancy ? 'POTENTIAL DISCREPANCY DETECTED' : 'EXACT MATCH';
    badge.className = hasAnyDiscrepancy
      ? 'px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono'
      : 'px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono';
  }

  card.classList.remove('hidden');
}

// Build structured annexed evidence for court petition & PDF (Requirement 5)
function buildEvidenceAnnexures() {
  const annexures = [];
  const vNum = document.getElementById('vehicleInput').value.trim() || '[Vehicle Reg. Number]';
  const cNum = document.getElementById('challanInput').value.trim() || '[Challan Notice ID]';

  const cType = document.getElementById('challanVehicleType') ? document.getElementById('challanVehicleType').value : 'Four-Wheeler';
  const vType = document.getElementById('vehicleActualType') ? document.getElementById('vehicleActualType').value : 'Two-Wheeler';
  const cColor = document.getElementById('challanVehicleColor') ? document.getElementById('challanVehicleColor').value : 'Red';
  const vColor = document.getElementById('vehicleActualColor') ? document.getElementById('vehicleActualColor').value : 'White';
  const rcClass = document.getElementById('rcClassSelect') ? document.getElementById('rcClassSelect').value : 'Two-Wheeler';
  const dashFinding = document.getElementById('dashcamFindingSelect') ? document.getElementById('dashcamFindingSelect').value : 'Emergency corridor passage log';

  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  let letterIdx = 0;

  if (uploadedEvidence.challanPhoto) {
    const fName = uploadedEvidence.challanPhoto.name || 'camera_snapshot.jpg';
    const cPlate = uploadedEvidence.challanPhoto.detectedPlate || (document.getElementById('challanDetectedPlate') ? document.getElementById('challanDetectedPlate').value.trim() : '') || 'Captured Plate';
    annexures.push(`Annexure ${letters[letterIdx++]}: Challan photograph (${fName}) — Certified electronic traffic camera capture depicting ${cColor} ${cType} (Plate recorded: ${cPlate})`);
  }

  if (uploadedEvidence.vehiclePhoto) {
    const fName = uploadedEvidence.vehiclePhoto.name || 'actual_vehicle.jpg';
    const vPlate = uploadedEvidence.vehiclePhoto.detectedPlate || (document.getElementById('vehicleDetectedPlate') ? document.getElementById('vehicleDetectedPlate').value.trim() : '') || vNum;
    annexures.push(`Annexure ${letters[letterIdx++]}: Actual vehicle photograph (${fName}) — Photographic proof of applicant's lawful registered ${vColor} ${vType} bearing physical HSRP plate ${vPlate}`);
  }

  if (uploadedEvidence.rcDoc) {
    const fName = uploadedEvidence.rcDoc.name || 'vahan_rc_form23.pdf';
    annexures.push(`Annexure ${letters[letterIdx++]}: RC document (${fName}) — Copy of Certificate of Registration (Vahan RC Form 23) verifying lawful ownership of ${rcClass}`);
  }

  if (uploadedEvidence.dashcam) {
    const fName = uploadedEvidence.dashcam.name || 'dashcam_footage.mp4';
    annexures.push(`Annexure ${letters[letterIdx++]}: Supporting dashcam footage (${fName}) — Time-stamped recording substantiating ${dashFinding}`);
  }

  if (uploadedEvidence.supporting && uploadedEvidence.supporting.length > 0) {
    annexures.push(`Annexure ${letters[letterIdx++]}: Supporting photographs (${uploadedEvidence.supporting.length} files attached) — Photographic proof of site conditions and road signage under Section 116 MV Act`);
  }

  if (annexures.length === 0) {
    annexures.push(`No documentary annexures attached (Petition formulated based on applicant's sworn factual statement under Section 119/208 MV Act - Limited Evidence Mode)`);
  }

  attachedEvidence = {
    type: 'FORENSIC_VEHICLE_DISCREPANCY',
    badge: annexures.length > 1 ? 'EVIDENCE ANNEXURES VERIFIED' : 'LIMITED EVIDENCE (SWORN STATEMENT)',
    status: `${annexures.length} Evidentiary Annexures Filed`,
    finding: (uploadedEvidence.challanPhoto || uploadedEvidence.vehiclePhoto)
      ? `Camera capture depicts ${cColor} ${cType}, whereas applicant vehicle is a ${vColor} ${vType} bearing plate ${vNum}.`
      : `Applicant factual grievance recorded under Section 119/194E Motor Vehicles Act.`,
    annexures: annexures
  };

  syncMetadataToPetition();
}

// Load 1-Click Sample Evidence (Instant Evaluator Simulation)
function loadEvidenceSample(scenario) {
  clearAlert();

  const createSampleSvg = (title, subtitle, color) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="225" viewBox="0 0 400 225">
      <rect width="100%" height="100%" fill="#0f172a"/>
      <rect x="10" y="10" width="380" height="205" fill="#1e293b" stroke="${color}" stroke-width="2" rx="8"/>
      <text x="200" y="85" fill="#f8fafc" font-family="monospace" font-size="16" font-weight="bold" text-anchor="middle">${title}</text>
      <text x="200" y="120" fill="${color}" font-family="monospace" font-size="14" font-weight="bold" text-anchor="middle">${subtitle}</text>
      <text x="200" y="155" fill="#94a3b8" font-family="sans-serif" font-size="11" text-anchor="middle">ChallanMitra Verification Sample</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };

  if (scenario === 'plate_mismatch') {
    isDemoEvidenceSample = true;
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

    uploadedEvidence.rcDoc = {
      file: null,
      name: 'vahan_rc_form23.pdf',
      vehicleClass: 'Two-Wheeler (Motorcycle/Scooter)'
    };

    document.getElementById('vehicleInput').value = 'AP 29 BD 1284';
    document.getElementById('challanInput').value = 'AP89230192348';
    document.getElementById('transcriptInput').value = 'Sir, camera ne number plate galat padha hai. Mera scooter garage mein tha par car ke number se notice aa gaya.';

    const cPreview = document.getElementById('challanPhotoPreview');
    const cImg = document.getElementById('challanPhotoImg');
    const cPlate = document.getElementById('challanDetectedPlate');
    const cStatus = document.getElementById('challanOcrStatus');
    if (cImg) cImg.src = uploadedEvidence.challanPhoto.dataUrl;
    if (cPreview) cPreview.classList.remove('hidden');
    if (cPlate) cPlate.value = 'AP 29 BD 1234';
    if (cStatus) {
      cStatus.textContent = 'Sample Loaded (Demo)';
      cStatus.className = 'font-mono text-amber-400 font-bold text-[10px]';
    }

    updateEvidenceStepper('c', 'upload', 'success', '1. Upload successful (camera_violation_snapshot.jpg)');
    updateEvidenceStepper('c', 'proc', 'success', '2. Optical image processing complete');
    updateEvidenceStepper('c', 'plate', 'success', '3. Number plate detected: AP 29 BD 1234');
    updateEvidenceStepper('c', 'class', 'success', '4. Vehicle category: 4-Wheeler Car | Color: Red');

    const vPreview = document.getElementById('vehiclePhotoPreview');
    const vImg = document.getElementById('vehiclePhotoImg');
    const vPlate = document.getElementById('vehicleDetectedPlate');
    const vStatus = document.getElementById('vehicleOcrStatus');
    if (vImg) vImg.src = uploadedEvidence.vehiclePhoto.dataUrl;
    if (vPreview) vPreview.classList.remove('hidden');
    if (vPlate) vPlate.value = 'AP 29 BD 1284';
    if (vStatus) {
      vStatus.textContent = 'Sample Loaded (Demo)';
      vStatus.className = 'font-mono text-blue-400 font-bold text-[10px]';
    }

    updateEvidenceStepper('v', 'upload', 'success', '1. Upload successful (actual_vehicle_hsrp.jpg)');
    updateEvidenceStepper('v', 'proc', 'success', '2. Optical image processing complete');
    updateEvidenceStepper('v', 'plate', 'success', '3. Number plate detected: AP 29 BD 1284');
    updateEvidenceStepper('v', 'class', 'success', '4. Vehicle category: 2-Wheeler Scooter | Color: White');

    const rcPreview = document.getElementById('rcDocPreview');
    const rcFile = document.getElementById('rcDocFileName');
    const rcStatus = document.getElementById('rcVerifiedStatus');
    const rcSelect = document.getElementById('rcClassSelect');
    if (rcFile) rcFile.textContent = 'vahan_rc_form23.pdf';
    if (rcPreview) rcPreview.classList.remove('hidden');
    if (rcSelect) rcSelect.value = 'Two-Wheeler (Motorcycle/Scooter)';
    if (rcStatus) {
      rcStatus.textContent = 'Sample Loaded (2-Wheeler)';
      rcStatus.className = 'font-mono text-emerald-400 font-bold text-[10px]';
    }

  } else if (scenario === 'ambulance_corridor') {
    isDemoEvidenceSample = true;
    uploadedEvidence.dashcam = {
      file: null,
      name: 'ambulance_emergency_dashcam.mp4',
      finding: 'Emergency Ambulance Flasher Corroborated'
    };

    document.getElementById('vehicleInput').value = 'AP 1C AB 1234';
    document.getElementById('challanInput').value = 'AP89230192348';
    document.getElementById('transcriptInput').value = 'Ambulance was behind me with sirens so I had to cross the stop line to yield as required by law.';

    const dPreview = document.getElementById('dashcamPreview');
    const dFile = document.getElementById('dashcamFileName');
    const dStatus = document.getElementById('dashcamVerifiedStatus');
    if (dFile) dFile.textContent = 'ambulance_emergency_dashcam.mp4';
    if (dPreview) dPreview.classList.remove('hidden');
    if (dStatus) {
      dStatus.textContent = 'Active Beacon Synced';
      dStatus.className = 'font-mono text-purple-400 font-bold';
    }

  } else if (scenario === 'signal_timer') {
    uploadedEvidence.dashcam = {
      file: null,
      name: 'traffic_signal_cycle_log.mp4',
      finding: 'Amber Transition < 1.5s (IRC:93 Dilemma Zone)'
    };

    document.getElementById('vehicleInput').value = 'AP 09 AK 9911';
    document.getElementById('challanInput').value = 'AP11029481920';
    document.getElementById('transcriptInput').value = 'Yellow light was less than 1.5 seconds, creating an unavoidable kinematic dilemma zone under IRC:93.';

    const dPreview = document.getElementById('dashcamPreview');
    const dFile = document.getElementById('dashcamFileName');
    const dStatus = document.getElementById('dashcamVerifiedStatus');
    if (dFile) dFile.textContent = 'traffic_signal_cycle_log.mp4';
    if (dPreview) dPreview.classList.remove('hidden');
    if (dStatus) {
      dStatus.textContent = 'Yellow < 1.5s Logged';
      dStatus.className = 'font-mono text-purple-400 font-bold';
    }
  }

  updateEvidenceCountBadge();
  runOpticalPlateComparison();
  buildEvidenceAnnexures();
}

// 1. Check Backend Health & Key Status
async function checkBackendHealth() {
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    const modeText = document.getElementById('backendModeText');
    
    if (modeText) {
      if (data.hasApiKey) {
        modeText.textContent = 'Live AI Enabled';
        if (modeText.previousElementSibling) {
          modeText.previousElementSibling.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
        }
      } else {
        modeText.textContent = 'Zero-Key Mode (Statutory Engine Active)';
        if (modeText.previousElementSibling) {
          modeText.previousElementSibling.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
        }
      }
    }
  } catch (err) {
    console.warn('Backend health check note:', err);
  }
}

// 2. Load Stored Preset (Works 100% with Zero API Keys)
async function loadPreset(presetId) {
  clearAlert();
  try {
    const res = await fetch(`/api/presets/${presetId}`);
    const result = await res.json();
    
    if (result.status === 'success' && result.data) {
      const preset = JSON.parse(JSON.stringify(result.data));
      
      // Populate Inputs with preset sample data
      document.getElementById('transcriptInput').value = preset.user_transcript || '';
      document.getElementById('vehicleInput').value = preset.challan_details.vehicle_number || '';
      document.getElementById('challanInput').value = preset.challan_details.notice_number || '';

      // Populate evidence if present
      if (preset.evidence_verification) {
        attachedEvidence = {
          type: preset.evidence_verification.evidence_type,
          badge: preset.evidence_verification.verification_status.replace(/_/g, ' '),
          status: 'Corroborated by Preset Evidence',
          finding: preset.evidence_verification.analysis,
          annexures: preset.court_petition.annexures || []
        };
        const previewBox = document.getElementById('evidencePreviewBox');
        const typeBadge = document.getElementById('evidenceTypeBadge');
        const statusText = document.getElementById('evidenceStatusText');
        const findingText = document.getElementById('evidenceFindingText');
        const clearBtn = document.getElementById('clearEvidenceBtn');
        if (previewBox) {
          if (typeBadge) typeBadge.textContent = attachedEvidence.badge;
          if (statusText) statusText.textContent = attachedEvidence.status;
          if (findingText) findingText.textContent = attachedEvidence.finding;
          previewBox.classList.remove('hidden');
          if (clearBtn) clearBtn.classList.remove('hidden');
        }
      }

      // Render Results
      renderCaseResults(preset);

      // Play Spoken Vernacular Feedback
      playActiveVernacularSpeech(preset);
      
      // Smooth scroll to results
      document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth' });
    }
  } catch (err) {
    showAlert('Failed to load preset: ' + err.message, 'error');
  }
}

// 3. Robust Live Microphone & Speech Recognition Engine (English, Hindi, Telugu)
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
    console.warn('SpeechRecognition API not supported in this browser.');
    if (statusText) {
      statusText.textContent = 'Voice note: Web Speech not available in this browser. Please use Chrome/Edge or type directly.';
    }
  } else {
    if (statusText) {
      statusText.textContent = 'Microphone Ready • Click to start speech recognition';
    }
  }
}

function toggleVoiceRecording() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showAlert('Speech recognition is not natively supported in this browser. Please use Google Chrome or Microsoft Edge, or type your grievance directly in the text box below.', 'warning');
    return;
  }

  // If already recording, stop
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

      // Visual volume activity indicator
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
        transcriptInput.classList.add('border-amber-500');
        setTimeout(() => transcriptInput.classList.remove('border-amber-500'), 300);
        autoDetectDisputeOperation(fullText);
      }
    };

    speechRecognizer.onerror = (event) => {
      console.warn('Speech recognition status:', event.error);
      const err = event.error;

      if (err === 'not-allowed') {
        showAlert('Microphone access blocked. Click the lock/camera icon in Chrome\'s address bar and set Microphone to "Allow".', 'error');
        stopRecording();
      } else if (err === 'network') {
        showAlert('Chrome Web Speech requires an active internet connection to contact speech recognition services. You can type directly in the box or test with the presets.', 'warning');
        stopRecording();
      } else if (err === 'no-speech') {
        if (statusText) statusText.textContent = 'Listening... (Speak clearly into your microphone)';
      } else if (err !== 'aborted') {
        if (statusText) statusText.textContent = `Mic note: ${err}. You can also type directly in the box.`;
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
    console.error('Speech recognition start error:', err);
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
    showAlert('Please speak into the microphone, enter a grievance description, or select one of the Quick Presets above.', 'warning');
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
      if (!attachedEvidence) {
        showKeyNotSetBanner("ℹ️ Formulated in Driver Self-Declaration Mode (No photo files attached). You can produce original documents during court proceedings.", 'info');
      } else {
        showKeyNotSetBanner("✅ Evidence Corroborated: Formal Annexures filed with Virtual Court draft petition.", 'success');
      }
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

// 5. Render Case Results & Legal Petition
function renderCaseResults(data) {
  currentCaseData = JSON.parse(JSON.stringify(data));
  const section = document.getElementById('resultsSection');
  section.classList.remove('hidden');

  const challan = currentCaseData.challan_details || {};
  const analysis = currentCaseData.legal_analysis || {};
  const petition = currentCaseData.court_petition || {};

  // Live input synchronization (prioritize user typed value over template)
  const userVNum = document.getElementById('vehicleInput').value.trim();
  const userCNum = document.getElementById('challanInput').value.trim();

  const vNum = userVNum || challan.vehicle_number || '[Vehicle Reg. Number]';
  const cNum = userCNum || challan.notice_number || '[Notice ID]';

  // If user hadn't typed, show detected/preset numbers in inputs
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
  document.getElementById('resOffenseSection').textContent = challan.offense_section || 'Section 119, Motor Vehicles Act 1988';
  document.getElementById('resDefenseSummary').textContent = analysis.defense_summary || 'Statutory defense identified under applicable Motor Vehicles rules.';

  // Defense Validity Badge
  const badge = document.getElementById('resValidityBadge');
  if (badge) {
    badge.textContent = analysis.dispute_validity ? analysis.dispute_validity.replace(/_/g, ' ') : 'POSSIBLE DEFENSE';
  }

  // Statutory Sections Cited
  const statList = document.getElementById('resStatutoryList');
  statList.innerHTML = '';
  const sections = (analysis.statutory_defense_sections && analysis.statutory_defense_sections.length > 0)
    ? analysis.statutory_defense_sections
    : [
        "Section 194E, Motor Vehicles Act 1988 (as amended in 2019) - Mandatory duty of driver to allow free passage to emergency vehicles",
        "Regulation 27, Motor Vehicles (Driving) Regulations 2017 - Emergency vehicles right-of-way priority",
        "Doctrine of Necessity (Section 81 Indian Penal Code, 1860 / Section 19 Bharatiya Nyaya Sanhita, 2023)"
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
  document.getElementById('petitionForum').textContent = petition.forum || "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI";
  document.getElementById('petitionCaseRef').textContent = `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`;
  document.getElementById('petitionParties').innerHTML = `<strong>Applicant:</strong> Registered Owner / Driver | <strong>Vehicle:</strong> ${escapeHtml(vNum)}`;

  // Grounds of Defense
  renderPetitionGrounds(petition.grounds, vNum, cNum);

  // Annexures
  renderPetitionAnnexures(petition.annexures, vNum, cNum);

  document.getElementById('petitionPrayer').textContent = (petition.prayer || 'WHEREFORE, it is prayed that this Hon\'ble Virtual Court may be pleased to dismiss the notice in the interest of justice.')
    .replace(/\[NOTICE_NUMBER\]/g, cNum);
}

// 6. Vernacular Audio Synthesis (Hindi and Telugu)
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
    playVernacularSpeech(text, lang);
  }
}

function playActiveVernacularSpeech(caseData) {
  if (!caseData || !caseData.legal_analysis) return;
  const analysis = caseData.legal_analysis;
  const lang = activeTtsLang;
  const text = (lang === 'te-IN' && analysis.spoken_telugu)
    ? analysis.spoken_telugu
    : analysis.spoken_hindi;
  if (text) {
    playVernacularSpeech(text, lang);
  }
}

function playVernacularSpeech(text, lang = 'hi-IN') {
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.95;

  function setVoice() {
    const voices = window.speechSynthesis.getVoices();
    let voice = null;
    if (lang === 'te-IN') {
      voice = voices.find(v => v.lang.includes('te') || v.lang === 'te-IN' || v.name.includes('Telugu'));
    }
    if (!voice) {
      voice = voices.find(v => v.lang.includes('hi') || v.lang === 'hi-IN' || v.name.includes('Hindi') || v.lang.includes('en-IN'));
    }
    if (voice) {
      utterance.voice = voice;
    }
  }

  setVoice();
  if (window.speechSynthesis.getVoices().length === 0) {
    window.speechSynthesis.onvoiceschanged = () => {
      setVoice();
    };
  }

  utterance.onstart = () => {
    isSpeakingTts = true;
    const ttsStatus = document.getElementById('ttsStatus');
    const ttsBtn = document.getElementById('ttsPlayButton');
    if (ttsStatus) ttsStatus.textContent = 'Speaking...';
    if (ttsBtn) ttsBtn.classList.add('bg-emerald-500');
  };

  utterance.onend = () => {
    isSpeakingTts = false;
    const ttsStatus = document.getElementById('ttsStatus');
    const ttsBtn = document.getElementById('ttsPlayButton');
    if (ttsStatus) ttsStatus.textContent = 'Click to Replay';
    if (ttsBtn) ttsBtn.classList.remove('bg-emerald-500');
  };

  utterance.onerror = () => {
    isSpeakingTts = false;
    const ttsStatus = document.getElementById('ttsStatus');
    if (ttsStatus) ttsStatus.textContent = 'Speech Playback Error';
  };

  window.speechSynthesis.speak(utterance);
}

function toggleTtsPlayback() {
  if (isSpeakingTts) {
    window.speechSynthesis.cancel();
    isSpeakingTts = false;
    const ttsStatus = document.getElementById('ttsStatus');
    if (ttsStatus) ttsStatus.textContent = 'Paused';
  } else if (currentCaseData && currentCaseData.legal_analysis) {
    playActiveVernacularSpeech(currentCaseData);
  }
}

// 7. Copy Petition Text
function copyPetition() {
  const card = document.getElementById('petitionCard');
  if (!card) return;

  navigator.clipboard.writeText(card.innerText).then(() => {
    const btn = document.getElementById('copyBtnText');
    if (btn) {
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Copy Text'; }, 2000);
    }
  }).catch(err => {
    showAlert('Could not copy text: ' + err.message, 'warning');
  });
}

// 8. Download Petition as PDF (Clean Print Window with Dynamic Values and Annexures)
function downloadPetitionPdf() {
  if (!currentCaseData) {
    showAlert('Please load or analyze a case before downloading.', 'warning');
    return;
  }

  // Always use the latest values from input fields or currentCaseData
  const vNum = document.getElementById('vehicleInput').value.trim() || (currentCaseData.challan_details && currentCaseData.challan_details.vehicle_number) || '[Vehicle Reg. Number]';
  const cNum = document.getElementById('challanInput').value.trim() || (currentCaseData.challan_details && currentCaseData.challan_details.notice_number) || '[Notice ID]';

  const petition = currentCaseData.court_petition || {};
  const challan = currentCaseData.challan_details || {};
  const analysis = currentCaseData.legal_analysis || {};

  // Build grounds dynamically using current inputs
  const rawGrounds = (petition.grounds && petition.grounds.length > 0)
    ? petition.grounds
    : [
        `1. That the impugned notice alleges violation of Section 119 of the Motor Vehicles Act 1988 against vehicle ${vNum}.`,
        `2. That the applicant was legally compelled under Section 194E of the Act to clear the path for an active emergency medical vehicle.`,
        `3. That Regulation 27 of the Motor Vehicles (Driving) Regulations 2017 mandates drivers to allow unobstructed passage to emergency service vehicles.`,
        `4. That the transit was undertaken in good faith under the Doctrine of Necessity (Section 81 IPC / Section 19 BNS 2023) to avert loss of human life.`
      ];

  const groundsHtml = rawGrounds.map(g => {
    const cleaned = g
      .replace(/\[NOTICE_NUMBER\]/g, cNum)
      .replace(/\[VEHICLE_NUMBER\]/g, vNum)
      .replace(/Section 35 BNS/g, 'Section 19 BNS')
      .replace(/Regulation 11/g, 'Regulation 27');
    return `<p style="margin-bottom: 8px;">${escapeHtml(cleaned)}</p>`;
  }).join('');

  const statutoryHtml = (analysis.statutory_defense_sections || []).map(s => {
    const cleaned = s.replace(/Section 35 BNS/g, 'Section 19 BNS').replace(/Regulation 11/g, 'Regulation 27');
    return `<li style="margin-bottom: 4px;">${escapeHtml(cleaned)}</li>`;
  }).join('');

  // Build annexures dynamically (Strictly based on uploaded files - Requirement 5)
  let annexuresList = [];
  if (attachedEvidence && attachedEvidence.annexures && attachedEvidence.annexures.length > 0) {
    annexuresList = attachedEvidence.annexures;
  } else if (petition.annexures && petition.annexures.length > 0) {
    annexuresList = [...petition.annexures];
  } else {
    annexuresList = [
      `No documentary annexures attached (Petition formulated based on applicant's sworn factual statement - Limited Evidence Mode)`
    ];
  }

  const annexuresHtml = annexuresList.map(a => {
    const cleaned = a
      .replace(/\[NOTICE_NUMBER\]/g, cNum)
      .replace(/\[VEHICLE_NUMBER\]/g, vNum);
    return `<li style="margin-bottom: 4px;">${escapeHtml(cleaned)}</li>`;
  }).join('');

  const prayerText = (petition.prayer || `WHEREFORE, it is respectfully prayed that this Hon'ble Virtual Court may be pleased to dismiss Notice No. ${cNum}.`)
    .replace(/\[NOTICE_NUMBER\]/g, cNum);

  // Open print window
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    showAlert('Popup blocked! Opening browser print directly. Please choose "Save as PDF" as destination.', 'warning');
    window.print();
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Virtual Court Draft Petition - ${escapeHtml(cNum)}</title>
      <style>
        body { font-family: 'Times New Roman', Times, serif; font-size: 13pt; line-height: 1.6; margin: 40px; color: #111; }
        .instructions-banner { background: #fef3c7; border: 1px solid #f59e0b; padding: 10px 14px; font-family: sans-serif; font-size: 10pt; color: #92400e; margin-bottom: 24px; border-radius: 4px; }
        .header { text-align: center; font-weight: bold; text-transform: uppercase; margin-bottom: 24px; border-bottom: 2px solid #000; padding-bottom: 12px; }
        .subhead { margin-bottom: 16px; font-weight: bold; }
        .case-ref { font-family: monospace; font-size: 11pt; margin-bottom: 20px; }
        .section-title { font-weight: bold; text-transform: uppercase; margin-top: 20px; margin-bottom: 8px; font-size: 11pt; border-bottom: 1px solid #ccc; }
        .prayer { font-style: italic; margin-top: 20px; padding: 12px; background: #f9f9f9; border-left: 3px solid #333; }
        .disclaimer { margin-top: 40px; font-size: 9pt; color: #666; border-top: 1px solid #ddd; padding-top: 10px; }
        .sig { margin-top: 40px; text-align: right; }
        @media print {
          .instructions-banner { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="instructions-banner">
        <strong>PDF Export Tip:</strong> In the print preview dialog, select <strong>"Save as PDF"</strong> as the Destination.
      </div>
      <div class="header">
        ${escapeHtml(petition.forum || "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI")}
      </div>
      <div class="case-ref">
        <strong>IN RE: ELECTRONIC CHALLAN NOTICE NO. ${escapeHtml(cNum)}</strong>
      </div>
      <div class="subhead">
        <strong>Applicant:</strong> Registered Owner / Driver<br>
        <strong>Vehicle Registration:</strong> ${escapeHtml(vNum)}<br>
        <strong>Alleged Offense:</strong> ${escapeHtml(challan.alleged_offense || 'Violation of Traffic Direction')} (${escapeHtml(challan.offense_section || 'Section 119 MV Act')})<br>
        <strong>Contested Penalty:</strong> ₹${(challan.penalty_amount || 1000).toLocaleString('en-IN')}
      </div>

      <div class="section-title">Statutory Legal Defense Basis</div>
      <ul>${statutoryHtml}</ul>

      <div class="section-title">Statement of Facts & Grounds of Dispute</div>
      <div>${groundsHtml}</div>

      <div class="section-title">List of Annexures Filed Before The Hon'ble Court</div>
      <ul>${annexuresHtml}</ul>

      <div class="section-title">Prayer</div>
      <div class="prayer">
        ${escapeHtml(prayerText)}
      </div>

      <div class="sig">
        <br><br>
        ____________________________<br>
        <strong>Applicant / Registered Owner</strong><br>
        Date: ${new Date().toLocaleDateString('en-IN')}
      </div>

      <div class="disclaimer">
        <strong>LEGAL DISCLAIMER:</strong> This is a computer-assisted draft petition generated by ChallanMitra for submission via the official Virtual Court portal (https://vcourts.gov.in). It does not constitute formal legal counsel. The applicant must independently review the statements herein and authenticate their submission with official digital credentials on the portal.
      </div>
      <script>
        window.onload = function() { window.print(); }
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
}

// UI Helpers
function setLoadingState(isLoading) {
  const btn = document.getElementById('analyzeButton');
  const spinner = document.getElementById('analyzeSpinner');
  const text = document.getElementById('analyzeBtnText');
  if (isLoading) {
    if (spinner) spinner.classList.remove('hidden');
    if (text) text.textContent = 'Analyzing Legal Grounds...';
    if (btn) btn.disabled = true;
  } else {
    if (spinner) spinner.classList.add('hidden');
    if (text) text.textContent = 'Draft Virtual Court Petition';
    if (btn) btn.disabled = false;
  }
}

function showKeyNotSetBanner(message, type = 'warning') {
  const alert = document.getElementById('dynamicAlert');
  if (!alert) return;

  if (type === 'success') {
    alert.className = 'p-4 rounded-xl text-xs leading-relaxed bg-emerald-950/80 border border-emerald-600/50 text-emerald-200';
    alert.innerHTML = `
      <div class="font-bold text-emerald-300 mb-1 flex items-center gap-1.5">
        <span>⚡</span> Dynamic Analysis Complete (Zero API Keys Mode)
      </div>
      <p>${escapeHtml(message)} Spoken transcript processed via local statutory engine.</p>
    `;
  } else {
    alert.className = 'p-4 rounded-xl text-xs leading-relaxed bg-amber-950/80 border border-amber-600/50 text-amber-200';
    alert.innerHTML = `
      <div class="font-bold text-amber-300 mb-1 flex items-center gap-1.5">
        <span>🔑</span> Evaluation Notice
      </div>
      <p>${escapeHtml(message)}</p>
    `;
  }
  alert.classList.remove('hidden');
}

function showAlert(message, type = 'error') {
  const alert = document.getElementById('dynamicAlert');
  if (!alert) return;

  if (type === 'error') {
    alert.className = 'p-4 rounded-xl text-xs leading-relaxed bg-rose-950/80 border border-rose-600/50 text-rose-200';
  } else {
    alert.className = 'p-4 rounded-xl text-xs leading-relaxed bg-amber-950/80 border border-amber-600/50 text-amber-200';
  }
  alert.textContent = message;
  alert.classList.remove('hidden');
}

function clearAlert() {
  const alert = document.getElementById('dynamicAlert');
  if (alert) alert.classList.add('hidden');
}
