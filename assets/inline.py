#!/usr/bin/env python3
"""Turn a draft figure into one standalone HTML file.

  python3 inline.py draft.html [out.html]   replace <script src=".../form.js"> and friends by their code
  python3 inline.py --refresh page.html...  replace code inlined earlier by the current version

Only what the page uses goes in: the modules of form.js and plane.js it names, the micro structures of its materials.
Needs nothing but Python. Without Python, paste the asset files into the script tags as they are.
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = ('controls.js', 'form.js', 'plane.js', 'exploded-view-kit.js')
NEEDS_CONTROLS = ('plane.js', 'exploded-view-kit.js')


def squeeze(code):
    """Drop indentation, blank lines and whole-line comments; works for JavaScript and GLSL alike."""
    out, inside = [], False
    for line in code.split('\n'):
        t = line.strip()
        if inside:
            inside = '*/' not in t
            continue
        if t.startswith('/*'):
            inside = '*/' not in t
            if inside or t.endswith('*/'):
                continue
        if t and not t.startswith('//'):
            out.append(t)
    return '\n'.join(out)


def pick_modules(code, page):
    """Keep the modules whose exports the page names, and what those need."""
    chunks = re.split(r'(?m)^/\*@(\w+)\s*(?::\s*([\w ]*))?\*/\n', code)
    head, mods, order = chunks[0], {}, []
    for name, needs, body in zip(chunks[1::3], chunks[2::3], chunks[3::3]):
        names = re.findall(r'(?m)^(?:const \w+ = )?(?:Form|Plane|Pen)\.(\w+)\s*=', body)
        mods[name] = {'needs': (needs or '').split(), 'body': body, 'names': names}
        order.append(name)
    keep = {'core', 'end'}

    def want(name):
        if name in keep:
            return
        keep.add(name)
        for n in mods[name]['needs']:
            want(n)
    grown = True
    text = page
    while grown:
        before = len(keep)
        for name in order:
            if name not in keep and any(re.search(r'\b%s\b' % n, text) for n in mods[name]['names']):
                want(name)
        text = page + ''.join(re.sub(r'(?m)^/\*.*?\*/$', '', mods[n]['body']) for n in keep if n not in ('core', 'end'))
        grown = len(keep) > before
    return head + ''.join(mods[n]['body'] for n in order if n in keep), [n for n in order if n in keep]


def pick_micro(code, page):
    """Keep the micro structures of the materials the page names."""
    table = code[code.index('const MATERIALS'):code.index('const MICRO')]
    used = {'anodized'} | set(re.findall(r"micro:\s*['\"](\w+)", page))
    for name, body in re.findall(r"(?m)^\s*(\w+):\s*\{(.*)\},?$", table):
        micro = re.search(r"micro: '(\w+)'", body)
        if micro and re.search(r'\b%s\b' % name, page):
            used.add(micro.group(1))
    a, b = code.index('const MICRO'), code.index('\n};', code.index('const MICRO')) + 4
    parts = re.findall(r"(?s)  (\w+): `.*?`,\n", code[a:b])
    block = code[a:b]
    for name in parts:
        if name not in used:
            block = re.sub(r"(?s)  %s: `.*?`,\n" % name, '', block, count=1)
    return code[:a] + block + code[b:], sorted(used)


def asset(name, page):
    code = open(os.path.join(HERE, name), encoding='utf-8').read()
    if name == 'controls.js':
        used = ['inputs, caption, notes']
    elif name == 'exploded-view-kit.js':
        code, used = pick_micro(code, page)
    else:
        code, used = pick_modules(code, page)
    return '<script data-from="%s">\n/* %s, Socratic Workshop, MIT. Contains: %s */\n%s\n</script>' % (name, name, ', '.join(used), squeeze(code))


def own_text(html):
    html = re.sub(r'(?s)<script data-from=.*?</script>', '', html)
    return re.sub(r'<script src=[^>]*></script>', '', html)


def unknown(page):
    """Calls of operations that no asset has, the commonest slip."""
    out = []
    for name, objects in (('form.js', r'\b(?:Form|F)'), ('plane.js', r'\b(?:Plane|p)')):
        code = open(os.path.join(HERE, name), encoding='utf-8').read()
        have = set(re.findall(r'\b(?:Form|Plane|Pen|p)\.(\w+)\s*=', code)) | set(re.findall(r'\w+', ' '.join(re.findall(r'Object\.assign\((?:Form|Plane|p), \{([^}]*)\}', code)))) | {'pen', 'sdf'}
        if re.search(objects + r'\.\w+\(', page) and ('Form' in page or 'Plane' in page):
            out += [o for o in sorted(set(re.findall(objects + r'\.(\w+)\(', page))) if o not in have and o not in ('map', 'at', 'P', 'push', 'filter', 'forEach', 'slice', 'some')]
    return out


def build(html, refresh):
    page = own_text(html)
    if not refresh:  # an asset the script never names stays out
        uses = {'form.js': r'\bForm\b', 'plane.js': r'\bPlane\b|\b(?:overlay|panel)\s*[(:]', 'exploded-view-kit.js': r'\bExplodedViewKit\b'}
        for name, sign in uses.items():
            if not re.search(sign, page):
                html = re.sub(r'<script src="[^"]*%s"></script>\n?' % re.escape(name), '', html)
    if not refresh and 'controls.js' not in html and any('/' + n + '"' in html or '"' + n + '"' in html for n in NEEDS_CONTROLS):
        html = re.sub(r'(<script src="([^"]*?)(?:%s)"></script>)' % '|'.join(re.escape(n) for n in NEEDS_CONTROLS), r'<script src="\2controls.js"></script>\n\1', html, count=1)
    if refresh and 'data-from="controls.js"' not in html and re.search(r'data-from="(?:plane|exploded-view-kit)\.js"', html):
        html = re.sub(r'(<script data-from="(?:plane|exploded-view-kit)\.js">)', r'<script data-from="controls.js"></script>\n\1', html, count=1)
    if refresh:
        return re.sub(r'(?s)<script data-from="([\w.-]+)">.*?</script>', lambda m: asset(m.group(1), page), html)
    return re.sub(r'<script src="[^"]*?([\w-]+\.js)"></script>', lambda m: asset(m.group(1), page) if m.group(1) in ASSETS else m.group(0), html)


def main(args):
    if not args:
        sys.exit(__doc__)
    if args[0] == '--refresh':
        jobs = [(p, p) for p in args[1:]]
    else:
        jobs = [(args[0], args[1] if len(args) > 1 else args[0])]
    for src, out in jobs:
        html = build(open(src, encoding='utf-8').read(), args[0] == '--refresh')
        left = re.findall(r'(?:src|href)="(?!#|data:)[^"]+"', html)
        with open(out, 'w', encoding='utf-8') as f:
            f.write(html)
        slips = unknown(own_text(html))
        print('%s: %d KB%s%s' % (out, len(html.encode()) // 1024, '  still external: ' + ', '.join(left) if left else '', '  NOT IN THE ASSETS: ' + ', '.join(slips) if slips else ''))


if __name__ == '__main__':
    main(sys.argv[1:])
