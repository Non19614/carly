from PIL import Image,ImageFont,ImageDraw
import subprocess as sp,pathlib,json,os
os.chdir(pathlib.Path(__file__).parent)
expiry=json.load(open('../fixtures/phase2_independent_e2e.json'))['scenarios']['D_incorrect_expired_duplicate_release']['expiredHandoverResult']
assert expiry==dict(fiberStatus='Expired',handoverAuthorized=False)
def clip(name,role,start,length,title,lines,note,old=False):
 im=Image.new('RGB',(1920,1080),'#faf8f4');d=ImageDraw.Draw(im)
 def label(x,y,text,size,b=False,color='#182028'):
  font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial'+(' Bold' if b else '')+'.ttf',size)
  assert font.getlength(text)<950,text
  d.text((x,y),text,font=font,fill=color)
 label(110,112,'CARLY    /    '+name.upper().replace('-','   '),30,True,'#b91c1c')
 label(110,285,title,62,True)
 for j,line in enumerate(lines):label(110,430+j*76,line,37)
 label(110,795,note,28,True,'#b91c1c')
 label(110,915,'CKB Testnet   ·   Test assets have no monetary value',28)
 label(110,964,'Recorded app session   ·   Setup and wait times cut',25,False,'#5f6670')
 im.paste('#e6e1d8',(1090,80,1092,1000))
 im.save('/tmp/carly-panel.png')
 sp.run(['ffmpeg','-v','error','-y','-loop','1','-i','/tmp/carly-panel.png','-ss',str(start),'-t',str(length),'-i','run-1797505759364/'+role+'.webm','-filter_complex','[1:v]crop=660:900,scale=792:1080[app];[0:v][app]overlay=1110:0:eof_action=endall,fps=30,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','16','-movflags','+faststart',name+'.mp4'],check=True)
clip('01-seller','seller',5.6,8,'Create a payment link',['Sneakers     /     100 test CKB','90 for goods + 10 for dispatch'],'WhatsApp share option shown. No message sent.')
clip('02-buyer','buyer',190,7,'Lock the payment',['Independent browser wallet','The buyer keeps the release code.'],'Wallet setup omitted. Code and QR masked.')
clip('03-dispatch','seller',197,6,'Confirm dispatch',['The seller claims 10 test CKB.','The remaining 90 stays locked.'],'Order ending AF57BD24')
clip('04-rider','rider',205,7,'Check before handover',['A matching code starts verification.','Wait for Fiber settlement before','releasing the parcel.'],'Code entered in a separate rider session.')
clip('05-withdrawal','seller',213,7,'Withdraw to CKB Testnet',['100.000    Gross proceeds','    0.450    Carly fee on goods','    0.002    Network fee allowance','  99.548    Committed output'],'Project demo recipient   ·   Hub holds funds until withdrawal')
clip('06-rejection','rider',240,7,'Wrong code rejected',['The rider sees a local mismatch.','The seller then cancels the goods hold.','90 test CKB cancelled · 10 settled'],'Cancellation confirmed. Wallet balance not measured.')
e=json.load(open('evidence.json'))[1]
im=Image.new('RGB',(1920,1080),'#faf8f4');d=ImageDraw.Draw(im)
def text(x,y,s,size,color='#182028'):
 d.text((x,y),s,font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf',size),fill=color)
text(112,98,'CARLY    /    07    TEST RESULTS',30,'#b91c1c')
text(112,205,'When delivery stops',68)
for i,(label,lines) in enumerate([('Recorded session · Order '+e['id'][-8:],['Goods hold     '+e['status'],str(e['goodsCkb'])+' test CKB','Dispatch     '+e['depositStatus']+'  ·  10 test CKB']),('Earlier test · Independent scenario D',['Fiber status     '+expiry['fiberStatus'],'Handover authorized     '+str(expiry['handoverAuthorized']),'No parcel release'])]):
 x=112+i*875
 d.line((x,385,x+805,385),fill='#b91c1c',width=3)
 text(x,420,label,34,'#b91c1c')
 for j,s in enumerate(lines):text(x,538+87*j,s,40)
text(112,882,'Sources    /    Carly order API   +   fixtures/phase2_independent_e2e.json',29)
text(112,953,'CKB Testnet   ·   Test assets have no monetary value   ·   Buyer balance not measured',28)
im.save('/tmp/carly-evidence.png')
sp.run(['ffmpeg','-v','error','-y','-loop','1','-i','/tmp/carly-evidence.png','-t','6','-r','30','-pix_fmt','yuv420p','07-evidence.mp4'],check=True)
