"""Run at portal root. Offline library regression, no Firebase credentials."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
import json
from pathlib import Path

class Site(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

ThreadingHTTPServer.request_queue_size=64
server=ThreadingHTTPServer(('127.0.0.1',0),Site)
Thread(target=server.serve_forever,daemon=True).start()
root=f'http://127.0.0.1:{server.server_port}/'
url=root+'index.html?widok=biblioteka'
modules={
 'firebase-app.js':'export const initializeApp=()=>({})',
 'firebase-auth.js':"""
 const auth={currentUser:{uid:'A',displayName:'QA'}};
 export const getAuth=()=>auth,onAuthStateChanged=(a,cb)=>{
   window.change=u=>{a.currentUser=u;cb(u)};
   cb(a.currentUser);
 },setPersistence=0,browserLocalPersistence=0,browserSessionPersistence=0,sendPasswordResetEmail=0,
 createUserWithEmailAndPassword=0,signInWithEmailAndPassword=0,signOut=0,updateProfile=0;
 """,
 'firebase-firestore.js':"""export const getFirestore=()=>({}),collection=()=>0,onSnapshot=(q,options,listener)=>{
 const cb=typeof options==="function"?options:listener;
 cb({docs:[]});return ()=>{};
 };""",
 'kampanie-p2.mjs':'export const campaignInvitations=()=>({refresh(){},stop(){}})',
 'profil-analyzera.mjs':'export const pairingCode=async uid=>uid',
 'nazwa-gracza.mjs':"export const linkedSlots=async (uid,entries)=>uid==='A'&&entries?.length?['P1']:[]",
 'live.mjs':"export function follow(db,id,cb){window.subs??={};window.subs[id]=cb;return ()=>delete window.subs[id]} export function measured(){}"
}
cards=json.loads(Path('data/karty.json').read_text('utf8'))['cards']
expected=[str(c['summary']['entries'])+' wpisów' for c in cards.values() if c['profile_participants']]
assert expected
def route(r):
    path=urlsplit(r.request.url).path.split('/')[-1]
    if path in modules:
        return r.fulfill(body=modules[path],content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'})
    if not r.request.url.startswith(root):return r.abort()
    if path=='karty.json' and broken:return r.fulfill(status=503)
    if path in ('campaign.json','ksiegi.json'):reads.append(path)
    file=Path(urlsplit(r.request.url).path.lstrip('/')).resolve()
    if not file.is_relative_to(Path.cwd()) or not file.is_file():return r.fulfill(status=404)
    if file.suffix in ['.js','.mjs']:return r.fulfill(path=file,content_type='text/javascript')
    return r.fulfill(path=file)
modules['firebase-app.js']+=';export const getApps=()=>[]'
modules['firebase-firestore.js']+=';export const query=()=>0,where=()=>0'
modules['profil-analyzera.mjs']+=';export const matchesProfile=async (uid,rows)=>uid==="A"&&rows.length>0'
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    for width in [390,1440]:
        p=browser.new_page(viewport={'width':width,'height':900})
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.route('**/*',route)
        for broken in [False,False,True]:
            reads=[]
            p.goto(url,wait_until="domcontentloaded")
            expect(p.locator('.folio .entry-count')).to_have_text(expected)
            assert ('campaign.json' in reads)==broken,reads
            assert broken or not reads
            if not broken:
                p.wait_for_function('window.subs && Object.keys(window.subs).length>0')
                p.evaluate("""()=>{const id=Object.keys(window.subs)[0];const d=JSON.parse(sessionStorage.getItem('kd:library:1')).cards[id];
                  d.players.P1.report_number=987; liveReports.set(id,d); recentReports.set(id,d); window.subs[id](d);}""")
                expect(p.locator('.last').filter(has_text='987')).to_have_count(1)
                assert 987 != int(p.evaluate("JSON.parse(sessionStorage.getItem('kd:library:1')).cards[Object.keys(window.subs)[0]].players.P1.report_number"))
            assert not errors,errors
        broken=False
        p.goto(url,wait_until="domcontentloaded")
        counts=p.locator('.folio .entry-count')
        expect(counts).to_have_text(expected)
        p.evaluate('window.libraryIntact=true')
        links=p.locator('.folio h2 a[href*="tom.html"]')
        assert '&v=' in links.first.get_attribute('href')
        assert links.count()>0
        for href in links.evaluate_all('els=>els.map(e=>e.href)'):
            link=links.all()
            target=next(a for a in link if a.evaluate('a=>a.href')==href)
            target.click()
            inner=p.frame_locator('dialog[open] iframe').frame_locator('iframe')
            expect(inner.locator('body[data-ready]')).to_be_visible(timeout=12000)
            back=inner.get_by_text('Powrót do biblioteki')
            assert back.bounding_box()['y']>=0
            back.click()
            expect(p).to_have_url(url)
            expect(counts).to_have_text(expected)
            assert p.evaluate('window.libraryIntact')
        search=p.locator('#kampanie input').first
        search.fill(links.first.inner_text())
        p.locator('.folio:visible .enter-book').first.click()
        expect(p.locator('dialog[open] iframe')).to_have_count(1)
        p.go_back()
        expect(p.locator('dialog[open] iframe')).to_have_count(0)
        assert p.evaluate('window.libraryIntact')
        assert search.input_value()
        expect(p.locator('.folio:visible')).to_have_count(1)
        p.go_forward()
        expect(p.locator('dialog[open] iframe')).to_have_count(1)
        p.evaluate("change({uid:'B',displayName:'Other'})")
        expect(p.locator('#books')).to_contain_text('Nie masz jeszcze')
        expect(p.locator('.folio')).to_have_count(0)
        p.evaluate("change(null)")
        assert p.evaluate("sessionStorage.getItem('kd:library:1')") is None
        print(width,'PASS cards, cache, live, fallback, switch, logout')
        p.close()
        # First report before a dynasty archive or portraits have been generated.
        fresh=browser.new_page(viewport={'width':width,'height':900})
        fresh.on('pageerror',lambda e: errors.append(str(e)))
        fresh.route('**/*',route)
        cid='f'*32
        report={'schema':2,'campaign':{'public_id':cid,'name':'Nord'},
                'players':{'P1':{'profile':{'character':'Harald','character_id':123,
                'dynasty':'Yngling','primary_title':'Norwegia'},'report_number':1,
                'report_date':'1 stycznia 867','events':[]}}}
        fresh.route('**/'+cid+'/campaign.json',lambda r:r.fulfill(json=report))
        fresh.route('**/nazwa-gracza.mjs*',lambda r:r.fulfill(path=Path('nazwa-gracza.mjs'),content_type='text/javascript'))
        report['profile_participants']=[{'slot':'P1'}]
        report['players']['P1']['genealogy']={'members':[{'id':'123','name':'Constantine','parents':[]}]}
        fresh.goto(root+'tom.html?kampania='+cid+'#home')
        frame=fresh.frame_locator('iframe')
        expect(frame.locator('body[data-ready="1"]')).to_be_visible(timeout=12000)
        expect(frame.locator('.hero h1')).to_have_text('Norwegia')
        expect(frame.locator('.demoLine')).to_contain_text('Yngling')
        expect(frame.locator('.tomes button')).to_have_count(2)
        expect(frame.locator('.name small')).to_have_text('QA')
        fresh.frames[1].evaluate("change({uid:'B',displayName:'Other'})")
        expect(frame.locator('.name small')).to_have_text('Gracz P1')
        fresh.frames[1].evaluate('openVolume(0)')
        expect(frame.locator('#reader')).to_be_visible()
        fresh.frames[1].evaluate("location.href=document.querySelector('#tree a').href")
        assert '&v=' in fresh.frames[1].url
        label=frame.locator('.tree .king b')
        expect(label).to_have_text('Constantine')
        fresh.frames[1].evaluate('document.fonts.ready.then(()=>true)')
        assert label.evaluate('e=>e.offsetHeight<=parseFloat(getComputedStyle(e).lineHeight)+1 && getComputedStyle(e).color===getComputedStyle(e.parentElement).color')
        assert label.evaluate('e=>{e.textContent="Aleksander Konstantyn";return e.scrollWidth<=e.clientWidth+1 && e.offsetHeight<=2*parseFloat(getComputedStyle(e).lineHeight)+1}')
        assert not errors,errors
        fresh.close()
    browser.close()
server.shutdown()
