"""Local preview: python3 bake/serve.py [port]. Python's own server drops connections when a page asks for many files at once; this one queues them."""
import functools,http.server,pathlib,sys
class Server(http.server.ThreadingHTTPServer): request_queue_size=256; daemon_threads=True
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def end_headers(self): self.send_header('Cache-Control','no-cache'); super().end_headers()
    def log_message(self,*a): pass
if __name__=='__main__':
    port=int(sys.argv[1]) if len(sys.argv)>1 else 8931
    Server(('',port),functools.partial(Handler,directory=str(pathlib.Path(__file__).resolve().parent.parent/'site'))).serve_forever()
