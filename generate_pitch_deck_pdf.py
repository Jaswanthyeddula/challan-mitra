import os
import sys
from reportlab.lib.pagesizes import letter, landscape, A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super(NumberedCanvas, self).__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super(NumberedCanvas, self).showPage()
        super(NumberedCanvas, self).save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748b"))
        
        # Header (pages after title)
        if self._pageNumber > 1:
            self.drawString(50, 560, "ChallanMitra (చలాన్‌మిత్ర) — Pitch Deck & Executive Submission")
            self.drawRightString(792, 560, "Virtual Traffic Court Dispute Platform • vcourts.gov.in")
            self.setStrokeColor(colors.HexColor("#cbd5e1"))
            self.setLineWidth(0.5)
            self.line(50, 552, 792, 552)

        # Footer (all pages)
        self.setStrokeColor(colors.HexColor("#cbd5e1"))
        self.setLineWidth(0.5)
        self.line(50, 40, 792, 40)
        self.drawString(50, 28, "CONFIDENTIAL & PROPRIETARY — FOR HACKATHON EVALUATION ONLY")
        page_text = f"Slide {self._pageNumber} of {page_count}"
        self.drawRightString(792, 28, page_text)
        self.restoreState()

def build_pdf(filename="ChallanMitra_Pitch_Deck.pdf"):
    # Landscape A4: 842 x 595 points
    doc = SimpleDocTemplate(
        filename,
        pagesize=landscape(A4),
        leftMargin=50,
        rightMargin=50,
        topMargin=55,
        bottomMargin=50
    )

    styles = getSampleStyleSheet()

    # Custom styles
    title_style = ParagraphStyle(
        'CoverTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=32,
        leading=38,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=8
    )

    subtitle_style = ParagraphStyle(
        'CoverSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=14,
        leading=20,
        textColor=colors.HexColor("#475569"),
        spaceAfter=15
    )

    section_badge = ParagraphStyle(
        'SectionBadge',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#d97706"),
        textTransform='uppercase',
        spaceAfter=4
    )

    slide_heading = ParagraphStyle(
        'SlideHeading',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=20,
        leading=24,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=6
    )

    slide_subheading = ParagraphStyle(
        'SlideSubHeading',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#64748b"),
        spaceAfter=14
    )

    body_style = ParagraphStyle(
        'SlideBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#1e293b")
    )

    bold_body = ParagraphStyle(
        'SlideBoldBody',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#0f172a")
    )

    bullet_style = ParagraphStyle(
        'SlideBullet',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=12.5,
        textColor=colors.HexColor("#334155"),
        leftIndent=12,
        firstLineIndent=-8,
        spaceAfter=4
    )

    table_header = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#0f172a")
    )

    table_cell = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#334155")
    )

    story = []

    # =========================================================================
    # SLIDE 1: Cover & Executive Summary
    # =========================================================================
    story.append(Paragraph("HACKATHON SUBMISSION DECK • VOICE-FIRST LEGAL TECHNOLOGY", section_badge))
    story.append(Paragraph("ChallanMitra <font color='#64748b' size='20'>(చలాన్‌మిత్ర)</font>", title_style))
    story.append(Paragraph(
        "A Voice-First Traffic Dispute Assistant & Virtual Court Petition Generator for <b>vcourts.gov.in</b>.<br/>"
        "<i>Transforming spoken vernacular grievances into court-admissible petitions with zero typing.</i>",
        subtitle_style
    ))
    story.append(Spacer(1, 10))

    # 3 Summary Cards
    card1 = [
        Paragraph("<b>01. 100% VOICE-DRIVEN</b>", ParagraphStyle('C1', parent=bold_body, textColor=colors.HexColor("#d97706"))),
        Paragraph("Speaks and understands 5 Indian languages (English, Hindi, Telugu, Kannada, Tamil). Automatically parses plate numbers and notice IDs without typing on mobile screens.", bullet_style)
    ]
    card2 = [
        Paragraph("<b>02. DETERMINISTIC LAW</b>", ParagraphStyle('C2', parent=bold_body, textColor=colors.HexColor("#059669"))),
        Paragraph("Zero legal hallucinations. Powered by primary statutory provisions: Section 194E, Rule 50 CMVR, Regulation 27, Doctrine of Necessity (Sec 19 BNS), and IRC:93 / IRC:67 standards.", bullet_style)
    ]
    card3 = [
        Paragraph("<b>03. ZERO CLOUD RUNNING COST</b>", ParagraphStyle('C3', parent=bold_body, textColor=colors.HexColor("#2563eb"))),
        Paragraph("Runs entirely offline and locally using browser speech APIs and lightweight JavaScript logic. Zero cloud token bills, zero external API latency, 100% citizen privacy.", bullet_style)
    ]

    exec_table = Table([[card1, card2, card3]], colWidths=[240, 240, 240])
    exec_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f8fafc")),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#e2e8f0")),
        ('TOPPADDING', (0,0), (-1,-1), 10),
        ('BOTTOMPADDING', (0,0), (-1,-1), 10),
        ('LEFTPADDING', (0,0), (-1,-1), 12),
        ('RIGHTPADDING', (0,0), (-1,-1), 12),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(exec_table)

    story.append(Spacer(1, 15))
    meta_box = [
        [
            Paragraph("<b>Target Domain:</b> Indian Motor Vehicles Law", body_style),
            Paragraph("<b>Integration:</b> Virtual Courts (vcourts.gov.in)", body_style),
            Paragraph("<b>Languages:</b> EN, HI, TE, KN, TA", body_style),
            Paragraph("<b>Status:</b> Working Prototype Live", body_style)
        ]
    ]
    meta_table = Table(meta_box, colWidths=[185, 185, 185, 185])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f1f5f9")),
        ('PADDING', (0,0), (-1,-1), 6),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
    ]))
    story.append(meta_table)
    story.append(PageBreak())

    # =========================================================================
    # SLIDE 2: Problem & Solution
    # =========================================================================
    story.append(Paragraph("THE SYSTEMIC CHALLENGE & OUR ANSWER", section_badge))
    story.append(Paragraph("Problem & Solution: The Automated Penalty Dilemma", slide_heading))
    story.append(Paragraph("Who has the problem and how ChallanMitra systematically resolves it without advocate expense.", slide_subheading))

    prob_cell = [
        Paragraph("<b>THE PROBLEM: Automated Injustice on Indian Roads</b>", ParagraphStyle('PHeader', parent=bold_body, textColor=colors.HexColor("#dc2626"))),
        Spacer(1, 4),
        Paragraph("• <b>40M+ Electronic Challans Annually:</b> High-speed ITMS & ANPR cameras issue massive volumes of penalties with zero contextual human review.", bullet_style),
        Paragraph("• <b>Penalizing Life-Saving Actions (Sec 194E):</b> Drivers crossing a stop line to yield to an active emergency ambulance are automatically fined ₹1,000 for red-light jumping, despite yielding being a mandatory statutory duty under Section 194E & Regulation 27.", bullet_style),
        Paragraph("• <b>Mechanical OCR Misidentification (Rule 50 CMVR):</b> Optical character cameras confuse letters (3 vs 8, D vs 0), levying 4-wheeler car penalties on 2-wheeler scooter owners.", bullet_style),
        Paragraph("• <b>Amber Dilemma & Obscured Signage Traps:</b> Abrupt amber signals shorter than 1.5s (violating IRC:93) or speed limit signs hidden by overgrown trees (violating Section 116) penalize innocent drivers.", bullet_style),
        Paragraph("• <b>The Legal Cost Asymmetry:</b> Hiring an advocate costs ₹3,000–₹5,000 to challenge a ₹1,000 fine. 85%+ commuters simply pay unjust penalties or suffer license suspensions.", bullet_style)
    ]

    sol_cell = [
        Paragraph("<b>THE SOLUTION: ChallanMitra Voice Legal Engine</b>", ParagraphStyle('SHeader', parent=bold_body, textColor=colors.HexColor("#059669"))),
        Spacer(1, 4),
        Paragraph("• <b>Voice-First Intake in Native Languages:</b> Drivers simply speak their grievance in Hindi, Telugu, Tamil, Kannada, or English. No complex legal phrasing needed.", bullet_style),
        Paragraph("• <b>Deterministic Statutory Triage:</b> Instantly evaluates factual grievances against primary statutes: Section 194E (Emergency Priority), Regulation 27 (Right of Way), Rule 50 CMVR (Display Standards), Section 63 BSA (Camera Authenticity), Section 19 BNS (Necessity), and IRC:93 / IRC:67.", bullet_style),
        Paragraph("• <b>Dynamic Evidence Verification:</b> Analyzes traffic snapshots, Vahan RC records, and dashcam clips to inspect optical discrepancies and beacon activity without human error.", bullet_style),
        Paragraph("• <b>Official Court-Ready Petition:</b> Formats a formal A4 judicial petition with Cause Title, Facts, Grounds, Annexures, and Prayer ready for 1-click filing on <b>vcourts.gov.in</b>.", bullet_style),
        Paragraph("• <b>Vernacular Audio Readback:</b> Explains the legal defense aloud in the citizen's own mother tongue so they understand their rights before filing.", bullet_style)
    ]

    comp_table = Table([[prob_cell, sol_cell]], colWidths=[360, 360])
    comp_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (0,0), colors.HexColor("#fff1f2")),
        ('BACKGROUND', (1,0), (1,0), colors.HexColor("#f0fdf4")),
        ('BOX', (0,0), (0,0), 0.5, colors.HexColor("#fecdd3")),
        ('BOX', (1,0), (1,0), 0.5, colors.HexColor("#bbf7d0")),
        ('PADDING', (0,0), (-1,-1), 12),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(comp_table)
    story.append(PageBreak())

    # =========================================================================
    # SLIDE 3: Who It Is For & Market Sizing
    # =========================================================================
    story.append(Paragraph("TARGET BENEFICIARIES & MARKET OPPORTUNITY", section_badge))
    story.append(Paragraph("Who It Is For & Market Sizing (TAM / SAM / SOM)", slide_heading))
    story.append(Paragraph("Quantifying the addressable audience across Indian private and commercial mobility.", slide_subheading))

    u1 = [
        Paragraph("<b>1. Urban Commuters (B2C)</b>", bold_body),
        Paragraph("Private car and 2-wheeler owners in high-surveillance metro corridors (Delhi NCR, Bengaluru, Hyderabad, Mumbai, Chennai) who face regular automated camera challans.", bullet_style)
    ]
    u2 = [
        Paragraph("<b>2. Gig & Commercial Drivers</b>", bold_body),
        Paragraph("5M+ Uber, Ola, Rapido, Swiggy, and Zomato partners whose daily livelihoods depend on unblocked commercial driving licenses and clean RC records.", bullet_style)
    ]
    u3 = [
        Paragraph("<b>3. Fleets & Logistics (B2B)</b>", bold_body),
        Paragraph("Commercial logistics and taxi fleet owners managing 10 to 500 vehicles who suffer recurring bulk camera transcription glitches and route delays.", bullet_style)
    ]

    user_table = Table([[u1, u2, u3]], colWidths=[240, 240, 240])
    user_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f8fafc")),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#e2e8f0")),
        ('PADDING', (0,0), (-1,-1), 10),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(user_table)
    story.append(Spacer(1, 14))

    m1 = [
        Paragraph("<b>TOTAL ADDRESSABLE (TAM)</b>", ParagraphStyle('M1', parent=bold_body, textColor=colors.HexColor("#1d4ed8"))),
        Paragraph("<b>340 Million+ Motor Vehicles</b>", ParagraphStyle('MV', fontName='Helvetica-Bold', fontSize=14, leading=17, textColor=colors.HexColor("#0f172a"))),
        Paragraph("Over 40 Million electronic challans issued annually across Indian states. ₹3,000+ Crore ($360M) in annual traffic penalties issued nationwide.", bullet_style)
    ]
    m2 = [
        Paragraph("<b>SERVICEABLE ADDRESSABLE (SAM)</b>", ParagraphStyle('M2', parent=bold_body, textColor=colors.HexColor("#4338ca"))),
        Paragraph("<b>65 Million Vehicles</b>", ParagraphStyle('MV2', fontName='Helvetica-Bold', fontSize=14, leading=17, textColor=colors.HexColor("#0f172a"))),
        Paragraph("Motorists in top 20 metropolitan cities under automated ITMS/ANPR camera surveillance. ~12M automated challans eligible for statutory dispute annually.", bullet_style)
    ]
    m3 = [
        Paragraph("<b>SERVICEABLE OBTAINABLE (SOM)</b>", ParagraphStyle('M3', parent=bold_body, textColor=colors.HexColor("#047857"))),
        Paragraph("<b>1.5 Million Disputed Challans</b>", ParagraphStyle('MV3', fontName='Helvetica-Bold', fontSize=14, leading=17, textColor=colors.HexColor("#0f172a"))),
        Paragraph("Targeted Year 1–2 adoption across high-enforcement tech corridors: Bengaluru, Delhi NCR, and Hyderabad via driver unions and communities.", bullet_style)
    ]

    metric_table = Table([[m1, m2, m3]], colWidths=[240, 240, 240])
    metric_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (0,0), colors.HexColor("#eff6ff")),
        ('BACKGROUND', (1,0), (1,0), colors.HexColor("#eef2ff")),
        ('BACKGROUND', (2,0), (2,0), colors.HexColor("#ecfdf5")),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('PADDING', (0,0), (-1,-1), 10),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(metric_table)
    story.append(PageBreak())

    # =========================================================================
    # SLIDE 4: Dependencies, Cost & Outage Resilience
    # =========================================================================
    story.append(Paragraph("ARCHITECTURAL RESILIENCE & ZERO-COST OPERATION", section_badge))
    story.append(Paragraph("What It Depends On & Outage/Cost Mitigation", slide_heading))
    story.append(Paragraph("Technical dependencies, AI models, and explicit safeguards if services become costly or fail.", slide_subheading))

    dep_headers = [
        Paragraph("<b>Component</b>", table_header),
        Paragraph("<b>Technology Used</b>", table_header),
        Paragraph("<b>Potential Failure / Cost Surge Risk</b>", table_header),
        Paragraph("<b>Architectural Safeguard & Fallback Mitigation</b>", ParagraphStyle('THG', parent=table_header, textColor=colors.HexColor("#047857")))
    ]

    dep_rows = [
        dep_headers,
        [
            Paragraph("<b>Speech-to-Text (STT)</b>", table_cell),
            Paragraph("Browser-Native Web Speech API (webkitSpeechRecognition)", table_cell),
            Paragraph("Cloud speech APIs charge per minute and fail when cellular data drops.", table_cell),
            Paragraph("<b>Client-Side Native Speech:</b> Zero cloud API token bills (₹0.00). Integrated WebAssembly fallback (Whisper-Web / Vosk) ensures offline execution on low-bandwidth devices.", table_cell)
        ],
        [
            Paragraph("<b>Legal Intelligence Engine</b>", table_cell),
            Paragraph("Deterministic Statutory Decision Tree (Pure Node.js / JS)", table_cell),
            Paragraph("Commercial LLMs charge per query token, experience latency spikes, and hallucinate non-existent law.", table_cell),
            Paragraph("<b>Zero LLM Dependency:</b> 100% deterministic local rules mapped directly to gazetted Motor Vehicles Act sections. Zero per-query inference fees. Never hallucinates.", table_cell)
        ],
        [
            Paragraph("<b>Vernacular Voice (TTS)</b>", table_cell),
            Paragraph("Native SpeechSynthesis API (en-IN, hi-IN, te-IN, kn-IN, ta-IN)", table_cell),
            Paragraph("Third-party neural voice clouds charge per character and add latency.", table_cell),
            Paragraph("<b>Native Device Synthesis:</b> Uses OS-embedded regional voice profiles with local phonetic text fallbacks. Zero external voice cloud fees.", table_cell)
        ],
        [
            Paragraph("<b>Virtual Court Filing</b>", table_cell),
            Paragraph("Sanctioned Citizen Upload on vcourts.gov.in", table_cell),
            Paragraph("Government portals change layouts, rotate CAPTCHAs, or block automated bots.", table_cell),
            Paragraph("<b>Zero Scraping / Sanctioned Path:</b> ChallanMitra never intercepts or scrapes government networks. It generates standardized A4 PDF petitions that citizens submit directly.", table_cell)
        ]
    ]

    dep_table = Table(dep_rows, colWidths=[110, 160, 200, 250])
    dep_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#f1f5f9")),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('PADDING', (0,0), (-1,-1), 7),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor("#f8fafc")]),
    ]))
    story.append(dep_table)
    story.append(PageBreak())

    # =========================================================================
    # SLIDE 5: Business Model & Unit Economics
    # =========================================================================
    story.append(Paragraph("SUSTAINABLE UNIT ECONOMICS & REVENUE STREAMS", section_badge))
    story.append(Paragraph("Business Model & High-Margin Monetization", slide_heading))
    story.append(Paragraph("Dual-tier revenue model balancing civic social impact with enterprise B2B recurring contracts.", slide_subheading))

    bm1 = [
        Paragraph("<b>CITIZEN FREEMIUM (B2C)</b>", ParagraphStyle('BM1', parent=bold_body, textColor=colors.HexColor("#d97706"))),
        Paragraph("<b>Democratic Access for Commuters</b>", bold_body),
        Spacer(1, 4),
        Paragraph("• <b>Free Tier (Social Mission):</b> 1 free dispute petition per month + unlimited voice triage and statutory defense check (Democratic access).", bullet_style),
        Paragraph("• <b>ChallanMitra Pro (₹99 / year):</b> Unlimited dispute petitions, family multi-vehicle tracking (up to 4 vehicles), automated e-challan SMS monitoring, and 1-click A4 PDF bundle export.", bullet_style),
        Paragraph("• <b>Conversion Funnel:</b> Projected 3.5% conversion of free triage users into annual Pro subscribers.", bullet_style)
    ]

    bm2 = [
        Paragraph("<b>COMMERCIAL FLEET SAAS (B2B)</b>", ParagraphStyle('BM2', parent=bold_body, textColor=colors.HexColor("#2563eb"))),
        Paragraph("<b>Compliance for Fleets & Aggregators</b>", bold_body),
        Spacer(1, 4),
        Paragraph("• <b>Batch Audit Dashboard:</b> Daily automated audit of commercial fleet plates against Vahan and e-challan databases to catch camera OCR misreads before fines compound.", bullet_style),
        Paragraph("• <b>Pricing:</b> <b>₹29 per contested challan</b> or <b>₹1,999/month per 100 vehicles</b>.", bullet_style),
        Paragraph("• <b>Target Customers:</b> Intra-city delivery fleets (Porter, Blowhorn, Dunzo), cab aggregators, and corporate employee transport operators.", bullet_style)
    ]

    bm_table = Table([[bm1, bm2]], colWidths=[360, 360])
    bm_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f8fafc")),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#e2e8f0")),
        ('PADDING', (0,0), (-1,-1), 12),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(bm_table)
    story.append(Spacer(1, 14))

    ue1 = [
        Paragraph("<b>COST TO SERVE PER USER</b>", table_header),
        Paragraph("<b>~₹0.00 / Query</b>", ParagraphStyle('U1', fontName='Helvetica-Bold', fontSize=12, leading=15, textColor=colors.HexColor("#047857"))),
        Paragraph("Client-side speech + deterministic local engine requires zero paid cloud API tokens.", bullet_style)
    ]
    ue2 = [
        Paragraph("<b>SERVER OVERHEAD</b>", table_header),
        Paragraph("<b>~₹1,500 / month</b>", ParagraphStyle('U2', fontName='Helvetica-Bold', fontSize=12, leading=15, textColor=colors.HexColor("#0f172a"))),
        Paragraph("Lightweight Node.js instance serves 50,000+ monthly active web sessions with ease.", bullet_style)
    ]
    ue3 = [
        Paragraph("<b>GROSS MARGIN</b>", table_header),
        Paragraph("<b>> 92% Gross Margin</b>", ParagraphStyle('U3', fontName='Helvetica-Bold', fontSize=12, leading=15, textColor=colors.HexColor("#d97706"))),
        Paragraph("High-margin SaaS profile due to virtually non-existent marginal variable compute cost.", bullet_style)
    ]

    ue_table = Table([[ue1, ue2, ue3]], colWidths=[240, 240, 240])
    ue_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f1f5f9")),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('PADDING', (0,0), (-1,-1), 10),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(ue_table)
    story.append(PageBreak())

    # =========================================================================
    # SLIDE 6: Launch & Go-To-Market Plan
    # =========================================================================
    story.append(Paragraph("DISTRIBUTION ROADMAP & SCALING STRATEGY", section_badge))
    story.append(Paragraph("Launch Plan: How We Will Reach First Users and Grow", slide_heading))
    story.append(Paragraph("Three-phase execution strategy from hyper-local beachhead to nationwide distribution.", slide_subheading))

    p1 = [
        Paragraph("<b>PHASE 1: MONTHS 1–3</b>", ParagraphStyle('P1H', parent=bold_body, textColor=colors.HexColor("#d97706"))),
        Paragraph("<b>Hyper-Local Beachhead & Viral Content</b>", bold_body),
        Spacer(1, 4),
        Paragraph("• <b>Viral Awareness Campaign:</b> Release high-impact bite-sized content on Reddit (r/bangalore, r/delhi), Twitter/X, and YouTube: <i>'Fined ₹1,000 for saving an ambulance? Here is Section 194E.'</i>", bullet_style),
        Paragraph("• <b>Driver Association Alliances:</b> Partner with auto-rickshaw unions and cab driver associations at major CNG filling stations with QR-code posters.", bullet_style),
        Paragraph("• <b>Milestone:</b> 10,000 disputed petitions drafted; establish community trust and word-of-mouth.", bullet_style)
    ]

    p2 = [
        Paragraph("<b>PHASE 2: MONTHS 4–8</b>", ParagraphStyle('P2H', parent=bold_body, textColor=colors.HexColor("#2563eb"))),
        Paragraph("<b>Gig Economy & Platform Alliances</b>", bold_body),
        Spacer(1, 4),
        Paragraph("• <b>Delivery Fleet Alliances:</b> Integrate with gig driver onboarding hubs (Swiggy, Rapido, Zomato) where pending challans cause account deactivations.", bullet_style),
        Paragraph("• <b>Automotive Platform Integrations:</b> Partner with used-car platforms (Cars24, Spinny) and insurance renewal portals where clear challan records are mandatory.", bullet_style),
        Paragraph("• <b>Milestone:</b> 150,000 active vehicle owners; initiate B2B fleet pilot contracts.", bullet_style)
    ]

    p3 = [
        Paragraph("<b>PHASE 3: MONTHS 9–18</b>", ParagraphStyle('P3H', parent=bold_body, textColor=colors.HexColor("#047857"))),
        Paragraph("<b>Pan-India Expansion & WhatsApp Flow</b>", bold_body),
        Spacer(1, 4),
        Paragraph("• <b>WhatsApp Bot Launch:</b> Commuters forward e-challan SMS or voice notes directly to a WhatsApp business number and receive a petition PDF in 10 seconds.", bullet_style),
        Paragraph("• <b>12 Indian Languages:</b> Expand vernacular voice support to Marathi, Gujarati, Bengali, Punjabi, Malayalam, and Odia.", bullet_style),
        Paragraph("• <b>Milestone:</b> 1.5M annual petitions filed; national civic legal companion.", bullet_style)
    ]

    phase_table = Table([[p1, p2, p3]], colWidths=[240, 240, 240])
    phase_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f8fafc")),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#e2e8f0")),
        ('PADDING', (0,0), (-1,-1), 10),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(phase_table)
    story.append(Spacer(1, 14))

    # Distribution channels summary
    summary_box = [
        [
            Paragraph("<b>Key Growth Flywheel:</b> Every successfully dismissed challan generates word-of-mouth in driver WhatsApp groups and cab stands, driving organic customer acquisition cost (CAC) toward zero.", body_style)
        ]
    ]
    summary_table = Table(summary_box, colWidths=[720])
    summary_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f0fdf4")),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#86efac")),
        ('PADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(summary_table)
    story.append(PageBreak())

    # =========================================================================
    # SLIDE 7: Competitive Moat & Summary
    # =========================================================================
    story.append(Paragraph("THE COMPETITIVE EDGE & CLOSING THESIS", section_badge))
    story.append(Paragraph("Why ChallanMitra Wins: The Unfair Advantage", slide_heading))
    story.append(Paragraph("Direct comparison against traditional advocates and generic AI chatbots.", slide_subheading))

    c_headers = [
        Paragraph("<b>Dimension</b>", table_header),
        Paragraph("<b>Traditional Advocates</b>", table_header),
        Paragraph("<b>Generic AI (ChatGPT / Claude)</b>", table_header),
        Paragraph("<b>ChallanMitra (Our Advantage)</b>", ParagraphStyle('THC', parent=table_header, textColor=colors.HexColor("#047857")))
    ]

    c_rows = [
        c_headers,
        [
            Paragraph("<b>Cost per Dispute</b>", table_cell),
            Paragraph("₹3,000 – ₹5,000 per case", table_cell),
            Paragraph("$20/mo subscription", table_cell),
            Paragraph("<b>100% Free / ₹99 per year</b>", table_cell)
        ],
        [
            Paragraph("<b>Time to Draft</b>", table_cell),
            Paragraph("3 to 7 working days", table_cell),
            Paragraph("1–2 minutes (unverified)", table_cell),
            Paragraph("<b>Instant (< 30 seconds)</b>", table_cell)
        ],
        [
            Paragraph("<b>Input Interface</b>", table_cell),
            Paragraph("In-person office visits", table_cell),
            Paragraph("English text prompts", table_cell),
            Paragraph("<b>Voice-First in 5 Indian Languages</b>", table_cell)
        ],
        [
            Paragraph("<b>Legal Accuracy</b>", table_cell),
            Paragraph("High, but commercially unviable for ₹1k fine", table_cell),
            Paragraph("Prone to legal hallucinations and repealed acts", table_cell),
            Paragraph("<b>100% Deterministic Primary Statutes</b>", table_cell)
        ],
        [
            Paragraph("<b>Output Quality</b>", table_cell),
            Paragraph("Paper legal notice", table_cell),
            Paragraph("Raw markdown chat reply", table_cell),
            Paragraph("<b>Official A4 vcourts.gov.in Judicial Petition</b>", table_cell)
        ],
        [
            Paragraph("<b>Privacy & Offline</b>", table_cell),
            Paragraph("Manual document physical sharing", table_cell),
            Paragraph("Cloud LLM data retention risk", table_cell),
            Paragraph("<b>Local, Zero-Key, Private Operation</b>", table_cell)
        ]
    ]

    c_table = Table(c_rows, colWidths=[120, 190, 200, 210])
    c_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#f1f5f9")),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('BACKGROUND', (3,1), (3,-1), colors.HexColor("#f0fdf4")),
        ('PADDING', (0,0), (-1,-1), 6),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('ROWBACKGROUNDS', (0,1), (2,-1), [colors.white, colors.HexColor("#f8fafc")]),
    ]))
    story.append(c_table)

    story.append(Spacer(1, 14))
    close_card = [
        [
            Paragraph(
                "<b>The Closing Thesis:</b> Automated traffic enforcement is scaling rapidly across India, but citizens' ability to defend their statutory rights has lagged far behind. <b>ChallanMitra</b> bridges this critical access gap—turning voice into justice, completely offline, for 300 million Indian motorists.",
                ParagraphStyle('CC', parent=body_style, fontSize=9.5, leading=14, textColor=colors.HexColor("#0f172a"))
            )
        ]
    ]
    close_table = Table(close_card, colWidths=[720])
    close_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#fef3c7")),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#fde68a")),
        ('PADDING', (0,0), (-1,-1), 10),
    ]))
    story.append(close_table)

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"PDF built successfully: {filename}")

if __name__ == '__main__':
    out_file = sys.argv[1] if len(sys.argv) > 1 else "ChallanMitra_Pitch_Deck.pdf"
    build_pdf(out_file)
