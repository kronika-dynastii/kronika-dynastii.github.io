"""Run from portal root with Python Playwright and Chrome. No external traffic."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


auth = """
const user={getIdToken:async()=>'qa',reload:async()=>{if(window.deleted){user.photoURL=null;user.displayName='QA2';window.saved={photoURL:null,displayName:user.displayName};window.deleted=false}},uid:'qa',displayName:'QA',photoURL:'logo-kronika-dynastii.png',email:'qa@example.invalid'};
export const getAuth=()=>({currentUser:user}),onAuthStateChanged=(a,cb)=>cb(location.pathname.endsWith('profil.html')?user:null);
export const signOut=()=>{},setPersistence=async()=>{},browserLocalPersistence=1,browserSessionPersistence=2,createUserWithEmailAndPassword=0;
export const signInWithEmailAndPassword=async()=>{throw {code:'auth/network-request-failed'}};
export const sendPasswordResetEmail=async(a,email)=>{
 if(email.startsWith('missing'))throw {code:'auth/user-not-found'};
 if(email.startsWith('offline'))throw {code:'auth/network-request-failed'};
 window.sent=true;
};
export const EmailAuthProvider={credential:(email,pw)=>pw==='current-qa'};
export const reauthenticateWithCredential=async(u,ok)=>{
 if(!ok)throw {code:'auth/invalid-credential'};
 window.verified=true;
};
export const updatePassword=async()=>{if(!window.verified)throw Error();window.changed=true};
export const updateProfile=async(u,v)=>{
 if(v.displayName==='Offline')throw {code:'auth/network-request-failed'};
 window.saved=v; Object.assign(u,v);
};
"""
modules = {
    'firebase-app.js': 'export const initializeApp=()=>({})',
    'firebase-auth.js': auth,
    'firebase-firestore.js': 'export const getFirestore=()=>({}),collection=0,onSnapshot=0',
    'znajomi.mjs': 'export const normalizeCode=c=>c,startFriends=()=>{}',
    'kampanie-p2.mjs': 'export const campaignInvitations=0',
    'nazwa-gracza.mjs': 'export const linkedSlots=0',
}
server = ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'


def route(r):
    path = urlsplit(r.request.url).path.split('/')[-1]
    if path == 'accounts:update':
        headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'}
        if r.request.method=='OPTIONS':
            return r.fulfill(status=204,headers=headers)
        assert r.request.post_data_json==dict(idToken='qa',displayName='QA2',deleteAttribute=['PHOTO_URL'])
        p.evaluate('window.deleted=true')
        return r.fulfill(json={},headers=headers)
    if path == 'firebase-config.json':
        if blocked == 'hang':
            return
        if blocked:
            return r.abort()
        return r.fulfill(json={})
    if path in modules:
        return r.fulfill(body=modules[path],content_type='text/javascript',
                         headers={'Access-Control-Allow-Origin':'*'})
    if r.request.url.startswith(url):
        return r.continue_()
    r.abort()


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    p=browser.new_page()
    p.set_default_timeout(5000)
    p.route('**/*',route)
    errors=[]
    p.on('pageerror',lambda e: (print(e,flush=True),errors.append(str(e))))
    loc=p.locator
    for width in [390,1440]:
        p.set_viewport_size(dict(width=width,height=850))
        for page in ['index.html?widok=biblioteka','profil.html']:
            blocked='hang' if width==390 and page=='profil.html' else True
            p.goto(url+page,wait_until='domcontentloaded',timeout=20000)
            expect(loc('#retry-account')).to_be_visible(timeout=14500)
            blocked=False
            with p.expect_navigation(wait_until='domcontentloaded',timeout=20000):
                if width==390:
                    p.evaluate("window.dispatchEvent(new Event('online'))")
                else:
                    p.click('#retry-account')
            expect(loc('#retry-account')).to_be_hidden()
            if page.startswith('index'):
                expect(loc('#forgot-password')).to_be_enabled()
                p.fill('#account-email','qa@example.invalid')
                p.fill('#account-password','fixture-only')
                p.click('#account-submit')
                expect(loc('#account-status')).to_contain_text('internet')
                for name in ['qa','missing','offline']:
                    p.fill('#account-email',name+'@example.invalid')
                    p.click('#forgot-password')
                    expect(loc('#account-status')).to_contain_text('internet' if name=='offline' else 'Jeśli konto')
                assert p.evaluate('window.sent')
                p.click('[data-mode=register]')
                expect(loc('#forgot-password')).to_be_hidden()
                print(width,'startup, retry, login, reset OK',flush=True)
        expect(loc('#display-name')).to_have_value('QA')
        p.set_input_files('#avatar-file','logo-kronika-dynastii.png')
        p.wait_for_selector('#portrait[src^="data:"]')
        p.click('#cancel-avatar')
        expect(loc('#portrait')).to_have_attribute('src','logo-kronika-dynastii.png')
        p.click('#remove-avatar')
        p.click('#cancel-avatar')
        assert not p.evaluate('window.saved')
        for mime,size,notice in [('image/png',4,'odczyta'),('text/plain',8,'Wybierz obraz'),('image/png',8388609,'Wybierz obraz')]:
            p.set_input_files('#avatar-file','logo-kronika-dynastii.png')
            p.wait_for_selector('#portrait[src^="data:"]')
            p.set_input_files('#avatar-file',dict(name='qa.png',mimeType=mime,buffer=bytes(size)))
            expect(loc('#save-result')).to_contain_text(notice)
            expect(loc('#portrait')).to_have_attribute('src','logo-kronika-dynastii.png')
            expect(loc('#profile-editor [type=submit]')).to_be_enabled()
        p.fill('#display-name','Offline')
        p.click('#profile-editor [type=submit]')
        expect(loc('#save-result')).to_contain_text('internet')
        p.fill('#display-name','QA2')
        p.click('#remove-avatar')
        p.click('#profile-editor [type=submit]')
        expect(loc('#save-result')).to_have_text('Profil zapisany.')
        assert p.evaluate("saved.photoURL===null && saved.displayName==='QA2'")
        p.set_input_files('#avatar-file','logo-kronika-dynastii.png')
        p.wait_for_selector('#portrait[src^="data:"]')
        p.click('#profile-editor [type=submit]')
        expect(loc('#save-result')).to_have_text('Profil zapisany.')
        assert p.evaluate("saved.photoURL.startsWith('data:image/')")
        p.click('#password-panel summary')
        for old,confirm,msg in [('current-qa','other-qa','jednakowe'),('invalid-qa','next-qa','obecne'),('current-qa','next-qa','zmienione')]:
            p.fill('#old-secret',old)
            p.fill('#new-secret','next-qa')
            p.fill('#confirm-secret',confirm)
            p.click('#change-password button')
            expect(loc('#password-result')).to_contain_text(msg)
            assert bool(p.evaluate('window.changed'))==(msg=='zmienione')
        expect(loc('#new-secret')).to_have_value('')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        p.goto(url+'profil.html?widok=znajomi',wait_until='domcontentloaded',timeout=20000)
        expect(loc('#profile-content')).to_be_visible()
        expect(loc('#account-settings')).to_be_hidden()
        print(width,'profile, avatar, password, friends OK',flush=True)
    assert not errors,errors
    browser.close()
server.shutdown()
