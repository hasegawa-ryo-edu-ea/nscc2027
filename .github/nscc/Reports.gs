const ZONE='Asia/Tokyo', GA='properties/571707858';
const BOOK='__REPORT__';
function tab(name){return SpreadsheetApp.openById(BOOK).getSheetByName(name)}
function stamp(ms,fmt='yyyy-MM-dd'){return Utilities.formatDate(new Date(ms),ZONE,fmt)}
function clean(x){return typeof x==='string'&&/^\s*[=+@-]/.test(x)?"'"+x:x}
function write(name,rows,append=false){
 const t=tab(name), start=append?t.getLastRow()+1:2, old=t.getLastRow();
 if(rows.length){
   if(start+rows.length-1>t.getMaxRows())t.insertRowsAfter(t.getMaxRows(),start+rows.length-1-t.getMaxRows());
   if(['分別履歴','直近30分','日別','時間帯','ページ','地域','流入','行動','検索語','検索ページ','ファネル','協賛','推移'].includes(name))t.getRange(start,1,rows.length,1).setNumberFormat('@');
   t.getRange(start,1,rows.length,rows[0].length).setValues(rows.map(r=>r.map(clean)))
 }
 if(!append&&old>=start+rows.length)t.getRange(start+rows.length,1,old-start-rows.length+1,t.getLastColumn()).clearContent()
}
function data(name){
 const t=tab(name);
 return t.getLastRow()<2?[]:t.getRange(2,1,t.getLastRow()-1,t.getLastColumn()).getValues()
}
function report(dim,met,from,to=from){
 const q={dimensions:dim.map(name=>({name})),metrics:met.map(name=>({name})),limit:'25000',returnPropertyQuota:true};
 if(from)q.dateRanges=[{startDate:from,endDate:to}];
 const r=from?AnalyticsData.Properties.runReport(q,GA):AnalyticsData.Properties.runRealtimeReport(q,GA);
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
function live(){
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
   const book=t.getParent(),name='分別_'+stamp(now,'yyyyMMdd_HHmm');
   t.setName(name);
   const fresh=book.insertSheet('分別履歴');
   fresh.deleteColumns(5,fresh.getMaxColumns()-4);
   fresh.setFrozenRows(1);
   fresh.getRange('A1:D1').setValues([['時刻','表示回数','利用者数','急増判定']]);
   fresh.getRange(2,1,60,4).setValues(t.getRange(last-59,1,60,4).getValues());
   t.deleteRows(last-59,60)
 }
 const history=rows.slice(0,-1).map(([ts,pv,u],i)=>{
   const base=rows.slice(Math.max(0,i-10),i).reduce((n,r)=>n+r[1],0)/Math.min(i,10);
   return [ts,pv,u,i>=5&&pv>=10&&pv>=3*base?'急増':'']
 }).filter(r=>r[0]>cutoff);
 write('分別履歴',history,true);
 tab('運用').getRange('A2:C2').setValues([[new Date(),totals[0]?.[0]||0,'速報取得済み']])
}
const areas=['北海道','東北','関東','中部','近畿','中国','四国','九州・沖縄'];
const pref='Hokkaido Aomori Iwate Miyagi Akita Yamagata Fukushima Ibaraki Tochigi Gunma Saitama Chiba Tokyo Kanagawa Niigata Toyama Ishikawa Fukui Yamanashi Nagano Gifu Shizuoka Aichi Mie Shiga Kyoto Osaka Hyogo Nara Wakayama Tottori Shimane Okayama Hiroshima Yamaguchi Tokushima Kagawa Ehime Kochi Fukuoka Saga Nagasaki Kumamoto Oita Miyazaki Kagoshima Okinawa'.split(' ');
const jp='北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知 三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄'.split(' ');
function region(i){return areas[[1,7,14,23,30,35,39,47].findIndex(n=>i<n)]}
function replaceDay(name,d,rows){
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
}
function searchDay(d){
 for(const dim of ['query','page']){
   const res=UrlFetchApp.fetch('https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Anscc-seitokai.com/searchAnalytics/query',{
    method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},
    payload:JSON.stringify({startDate:d,endDate:d,dimensions:[dim],rowLimit:25000,dimensionFilterGroups:[{filters:[{dimension:'page',operator:'contains',expression:'https://www.nscc-seitokai.com/'}]}]})
   });
   const name=dim==='query'?'検索語':'検索ページ';
   replaceDay(name,d,(JSON.parse(res.getContentText()).rows||[]).map(r=>[d,r.keys[0].split('?')[0],r.impressions,r.clicks,r.ctr,r.position]))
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
function refreshHeat(e){if(e.range.getSheet().getName()==='ヒートマップ'&&e.range.getRow()===2)heat()}
function daily(){
 const errors=[];
 const used=SpreadsheetApp.openById(BOOK).getSheets().reduce((n,t)=>n+t.getMaxRows()*t.getMaxColumns(),0);
 tab('運用').getRange('A6:C6').setValues([[new Date(),'確保済セル',used]]);
 if(used>7000000)errors.push('容量警告。年度別に新規ブックを準備してください');
 const ago=i=>stamp(Date.now()-i*86400000);
 for(const i of [3,2,1])try{collect(ago(i))}catch(e){errors.push('GA '+i+' '+e.message.slice(0,100))}
 for(const i of [5,4,3])try{searchDay(ago(i))}catch(e){errors.push('検索 '+i+' '+e.message.slice(0,100))}
 try{summaries()}catch(e){errors.push('集計 '+e.message.slice(0,100))}
 tab('運用').getRange('A4:C4').setValues([[new Date(),'日次',errors.join(' / ')||'正常']])
}
