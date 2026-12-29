(() => {
  if (window.nsccMetrics || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  window.nsccMetrics = true;
  const id = 'G-8PC1D9ZLCJ';
  const path = location.pathname;
  const known = /^\/(?:(?:index|overview|program|recruitment|contact|committee-[a-z-]+)\.html)?$/.test(path);
  const params = new URLSearchParams(location.search);
  // Redirects never wait for analytics. Recover only validated same-origin link codes.
  if(path==='/' && document.referrer && !params.has('utm_source')){
    const ref=new URL(document.referrer);
    if(ref.origin===location.origin){
      if(/^\/ig(?:\.html)?$/.test(ref.pathname)){
        params.set('utm_source','instagram');
        params.set('utm_medium','social');
        params.set('utm_campaign','nscc2027');
        params.set('utm_content','profile');
      }else if(/^\/go(?:\.html)?$/.test(ref.pathname)){
        const code=/^\?([ipfseco])([a-f0-9]{12})$/.exec(ref.search);
        if(code){
          const sources={i:'instagram',p:'poster',f:'flyer',s:'school',e:'email',c:'sponsor',o:'other'};
          params.set('utm_source',sources[code[1]]);
          params.set('utm_medium','outreach');
          params.set('utm_campaign','nscc_'+code[2]);
        }
      }
    }
  }
  const cfg = {page_location:location.origin+(known ? path : '/404.html'),
    page_referrer:document.referrer ? new URL(document.referrer).origin : '',
    allow_google_signals:false, allow_ad_personalization_signals:false};
  for (const key of ['source','medium','campaign','content']) {
    const v = params.get('utm_'+key);
    if (/^[a-z0-9_-]{1,48}$/i.test(v || '')) cfg[key==='campaign'?'campaign_name':'campaign_'+key] = v;
  }
  window.dataLayer = window.dataLayer || [];
  function tag(){ window.dataLayer.push(arguments); }
  tag('js', new Date());
  tag('config',id,cfg);
  const js=document.createElement('script');
  js.async=true;
  js.src='https://www.googletagmanager.com/gtag/js?id='+id;
  document.head.append(js);
  const counts = Object.create(null);
  let budget=90;
  function emit(name,detail='',limit=40){
    if ((counts[name]=(counts[name]||0)+1)>limit) return;
    if(budget<=0||budget<=10&&!/^(apply_click|sponsor_click|contact_click|page_error|active_time|max_depth|last_visible|vital_)/.test(name))return;
    budget--;
    if(!/^[a-zA-Z0-9_/.-]{0,64}$/.test(detail))detail='other';
    tag('event',name,{content_group:detail || 'general',send_to:id});
  }
  if(!known) emit('page_not_found');
  if(path.startsWith('/committee-')) emit('committee_view');
  if(/^\/(program|overview|recruitment|contact)\.html$/.test(path)) emit(path.slice(1,-5)+'_view');
  addEventListener('error',e=>emit('page_error',e.target===window?'script':'resource',5),true);
  addEventListener('unhandledrejection',()=>emit('page_error','promise',5));
  let previous, burst=0, last=0, skipped=false;
  document.addEventListener('click',e=>{
    const t=e.target, a=t.closest('a[href]'), now=performance.now();
    if(t.closest('input,select,textarea,form')) return;
    const cell=Math.min(9,Math.floor(10*e.clientX/innerWidth))+'-'+Math.min(19,Math.floor(20*(scrollY+e.clientY)/document.documentElement.scrollHeight));
    if(e.detail){
      emit('grid_click',cell,12);
      burst=cell===previous && now-last<650 ? burst+1 : 1;
      previous=cell; last=now;
      if(burst===3) emit('rage_click',cell);
      if(!t.closest('a,button,summary,[role=button],#intro,#committeeToggle,[onclick]')) emit('dead_click',cell,8);
    }
    if(t.closest('#intro') && !counts.intro_complete){skipped=true;emit('intro_skip','',1);}
    if(t.closest('#menuToggle')?.getAttribute('aria-expanded')==='false') emit('menu_open');
    if(t.closest('.nf-more,.nf-item a')) emit('news_open');
    if(!a) return;
    const u=new URL(a.href);
    if(a.matches('[data-apply]') || /^(forms.gle|docs.google.com)$/.test(u.hostname)) emit('apply_click');
    if(a.closest('#sponsors') && a.origin!==location.origin) emit('sponsor_click',a.dataset.sponsor||'other');
    if(/(^|\.)instagram\.com$/.test(u.hostname)) {
      const placement=u.searchParams.get('utm_content')||'';
      emit('instagram_click',/^[a-z0-9-]+_(banner|footer)$/.test(placement)?placement:'other');
    }
    if(/^(mailto|tel):/.test(u.protocol)||u.pathname==='/contact.html') emit('contact_click');
    if(/maps\.|\/maps/.test(a.href)) emit('map_click');
    if(a.hasAttribute('download')||/\.(pdf|docx?|xlsx?|zip|pptx?)$/i.test(u.pathname)) emit('file_download');
  },true);
  // Aggregate locally. Never send text, arbitrary URLs or input values.
  const bucket=(n,bounds)=>String(bounds.find(v=>n<=v)??'over');
  const time=n=>bucket(n,[0,50,100,250,500,1000,2000,3000,5000,10000]);
  const segment=el=>el.dataset.sponsor||el.dataset.topic||el.dataset.article||el.id||'main';
  const seen=new WeakSet(), visible=new Map(), watches=new Map();
  const start=performance.now();
  let lastTick=start, activity=start, menuAt=0, hiddenAt, total=0, lastSection='top';
  function tick(){
    const now=performance.now(), elapsed=Math.min(1500,now-lastTick);
    lastTick=now;
    if(document.hidden||now-activity>60000)return;
    total+=elapsed;
    for(const [el,info] of visible){
      info.ms+=elapsed;
      const sponsor=el.hasAttribute('data-sponsor');
      for(const seconds of sponsor?[1,3,10]:[3,10,30,60]){
        if(info.ms>=seconds*1000&&!info.sent.has(seconds)){
          info.sent.add(seconds);
          emit((sponsor?'sponsor_':'read_')+seconds+'s',segment(el),14);
        }
      }
    }
  }
  addEventListener('DOMContentLoaded',()=>{
    const width=innerWidth;
    emit('viewport_class',bucket(width,[359,399,479,767,1023,1439,1919]),1);
    emit('orientation',innerWidth>innerHeight?'landscape':'portrait',1);
    addEventListener('orientationchange',()=>emit('rotate','',2));
    const source=params.get('utm_source');
    if(/^(instagram|poster|flyer|school|email|sponsor|other)$/.test(source||'')) emit('campaign_entry',source);
    try{
      const old=sessionStorage.getItem('nscc_previous');
      const here=known?path:'/404.html';
      if(old&&/^\/[a-z.-]{0,48}$/.test(old)&&old!=='/staff.html')emit('navigation_from',old);
      if(sessionStorage.getItem('nscc_seen:'+here))emit('page_revisit');
      sessionStorage.setItem('nscc_seen:'+here,'1');
      sessionStorage.setItem('nscc_previous',here);
    }catch{}
    const intro=document.querySelector('#intro');
    const depths=[25,50,75,90,100];
    let pending=false, y=scrollY, at=performance.now(), dir=0, timer, high=0;
    function measure(){
      pending=false;
      if(intro && intro.offsetHeight && scrollY>=intro.offsetHeight-1 && !skipped && !document.documentElement.classList.contains('skip-intro')) emit('intro_complete','',1);
      const pct=100*(innerHeight+scrollY+1)/document.documentElement.scrollHeight;
      high=Math.max(high,Math.min(100,Math.floor(pct/10)*10));
      while(depths.length && pct>=depths[0]) emit('scroll_depth',String(depths.shift()));
      const dist=scrollY-y, now=performance.now();
      if(Math.abs(dist)>innerHeight*.22){
        if(dir===1&&dist<0)emit('scroll_reverse',String(high),4);
        dir=Math.sign(dist);
        emit('scroll_speed',bucket(Math.abs(dist)/Math.max(1,now-at),[.3,1,3,6]),5);
        y=scrollY;at=now;
      }
    }
    addEventListener('scroll',()=>{
      activity=performance.now();
      if(!pending){pending=true;requestAnimationFrame(measure);}
      clearTimeout(timer);
      timer=setTimeout(()=>emit('scroll_stop',String(Math.floor(20*scrollY/document.documentElement.scrollHeight)),6),800);
    },{passive:true});
    addEventListener('load',measure);
    addEventListener('pageshow',e=>{if(e.persisted)emit('back_navigation')});
    for(const type of ['pointerdown','keydown'])document.addEventListener(type,e=>{
      activity=performance.now();
      if(!e.target.closest?.('input,select,textarea,form'))emit('input_'+(type==='keydown'?'keyboard':e.pointerType==='touch'?'touch':'pointer'),'',1);
    },true);
    document.addEventListener('click',e=>{
      const t=e.target;
      if(t.closest('#menuToggle')){
        if(menuAt){emit('menu_abandon',time(performance.now()-menuAt));menuAt=0;}
        else menuAt=performance.now();
      }
      const a=t.closest('a[href]');
      if(!a)return;
      if(menuAt&&a.closest('nav')){emit('menu_select',time(performance.now()-menuAt));menuAt=0;}
      if(a.origin===location.origin)emit('internal_link',/^\/(?:[a-z-]+\.html)?$/.test(a.pathname)?a.pathname:'other',6);
      else emit('external_link',a.closest('#sponsors')?'sponsor':'other',5);
      if(a.dataset.sponsor&&watches.has(a))emit('sponsor_click_delay',time(watches.get(a).ms));
      const post=a.closest('.nf-item');
      if(post)emit('news_link',segment(post));
    },true);
    let flushed=false;
    function flush(){
      if(flushed)return;
      flushed=true;
      emit('active_time',bucket(total/1000,[3,10,20,30,60,120,300,600]),3);
      emit('last_visible',lastSection,3);
      emit('max_depth',String(high),3);
    }
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){hiddenAt=performance.now();flush();}
      else{flushed=false;activity=lastTick=performance.now();if(hiddenAt)emit('page_return',time(activity-hiddenAt),3);}
    });
    addEventListener('pagehide',flush);
    addEventListener('pageshow',()=>{flushed=false});
    setInterval(tick,1000);
    if(!window.IntersectionObserver)return;
    const io=new IntersectionObserver(entries=>entries.forEach(e=>{
      const t=e.target;
      if(!e.isIntersecting||e.intersectionRect.height<Math.min(24,e.boundingClientRect.height*.5)){visible.delete(t);return;}
      const k=segment(t);
      lastSection=k;
      if(!watches.has(t)){
        watches.set(t,{ms:0,sent:new Set()});
        if(t.matches('[data-sponsor]'))emit('sponsor_view',k);
        else if(t.matches('[data-apply]'))emit('cta_view');
        else if(t.matches('.nf-item'))emit('news_view',k);
        else emit('section_view',k);
      }
      visible.set(t,watches.get(t));
    }),{threshold:[0,.01,.1,.25,.5,1]});
    function scan(){
      document.querySelectorAll('section[id],main,[data-sponsor],[data-apply],[data-topic],.nf-item').forEach(t=>{
        if(seen.has(t))return;
        seen.add(t);
        if(t.dataset.sponsor)emit('sponsor_render',t.dataset.sponsor);
        io.observe(t);
      });
    }
    scan();
    const feed=document.querySelector('#newsFeed');
    if(feed)new MutationObserver(scan).observe(feed,{childList:true,subtree:true});
  });
  addEventListener('load',()=>{
    for(const key of ['LCP','INP','CLS','FCP','TTFB']){
      window.webVitals?.['on'+key]?.(m=>emit('vital_'+key.toLowerCase(),m.rating+'_'+(key==='CLS'?bucket(m.value,[.05,.1,.25,.5]):time(m.value)),2));
    }
    const nav=performance.getEntriesByType('navigation')[0];
    if(!nav)return;
    emit('navigation_type',nav.type);
    const timings={dns:nav.domainLookupEnd-nav.domainLookupStart,connect:nav.connectEnd-nav.connectStart,html:nav.responseEnd-nav.responseStart,dom:nav.domContentLoadedEventEnd,load:performance.now()};
    const assets=performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin+'/'));
    let bytes=0,cached=0;
    for(const r of assets){
      const kind=r.initiatorType==='img'?'image':r.initiatorType==='script'?'script':/\.woff2?/.test(r.name)?'font':'other';
      timings[kind]=Math.max(timings[kind]||0,r.duration);
      bytes+=r.transferSize||0;
      if(!r.transferSize&&r.decodedBodySize)cached++;
    }
    for(const [key,value] of Object.entries(timings))emit('perf_'+key,time(value),1);
    emit('transfer_kb',bucket(bytes/1024,[100,250,500,1000,2000,5000]),1);
    if(assets.length)emit('cache_pct',bucket(100*cached/assets.length,[0,25,50,75,100]),1);
    if(document.documentElement.scrollWidth>innerWidth+4)emit('layout_overflow');
  });
})();
