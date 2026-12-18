from PIL import Image,ImageDraw,ImageFont
import os,subprocess as sp,pathlib,wave,csv,shutil
os.chdir(pathlib.Path(__file__).parent)
tmp=pathlib.Path('/tmp/carly-v4');tmp.mkdir(exist_ok=True)
paper='#faf8f4';ink='#182028';red='#b91c1c';gray='#52616b';line='#d9d3ca';green='#116549'
mono='Courier New Bold'; serif='Georgia Italic'; bold='Arial Bold'
def txt(x,y,s,size=38,c=ink,font=bold,anchor='lm'):
 f=ImageFont.truetype('/System/Library/Fonts/Supplemental/'+font+'.ttf',size)
 assert f.getlength(s)<(1920-x if anchor=='lm' else 1840),(s,f.getlength(s))
 d.text((x,y),s,font=f,fill=c,anchor=anchor)
def art(p,x,y,w):
 a=Image.open(p).convert('RGBA');a=a.resize((w,round(a.height*w/a.width)),Image.Resampling.LANCZOS);im.paste(a,(x,y),a)
hero='../web/public/art/carly-hero.png';lock='../web/public/art/carly-locked.png'
def page(tag,foot='CKB Testnet   /   Test assets have no monetary value',dark=False):
 global d,im
 im=Image.new('RGB',(1920,1080),ink if dark else paper);d=ImageDraw.Draw(im)
 color=paper if dark else ink
 d.rounded_rectangle((94,65,148,115),8,outline=color,width=4)
 d.line((97,83,145,83),color,4);d.line((112,99,132,99),red,5)
 txt(168,91,'Carly',44,color);txt(373,94,tag.upper(),28,'#efab91' if dark else red,mono)
 txt(96,958,foot,29,line if dark else gray,'Arial')
def title(a,b,sub='',y=360):
 txt(96,y,a,82);txt(96,y+100,b,84,red,serif)
 if sub:txt(100,y+245,sub,37,gray,'Arial')
def slip(rows,y=575):
 for i,(k,v) in enumerate(rows):
  h=y+i*78;d.line((100,h,900,h),line,2);txt(101,h+38,k,33,gray,'Arial');txt(900,h+38,v,34,ink,mono,'rm')
def shoe(x,y,wrong=False):
 col='#ad673f' if wrong else '#527887'
 pts=[(0,150),(22,24),(65,32),(108,62),(170,56),(191,0),(230,12),(300,90),(435,131),(477,152),(491,198),(460,220),(0,220)]
 if wrong:pts=[(0,150),(12,-65),(200,-65),(224,85),(421,120),(478,150),(486,215),(0,215)]
 p=[(x+a,y+b) for a,b in pts];d.polygon(p,col,ink,width=6)
 d.rounded_rectangle((x-4,y+183,x+490,y+224),14,fill=paper,outline=ink,width=5)
 for i in range(4):
  u=x+195+i*20 if not wrong else x+157;v=y+36+i*19 if not wrong else y-18+i*26
  d.line((u,v,u+45,v-12),paper,9)
 d.line((x+25,y+140,x+110,y+140,x+170,y+105),paper,8)
def phone():
 d.rounded_rectangle((1100,125,1720,926),58,fill='white',outline=ink,width=10)
 d.rounded_rectangle((1320,150,1500,168),10,fill=ink)
 txt(1150,243,'@kicks_test',33);d.rectangle((1130,295,1690,694),'#eee9df');shoe(1165,386)
 txt(1150,757,'Sneakers',46);txt(1150,835,'Message seller',32,red)
shots=[]
def shot(start,name,src=None):
 i=len(shots);im.save(tmp/f'{i}.png');shots.append((start,name,src))
staged='Staged illustration   /   No customer transaction'
page('01   The order',staged);title('You ordered','sneakers.','The seller asks for payment upfront.');phone();shot(0,'Social order')
page('01   The delivery',staged);title('Buyers fear','paying first.','The wrong item arrives.');art(hero,1100,260,650);shoe(1100,567,True);shot(4,'Wrong item')
page('01   The delivery',staged);title('Sellers fear','delivering first.','A failed delivery still costs money.');art(hero,1030,280,770);txt(1410,855,'DELIVERY FAILED',43,red,mono,'mm');shot(8.5,'Failed delivery')
page('02   Meet Carly');title('Your money waits','until delivery.','A payment link powered by Fiber Network.');art(lock,1170,270,570);shot(13,'Carly')
page('02   Product');art('../docs/screenshots/phase4/desktop-home.png',40,160,1380);d.rounded_rectangle((1420,80,1830,944),36,fill=ink);art('../docs/screenshots/phase4/mobile-home.png',1437,105,375);shot(15.5,'Desktop and mobile home')
def app(t,role,ss,tag,a,b,rows,foot='Live CKB Testnet   /   Test assets have no monetary value'):
 page(tag,foot);title(a,b,y=290);slip(rows,535)
 d.line((1010,78,1010,985),line,2);shot(t,tag,(role,ss))
app(20.5,'seller',5.9,'03   Seller','Create a link','for sneakers.',[('Goods','90 test CKB'),('Dispatch','10 test CKB'),('Order total','100 test CKB')])
app(25,'seller',10,'03   Seller','Share it','in the chat.',[('WhatsApp','Share link'),('Instagram','Copy message'),('Preview only','No DM sent')])
app(32,'buyer',190,'04   Buyer','Lock payment','in the browser.',[('Wallet','Independent Fiber'),('Committed','100 test CKB'),('Setup omitted','QR masked')])
app(39,'seller',197,'04   Dispatch','Dispatch releases','the deposit.',[('Seller receives','10 test CKB'),('Goods stay locked','90 test CKB'),('Release code','Buyer only')])
page('05   At the door',staged);title('Inspect first.','Then share the code.','Only if the order is right.');art(hero,1130,255,665);shoe(1125,600);shot(46,'Inspection')
app(51.5,'rider',205,'05   Rider','Verify the code.','Wait for Fiber.',[('Code entered','Separate session'),('Handover','After settlement'),('Seller balance','Held on hub')])
app(60.5,'seller',213.5,'05   Withdrawal','From the hub','to a test wallet.',[('Gross · test CKB','100.000'),('Carly fee','0.450'),('Network allowance','0.002'),('L1 output · demo address','99.548')])
app(65.5,'rider',240,'06   Rejection','Wrong code?','No handover.',[('Local code check','Mismatch'),('Payment release','Blocked')])
page('06   Earlier test',dark=True);txt(100,300,'Expired payment',82,paper);txt(100,440,'Handover blocked.',90,'#efab91',serif);txt(100,640,'fiberStatus              Expired',44,paper,mono);txt(100,720,'handoverAuthorized       false',44,paper,mono);txt(100,835,'Earlier independent test   /   Scenario D   /   phase2_independent_e2e.json',32,line);shot(68,'Earlier expiry evidence')
page('06   Rejected delivery');title('Goods cancelled.','Deposit settled.',y=285);slip([('Goods hold cancelled','90 test CKB'),('Dispatch retained','10 test CKB'),('Goods fee','0 test CKB')],540);art(lock,1190,240,500);txt(100,849,'Recorded order …986af173   /   Buyer balance change not measured',32,gray,'Arial');shot(71,'Order API cancellation')
page('06   Dispatch terms');title('When is the','deposit earned?',y=285);slip([('Before dispatch','Refundable'),('After dispatch','Seller keeps it'),('Carly fee on deposit','Zero')],550);art(hero,1110,300,660);shot(76,'Dispatch terms')
for j,t in enumerate([81,84,87]):
 page('07   Fiber Network',dark=True);txt(100,249,'How the payment moves',72,paper)
 for k,(a,b) in enumerate([('Buyer','Browser node'),('Fiber','Hold invoice'),('Carly Hub','Seller balance'),('CKB L1','Withdrawal')]):
  x=98+442*k;active=k<=j+1
  d.rounded_rectangle((x,408,x+380,624),22,fill=paper if active else '#283641')
  txt(x+30,482,a,44,ink if active else line);txt(x+30,558,b,34,gray if active else line,'Arial')
  if k<3: d.polygon([(x+394,506),(x+421,506),(x+421,495),(x+437,516),(x+421,537),(x+421,526),(x+394,526)],'#efab91')
 txt(100,751,['Fiber checks the secret and the timeout.','Seller balances stay on the hub until withdrawal.','A separate testnet float funds the L1 withdrawal.'][j],44,paper)
 txt(100,830,'Tamper-evident records are anchored to CKB.',35,'#efab91','Arial')
 shot(t,'Architecture '+str(j+1))
for j,rows in enumerate([[('300/300','Public hub holds · 150 settled, 150 cancelled'),('30/30','Capped one-hop auto-expiry tests'),('6/6','Independent scenarios · 5 browser, 1 local node')],[('14/14','Financial safety tests'),('10/10','Withdrawal attack checks'),('5','Upstream Fiber issues reported · #1872–1876')]]):
 page('07   Engineering evidence');txt(100,240,'Test results',74)
 for k,(a,b) in enumerate(rows):
  y=400+156*k;d.line((100,y-75,1815,y-75),line,2);txt(100,y,a,72,red);txt(620,y,b,44)
 txt(100,847,'Repository benchmarks and safety tests   /   Historical runs',32,gray,'Arial');shot(90+j*4,'Test evidence '+str(j+1))
page('08   Lagos');title('Starting with','social sellers.','Planned pilot for vendors who accept crypto.');phone();txt(100,819,'Illustrative storefront   /   Pilot pending',31,red);shot(98,'Target merchants')
page('08   Business model');txt(95,360,'0.5%',190,red);txt(100,555,'on settled goods',65);txt(100,670,'No fee on cancelled or expired goods.',39,gray,'Arial')
txt(1040,242,'SEPARATE EXAMPLE  /  TEST TUSD',32,red,mono)
for i,(a,b) in enumerate([('Goods','45.000'),('Dispatch','5.000'),('Carly fee','−0.225'),('Seller net','49.775')]):
 y=375+119*i;d.line((1040,y-58,1810,y-58),line,2);txt(1040,y,a,41);txt(1810,y,b,46,green if i==3 else ink,mono,'rm')
shot(102,'Separate TUSD fee calculation')
page('08   Roadmap');title('Next stop,','Lagos.',y=250);slip([('Working today','CKB Testnet'),('Next','Merchant pilot'),('Future','Mainnet settlement'),('Future','Local cash-out')],500);art(hero,1045,287,755);shot(107,'Roadmap')
page('08   Carly',dark=True);txt(960,307,'Carly',150,paper,bold,'mm');txt(960,526,'Your money waits until your parcel arrives.',72,'#efab91',serif,'mm');txt(960,733,'carly-five.vercel.app',49,paper,mono,'mm');txt(960,815,'github.com/Non19614/carly   ·   Private repository',32,line,'Arial','mm');shot(113,'Close')
with wave.open('carly-narration.wav') as w:
 data=w.readframes(w.getnframes());rate=w.getframerate();track=bytearray(120*rate*2)
 for row,t in zip(csv.DictReader(open('timings.tsv'),delimiter='\t'),[.1,13.1,20.5,32,46,65.5,81,98]):
  offset=int(float(row['start_s'])*rate)*2;n=int(float(row['duration_s'])*rate)*2;at=int(t*rate)*2
  part=data[offset:offset+n].ljust(n,b'\0')
  pauses={4:[(35.1,.8),(39.32,1.1)],5:[(52.02,1.1),(55.79,1.5)]}
  for pos,gap in reversed(pauses.get(int(row['scene']),[])):
   z=int(pos*rate)*2-offset
   part=part[:z]+bytes(int(gap*rate)*2)+part[z:]
  track[at:at+len(part)]=part
 with wave.open(str(tmp/'voice.wav'),'wb') as out:out.setparams(w.getparams());out.writeframes(track)
def render(i):
 t,name,src=shots[i];length=(shots[i+1][0] if i+1<len(shots) else 120)-t
 cmd=['ffmpeg','-v','error','-y','-loop','1','-framerate','30','-i',str(tmp/f'{i}.png')]
 if src:cmd+=['-ss',str(src[1]),'-i','run-1797505759364/'+src[0]+'.webm','-filter_complex','[1:v]crop=694:900,scale=832:1080[app];[0:v][app]overlay=1050:0,format=yuv420p']
 sp.run(cmd+['-t',str(length),'-pix_fmt','yuv420p','-c:v','libx264','-threads','4','-preset','veryfast','-crf','16',str(tmp/f'{i}.mp4')],check=True)
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(3) as pool:list(pool.map(render,range(len(shots))))
(tmp/'list.txt').write_text(''.join(f"file '{i}.mp4'\n" for i in range(len(shots))))
sp.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',str(tmp/'list.txt'),'-i',str(tmp/'voice.wav'),'-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart','carly-V4-rough.mp4'],check=True)
pathlib.Path('carly-storyboard.md').write_text('# Carly · V4 rough cut\n\nTimes in seconds. Sources from the V3 manifest.\n\n|Start|Shot|Recording and offset|\n|---|---|---|\n'+''.join(f'|{t}|{n}|{str(s) if s else "Graphic or screenshot"}|\n' for t,n,s in shots))
