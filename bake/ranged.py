"""A web file read in pieces with curl, so only the needed parts of a large Parquet file are downloaded."""
import subprocess,io
class Ranged(io.RawIOBase):
    def __init__(s,u): s.u=u; s.p=0; s.got=0; s.n=int(subprocess.run(['curl','-fsSI','-m','30',u],capture_output=True,text=True,check=True).stdout.lower().split('content-length:')[1].split()[0])
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def read(s,k=-1):
        k=s.n-s.p if k is None or k<0 else min(k,s.n-s.p)
        if k<=0: return b''
        b=subprocess.run(['curl','-fsS','-m','100','-A','city-model/1.0','-r',f'{s.p}-{s.p+k-1}',s.u],capture_output=True,check=True).stdout; s.p+=len(b); s.got+=len(b); return b
    def readinto(s,b): d=s.read(len(b)); b[:len(d)]=d; return len(d)
