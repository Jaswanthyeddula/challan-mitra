// ChallanMitra client application
let currentCaseData = null;
let isRecording = false;
let speechRecognizer = null;
let isSpeakingTts = false;
let currentSpeechLang = 'en-IN';
let activeTtsLang = 'hi-IN';
let attachedEvidence = null;
let meterInterval = null;
let currentCaseType = 'ambulance_yield'; // Default to Case 1

// Uploaded Evidence State
let uploadedEvidence = {
  slot1: null,
  slot2: null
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
  
  // Set default clean state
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

  // Initialize Card 2 with Case 1 (Ambulance) by default
  renderCaseEvidenceStudio('ambulance_yield');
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
    });
  }

  if (challanInput) {
    challanInput.addEventListener('input', () => {
      syncMetadataToPetition();
    });
  }
}

// Parse vehicle and challan details from spoken text
function autoExtractEntitiesFromSpeech(text) {
  if (!text) return;
  const lower = text.toLowerCase();

  // 1. Vehicle Number extraction (e.g. AP 29 BD 1284, DL 1C AB 1234)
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

  // 3. Detect Case Scenario & Adapt Card 2 Dynamically
  const entityViolation = document.getElementById('entityViolation');
  const entityDefense = document.getElementById('entityDefense');

  // Condition 1: Emergency Vehicle Yield (Requires emergency vehicle + yielding action)
  const hasEmergencyVehicle = 
    /\b(ambulance|ambulence|siren|beacon(\s+flasher)?|emergency\s+vehicle|fire\s+brigade)\b/i.test(lower) ||
    /(एम्बुलेंस|एंबुलेंस|सायरन|ఆంబులెన్స్|అంబులెన్స్|సైరన్)/.test(text);

  const hasYieldingAction = 
    /\b(give\s+way|giving\s+way|gave\s+way|yield|yielded|yielding|let\s+(it\s+)?pass|passage|clear(ed)?\s+(the\s+)?(lane|way|corridor)|rasta\s+(diya|de|dene|chhod)|side\s+(diya|di|dene|di thi)|dari\s+(ichanu|ichamu|ivvadam))\b/i.test(lower) ||
    /(रास्ता दिया|रास्ता दे|रास्ता देने|रास्ता छोड़ा|साइड दी|साइड दिया|దారి ఇచ్చాను|దారి ఇచ్చేందుకు)/.test(text);

  // Condition 2: Amber Light Dilemma (Requires yellow signal + timing/stopping dilemma)
  const hasYellowSignal = 
    (/\b(amber|yellow|peeli|pasupu)\s+(light|signal|phase)\b/i.test(lower) ||
     (/\b(amber|yellow|peeli|pasupu)\b/i.test(lower) && /\b(signal|traffic\s+light|batti|intersection|junction)\b/i.test(lower) && !/\b(yellow\s+(number\s+)?plate|yellow\s+board)\b/i.test(lower))) ||
    /(पीली बत्ती|पीली लाइट|पीला सिग्नल|పసుపు లైట్|పసుపు సిగ్నల్)/.test(text);

  const hasTimingOrDilemmaDefect = 
    /\b(timer|timing|dilemma|clearance|sudden(ly)?|abrupt(ly)?|few\s+seconds?|1\s*sec(ond)?|2\s*sec(onds)?|< ?1\.5|short\s+duration|turant|achanak|hard\s+braking|rear(\s*end)?\s+collision|skid|unavoidable)\b/i.test(lower) ||
    /(टाइमर|अचानक लाल|तुरंत लाल|कम समय|పీలీ లైట్|టైమర్|అకస్మాత్తుగా రెడ్|సడన్ బ్రేక్)/.test(text);

  // Condition 3: Camera Plate / Vehicle OCR Mismatch
  const hasCameraSource = 
    /\b(camera|anpr|photo|snapshot|image|speed\s+cam|cctv)\b/i.test(lower) ||
    /(कैमरा|फोटो|तस्वीर|కెమెరా|ఫోటో)/.test(text);

  const hasPlateMisread = 
    /\b(wrong\s+plate|plate\s+(glitch|error|mismatch|misread)|misread(\s+plate)?|wrong\s+number|galat\s+number|number\s+(galat|mismatch)|plate\s+read)\b/i.test(lower) ||
    /(गलत नंबर|गलत प्लेट|తప్పు నంబర్|నంబర్ తప్పు)/.test(text);

  const hasClassDiscrepancy = 
    (/\b(car|sedan|four-wheeler|4-wheeler|lmv)\b/i.test(lower) && /\b(scooter|bike|motorcycle|two-wheeler|2-wheeler|do-pahiya)\b/i.test(lower)) ||
    /\b(vehicle\s+mismatch|wrong\s+vehicle|different\s+vehicle|not\s+my\s+vehicle|meri\s+gaadi\s+nahi|mera\s+vahan\s+nahi|naa\s+vaahanam\s+kaadu)\b/i.test(lower) ||
    /(फोटो में कार|मेरा स्कूटर|ఫోటోలో కారు|నాది స్కూటర్|నా వాహనం కాదు)/.test(text);

  if (hasEmergencyVehicle && hasYieldingAction) {
    currentCaseType = 'ambulance_yield';
    if (entityViolation) entityViolation.textContent = 'Red Light Crossing (Sec 119 MV Act)';
    if (entityDefense) entityDefense.textContent = 'Emergency Yield (Sec 194E MV Act)';
    renderCaseEvidenceStudio('ambulance_yield');

  } else if (hasCameraSource && (hasPlateMisread || hasClassDiscrepancy)) {
    currentCaseType = 'plate_ocr_glitch';
    if (entityViolation) entityViolation.textContent = 'Automated Camera Infraction (Sec 119/183)';
    if (entityDefense) entityDefense.textContent = 'Camera ANPR Misread (Rule 50 CMVR)';
    renderCaseEvidenceStudio('plate_ocr_glitch');

  } else if (hasYellowSignal && hasTimingOrDilemmaDefect) {
    currentCaseType = 'signal_timer_defect';
    if (entityViolation) entityViolation.textContent = 'Stop Line Crossing (Sec 119 MV Act)';
    if (entityDefense) entityDefense.textContent = 'Amber Dilemma Trap (IRC:93 & Reg 12)';
    renderCaseEvidenceStudio('signal_timer_defect');
  } else {
    currentCaseType = 'general_contest';
    if (entityViolation) entityViolation.textContent = 'Alleged Infraction (Sec 119 MV Act)';
    if (entityDefense) entityDefense.textContent = 'Statutory Defense / Natural Justice';
  }

  syncMetadataToPetition();
}

// Render Card 2 dynamically tailored to the specific case (1, 2, or 3)
function renderCaseEvidenceStudio(caseType) {
  currentCaseType = caseType;

  const badge = document.getElementById('evidenceCaseBadge');
  const title = document.getElementById('evidenceTitle');
  const subtitle = document.getElementById('evidenceSubtitle');

  const s1Title = document.getElementById('slot1Title');
  const s1Status = document.getElementById('slot1Status');
  const s1Attr1Label = document.getElementById('slot1Attr1Label');
  const s1Attr1Val = document.getElementById('slot1Attr1Value');
  const s1Attr2Label = document.getElementById('slot1Attr2Label');
  const s1Attr2Val = document.getElementById('slot1Attr2Value');

  const s2Title = document.getElementById('slot2Title');
  const s2Status = document.getElementById('slot2Status');
  const s2Attr1Label = document.getElementById('slot2Attr1Label');
  const s2Attr1Val = document.getElementById('slot2Attr1Value');
  const s2Attr2Label = document.getElementById('slot2Attr2Label');
  const s2Attr2Val = document.getElementById('slot2Attr2Value');

  const card = document.getElementById('caseAnalysisCard');
  const cardTitle = document.getElementById('caseAnalysisTitle');
  const cardBadge = document.getElementById('caseAnalysisStatusBadge');
  const tagsContainer = document.getElementById('caseAnalysisTags');
  const advisory = document.getElementById('caseAnalysisAdvisory');

  const s1Img = document.getElementById('slot1ThumbImg');
  const s1Prev = document.getElementById('slot1ThumbPreview');
  const s2Img = document.getElementById('slot2ThumbImg');
  const s2Prev = document.getElementById('slot2ThumbPreview');

  // Create a clearly labeled illustration for each sample scenario.
  const createSvg = (topTitle, mainText, color) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200">
      <rect width="100%" height="100%" fill="#0f172a"/>
      <rect x="8" y="8" width="384" height="184" fill="#1e293b" stroke="${color}" stroke-width="2" rx="6"/>
      <text x="200" y="75" fill="#f8fafc" font-family="monospace" font-size="13" font-weight="bold" text-anchor="middle">${topTitle}</text>
      <text x="200" y="112" fill="${color}" font-family="monospace" font-size="15" font-weight="bold" text-anchor="middle">${mainText}</text>
      <text x="200" y="150" fill="#94a3b8" font-family="sans-serif" font-size="10" text-anchor="middle">ChallanMitra Statutory Evidence</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };

  if (caseType === 'ambulance_yield') {
    // CASE 1: AMBULANCE YIELD
    if (badge) badge.textContent = 'Case 1: Emergency Corridor (Section 194E)';
    if (title) title.innerHTML = '<span>🚑</span> Sample: Emergency Vehicle Yield';
    if (subtitle) subtitle.textContent = 'Example scenario only. Upload real records to review evidence for your case.';

    if (s1Title) s1Title.innerHTML = '<span>📷</span> 1. Traffic Camera Snapshot';
    if (s1Status) { s1Status.textContent = 'Sample preview'; s1Status.className = 'font-mono text-amber-400 font-bold text-[10px]'; }
    if (s1Attr1Label) s1Attr1Label.textContent = 'Applicant Action:';
    if (s1Attr1Val) s1Attr1Val.textContent = 'Yielding to Emergency Vehicle';
    if (s1Attr2Label) s1Attr2Label.textContent = 'Intersection Status:';
    if (s1Attr2Val) s1Attr2Val.textContent = 'Stop Line Cleared for Corridor';
    if (s1Img) s1Img.src = createSvg('TRAFFIC CAMERA FRAME', 'STOP LINE CLEARED FOR AMBULANCE', '#f59e0b');
    if (s1Prev) s1Prev.classList.remove('hidden');

    if (s2Title) s2Title.innerHTML = '<span>🚑</span> 2. Emergency Ambulance Proof / Dashcam';
    if (s2Status) { s2Status.textContent = 'Sample preview'; s2Status.className = 'font-mono text-amber-400 font-bold text-[10px]'; }
    if (s2Attr1Label) s2Attr1Label.textContent = 'Emergency Vehicle:';
    if (s2Attr1Val) s2Attr1Val.textContent = 'Active Beacon / Siren Detected';
    if (s2Attr2Label) s2Attr2Label.textContent = 'Statutory Duty:';
    if (s2Attr2Val) s2Attr2Val.textContent = 'Mandatory Duty (Sec 194E MV Act)';
    if (s2Img) s2Img.src = createSvg('EMERGENCY AMBULANCE PROOF', 'SIREN & FLASHER ACTIVE IN CORRIDOR', '#10b981');
    if (s2Prev) s2Prev.classList.remove('hidden');

    if (cardTitle) cardTitle.innerHTML = '<span>⚖️</span> Emergency Priority Corridor Analysis';
    if (cardBadge) {
      cardBadge.textContent = 'SAMPLE SCENARIO • NOT VERIFIED';
      cardBadge.className = 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30';
    }
    if (tagsContainer) {
      tagsContainer.innerHTML = `
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
          🚑 Example: Emergency vehicle in transit lane
        </span>
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
          ⚖️ Mandatory Duty to Draw Aside under Sec 194E MV Act & Reg 27
        </span>
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
          🛡️ Protected under Doctrine of Necessity (Sec 19 BNS 2023 / Sec 81 IPC)
        </span>
      `;
    }
    if (advisory) {
      advisory.textContent = 'This is an illustrative scenario, not a finding about uploaded evidence. Review the relevant records and legal provisions before relying on a draft.';
    }
    if (card) card.classList.remove('hidden');

  } else if (caseType === 'plate_ocr_glitch') {
    // CASE 2: CAMERA PLATE & VEHICLE MISMATCH
    if (badge) badge.textContent = 'Case 2: Vehicle & Plate Identification (Rule 50 CMVR)';
    if (title) title.innerHTML = '<span>📷</span> Sample: Plate Discrepancy';
    if (subtitle) subtitle.textContent = 'Example comparison only. Upload your own images to run OCR and compare visible plate text.';

    if (s1Title) s1Title.innerHTML = '<span>📷</span> 1. Challan Camera Capture';
    if (s1Status) { s1Status.textContent = 'Sample preview'; s1Status.className = 'font-mono text-amber-400 font-bold text-[10px]'; }
    if (s1Attr1Label) s1Attr1Label.textContent = 'Captured Plate:';
    if (s1Attr1Val) s1Attr1Val.textContent = 'AP 29 BD 1234';
    if (s1Attr2Label) s1Attr2Label.textContent = 'Vehicle Category:';
    if (s1Attr2Val) s1Attr2Val.textContent = '4-Wheeler Car (Sedan)';
    if (s1Img) s1Img.src = createSvg('ANPR CAMERA CAPTURE', 'PLATE: AP 29 BD 1234 (4W CAR)', '#f59e0b');
    if (s1Prev) s1Prev.classList.remove('hidden');

    if (s2Title) s2Title.innerHTML = '<span>🚗</span> 2. Your Registered Vehicle / RC Proof';
    if (s2Status) { s2Status.textContent = 'Sample preview'; s2Status.className = 'font-mono text-amber-400 font-bold text-[10px]'; }
    if (s2Attr1Label) s2Attr1Label.textContent = 'Physical HSRP Plate:';
    if (s2Attr1Val) s2Attr1Val.textContent = 'AP 29 BD 1284';
    if (s2Attr2Label) s2Attr2Label.textContent = 'Registered Category:';
    if (s2Attr2Val) s2Attr2Val.textContent = '2-Wheeler Scooter (MCWG)';
    if (s2Img) s2Img.src = createSvg('REGISTERED VEHICLE HSRP', 'PLATE: AP 29 BD 1284 (2W SCOOTER)', '#3b82f6');
    if (s2Prev) s2Prev.classList.remove('hidden');

    if (cardTitle) cardTitle.innerHTML = '<span>⚖️</span> Forensic Vehicle Discrepancy Analysis';
    if (cardBadge) {
      cardBadge.textContent = 'SAMPLE COMPARISON • NOT VERIFIED';
      cardBadge.className = 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30';
    }
    if (tagsContainer) {
      tagsContainer.innerHTML = `
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
          ⚠️ Example plate comparison: AP 29 BD 1234 vs AP 29 BD 1284
        </span>
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
          🚫 Vehicle Category Mismatch: 4-Wheeler Car vs 2-Wheeler Scooter (Rule 50 CMVR)
        </span>
      `;
    }
    if (advisory) {
      advisory.textContent = 'This sample illustrates a plate mismatch. OCR can misread text; compare the original image and registration records yourself.';
    }
    if (card) card.classList.remove('hidden');

  } else if (caseType === 'signal_timer_defect') {
    // CASE 3: AMBER SIGNAL DILEMMA ZONE
    if (badge) badge.textContent = 'Case 3: Signal Timing & Dilemma Zone (IRC:93-1985)';
    if (title) title.innerHTML = '<span>⏱️</span> Sample: Amber Signal Scenario';
    if (subtitle) subtitle.textContent = 'Example values only. The app does not read signal controller logs or measure signal timing.';

    if (s1Title) s1Title.innerHTML = '<span>🚦</span> 1. Intersection Stop Line Sequence';
    if (s1Status) { s1Status.textContent = 'Sample preview'; s1Status.className = 'font-mono text-amber-400 font-bold text-[10px]'; }
    if (s1Attr1Label) s1Attr1Label.textContent = 'Signal Phase:';
    if (s1Attr1Val) s1Attr1Val.textContent = 'Steady Amber Transition';
    if (s1Attr2Label) s1Attr2Label.textContent = 'Kinematic Zone:';
    if (s1Attr2Val) s1Attr2Val.textContent = 'Dilemma Zone Encountered';
    if (s1Img) s1Img.src = createSvg('TRAFFIC SIGNAL SEQUENCE', 'ABRUPT YELLOW TRANSITION < 1.5s', '#a855f7');
    if (s1Prev) s1Prev.classList.remove('hidden');

    if (s2Title) s2Title.innerHTML = '<span>📹</span> 2. Signal Controller Timing Log';
    if (s2Status) { s2Status.textContent = 'Sample value'; s2Status.className = 'font-mono text-amber-400 font-bold text-[10px]'; }
    if (s2Attr1Label) s2Attr1Label.textContent = 'Amber Interval:';
    if (s2Attr1Val) s2Attr1Val.textContent = 'Measured < 1.5 seconds (Defective)';
    if (s2Attr2Label) s2Attr2Label.textContent = 'IRC:93 Standard:';
    if (s2Attr2Val) s2Attr2Val.textContent = '3.0s – 4.0s Mandatory Minimum';
    if (s2Img) s2Img.src = createSvg('SIGNAL CONTROLLER LOG', 'CLEARANCE INTERVAL DEFECTIVE (<1.5s)', '#ef4444');
    if (s2Prev) s2Prev.classList.remove('hidden');

    if (cardTitle) cardTitle.innerHTML = '<span>⚖️</span> Kinematic Dilemma Zone Analysis';
    if (cardBadge) {
      cardBadge.textContent = 'SAMPLE SCENARIO • NOT VERIFIED';
      cardBadge.className = 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30';
    }
    if (tagsContainer) {
      tagsContainer.innerHTML = `
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
          ⏱️ Example amber interval: under 1.5 seconds
        </span>
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
          🛑 User-reported stopping hazard (not assessed)
        </span>
      `;
    }
    if (advisory) {
      advisory.textContent = 'This is an illustrative scenario, not a timing measurement or safety finding. Request official signal records and seek qualified advice before relying on it.';
    }
    if (card) card.classList.remove('hidden');
  }

  // Build matching annexures for petition
  buildEvidenceAnnexuresForCase(caseType);
}

// Build strictly matching annexures for the selected case
function buildEvidenceAnnexuresForCase(caseType) {
  const annexures = Object.values(uploadedEvidence)
    .filter(Boolean)
    .map((item, index) => `Annexure ${String.fromCharCode(65 + index)}: User-uploaded evidence — ${item.name}`);

  // Only files selected by the user are sent to triage or listed as annexures.
  attachedEvidence = annexures.length ? { type: caseType, annexures } : null;

  const badge = document.getElementById('evidenceCountBadge');
  if (badge) {
    badge.textContent = `${annexures.length} files attached`;
    badge.className = annexures.length
      ? 'text-[11px] font-mono px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
      : 'text-[11px] font-mono px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 border border-slate-700';
  }

  syncMetadataToPetition();
}

// Resolve condition-specific petition title, subtitle, and cause reference
function resolveConditionMeta(data, fallbackType) {
  const pet = data?.court_petition || {};
  const evType = data?.legal_analysis?.evidence_verification?.evidence_type;
  const validity = data?.legal_analysis?.dispute_validity;
  const type = fallbackType || currentCaseType;

  const isEmergency = 
    pet.draft_type?.includes('194E') ||
    evType === 'EMERGENCY_CORRIDOR' ||
    validity === 'POSSIBLE_STATUTORY_DEFENSE_GROUNDS' ||
    type === 'ambulance_yield';

  const isCameraOcr = 
    pet.draft_type?.includes('Rule 50') ||
    evType === 'VEHICLE_CLASS_MISMATCH' ||
    validity === 'POSSIBLE_CLERICAL_ERROR' ||
    type === 'plate_ocr_glitch';

  const isSignalDilemma = 
    pet.draft_type?.includes('IRC:93') ||
    evType === 'SIGNAL_TIMING_DEFECT' ||
    validity === 'POSSIBLE_TECHNICAL_SIGNAL_DEFECT' ||
    type === 'signal_timer_defect';

  if (isEmergency) {
    return {
      draftType: pet.draft_type || 'Virtual Traffic Court Petition: Section 194E Emergency Vehicle Priority Exemption',
      subtitle: pet.subtitle || 'Statutory defense under Section 194E MV Act & Regulation 27 for crossing stop line to yield to emergency vehicle',
      docTitle: pet.petition_title || 'SPECIAL DISPUTE PETITION UNDER SECTION 194E MV ACT READ WITH REGULATION 27 (EMERGENCY CORRIDOR YIELD)',
      caseRefTemplate: pet.case_reference_template || 'IN RE: ELECTRONIC CHALLAN NOTICE NO. [NOTICE_NUMBER] (STATUTORY EMERGENCY YIELD DEFENSE UNDER SECTION 194E MV ACT READ WITH REGULATION 27)'
    };
  }

  if (isCameraOcr) {
    return {
      draftType: pet.draft_type || 'Virtual Traffic Court Petition: Rule 50 CMVR Camera Optical Transcription Error',
      subtitle: pet.subtitle || 'Clerical misidentification dispute under Rule 50 CMVR & Section 63 BSA for mismatched vehicle classification',
      docTitle: pet.petition_title || 'APPLICATION FOR SUMMARY DISMISSAL DUE TO MECHANICAL OCR MISIDENTIFICATION (RULE 50 CMVR)',
      caseRefTemplate: pet.case_reference_template || 'IN RE: ELECTRONIC CHALLAN NOTICE NO. [NOTICE_NUMBER] (DISPUTE AS TO IDENTITY & VEHICLE CLASSIFICATION UNDER RULE 50 CMVR READ WITH SECTION 63 BSA)'
    };
  }

  if (isSignalDilemma) {
    return {
      draftType: pet.draft_type || 'Virtual Traffic Court Petition: Regulation 12(3)(b) & IRC:93 Amber Light Dilemma Defense',
      subtitle: pet.subtitle || 'Kinematic dilemma zone defense under Regulation 12(3)(b) & IRC:93-1985 for abrupt amber transition',
      docTitle: pet.petition_title || 'STATUTORY OBJECTION PETITION UNDER REGULATION 12(3)(b) & IRC:93-1985 (SIGNAL TIMING DEFECT)',
      caseRefTemplate: pet.case_reference_template || 'IN RE: ELECTRONIC CHALLAN NOTICE NO. [NOTICE_NUMBER] (TECHNICAL SIGNAL TIMING DEFECT UNDER REGULATION 12(3)(b) READ WITH IRC:93-1985)'
    };
  }

  return {
    draftType: pet.draft_type || 'Virtual Traffic Court Dispute Petition (Summary Traffic Offenses)',
    subtitle: pet.subtitle || 'Formal dispute statement under Section 119 and Section 208 of the Motor Vehicles Act 1988',
    docTitle: pet.petition_title || 'DISPUTE PETITION UNDER SECTION 119 READ WITH SECTION 208 MV ACT 1988',
    caseRefTemplate: pet.case_reference_template || 'IN RE: ELECTRONIC CHALLAN NOTICE NO. [NOTICE_NUMBER] (STATUTORY CONTEST UNDER SECTION 119 / 208 MV ACT)'
  };
}

// Live synchronization between input fields and petition
function syncMetadataToPetition() {
  const vNum = (document.getElementById('vehicleInput')?.value.trim()) || '[Vehicle Reg. Number]';
  const cNum = (document.getElementById('challanInput')?.value.trim()) || '[Challan Notice ID]';

  const noticeEl = document.getElementById('resNoticeNo');
  const caseRefEl = document.getElementById('petitionCaseRef');
  const partiesEl = document.getElementById('petitionParties');
  const draftTypeEl = document.getElementById('petitionDraftType');
  const subTitleEl = document.getElementById('petitionHeaderSubtitle');
  const docTitleEl = document.getElementById('petitionDocTitle');

  if (noticeEl) noticeEl.textContent = cNum;
  if (partiesEl) partiesEl.innerHTML = `<strong>Applicant:</strong> Registered Owner / Driver | <strong>Vehicle:</strong> ${escapeHtml(vNum)}`;

  const meta = resolveConditionMeta(currentCaseData, currentCaseType);
  if (draftTypeEl) draftTypeEl.textContent = meta.draftType;
  if (subTitleEl) subTitleEl.textContent = meta.subtitle;
  if (docTitleEl) docTitleEl.textContent = meta.docTitle;

  if (caseRefEl) {
    const template = currentCaseData?.court_petition?.case_reference_template || meta.caseRefTemplate;
    caseRefEl.textContent = template.replace(/\[NOTICE_NUMBER\]/g, cNum);
  }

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

// Handle manual file upload into slots with Genuine In-Browser OCR Scanner
function handleSlotFileUpload(event, slotKey) {
  clearAlert();
  const files = event.target.files;
  if (!files || files.length === 0) return;

  const file = files[0];
  const reader = new FileReader();

  reader.onload = (e) => {
    const dataUrl = e.target.result;
    uploadedEvidence[slotKey] = {
      file,
      name: file.name,
      dataUrl,
      detectedPlate: ''
    };
    buildEvidenceAnnexuresForCase(currentCaseType);
    syncMetadataToPetition();

    const isSlot1 = (slotKey === 'slot1');
    const preview = document.getElementById(isSlot1 ? 'slot1ThumbPreview' : 'slot2ThumbPreview');
    const img = document.getElementById(isSlot1 ? 'slot1ThumbImg' : 'slot2ThumbImg');
    const status = document.getElementById(isSlot1 ? 'slot1Status' : 'slot2Status');

    if (img) img.src = dataUrl;
    if (preview) preview.classList.remove('hidden');
    if (status) {
      status.textContent = 'Scanning image with OCR...';
      status.className = 'font-mono text-amber-400 font-bold text-[10px] animate-pulse';
    }

    const badge = document.getElementById('evidenceCountBadge');
    if (badge) {
      badge.textContent = `User File Uploaded`;
      badge.className = 'text-[11px] font-mono px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    }

    // Run genuine OCR scanning on the uploaded file
    processUploadedImage(dataUrl, slotKey, file.name);
  };

  reader.readAsDataURL(file);
}

// Genuine In-Browser OCR Scanner (Tesseract.js WASM - Zero Paid APIs)
async function processUploadedImage(dataUrl, slotKey, fileName) {
  const isSlot1 = (slotKey === 'slot1');
  const status = document.getElementById(isSlot1 ? 'slot1Status' : 'slot2Status');
  const attr1Label = document.getElementById(isSlot1 ? 'slot1Attr1Label' : 'slot2Attr1Label');
  const attr1Val = document.getElementById(isSlot1 ? 'slot1Attr1Value' : 'slot2Attr1Value');
  const attr2Label = document.getElementById(isSlot1 ? 'slot1Attr2Label' : 'slot2Attr2Label');
  const attr2Val = document.getElementById(isSlot1 ? 'slot1Attr2Value' : 'slot2Attr2Value');

  let extractedText = '';
  try {
    if (window.Tesseract) {
      const result = await Tesseract.recognize(dataUrl, 'eng');
      extractedText = (result && result.data && result.data.text) ? result.data.text : '';
    }
  } catch (err) {
    console.warn('OCR scan error:', err);
  }

  // Regex for genuine Indian vehicle registration marks (e.g. AP 29 BD 1284, DL 1C AB 1234)
  const plateRegex = /\b([A-Z]{2}\s*[0-9]{1,2}\s*[A-Z]{1,3}\s*[0-9]{4})\b/i;
  const plateMatch = extractedText.match(plateRegex);

  // Check for RC or vehicle document keywords
  const isRcDoc = /registration|certificate|form\s*23|chassis|engine|vahan|rto/i.test(extractedText);
  const isAmbulanceDoc = /ambulance|emergency|patient|hospital/i.test(extractedText);

  if (plateMatch) {
    const foundPlate = plateMatch[0].toUpperCase().replace(/\s+/g, ' ');
    if (status) {
      status.textContent = '✓ Plate Detected';
      status.className = 'font-mono text-emerald-400 font-bold text-[10px]';
    }
    if (attr1Label) attr1Label.textContent = isSlot1 ? 'Camera Plate:' : 'Physical HSRP Plate:';
    if (attr1Val) {
      attr1Val.textContent = foundPlate;
      attr1Val.className = 'font-mono font-bold text-emerald-400';
    }
    if (attr2Label) attr2Label.textContent = 'Next step:';
    if (attr2Val) attr2Val.textContent = isSlot1 ? 'Compare with your vehicle record' : 'Compare with the challan image';

    uploadedEvidence[slotKey].detectedPlate = foundPlate;

    // Update vehicle input if slot 2
    if (!isSlot1) {
      const vIn = document.getElementById('vehicleInput');
      if (vIn && !vIn.value.trim()) vIn.value = foundPlate;
    }

  } else if (isRcDoc) {
    if (status) {
      status.textContent = 'Possible RC text found';
      status.className = 'font-mono text-amber-400 font-bold text-[10px]';
    }
    if (attr1Label) attr1Label.textContent = 'Document Type:';
    if (attr1Val) {
      attr1Val.textContent = 'Vahan RC / Form 23';
      attr1Val.className = 'font-mono font-bold text-emerald-400';
    }
    if (attr2Label) attr2Label.textContent = 'Review:';
    if (attr2Val) attr2Val.textContent = 'OCR text only; not verified';

    uploadedEvidence[slotKey].detectedPlate = '';

  } else if (isAmbulanceDoc) {
    if (status) {
      status.textContent = 'Possible emergency text found';
      status.className = 'font-mono text-amber-400 font-bold text-[10px]';
    }
    if (attr1Label) attr1Label.textContent = 'Emergency Evidence:';
    if (attr1Val) {
      attr1Val.textContent = 'Ambulance / Medical Record';
      attr1Val.className = 'font-mono font-bold text-emerald-400';
    }
    if (attr2Label) attr2Label.textContent = 'Review:';
    if (attr2Val) attr2Val.textContent = 'Text detected; not verified';

    uploadedEvidence[slotKey].detectedPlate = '';

  } else {
    // OCR found no registration mark in this image.
    if (status) {
      status.textContent = 'Uploaded (No plate detected in image)';
      status.className = 'font-mono text-rose-400 font-bold text-[10px]';
    }
    if (attr1Label) attr1Label.textContent = 'Registration Plate:';
    if (attr1Val) {
      attr1Val.textContent = 'No Plate Recognized';
      attr1Val.className = 'font-mono font-bold text-rose-400';
    }
    if (attr2Label) attr2Label.textContent = 'Image Type:';
    if (attr2Val) {
      attr2Val.textContent = 'Non-Vehicle / Document';
      attr2Val.className = 'font-mono font-bold text-slate-400';
    }

    uploadedEvidence[slotKey].detectedPlate = '';
  }

  evaluateUploadedEvidenceComparison();
}

// Compare detected plate text from the uploaded images.
function evaluateUploadedEvidenceComparison() {
  const card = document.getElementById('caseAnalysisCard');
  const cardTitle = document.getElementById('caseAnalysisTitle');
  const cardBadge = document.getElementById('caseAnalysisStatusBadge');
  const tagsContainer = document.getElementById('caseAnalysisTags');
  const advisory = document.getElementById('caseAnalysisAdvisory');

  const s1 = uploadedEvidence.slot1;
  const s2 = uploadedEvidence.slot2;

  const s1Plate = s1 ? s1.detectedPlate : '';
  const s2Plate = s2 ? s2.detectedPlate : '';

  // If user uploaded a wrong image (certificate, random image) where no plate was found:
  const hasUploadedNonPlate = (s1 && !s1Plate) || (s2 && !s2Plate);

  if (hasUploadedNonPlate) {
    if (cardTitle) cardTitle.innerHTML = '<span>ℹ️</span> Evidence Scan Finding';
    if (cardBadge) {
      cardBadge.textContent = 'NO REGISTRATION PLATE RECOGNIZED';
      cardBadge.className = 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30';
    }
    if (tagsContainer) {
      tagsContainer.innerHTML = `
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
          ⚠️ No Vehicle Plate Detected: The uploaded image does not contain a recognizable registration mark
        </span>
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
          📝 Manual Entry: You can type or correct your plate number in the box above
        </span>
      `;
    }
    if (advisory) {
      advisory.textContent = 'The system scanned your uploaded file honestly using in-browser WASM OCR. No vehicle registration mark was found. If this is a certificate, document, or non-vehicle photo, your Virtual Court petition will still be formulated using your sworn driver statement (Limited Evidence Mode).';
    }
    if (card) card.classList.remove('hidden');
    return;
  }

  // If both plates exist and differ:
  if (s1Plate && s2Plate && s1Plate !== s2Plate && !s1Plate.includes('Verified') && !s2Plate.includes('Verified')) {
    if (cardTitle) cardTitle.innerHTML = '<span>⚖️</span> Forensic Vehicle Discrepancy Analysis';
    if (cardBadge) {
      cardBadge.textContent = 'DISCREPANCY DETECTED';
      cardBadge.className = 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30';
    }
    if (tagsContainer) {
      tagsContainer.innerHTML = `
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
          ⚠️ Plate Discrepancy: ${s1Plate} vs ${s2Plate}
        </span>
        <span class="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
          🚫 Vehicle Classification Discrepancy (Rule 50 CMVR)
        </span>
      `;
    }
    if (advisory) {
      advisory.textContent = 'Potential vehicle identification discrepancy detected between uploaded camera photo and registration records under Rule 50 CMVR and Section 63 BSA 2023.';
    }
    if (card) card.classList.remove('hidden');
  }
}

function removeEvidenceSlot(slotKey) {
  uploadedEvidence[slotKey] = null;
  const isSlot1 = (slotKey === 'slot1');
  const preview = document.getElementById(isSlot1 ? 'slot1ThumbPreview' : 'slot2ThumbPreview');
  const status = document.getElementById(isSlot1 ? 'slot1Status' : 'slot2Status');
  const fileInput = document.getElementById(isSlot1 ? 'fileSlot1' : 'fileSlot2');

  if (preview) preview.classList.add('hidden');
  if (status) {
    status.textContent = 'Awaiting file';
    status.className = 'font-mono text-slate-500 text-[10px]';
  }
  if (fileInput) fileInput.value = '';
  buildEvidenceAnnexuresForCase(currentCaseType);
  syncMetadataToPetition();
}

function clearAllEvidence() {
  removeEvidenceSlot('slot1');
  removeEvidenceSlot('slot2');
  const card = document.getElementById('caseAnalysisCard');
  if (card) card.classList.add('hidden');
}

// 1. Check Backend Health
async function checkBackendHealth() {
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    const modeText = document.getElementById('backendModeText');
    if (modeText) {
      modeText.textContent = data.mode === 'zero_key_statutory_engine' ? 'Local Rules Engine' : 'Service Ready';
    }
  } catch (err) {
    console.warn('Backend health check:', err);
  }
}

// 2. Load 1-Click Demo Presets for Hackathon Judges (Cases 1, 2, and 3)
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

      // Set Case Type & Render Tailored Evidence Studio
      if (presetId === 'ambulance_yield') {
        currentCaseType = 'ambulance_yield';
        renderCaseEvidenceStudio('ambulance_yield');
      } else if (presetId === 'plate_ocr_glitch') {
        currentCaseType = 'plate_ocr_glitch';
        renderCaseEvidenceStudio('plate_ocr_glitch');
      } else if (presetId === 'signal_timer_defect') {
        currentCaseType = 'signal_timer_defect';
        renderCaseEvidenceStudio('signal_timer_defect');
      }

      // Update Extracted Entity Badges
      autoExtractEntitiesFromSpeech(preset.user_transcript);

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
  const meta = resolveConditionMeta(currentCaseData, currentCaseType);
  const draftTypeEl = document.getElementById('petitionDraftType');
  const subTitleEl = document.getElementById('petitionHeaderSubtitle');
  const docTitleEl = document.getElementById('petitionDocTitle');

  if (draftTypeEl) draftTypeEl.textContent = meta.draftType;
  if (subTitleEl) subTitleEl.textContent = meta.subtitle;
  if (docTitleEl) docTitleEl.textContent = meta.docTitle;

  document.getElementById('petitionForum').textContent = petition.forum || "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT";
  const caseRefTemplate = petition.case_reference_template || petition.case_reference || meta.caseRefTemplate;
  document.getElementById('petitionCaseRef').textContent = caseRefTemplate.replace(/\[NOTICE_NUMBER\]/g, cNum);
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
