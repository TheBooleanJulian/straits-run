"""Markings for the service vehicles. They are our own: no service's crest, name or stripes, only the plain word for the job."""
from carve import BLUE, DARK, GREEN, LIME, NAVY, RED, WHITE, YELLOW


def police(word, band, bonnet=None, tail=None, ink=NAVY, size=.115, two=BLUE):
    """word: where POLICE goes on the sides (y, foot, height). band: the band of squares over it (from y, to y, foot). bonnet, tail: the word there too."""
    def paint(at, Y, Z):
        y0, y1, z = band
        at.squares('sides', Y(y0), Y(y1), Z(z), 1, size, NAVY if ink == NAVY else WHITE, two)
        at.text('sides', 'POLICE', Y(word[0]), Z(word[1]), word[2], ink)
        if tail: at.text('rear', 'POLICE', 0, Z(tail), word[2] * .62, ink)
    return paint


def plain(at, Y, Z): pass


def ambulance(at, Y, Z):
    """Green and yellow squares and a green cross, as on the game's first ambulance."""
    at.squares('sides', Y(-3.12), Y(1.02), Z(.62), 2, .17, GREEN, LIME)
    at.rect('sides', Y(-3.12), Y(1.2), Z(1.24), Z(1.32), GREEN)
    at.text('sides', 'AMBULANCE', Y(-1.15), Z(2.24), .17, GREEN)
    y, z = Y(-2.1), Z(1.80)
    at.rect('sides', y - .09, y + .09, z - .28, z + .28, GREEN); at.rect('sides', y - .28, y + .28, z - .09, z + .09, GREEN)
    at.chevrons('rear', 0, .84, Z(.78), Z(1.40), LIME, GREEN)
    at.text('rear', 'AMBULANCE', 0, Z(2.20), .13, GREEN)
