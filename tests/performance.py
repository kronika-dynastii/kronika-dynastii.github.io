"""Measure local pages at fixed request latency. Run from website root."""
import http.server
import statistics
import threading
import time
import sys
from playwright.sync_api import sync_playwright

baseline = '--baseline' in sys.argv
class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 64
    def handle_error(self,request,address):
        if not isinstance(sys.exc_info()[1],ConnectionError):
            super().handle_error(request,address)

class Site(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self,*args):
        pass
    def do_GET(self):
        time.sleep(.08)
        super().do_GET()
    def end_headers(self):
        self.send_header("Content-Security-Policy", "default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self'")
        if self.path.split('?')[0].endswith(('.webp','.png','.jpg')):
            self.send_header('Cache-Control','public,max-age=600')
        super().end_headers()

server=Server(('127.0.0.1',0),Site)
threading.Thread(target=server.serve_forever,daemon=True).start()
root='http://127.0.0.1:%s/'%server.server_port
ids=['10','e5101ed4706d4f109b91f02170d44a21','2c48d9e9b46448738c9af87a31439aa7']
pages=['index.html','index.html?widok=biblioteka']+['tom.html?kampania='+key for key in ids]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    for width in [1440,390]:
        for index,path in enumerate(pages):
            samples=[]
            for trial in range(3):
                ctx=browser.new_context(viewport={'width':width,'height':880},reduced_motion='reduce')
                page=ctx.new_page()
                page.set_default_timeout(12000)
                failures=[]
                page.on('pageerror',lambda e:failures.append(str(e)))
                # Isolate guest shells from cloud latency and never contact Firebase.
                start=time.perf_counter()
                page.goto(root+path,wait_until='domcontentloaded')
                if index>=2:
                    page.frame_locator('iframe').locator('body[data-ready]').wait_for()
                    assert page.frames[1].evaluate('campaignId')==ids[index-2]
                else:
                    page.locator('h1').first.wait_for()
                samples.append(round(time.perf_counter()-start,3))
                if index<2:
                    page.evaluate("Promise.all(Array.from(document.images).filter(i=>i.src).map(i=>i.decode()))")
                entries=[x for f in page.frames for x in f.evaluate("""performance.getEntriesByType('resource').map(e=>[e.name.split('?')[0].split('/').pop(),e.transferSize,Math.round(e.startTime),Math.round(e.responseEnd)])""")]
                assert not failures,failures
                if trial==0:
                    print('waterfall',width,index,[x for x in entries if x[0] in ('campaign.json','ksiegi.json','turn.js','menu613.js','start613.mjs','rozkladowka.png','rozkladowka.webp')],flush=True)
                if not baseline:
                    if index==1:
                        assert not any('rozkladowka' in e[0] for e in entries)
                    if index>=2:
                        async_scripts=[x for x in entries if x[0] in ('turn.js','menu613.js')]
                        assert len(async_scripts)==2 and max(x[2] for x in async_scripts)<min(x[3] for x in async_scripts)
                        requests=[x for x in entries if x[0]=='ksiegi.json']
                        assert len(requests)==(1 if index in (2,3) else 0)
                        if requests:
                            assert requests[0][2]<next(x[3] for x in entries if x[0]=='campaign.json')
                size=sum(x[1] for x in entries)//1024
                if not baseline and index==0:
                    assert any(x[0]=='rozkladowka.webp' and 0<x[1]<850000 for x in entries)
                if not baseline and index==1:
                    page.locator('#retry-account').wait_for()
                    page.click('#account-close')
                    page.wait_for_selector('img[data-spread][src]',state='attached')
                    page.locator('[data-spread]').evaluate("i=>i.decode()")
                if index==0 and trial==0:
                    page.reload(wait_until='domcontentloaded')
                    page.evaluate("Promise.all(Array.from(document.images).filter(i=>i.src).map(i=>i.decode()))")
                    if not baseline:
                        cached=page.evaluate("performance.getEntriesByType('resource').filter(e=>e.name.includes('.webp')||e.name.endsWith('logo-kronika-dynastii.png')).map(e=>e.transferSize)")
                        assert len(cached)>=2 and not any(cached),cached
                ctx.close()
            median=statistics.median(samples)
            print('result',width,index,median,size,samples,flush=True)
            if not baseline:
                assert median<3.0,(width,path,samples)
    browser.close()
server.shutdown()
