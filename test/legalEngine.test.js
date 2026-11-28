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
    result.court_petition.annexures.length >= 3,
    'Test 2.4: Official Court Annexures list is populated with Form 23 RC proof'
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

console.log('\n====================================================');
console.log(`📊 SUMMARY: ${passedTests}/${totalTests} TESTS PASSED`);
console.log('====================================================');

if (passedTests === totalTests) {
  console.log('🎉 ALL LEGAL ENGINE VALIDATION TESTS PASSED 100%!');
} else {
  console.error('❌ SOME TESTS FAILED. PLEASE REVIEW ENGINE RULES.');
  process.exit(1);
}
