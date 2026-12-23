"""Проверка списка: все сочетания решений, места не двоятся, старые имена строк на месте"""
import itertools, json, math
import postroiki as L


def paths():
    ys = list(L.ASK)
    for c in itertools.product(*[list(L.ASK[y][1]) for y in ys]):
        p = dict(zip(ys, c)); t = p[1873]
        if p[1873] == "кирпич" and (p[1800] != "овраг" or p[1886] == "роща"): continue      # глину нашли только в овраге; рощу сожгли в печах
        if t == "извоз" and p[1849] != "искать": continue      # обозы сворачивают сюда по ракитам
        if p[1886] == "засадить" and t not in ("сады", "кирпич"): continue
        if p[1886] == "склон" and t == "сады": continue
        yield p


d_ = lambda a, b: math.hypot(a["x"] - b["x"], a["y"] - b["y"])
def run():
    R = L.rows(); ids = [r["id"] for r in R]; assert len(ids) == len(set(ids)); n = 0
    for r in R:
        for s in r["если"] or []:
            for d, a in s.items(): assert set(a) <= set(L.ASK[d][1]), r["id"]
    # каждое место: строки одного места не накладываются ни при каких решениях
    byp = {}
    for r in R: byp.setdefault(r["место"], []).append(r)
    P = list(paths()); print("путей", len(P)); bad = set(); must = ("церковь", "к1", "к4", "дуб", "о2", "забор")
    dec = {k: sorted({d for r in v for s in r["если"] or [] for d in s}) for k, v in byp.items()}
    for k, v in byp.items():
        for c in {tuple((d, p[d]) for d in dec[k]) for p in P}:
            c = dict(c)
            for y in range(1800, 1951):
                for pre in ({d: q for d, q in c.items() if d < y}, {d: q for d, q in c.items() if d <= y}):
                    on = [r["id"] for r in v if L.seen(r, y, pre)]; n += 1
                    if len(on) > 1: bad.add((k, y, tuple(on), str(pre)))
                    if k in must and not on and not (k == "забор" and (y < 1837 or y > 1943)) and not (k == "к4" and (y < 1838 or y > 1943)) and not (k == "к1" and 1943 < y < 1949) and not (k == "о2" and 1943 < y < 1950): bad.add((k, y, "пусто", str(pre)))
    print("проверено", n, "сочетаний, двоится или пропало:", len(bad)); [print("  ", b) for b in sorted(bad, key=str)[:12]]
    # разные места не стоят друг на друге
    houses = [r for r in R if r["вид"] != "общая" or r["место"] in ("амбар", "двор", "двор2", "кузница", "кузница2", "кузница3", "школа", "печи", "баня", "колодец", "воронка")]
    close = set()
    for a, b in itertools.combinations(houses, 2):
        if a["место"] == b["место"] or "воронка" in (a["место"], b["место"]) and d_(a, b) > 9 or (a["по"] or 1950) < (b["с"] or 0) or (b["по"] or 1950) < (a["с"] or 0): continue
        d = math.hypot(a["x"] - b["x"], a["y"] - b["y"])
        if d < 13 and any(all(any(p[k] in s[k] for k in [q]) for s in (x, z) for q in s) for x in a["если"] or [{}] for z in b["если"] or [{}] for p in P): close.add((a["место"], b["место"], round(d)))
    print("ближе 13 метров:", sorted(close))
    old = [r["id"] for r in json.load(open("postroiki_v1.json"))]; assert not set(old) - set(ids), set(old) - set(ids); assert [i for i in ids if i in set(old)] == old; print("старых строк", len(old), "все на месте, новых", len(ids) - len(old))
    keys = set(json.load(open("postroiki_v1.json"))[0]); assert keys <= set(R[0]) and len({tuple(r) for r in R}) == 1
    for y in range(1800, 1951):   # простой отбор по полю «обычно» должен давать то же, что полный расчёт обычного пути
        a = {r["id"] for r in R if r["обычно"] and L.seen(dict(r, если=None), y, {})}; b = {r["id"] for r in R if L.seen(r, y, {d: q for d, q in L.USUAL.items() if d <= y})}; assert a == b, (y, a ^ b)
    y1800 = [r["id"] for r in R if L.seen(r, 1800, {})]; print("в 1800 году строк", len(y1800), "с условием:", [r["id"] for r in R if r["id"] in y1800 and r["если"]])
    assert not bad
