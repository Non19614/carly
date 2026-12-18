import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import * as espree from 'espree';
const before=execFileSync('git',['show','63f75b2:web/main.js'],{encoding:'utf8'});
const after=fs.readFileSync('web/main.js','utf8');
function calls(source){const ast=espree.parse(source,{ecmaVersion:'latest',sourceType:'module',range:true});const found=[];function visit(n){if(!n||typeof n!=='object')return;if(n.type==='CallExpression'&&((n.callee.type==='Identifier'&&n.callee.name==='api')||(n.callee.type==='MemberExpression'&&['invokeCommand','sign','generateKey','verify'].includes(n.callee.property.name))))found.push(source.slice(...n.range));for(const [key,v]of Object.entries(n)){if(key==='range')continue;if(Array.isArray(v))v.forEach(visit);else if(v&&typeof v==='object')visit(v);}}visit(ast);return found;}
const a=calls(before),b=calls(after);assert.deepEqual(b,a,'API, Fiber and cryptographic call source must remain identical');
const ids=s=>[...s.matchAll(/\bid="([^"\n]+)"/g)].map(m=>m[1]);const removed=[...new Set(ids(before))].filter(id=>!ids(after).includes(id));assert.deepEqual(removed,[]);
const data=s=>[...s.matchAll(/\bdata-[\w-]+="[^"\n]*"/g)].map(m=>m[0]).sort();assert.deepEqual(data(after),data(before));
const report={recordedAt:new Date().toISOString(),apiFiberCryptoCallsCompared:a.length,identicalCalls:true,removedIds:removed,dataAttributesIdentical:true,pass:true};fs.writeFileSync('fixtures/ui_safety_audit.json',JSON.stringify(report,null,2));console.log(report);
