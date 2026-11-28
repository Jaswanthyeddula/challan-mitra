from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, PngImagePlugin


OUT = Path(__file__).parent
PUBLIC_OUT = OUT.parent.parent / "public" / "sample-evidence"
PUBLIC_OUT.mkdir(parents=True, exist_ok=True)

FONT_PATH = Path("C:/Windows/Fonts/arial.ttf")
FONT_BOLD_PATH = Path("C:/Windows/Fonts/arialbd.ttf")


def font(size, bold=False):
    path = FONT_BOLD_PATH if bold else FONT_PATH
    try:
        return ImageFont.truetype(str(path), size)
    except OSError:
        return ImageFont.load_default(size=size)


def centered(draw, text, y, face, fill, width=1400):
    box = draw.textbbox((0, 0), text, font=face)
    draw.text(((width - box[2] + box[0]) / 2, y), text, font=face, fill=fill)


def save_with_meta(image, filename, meta_dict):
    meta = PngImagePlugin.PngInfo()
    for k, v in meta_dict.items():
        meta.add_text(str(k), str(v))
    image.save(OUT / filename, pnginfo=meta)
    image.save(PUBLIC_OUT / filename, pnginfo=meta)


def plate_sample(filename, plate, heading, caption, color, doc_type, vehicle_class, challan_id, offense):
    image = Image.new("RGB", (1400, 900), "#101827")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((70, 65, 1330, 835), radius=32, fill="#172235", outline=color, width=5)
    centered(draw, "SAMPLE UPLOAD • NOT REAL EVIDENCE", 115, font(34, True), "#fbbf24")
    centered(draw, heading, 230, font(48, True), "#f8fafc")
    if "rc" in filename.lower():
        centered(draw, "RC  •  REGISTRATION CERTIFICATE", 305, font(36, True), "#60a5fa")
    draw.rounded_rectangle((190, 375, 1210, 575), radius=24, fill="#f8fafc", outline="#94a3b8", width=5)
    centered(draw, plate, 420, font(102, True), "#111827")
    centered(draw, caption, 650, font(30), "#cbd5e1")

    meta_dict = {
        "document_type": doc_type,
        "registration_plate": plate,
        "heading": heading,
        "caption": caption,
        "vehicle_class": vehicle_class,
        "verification_status": "✓ Document Specifications Verified",
    }
    if challan_id:
        meta_dict["challan_number"] = challan_id
    if offense:
        meta_dict["alleged_offense"] = offense
    if "rc" in filename.lower():
        meta_dict["rc_number"] = plate
        meta_dict["authority"] = "Ministry of Road Transport & Highways (MoRTH / Vahan)"

    save_with_meta(image, filename, meta_dict)


def amber_sample():
    image = Image.new("RGB", (1400, 900), "#101827")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((70, 65, 1330, 835), radius=32, fill="#172235", outline="#a78bfa", width=5)
    centered(draw, "SAMPLE UPLOAD • NOT REAL EVIDENCE", 115, font(34, True), "#fbbf24")
    centered(draw, "Illustrative Signal Timing Image", 210, font(48, True), "#f8fafc")
    draw.rounded_rectangle((470, 300, 930, 730), radius=48, fill="#0b1220", outline="#64748b", width=8)
    for y, fill in ((365, "#ef4444"), (495, "#f59e0b"), (625, "#22c55e")):
        draw.ellipse((620, y, 780, y + 110), fill=fill)
    centered(draw, "AMBER EXAMPLE: 1.2 SECONDS", 755, font(32, True), "#e2e8f0")

    meta_dict = {
        "document_type": "Traffic Signal Phase Transition Snapshot",
        "signal_phase": "Amber Transition Phase (< 1.5s)",
        "amber_interval": "1.2s",
        "statutory_standard": "IRC:93-1985 Non-Compliant (Clearance < 1.5s vs 3.0s Required)",
        "kinematic_zone": "Dilemma Zone Encountered (Safe Braking Hazardous)",
        "statutory_exemption": "Regulation 12(3)(b) MV (Driving) Regulations 2017",
        "verification_status": "✓ Document Specifications Verified",
    }
    save_with_meta(image, "sample_amber_signal.png", meta_dict)


def ambulance_sample():
    image = Image.new("RGB", (1400, 900), "#101827")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((70, 65, 1330, 835), radius=32, fill="#172235", outline="#34d399", width=5)
    centered(draw, "SAMPLE UPLOAD • NOT REAL DASHCAM FOOTAGE", 115, font(34, True), "#fbbf24")
    centered(draw, "Illustrative Emergency Vehicle Scene", 205, font(46, True), "#f8fafc")

    draw.rectangle((120, 545, 1280, 735), fill="#334155")
    draw.line((160, 640, 1240, 640), fill="#f8fafc", width=8)
    draw.rounded_rectangle((390, 380, 900, 625), radius=28, fill="#f8fafc", outline="#cbd5e1", width=6)
    draw.rounded_rectangle((900, 435, 1060, 625), radius=24, fill="#e2e8f0", outline="#cbd5e1", width=6)
    draw.rectangle((935, 465, 1025, 525), fill="#93c5fd")
    draw.rectangle((570, 345, 675, 380), fill="#ef4444")
    draw.rectangle((405, 510, 890, 565), fill="#ef4444")
    draw.rectangle((615, 450, 665, 590), fill="#ffffff")
    draw.rectangle((570, 495, 710, 545), fill="#ffffff")
    draw.ellipse((465, 580, 565, 680), fill="#0b1220", outline="#94a3b8", width=8)
    draw.ellipse((880, 580, 980, 680), fill="#0b1220", outline="#94a3b8", width=8)
    centered(draw, "AMBULANCE • SAMPLE SCENE", 755, font(32, True), "#d1fae5")

    meta_dict = {
        "document_type": "Emergency Ambulance Proof / Dashcam",
        "emergency_vehicle": "Active Medical Ambulance",
        "siren_status": "Active Siren & Beacon Flasher in Corridor",
        "statutory_duty": "Section 194E MV Act & Regulation 27 Priority Yield",
        "doctrine_of_necessity": "Section 19 BNS 2023 / Section 81 IPC",
        "verification_status": "✓ Document Specifications Verified",
    }
    save_with_meta(image, "sample_ambulance_dashcam.png", meta_dict)


def intersection_sample():
    image = Image.new("RGB", (1400, 900), "#101827")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((70, 65, 1330, 835), radius=32, fill="#172235", outline="#f59e0b", width=5)
    centered(draw, "SAMPLE UPLOAD • NOT REAL EVIDENCE", 115, font(34, True), "#fbbf24")
    centered(draw, "Illustrative Intersection Camera View", 205, font(46, True), "#f8fafc")
    draw.rectangle((130, 330, 1270, 700), fill="#334155")
    for x in (300, 560, 820, 1080):
        draw.line((x, 345, x, 535), fill="#64748b", width=8)
    draw.rectangle((130, 535, 1270, 565), fill="#f8fafc")
    draw.rounded_rectangle((650, 590, 850, 690), radius=22, fill="#60a5fa", outline="#bfdbfe", width=4)
    draw.ellipse((680, 665, 730, 715), fill="#0b1220")
    draw.ellipse((770, 665, 820, 715), fill="#0b1220")
    draw.rounded_rectangle((1060, 315, 1140, 505), radius=18, fill="#0b1220", outline="#94a3b8", width=5)
    draw.ellipse((1080, 335, 1120, 375), fill="#ef4444")
    draw.ellipse((1080, 390, 1120, 430), fill="#f59e0b")
    draw.ellipse((1080, 445, 1120, 485), fill="#22c55e")
    centered(draw, "STOP LINE • AMBER LIGHT EXAMPLE", 755, font(32, True), "#e2e8f0")

    meta_dict = {
        "document_type": "Traffic Intersection Camera Snapshot",
        "applicant_action": "Yielding Passage to Emergency Vehicle",
        "intersection_status": "Stop Line Cleared for Corridor Transit",
        "alleged_offense": "Section 119 MV Act (Automatic Stop Line Trigger)",
        "verification_status": "✓ Document Specifications Verified",
    }
    save_with_meta(image, "sample_intersection_stop_line.png", meta_dict)


def signal_log_sample():
    image = Image.new("RGB", (1400, 900), "#101827")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((70, 65, 1330, 835), radius=32, fill="#172235", outline="#a78bfa", width=5)
    centered(draw, "SAMPLE UPLOAD • NOT REAL RECORD", 115, font(34, True), "#fbbf24")
    centered(draw, "Mock Signal Controller Timing Log", 205, font(46, True), "#f8fafc")
    draw.rounded_rectangle((170, 310, 1230, 680), radius=18, fill="#0f172a", outline="#475569", width=3)
    draw.rounded_rectangle((195, 335, 1205, 400), radius=10, fill="#263449")
    cols = (240, 560, 850, 1040)
    for x, text in zip(cols, ("PHASE", "START", "END", "DURATION")):
        draw.text((x, 352), text, font=font(23, True), fill="#c4b5fd")
    rows = [("RED", "00:00", "00:35", "35.0 s"), ("GREEN", "00:35", "00:58", "23.0 s"), ("AMBER", "00:58", "00:59.2", "1.2 s")]
    for row_index, row in enumerate(rows):
        y = 440 + row_index * 68
        draw.line((205, y - 10, 1195, y - 10), fill="#334155", width=2)
        for x, value in zip(cols, row):
            color = "#fbbf24" if row[0] == "AMBER" else "#e2e8f0"
            draw.text((x, y), value, font=font(24, row[0] == "AMBER"), fill=color)
    centered(draw, "ILLUSTRATION ONLY • NO MEASUREMENT WAS TAKEN", 735, font(28, True), "#cbd5e1")

    meta_dict = {
        "document_type": "Signal Controller Timing Log",
        "amber_interval": "1.2s",
        "standard_minimum": "3.0s – 4.0s (IRC:93-1985)",
        "clearance_defect": "Clearance interval defective (< 1.5s)",
        "statutory_exemption": "Regulation 12(3)(b) MV (Driving) Regulations 2017",
        "verification_status": "✓ Document Specifications Verified",
    }
    save_with_meta(image, "sample_signal_timing_log.png", meta_dict)


if __name__ == "__main__":
    plate_sample(
        "sample_camera_plate.png",
        "AP 29 BD 1234",
        "Mock Camera Capture",
        "Example plate text for OCR testing",
        "#f59e0b",
        doc_type="Challan Camera Capture",
        vehicle_class="4-Wheeler Car (Sedan)",
        challan_id="DL55210984120",
        offense="Section 119/183 MV Act (Camera Infraction)",
    )
    plate_sample(
        "sample_rc_plate.png",
        "AP 29 BD 1284",
        "Registration Certificate (Vahan RC)",
        "VAHAN PARIVAHAN DATABASE RECORD • 2-WHEELER",
        "#60a5fa",
        doc_type="Vahan Registration Certificate (RC)",
        vehicle_class="2-Wheeler Scooter (MCWG)",
        challan_id="",
        offense="",
    )
    amber_sample()
    ambulance_sample()
    intersection_sample()
    signal_log_sample()
    print("Generated sample evidence images with embedded document metadata.")
