import subprocess as sp, wave, pathlib,os,re
os.chdir(pathlib.Path(__file__).parent)
files=[next(pathlib.Path('.').glob('scene1-A*.mp3'))]+[f'bella-{i}.mp3' for i in range(2,9)]
rate=48000
with wave.open('carly-narration.wav','wb') as w, open('timings.tsv','w') as t:
 w.setparams((1,2,rate,0,'NONE','NONE'))
 print('scene\tstart_s\tduration_s',file=t)
 for i,f in enumerate(files):
  raw=sp.check_output(['ffmpeg','-v','error','-i',f,'-af','silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.08,areverse,loudnorm=I=-18:TP=-2:LRA=9','-ar',str(rate),'-f','s16le','-'])
  if i:w.writeframes(bytes(int(rate*.24)*2))
  print(i+1,round(w.tell()/rate,3),round(len(raw)/2/rate,3),sep='\t',file=t)
  w.writeframes(raw)
 print(w.tell()/rate)
