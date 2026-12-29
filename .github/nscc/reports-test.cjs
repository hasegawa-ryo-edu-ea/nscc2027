const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const out={},d='2026-12-30',ctx={};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname+'/Reports.gs','utf8'),ctx);
ctx.report=dims=>({
 country:[['Japan','Tokyo',12,7,6]],
 eventName:dims.length===1?[['recruitment_view',2]]:[
 ['sponsor_view','/','mobile','a',5],['sponsor_click','/','mobile','a',1],
 ['vital_lcp','/','mobile','good_1000',3],['vital_lcp','/','desktop','poor_over',1],
 ['navigation_from','/','desktop','/program.html',3],
 ['section_view','/','mobile','about',5],['read_10s','/','mobile','about',2]]
}[dims[0]]||[]);
ctx.replaceDay=(k,date,rows)=>out[k]=rows;
ctx.collect(d);
assert.equal(out['品質推移'][0][1],.75);
assert.equal(out['協賛'][0].at(-1),.2);
assert.equal(out['熟読'][0][5],2);
assert.equal(out['回遊'][0][1],'/program.html');
ctx.data=name=>out[name]||[];
ctx.write=(k,r)=>out[k]=r;
out['検索詳細']=[[d,'NSCC','MOBILE','/',40,1,.025,8]];
ctx.trends();
assert.equal(out['全国推移'][0][1],1);
assert.equal(out['SEO機会'][0][6],'低CTR');
let ran=0;
ctx.LockService={getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})};
ctx.PropertiesService={getScriptProperties:()=>({getProperty:()=>JSON.stringify({[Math.floor(Date.now()/3600000)]:3200})})};
ctx.bounded('test',20,()=>ran++);
assert.equal(ran,0);
console.log('Reports, attribution, heat, regions and budget checks passed');
