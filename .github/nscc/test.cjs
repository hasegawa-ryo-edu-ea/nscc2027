const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
function load(name,ctx){vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/'+name+'.gs','utf8'),ctx);return ctx}
const cache=new Map(),rows=[],props=new Map();
let code='',sent=0;
const api=load('Staff',{
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},
 CacheService:{getScriptCache:()=>({put:(k,v)=>cache.set(k,v),get:k=>cache.get(k),remove:k=>cache.delete(k)})},
 Utilities:{getUuid:crypto.randomUUID,formatDate:()=> '20270101',base64EncodeWebSafe:x=>x,computeDigest:(_,x)=>x,DigestAlgorithm:{}},
 MailApp:{getRemainingDailyQuota:()=>100,sendEmail:(email,title,body)=>{code=body.match(/\d{6}/)[0];sent++}},
 SpreadsheetApp:{openById:()=>({getSheetByName:()=>({getLastRow:()=>1,appendRow:r=>rows.push(r)})})}
});
api.records=()=>[['user@example.org','Test','広報','member','有効']];
const email='user@example.org',ask={action:'requestCode',email},check={action:'verifyCode',email};
api.route({...ask,email:'unknown@example.org'});assert.equal(sent,0);
api.route(ask);api.route(ask);assert.equal(sent,1);
assert.equal(api.route({...check,code:'000000'}).ok,false);
const {token}=api.route({...check,code});assert(token);
assert.equal(api.route({...check,code}).ok,false);
const req={action:'issue',token,label:'=test',path:'/',source:'poster'};
assert.equal(api.route({...req,path:'https://example.org'}).ok,false);
assert.equal(api.route({...req,token:''}).auth,true);
assert.match(api.route(req).url,/^https:\/\/www\.nscc-seitokai\.com\/\?utm_source=poster&utm_medium=outreach&utm_campaign=nscc_/);
assert.equal(rows[0][2],"'=test");
api.route({action:'logout',token});assert.equal(api.route(req).auth,true);
const a=load('Reports',{});
assert.equal(a.region(0),'北海道');assert.equal(a.region(46),'九州・沖縄');
const out={};
a.report=(dims)=>({country:[['Japan','Tokyo',11,7,6]],eventName:dims.length===1?[['apply_click',3]]:[['sponsor_view','/','mobile','abc',4],['sponsor_click','/','mobile','abc',1]]}[dims[0]]||[]);
a.replaceDay=(name,date,r)=>out[name]=r;
a.collect('2027-01-01');
assert.equal(out['地域'][0][2],'関東');assert.equal(out['協賛'][0][5],0.25);assert.equal(out['ファネル'][0][5],3);
console.log('Login, URL issue, logout, regional, sponsor and funnel checks passed');
