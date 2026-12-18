import fs from 'node:fs'
const sr=48000,n=120*sr,L=new Float32Array(n),R=new Float32Array(n),tau=Math.PI*2
function note(s,m,d,v,pan=0,type=0){
 let f=440*2**((m-69)/12),w=tau*f/sr,at=Math.round(s*sr)
 for(let i=0;i<sr*d&&i+at<n;i++){
  let t=i/sr,x=w*i
  let y=type===1?Math.sin(x+0.15*Math.sin(t*3))+0.23*Math.sin(2*x):type===2?Math.sin(x+6*(1-Math.exp(-50*t))):Math.sin(x)+.3*Math.sin(2.003*x)+.1*Math.sin(3.01*x)
  y*=v*Math.min(1,t/(type===1?.6:.009),(d-t)/.12)*(type===1?Math.sin(Math.PI*t/d)**.6:Math.exp(-4*t/d))
  L[at+i]+=y*(1-pan);R[at+i]+=y*(1+pan)
 }
}
const chords=[[38,54,57,61,64],[33,52,56,59,61],[35,50,54,57,61],[31,50,54,57,59]]
for(let b=0;b<48;b++){
 let s=b*2.5,c=chords[b>=45?0:b%4],v=b<5?.65:1
 c.forEach((m,j)=>note(s+.04*j,m,3.7,(j?.014:.032)*v,(j-2)*.17,1))
 if(b>4&&b<45){
  for(let t of [0,1.25])note(s+t,35,.34,.042,0,2)
  for(let j of [0,3,5,6])note(s+j*.3125,c[1+(b+j)%4],.68,.014,j%2?.4:-.4)
 }
 if(b%2===0||b===45)for(let [j,k] of [3,4,2].entries())note(s+[0,.9375,1.875][j],c[k]+12,1.65,.013,j*.3-.3)
}
for(let [s,m] of [[24.3,72],[34.8,74],[40.6,66],[52,79],[54,74],[54.16,81],[63.3,78],[63.48,81],[66,52],[113,74],[113.24,81]])note(s,m,.58,.053)
const out=Buffer.alloc(n*4)
for(let i=0;i<n;i++){
 let g=Math.min(1,i/sr,(n-i)/sr/3)
 for(let [j,a] of [L,R].entries())out.writeInt16LE(Math.round(32767*g*(a[i]+.18*(a[i-15000]||0)+.09*(a[i-30000]||0))),4*i+2*j)
}
fs.writeFileSync('/tmp/carly-score.pcm',out)
