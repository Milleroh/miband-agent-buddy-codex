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
    matches = []
    for thread,turn,status in history.execute(
        'select thread_id,turn_id,status from thread_turns where completed_at is not null and status in (?,?,?)', tuple(END)):
        row = live.get((digest(thread), digest(turn)))
        if row:
            matches.append((row, END[status]))
    with db:
        for (sid,r,n,old),state in matches:
            if db.execute('update turns set state=?,seq=seq+1 where sid=? and run=? and seq=? and state=?',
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
