// ChallanMitra Voice-First Driver Copilot Client Application
// Virtual Traffic Court (vcourts.gov.in) Petition Assistant

let currentCaseData = null;
let isRecording = false;
let speechRecognizer = null;
let isSpeakingTts = false;
let currentSpeechLang = 'en-IN';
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
  
  // Ensure all input fields start 100% blank by default (No prebuilt operation on start)
  currentCaseData = null;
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

  // Update currentCaseData and re-render grounds if case is currently loaded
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
    // Dynamically replace placeholders with active inputs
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
        modeText.textContent = 'Zero-Key Mode (Presets Active)';
        if (modeText.previousElementSibling) {
          modeText.previousElementSibling.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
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

      // Render Results
      renderCaseResults(preset);

      // Play Spoken Vernacular Feedback
      if (preset.legal_analysis && preset.legal_analysis.spoken_hindi) {
        playHindiSpeech(preset.legal_analysis.spoken_hindi);
      }
      
      // Smooth scroll to results
      document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth' });
    }
  } catch (err) {
    showAlert('Failed to load preset: ' + err.message, 'error');
  }
}

// 3. Robust Live Microphone & Speech Recognition Engine
function setSpeechLang(lang) {
  currentSpeechLang = lang;
  const enBtn = document.getElementById('langEnBtn');
  const hiBtn = document.getElementById('langHiBtn');
  if (lang === 'en-IN') {
    if (enBtn) enBtn.className = 'px-3 py-1 rounded-md text-xs font-bold bg-amber-500 text-slate-950 transition';
    if (hiBtn) hiBtn.className = 'px-3 py-1 rounded-md text-xs font-semibold bg-slate-800 text-slate-300 hover:text-white transition';
  } else {
    if (enBtn) enBtn.className = 'px-3 py-1 rounded-md text-xs font-semibold bg-slate-800 text-slate-300 hover:text-white transition';
    if (hiBtn) hiBtn.className = 'px-3 py-1 rounded-md text-xs font-bold bg-amber-500 text-slate-950 transition';
  }
  const statusText = document.getElementById('voiceStatusText');
  if (statusText && !isRecording) {
    statusText.textContent = `Language: ${lang === 'en-IN' ? 'Hinglish / English' : 'हिन्दी (Hindi)'} • Tap mic to speak`;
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

      if (btn) {
        btn.classList.add('mic-recording');
      }
      if (ring) ring.classList.remove('hidden');
      if (label) label.textContent = 'Listening...';
      if (statusText) {
        statusText.innerHTML = `<span class="text-emerald-400 font-bold animate-pulse">● Mic Active!</span> Listening in ${currentSpeechLang === 'en-IN' ? 'Hinglish/English' : 'Hindi'}... Speak now.`;
      }

      // Visual volume activity indicator
      if (meterContainer) meterContainer.classList.remove('hidden');
      if (meterInterval) clearInterval(meterInterval);
      meterInterval = setInterval(() => {
        if (!isRecording) return;
        const randomLevel = Math.floor(Math.random() * 45) + 35; // Visual responsive feedback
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

  if (btn) {
    btn.classList.remove('mic-recording');
  }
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
      body: JSON.stringify({ transcript, vehicleNumber, challanNumber })
    });

    const response = await res.json();
    setLoadingState(false);

    if (response.status === 'success' && response.data) {
      renderCaseResults(response.data);
      if (response.source && response.source.includes('local_legal_engine')) {
        showKeyNotSetBanner("Processed using Built-in Statutory Legal Engine (Zero API Keys Mode).", 'success');
      }
      if (response.data.legal_analysis && response.data.legal_analysis.spoken_hindi) {
        playHindiSpeech(response.data.legal_analysis.spoken_hindi);
      }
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

  // Spoken Hindi TTS text
  document.getElementById('resSpokenHindi').textContent = `"${analysis.spoken_hindi || 'Aapka case Virtual Court ke liye analyze ho chuka hai.'}"`;

  // Court Draft Petition
  document.getElementById('petitionForum').textContent = petition.forum || "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI";
  document.getElementById('petitionCaseRef').textContent = `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`;
  document.getElementById('petitionParties').innerHTML = `<strong>Applicant:</strong> Registered Owner / Driver | <strong>Vehicle:</strong> ${escapeHtml(vNum)}`;

  // Grounds of Defense
  renderPetitionGrounds(petition.grounds, vNum, cNum);

  document.getElementById('petitionPrayer').textContent = (petition.prayer || 'WHEREFORE, it is prayed that this Hon\'ble Virtual Court may be pleased to dismiss the notice in the interest of justice.')
    .replace(/\[NOTICE_NUMBER\]/g, cNum);
}

// 6. Text-to-Speech (The App Speaks Back in Vernacular Hindi)
function playHindiSpeech(text) {
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel(); // Stop any active speech

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.95; // Clear driver comprehension rate

  function setVoice() {
    const voices = window.speechSynthesis.getVoices();
    const hindiVoice = voices.find(v => v.lang.includes('hi') || v.lang === 'hi-IN' || v.name.includes('Hindi') || v.lang.includes('en-IN'));
    if (hindiVoice) {
      utterance.voice = hindiVoice;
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
    document.getElementById('ttsStatus').textContent = 'Paused';
  } else if (currentCaseData && currentCaseData.legal_analysis && currentCaseData.legal_analysis.spoken_hindi) {
    playHindiSpeech(currentCaseData.legal_analysis.spoken_hindi);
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

// 8. Download Petition as PDF (Clean Print Window with Dynamic Values)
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
        <span>⚡</span> Live Analysis Complete (Zero API Keys Mode)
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
