"""Duplicate-code finder for the refactor plan (standard library only). Usage: python3 tools/refactor/clones.py MIN_TOKENS exact|shape REPO_DIR... 
exact: identical code. shape: similar code (names and literals ignored)."""
import os, re, sys, subprocess
TOK = re.compile(r"//[^\n]*|/\*.*?\*/|`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\\n])*'|\"(?:\\.|[^\"\\\n])*\"|\d[\d_]*\.?\d*(?:e-?\d+)?|[A-Za-z_$][\w$]*|=>|===|!==|==|!=|<=|>=|&&|\|\||\?\?|\?\.|\+\+|--|\+=|-=|\*=|/=|\.\.\.|\S", re.S)
KW = set('const let var function return if else for of in while new class extends private public readonly static this export import from type interface as switch case break continue true false null undefined typeof instanceof void async await throw try catch finally default yield get set do delete'.split())
def files(root):
    out = subprocess.check_output(['git', '-C', root, 'ls-files']).decode().split('\n')
    return [f for f in out if re.search(r'\.(ts|mjs|js)$', f) and not f.startswith(('public/', 'data/', 'tests/')) and not f.endswith('.d.ts')]
def toks(path, shape):
    s = open(path, encoding='utf-8', errors='replace').read()
    res = []; line = 1; last = 0
    for m in TOK.finditer(s):
        line += s.count('\n', last, m.start()); last = m.start()
        t = m.group()
        if t.startswith(('//', '/*')): continue
        if shape:
            if t[0] in '\'"`': t = 'S'
            elif t[0].isdigit(): t = 'N'
            elif (t[0].isalpha() or t[0] in '_$') and t not in KW: t = 'I'
        res.append((t, line))
    return res
def main():
    n = int(sys.argv[1]); shape = sys.argv[2] == 'shape'
    data = []
    for root in sys.argv[3:]:
        for f in files(root):
            p = os.path.join(root, f)
            data.append((os.path.basename(root) + ':' + f, toks(p, shape)))
    index = {}
    for i, (_, t) in enumerate(data):
        for j in range(len(t) - n + 1):
            index.setdefault(hash(tuple(x[0] for x in t[j:j+n])), []).append((i, j))
    seen = set(); found = []
    for i, (_, t) in enumerate(data):
        j = 0
        while j <= len(t) - n:
            occ = index[hash(tuple(x[0] for x in t[j:j+n]))]
            others = [(a, b) for a, b in occ if (a, b) > (i, j) and (a != i or b >= j + n) and (a, b) not in seen]
            if (i, j) in seen or not others: j += 1; continue
            a, b = others[0]; k = n
            u = data[a][1]
            while j+k < len(t) and b+k < len(u) and t[j+k][0] == u[b+k][0] and (a != i or j+k < b): k += 1
            for d in range(k): seen.add((a, b+d)); seen.add((i, j+d))
            # skip import lists and pure data tables
            seg = [x[0] for x in t[j:j+k]]
            if not (seg.count('import') >= 2) and seg.count(',') < len(seg) * 0.3:
                found.append((k, data[i][0], t[j][1], t[j+k-1][1], data[a][0], u[b][1], u[b+k-1][1], len(others)+1))
            j += k
    found.sort(reverse=True)
    print(f'{len(found)} clone pairs >= {n} tokens ({"shape" if shape else "exact"}); {sum(f[0] for f in found)} duplicated tokens of {sum(len(t) for _, t in data)}')
    for k, f, l1, l2, g, m1, m2, c in found[:45]:
        print(f'{k:4} tok x{c}  {f}:{l1}-{l2}  ~  {g}:{m1}-{m2}')
main()
