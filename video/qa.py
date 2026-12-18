from pathlib import Path
import subprocess as sp,json,os,re,wave,hashlib
os.chdir(Path(__file__).parent)
f='carly-hackathon-demo.mp4'
print(hashlib.sha256(Path(f).read_bytes()).hexdigest())
v,a=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',f]))['streams']
assert (v['codec_name'],v['width'],v['height'],v['r_frame_rate'],v['nb_frames'],v['pix_fmt'])==('h264',1920,1080,'30/1','3600','yuv420p')
assert a['codec_name']=='aac' and a['channels']==2 and a['sample_rate']=='48000'
assert float(a['duration'])==float(v['duration'])==120
for file in ['carly-narration.wav','carly-narration-timed.wav']:
 with wave.open(file) as w:print(file,w.getnframes()/w.getframerate())
s=Path('carly-subtitles.srt').read_text().strip().split('\n\n')
def frames(st):
 h,m,t,ms=map(int,re.split('[:,]',st));return round(30*(3600*h+60*m+t+ms/1000))
end=0;words=[];ranges=[]
for i,block in enumerate(s,1):
 n,t,line=block.splitlines();start,stop=map(frames,t.split(' --> '))
 assert int(n)==i and end<=start<stop<=3600
 end=stop;words.append(line);ranges.append((start,stop))
orig=json.loads(Path('narrate.mjs').read_text().split('const scenes=')[1].split(';')[0])
assert ' '.join(words)==' '.join(' '.join(orig).replace('C K B','CKB').split())
raw=sp.check_output(['ffmpeg','-v','error','-xerror','-i',f,'-vf','crop=320:60:800:994,format=gray','-f','rawvideo','-'])
assert len(raw)==3600*19200
for lo,hi in ranges:
 for j in range(lo,hi):
  p=raw[j*19200:(j+1)*19200]
  assert max(p)>200 and min(p)<55,j
print(len(ranges),'cues',sum(b-a for a,b in ranges),'caption frames')
x,y,z=json.loads(Path('evidence.json').read_text())
assert x['status']=='SETTLED' and y['status']=='CANCELLED' and x['depositStatus']==y['depositStatus']=='SETTLED'
assert x['txHash']==z['hash'] and z['status']=='committed' and round(x['goodsCkb']*.995+x['depositCkb']-.002,3) in z['outputs']
assert round(45*.995+5,3)==49.775
