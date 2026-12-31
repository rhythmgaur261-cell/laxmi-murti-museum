"""Moves the whole website to another address, for example:
    python3 tools/set-domain.py https://laxmimoortimuseum.com
Run it once in the root of the repository, look at the changes, then commit."""
import os, re, sys, urllib.parse
new = sys.argv[1].rstrip('/')
old = re.search(r'Sitemap: (.*)/sitemap\.xml', open('robots.txt').read())[1]
po, pn = urllib.parse.urlparse(old).path, urllib.parse.urlparse(new).path
q = lambda s: urllib.parse.quote(s, safe='')
n = 0
for d, _, files in os.walk('.'):
    if '.git' in d.split(os.sep) or d.startswith('./tools'): continue
    for f in files:
        if not f.endswith(('.html', '.json', '.xml', '.txt')) or f.startswith('LICENSE'): continue
        p = os.path.join(d, f); s = t = open(p, encoding='utf-8').read()
        t = t.replace(old, '\0A').replace(q(old), '\0B')
        if po: t = t.replace(po + '/', pn + '/')
        elif pn: sys.exit('Moving from a bare domain into a folder is not supported.')
        t = t.replace('\0A', new).replace('\0B', q(new))
        if t != s: open(p, 'w', encoding='utf-8').write(t); n += 1
print(n, 'files now use', new)
