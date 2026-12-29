const ZONE='Asia/Tokyo', GA='properties/571707858';
const BOOK='__REPORT__';
let workbook;
function tab(name){if(!workbook)workbook=SpreadsheetApp.openById(BOOK);return workbook.getSheetByName(name)}
function stamp(ms,fmt='yyyy-MM-dd'){return Utilities.formatDate(new Date(ms),ZONE,fmt)}
function clean(x){return typeof x==='string'&&/^\s*[=+@-]/.test(x)?"'"+x:x}
function write(name,rows,append=false){
 guard();
 const t=tab(name), start=append?t.getLastRow()+1:2, old=t.getLastRow();
 if(rows.length){
   const extra=Math.max(0,start+rows.length-1-t.getMaxRows())*t.getMaxColumns();
   if(deadline&&(remaining-=extra)<0)throw Error('セル予算を超過');
   if(start+rows.length-1>t.getMaxRows())t.insertRowsAfter(t.getMaxRows(),start+rows.length-1-t.getMaxRows());
   if(typeof rows[0][0]==='string')t.getRange(start,1,rows.length,1).setNumberFormat('@');
   t.getRange(start,1,rows.length,rows[0].length).setValues(rows.map(r=>r.map(clean)))
 }
 if(!append&&old>=start+rows.length)t.getRange(start+rows.length,1,old-start-rows.length+1,t.getLastColumn()).clearContent()
}
function data(name){
 guard();
 const t=tab(name);
 return t.getLastRow()<2?[]:t.getRange(2,1,t.getLastRow()-1,t.getLastColumn()).getValues()
}
function report(dim,met,from,to=from){
 guard();
 if(Number(PropertiesService.getScriptProperties().getProperty('cooldown'))>Date.now())throw Error('API待機中');
 const q={dimensions:dim.map(name=>({name})),metrics:met.map(name=>({name})),limit:from?'25000':'1000',returnPropertyQuota:true};
 if(from)q.dateRanges=[{startDate:from,endDate:to}];
 const r=from?AnalyticsData.Properties.runReport(q,GA):AnalyticsData.Properties.runRealtimeReport(q,GA);
 for(const item of ['tokensPerDay','tokensPerHour','tokensPerProjectPerHour']){
   const quota=r.propertyQuota?.[item];
   if(quota&&quota.remaining<(quota.remaining+quota.consumed)*.1+500){
     PropertiesService.getScriptProperties().setProperty('cooldown',String(Date.now()+(item==='tokensPerDay'?86400000:3600000)));
     throw Error('API残量の保護停止')
   }
 }
 if(r.rowCount>25000)throw Error('行数上限');
 return (r.rows||[]).map(row=>[...(row.dimensionValues||[]).map(x=>x.value),...row.metricValues.map(x=>Number(x.value))])
}
function initialize(){
 for(const t of ScriptApp.getProjectTriggers())if(['live','daily','refreshHeat'].includes(t.getHandlerFunction()))ScriptApp.deleteTrigger(t);
 ScriptApp.newTrigger('live').timeBased().everyMinutes(15).create();
 ScriptApp.newTrigger('daily').timeBased().atHour(8).everyDays(1).inTimezone(ZONE).create();
 ScriptApp.newTrigger('refreshHeat').forSpreadsheet(BOOK).onEdit().create();
 live();daily()
}
function runLive(){
 const now=Date.now(), m=['screenPageViews','activeUsers'];
 const totals=report([],['activeUsers']);
 const byMinute=new Map(report(['minutesAgo'],m).map(([i,...r])=>[+i,r]));
 const rows=Array.from({length:30},(_,i)=>[stamp(now-(29-i)*60000,'yyyy-MM-dd HH:mm'),...(byMinute.get(29-i)||[0,0])]);
 write('直近30分',rows);
 write('閲覧中',report(['unifiedScreenName'],['activeUsers','screenPageViews']));
 const t=tab('分別履歴');
 const last=t.getLastRow();
 const cutoff=last>1?t.getRange(last,1).getDisplayValue():'';
 if(last>45000){
   if(remaining<30000)throw Error('アーカイブの空き不足');
   remaining-=4000;
   const book=t.getParent(),name='分別_'+stamp(now,'yyyyMMdd_HHmm');
   t.setName(name);
   const fresh=book.insertSheet('分別履歴');
   fresh.deleteColumns(5,fresh.getMaxColumns()-4);
   fresh.setFrozenRows(1);
   fresh.getRange('A1:D1').setValues([['時刻','表示回数','利用者数','急増判定']]);
   fresh.getRange(2,1,60,1).setNumberFormat('@');
   fresh.getRange(2,1,60,4).setValues(t.getRange(last-59,1,60,4).getValues());
   t.deleteRows(last-59,60)
 }
 const history=rows.slice(0,-1).map(([ts,pv,u],i)=>{
   const base=rows.slice(Math.max(0,i-10),i).reduce((n,r)=>n+r[1],0)/Math.min(i,10);
   return [ts,pv,u,i>=5&&pv>=10&&pv>=3*base?'急増':'']
 }).filter(r=>r[0]>cutoff);
 write('分別履歴',history,true);
 write('急増履歴',history.filter(r=>r[3]),true);
 tab('運用').getRange('A2:C2').setValues([[new Date(),totals[0]?.[0]||0,'速報取得済み']])
}
const areas=['北海道','東北','関東','中部','近畿','中国','四国','九州・沖縄'];
const pref='Hokkaido Aomori Iwate Miyagi Akita Yamagata Fukushima Ibaraki Tochigi Gunma Saitama Chiba Tokyo Kanagawa Niigata Toyama Ishikawa Fukui Yamanashi Nagano Gifu Shizuoka Aichi Mie Shiga Kyoto Osaka Hyogo Nara Wakayama Tottori Shimane Okayama Hiroshima Yamaguchi Tokushima Kagawa Ehime Kochi Fukuoka Saga Nagasaki Kumamoto Oita Miyazaki Kagoshima Okinawa'.split(' ');
const jp='北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知 三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄'.split(' ');
function region(i){return areas[[1,7,14,23,30,35,39,47].findIndex(n=>i<n)]}
function replaceDay(name,d,rows){
 guard();
 const t=tab(name);
 const n=t.getLastRow()-1;
 if(n>0){
   const keys=t.getRange(2,1,n,1).getDisplayValues().flat();
   const i=keys.indexOf(d);
   if(i>=0){
    const len=keys.lastIndexOf(d)-i+1;
    if(keys.slice(i,i+len).some(k=>k!==d))throw Error('日付順を確認 '+name);
    if(rows.length===len){t.getRange(i+2,1,len,rows[0].length).setValues(rows.map(r=>r.map(clean)));return}
    write(name,data(name).filter(r=>r[0]!==d).concat(rows));return
   }
 }
 write(name,rows,true)
}
function collect(d){
 const read=(dims,metrics)=>report(dims,metrics,d);
 const pv=['screenPageViews','activeUsers'];
 const day=read([],pv.concat('sessions'))[0]||[0,0,0];
 const steps=['overview_view','program_view','recruitment_view','cta_view','apply_click'];
 const funnel=new Map(read(['eventName'],['activeUsers']));
 const save=(name,r)=>replaceDay(name,d,r.map(row=>[d,...row]));
 save('日別',[[...day,funnel.get('apply_click')||0]]);
 save('ファネル',[steps.map(k=>funnel.get(k)||0)]);
 save('時間帯',read(['dayOfWeek','hour'],pv).map(([w,h,...v])=>['日月火水木金土'[w],Number(h),...v]));
 save('ページ',read(['pagePath','deviceCategory'],pv.concat('userEngagementDuration')));
 save('流入',read(['sessionSource','sessionMedium','sessionCampaignName'],['sessions','activeUsers']));
 save('地域',read(['country','region'],pv.concat('sessions')).filter(r=>r[0]==='Japan').map(([,r,...v])=>{
   const i=pref.indexOf(r.split(' ')[0]);return i<0?[r,'不明',...v]:[jp[i],region(i),...v]
 }));
 const actions=read(['eventName','pagePath','deviceCategory','contentGroup'],['eventCount']);
 save('行動',actions);
 const companies=new Map();
 for(const [e,,,id,n] of actions){
   const k=['sponsor_render','sponsor_view','sponsor_click'].indexOf(e);
   if(k<0)continue;
   if(!companies.has(id))companies.set(id,[0,0,0]);
   companies.get(id)[k]+=n
 }
 save('協賛',[...companies].map(([id,r])=>[id,...r,r[1]?r[2]/r[1]:'']))
 extended(d,actions,save,read);
}
function searchDay(d){
 for(const dim of ['query','page','detail']){
   guard();
   const res=UrlFetchApp.fetch('https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Anscc-seitokai.com/searchAnalytics/query',{
    method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},
    payload:JSON.stringify({startDate:d,endDate:d,dimensions:dim==='detail'?['query','device','page']:[dim],rowLimit:25000,dimensionFilterGroups:[{filters:[{dimension:'page',operator:'contains',expression:'https://www.nscc-seitokai.com/'}]}]})
   });
   const result=JSON.parse(res.getContentText()).rows||[];
   if(result.length===25000)throw Error('検索行数上限');
   if(dim==='detail'){
     replaceDay('検索詳細',d,result.map(r=>{
       const [q,device,url]=r.keys,p=r.position;
       return [d,q,device,url.split('?')[0],r.impressions,r.clicks,r.ctr,p,p<=3?'1–3':p<=10?'4–10':p<=20?'11–20':'21+',brand(q)?'指名':'一般']
     }));
     continue
   }
   const name=dim==='query'?'検索語':'検索ページ';
   replaceDay(name,d,result.map(r=>[d,r.keys[0].split('?')[0],r.impressions,r.clicks,r.ctr,r.position]))
 }
}
function summaries(){
 const days=data('日別').sort((a,b)=>String(a[0]).localeCompare(String(b[0]))).slice(-30);
 write('推移',days);
 const period=report([],['activeUsers'],'30daysAgo','yesterday');
 tab('運用').getRange('D2:F2').setValues([[period[0]?.[0]||0,days.at(-1)?.[1]||0,new Date()]]);
 const year=stamp(Date.now(),'yyyy');
 const regs=data('地域'),apps=data('申込集計');
 const byPref=jp.map((p,i)=>{
   const sum=y=>regs.filter(r=>r[1]===p&&String(r[0]).startsWith(y)).reduce((n,r)=>n+r[3],0);
   const pv=sum(year);
   return [p,region(i),pv,sum(String(+year-1)),apps.length?apps.filter(r=>r[1]===p&&String(r[0]).startsWith(year)).reduce((n,r)=>n+r[3],0):'',pv?'訪問あり':'未観測']
 });
 write('地域比較',byPref);
 write('地方別',areas.map(a=>[a,...[2,4].map(k=>k===4&&!apps.length?'':byPref.filter(r=>r[1]===a).reduce((n,r)=>n+r[k],0))]));
 const hours=[...'日月火水木金土'].map(w=>[w,...Array(24).fill(0)]);
 for(const [,w,h,n] of data('時間帯'))hours['日月火水木金土'.indexOf(w)][+h+1]+=n;
 write('曜日別',hours);
 const thisMonth=stamp(Date.now(),'yyyy-MM'), prev=stamp(Date.parse(thisMonth+'-01')-86400000,'yyyy-MM'), queries=new Map();
 for(const [date,q,n,c] of data('検索語')){
   if(!queries.has(q))queries.set(q,[0,0,0]);
   const r=queries.get(q);
   if(String(date).startsWith(thisMonth)){r[0]+=n;r[2]+=c}
   if(String(date).startsWith(prev))r[1]+=n
 }
 write('検索比較',[...queries].map(([q,[a,b,c]])=>[q,a,b,a-b,c,a>=30&&c/a<0.03?'内容を確認':'']).sort((a,b)=>b[3]-a[3]));
 const times=data('投稿比較');
 if(times.length){
  const history=data('分別履歴');
  tab('投稿比較').getRange(2,3,times.length,3).setValues(times.map(([date])=>{
    if(!(date instanceof Date))return ['','',''];
    const split=stamp(+date,'yyyy-MM-dd HH:mm');
    const sum=(lo,hi)=>{const rows=history.filter(r=>r[0]>=lo&&r[0]<hi);return rows.length===30?rows.reduce((n,r)=>n+r[1],0):''};
    const a=sum(stamp(+date-1800000,'yyyy-MM-dd HH:mm'),split),b=sum(split,stamp(+date+1800000,'yyyy-MM-dd HH:mm'));
    return a===''&&b===''?times.find(r=>+r[0]===+date).slice(2,5):[a,b,a===''||b===''?'':b-a]
  }))
 }
 heat()
}
function heat(){
 const t=tab('ヒートマップ'),[device,event,page]=t.getRange('B2:D2').getValues()[0];
 const grid=Array.from({length:20},()=>Array(10).fill(0));
 for(const [,e,p,d,cell,n] of data('行動')){
   if(d!==device||e!==event||(page&&page!==p)||!/^\d-(?:1?\d)$/.test(cell))continue;
   const [x,y]=cell.split('-').map(Number);
   grid[y][x]+=n
 }
 t.getRange('B5:K24').setValues(grid)
}
function refreshHeat(e){if(e.range.getSheet().getName()==='ヒートマップ'&&e.range.getRow()===2)bounded('分布',15,heat)}
function runDaily(){
 const errors=[];
 const used=SpreadsheetApp.openById(BOOK).getSheets().reduce((n,t)=>n+t.getMaxRows()*t.getMaxColumns(),0);
 tab('運用').getRange('A6:C6').setValues([[new Date(),'確保済セル',used]]);
 if(used>5000000)errors.push('容量警告。年度別に新規ブックを準備してください');
 const ago=i=>stamp(Date.now()-i*86400000);
 for(const i of [3,2,1])try{collect(ago(i))}catch(e){errors.push('GA '+i+' '+e.message.slice(0,100))}
 for(const i of [5,4,3])try{searchDay(ago(i))}catch(e){errors.push('検索 '+i+' '+e.message.slice(0,100))}
 try{summaries();trends()}catch(e){errors.push('集計 '+e.message.slice(0,100))}
 tab('運用').getRange('A4:C4').setValues([[new Date(),'日次',errors.join(' / ')||'正常']])
}
// All jobs share one conservative allowance. No paid fallbacks.
let deadline=0,remaining=0;
function guard(){
 if(deadline&&Date.now()>deadline)throw Error('処理時間の上限');
}
function bounded(job,seconds,run){
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(500))return;
 const start=Date.now(), props=PropertiesService.getScriptProperties();
 try{
   const hour=Math.floor(start/3600000);
   const usage=JSON.parse(props.getProperty('runtime')||'{}');
   for(const k of Object.keys(usage))if(+k<hour-24)delete usage[k];
   const used=Object.values(usage).reduce((s,n)=>s+n,0);
   if(used+seconds+5>3200)return;
   const cells=SpreadsheetApp.openById(BOOK).getSheets().reduce((s,t)=>s+t.getMaxRows()*t.getMaxColumns(),0);
   remaining=6000000-cells;
   if(remaining<10000){tab('運用').getRange('C2').setValue('容量停止。新年度ブックを準備');return}
   usage[hour]=(usage[hour]||0)+seconds+5;
   props.setProperty('runtime',JSON.stringify(usage));
   deadline=start+seconds*1000;
   try{run()}
   catch(e){tab('運用').getRange('C2').setValue(job+' 中断 '+e.message.slice(0,90));throw e}
   finally{
     const actual=Math.ceil((Date.now()-start)/1000)+2;
     usage[hour]+=actual-seconds-5;
     props.setProperty('runtime',JSON.stringify(usage));
     if(job==='日次')write('計測監視',[[stamp(start),new Date(),tab('運用').getRange('C4').getDisplayValue(),actual,cells]],true);
   }
 }finally{lock.releaseLock()}
}
function live(){bounded('速報',20,runLive)}
function daily(){bounded('日次',220,runDaily)}
function aggregate(actions){
 const by=new Map();
 for(const [event,page,device,detail,n] of actions){
   const k=JSON.stringify([page,detail]);
   if(!by.has(k))by.set(k,[page,detail,{}]);
   const m=by.get(k)[2];
   m[event]=(m[event]||0)+n
 }
 return [...by.values()]
}
function extended(d,actions,save,read){
 const groups=aggregate(actions);
 save('技術品質',actions.filter(([e])=>/^(vital_|perf_|cache_|transfer_|layout_|page_error)/.test(e)));
 save('熟読',groups.filter(([,k,m])=>m.section_view).map(([p,k,m])=>[k,p,m.section_view,...[3,10,30,60].map(t=>m['read_'+t+'s']||0)]));
 save('記事',groups.filter(([,k,m])=>m.news_view).map(([,k,m])=>[k,m.news_view,m.news_link||0,m.read_10s||0]));
 save('回遊',groups.filter(([,k,m])=>m.navigation_from).map(([p,k,m])=>[k,p,m.navigation_from]));
 save('協賛視認',groups.filter(([,k,m])=>m.sponsor_view).map(([,k,m])=>[k,...[1,3,10].map(t=>m['sponsor_'+t+'s']||0)]));
 const rates=['lcp','inp','cls'].map(key=>{
   let sum=0,good=0;
   for(const [e,,,v,n] of actions)if(e==='vital_'+key){sum+=n;if(v.startsWith('good_'))good+=n}
   return sum?good/sum:''
 });
 save('品質推移',[[...rates,actions.reduce((s,[e,,,,n])=>s+(e==='page_error'?n:0),0)]]);
 save('訪問品質',read(['newVsReturning'],['activeUsers','sessions','engagedSessions','screenPageViews','userEngagementDuration']));
 save('環境',read(['operatingSystem','browser','deviceCategory'],['screenPageViews','activeUsers']));
 save('広報成果',read(['sessionSource','sessionCampaignName','pagePath'],['screenPageViews','sessions','engagedSessions','newUsers']));
 const area=new Map();
 for(const [country,r,src,path,n] of read(['country','region','sessionSource','pagePath'],['screenPageViews'])){
   if(country==='Japan'&&path==='/recruitment.html')area.set(JSON.stringify([r,src]),n)
 }
 save('地域広報',read(['country','region','sessionSource'],['sessions']).filter(r=>r[0]==='Japan').map(([,r,s,n])=>[r,s,n,area.get(JSON.stringify([r,s]))||0]))
}
function trends(){
 const days=data('日別').sort(([x],[y])=>String(x).localeCompare(String(y)));
 const errors=new Map(data('品質推移').map(r=>[r[0],r[4]]));
 write('運用推移',days.map(([d,pv],i)=>{
   const avg=(a)=>a.reduce((s,r)=>s+r[1],0)/a.length;
   const past=i?avg(days.slice(Math.max(0,i-7),i)):0;
   const mean=avg(days.slice(Math.max(0,i-6),i+1));
   return [d,pv,Math.round(mean),errors.get(d)||0,i<7?'基準作成中':pv>=Math.max(10,past*3)?'急増':past>=10&&pv<past*.3?'急減':!pv?'計測確認':'通常',i>=6?Math.round(mean):'']
 }).slice(-30));
 const areasByDate=new Map();
 for(const [d,p,b,n] of data('地域')){
   if(!jp.includes(p)||!n)continue;
   if(!areasByDate.has(d))areasByDate.set(d,new Map());
   const map=areasByDate.get(d);map.set(p,(map.get(p)||0)+n)
 }
 write('全国推移',days.slice(-30).map(([d])=>{
   const ns=[...(areasByDate.get(d)||new Map()).values()];
   return [d,ns.length,ns.length/47,ns.length?Math.max(...ns)/ns.reduce((a,b)=>a+b):'']
 }));
 const pages=new Map(),access=new Map();
 for(const [,p,,n,,sec] of data('ページ')){
   if(!pages.has(p))pages.set(p,[0,0,0,0,0]);
   const v=pages.get(p);v[0]+=n;v[1]+=sec
 }
 for(const [d,e,p,,k,n] of data('行動')){
   const v=pages.get(p);
   if(!v)continue;
   if(e==='internal_link'&&k==='/recruitment.html')v[2]+=n;
   if(e==='page_error')v[3]+=n;
   if(e==='read_10s'&&k==='main')v[4]+=n;
   if(e==='read_10s'&&k==='access')access.set(d,(access.get(d)||0)+n)
 }
 write('コンテンツ',[...pages].map(([p,v])=>[p,...v]).sort((a,b)=>b[1]-a[1]));
 write('関心推移',data('ファネル').slice(-30).map(([d,a,b,c,,e])=>[d,a,b,c,e,access.get(d)||0]));
 const queries=new Map(),seen=new Set(),series=new Map();
 for(const [d,q,n,c] of data('検索語').sort(([a],[b])=>String(a).localeCompare(String(b)))){
   if(!series.has(d))series.set(d,[0,0,0,0,0]);
   const v=series.get(d);v[brand(q)?0:1]+=n;v[2]++;v[3]+=c;
   if(!seen.has(q))v[4]++;
   seen.add(q)
 }
 write('検索推移',[...series].slice(-30).map(([d,v])=>[d,...v]));
 for(const [,q,,p,n,c,,pos] of data('検索詳細')){
   if(!queries.has(q))queries.set(q,[0,0,0,new Set()]);
   const v=queries.get(q);v[0]+=n;v[1]+=c;v[2]+=n*pos;v[3].add(p)
 }
 write('SEO機会',[...queries].map(([q,[n,c,w,p]])=>[q,n,c,c/n,w/n,p.size,n>=30&&c/n<.03?'低CTR':w/n>10&&w/n<=20?'上位候補':p.size>1?'複数ページ':'']).sort((a,b)=>b[1]-a[1]));
 const times=data('投稿比較');
 if(times.length){
   const history=data('分別履歴'),prev=data('投稿効果');
   write('投稿効果',times.filter(r=>r[0] instanceof Date).map(([date,src])=>{
     const mid=stamp(+date,'yyyy-MM-dd HH:mm');
     const old=prev.find(r=>+r[0]===+date&&r[1]===src);
     return [date,src,...[5,15,30,60,1440].map((minutes,i)=>{
       const lo=stamp(+date-minutes*60000,'yyyy-MM-dd HH:mm'),hi=stamp(+date+minutes*60000,'yyyy-MM-dd HH:mm');
       const rows=history.filter(r=>r[0]>=lo&&r[0]<hi);
       return rows.length===2*minutes?rows.reduce((s,r)=>s+(r[0]<mid?-r[1]:r[1]),0):old?.[i+2]??''
     })]
   }))
 }
}
function brand(q){return /全国生徒会大会|nscc/i.test(q.replace(/\s/g,''))}
