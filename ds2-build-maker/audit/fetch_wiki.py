"""Fetch wikitext for many titles (50 per request) into one JSON {title: wikitext|None}."""
import json, sys, time, urllib.parse, urllib.request
titles = json.load(open(sys.argv[1])); out = {}
for i in range(0, len(titles), 50):
    batch = titles[i:i + 50]
    q = urllib.parse.urlencode({'action': 'query', 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main',
                                'titles': '|'.join(batch), 'redirects': 1, 'format': 'json', 'formatversion': 2})
    req = urllib.request.Request('https://darksouls2.wiki.gg/api.php?' + q, headers={'User-Agent': 'ds2-data-audit/1.0'})
    d = json.load(urllib.request.urlopen(req, timeout=60))['query']
    back = {t: t for t in batch}
    for k in ('normalized', 'redirects'):
        for n in d.get(k, []):
            for t, v in list(back.items()):
                if v == n['from']: back[t] = n['to']
    pages = {p['title']: (p['revisions'][0]['slots']['main']['content'] if 'revisions' in p else None) for p in d['pages']}
    for t in batch: out[t] = {'page': back[t], 'text': pages.get(back[t])}
    time.sleep(0.5)
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False)
print(len(out), 'fetched,', sum(v['text'] is None for v in out.values()), 'missing')
