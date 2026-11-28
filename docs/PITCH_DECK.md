# ChallanMitra: Prototype Brief

**Track:** Civic services  
**Product stage:** Working prototype

## The problem

Drivers who want to challenge a traffic challan may struggle to describe what happened and turn that account into a written draft. This prototype tests a voice-assisted starting point for that process.

## The prototype

ChallanMitra accepts a typed or spoken grievance, classifies it against a small set of local rules, and prepares a draft petition for review. It includes sample cases for emergency vehicle yielding, plate text mismatch, and amber signal concerns. Users can upload images for browser OCR and print or copy the generated draft.

## Product flow

1. The user speaks or types what happened.
2. The user reviews the transcript and enters vehicle or notice details.
3. The local rules engine creates an illustrative draft based on recognized phrases.
4. The user reviews the draft and decides what to do next.

## What is implemented

- Browser speech recognition, when supported by the device and browser.
- A deterministic local classifier and plate-text comparison helper.
- Hindi and Telugu spoken explanations using browser speech synthesis.
- Image upload, OCR attempts, petition preview, copy, and print actions.

## What is not implemented

- Court or government data access, filing, and case tracking.
- Automated legal research or verification of current law.
- Guided voice interviews, noise filtering, or recognition confidence handling.
- Direct Wispr Flow or Gemini integration.
- Authentication of evidence or guarantees about legal outcomes.

## Validation plan

The current tests cover software behavior in the local rules engine. Next, test speech and document workflows with drivers, review legal content with qualified counsel, and measure task completion and comprehension before making impact claims.
