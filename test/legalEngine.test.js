/**
 * Automated Verification & Fact-Checking Test Suite for ChallanMitra Legal Engine
 * 
 * Verifies:
 * - Accuracy of legal citations against Indian statutory gazettes
 * - Absence of unverified citations (Regulation 11, Section 35 BNS, IRC:SP:12)
 * - Correct distinction between Alleged Offense (Section 119) and Statutory Defense
 * - Robust keyword classification (no false triggers on loose words)
 * - Dynamic binding of live vehicle numbers, notice IDs, and driver transcripts
 * - Vernacular support in Hindi and Telugu
 */

const { triageCase, classifyGrievance, STATUTORY_REGISTRY, comparePlates } = require('../lib/legalEngine');

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAILED: ${testName}`);
    process.exitCode = 1;
  } else {
    console.log(`✅ PASSED: ${testName}`);
    passedTests++;
  }
}

console.log('====================================================');
console.log('⚖️ RUNNING STATUTORY LEGAL ENGINE VALIDATION TESTS');
console.log('====================================================\n');

// TEST 1: Emergency Vehicle Yield (Section 194E + Reg 27 + BNS 19)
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
}

// TEST 2: Camera Plate OCR Mismatch (Rule 50 CMVR + BSA 63)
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

// TEST 3: Amber Light Dilemma Trap (IRC:93-1985)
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

// TEST 4: Loose Keyword Routing (Strict classification test)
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

// TEST 5: Zero Invented Facts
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

// TEST 6: Automated Number-Plate Optical OCR Comparison (Evidence Verification)
{
  // Scenario 6A: Mismatch detection (3 vs 8 character confusion: AP 29 BD 1234 vs AP 29 BD 1284)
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

  // Scenario 6B: Exact match
  const matchResult = comparePlates("TS 09 AB 1234", "TS 09 AB 1234");
  assert(
    matchResult.isMismatch === false,
    'Test 6.5: Exact match identified when plates are identical'
  );
}

// TEST 7: Reviewer Edge Cases & Non-False-Trigger Guarantees
{
  // 7.1 "On my way to the hospital" must NOT trigger emergency ambulance defense
  const res1 = triageCase("I was on my way to the hospital when I got this challan");
  assert(
    res1.legal_analysis.dispute_validity !== 'POSSIBLE_STATUTORY_DEFENSE_GROUNDS',
    'Test 7.1: "On my way to the hospital" does NOT trigger ambulance yield defense'
  );

  // 7.2 "I saw an ambulance yesterday" must NOT trigger emergency ambulance defense
  const res2 = triageCase("I saw an ambulance yesterday in another lane");
  assert(
    res2.legal_analysis.dispute_validity !== 'POSSIBLE_STATUTORY_DEFENSE_GROUNDS',
    'Test 7.2: Mention of "ambulance" alone without yielding action does NOT trigger defense'
  );

  // 7.3 "Yellow plate" must NOT trigger amber dilemma defense
  const res3 = triageCase("My commercial auto has a yellow plate and got a challan");
  assert(
    res3.legal_analysis.dispute_validity !== 'POSSIBLE_TECHNICAL_SIGNAL_DEFECT',
    'Test 7.3: "Yellow plate" on commercial vehicle does NOT trigger amber signal dilemma'
  );

  // 7.4 Standard red light stop must NOT trigger amber dilemma defense
  const res4 = triageCase("Red light pe stop kiya tha zebra crossing ke pehle");
  assert(
    res4.legal_analysis.dispute_validity !== 'POSSIBLE_TECHNICAL_SIGNAL_DEFECT',
    'Test 7.4: Ordinary red light stop does NOT falsely trigger amber dilemma defense'
  );

  // 7.5 Substring containment: "care", "inside", "highway" must not fire false triggers
  const res5 = triageCase("I take care of my car and was inside the highway service lane");
  assert(
    res5.legal_analysis.dispute_validity === 'POSSIBLE_GENERAL_DISPUTE_GROUNDS',
    'Test 7.5: Substrings in "care", "inside", "highway" do NOT cause false category triggers'
  );

  // 7.6 Plate mismatch without speed mention must NOT invent Section 183 overspeeding
  const res6 = triageCase("Camera photo mein wrong number plate hai photo car ki hai mera scooter hai");
  assert(
    res6.challan_details.offense_section !== 'Section 183(1), Motor Vehicles Act 1988',
    'Test 7.6: Plate mismatch does NOT invent Section 183 overspeeding when speed wasn\'t alleged'
  );

  // 7.7 Plate mismatch with explicit overspeeding mention correctly attributes overspeeding
  const res7 = triageCase("Camera photo mein overspeeding car dikhayi jabki mera scooter garage mein tha");
  assert(
    res7.challan_details.offense_section.includes('Section 183(1)'),
    'Test 7.7: Plate mismatch with explicit speed grievance correctly attributes Section 183'
  );
}

// TEST 8: Native Devanagari Hindi & Telugu Unicode Classification
{
  // 8.1 Pure Devanagari script for Ambulance Yield
  const hindiAmbulance = classifyGrievance("एम्बुलेंस को रास्ता दे रहा था इसलिए रेड लाइट क्रॉस की");
  assert(
    hindiAmbulance.category === 'EMERGENCY_VEHICLE_PRIORITY',
    'Test 8.1: Native Devanagari script correctly triggers EMERGENCY_VEHICLE_PRIORITY'
  );

  // 8.2 Pure Telugu script for Ambulance Yield
  const teluguAmbulance = classifyGrievance("ఆంబులెన్స్‌కు దారి ఇచ్చాను అందువల్ల రెడ్ లైట్ దాటాను");
  assert(
    teluguAmbulance.category === 'EMERGENCY_VEHICLE_PRIORITY',
    'Test 8.2: Native Telugu script correctly triggers EMERGENCY_VEHICLE_PRIORITY'
  );

  // 8.3 Pure Devanagari script for Amber Light Dilemma
  const hindiAmber = classifyGrievance("पीली बत्ती का टाइमर खराब था अचानक ब्रेक नहीं लगा सका");
  assert(
    hindiAmber.category === 'SIGNAL_AMBER_DILEMMA',
    'Test 8.3: Native Devanagari script correctly triggers SIGNAL_AMBER_DILEMMA'
  );

  // 8.4 Pure Telugu script for Amber Light Dilemma
  const teluguAmber = classifyGrievance("పసుపు లైట్ టైమర్ లోపం వల్ల అకస్మాత్తుగా రెడ్ అయిపోయింది");
  assert(
    teluguAmber.category === 'SIGNAL_AMBER_DILEMMA',
    'Test 8.4: Native Telugu script correctly triggers SIGNAL_AMBER_DILEMMA'
  );
}

console.log('\n====================================================');
console.log(`📊 SUMMARY: ${passedTests}/${totalTests} TESTS PASSED`);
console.log('====================================================');

if (passedTests === totalTests) {
  console.log('🎉 ALL LEGAL ENGINE VALIDATION TESTS PASSED 100%!');
} else {
  console.error('❌ SOME TESTS FAILED. PLEASE REVIEW ENGINE RULES.');
  process.exit(1);
}
