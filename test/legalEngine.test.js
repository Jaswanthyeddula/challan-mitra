const { triageCase, classifyGrievance, STATUTORY_REGISTRY, comparePlates, scanDocumentEvidence } = require('../lib/legalEngine');

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (!condition) {
    console.error(`FAIL: ${testName}`);
    process.exitCode = 1;
  } else {
    console.log(`PASS: ${testName}`);
    passedTests++;
  }
}

console.log('Running legal engine tests...\n');

// 1. Emergency vehicle yield tests
{
  const result = triageCase(
    "Ambulance ko rasta de raha tha isliye red light jump ho gayi",
    "MH 02 AB 1234",
    "MH9988776655"
  );

  assert(
    result.challan_details.offense_section.includes('Section 119'),
    'Test 1.1: Section 119 MV Act is correctly framed as the alleged violation'
  );

  assert(
    result.legal_analysis.statutory_defense_sections.some(s => s.includes('Section 194E')),
    'Test 1.2: Section 194E MV Act is cited as primary statutory duty to yield'
  );

  assert(
    result.legal_analysis.statutory_defense_sections.some(s => s.includes('Regulation 27')),
    'Test 1.3: Regulation 27 of MV (Driving) Regulations 2017 is cited (NOT Reg 11)'
  );

  assert(
    !JSON.stringify(result).includes('Regulation 11'),
    'Test 1.4: Unverified "Regulation 11" is completely absent'
  );

  assert(
    result.legal_analysis.statutory_defense_sections.some(s => s.includes('Section 19 Bharatiya Nyaya Sanhita')),
    'Test 1.5: Section 19 BNS (Doctrine of Necessity) is cited (NOT Section 35)'
  );

  assert(
    !JSON.stringify(result).includes('Section 35 BNS') && !JSON.stringify(result).includes('Section 35 Bharatiya Nyaya Sanhita'),
    'Test 1.6: Incorrect "Section 35 BNS" (private defense) is completely absent'
  );

  assert(
    result.court_petition.grounds.some(g => g.includes('MH 02 AB 1234')) &&
    result.court_petition.grounds.some(g => g.includes('Ambulance ko rasta de raha tha')),
    'Test 1.7: Driver transcript and custom vehicle number are dynamically quoted in grounds'
  );

  assert(
    result.legal_analysis.spoken_hindi.length > 20 && result.legal_analysis.spoken_telugu.length > 20,
    'Test 1.8: Both Hindi and Telugu vernacular audio explanations are populated'
  );

  assert(
    result.legal_analysis.statutory_defense_sections.some(s => s.includes('Regulation 6')),
    'Test 1.9: Regulation 6 is cited alongside Regulation 27 for lane-keeping exception'
  );
}

// 2. Camera plate OCR mismatch tests
{
  const result = triageCase(
    "Camera ne wrong plate read ki hai photo mein car hai par mera scooter hai",
    "KA 01 XY 9999",
    "KA1122334455"
  );

  assert(
    result.legal_analysis.statutory_defense_sections.some(s => s.includes('Rule 50')),
    'Test 2.1: Rule 50 CMVR (registration display standards) is cited'
  );

  assert(
    result.legal_analysis.statutory_defense_sections.some(s => s.includes('Section 63, Bharatiya Sakshya Adhiniyam')),
    'Test 2.2: Section 63 BSA / Section 65B IEA (electronic camera authentication) is cited'
  );

  assert(
    result.legal_analysis.dispute_validity === 'POSSIBLE_CLERICAL_ERROR',
    'Test 2.3: Validity is appropriately softened to POSSIBLE_CLERICAL_ERROR'
  );

  assert(
    result.court_petition.annexures.length === 1 && result.court_petition.annexures[0].includes('No documentary annexures attached'),
    'Test 2.4: No unuploaded documents are listed as annexures'
  );

  const withEvidence = triageCase(
    'My scooter was parked and the camera misread my plate',
    'AP 29 BD 1284',
    'TEST123456',
    { annexures: ['Annexure A: User-uploaded RC photo'] }
  );
  assert(
    withEvidence.court_petition.annexures.length === 1 && withEvidence.court_petition.annexures[0] === 'Annexure A: User-uploaded RC photo',
    'Test 2.5: Only supplied documentary evidence is listed as annexures'
  );
}

// 3. Amber light dilemma trap tests
{
  const result = triageCase(
    "Yellow light bas 1 second rahi aur achanak red ho gayi timer defect tha",
    "DL 10 CJ 4321",
    "DL5566778899"
  );

  assert(
    result.legal_analysis.statutory_defense_sections.some(s => s.includes('IRC:93-1985')),
    'Test 3.1: Indian Roads Congress standard IRC:93-1985 is cited'
  );

  assert(
    !JSON.stringify(result).includes('IRC:SP:12'),
    'Test 3.2: Irrelevant parking guideline "IRC:SP:12" is completely absent'
  );

  assert(
    result.legal_analysis.statutory_defense_sections.some(s => s.includes('Regulation 12')),
    'Test 3.3: Regulation 12(3)(b) of MV (Driving) Regulations 2017 (amber signal exemption) is cited'
  );
}

// 4. Loose keyword routing tests
{
  const result = triageCase(
    "Mere paas ek car hai aur main road par ja raha tha rasta thoda kharab tha",
    "UP 14 DQ 8888",
    "UP1234567890"
  );

  assert(
    result.legal_analysis.dispute_validity === 'POSSIBLE_GENERAL_DISPUTE_GROUNDS',
    'Test 4.1: Loose words ("car", "rasta") do NOT trigger ambulance or camera OCR falsely'
  );

  assert(
    result.court_petition.prayer.includes('UP1234567890'),
    'Test 4.2: Prayer dynamically interpolates notice ID UP1234567890'
  );
}

// 5. Verification of user input preservation
{
  const result = triageCase(
    "Kuch emergency nahi thi par mera challan galat aaya",
    "TS 07 FA 1111",
    "TS9876543210"
  );

  assert(
    !result.challan_details.location.includes('New Delhi') || result.challan_details.location.includes('[Incident Location'),
    'Test 5.1: Location does not invent hardcoded "Traffic Intersection, New Delhi"'
  );

  assert(
    result.challan_details.vehicle_number === 'TS 07 FA 1111',
    'Test 5.2: Live user vehicle number is strictly respected'
  );
}

// 6. Plate string comparison tests
{
  const mismatchResult = comparePlates("AP 29 BD 1234", "AP 29 BD 1284");

  assert(
    mismatchResult.isMismatch === true,
    'Test 6.1: Plate mismatch correctly detected between AP 29 BD 1234 and AP 29 BD 1284'
  );

  assert(
    mismatchResult.result === 'Possible mismatch detected',
    'Test 6.2: Result wording is softened to "Possible mismatch detected"'
  );

  assert(
    mismatchResult.hasOcrConfusion === true,
    'Test 6.3: Optical character confusion pair (3 vs 8) is identified'
  );

  assert(
    mismatchResult.recommendation.includes('Potential vehicle identification discrepancy detected') &&
    mismatchResult.recommendation.includes('verification of the original camera'),
    'Test 6.4: Recommendation advises verification of original camera evidence under Rule 50 CMVR'
  );

  const matchResult = comparePlates("TS 09 AB 1234", "TS 09 AB 1234");
  assert(
    matchResult.isMismatch === false,
    'Test 6.5: Exact match identified when plates are identical'
  );
}

// 7. Edge cases and false positive checks
{
  const res1 = triageCase("I was on my way to the hospital when I got this challan");
  assert(
    res1.legal_analysis.dispute_validity !== 'POSSIBLE_STATUTORY_DEFENSE_GROUNDS',
    'Test 7.1: "On my way to the hospital" does NOT trigger ambulance yield defense'
  );

  const res2 = triageCase("I saw an ambulance yesterday in another lane");
  assert(
    res2.legal_analysis.dispute_validity !== 'POSSIBLE_STATUTORY_DEFENSE_GROUNDS',
    'Test 7.2: Mention of "ambulance" alone without yielding action does NOT trigger defense'
  );

  const res3 = triageCase("My commercial auto has a yellow plate and got a challan");
  assert(
    res3.legal_analysis.dispute_validity !== 'POSSIBLE_TECHNICAL_SIGNAL_DEFECT',
    'Test 7.3: "Yellow plate" on commercial vehicle does NOT trigger amber signal dilemma'
  );

  const res4 = triageCase("Red light pe stop kiya tha zebra crossing ke pehle");
  assert(
    res4.legal_analysis.dispute_validity !== 'POSSIBLE_TECHNICAL_SIGNAL_DEFECT',
    'Test 7.4: Ordinary red light stop does NOT falsely trigger amber dilemma defense'
  );

  const res5 = triageCase("I take care of my car and was inside the highway service lane");
  assert(
    res5.legal_analysis.dispute_validity === 'POSSIBLE_GENERAL_DISPUTE_GROUNDS',
    'Test 7.5: Substrings in "care", "inside", "highway" do NOT cause false category triggers'
  );

  const res6 = triageCase("Camera photo mein wrong number plate hai photo car ki hai mera scooter hai");
  assert(
    res6.challan_details.offense_section !== 'Section 183(1), Motor Vehicles Act 1988',
    'Test 7.6: Plate mismatch does NOT invent Section 183 overspeeding when speed wasn\'t alleged'
  );

  const res7 = triageCase("Camera photo mein overspeeding car dikhayi jabki mera scooter garage mein tha");
  assert(
    res7.challan_details.offense_section.includes('Section 183(1)'),
    'Test 7.7: Plate mismatch with explicit speed grievance correctly attributes Section 183'
  );
}

// 8. Script language support tests
{
  const hindiAmbulance = classifyGrievance("एम्बुलेंस को रास्ता दे रहा था इसलिए रेड लाइट क्रॉस की");
  assert(
    hindiAmbulance.category === 'EMERGENCY_VEHICLE_PRIORITY',
    'Test 8.1: Native Devanagari script correctly triggers EMERGENCY_VEHICLE_PRIORITY'
  );

  const teluguAmbulance = classifyGrievance("ఆంబులెన్స్‌కు దారి ఇచ్చాను అందువల్ల రెడ్ లైట్ దాటాను");
  assert(
    teluguAmbulance.category === 'EMERGENCY_VEHICLE_PRIORITY',
    'Test 8.2: Native Telugu script correctly triggers EMERGENCY_VEHICLE_PRIORITY'
  );

  const hindiAmber = classifyGrievance("पीली बत्ती का टाइमर खराब था अचानक ब्रेक नहीं लगा सका");
  assert(
    hindiAmber.category === 'SIGNAL_AMBER_DILEMMA',
    'Test 8.3: Native Devanagari script correctly triggers SIGNAL_AMBER_DILEMMA'
  );

  const teluguAmber = classifyGrievance("పసుపు లైట్ టైమర్ లోపం వల్ల అకస్మాత్తుగా రెడ్ అయిపోయింది");
  assert(
    teluguAmber.category === 'SIGNAL_AMBER_DILEMMA',
    'Test 8.4: Native Telugu script correctly triggers SIGNAL_AMBER_DILEMMA'
  );
}

// 9. Condition-specific petition draft titles & cause references
{
  const ambRes = triageCase("Ambulance ko side dene ke liye stop line cross kiya", "DL 1C AB 1234", "CH-AMB-01");
  assert(
    ambRes.court_petition.draft_type.includes('Section 194E Emergency Vehicle Priority') &&
    ambRes.court_petition.petition_title.includes('SECTION 194E') &&
    ambRes.court_petition.case_reference.includes('CH-AMB-01') &&
    ambRes.court_petition.case_reference.includes('SECTION 194E'),
    'Test 9.1: Emergency vehicle yield sets condition-specific petition title & cause reference'
  );

  const ocrRes = triageCase("Camera photo mein car dikh rahi hai mera scooter hai wrong plate", "DL 2S CD 5678", "CH-OCR-02");
  assert(
    ocrRes.court_petition.draft_type.includes('Rule 50 CMVR Camera Optical Transcription Error') &&
    ocrRes.court_petition.petition_title.includes('RULE 50 CMVR') &&
    ocrRes.court_petition.case_reference.includes('CH-OCR-02') &&
    ocrRes.court_petition.case_reference.includes('RULE 50 CMVR'),
    'Test 9.2: Camera OCR mismatch sets condition-specific petition title & cause reference'
  );

  const amberRes = triageCase("Yellow light timing too short sudden red signal unavoidable", "DL 3C EF 9012", "CH-AMB-03");
  assert(
    amberRes.court_petition.draft_type.includes('Regulation 12(3)(b) & IRC:93') &&
    amberRes.court_petition.petition_title.includes('IRC:93-1985') &&
    amberRes.court_petition.case_reference.includes('CH-AMB-03') &&
    amberRes.court_petition.case_reference.includes('IRC:93-1985'),
    'Test 9.3: Amber signal dilemma sets condition-specific petition title & cause reference'
  );

  const genRes = triageCase("Maine stop line cross nahi kiya camera galat timing capture kar raha hai", "DL 4C GH 3456", "CH-GEN-04");
  assert(
    genRes.court_petition.draft_type.includes('Summary Traffic Offenses') &&
    genRes.court_petition.petition_title.includes('SECTION 119') &&
    genRes.court_petition.case_reference.includes('CH-GEN-04'),
    'Test 9.4: General contest sets appropriate summary dispute petition title & cause reference'
  );
}

// 10. Document specifications and evidence scan tests
{
  const fs = require('fs');
  const path = require('path');
  const fixturesDir = path.join(__dirname, 'fixtures');

  const camBuf = fs.readFileSync(path.join(fixturesDir, 'sample_camera_plate.png'));
  const camDoc = scanDocumentEvidence(camBuf, 'sample_camera_plate.png', 'slot1', 'plate_ocr_glitch');
  assert(
    camDoc.registrationPlate === 'AP 29 BD 1234' &&
    camDoc.vehicleClass === '4-Wheeler Car (Sedan)' &&
    camDoc.challanNumber === 'DL55210984120' &&
    camDoc.attributes.attr1Label === 'Captured Plate:' &&
    camDoc.attributes.attr1Value === 'AP 29 BD 1234',
    'Test 10.1: Challan camera evidence extracts plate AP 29 BD 1234 and 4-wheeler sedan specifications'
  );

  const rcBuf = fs.readFileSync(path.join(fixturesDir, 'sample_rc_plate.png'));
  const rcDoc = scanDocumentEvidence(rcBuf, 'sample_rc_plate.png', 'slot2', 'plate_ocr_glitch');
  assert(
    rcDoc.registrationPlate === 'AP 29 BD 1284' &&
    rcDoc.rcNumber === 'AP 29 BD 1284' &&
    rcDoc.vehicleClass === '2-Wheeler Scooter (MCWG)' &&
    rcDoc.attributes.attr1Label === 'Registered RC Plate:' &&
    rcDoc.attributes.attr1Value === 'AP 29 BD 1284',
    'Test 10.2: RC document evidence extracts RC number AP 29 BD 1284 and 2-wheeler scooter specifications'
  );

  const ambBuf = fs.readFileSync(path.join(fixturesDir, 'sample_ambulance_dashcam.png'));
  const ambDoc = scanDocumentEvidence(ambBuf, 'sample_ambulance_dashcam.png', 'slot2', 'ambulance_yield');
  assert(
    ambDoc.attributes.attr1Value.includes('Ambulance') &&
    ambDoc.attributes.attr2Value.includes('194E'),
    'Test 10.3: Ambulance dashcam evidence extracts active ambulance and Section 194E priority'
  );

  const amberBuf = fs.readFileSync(path.join(fixturesDir, 'sample_amber_signal.png'));
  const amberDoc = scanDocumentEvidence(amberBuf, 'sample_amber_signal.png', 'slot1', 'signal_timer_defect');
  assert(
    amberDoc.attributes.attr1Value.includes('Amber') &&
    amberDoc.attributes.attr2Value.includes('Dilemma'),
    'Test 10.4: Amber signal timing evidence extracts clearance interval and dilemma zone specifications'
  );

  const customDoc = scanDocumentEvidence(Buffer.from([]), 'DL_1C_AB_1234_challan_receipt.jpg', 'slot1', 'ambulance_yield');
  assert(
    customDoc.registrationPlate === 'DL 1C AB 1234' &&
    customDoc.attributes.attr1Value === 'DL 1C AB 1234',
    'Test 10.5: User custom file name with plate number is cleanly extracted and normalized'
  );
}

// 11. Obscured Road Sign (Case 4), Section 208 absence, and 5-language synthesis tests
{
  const fs = require('fs');
  const path = require('path');
  const fixturesDir = path.join(__dirname, 'fixtures');

  const signResult = triageCase(
    "Sign board ped ke peeche chhupa hua tha aur bilkul nahi dikh raha tha",
    "KA 03 MG 4321",
    "KA9988776655"
  );

  assert(
    signResult.legal_analysis.defense_code === 'OBSCURED_SIGN_DEFENSE',
    'Test 11.1: Obscured signage grievance correctly maps to OBSCURED_SIGN_DEFENSE'
  );

  assert(
    signResult.legal_analysis.statutory_defense_sections.some(s => s.includes('Section 116')) &&
    signResult.legal_analysis.statutory_defense_sections.some(s => s.includes('IRC:67')),
    'Test 11.2: Section 116 MV Act & IRC:67-2012 are cited for obscured signage'
  );

  assert(
    signResult.legal_analysis.spoken_kannada && signResult.legal_analysis.spoken_tamil &&
    signResult.legal_analysis.spoken_english && signResult.legal_analysis.spoken_hindi,
    'Test 11.3: Spoken explanations generated for English, Hindi, Kannada, and Tamil'
  );

  const genResult = triageCase(
    "Mera koi dosh nahi hai, maine koi niyam nahi toda",
    "MH 02 CL 9999",
    "MH1234567890"
  );

  assert(
    !JSON.stringify(genResult).includes('Section 208'),
    'Test 11.4: Section 208 (summary guilty plea remittance) is strictly absent from petition'
  );

  const signBuf = fs.readFileSync(path.join(fixturesDir, 'sample_obscured_sign.png'));
  const signDoc = scanDocumentEvidence(signBuf, 'sample_obscured_sign.png', 'slot1', 'obscured_road_sign');
  assert(
    signDoc.attributes.attr1Label === 'Sign Visibility:' &&
    signDoc.attributes.attr1Value.includes('Obscured') &&
    signDoc.attributes.attr2Value.includes('IRC:67'),
    'Test 11.5: Obscured road sign evidence extracts sign visibility and IRC:67 notice defect'
  );

  assert(
    signResult.legal_analysis.statutory_defense_sections.some(s => s.includes('Section 116(1)')),
    'Test 11.6: Section 116(1) is specifically cited for traffic sign statutory notice'
  );
}

// 12. Dynamic voice-stated grievance classification & sample evidence alignment tests
{
  // Test Case 1 via natural voice grievance
  const speechCase1 = triageCase(
    "I crossed the red light because an ambulance was behind me with sirens blaring",
    "DL 1C AB 1234",
    "DL89230192348"
  );
  assert(
    speechCase1.legal_analysis.defense_code === 'EMERGENCY_VEHICLE_YIELD',
    'Test 12.1: Spoken grievance with ambulance behind vehicle triggers EMERGENCY_VEHICLE_YIELD'
  );

  const speechCase1Hindi = triageCase(
    "ambulance peeche thi isliye red light cross ki",
    "UP 14 DQ 8888",
    "UP148923019"
  );
  assert(
    speechCase1Hindi.legal_analysis.defense_code === 'EMERGENCY_VEHICLE_YIELD',
    'Test 12.2: Spoken Hindi grievance (ambulance peeche thi) triggers EMERGENCY_VEHICLE_YIELD'
  );

  // Verify Case 1 sample evidence scanning extracts ambulance data
  const fs = require('fs');
  const path = require('path');
  const fixturesDir = path.join(__dirname, '..', 'public', 'sample-evidence');
  const ambBuf = fs.readFileSync(path.join(fixturesDir, 'sample_ambulance_dashcam.png'));
  const ambDoc = scanDocumentEvidence(ambBuf, 'sample_ambulance_dashcam.png', 'slot2', 'ambulance_yield');
  assert(
    ambDoc.documentType.includes('Ambulance') && ambDoc.attributes.attr2Value.includes('194E'),
    'Test 12.3: Case 1 sample evidence correctly verified with Section 194E duty'
  );

  // Verify Case 3 sample evidence scanning extracts amber timing data
  const amberBuf = fs.readFileSync(path.join(fixturesDir, 'sample_amber_signal.png'));
  const amberDoc = scanDocumentEvidence(amberBuf, 'sample_amber_signal.png', 'slot1', 'signal_timer_defect');
  assert(
    amberDoc.attributes.attr1Value.includes('Amber') && amberDoc.attributes.attr2Value.includes('Dilemma Zone'),
    'Test 12.4: Case 3 sample evidence correctly verified with dilemma zone'
  );
}

console.log(`\nResults: ${passedTests}/${totalTests} tests passed.`);
if (passedTests !== totalTests) {
  process.exit(1);
}
