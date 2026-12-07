# Two made-up pay requests on a contractor's own form, laid out so the reader cannot make it out on
# its own — for showing the app where things are (t_readsetup.py):
#   the cover's lines have none of the usual wording;
#   the schedule's columns run Scheduled, %, This Period, Previous, Total to Date — out of the usual
#   order, with no balance-to-finish, stored or retainage column.
# All three add up and carry on from one another; oddform3.pdf has its columns moved.
# oddscan1.pdf is oddform1.pdf as a scan: a picture of the page with no words of its own.
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
W, H = letter
LINES = [('100', 'Mobilization', 40000), ('200', 'Demolition', 60000), ('300', 'Framing', 180000), ('400', 'Mechanical', 220000), ('500', 'Finishes', 100000)]
def money(n): return f'{n:,.2f}'
def make(name, number, date, rows, paid, moved=False):
    c = canvas.Canvas(name, pagesize=(W, H))
    total = sum(sv for _, _, sv in LINES); done = sum(d + e for d, e in rows); held = round(done * 0.1); net = done - held
    c.setFont('Helvetica-Bold', 15); c.drawString(40, H - 50, 'HARLOW BUILDERS — PAY REQUEST')
    c.setFont('Helvetica', 10); c.drawString(40, H - 72, f'Pay Request No. {number}'); c.drawString(240, H - 72, f'Work through {date}')
    y = H - 120
    for label, v in [('Contract value', total), ('Billed to date', done), ('Held back (10%)', held), ('Net billed', net), ('Paid to date', paid), ('This invoice', net - paid)]:
        c.drawString(40, y, label); c.drawRightString(330, y, '$' + money(v)); y -= 20
    y -= 30
    c.setFont('Helvetica-Bold', 10); c.drawString(40, y, 'Schedule'); y -= 18
    # The third request: the contractor has moved the columns along and put the percent last.
    X = [300, 575, 370, 440, 510] if moved else [330, 380, 450, 520, 590]
    c.setFont('Helvetica', 7.5); c.drawString(40, y, 'Code'); c.drawString(80, y, 'Work')
    for x, h in zip(X, ['Scheduled', '%', 'This Period', 'Previous', 'Total to Date']): c.drawRightString(x, y, h)
    c.setFont('Helvetica', 9.5); y -= 16
    for (item, desc, sv), (d, e) in zip(LINES, rows):
        c.drawString(40, y, item); c.drawString(80, y, desc)
        for x, v in zip(X, [money(sv), f'{(d + e) / sv * 100:.1f}%', money(e), money(d), money(d + e)]): c.drawRightString(x, y, v)
        y -= 16
    c.drawString(80, y, 'Totals')
    for x, v in zip(X, [money(total), f'{done / total * 100:.1f}%', money(sum(e for _, e in rows)), money(sum(d for d, _ in rows)), money(done)]): c.drawRightString(x, y, v)
    c.showPage(); c.save()
if __name__ == '__main__':
    make('oddform1.pdf', 1, 'May 31, 2026', [(0, 40000), (0, 30000), (0, 18000), (0, 0), (0, 0)], 0)          # 88,000 billed; 79,200 net
    make('oddform2.pdf', 2, 'June 30, 2026', [(40000, 0), (30000, 30000), (18000, 72000), (0, 44000), (0, 0)], 79200)  # 234,000 billed; 210,600 net; 131,400 this invoice
    make('oddform3.pdf', 3, 'July 31, 2026', [(40000, 0), (60000, 0), (90000, 54000), (44000, 66000), (0, 20000)], 210600, moved=True)  # 374,000 billed; 336,600 net; 126,000 this invoice
    import subprocess
    from PIL import Image
    subprocess.run(['pdftoppm', '-r', '200', '-png', 'oddform1.pdf', '/tmp/oddscan'], check=True)
    Image.open('/tmp/oddscan-1.png').convert('RGB').save('oddscan1.pdf', 'PDF', resolution=200.0)
