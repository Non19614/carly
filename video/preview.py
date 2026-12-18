import sys,subprocess as sp,pathlib
from PIL import Image, ImageDraw,ImageFont
d=pathlib.Path(sys.argv[1])
for role in sys.argv[2:]:
 f=d/(role+'.webm')
 duration=float(sp.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
 print(role,duration)
 sp.run(['ffmpeg','-loglevel','error','-y','-i',f,'-vf',f'fps=1/2,scale=160:-1,tile=8x{int(duration/16)+1}','-frames:v','1','/tmp/'+role+'.jpg'])
