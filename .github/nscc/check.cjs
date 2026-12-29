const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8');
for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){
 const html=read(f);
 assert.equal(html.split('/metrics.js').length,f==='staff.html'?1:2,f);
 assert(!html.includes('G-Q69797DT3B'));
}
const listeners={}, win={}, doc={referrer:'',createElement:()=>({}),head:{append(){}},addEventListener:(k,f)=>listeners[k]=f,documentElement:{scrollHeight:2000}};
const context={document:doc,window:win,navigator:{},location:new URL('https://www.nscc-seitokai.com/recruitment.html?utm_campaign=nscc_test&email=private'),URL,URLSearchParams,addEventListener:doc.addEventListener,performance,innerWidth:500,scrollY:0};
vm.runInNewContext(read('metrics.js'),context);
vm.runInNewContext(read('metrics.js'),context);
assert.equal(win.dataLayer.length,3);
assert.equal(win.dataLayer[1][1],'G-8PC1D9ZLCJ');
assert.equal(win.dataLayer[1][2].campaign_name,'nscc_test');
assert(!JSON.stringify(win.dataLayer).includes('private'));
assert.equal(win.dataLayer[2][1],'recruitment_view');
for(let i=0;i<3;i++) listeners.click({detail:1,clientX:24,clientY:75,target:{closest:()=>null}});
assert.equal(win.dataLayer.filter(e=>e[1]==='rage_click').length,1);
assert.equal(win.dataLayer.filter(e=>e[1]==='grid_click').length,3);
console.log('Public tags, campaign, privacy, grid and repeat click checks passed');

for(let i=0;i<300;i++) listeners.click({detail:1,clientX:24,clientY:75,target:{closest:()=>null}});
assert(win.dataLayer.length<=92);
assert(fs.existsSync('vendor/dist/web-vitals.iife.js'));
for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){
  const html=read(f);
  for(const [,url] of html.matchAll(/(?:href|src)="([^"?#]+)(?:[?#][^"]*)?"/g)){
    if(/^(?:[a-z]+:|\/\/)/i.test(url))continue;
    assert(fs.existsSync(decodeURIComponent(url.replace(/^\//,''))||'.'),f+' → '+url);
  }
}
const placements=new Set();
for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){
  const links=[...read(f).matchAll(/href="(https:\/\/www\.instagram\.com\/[^"]+)"/g)];
  assert.equal(links.length,f==='index.html'?2:1);
  for(const [i,match] of links.entries()){
    const url=new URL(match[1].replaceAll('&amp;','&'));
    const slot=f.slice(0,-5)+(f==='index.html'&&i===0?'_banner':'_footer');
    assert.equal(url.pathname,'/nscc_2027/');
    assert.equal(url.searchParams.get('utm_content'),slot);
    assert.equal(url.searchParams.get('utm_campaign'),'official_instagram');
    placements.add(slot);
  }
}
assert.equal(placements.size,16);
function redirected(referrer){
 const w={};
 vm.runInNewContext(read('metrics.js'),{...context,window:w,document:{...doc,referrer},location:new URL('https://www.nscc-seitokai.com/')});
 return w.dataLayer[1][2];
}
assert.equal(redirected('https://www.nscc-seitokai.com/ig').campaign_content,'profile');
assert.equal(redirected('https://www.nscc-seitokai.com/go?p0123456789ab').campaign_name,'nscc_0123456789ab');
assert.equal(redirected('https://example.org/ig').campaign_source,undefined);
const opening=read('index.html').match(/<script>\s*(\/\/ Only returns[\s\S]*?)<\/script>/)[1];
function skipsIntro(from,search=''){
  let skipped=false;
  const location=new URL('https://www.nscc-seitokai.com/'+search);
  vm.runInNewContext(opening,{URL,URLSearchParams,location,performance,history:{scrollRestoration:'auto'},
    document:{referrer:new URL(from,location).href,documentElement:{classList:{add(){skipped=true}}}}});
  return skipped;
}
for(const path of ['/ig','/ig/','/go?p0123456789ab','/go.html','/future-link','/','https://instagram.com/'])assert(!skipsIntro(path));
assert(!skipsIntro('/overview.html','?utm_source=instagram'));
assert(skipsIntro('/overview.html'));
assert(skipsIntro('/committee-ict.html'));
