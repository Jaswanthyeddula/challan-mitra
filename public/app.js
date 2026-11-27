// ChallanMitra Voice-First Driver Copilot Client Application

let currentCaseData = null;
let isRecording = false;
let speechRecognizer = null;
let isSpeakingTts = false;

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  checkBackendHealth();
  initSpeechRecognition();
  setupDynamicInputListeners();
  
  // Requirement: Ensure all input fields start 100% BLANK by default!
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

// Setup dynamic real-time input listeners (Requirement 4)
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

function syncMetadataToPetition() {
  const vNum = document.getElementById('vehicleInput').value.trim() || 'DL 1C AB 1234';
  const cNum = document.getElementById('challanInput').value.trim() || 'DL89230192348';

  // Update header and petition reference in real time
  const noticeEl = document.getElementById('resNoticeNo');
  const caseRefEl = document.getElementById('petitionCaseRef');
  const partiesEl = document.getElementById('petitionParties');

  if (noticeEl) noticeEl.textContent = cNum;
  if (caseRefEl) caseRefEl.textContent = `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`;
  if (partiesEl) partiesEl.innerHTML = `<strong>Applicant:</strong> Ramesh Kumar (Sample Driver Name) | <strong>Vehicle:</strong> ${vNum}`;
}

// 1. Check Backend Health & Key Status
async function checkBackendHealth() {
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    const modeText = document.getElementById('backendModeText');
    const notice = document.getElementById('apiKeyNotice');
    
    if (data.hasApiKey) {
      modeText.textContent = 'Live AI Enabled';
      modeText.previousElementSibling.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
    } else {
      modeText.textContent = 'Zero-Key Mode (Presets Active)';
      modeText.previousElementSibling.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
    }
  } catch (err) {
    console.warn('Backend health check error:', err);
  }
}

// 2. Load Stored Preset (100% Offline with Zero API Keys)
async function loadPreset(presetId) {
  clearAlert();
  try {
    const res = await fetch(`/api/presets/${presetId}`);
    const result = await res.json();
    
    if (result.status === 'success' && result.data) {
      const preset = result.data;
      
      // Populate Inputs
      document.getElementById('transcriptInput').value = preset.user_transcript;
      document.getElementById('vehicleInput').value = preset.challan_details.vehicle_number;
      document.getElementById('challanInput').value = preset.challan_details.notice_number;

      // Render Results
      renderCaseResults(preset);

      // Play Spoken Vernacular Feedback
      playHindiSpeech(preset.legal_analysis.spoken_hindi);
      
      // Smooth scroll to results
      document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth' });
    }
  } catch (err) {
    showAlert('Failed to load preset: ' + err.message, 'error');
  }
}

// 3. Robust Live Microphone & Speech Recognition Engine
let audioContext = null;
let audioStream = null;
let audioAnalyser = null;
let animFrameId = null;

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
  document.getElementById('voiceStatusText').textContent = `Language: ${lang === 'en-IN' ? 'Hinglish / Indian English' : 'Hindi'}. Click mic to speak.`;
}

function initSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    console.warn('SpeechRecognition API not natively supported.');
    const statusText = document.getElementById('voiceStatusText');
    if (statusText) statusText.textContent = 'Speech recognition not supported in this browser. Please use Chrome or Edge.';
  }
}

async function toggleVoiceRecording() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showAlert('Speech recognition is not supported in this browser. Please use Google Chrome or Microsoft Edge.', 'warning');
    return;
  }

  // If already recording, stop
  if (isRecording) {
    stopRecording();
    return;
  }

  clearAlert();
  const statusText = document.getElementById('voiceStatusText');
  const meterContainer = document.getElementById('audioMeterContainer');
  const levelBar = document.getElementById('audioLevelBar');
  const levelText = document.getElementById('audioLevelText');

  // Step A: Request direct microphone access and start Live Volume Meter
  try {
    audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    
    // Setup AudioContext & AnalyserNode to visually show mic volume
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(audioStream);
    audioAnalyser = audioContext.createAnalyser();
    audioAnalyser.fftSize = 256;
    source.connect(audioAnalyser);

    if (meterContainer) meterContainer.classList.remove('hidden');

    const dataArray = new Uint8Array(audioAnalyser.frequencyBinCount);
    function updateMeter() {
      if (!isRecording) return;
      audioAnalyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
      }
      const avg = sum / dataArray.length;
      const percent = Math.min(100, Math.round((avg / 128) * 100));

      if (levelBar) levelBar.style.width = `${percent}%`;
      if (levelText) levelText.textContent = `${percent}%`;
      
      animFrameId = requestAnimationFrame(updateMeter);
    }
    updateMeter();

  } catch (err) {
    console.warn('Microphone stream error:', err);
    showAlert('Microphone Access Blocked: ' + err.message + '. Please ensure your mic is enabled in Windows and Chrome.', 'error');
    if (statusText) statusText.textContent = 'Mic permission blocked. Click URL bar lock icon to allow.';
    return;
  }

  // Step B: Start Web Speech Recognition
  try {
    speechRecognizer = new SpeechRecognition();
    speechRecognizer.continuous = false; // Single clean utterance prevents desktop Chrome hangs
    speechRecognizer.interimResults = true;
    speechRecognizer.lang = currentSpeechLang;

    speechRecognizer.onstart = () => {
      isRecording = true;
      const btn = document.getElementById('micButton');
      const ring = document.getElementById('micPulseRing');
      const label = document.getElementById('micLabel');

      if (btn) btn.classList.add('mic-recording');
      if (ring) ring.classList.remove('hidden');
      if (label) label.textContent = 'Listening...';
      if (statusText) statusText.innerHTML = `<span class="text-emerald-400 font-bold animate-pulse">● Mic Active!</span> Speak your grievance now.`;
    };

    speechRecognizer.onresult = (event) => {
      let resultText = '';
      for (let i = 0; i < event.results.length; i++) {
        resultText += event.results[i][0].transcript;
      }
      if (resultText && resultText.trim().length > 0) {
        const input = document.getElementById('transcriptInput');
        if (input) {
          input.value = resultText;
          input.classList.add('border-amber-500');
          setTimeout(() => input.classList.remove('border-amber-500'), 500);
        }
      }
    };

    speechRecognizer.onerror = (event) => {
      console.warn('SpeechRecognition error:', event.error);
      const err = event.error;
      stopRecording();

      if (err === 'not-allowed') {
        showAlert('Microphone permission denied. Click the lock/camera icon in Chrome\'s address bar and set Microphone to "Allow".', 'error');
      } else if (err === 'network') {
        showAlert('Speech recognition network error: Chrome could not connect to Google speech servers. Check your internet connection or use the presets.', 'error');
      } else if (err === 'no-speech') {
        if (statusText) statusText.textContent = 'No voice detected. Please speak closer to your mic and click again.';
      } else {
        if (statusText) statusText.textContent = `Speech note: ${err}. You can also type directly in the box.`;
      }
    };

    speechRecognizer.onend = () => {
      stopRecording();
      const statusText = document.getElementById('voiceStatusText');
      const input = document.getElementById('transcriptInput');
      if (input && input.value.trim().length > 0) {
        if (statusText) statusText.textContent = 'Voice captured! Click "Draft Virtual Court Petition" below.';
      } else {
        if (statusText) statusText.textContent = 'Listening stopped. Tap the mic to try again.';
      }
    };

    speechRecognizer.start();

  } catch (e) {
    console.error('Speech recognizer start error:', e);
    stopRecording();
    showAlert('Could not start speech recognition: ' + e.message, 'warning');
  }
}

function stopRecording() {
  isRecording = false;

  // Stop speech recognizer
  if (speechRecognizer) {
    try { speechRecognizer.stop(); } catch (e) {}
    speechRecognizer = null;
  }

  // Stop audio meter & stream
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
  if (audioStream) {
    audioStream.getTracks().forEach(track => track.stop());
    audioStream = null;
  }
  if (audioContext && audioContext.state !== 'closed') {
    try { audioContext.close(); } catch (e) {}
    audioContext = null;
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
  document.getElementById('transcriptInput').value = '';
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

    // Requirement 5: Explicitly notify about key status and local triage
    if (response.status === 'key_not_set') {
      showKeyNotSetBanner(response.message, 'warning');
      return;
    }

    if (response.status === 'success' && response.data) {
      renderCaseResults(response.data);
      if (response.source && response.source.includes('local_legal_engine')) {
        showKeyNotSetBanner("Live speech analyzed using Built-in Statutory Legal Engine (No API Key Required).", 'success');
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
  currentCaseData = data;
  const section = document.getElementById('resultsSection');
  section.classList.remove('hidden');

  const challan = data.challan_details || {};
  const analysis = data.legal_analysis || {};
  const petition = data.court_petition || {};

  // Header Details
  document.getElementById('resNoticeNo').textContent = challan.notice_number || 'NOTICE-PENDING';
  document.getElementById('resPenalty').textContent = `₹${(challan.penalty_amount || 1000).toLocaleString('en-IN')}`;
  document.getElementById('resAllegedOffense').textContent = challan.alleged_offense || 'Violation under MV Act';
  document.getElementById('resOffenseSection').textContent = challan.offense_section || 'Section 119, Motor Vehicles Act 1988';
  document.getElementById('resDefenseSummary').textContent = analysis.defense_summary || 'Statutory defense identified under applicable Motor Vehicles rules.';

  // Defense Validity Badge
  const badge = document.getElementById('resValidityBadge');
  badge.textContent = analysis.dispute_validity ? analysis.dispute_validity.replace(/_/g, ' ') : 'VALID DEFENSE';

  // Statutory Sections Cited (Guaranteed Non-Empty)
  const statList = document.getElementById('resStatutoryList');
  statList.innerHTML = '';
  const sections = (analysis.statutory_defense_sections && analysis.statutory_defense_sections.length > 0)
    ? analysis.statutory_defense_sections
    : [
        "Section 194E, Motor Vehicles (Amendment) Act 2019 (Mandatory duty of driver to allow free passage to emergency vehicles)",
        "Regulation 27, Motor Vehicles (Driving) Regulations 2017 (Emergency vehicles right-of-way priority)",
        "Doctrine of Necessity (Section 81 Indian Penal Code / Section 35 Bharatiya Nyaya Sanhita 2023)"
      ];
  sections.forEach(sec => {
    const li = document.createElement('li');
    li.className = 'flex items-start gap-1.5';
    li.innerHTML = `<span class="text-emerald-400 font-bold">✓</span> <span>${sec}</span>`;
    statList.appendChild(li);
  });

  // Spoken Hindi TTS text
  document.getElementById('resSpokenHindi').textContent = `"${analysis.spoken_hindi || 'Aapka case Virtual Court ke liye analyze ho chuka hai.'}"`;

  // Court Draft Petition
  const vNum = document.getElementById('vehicleInput').value.trim() || challan.vehicle_number || 'DL 1C AB 1234';
  const cNum = document.getElementById('challanInput').value.trim() || challan.notice_number || 'DL89230192348';

  document.getElementById('petitionForum').textContent = petition.forum || "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI";
  document.getElementById('petitionCaseRef').textContent = petition.case_reference || `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${cNum}`;
  document.getElementById('petitionParties').innerHTML = `<strong>Applicant:</strong> ${petition.applicant || 'Ramesh Kumar (Sample Driver Name)'} | <strong>Vehicle:</strong> ${vNum}`;

  // Grounds of Defense (Guaranteed Non-Empty)
  const groundsContainer = document.getElementById('petitionGrounds');
  groundsContainer.innerHTML = '';
  const grounds = (petition.grounds && petition.grounds.length > 0)
    ? petition.grounds
    : [
        `1. That the impugned notice alleges violation of Section 119 of the Motor Vehicles Act 1988 against vehicle ${vNum}.`,
        `2. That the applicant was legally compelled under Section 194E of the Act to clear the path for an active emergency medical vehicle.`,
        `3. That Regulation 27 of the Motor Vehicles (Driving) Regulations 2017 mandates drivers to allow unobstructed passage to emergency service vehicles.`,
        `4. That the transit was undertaken in good faith under the Doctrine of Necessity (Section 81 IPC / Section 35 BNS) to avert loss of human life.`
      ];
  grounds.forEach(gr => {
    const p = document.createElement('p');
    p.textContent = gr;
    groundsContainer.appendChild(p);
  });

  document.getElementById('petitionPrayer').textContent = petition.prayer || 'WHEREFORE, it is prayed that this Hon\'ble Virtual Court may be pleased to dismiss the notice in the interest of justice.';
}

// 6. Text-to-Speech (The App Speaks Back)
function playHindiSpeech(text) {
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel(); // Stop any active speech

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.95; // Slightly slower for clear driver comprehension

  // Attempt to select an Indian Hindi or Indian English voice
  const voices = window.speechSynthesis.getVoices();
  const hindiVoice = voices.find(v => v.lang.includes('hi') || v.lang === 'hi-IN' || v.name.includes('Hindi') || v.lang.includes('en-IN'));
  if (hindiVoice) {
    utterance.voice = hindiVoice;
  }

  utterance.onstart = () => {
    isSpeakingTts = true;
    document.getElementById('ttsStatus').textContent = 'Speaking...';
    document.getElementById('ttsPlayButton').classList.add('bg-emerald-500');
  };

  utterance.onend = () => {
    isSpeakingTts = false;
    document.getElementById('ttsStatus').textContent = 'Click to Replay';
    document.getElementById('ttsPlayButton').classList.remove('bg-emerald-500');
  };

  utterance.onerror = () => {
    isSpeakingTts = false;
    document.getElementById('ttsStatus').textContent = 'Speech Playback Error';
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
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = 'Copy Text'; }, 2000);
  }).catch(err => {
    showAlert('Could not copy text: ' + err.message, 'warning');
  });
}

// 8. Download Petition as PDF
function downloadPetitionPdf() {
  if (!currentCaseData) {
    showAlert('Please load or analyze a case before downloading.', 'warning');
    return;
  }

  const noticeNo = (currentCaseData.challan_details && currentCaseData.challan_details.notice_number) || 'CHALLAN';
  const petition = currentCaseData.court_petition || {};
  const challan = currentCaseData.challan_details || {};
  const analysis = currentCaseData.legal_analysis || {};

  // Create clean printable iframe document
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    // Fallback: Trigger browser window.print()
    window.print();
    return;
  }

  const groundsHtml = (petition.grounds || []).map(g => `<p style="margin-bottom: 8px;">${g}</p>`).join('');
  const statutoryHtml = (analysis.statutory_defense_sections || []).map(s => `<li>${s}</li>`).join('');

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Virtual Court Draft Petition - ${noticeNo}</title>
      <style>
        body { font-family: 'Times New Roman', Times, serif; font-size: 13pt; line-height: 1.6; margin: 40px; color: #111; }
        .header { text-align: center; font-weight: bold; text-transform: uppercase; margin-bottom: 24px; border-bottom: 2px solid #000; padding-bottom: 12px; }
        .subhead { margin-bottom: 16px; font-weight: bold; }
        .case-ref { font-family: monospace; font-size: 11pt; margin-bottom: 20px; }
        .section-title { font-weight: bold; text-transform: uppercase; margin-top: 20px; margin-bottom: 8px; font-size: 11pt; border-bottom: 1px solid #ccc; }
        .prayer { font-style: italic; margin-top: 20px; padding: 12px; background: #f9f9f9; border-left: 3px solid #333; }
        .disclaimer { margin-top: 40px; font-size: 9pt; color: #666; border-top: 1px solid #ddd; padding-top: 10px; }
        .sig { margin-top: 40px; text-align: right; }
      </style>
    </head>
    <body>
      <div class="header">
        ${petition.forum || "BEFORE THE HON'BLE METROPOLITAN MAGISTRATE, VIRTUAL TRAFFIC COURT, DELHI"}
      </div>
      <div class="case-ref">
        <strong>${petition.case_reference || `IN RE: ELECTRONIC CHALLAN NOTICE NO. ${noticeNo}`}</strong>
      </div>
      <div class="subhead">
        <strong>Applicant:</strong> ${petition.applicant || 'Registered Owner / Driver'}<br>
        <strong>Vehicle Registration:</strong> ${challan.vehicle_number || ''}<br>
        <strong>Alleged Offense:</strong> ${challan.alleged_offense || ''} (${challan.offense_section || ''})<br>
        <strong>Contested Penalty:</strong> ₹${challan.penalty_amount || 1000}
      </div>

      <div class="section-title">Statutory Legal Defense Basis</div>
      <ul>${statutoryHtml}</ul>

      <div class="section-title">Statement of Facts & Grounds of Dispute</div>
      <div>${groundsHtml}</div>

      <div class="section-title">Prayer</div>
      <div class="prayer">
        ${petition.prayer || 'WHEREFORE, it is respectfully prayed that this Hon\'ble Virtual Court may be pleased to dismiss the impugned notice.'}
      </div>

      <div class="sig">
        <br><br>
        ____________________________<br>
        <strong>Applicant / Registered Owner</strong><br>
        Date: ${new Date().toLocaleDateString('en-IN')}
      </div>

      <div class="disclaimer">
        <strong>LEGAL DISCLAIMER:</strong> This is a computer-assisted draft petition generated by ChallanMitra for submission via the official Virtual Court portal (<a href="https://vcourts.gov.in">vcourts.gov.in</a>). It does not constitute formal legal counsel. The applicant must independently review the statements herein and authenticate their submission with official digital credentials on the portal.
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
    spinner.classList.remove('hidden');
    text.textContent = 'Analyzing Legal Grounds...';
    btn.disabled = true;
  } else {
    spinner.classList.add('hidden');
    text.textContent = 'Draft Virtual Court Petition';
    btn.disabled = false;
  }
}

function showKeyNotSetBanner(message, type = 'warning') {
  const alert = document.getElementById('dynamicAlert');
  if (type === 'success') {
    alert.className = 'p-4 rounded-xl text-xs leading-relaxed bg-emerald-950/80 border border-emerald-600/50 text-emerald-200';
    alert.innerHTML = `
      <div class="font-bold text-emerald-300 mb-1 flex items-center gap-1.5">
        <span>⚡</span> Live Voice Analysis Complete (Zero API Keys Mode)
      </div>
      <p>${message}. Your actual spoken statement was parsed by the local statutory legal engine!</p>
    `;
  } else {
    alert.className = 'p-4 rounded-xl text-xs leading-relaxed bg-amber-950/80 border border-amber-600/50 text-amber-200';
    alert.innerHTML = `
      <div class="font-bold text-amber-300 mb-1 flex items-center gap-1.5">
        <span>🔑</span> Evaluation Notice
      </div>
      <p>${message}</p>
    `;
  }
  alert.classList.remove('hidden');
}

function showAlert(message, type = 'error') {
  const alert = document.getElementById('dynamicAlert');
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
  alert.classList.add('hidden');
}
