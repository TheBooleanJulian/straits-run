"""What more than one lorry shares."""
from heavy import *  # noqa: F401,F403


def big_cab(P, M, back, nose, half, roof, low=.48):
    """The fire engines' crew cab: upright front, a deep dark grille below a wide windscreen, two doors a side."""
    body = P['Body']
    hull(body, M['paint'], [(back, half, low, 1.55, roof), (nose - 1.05, half, low, 1.55, roof), ((nose - .22, nose - .22, nose - .42), half, low, 1.55, roof), ((nose, nose, nose - .30), half - .20, low, 1.55, roof - .04)])
    front = lambda n, m: n.y > .3
    carve(body, 'front', [(0, 1.72), (half - .10, 1.72), (half - .16, roof - .30), (0, roof - .30)], P['Glass'], M['glass'], where=front)
    carve(body, 'front', [(0, .50), (half - .34, .50), (half - .24, .95), (half - .24, 1.64), (0, 1.64)], P['Trim'], M['trim'], where=front)
    for z in (.88, 1.08, 1.28, 1.48): carve(P['Trim'], 'front', quad(0, half - .32, z, z + .035), mat='iron', where=front)
    lamps(P, M, [[(half - .33, .72), (half - .03, .72), (half - .03, 1.06), (half - .33, .98)]], [([(half - .29, .77), (half - .06, .77), (half - .06, .99), (half - .29, .93)], 'white')], sources=('Body',))
    for q in ([(nose - .98, 1.62), (nose - .36, 1.62), (nose - .50, roof - .34), (nose - .98, roof - .34)], quad(nose - 2.02, nose - 1.22, 1.62, roof - .34)): carve(body, 'side', q, P['Glass'], M['glass'])
    carve(body, 'side', quad(back, nose + 1, low, low + .14), P['Trim'], M['trim'], where=lambda n, m: True)


def shutters(P, quads):
    """Roller shutters: a silver panel with a dark bar at its foot."""
    for q in quads:
        carve(P['Body'], 'side', q, mat='silver')
        (a, z), (b, _) = q[0], q[1]
        carve(P['Body'], 'side', quad((a + b) / 2 - .18, (a + b) / 2 + .18, z + .07, z + .12), mat='dark')


def fire_paint(tail, cab, nose, half, words):
    """Our own fire livery: a white band along the cab, squares along the foot, slanting stripes at the back."""
    def paint(at):
        at.squares('sides', tail, cab, .56, 2, .15, YELLOW, RED)
        at.poly('sides', [(cab, 1.30), (nose, 1.10), (nose, 1.24), (cab, 1.50)], WHITE)
        at.text('sides', words[0], *words[1])
        at.chevrons('rear', half * .52, half, .60, 2.70, YELLOW, RED, .26)
        at.text('front', 'FIRE', 0, words[2], .17, WHITE)
        at.poly('front', [(half - .33, .52), (half, .52), (half, .66), (half - .33, .60)], YELLOW); at.poly('front', [(-half + .33, .52), (-half, .52), (-half, .66), (-half + .33, .60)], YELLOW)
    return paint
