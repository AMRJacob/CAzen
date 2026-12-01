# Made-up drawing sheets for the user manual's screenshots (help_demo.py): one 36 x 24 sheet per
# number, each a plausible plan or elevation with grid lines, walls, doors, room tags and a title
# block. Nothing here is a real project. Writes demo_<NUMBER>.pdf beside this file.
import os, math
from reportlab.pdfgen import canvas
from reportlab.lib.colors import Color, black

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 36 * 72, 24 * 72
GREY = Color(.55, .55, .55)

def title_block(c, num, title):
    x0 = W - 4.2 * 72
    c.setLineWidth(2); c.rect(36, 36, W - 72, H - 72)
    c.setLineWidth(1.2); c.line(x0, 36, x0, H - 36)
    c.setFont('Helvetica-Bold', 22); c.drawString(x0 + 18, H - 90, 'STAND-IN')
    c.drawString(x0 + 18, H - 116, 'ARCHITECTS')
    c.setFont('Helvetica', 11); c.drawString(x0 + 18, H - 140, '100 Main Street, Riverside')
    c.line(x0, H - 170, W - 36, H - 170)
    c.setFont('Helvetica', 10); c.drawString(x0 + 18, H - 200, 'PROJECT')
    c.setFont('Helvetica-Bold', 16); c.drawString(x0 + 18, H - 222, 'RIVERSIDE LIBRARY')
    c.setFont('Helvetica', 11); c.drawString(x0 + 18, H - 242, 'Project No. 2412')
    c.line(x0, H - 270, W - 36, H - 270)
    c.setFont('Helvetica', 10); c.drawString(x0 + 18, H - 300, 'REVISIONS')
    for i, (mk, d, t) in enumerate([('', '09/01/2026', 'BID SET'), ('3', '11/12/2026', 'ASI-003')]):
        c.drawString(x0 + 18, H - 324 - 18 * i, mk); c.drawString(x0 + 40, H - 324 - 18 * i, d); c.drawString(x0 + 130, H - 324 - 18 * i, t)
    c.line(x0, 250, W - 36, 250)
    c.setFont('Helvetica', 10); c.drawString(x0 + 18, 225, 'SHEET TITLE')
    c.setFont('Helvetica-Bold', 15); c.drawString(x0 + 18, 200, title)
    c.setFont('Helvetica', 10); c.drawString(x0 + 18, 170, 'DATE: 08/28/2026')
    c.line(x0, 150, W - 36, 150)
    c.setFont('Helvetica-Bold', 54); c.drawString(x0 + 18, 70, num)

def grid(c, xs, ys, top, left):
    c.setDash(18, 6); c.setStrokeColor(GREY); c.setLineWidth(.6)
    for i, x in enumerate(xs):
        c.line(x, ys[0] - 40, x, ys[-1] + 40)
    for j, y in enumerate(ys):
        c.line(xs[0] - 40, y, xs[-1] + 40, y)
    c.setDash(); c.setStrokeColor(black)
    for i, x in enumerate(xs):
        c.circle(x, ys[-1] + 62, 20); c.setFont('Helvetica', 16); c.drawCentredString(x, ys[-1] + 56, str(i + 1))
    for j, y in enumerate(ys):
        c.circle(xs[0] - 62, y, 20); c.setFont('Helvetica', 16); c.drawCentredString(xs[0] - 62, y - 6, 'ABCDE'[j])

def plan(c, level):
    xs = [260 + i * 330 for i in range(6)]; ys = [260 + j * 290 for j in range(4)]
    grid(c, xs, ys, None, None)
    c.setLineWidth(6); c.rect(xs[0], ys[0], xs[-1] - xs[0], ys[-1] - ys[0])
    c.setLineWidth(3.5)
    for x in xs[1:-1]:
        c.line(x, ys[0], x, ys[2] - 40)
    c.line(xs[0], ys[2], xs[-1], ys[2])
    c.line(xs[2], ys[2], xs[2], ys[3])
    # doors
    c.setLineWidth(1)
    for x in xs[1:-1]:
        c.line(x + 30, ys[2], x + 30, ys[2] - 60); c.arc(x + 30 - 60, ys[2] - 60, x + 30 + 60, ys[2] + 60, 270, 90)
    # room tags
    rooms = ['READING ROOM', 'STACKS', 'WORKROOM', 'OFFICE', 'MEETING'] if level == 1 else ['STUDY', 'STUDY', 'STAFF', 'STORAGE', 'MECH.']
    for i, name in enumerate(rooms):
        cx = (xs[i] + xs[i + 1]) / 2; cy = (ys[0] + ys[2]) / 2
        c.setFont('Helvetica-Bold', 14); c.drawCentredString(cx, cy + 8, name)
        c.rect(cx - 28, cy - 28, 56, 24); c.setFont('Helvetica', 12); c.drawCentredString(cx, cy - 22, '%d%02d' % (level, i + 1))
    c.setFont('Helvetica-Bold', 14); c.drawCentredString((xs[0] + xs[2]) / 2, (ys[2] + ys[3]) / 2, 'LOBBY')
    c.drawCentredString((xs[2] + xs[-1]) / 2, (ys[2] + ys[3]) / 2, 'CHILDREN\'S LIBRARY')
    # storefront along the bottom
    c.setLineWidth(1)
    for x in range(int(xs[0]) + 20, int(xs[2]), 40):
        c.line(x, ys[0] - 8, x, ys[0] + 8)

def elevation(c):
    base = 400; c.setLineWidth(4); c.line(200, base, W - 420, base)
    c.setLineWidth(2.5); c.rect(260, base, W - 740, 760)
    c.setLineWidth(1)
    for i in range(10):
        x = 320 + i * 190
        c.rect(x, base + 420, 120, 220); c.rect(x, base + 80, 120, 220)
    c.setFont('Helvetica', 12)
    for y, t in [(base + 760, 'T.O. PARAPET'), (base + 380, 'LEVEL 2'), (base, 'LEVEL 1')]:
        c.setDash(10, 6); c.line(200, y, 250, y); c.setDash(); c.drawString(120, y + 6, t)

def section(c):
    c.setLineWidth(3)
    for i in range(4):
        x = 400 + i * 520
        c.rect(x, 300, 60, 1100); c.setLineWidth(1)
        for k in range(18): c.line(x, 330 + k * 60, x + 60, 360 + k * 60)
        c.setLineWidth(3)
        c.setFont('Helvetica', 11); c.drawString(x + 80, 1000, 'BRICK VENEER'); c.drawString(x + 80, 980, 'AIR BARRIER'); c.drawString(x + 80, 960, 'MTL. STUD')

def make(num, title):
    c = canvas.Canvas(os.path.join(HERE, 'demo_%s.pdf' % num), pagesize=(W, H))
    title_block(c, num, title)
    if 'PLAN' in title: plan(c, 2 if 'SECOND' in title else 1)
    elif 'ELEVATION' in title: elevation(c)
    elif 'SECTION' in title: section(c)
    else:
        c.setFont('Helvetica-Bold', 60); c.drawCentredString((W - 300) / 2, H / 2 + 60, 'RIVERSIDE LIBRARY')
        c.setFont('Helvetica', 24); c.drawCentredString((W - 300) / 2, H / 2, 'CITY OF RIVERSIDE')
    c.setFont('Helvetica-Bold', 16); c.drawString(260, 120, title); c.setFont('Helvetica', 12); c.drawString(260, 100, 'SCALE: 1/8" = 1\'-0"')
    c.showPage(); c.save()

if __name__ == '__main__':
    from help_demo import SHEETS
    for num, title, _ in SHEETS: make(num, title)
