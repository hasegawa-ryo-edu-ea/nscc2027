(() => {
  if (window.nsccMetrics || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  window.nsccMetrics = true;
  const id = 'G-8PC1D9ZLCJ';
  const path = location.pathname;
  const known = /^\/(?:(?:index|overview|program|recruitment|contact|committee-[a-z-]+)\.html)?$/.test(path);
  const params = new URLSearchParams(location.search);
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
  const counts = {};
  function emit(name,detail='',limit=40){
    if ((counts[name]=(counts[name]||0)+1)>limit) return;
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
      emit('grid_click',cell);
      burst=cell===previous && now-last<650 ? burst+1 : 1;
      previous=cell; last=now;
      if(burst===3) emit('rage_click',cell);
      if(!t.closest('a,button,summary,[role=button],#intro,#committeeToggle,[onclick]')) emit('dead_click',cell);
    }
    if(t.closest('#intro') && !counts.intro_complete){skipped=true;emit('intro_skip','',1);}
    if(t.closest('#menuToggle')?.getAttribute('aria-expanded')==='false') emit('menu_open');
    if(t.closest('.nf-more,.nf-item a')) emit('news_open');
    if(!a) return;
    const u=new URL(a.href);
    if(a.matches('[data-apply]') || /^(forms.gle|docs.google.com)$/.test(u.hostname)) emit('apply_click');
    if(a.closest('#sponsors') && a.origin!==location.origin) emit('sponsor_click',a.dataset.sponsor||'other');
    if(/(^|\.)instagram\.com$/.test(u.hostname)) emit('instagram_click');
    if(/^(mailto|tel):/.test(u.protocol)||u.pathname==='/contact.html') emit('contact_click');
    if(/maps\.|\/maps/.test(a.href)) emit('map_click');
    if(a.hasAttribute('download')||/\.(pdf|docx?|xlsx?|zip|pptx?)$/i.test(u.pathname)) emit('file_download');
  },true);
  addEventListener('DOMContentLoaded',()=>{
    const intro=document.querySelector('#intro');
    const depths=[25,50,75,90];
    let pending=false;
    function measure(){
      pending=false;
      if(intro && intro.offsetHeight && scrollY>=intro.offsetHeight-1 && !skipped && !document.documentElement.classList.contains('skip-intro')) emit('intro_complete','',1);
      const pct=100*(innerHeight+scrollY)/document.documentElement.scrollHeight;
      while(depths.length && pct>=depths[0]) emit('scroll_depth',String(depths.shift()));
    }
    addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(measure);}},{passive:true});
    addEventListener('load',measure);
    let seconds=0;
    setInterval(()=>{if(!document.hidden && ++seconds%15===0) emit('active_15s','',40);},1000);
    const io=new IntersectionObserver(entries=>entries.forEach(e=>{
      if(!e.isIntersecting) return;
      const t=e.target;
      if(t.matches('[data-sponsor]')) emit('sponsor_view',t.dataset.sponsor);
      else if(t.matches('[data-apply]')) emit('cta_view');
      else emit('section_view',t.id||t.tagName);
      io.unobserve(t);
    }));
    document.querySelectorAll('section[id],main,[data-sponsor],[data-apply]').forEach(t=>{
      if(t.dataset.sponsor) emit('sponsor_render',t.dataset.sponsor);
      io.observe(t);
    });
  });
})();
