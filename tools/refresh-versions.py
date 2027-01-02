"""Run after changing site.js, site.css, count.js or an index.json, so that every phone takes the new file at once:
    python3 tools/refresh-versions.py"""
import glob, hashlib, re
mark = lambda p: hashlib.md5(open(p, 'rb').read()).hexdigest()[:8]
marks = {f: mark('assets/' + f) for f in ('js/site.js', 'js/count.js', 'css/site.css')}
n = 0
for p in glob.glob('**/*.html', recursive=True):
    s = t = open(p, encoding='utf-8').read()
    for f, m in marks.items(): t = re.sub(re.escape(f) + r'\?v=\w+', f + '?v=' + m, t)
    t = re.sub(r'"index": "/([^"?]*index\.json)(\?v=\w+)?"', lambda x: '"index": "/%s?v=%s"' % (x[1], mark(x[1])), t)
    if t != s: open(p, 'w', encoding='utf-8').write(t); n += 1
print(n, 'pages refreshed')
