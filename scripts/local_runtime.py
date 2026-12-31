"""Run Asset Forge's installed ComfyUI offline with all new data under .local."""
from pathlib import Path
import sys, os, subprocess, time
from forge import ROOT, FORGE, engine

if __name__ == '__main__':
    if engine.available(engine.COMFY+'/system_stats'):
        raise SystemExit('A local worker is already running')
    data=ROOT/'.local'/'comfy'
    args=[]
    for d in ('user','input','temp','output'):
        (data/d).mkdir(parents=True,exist_ok=True)
        args.extend(['--'+d+'-directory',str(data/d)])
    stop=data/'stop'
    env=dict(os.environ, HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1', PYTHONDONTWRITEBYTECODE='1',
             HF_HUB_DISABLE_TELEMETRY='1', PYTHONUTF8='1',TORCH_HOME=str(data/'torch'))
    with open(data/'runtime.log','w',encoding='utf8') as log:
        proc=subprocess.Popen([sys.executable,'-B','-u','main.py','--listen','127.0.0.1','--port','8188',
             '--offline','--disable-all-custom-nodes','--whitelist-custom-nodes','assetforge_ace.py',
             '--disable-auto-launch','--disable-metadata',*args],env=env,cwd=FORGE/'.runtime'/'ComfyUI',
             stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW)
        stamp=stop.stat().st_mtime_ns if stop.exists() else 0
        try:
            while proc.poll() is None and (not stop.exists() or stop.stat().st_mtime_ns==stamp): time.sleep(1)
        finally:
            if proc.poll() is None:
                import psutil
                for child in psutil.Process(proc.pid).children(recursive=True):child.terminate()
                proc.terminate()
            else:sys.exit(proc.returncode)
