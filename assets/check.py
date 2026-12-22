#!/usr/bin/env python3
"""Check a finished figure before anyone looks at it.

  python3 check.py figure.html [sheet.png]
  python3 check.py figure.html --at 0 .2 .4 .6 .8 1 [--scene 0]     one picture of these moments, nothing else

Opens the page in headless Chrome, tries its parts, inputs, times and widths, and prints what is wrong with a way to
mend it. Also writes one picture with the states that matter (dark, light, close up, cut or in motion, phone).
Read the list first; look at the picture once the list is empty. Needs Python and Chrome, Edge or Chromium.
"""
import glob
import html
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from urllib.parse import quote

HERE = os.path.dirname(os.path.abspath(__file__))


def browser():
    if os.environ.get('CHROME'):
        return os.environ['CHROME']
    spots = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
             r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe']
    cache = [os.path.expanduser('~/Library/Caches/ms-playwright/'), os.path.expanduser('~/.cache/ms-playwright/')]
    spots = sorted((g for c in cache for g in glob.glob(c + 'chromium_headless_shell-*/chrome-*/*headless*shell')), reverse=True) + spots
    spots += sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/chromium-*/chrome-mac*/*.app/Contents/MacOS/*')) + glob.glob(os.path.expanduser('~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome')), reverse=True)
    for name in ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome', 'msedge'):
        spots.append(shutil.which(name) or '')
    return next((s for s in spots if s and os.path.exists(s)), None)


def stop(run):
    """End the browser and all its helpers, whatever happened."""
    for force in (False, True):
        if os.name == 'posix':
            try:  # the browser leads its own process group
                os.killpg(run.pid, signal.SIGKILL if force else signal.SIGTERM)
            except (ProcessLookupError, PermissionError):
                pass
        elif run.poll() is None:
            run.kill() if force else run.terminate()
        try:
            run.wait(4)
        except subprocess.TimeoutExpired:
            pass


def main(args):
    if not args:
        sys.exit(__doc__)
    for name in ('SIGTERM', 'SIGHUP'):  # end like Ctrl-C does, so that the browser goes too
        if hasattr(signal, name):
            signal.signal(getattr(signal, name), lambda *_: sys.exit(130))
    at, prepared = [], None
    if '--scene' in args:
        i = args.index('--scene')
        prepared, args = int(args[i + 1]), args[:i] + args[i + 2:]
    if '--at' in args:
        i = args.index('--at')
        at, args = [float(a) for a in args[i + 1:]], args[:i] + ['%s.strip.png' % os.path.splitext(args[0])[0]]
    page, sheet = args[0], args[1] if len(args) > 1 else os.path.splitext(args[0])[0] + '.check.png'
    chrome = browser()
    if not chrome:
        sys.exit('No Chrome found. Set CHROME=/path/to/chrome, or look at the page by hand.')
    src = open(page, encoding='utf-8').read()
    tool = open(os.path.join(HERE, 'check.js'), encoding='utf-8').read()
    three = 'ExplodedViewKit.mount' in src
    if three:
        cells = [({'first': 1, 'theme': 'dark'}, 1280, 800), ({'theme': 'light', 'assembled': 1, 'drive': .35}, 1280, 800), ({'theme': 'dark', 'macro': 1, 'drive': .5}, 1280, 800),
                 ({'theme': 'light', 'cut': 1, 'assembled': 1, 'drive': .75}, 1280, 800), ({'narrow': 1, 'theme': 'dark', 'drive': .2}, 390, 800)]
    else:
        cells = [({'first': 1, 'theme': 'dark', 'end': .45}, 1280, 800), ({'theme': 'light', 'end': .8}, 1280, 800), ({'theme': 'dark', 'end': 1, 'extreme': 1}, 1280, 800), ({'theme': 'light', 'end': .15}, 1280, 800), ({'narrow': 1, 'theme': 'dark', 'end': .6}, 390, 800)]
    k = .56
    if at:
        k, cells = .5, [(dict({'theme': 'dark', 'at': u}, **({} if prepared is None else {'scene': prepared})), 1280, 800) for u in at]
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        copy = os.path.join(tmp, 'page.html')
        folder = os.path.dirname(os.path.abspath(page))
        body = src.replace('<head>', '<head><base href="file://%s/"><script>%s</script>' % (quote(folder), tool.replace('</script', '<\\/script')), 1)
        open(copy, 'w', encoding='utf-8').write(body)
        frames = ''.join('<div style="width:%dpx;height:%dpx"><iframe src="page.html#%s" style="width:%dpx;height:%dpx"></iframe></div>' % (w * k, h * k, quote(json.dumps(j)), w, h) for j, w, h in cells)
        wide, tall = int(1280 * k * 2 + 390 * k + 24), int(1600 * k + 16)
        if at:
            wide, tall = int(1280 * k * min(3, len(at)) + 8 * min(3, len(at))), int((800 * k + 8) * -(-len(at) // 3))
        host = '<!doctype html><style>body{margin:0;background:#777;display:grid;grid-template-columns:%dpx %dpx %dpx;gap:8px;padding:4px}div{overflow:hidden}iframe{border:0;transform:scale(%s);transform-origin:0 0}div:nth-child(5){grid-column:3;grid-row:1/3}%s</style>%s<script>let n=0;const all=new Set();addEventListener("message",e=>{if(!e.data.check)return;e.data.check.forEach(t=>all.add(t));if(++n===%d)console.log("CHECKED"+JSON.stringify([...all]));});</script>' % (1280 * k, 1280 * k, 390 * k, k, 'body{grid-template-columns:repeat(%d,%dpx)!important;padding:0!important}div:nth-child(5){grid-column:auto!important;grid-row:auto!important}' % (min(3, len(at)), 1280 * k) if at else '', frames, len(cells))
        open(os.path.join(tmp, 'host.html'), 'w', encoding='utf-8').write(host)
        log, shot = os.path.join(tmp, 'log.txt'), os.path.abspath(sheet)
        if os.path.exists(shot):
            os.remove(shot)
        with open(log, 'w') as err:
            run = subprocess.Popen([chrome, '--headless=new', '--hide-scrollbars', '--no-first-run', '--disable-extensions', '--allow-file-access-from-files', '--enable-logging=stderr', '--force-device-scale-factor=1',
                                    '--ignore-gpu-blocklist', '--use-angle=' + ('metal' if sys.platform == 'darwin' else 'default'), '--enable-unsafe-swiftshader', '--use-mock-keychain', '--password-store=basic', '--disable-background-networking', '--user-data-dir=' + os.path.join(tmp, 'profile'),
                                    '--window-size=%d,%d' % (wide, tall), '--virtual-time-budget=16000', '--screenshot=' + shot, 'file://' + os.path.join(tmp, 'host.html')], stdout=subprocess.DEVNULL, stderr=err, start_new_session=os.name == 'posix')
            try:
                text, late = '', time.time() + 100
                while time.time() < late:  # some builds stay open after the picture, so watch the log instead of the exit
                    time.sleep(.3)
                    text = open(log, errors='replace').read()
                    if 'CHECKED' in text and os.path.exists(shot) and os.path.getsize(shot) and 'written to file' in text or run.poll() is not None:
                        break
            finally:
                stop(run)
            text = open(log, errors='replace').read()
    m = re.search(r'CHECKED(\[.*?\])", source', text, re.S) or re.search(r'CHECKED(\[.*\])', text)
    if not m:
        print('The check did not finish.\n' + '\n'.join(line for line in text.split('\n') if 'CONSOLE' in line)[:1500])
        return 2
    if at:
        print('picture: ' + sheet)
        return 0
    raw = m.group(1)
    try:
        list_ = json.loads(raw)
    except ValueError:
        list_ = [html.unescape(raw)]
    size = len(src.encode()) // 1024
    if size > 320:
        list_.append('The page weighs %d KB.' % size)
    if '<script src=' in src:
        list_.append('The page still loads its scripts: run inline.py on it before you hand it over.')
    notes = [t[5:] for t in list_ if t.startswith('NOTE ')]
    list_ = [t for t in list_ if not t.startswith('NOTE ')]
    print('%s: %s' % (os.path.basename(page), 'nothing to mend' if not list_ else '%d to mend' % len(list_)))
    for t in sorted(list_, key=lambda t: not t.startswith('ERROR'))[:24]:
        print('- ' + t)
    for t in notes:
        print('note: ' + t)
    print('picture: ' + sheet)
    return 1 if list_ else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
