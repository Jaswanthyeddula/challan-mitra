# ChallanMitra

**Track:** Civic services  
**Status:** Working prototype

## Problem

Drivers who believe a traffic challan is incorrect may find it difficult to explain the incident and prepare a clear written dispute. ChallanMitra explores whether a short voice or text description can make that first drafting step easier.

## What the prototype does

- Accepts a typed grievance or browser speech recognition input, where supported.
- Lets the user select English/Hinglish, Hindi, or Telugu for speech recognition.
- Uses a deterministic local rules engine to classify a few example grievance types and prepare a draft response.
- Includes three demonstration presets: emergency vehicle yield, plate mismatch, and amber signal timing.
- Accepts image uploads and attempts OCR in the browser when Tesseract.js assets are available.
- Displays a draft petition that the user can review, copy, or print to PDF.

## How the prototype works

The server runs a small set of phrase-matching rules. It does not use a generative model, retrieve current legal sources, or connect to a court. Browser speech recognition and OCR depend on browser support and network access. The plate comparison checks text for character differences; it does not determine vehicle class from an image.

Presets and evidence illustrations contain sample values. They are for demonstration and do not represent a real challan, uploaded proof, or verified legal outcome. OCR results and generated legal text require user review.

## Current limitations

- No guided spoken follow-up questions.
- No direct Wispr Flow or Gemini integration.
- No official challan lookup, court filing, or case status tracking.
- No verification of uploaded documents, vehicle class, signal timing, or legal eligibility.
- No supported claim that a petition will be accepted or a fine dismissed.
- Speech recognition availability and accuracy vary by browser, device, language, and environment.

## Validation

The test suite checks the rules engine's phrase classification, output structure, and plate comparison behavior. Passing tests do not validate legal interpretations, statutory citations, or outcomes in court.

## Next steps

Test the workflow with drivers, confirm each legal mapping with qualified counsel and current official sources, improve language and speech support, and replace sample evidence screens with results based only on user-provided material.
