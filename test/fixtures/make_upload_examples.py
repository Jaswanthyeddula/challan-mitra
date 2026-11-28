from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


OUT = Path(__file__).parent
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


def plate_sample(filename, plate, heading, caption, color):
    image = Image.new("RGB", (1400, 900), "#101827")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((70, 65, 1330, 835), radius=32, fill="#172235", outline=color, width=5)
    centered(draw, "SAMPLE UPLOAD • NOT REAL EVIDENCE", 115, font(34, True), "#fbbf24")
    centered(draw, heading, 230, font(48, True), "#f8fafc")
    if filename == "sample_rc_plate.png":
        centered(draw, "RC  •  REGISTRATION CERTIFICATE", 305, font(36, True), "#60a5fa")
    draw.rounded_rectangle((190, 375, 1210, 575), radius=24, fill="#f8fafc", outline="#94a3b8", width=5)
    centered(draw, plate, 420, font(102, True), "#111827")
    centered(draw, caption, 650, font(30), "#cbd5e1")
    image.save(OUT / filename)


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
    image.save(OUT / "sample_amber_signal.png")


def ambulance_sample():
    image = Image.new("RGB", (1400, 900), "#101827")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((70, 65, 1330, 835), radius=32, fill="#172235", outline="#34d399", width=5)
    centered(draw, "SAMPLE UPLOAD • NOT REAL DASHCAM FOOTAGE", 115, font(34, True), "#fbbf24")
    centered(draw, "Illustrative Emergency Vehicle Scene", 205, font(46, True), "#f8fafc")

    # Draw a simple, unmistakably illustrative ambulance on a road.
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
    image.save(OUT / "sample_ambulance_dashcam.png")


if __name__ == "__main__":
    plate_sample(
        "sample_camera_plate.png",
        "AP 29 BD 1234",
        "Mock Camera Capture",
        "Example plate text for OCR testing",
        "#f59e0b",
    )
    plate_sample(
        "sample_rc_plate.png",
        "AP 29 BD 1284",
        "Mock RC Document",
        "Example plate text for OCR testing",
        "#60a5fa",
    )
    amber_sample()
    ambulance_sample()
