# Two made-up pay applications laid out like an AIA G702 and G703: payapp1.pdf adds up;
# payapp2.pdf carries on from it with three things wrong, for the review to find —
#   line 3's completed-and-stored is not previous + this period + stored;
#   the This Period grand total is not what its rows add up to;
#   line 7 on the cover is not what application 1 came to.
from reportlab.lib.pagesizes import letter, landscape
from reportlab.pdfgen import canvas
W, H = landscape(letter)
LINES = [('1', 'General Conditions', 100000), ('2', 'Sitework', 250000), ('3', 'Concrete', 300000), ('4', 'Steel', 200000), ('5', 'Roofing', 150000)]
def money(n): return f'{n:,.2f}'
def make(name, number, date, rows, total, cover):
    c = canvas.Canvas(name, pagesize=(W, H))
    c.setFont('Helvetica-Bold', 14); c.drawString(30, H - 40, 'APPLICATION AND CERTIFICATE FOR PAYMENT')
    c.setFont('Helvetica', 9)
    c.drawString(430, H - 70, f'Application No. {number}'); c.drawString(430, H - 84, f'Application Date: {date}')
    c.drawString(30, H - 70, 'Project: Stand-in Office'); c.drawString(30, H - 84, 'From Contractor: Builder')
    c.setFont('Helvetica-Bold', 11); c.drawString(30, H - 120, "CONTRACTOR'S APPLICATION FOR PAYMENT")
    c.setFont('Helvetica', 9)
    y = H - 150
    for label, v in [('1. Original Contract Sum', cover[0]), ('2. Net Change By Change Order', cover[1]), ('3. Contract Sum To Date', cover[2]),
                     ('4. Total Completed and Stored To Date', cover[3]), ('Total Retainage', cover[4]), ('6. Total Earned Less Retainage', cover[5]),
                     ('7. Less Previous Certificates For Payments', cover[6]), ('8. Current Payment Due', cover[7]), ('9. Balance To Finish, Plus Retainage', cover[8])]:
        c.drawString(30, y, label); c.drawRightString(340, y, '$' + money(v)); y -= 22
    c.setFont('Helvetica-Bold', 9); c.drawString(400, H - 330, "ARCHITECT'S CERTIFICATE FOR PAYMENT")
    c.setFont('Helvetica', 8); c.drawString(400, H - 344, 'the Contractor is entitled to payment of the AMOUNT CERTIFIED.')
    c.setFont('Helvetica-Bold', 7); c.drawString(400, H - 380, 'AMOUNT CERTIFIED'); c.line(480, H - 382, 700, H - 382)
    c.setFont('Helvetica-Bold', 9); c.drawString(400, H - 420, 'ARCHITECT:')
    c.setFont('Helvetica', 9); c.drawString(400, H - 450, 'By:'); c.line(416, H - 452, 590, H - 452); c.drawString(594, H - 450, 'Date:'); c.line(618, H - 452, 720, H - 452)
    c.setFont('Helvetica', 8); c.drawString(400, H - 466, 'This Certificate is not negotiable. The AMOUNT CERTIFIED is payable only to the Contractor.')
    c.showPage()
    c.setFont('Helvetica-Bold', 12); c.drawString(30, H - 40, 'CONTINUATION SHEET')
    c.setFont('Helvetica', 9); c.drawString(560, H - 40, f'Application No. : {number}'); c.drawString(560, H - 54, f'Application Date : {date}')
    X = [300, 380, 460, 530, 610, 665, 735, 780]
    c.setFont('Helvetica', 7)
    for x, h in zip(X, ['Scheduled Value', 'From Previous', 'This Period', 'Stored', 'Total', '%', 'Balance', 'Retainage']): c.drawRightString(x, H - 90, h)
    c.drawString(30, H - 90, 'Item'); c.drawString(70, H - 90, 'Description of Work')
    c.setFont('Helvetica', 9); y = H - 110
    for (item, desc, sv), (d, e, f, g) in zip(LINES, rows):
        c.drawRightString(50, y, item); c.drawString(70, y, desc)
        for x, v in zip(X, [money(sv), money(d), money(e), money(f), money(g), f'{g / sv * 100:.2f}%', money(sv - g), money(round(g * 0.05))]): c.drawRightString(x, y, v)
        y -= 16
    c.drawString(70, y, 'Grand Totals')
    for x, v in zip(X, [money(total[0]), money(total[1]), money(total[2]), money(total[3]), money(total[4]), f'{total[4] / total[0] * 100:.2f}%', money(total[0] - total[4]), money(total[5])]): c.drawRightString(x, y, v)
    c.showPage(); c.save()
if __name__ == '__main__':
    # Application 1: 180,000 completed, 5% held.
    r1 = [(0, 30000, 0, 30000), (0, 100000, 0, 100000), (0, 50000, 0, 50000), (0, 0, 0, 0), (0, 0, 0, 0)]
    make('payapp1.pdf', 1, '10/31/26', r1, (1000000, 0, 180000, 0, 180000, 9000), (1000000, 0, 1000000, 180000, 9000, 171000, 0, 171000, 829000))
    # Application 2: 150,000 billed. Line 3 says 150,000 to date (50,000 + 90,000 is 140,000); the
    # This Period total says 160,000; line 7 says 170,000.
    r2 = [(30000, 20000, 0, 50000), (100000, 40000, 0, 140000), (50000, 90000, 0, 150000), (0, 0, 10000, 10000), (0, 0, 0, 0)]
    make('payapp2.pdf', 2, '11/30/26', r2, (1000000, 180000, 160000, 10000, 350000, 17500), (1000000, 0, 1000000, 350000, 17500, 332500, 170000, 162500, 667500))
