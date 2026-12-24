"""Fourth-round catalog acceptance on an isolated MySQL instance."""
import os, sys, runpy, subprocess
from pathlib import Path

root=Path(__file__).resolve().parents[2]
original_run=subprocess.run
original_popen=subprocess.Popen
upload_root=None
def popen(args,*positional,**kwargs):
    global upload_root
    if isinstance(args,list) and args[:2]==['java','-jar']:
        upload_root=kwargs.get('env',{}).get('MED_UPLOAD_ROOT')
    return original_popen(args,*positional,**kwargs)
def run(args,*positional,**kwargs):
    if isinstance(args,list) and len(args)>1 and args[:2]==['node','tests/unified.cjs']:
        args=['node','tests/catalog-round4.cjs']
        kwargs['timeout']=240
        kwargs['env']=dict(kwargs.get('env',os.environ),MED_UPLOAD_ROOT=upload_root)
    return original_run(args,*positional,**kwargs)
subprocess.run=run
subprocess.Popen=popen
try:
    sys.argv=[str(root/'frontend/tests/unified.py')]
    runpy.run_path(str(root/'frontend/tests/unified.py'),run_name='__main__')
finally:
    subprocess.run=original_run
    subprocess.Popen=original_popen
