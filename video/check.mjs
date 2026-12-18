import fs from 'node:fs'
const evidence=[]
for(const id of ['ord_84f6ba0468573b4ac2a537c2af57bd24','ord_10c66e0d69e5f90753d6d67b986af173']){
const {order:o,payout:p}=await (await fetch('https://carly-five.vercel.app/api/orders/'+id)).json()
const {status,depositStatus,goodsCkb,depositCkb,platformFeeCkb,paymentHash}=o
evidence.push({id,status,depositStatus,goodsCkb,depositCkb,platformFeeCkb,paymentHash,txHash:p?.txHash})
}
const hash='0x4e933c6594d0954fe43285f5d0e551739faa7f2fdf1fdad53977ff6e40a349c7'
const {result:r}=await (await fetch('https://testnet.ckb.dev',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:1,jsonrpc:'2.0',method:'get_transaction',params:[hash]})})).json()
evidence.push({hash,status:r.tx_status.status,block:r.tx_status.block_hash,outputs:r.transaction.outputs.map(o=>Number(BigInt(o.capacity))/1e8)})
console.log(evidence);fs.writeFileSync('video/evidence.json',JSON.stringify(evidence,null,2))
