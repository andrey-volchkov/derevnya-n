"""Те же постройки для вида издалека: меньше треугольников, точки прежние, поэтому в файл добавляются только новые списки граней.
Считает meshoptimizer: убирает рёбра, пока контур и краски не сдвинутся дальше заданного, и выбрасывает совсем мелкие детали."""
import ctypes as C
import numpy as np
from meshoptimizer import simplifier as S

F, U, B, Z = C.POINTER(C.c_float), C.POINTER(C.c_uint), C.POINTER(C.c_ubyte), C.c_size_t
FN = S.lib.meshopt_simplifyWithAttributes; FN.argtypes = [U, U, Z, F, Z, Z, F, Z, F, Z, B, Z, C.c_float, C.c_uint, F]; FN.restype = Z      # обёртка на Python теряет типы, поэтому зовём сами
STEPS = (.03, .07)               # на сколько метров может сдвинуться контур: средняя даль, дальняя даль


def lighter(p, n, c, tri, err):
    """p точки в метрах, n нормали, c краски 0..1, tri грани; возвращает грани полегче"""
    f = lambda a: np.ascontiguousarray(a, 'f4'); p, at, w, i = f(p), f(np.c_[n, c]), f([.3 * err] * 3 + [.6 * err] * 3), np.ascontiguousarray(tri, 'u4').ravel(); out = np.zeros(len(i), 'u4'); q = lambda a, t: a.ctypes.data_as(t)
    k = FN(q(out, U), q(i, U), len(i), q(p, F), len(p), 12, q(at, F), 24, q(w, F), 6, None, 0, err, S.SIMPLIFY_ERROR_ABSOLUTE | S.SIMPLIFY_PRUNE, C.byref(C.c_float())); return out[:k].reshape(-1, 3)
