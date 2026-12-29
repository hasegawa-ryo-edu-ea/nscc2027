const ADMIN_ID='__ADMIN__', REPORT_ID='__REPORT__';
const store=PropertiesService.getScriptProperties();
function output(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)}
function sheet(name){return SpreadsheetApp.openById(ADMIN_ID).getSheetByName(name)}
function records(tab){return sheet(tab).getDataRange().getDisplayValues().slice(1)}
function safe(v){return /^[\s]*[=+\-@]/.test(v)?"'"+v:v}
function articles(member){
 return records('記事').filter(r=>r[0]).map(([id,date,department,title,body,link,linkLabel,author,owner])=>{
   const post={id,date,department,title,body,link,linkLabel};
   if(member)Object.assign(post,{author,canEdit:member.admin||member.email===owner});
   return post
 }).sort((a,b)=>b.date.localeCompare(a.date))
}
function doGet(){return output({ok:true,items:articles()})}
function digest(s){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s))}
function getMember(email){
 const r=records('委員').find(r=>r[0].trim().toLowerCase()===email&&r[4]==='有効');
 if(!r)return null;
 return {email,name:r[1],departments:r[2].split(/[,、]/).map(x=>x.trim()).filter(Boolean),admin:r[3]==='admin'}
}
function doPost(e){
 const lock=LockService.getScriptLock();
 try{
   if(e.contentLength>20000||!lock.tryLock(4000))return output({ok:false,error:'時間をおいて再試行してください。'});
   return output(route(JSON.parse(e.postData.contents)))
 }catch(err){return output({ok:false,error:'処理に失敗しました。管理者にご確認ください。'})}
 finally{if(lock.hasLock()){SpreadsheetApp.flush();lock.releaseLock()}}
}
function route(p){
 const now=Date.now(), cache=CacheService.getScriptCache();
 const email=String(p.email||'').trim().toLowerCase(), key='otp'+digest(email);
 const bad={ok:false,error:'入力内容をご確認ください。'};
 const expired={ok:false,auth:true,error:'再ログインしてください。'};
 if(p.action==='requestCode'){
   const reply={ok:true,message:'登録済みのアドレスに確認コードを送信します。'};
   if(!email||cache.get('delay'+key)||!getMember(email))return reply;
   const day='mail'+Utilities.formatDate(new Date(),'Asia/Tokyo','yyyyMMdd');
   const n=Number(store.getProperty(day)||0);
   if(n>=75||MailApp.getRemainingDailyQuota()<5)return {ok:false,error:'本日の送信上限です。'};
   const code=String(100000+parseInt(Utilities.getUuid().slice(0,8),16)%900000);
   store.setProperty(day,String(n+1));
   cache.put('delay'+key,'1',120);
   cache.put(key,JSON.stringify({hash:digest(key+code),until:now+600000,tries:0}),600);
   MailApp.sendEmail(email,'NSCC2027 ログイン確認コード','確認コード '+code+'（10分間有効）。第三者には共有しないでください。');
   return reply
 }
 if(p.action==='verifyCode'){
   const entry=JSON.parse(cache.get(key)||'null');
   const fail={ok:false,error:'コードが無効です。期限は10分、試行は5回までです。'};
   if(!entry||entry.until<now)return fail;
   cache.remove(key);
   if(entry.hash!==digest(key+String(p.code))){
     if(++entry.tries<5)cache.put(key,JSON.stringify(entry),600);
     return fail
   }
   const member=getMember(email);
   if(!member)return fail;
   const token=Utilities.getUuid()+Utilities.getUuid();
   cache.put('session'+digest(token),email,14400);
   return {ok:true,token,member}
 }
 if(!p.token)return expired;
 const session='session'+digest(String(p.token));
 const account=cache.get(session);
 if(!account)return expired;
 if(p.action==='logout'){cache.remove(session);return {ok:true}}
 const member=getMember(account);
 if(!member)return expired;
 if(p.action==='me')return {ok:true,member};
 if(p.action==='listStaff')return {ok:true,items:articles(member)};
 const id=Utilities.getUuid();
 if(p.action==='issue'){
   if(!['instagram','poster','flyer','school','email','sponsor','other'].includes(p.source)||p.path!=='/'||typeof p.label!=='string'||!p.label.trim()||p.label.length>48)return bad;
   const code=id.replace(/-/g,'').slice(0,12);
   const name='nscc_'+code;
   const prefix={instagram:'i',poster:'p',flyer:'f',school:'s',email:'e',sponsor:'c',other:'o'};
   const url='https://www.nscc-seitokai.com/go?'+prefix[p.source]+code;
   const tab=SpreadsheetApp.openById(REPORT_ID).getSheetByName('広報URL');
   const i=tab.getLastRow()+1;
   tab.appendRow([new Date(),p.source,safe(p.label),name,p.path,url,'=SUMIF(流入!D:D,D'+i+',流入!E:E)']);
   sheet('操作').appendRow([new Date(),'issue',name,account]);
   return {ok:true,url}
 }
 if(!['save','remove'].includes(p.action))return bad;
 const old=records('記事'), i=old.findIndex(r=>r[0]===p.id);
 if((p.id||p.action==='remove')&&(i<0||(!member.admin&&old[i][8]!==account)))return bad;
 if(p.action==='remove')sheet('記事').deleteRow(i+2);
 else{
   const dept=i>=0?old[i][2]:p.department||member.departments[0];
   if(i<0&&!member.departments.includes(dept))return bad;
   if(!/^\d{4}-\d\d-\d\d$/.test(p.date)||!p.title.trim()||!p.body.trim()||p.title.length>80||p.body.length>2000||p.linkLabel.length>60||(p.link&&!/^https:\/\/[^ \r\n]+$/i.test(p.link)))return bad;
   const row=[i>=0?p.id:id,p.date,dept,p.title,p.body,p.link,p.linkLabel,i>=0?old[i][7]:member.name,i>=0?old[i][8]:account];
   sheet('記事').getRange(i>=0?i+2:old.length+2,1,1,9).setNumberFormat('@').setValues([row.map(safe)])
 }
 sheet('操作').appendRow([new Date(),p.action,p.id||id,account]);
 return {ok:true}
}
