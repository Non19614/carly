from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import subprocess as sp,os,re,json
os.chdir(Path(__file__).parent)
cues="""0.1 3.2 You order sneakers from Instagram, pay upfront,
3.28 5.62 and receive something completely different.
5.75 7.75 The seller already has your money.
7.9 9.93 But sellers face a problem too:
10 12.9 failed deliveries and wasted dispatch costs.
13.1 14.3 Meet Carly.
14.32 17.65 A delivery-gated payment link powered by Fiber Network.
17.8 20.2 Your money waits until your parcel arrives.
20.5 23.6 The seller enters the product price and dispatch cost,
23.7 27.3 then shares a Carly payment link through WhatsApp or Instagram.
27.4 29.06 No new marketplace.
29.1 31.35 Just a safer way to complete the sale.
32 34.48 The buyer locks payment using a Fiber wallet
34.48 36.5 running directly in their browser.
37.32 39.05 The seller sees committed funds,
39.05 41.5 but cannot collect the goods payment yet.
42.65 45.22 Only the buyer controls the release code.
46 48.5 At delivery, the buyer inspects the parcel
48.5 51.48 and shares their release code only if satisfied.
51.8 53.56 Carly verifies the code
53.56 56.1 and confirms settlement directly on Fiber.
57.46 60.98 Only then is the rider authorized to hand over the parcel.
62.5 64.12 The seller gets paid.
65.5 67.88 Wrong release code? Rejected.
67.96 70.66 Expired payment? Handover blocked.
70.8 72.45 If the buyer rejects the parcel,
72.45 74.52 the goods payment can be refunded.
74.61 77.44 The dispatch deposit follows the agreed terms,
77.49 80.38 and Carly charges no goods settlement fee.
81 83.52 Fiber hold invoices enforce these payment conditions
83.52 85.2 at the network level.
85.43 88.06 Carly combines browser-based Fiber nodes,
88.11 91.29 stablecoin payments, external wallet withdrawals
91.29 94.38 and tamper-evident records anchored to CKB.
94.5 97.38 The protection is built into the payment itself.
98 100.58 We're starting with Lagos social-commerce vendors
100.58 102.45 who already accept crypto.
102.55 104.77 Carly earns just zero point five percent
104.77 106.82 on successful goods payments.
106.98 109.98 Next, we'll validate the product with local merchants
109.98 112.34 and prepare for commercial settlement.
112.42 113.46 Carly.
113.5 116.35 Your money waits until your parcel arrives."""
def stamp(t):
 m,s=divmod(round(t*1000),60000);return f'00:{m:02}:{s//1000:02},{s%1000:03}'
srt='';cards={};words=[]
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf',43)
for i,row in enumerate(cues.splitlines(),1):
 a,b,s=row.split(' ',2);a=float(a);b=float(b);words.append(s)
 srt+=f'{i}\n{stamp(a)} --> {stamp(b)}\n{s}\n\n'
 w=round(font.getlength(s))+76;assert w<1780
 card=Image.new('RGBA',(w,74));d=ImageDraw.Draw(card);d.rounded_rectangle((0,0,w-1,73),17,'#101820',outline='#53616b',width=2)
 d.text((w//2,35),s,font=font,anchor='mm',fill='white')
 for j in range(round(30*a),round(30*b)):cards[j]=card
orig=json.loads(Path('narrate.mjs').read_text().split('const scenes=')[1].split(';')[0])
assert ' '.join(words)==' '.join(' '.join(orig).replace('C K B','CKB').split())
Path('carly-subtitles.srt').write_text(srt)
src='carly-V4-rough.mp4'
if not Path('/tmp/carly-score.pcm').exists():sp.run(['node','score.mjs'],check=True)
read=sp.Popen(['ffmpeg','-loglevel','error','-i',src,'-pix_fmt','rgb24','-f','rawvideo','-'],stdout=sp.PIPE)
write=sp.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','1920x1080','-r','30','-i','-','-i',src,'-f','s16le','-ar','48000','-ac','2','-i','/tmp/carly-score.pcm','-filter_complex','[1:a]pan=stereo|c0=c0|c1=c0[v];[2:a]volume=-4dB[m];[v][m]amix=inputs=2:normalize=0,alimiter=limit=0.82:level=false:latency=1[a]','-map','0:v','-map','[a]','-c:v','libx264','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-b:a','256k','-movflags','+faststart','carly-V5-review.mp4'],stdin=sp.PIPE)
cuts=[round(float(x)*30) for x in re.findall(r'^\|([0-9.]+)\|',Path('carly-storyboard.md').read_text(),re.M)][1:]
for j in range(3600):
 frame=Image.frombytes('RGB',(1920,1080),read.stdout.read(1920*1080*3))
 if j in cuts:old=prev;start=j
 prev=frame
 if j>=cuts[0] and j-start<5:frame=Image.blend(old,frame,(j-start+1)/6)
 if j in cards:
  frame=frame.copy();c=cards[j];frame.paste(c,((1920-c.width)//2,986),c)
 write.stdin.write(frame.tobytes())
write.stdin.close();assert write.wait()==read.wait()==0
