"""Cleared area, trees and settings of Teopanzolco, read from an aerial photograph."""
import numpy as np

# inside of the fence
CLARO = [(-76.2, -78.5), (83.5, -91), (87.8, 57.5), (-75, 61.6)]
SENDAS = []


def lineas(X, Y):
    return np.zeros(X.shape)


# x, y, height, kind (0 to 4 as in Xochicalco; 5 eucalyptus, 6 jacaranda, 7 flame tree)
SUELTOS = [(-18.5, 48.6, 7, 1), (33, 45.7, 9, 2), (47, 47.4, 7.5, 2), (55, 38.5, 9, 5), (54, 30, 8, 2), (59, 14.6, 6, 6), (14, 49, 8, 6), (22, 54, 9, 1), (-21, 55, 9, 1), (-33, 56, 12, 5), (-45, 57, 11, 5), (52, 53, 8, 6), (79, 54, 10, 5),
           (81, 37, 11, 5), (79, 23.5, 12, 5), (81, 8, 12, 5), (78, -24, 8, 2), (79, -43, 13, 5), (54, -58.5, 6, 1), (41.4, -47, 10, 2), (15.7, -48, 10, 5), (2, -51.4, 5, 0), (17, -61, 6, 6), (11.5, -71.5, 9, 6), (-5, -74.5, 7, 6), (-19.4, -58.8, 5, 1),
           (-41.4, -67, 9, 1), (-32, -67, 6, 6), (-38.6, -35.4, 5, 7), (-74.2, 15, 6, 2), (-74, 22.4, 4, 1), (-72, -50, 11, 5), (-67, -61, 7, 6), (-63, -75.5, 6, 1), (-43, -77, 8, 2), (-30, -79, 8, 6), (-11.4, -81, 11, 5), (0, -82.5, 11, 5),
           (12, -83, 12, 5), (24, -84, 9, 2), (37, -85, 10, 5), (58, -86, 11, 5), (77, -84, 11, 5), (78, -67, 10, 5), (-73, -38, 12, 5), (-55, -76, 8, 1)]
# name, bark, leaves, then: height, crown, flat, trunk, leaves, size, branches
ESPECIES = [('Eucalipto', (0.42, 0.37, 0.31), ((0.06, 0.085, 0.035), (0.12, 0.135, 0.06)), 12, 8.6, False, 4.0, 26000, 0.24, 6),
            ('Jacaranda', (0.2, 0.17, 0.14), ((0.22, 0.13, 0.3), (0.36, 0.24, 0.42)), 7, 6.6, True, 2.2, 17000, 0.18, 6),
            ('Flamboyán', (0.24, 0.2, 0.16), ((0.42, 0.05, 0.02), (0.55, 0.11, 0.03)), 5, 5.6, True, 1.6, 15000, 0.17, 6)]
# name, from, to, lens, width when orthographic
CAMARAS = [
    ('Cenital', (5, -14, 300), (5, -14, 0), 28, 190),
    ('Isométrica', (-150, -170, 170), (4, -14, 0), 28, 190),
    ('General poniente', (-92, 34, 26), (6, -14, 2), 30),
    # same places as the reference photographs
    ('Foto 16, Gran Basamento de frente', (-52, -15, 1.7), (0, -15.5, 4.9), 32),
    ('Foto 20, esquina sureste', (21.6, -37.4, 9.4), (17.2, -26, 4.9), 24),
    ('Foto 21, doble escalinata', (-3.4, -30.2, 7.9), (3.2, -16, 4.6), 22),
    ('Foto 12, Templo de Tezcatlipoca', (23.6, -10, 7.8), (64, -11.5, 1.6), 34),
    ('Foto 22, plaza desde el noroeste', (-68, 29, 3.1), (-18, -6, 0.6), 27),
    ('Templos', (6.8, -31.6, 11.4), (12, -13, 8.2), 24),
    ('Plataformas del poniente', (-48, 40, 7), (-64, 6, 0.3), 26),
]
EJES = ((-150, -78, 90, 150), (-150, -93, 63, 150), 5.0, 1.0)
MONTE = (0, 0, 1, 1, 0)
PASTO = (-77, -92, 89, 62, 260000)
CAJA = (-79, 90, -94, 64)
CAMPO = (-78, -93, 168, 156)
BORDE = 0.5
CESPED = True
FINO = (1.5, 4)         # size of the faces of the detailed level: walls, ground
SOL = -52              # afternoon light, on the stairs
DESGASTE = 0.03
CANTOS = (0.15, 0.235, 90.0)
PIEDRAS = [(0.045, 0.04, 0.036), (0.15, 0.125, 0.1), (0.21, 0.175, 0.14), (0.085, 0.073, 0.062), (0.26, 0.225, 0.185), (0.155, 0.1, 0.075), (0.18, 0.16, 0.135), (0.065, 0.06, 0.054), (0.2, 0.16, 0.125)]
PELDANO = ((0.09, 0.077, 0.062), (0.24, 0.2, 0.155), (0.06, 0.05, 0.04))
JUNTA = (0.17, 0.14, 0.1)
# darker stone than Xochicalco: basalt and andesite of the place
COLORES = {'piedra': ('basalto', '#8f8373'), 'ruina': ('basalto', '#8f8373'), 'peldano': ('escalon-basalto', '#877b6b'), 'empedrado': ('empedrado-basalto', '#8d8375'), 'losa': ('empedrado-basalto', '#8d8375')}
# terrain tiles at the border: full cut from, over; small cut from, over; how far the foot of the terraces reaches
ORLA = (-3, 8, 2, 4, 0)
