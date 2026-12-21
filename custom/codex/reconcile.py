"""Reconcile anonymous Buddy runs against local Codex lifecycle metadata only."""
import fcntl, hashlib, os, sqlite3, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
END = {'completed':'completed', 'interrupted':'cancelled', 'failed':'cancelled'}
ACTIVE = ('thinking','working','needs_user')

def reconcile(db, history):
    source = db.execute('select source from meta').fetchone()[0]
    def digest(v):
        return hashlib.sha256((source + v).encode()).hexdigest()
    live = {(k,t):(sid,r,n,state) for k,t,sid,r,n,state in db.execute(
        'select k,t,sid,turns.run,seq,state from sessions join turns using(sid) where state in (?,?,?)', ACTIVE)}
    if not live:
        return
    try:
        with sqlite3.connect('file:../sqlite/codex.db?mode=ro',uri=True,timeout=.2) as desktop:
            active = {digest(x) for x, in desktop.execute('select thread_id from active_chat_turns')}
    except sqlite3.Error:
        active = None
    known = {}
    for thread,turn,status,ended in history.execute(
            'select thread_id,turn_id,status,completed_at from thread_turns'):
        token = digest(turn)
        known.setdefault(token, []).append((digest(thread),status,ended))
    import time
    now = int(time.time())
    with db:
        db.execute('create table if not exists missing(sid,run,seq,first,last,hits,primary key(sid,run))')
        db.execute("delete from missing where not exists(select 1 from turns t where t.sid=missing.sid and t.run=missing.run and t.state in ('thinking','working'))")
        for (k,t),(sid,r,n,old) in live.items():
            rows = known.get(t, [])
            exact = [x for x in rows if x[0]==k]
            candidates = exact or rows
            state = None
            if len(candidates)==1 and candidates[0][2] is not None:
                state = END.get(candidates[0][1])
            if not state and not rows and active is not None and k not in active and old!='needs_user':
                prev = db.execute('select seq,first,last,hits from missing where sid=? and run=?',(sid,r)).fetchone()
                first,last,hits = now,now,1
                if prev and prev[0]==n and 0<=now-prev[2]<=180:
                    first,last,hits = prev[1:]
                    if now-last>=45:
                        last,hits = now,hits+1
                db.execute('insert or replace into missing values(?,?,?,?,?,?)',(sid,r,n,first,last,hits))
                if hits<6 or now-first<300:
                    continue
                state = 'cancelled'
            db.execute('delete from missing where sid=? and run=?',(sid,r))
            if state and db.execute('update turns set state=?,seq=seq+1 where sid=? and run=? and seq=? and state=?',
                          (state,sid,r,n,old)).rowcount:
                db.execute('insert into pending values(?,?,?,?)',(sid,r,n+1,state))

def main():
    os.umask(0o077)
    os.chdir(ROOT)
    lock = open('reconcile.lock','a')
    fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    db = sqlite3.connect('file:state.db?mode=rw',uri=True,timeout=.2)
    try:
        history = sqlite3.connect('file:../thread_history_1.sqlite?mode=ro',uri=True,timeout=.2)
        reconcile(db,history)
    except sqlite3.Error:
        db.rollback()
    # Reuse the hook's ordered delivery, per-session locks and receipt handling.
    if subprocess.run(['/usr/bin/pgrep','-x','miband-agent-buddy'],stdout=subprocess.DEVNULL).returncode:
        return
    for sid, in db.execute("select distinct sid from pending where state in ('completed','cancelled') order by rowid limit 4").fetchall():
        if len(sid)==32 and all(c in '0123456789abcdef' for c in sid):
            subprocess.run([sys.executable,'-I','report.py',sid],timeout=4)

if __name__ == '__main__':
    main()
