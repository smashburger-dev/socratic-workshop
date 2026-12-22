#!/usr/bin/env python3
"""From one short script to a finished, checked figure.

  python3 make.py figure.js [figure.html]
  python3 make.py figure.js --at 0 .25 .5 .75 1 [--scene 0]     also one picture of these moments, figure.strip.png

The script starts with two comment lines, then the figure itself:

  // title: How does a click pen hold its tip out?
  // intro: A toothed cam turns one step with every click.
  Plane.mount(...)  or  ExplodedViewKit.mount(...)

Puts it into the page shell, adds only the code it uses, runs check.py and writes figure.check.png.
Edit figure.js and run it again; figure.html is the file to hand over.
"""
import html
import os
import re
import sys

sys.dont_write_bytecode = True  # leave nothing behind in the skill folder
import check  # noqa: E402
import inline  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))


def main(args):
    if not args:
        sys.exit(__doc__)
    more = min([args.index(a) for a in ('--at', '--scene') if a in args] or [len(args)])
    args, more = args[:more], args[more:]
    src = args[0]
    out = args[1] if len(args) > 1 else os.path.splitext(src)[0] + '.html'
    code = open(src, encoding='utf-8').read()
    head = {k: re.search(r'(?m)^//\s*%s:\s*(.+?)\s*$' % k, code) for k in ('title', 'intro')}
    lost = [k for k in head if not head[k]]
    if lost:
        sys.exit('Add a first line "// %s: ..." to %s.' % (lost[0], src))
    title, intro = (html.escape(head[k].group(1), quote=False) for k in ('title', 'intro'))
    page = open(os.path.join(HERE, 'figure-shell.html'), encoding='utf-8').read()
    for old, new in (('<title>Subject', '<title>' + title.rstrip('?.')), ('The question this figure answers', title), ('One sentence that says what is shown.', intro), ('/* the figure */', code.replace('</script', '<\\/script'))):
        if old not in page:
            sys.exit('figure-shell.html has lost its placeholder: ' + old)
        page = page.replace(old, new, 1)
    page = re.sub(r'(?s)<!-- Write the figure.*?-->\n', '', page)
    page = inline.build(page, False)
    with open(out, 'w', encoding='utf-8') as f:
        f.write(page)
    slips = inline.unknown(inline.own_text(page))
    if slips:
        print('NOT IN THE ASSETS: ' + ', '.join(slips))
    code = check.main([out])
    return check.main([out] + more) if more and code != 2 else code


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
