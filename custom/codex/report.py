import os,sys,sqlite3,json,uuid,hashlib,signal,time,fcntl,subprocess as sp,plistlib
from pathlib import Path
os.umask(0o077)
root=Path(__file__).resolve().parent
os.chdir(root)
app='io.github.jamesgzm.miband-agent-buddy'
def stop(*_): os._exit(0)
signal.signal(signal.SIGALRM,stop)
signal.setitimer(signal.ITIMER_REAL,2.35)
def ident():return uuid.uuid4().hex
def key(s):return hashlib.sha256((source+s).encode()).hexdigest()
def executable():
 for i in range(2):
  try:
   path=Path(Path('bundle').read_text().strip() if not i else sp.check_output(['/usr/bin/mdfind','kMDItemCFBundleIdentifier == "'+app+'"'],text=True,timeout=.3).strip())
   if not path.is_absolute():continue
   info=plistlib.loads((path/'Contents/Info.plist').read_bytes())
   exe=path/'Contents/MacOS'/info['CFBundleExecutable']
   if info['CFBundleIdentifier']==app and exe.is_file():
    if i:Path('bundle').write_text(str(path))
    return str(exe)
  except Exception:pass
 raise ValueError()
def drain(s):
 with open(s+'.lock','a') as lock:
  until=time.monotonic()+.45
  while True:
   try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB);break
   except BlockingIOError:
    if time.monotonic()>until:return
    time.sleep(.01)
  for _ in range(4):
   row=q('select run,seq,state from pending where sid=? order by run,seq limit 1',(s,)).fetchone()
   if not row:return
   r,n,state=row
   cmd=[executable(),'--buddy-cli','report','--source',source,'--session',s,'--run',str(r),'--seq',str(n),'--state',state]
   resp=json.loads(sp.check_output(cmd,timeout=.55,stderr=sp.DEVNULL))
   code=resp.get('code')
   if code not in ('accepted','ignored'):return
   with db:
    q('delete from pending where sid=? and run=? and seq=?',(s,r,n))
    q('update turns set receipt=?, acknowledged=? where sid=? and run=?',(code,n,s,r))
def main():
 global db,q,source
 db=sqlite3.connect('state.db',timeout=.18)
 q=db.execute
 if sys.argv[1:]==['init']:
  db.executescript('''create table meta(source primary key);
  create table sessions(k primary key,sid unique,run integer);
  create table turns(sid,t,run integer,seq integer,state,receipt,acknowledged integer,primary key(sid,t),unique(sid,run));
  create table pending(sid,run integer,seq integer,state,primary key(sid,run,seq));''')
  with db:q('insert into meta values(?)',(ident(),))
  return
 source=q('select source from meta').fetchone()[0]
 if len(sys.argv)>1:
  drain(sys.argv[1]);return
 data=json.load(sys.stdin)
 ev=data.get('hook_event_name')
 # Only the blocking input tool. Async questions do not expose a resolution hook.
 if ev=='PreToolUse' and data.get('tool_name')=='request_user_input':ev='BlockingInput'
 if data.get('agent_id') or not data.get('session_id') or not data.get('turn_id'):return
 k,t=key(data['session_id']),key(data['turn_id'])
 del data
 with db:
  q('begin immediate')
  rec=q('select sid,run from sessions where k=?',(k,)).fetchone()
  if not rec:
   if ev!='UserPromptSubmit':return
   rec=(ident(),0)
   q('insert into sessions values(?,?,?)',(k,*rec))
  s,r=rec
  old=q('select run,seq,state from turns where sid=? and t=?',(s,t)).fetchone()
  if ev=='UserPromptSubmit' and not old:
   if q('select count(*) from pending where sid=?',(s,)).fetchone()[0]>=48:
    old=True
   else:
    r+=1;n=1;state='thinking'
    q('update sessions set run=? where k=?',(r,k))
    q('insert into turns values(?,?,?,?,?,null,0)',(s,t,r,n,state))
    q('insert into pending values(?,?,?,?)',(s,r,n,state))
  elif old and old[2] in ('thinking','working','needs_user') and ev!='UserPromptSubmit':
   if q("select 1 from sqlite_master where name='missing'").fetchone():
    q('delete from missing where sid=? and run=?',(s,old[0]))
   terminal=ev in ('Stop','Interrupt')
   if not terminal and r!=old[0]:return
   # Only a new parent inference or a terminal transition clears an approval wait.
   if ev=='PreModelRequest' and old[2]!='needs_user':return
   if ev=='PreToolUse' and old[2]=='needs_user':return
   state={'PreToolUse':'working','PermissionRequest':'needs_user','BlockingInput':'needs_user',
          'PreModelRequest':'thinking','Interrupt':'cancelled','Stop':'completed'}[ev]
   if state==old[2]:return
   if not terminal and q('select count(*) from pending where sid=?',(s,)).fetchone()[0]>=48:return
   r,n=old[0],old[1]+1
   q('update turns set seq=?,state=? where sid=? and t=?',(n,state,s,t))
   q('insert into pending values(?,?,?,?)',(s,r,n,state))
  elif not old or ev not in ('Stop','Interrupt','UserPromptSubmit'):return
 if ev not in ('Stop','Interrupt'):
  if (not old or ev!='UserPromptSubmit') and q('select 1 from pending where sid=?',(s,)).fetchone():
   sp.Popen([sys.executable,'-I',str(root/'report.py'),s],stdin=-3,stdout=-3,stderr=-3,start_new_session=True)
 else:
  drain(s)
  if ev!='PreToolUse':
   other=q("select sid from pending where sid<>? and state in ('completed','cancelled') order by rowid limit 1",(s,)).fetchone()
   if other:drain(other[0])
try:main()
except Exception:pass
if len(sys.argv)==1:print('{}')
