"""Local preview: python3 bake/serve.py [port]. Python's own server drops connections when a page asks for many files at once; this one queues them."""
import functools,http.server,json,pathlib,sys,threading,time,urllib.request
# Live aircraft near the city from adsb.fi, a volunteer network. Its open feed can't be read by a web page directly, so this passes it on.
# At most one request every five seconds, for personal use, as adsb.fi's terms ask.
FEED='https://opendata.adsb.fi/api/v3/lat/40.70/lon/-73.95/dist/26'; KEEP=('hex','flight','t','desc','category','lat','lon','alt_baro','alt_geom','track','true_heading','seen_pos','dbFlags')
air=dict(at=0.,body=b''); lock=threading.Lock()
def aircraft():
    with lock:
        if time.time()-air['at']>=5:
            air['at']=time.time(); d=json.load(urllib.request.urlopen(urllib.request.Request(FEED,headers={'User-Agent':'city-model-local-preview/1.0'}),timeout=9))
            air['body']=json.dumps(dict(now=d.get('now',time.time()*1000),ac=[{k:a[k] for k in KEEP if k in a} for a in d.get('ac') or d.get('aircraft') or []])).encode()
        return air['body']
class Server(http.server.ThreadingHTTPServer): request_queue_size=256; daemon_threads=True
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def end_headers(self): self.send_header('Cache-Control','no-cache'); super().end_headers()
    def log_message(self,*a): pass
    def do_GET(self):
        if self.path.split('?')[0]!='/air.json': return super().do_GET()
        try: body=aircraft(); code=200 if body else 503
        except Exception: body,code=b'',503
        self.send_response(code); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(body))); self.end_headers(); self.wfile.write(body)
if __name__=='__main__':
    port=int(sys.argv[1]) if len(sys.argv)>1 else 8931
    Server(('',port),functools.partial(Handler,directory=str(pathlib.Path(__file__).resolve().parent.parent/'site'))).serve_forever()
