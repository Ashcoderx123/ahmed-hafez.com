(function(){
  var ar=document.documentElement.lang==='ar';
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var runLabel=ar?'تشغيل المحاكاة':'Run Simulation';
  var stopLabel=ar?'إيقاف المحاكاة':'Stop Simulation';

  // header: frosted bar, slightly deeper once the page scrolls
  var nav=document.querySelector('.nav');
  function onScroll(){nav.classList.toggle('scrolled',window.scrollY>8)}
  window.addEventListener('scroll',onScroll,{passive:true});onScroll();

  // category filter with smooth card transitions (slot 8 always stays at the end)
  var tabs=document.querySelectorAll('.tab'),gridCards=document.querySelectorAll('.wf-card');
  tabs.forEach(function(t){t.addEventListener('click',function(){
    tabs.forEach(function(x){x.classList.remove('active');x.setAttribute('aria-selected','false')});
    t.classList.add('active');t.setAttribute('aria-selected','true');
    var f=t.dataset.filter;
    gridCards.forEach(function(c){
      var show=f==='all'||c.dataset.cat===f;
      c.classList.toggle('hide',!show);
      if(show&&!reduce){c.classList.remove('enter');void c.offsetWidth;c.classList.add('enter')}
    });
    syncStageFilter();
  })});

  // drawers
  document.querySelectorAll('.drawer-btn').forEach(function(b){b.addEventListener('click',function(){
    var body=b.nextElementSibling,open=body.classList.toggle('open');
    b.setAttribute('aria-expanded',open);
  })});

  // json highlight
  document.querySelectorAll('code.json').forEach(function(el){
    var raw=el.textContent;el.dataset.raw=raw;
    el.innerHTML=el.innerHTML.replace(/("[^"\n]*")(\s*:)?|\b(true|false|null)\b|\b(-?\d+\.?\d*)\b/g,function(m,s,c,b,n){
      if(s)return c?'<span class="jk">'+s+'</span>'+c:'<span class="js">'+s+'</span>';
      if(b)return '<span class="jb">'+b+'</span>';
      return '<span class="jn">'+n+'</span>';
    });
  });

  // copy with "Copied!" feedback
  document.querySelectorAll('[data-copy]').forEach(function(btn){btn.addEventListener('click',function(){
    var txt=btn.parentElement.querySelector('code').dataset.raw;
    var done=function(){btn.textContent='Copied!';btn.classList.add('done');setTimeout(function(){btn.textContent='Copy JSON';btn.classList.remove('done')},1600)};
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(done,fb)}else fb();
    function fb(){var ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch(e){}document.body.removeChild(ta);done()}
  })});

  // spotlight hover on cards and tiles
  document.querySelectorAll('.wf, .tile').forEach(function(el){
    el.addEventListener('pointermove',function(e){
      var r=el.getBoundingClientRect();
      el.style.setProperty('--mx',(e.clientX-r.left)+'px');
      el.style.setProperty('--my',(e.clientY-r.top)+'px');
    });
  });

  // hero sandbox terminal replay
  (function(){
    var body=document.querySelector('.term-body'),btn=document.querySelector('.replay');
    if(!body||!btn)return;
    var lines=Array.prototype.slice.call(body.querySelectorAll('p')),timer=null;
    btn.addEventListener('click',function(){
      if(timer)clearInterval(timer);
      lines.forEach(function(p){p.classList.add('pending')});
      btn.classList.add('running');
      var i=0,step=reduce?0:420;
      timer=setInterval(function(){
        if(i<lines.length){lines[i].classList.remove('pending');i++}
        if(i>=lines.length){clearInterval(timer);timer=null;btn.classList.remove('running')}
      },step);
    });
  })();

  // ---------- workflow diagrams: graph, inspector, simulation ----------
  var INFO={
    wf1:{
      'Inbound lead':['Make custom webhook / form trigger','New lead arrives from a form, ad lead form or webhook','Lead payload: name, email, company domain, source'],
      'Search contact':['HubSpot: Search CRM','Find an existing contact by email, fall back to company domain','Matching contact record, or empty result'],
      'Dedupe':['Make Router: Dedupe','Route "match" to update the existing record, route "new" to the enrichment waterfall','Branch decision: existing vs new lead'],
      'Update existing':['HubSpot: Update a Contact','Filter: contact already exists. Merge new fields, then stop','Updated contact, no duplicate created'],
      'Lusha lookup':['Lusha: Enrich contact','Filter: new lead. First step of the waterfall, looks up phone and job title','Phone, title and seniority when Lusha has a match'],
      'Apollo lookup':['Apollo: Enrich person','Filter: Lusha returned empty. Second step of the waterfall','Phone, title and LinkedIn data when Apollo has a match'],
      'ZoomInfo lookup':['ZoomInfo: Enrich contact','Filter: Lusha and Apollo returned empty. Final waterfall step','Contact details when ZoomInfo has a match'],
      'Clay enrichment':['Clay: Enrich company','Pull firmographics and tech stack for the company domain','Industry, headcount, revenue band, technologies'],
      'Claude ICP score':['Claude prompt: ICP scoring','Score the enriched lead against the ideal customer profile and explain why','Tier A / B / C plus a short reasoning'],
      'ICP tier':['Make Router: ICP tier','Route tier A, tier B and tier C to different outcomes','Branch decision by ICP tier'],
      'Deal + AE brief':['HubSpot + Slack + Gmail','Filter: tier A. Create the deal, post an AE brief in Slack, prepare a Gmail draft','Deal record, Slack brief, unsent Gmail draft'],
      'Nurture enrol':['HubSpot: Enrol in sequence','Filter: tier B. Add the lead to a long-cycle nurture sequence','Contact enrolled in nurture'],
      'Suppress + alert':['HubSpot + Slack','Filter: tier C. Tag as not a fit and post a data hygiene alert','Tagged contact, Slack hygiene alert'],
      'Error handler':['Make error handler route','Catches API errors and parse errors. Resume, Break or retry up to 3 times','Logged error, safe retry or stop']
    },
    wf2:{
      'Fireflies':['Fireflies trigger','Transcript ready in Fireflies','Call transcript and metadata'],
      'Grain':['Grain trigger','Recording processed in Grain','Call transcript and metadata'],
      'tl;dv':['tl;dv trigger','Meeting ended in tl;dv','Call transcript and metadata'],
      'Normalize':['Make: data normalization','Dedupe calls seen by more than one tool and map speakers','One clean transcript per call'],
      'Call stage':['Make Router: Call stage','Route by call stage: discovery, demo or onboarding','Branch decision by call stage'],
      'Extract 13 fields|discovery schema':['Claude prompt: discovery schema','Extract 13 structured CRM fields from a discovery call','13 fields: pains, goals, budget, timeline, next steps'],
      'Extract 13 fields|demo schema':['Claude prompt: demo schema','Extract 13 structured CRM fields from a demo call','13 fields: features shown, objections, buying signals'],
      'Extract 13 fields|onboarding schema':['Claude prompt: onboarding schema','Extract 13 structured CRM fields from an onboarding call','13 fields: goals, stakeholders, success criteria'],
      'Detect language':['Gemini prompt: language detection','Detect English or Arabic so the follow-up is written in the right language','Language code: EN or AR'],
      'Upsert contact/deal':['HubSpot: Create or update','Map the 13 extracted fields onto the contact and deal','Updated HubSpot contact and deal'],
      'Red flags?':['Make Router: Red flags','Route clean calls to the follow-up draft, risky calls to an alert','Branch decision by risk'],
      'EN/AR follow-up':['ChatGPT prompt + Gmail draft','Write a localized follow-up and save it as a Gmail draft for review','Unsent Gmail draft in EN or AR'],
      'Red-flag alert':['Slack: post message','Post a red-flag thread to the AE and manager','Slack alert thread with call context'],
      'Error handler':['Make error handler route','Catches extraction or API errors. Resume, Break or retry up to 3 times','Logged error, safe retry or stop']
    },
    wf3:{
      'Stripe event':['Stripe trigger','Signed Stripe payment or subscription event','Event type, customer id, amount'],
      'Event type':['Make Router: Event type','Route successful payments, failed payments and cancellations','Branch decision by event type'],
      'Deal to Closed-Won':['HubSpot: Update deal','Filter: payment succeeded. Match the customer id and move the deal to Closed-Won','Deal in Closed-Won'],
      'Pull call + emails':['Fireflies + Gmail search','Collect the AE call notes and email threads for this customer','Call summary and email history'],
      'Onboarding brief':['Claude prompt: handover brief','Summarize goals, PIC contact info and implementation plan','Structured onboarding brief'],
      'Segment':['Make Router: Segment','Route Enterprise and Mid-Market accounts to the right CSM','Branch decision by segment'],
      'Enterprise CSM':['Slack: handover thread','Post the parent handover message and a 30-day plan thread for the Enterprise CSM','Slack handover thread'],
      'Mid-Market CSM':['Slack: handover thread','Post the parent handover message and a 30-day plan thread for the Mid-Market CSM','Slack handover thread'],
      'Alert BDR':['Slack: alert','Filter: payment failed. Notify the BDR who owns the account','Slack payment failure alert'],
      'Log payment risk':['HubSpot: Update deal + task','Record the payment risk on the deal and create a follow-up task','Deal property updated, task created'],
      'Flag churn risk':['HubSpot: Update deal','Filter: subscription cancelled. Move stage and record the churn reason','Deal flagged as churn risk'],
      'Churn alert':['Slack: alert','Notify the CS lead channel about the cancellation','Slack churn alert'],
      'Error handler':['Make error handler route','Catches API or matching errors. Resume, Break or retry up to 3 times','Logged error, safe retry or stop']
    },
    wf4:{
      'Weekday schedule':['Make scheduled trigger','Runs every weekday at 08:00 and scans accounts','Run timestamp and scan scope'],
      'Search renewals':['HubSpot: Search deals','Find accounts with a renewal in the next 60 days','List of upcoming renewals'],
      'AI health score':['Claude + Gemini','Score account health from usage, tickets and tone, cross-checked by Gemini','Health score and band: green, yellow or red'],
      'Health':['Make Router: Health','Route red, yellow and green accounts','Branch decision by health band'],
      'Escalate to CSM':['Slack: escalation','Filter: red. Escalate to the CSM with exec sponsor and context','Slack escalation message'],
      'Save-plan draft':['Gmail: create draft','Write a personalized save-plan email and leave it unsent for review','Unsent Gmail draft'],
      'At-risk task':['HubSpot: Create task','Create an at-risk follow-up task due in 24 hours','HubSpot task'],
      'Check-in task':['HubSpot: Create task','Filter: yellow. Create a CSM check-in task within 7 days','HubSpot task'],
      'Weekly digest':['Slack: digest','Post the weekly list of yellow accounts','Slack digest message'],
      'Expansion note':['Claude prompt: expansion note','Filter: green. Draft a warm, usage-based expansion note for an existing account','Expansion note draft'],
      'Queue outreach':['HubSpot: queue for approval','Queue the expansion outreach for AE approval first','Outreach queued, pending approval'],
      'Error handler':['Make error handler route','Catches API errors. Resume, Break or retry up to 3 times','Logged error, safe retry or stop']
    },
    wf5:{
      'Web inquiry':['Make custom webhook / web form','A new inquiry arrives from a clinic, travel, or service form','Name, email, service, preferred window'],
      'Qualify lead':['Claude prompt: inquiry qualification','Score intent and fit for the service before a slot is offered','Fit decision, intent, and language'],
      'Fit?':['Make Router: Fit','Route qualified inquiries to scheduling and everyone else to a polite decline','Branch decision: qualified vs not a fit'],
      'Decline email':['Gmail: send email','Filter: not a fit. Send a short, polite note and stop','Sent decline email'],
      'Open slots':['Calendly: list availability','Filter: qualified. Read the next open times for the requested service','Open slot list'],
      'Book slot':['Calendly: create booking','Hold the chosen time and mark it confirmed','Confirmed booking with time and host'],
      'CRM record':['HubSpot: Create or update','Write the contact and a booking deal so the team can see the appointment','Contact and deal records'],
      'Timed emails':['Gmail: schedule emails','Queue a 24-hour reminder and a 2-hour reminder','Two scheduled reminder emails'],
      'Result':['Make Router: Result','After the appointment window, route kept visits and no-shows','Branch decision: kept vs no-show'],
      'Mark kept':['HubSpot: Update deal','Filter: the guest attended. Mark the booking kept','Deal updated to kept'],
      'Recovery email':['Gmail: send email','Filter: no-show. Send one rebook offer','Sent recovery email'],
      'Error handler':['Make error handler route','Catches API or booking errors. Resume, Break or retry up to 3 times','Logged error, safe retry or stop']
    },
    wf6:{
      'Store event':['Shopify, Salla, or Zid webhook','An order is paid or a checkout is abandoned','Event type, cart, customer email'],
      'Event':['Make Router: Event type','Route paid orders to the CRM sync and abandoned checkouts to recovery','Branch decision: paid vs abandoned'],
      'Sync order':['HubSpot: Create or update','Filter: order paid. Upsert the contact and log the order','Contact and order record'],
      'Receipt email':['Gmail: send email','Send the order confirmation after the CRM sync','Sent receipt email'],
      'Quiet wait':['Make: sleep','Filter: checkout abandoned. Wait 45 minutes so in-progress payments can finish','Resume timestamp'],
      'Draft recovery':['Claude prompt: cart recovery','Write one personal follow-up from the cart lines and first name','Subject and email body'],
      'Send recovery':['Gmail: send email','Send the recovery note to the checkout email','Sent recovery email'],
      'Log in CRM':['HubSpot: Create timeline note','Record the abandoned cart and the email on the contact','Timeline note'],
      'Error handler':['Make error handler route','Catches store or send errors. Resume, Break or retry up to 3 times','Logged error, safe retry or stop']
    },
    wf7:{
      'Quote sent':['HubSpot: deal stage trigger','A quote or proposal moves to Sent','Quote id, amount, owner, account'],
      'Plan cadence':['Make: schedule','Set follow-ups for day 2, day 5, and day 10','Next touch date'],
      'Draft follow-up':['Claude prompt: quote follow-up','Draft the next note from the quote, owner, and last buyer context','Subject and email body'],
      'Send email':['Gmail or Outlook: send email','Send the draft from the assigned rep’s mailbox','Sent follow-up'],
      'Reply?':['Make Router: Reply','Route a buyer reply to the owner alert, or advance the cadence when nobody writes back','Branch decision: replied vs no reply'],
      'Update deal':['HubSpot: Update deal','Filter: the buyer replied. Log the reply on the deal','Deal note'],
      'Alert rep':['Slack: post message','Ping the assigned rep the moment the reply lands','Slack alert'],
      'Queue next':['Make: schedule next touch','Filter: no reply. Advance to the next day in the cadence','Next step queued'],
      'Error handler':['Make error handler route','Catches send or CRM errors. Resume, Break or retry up to 3 times','Logged error, safe retry or stop']
    }
  };

  var SIM={
    wf1:{branch:'new lead, Lusha hit, Tier A',steps:[
      ['Inbound lead',null,'trigger received','inbound_lead · form'],
      ['Search contact','Inbound lead','hubspot.search','no duplicate found'],
      ['Dedupe','Search contact','router: Dedupe','route = new'],
      ['Lusha lookup','Dedupe','lusha.lookup','phone + title found'],
      ['Clay enrichment','Lusha lookup','clay.enrich','firmographics · tech stack'],
      ['Claude ICP score','Clay enrichment','claude.score','tier A · 87'],
      ['ICP tier','Claude ICP score','router: ICP tier','route = tier A'],
      ['Deal + AE brief','ICP tier','hubspot.deal + slack.brief + gmail.draft','deal created · brief posted · draft saved']],
      skipped:['Update existing','Apollo lookup','ZoomInfo lookup','Nurture enrol','Suppress + alert','Error handler']},
    wf2:{branch:'Grain demo call, Arabic, no red flags',steps:[
      ['Grain',null,'trigger received','grain · recording processed'],
      ['Normalize','Grain','normalize','dedupe · speaker map'],
      ['Call stage','Normalize','router: Call stage','route = demo'],
      ['Extract 13 fields|demo schema','Call stage','claude.extract','13 fields extracted'],
      ['Detect language','Extract 13 fields|demo schema','gemini.language','AR'],
      ['Upsert contact/deal','Detect language','hubspot.upsert','13 fields mapped'],
      ['Red flags?','Upsert contact/deal','router: Red flags','no red flags'],
      ['EN/AR follow-up','Red flags?','gmail.draft','Arabic follow-up draft saved']],
      skipped:['Fireflies','tl;dv','Extract 13 fields|discovery schema','Extract 13 fields|onboarding schema','Red-flag alert','Error handler']},
    wf3:{branch:'payment succeeded, Enterprise',steps:[
      ['Stripe event',null,'trigger received','stripe · payment succeeded'],
      ['Event type','Stripe event','router: Event type','route = payment succeeded'],
      ['Deal to Closed-Won','Event type','hubspot.deal','Closed-Won · customer matched'],
      ['Pull call + emails','Deal to Closed-Won','fireflies + gmail','AE call · email threads'],
      ['Onboarding brief','Pull call + emails','claude.brief','goals · PIC · 30-day plan'],
      ['Segment','Onboarding brief','router: Segment','route = Enterprise'],
      ['Enterprise CSM','Segment','slack.handover','parent message + 30-day thread']],
      skipped:['Mid-Market CSM','Alert BDR','Log payment risk','Flag churn risk','Churn alert','Error handler']},
    wf4:{branch:'red health band',steps:[
      ['Weekday schedule',null,'trigger received','schedule · 08:00 scan'],
      ['Search renewals','Weekday schedule','hubspot.search','renewals in 60 days'],
      ['AI health score','Search renewals','claude + gemini','health 31 · red'],
      ['Health','AI health score','router: Health','route = red'],
      ['Escalate to CSM','Health','slack.escalate','CSM + exec sponsor context'],
      ['Save-plan draft','Escalate to CSM','gmail.draft','personalized, unsent'],
      ['At-risk task','Save-plan draft','hubspot.task','due in 24h']],
      skipped:['Check-in task','Weekly digest','Expansion note','Queue outreach','Error handler']},
    wf5:{branch:'qualified inquiry, slot booked, reminders queued',steps:[
      ['Web inquiry',null,'trigger received','web form · consultation'],
      ['Qualify lead','Web inquiry','claude.qualify','fit · book this week'],
      ['Fit?','Qualify lead','router: Fit','route = qualified'],
      ['Open slots','Fit?','calendly.availability','Tue 10:30 open'],
      ['Book slot','Open slots','calendly.book','slot confirmed'],
      ['CRM record','Book slot','hubspot.upsert','contact + booking deal'],
      ['Timed emails','CRM record','email.schedule','24h + 2h reminders']],
      skipped:['Decline email','Result','Mark kept','Recovery email','Error handler']},
    wf6:{branch:'abandoned checkout, personalized recovery email',steps:[
      ['Store event',null,'trigger received','Shopify · checkout abandoned'],
      ['Event','Store event','router: Event','route = abandoned'],
      ['Quiet wait','Event','make.sleep','45 min quiet'],
      ['Draft recovery','Quiet wait','claude.draft','cart email drafted'],
      ['Send recovery','Draft recovery','email.send','recovery sent'],
      ['Log in CRM','Send recovery','hubspot.timeline','checkout logged']],
      skipped:['Sync order','Receipt email','Error handler']},
    wf7:{branch:'day-2 follow-up, buyer replies, rep alerted',steps:[
      ['Quote sent',null,'trigger received','HubSpot · Q-1048 sent'],
      ['Plan cadence','Quote sent','make.schedule','day 2 · 5 · 10'],
      ['Draft follow-up','Plan cadence','claude.draft','day-2 note'],
      ['Send email','Draft follow-up','gmail.send','sent from rep'],
      ['Reply?','Send email','router: Reply','route = replied'],
      ['Update deal','Reply?','hubspot.note','reply logged'],
      ['Alert rep','Update deal','slack.alert','owner pinged']],
      skipped:['Queue next','Error handler']}
  };

  function nums(d){return (d.match(/-?[\d.]+/g)||[]).map(Number)}
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function stamp(i){var s=44+i*3,m=12+Math.floor(s/60);s=s%60;return '09:'+(m<10?'0':'')+m+':'+(s<10?'0':'')+s}

  document.querySelectorAll('.wf').forEach(function(card){
    var id=card.id,svg=card.querySelector('svg.graph'),canvas=card.querySelector('.canvas');
    if(!svg)return;
    var groups=Array.prototype.slice.call(svg.querySelectorAll('g.nd, g.rt'));
    var nodes=groups.map(function(g){
      var isR=g.classList.contains('rt'),b;
      if(isR){var p=nums(g.querySelector('polygon').getAttribute('points'));var xs=[p[0],p[2],p[4],p[6]],ys=[p[1],p[3],p[5],p[7]];
        b={x1:Math.min.apply(null,xs),y1:Math.min.apply(null,ys),x2:Math.max.apply(null,xs),y2:Math.max.apply(null,ys)}}
      else{var r=g.querySelector('rect');var x=+r.getAttribute('x'),y=+r.getAttribute('y');b={x1:x,y1:y,x2:x+(+r.getAttribute('width')),y2:y+(+r.getAttribute('height'))}}
      var texts=Array.prototype.slice.call(g.querySelectorAll('text')).map(function(t){return t.textContent.trim()}).filter(function(t){return t!=='TRIGGER'&&t!=='ON ERROR'});
      var title=texts[0]||'',sub=texts[1]||'';
      var logos=Array.prototype.slice.call(g.querySelectorAll('use')).map(function(u){return u.getAttribute('href')});
      var key=title; if(INFO[id]&&!INFO[id][key]&&INFO[id][key+'|'+sub])key=key+'|'+sub;
      return {el:g,b:b,router:isR,title:title,sub:sub,key:key,logos:logos,trig:g.classList.contains('trig'),err:g.classList.contains('err')};
    });
    function nearest(px,py,side){
      var best=null,bd=1e9;
      nodes.forEach(function(n){
        var cx=(n.b.x1+n.b.x2)/2,cy=(n.b.y1+n.b.y2)/2;
        var dx=side==='end'?Math.min(Math.abs(px-n.b.x1),Math.abs(px-cx)):Math.min(Math.abs(px-n.b.x2),Math.abs(px-cx));
        var dy=py<n.b.y1?n.b.y1-py:(py>n.b.y2?py-n.b.y2:0);
        var d=Math.hypot(dx,dy*1.2);
        if(d<bd){bd=d;best=n}
      });
      return best;
    }
    var edges=Array.prototype.slice.call(svg.querySelectorAll('path.edge')).map(function(p){
      var n=nums(p.getAttribute('d'));
      return {el:p,from:nearest(n[0],n[1],'start'),to:nearest(n[n.length-2],n[n.length-1],'end'),err:p.classList.contains('err')};
    });
    var pulses=Array.prototype.slice.call(svg.querySelectorAll('path.pulse'));

    // controls
    var bar=document.createElement('div');bar.className='runbar';
    if(ar)bar.setAttribute('dir','rtl');
    bar.innerHTML='<button class="run-btn" type="button"><span class="ic">&#9654;</span> <span class="tx">'+runLabel+'</span></button><span class="run-status mono">'+(ar?'بيانات تجريبية · تابع إضاءة كل خطوة':'Synthetic sandbox run · watch each step light up')+'</span>';
    var log=document.createElement('div');log.className='simlog';
    log.setAttribute('dir','ltr');
    log.innerHTML='<div class="simlog-bar mono"><i></i><i></i><i></i><span>simulation.log · '+id+'</span><span class="st">'+(ar?'جاهز':'idle')+'</span></div><div class="simlog-body mono" aria-live="polite"></div>';
    var insp=document.createElement('div');insp.className='inspect';insp.hidden=true;insp.setAttribute('aria-live','polite');
    var lg=canvas.querySelector('.legend');
    if(lg){var hint=lg.querySelector('.hint');if(hint)hint.remove();lg.insertAdjacentElement('afterbegin',bar)}
    canvas.insertAdjacentElement('afterend',log);
    if(!ar){
    log.insertAdjacentElement('afterend',insp);

    function showInspect(n){
      nodes.forEach(function(m){m.el.classList.toggle('sel',m===n)});
      var info=(INFO[id]&&INFO[id][n.key])||['Native module',n.sub||'','Output of this step'];
      var kind=n.err?'Error handler':n.trig?'Trigger':n.router?'Router':'Action';
      var logos=n.router?'<span class="dia"></span>':n.logos.map(function(h){return '<svg class="lg" viewBox="0 0 40 40" aria-hidden="true"><use href="'+h+'"/></svg>'}).join('');
      insp.hidden=false;insp.classList.add('has');
      insp.innerHTML='<div class="ilogo">'+logos+'</div><div><h4>'+esc(n.title)+(n.sub?' <span style="color:#71717A;font-weight:400">· '+esc(n.sub)+'</span>':'')+'<span class="kind'+(n.err?' er':'')+'">'+kind+'</span></h4>'+
        '<div class="grid"><div><span>Module</span><p>'+esc(info[0])+'</p></div><div><span>'+(n.router?'Routing rule':'Trigger / filter rule')+'</span><p>'+esc(info[1])+'</p></div><div><span>Outputs</span><p>'+esc(info[2])+'</p></div></div></div>';
    }
    insp.innerHTML='<div class="ilogo"><span class="dia"></span></div><div><h4>Node inspector</h4><p class="placeholder">Click any node or router in the diagram to see its native module, trigger or filter rule, and what data it outputs.</p></div>';
    nodes.forEach(function(n){
      n.el.setAttribute('tabindex','0');n.el.setAttribute('role','button');
      n.el.setAttribute('aria-label','Inspect '+(n.router?'router ':'')+n.title);
      n.el.addEventListener('click',function(){showInspect(n)});
      n.el.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();showInspect(n)}});
    });
    }

    // simulation
    var runBtn=bar.querySelector('.run-btn'),status=bar.querySelector('.run-status');
    var logBody=log.querySelector('.simlog-body'),logState=log.querySelector('.st');
    var timers=[],running=false;
    function clearTimers(){timers.forEach(clearTimeout);timers=[]}
    function reset(){
      nodes.forEach(function(n){n.el.classList.remove('sim-active','sim-done','sim-dim')});
      edges.forEach(function(e){e.el.classList.remove('sim-on','sim-dim')});
      pulses.forEach(function(p){p.classList.remove('sim-hide')});
    }
    function findEdge(a,b){for(var i=0;i<edges.length;i++){if(edges[i].from===a&&edges[i].to===b)return edges[i]}return null}
    function byKey(k){for(var i=0;i<nodes.length;i++){if(nodes[i].key===k)return nodes[i]}return null}
    function run(){
      var sim=SIM[id];if(!sim)return;
      clearTimers();reset();running=true;
      runBtn.classList.add('running');runBtn.querySelector('.tx').textContent=stopLabel;runBtn.querySelector('.ic').innerHTML='&#9632;';
      log.classList.add('open');logBody.innerHTML='';logState.textContent=ar?'يعمل':'running';
      status.innerHTML=ar?'جاري تشغيل المحاكاة':'Running branch: <b>'+esc(sim.branch)+'</b>';
      var steps=sim.steps.map(function(s){return {n:byKey(s[0]),from:s[1]?byKey(s[1]):null,op:s[2],detail:s[3]}});
      var inPath=steps.map(function(s){return s.n});
      nodes.forEach(function(n){if(inPath.indexOf(n)<0)n.el.classList.add('sim-dim')});
      edges.forEach(function(e){e.el.classList.add('sim-dim')});
      pulses.forEach(function(p){p.classList.add('sim-hide')});
      var gap=reduce?0:850;
      steps.forEach(function(s,i){
        timers.push(setTimeout(function(){
          if(s.from){var e=findEdge(s.from,s.n);if(e){e.el.classList.remove('sim-dim');e.el.classList.add('sim-on')}}
          steps.forEach(function(p){if(p.n)p.n.el.classList.remove('sim-active')});
          steps.slice(0,i).forEach(function(p){if(p.n)p.n.el.classList.add('sim-done')});
          if(s.n)s.n.el.classList.add('sim-active');
          var p=document.createElement('p');
          p.innerHTML='<em>'+stamp(i)+'</em> <b class="rt-tag">&#10003; '+esc(s.op)+'</b> <span class="br">· '+esc(s.detail)+'</span>';
          logBody.appendChild(p);logBody.scrollTop=logBody.scrollHeight;
        },gap*i+ (s.from?0:0)));
      });
      timers.push(setTimeout(function(){
        steps.forEach(function(p){if(p.n){p.n.el.classList.remove('sim-active');p.n.el.classList.add('sim-done')}});
        var p=document.createElement('p');p.className='done';p.innerHTML='<em>'+stamp(steps.length)+'</em> run complete · '+steps.length+' steps · branch: '+esc(sim.branch);
        logBody.appendChild(p);logState.textContent=ar?'اكتمل':'complete';
        status.innerHTML=ar?('اكتملت المحاكاة · '+steps.length+' خطوات'):('Last run: <b>'+esc(sim.branch)+'</b> · '+steps.length+' steps');
        running=false;runBtn.classList.remove('running');runBtn.querySelector('.tx').textContent=runLabel;runBtn.querySelector('.ic').innerHTML='&#9654;';
      },gap*steps.length+200));
    }
    function stop(){
      clearTimers();running=false;reset();
      runBtn.classList.remove('running');runBtn.querySelector('.tx').textContent=runLabel;runBtn.querySelector('.ic').innerHTML='&#9654;';
      logState.textContent=ar?'متوقف':'stopped';status.textContent=ar?'تم إيقاف المحاكاة':'Simulation stopped';
    }
    runBtn.addEventListener('click',function(){if(running)stop();else run()});
  });

  // one active diagram at a time; prev/next walk the cards the current filter leaves visible
  var stageCards=Array.prototype.slice.call(document.querySelectorAll('.wf-card'));
  var stagePanels=Array.prototype.slice.call(document.querySelectorAll('.stage-panel'));
  var stageBadge=document.getElementById('stage-badge');
  var stageTitle=document.getElementById('stage-title');
  var stageCat=document.getElementById('stage-cat');
  var stageOut=document.getElementById('stage-out');
  function visibleStageCards(){
    return stageCards.filter(function(c){return !c.classList.contains('hide')});
  }
  function stopRuns(){
    document.querySelectorAll('.run-btn.running').forEach(function(b){b.click()});
  }
  function showWorkflow(id){
    var current=document.querySelector('.stage-panel.is-on');
    if(current&&current.id===id)return;
    stopRuns();
    var card=null;
    stageCards.forEach(function(c){
      var on=c.dataset.wf===id;
      c.classList.toggle('active',on);
      c.setAttribute('aria-pressed',on?'true':'false');
      if(on)card=c;
    });
    stagePanels.forEach(function(p){
      var on=p.id===id;
      p.classList.toggle('is-on',on);
      if(on)p.removeAttribute('hidden');
      else p.setAttribute('hidden','');
    });
    if(!card||!stageBadge)return;
    var n=stageCards.indexOf(card)+1;
    stageBadge.textContent=ar?('نموذج '+n+' من 7'):('Workflow '+n+' of 7');
    stageTitle.textContent=card.dataset.title;
    stageCat.textContent=card.dataset.catlabel+' · '+card.dataset.audience;
    stageOut.textContent=card.dataset.outcome;
  }
  function syncStageFilter(){
    var cur=document.querySelector('.wf-card.active');
    if(cur&&cur.classList.contains('hide')){
      var vis=visibleStageCards();
      if(vis[0])showWorkflow(vis[0].dataset.wf);
    }
  }
  stageCards.forEach(function(c){
    c.addEventListener('click',function(){showWorkflow(c.dataset.wf)});
  });
  function stepWorkflow(dir){
    var vis=visibleStageCards();
    if(!vis.length)return;
    var cur=document.querySelector('.wf-card.active');
    var i=vis.indexOf(cur);
    if(i<0)i=0;
    showWorkflow(vis[(i+dir+vis.length)%vis.length].dataset.wf);
  }
  var prevBtn=document.querySelector('.stage-prev'),nextBtn=document.querySelector('.stage-next');
  if(prevBtn)prevBtn.addEventListener('click',function(){stepWorkflow(-1)});
  if(nextBtn)nextBtn.addEventListener('click',function(){stepWorkflow(1)});
})();
  // Tools → AI Core → Systems constellation. Class toggles only — no requestAnimationFrame.
  (function(){
    var ar=document.documentElement.lang==='ar';
    var stage=document.getElementById('c-stage');
    if(!stage)return;
    var bar=document.getElementById('c-bar');
    var payoffText=document.getElementById('c-payoff-text');
    var resetBtn=document.getElementById('c-reset');
    var tip=document.getElementById('c-tip');
    var DEFAULT=ar?'اضغط أو مرّر على أي أداة لمشاهدة كيف يربطها الذكاء الاصطناعي بباقي نظامك.':'Hover or tap any tool to see the business outcome.';
    var LEFT={
      calendly:{rights:['gcal','slack'],also:['gmail'],payoff:'Calendly booking confirmed -> AI sends reminders & updates CRM automatically'},
      stripe:{rights:['hubspot','slack'],payoff:'Stripe payment clears -> AI updates HubSpot deal stage & alerts your team in Slack'},
      shopify:{rights:['hubspot'],also:['gmail'],payoff:'Abandoned cart or order triggers AI follow-up & syncs CRM'},
      salla:{rights:['hubspot'],also:['gmail'],payoff:'Abandoned cart or order triggers AI follow-up & syncs CRM'},
      gmail:{rights:['hubspot','outlook','zapier'],payoff:'New customer email -> AI logs it in HubSpot and drafts the next reply'},
      forms:{rights:['hubspot','sheets','zapier'],payoff:'Form submitted -> AI qualifies the lead, logs it in Sheets, and syncs HubSpot'},
      grain:{rights:['hubspot','notion','make'],payoff:'Grain call ends -> AI writes the notes to Notion and HubSpot, then runs the next Make scenario'},
      clay:{rights:['sheets','make','outlook'],payoff:'Clay enrichment lands -> AI updates the sheet and kicks off the next Make scenario'}
    };
    var RIGHT_PAY={
      hubspot:'HubSpot stays the system of record -> AI syncs the deal, contact, and next step from the trigger',
      make:'Make runs the scenario -> AI turns the trigger into the next CRM and inbox action',
      zapier:'Zapier catches the event -> AI routes it into the right follow-up',
      slack:'Slack gets the alert -> AI posts the outcome as soon as the trigger lands',
      outlook:'Outlook carries the note -> AI drafts it from the trigger and leaves the thread ready',
      notion:'Notion holds the write-up -> AI files the call notes or form summary on the right page',
      sheets:'Google Sheets logs the row -> AI writes the lead or order fields automatically',
      gcal:'Google Calendar holds the time -> AI places the booking and lines up the reminders'
    };
    var AI={
      claude:{lefts:['grain','gmail','calendly'],rights:['hubspot','notion','slack','gcal'],payoff:'Claude reads the thread or call -> AI updates HubSpot, files the note, and alerts Slack'},
      chatgpt:{lefts:['shopify','salla','forms','gmail'],rights:['hubspot','sheets'],payoff:'ChatGPT writes the follow-up -> AI sends the email and syncs the CRM record'},
      gemini:{lefts:['clay','forms'],rights:['sheets','gcal','notion'],payoff:'Gemini structures the data -> AI writes Sheets, Calendar, and the Notion page'},
      grok:{lefts:['stripe','calendly','shopify'],rights:['slack','outlook','zapier'],payoff:'Grok watches the trigger -> AI alerts Slack and hands the next step to Zapier'}
    };
    var RIGHT={};
    Object.keys(LEFT).forEach(function(lid){
      (LEFT[lid].rights||[]).forEach(function(rid){
        if(!RIGHT[rid])RIGHT[rid]={lefts:[]};
        if(RIGHT[rid].lefts.indexOf(lid)<0)RIGHT[rid].lefts.push(lid);
      });
    });
    if(ar){
      var arLeft={
        calendly:'تأكيد حجز Calendly ← الذكاء الاصطناعي يرسل التذكيرات ويحدّث الـ CRM تلقائياً',
        stripe:'إتمام دفع Stripe ← الذكاء الاصطناعي يحدّث مرحلة الصفقة في HubSpot وينبّه الفريق في Slack',
        shopify:'سلة متروكة أو طلب جديد ← متابعة بالذكاء الاصطناعي ومزامنة الـ CRM',
        salla:'سلة متروكة أو طلب جديد ← متابعة بالذكاء الاصطناعي ومزامنة الـ CRM',
        gmail:'بريد عميل جديد ← الذكاء الاصطناعي يسجله في HubSpot ويجهّز الرد التالي',
        forms:'إرسال النموذج ← الذكاء الاصطناعي يؤهل العميل، يسجله في الجدول، ويحدّث HubSpot',
        grain:'انتهاء مكالمة Grain ← الذكاء الاصطناعي يكتب الملاحظات في Notion وHubSpot ثم يشغّل سيناريو Make',
        clay:'وصول بيانات Clay ← الذكاء الاصطناعي يحدّث الجدول ويطلق سيناريو Make التالي'
      };
      var arRight={
        hubspot:'HubSpot يبقى سجل النظام ← الذكاء الاصطناعي يزامن الصفقة وجهة الاتصال والخطوة التالية من الحدث',
        make:'Make يشغّل السيناريو ← الذكاء الاصطناعي يحوّل الحدث إلى الإجراء التالي في الـ CRM والبريد',
        zapier:'Zapier يلتقط الحدث ← الذكاء الاصطناعي يوجهه إلى المتابعة المناسبة',
        slack:'Slack يستقبل التنبيه ← الذكاء الاصطناعي ينشر النتيجة فور وقوع الحدث',
        outlook:'Outlook يحمل الرسالة ← الذكاء الاصطناعي يصيغها من الحدث ويبقي المحادثة جاهزة',
        notion:'Notion يحتفظ بالملخص ← الذكاء الاصطناعي يحفظ ملاحظات المكالمة أو النموذج في الصفحة الصحيحة',
        sheets:'Google Sheets يسجل الصف ← الذكاء الاصطناعي يكتب بيانات العميل أو الطلب تلقائياً',
        gcal:'Google Calendar يحفظ الموعد ← الذكاء الاصطناعي يثبت الحجز ويرتب التذكيرات'
      };
      var arAi={
        claude:'Claude يقرأ المحادثة أو المكالمة ← الذكاء الاصطناعي يحدّث HubSpot ويحفظ الملاحظة وينبّه Slack',
        chatgpt:'ChatGPT يكتب المتابعة ← الذكاء الاصطناعي يرسل البريد ويزامن سجل الـ CRM',
        gemini:'Gemini ينظّم البيانات ← الذكاء الاصطناعي يكتب الجدول والتقويم وصفحة Notion',
        grok:'Grok يراقب الحدث ← الذكاء الاصطناعي ينبّه Slack ويسلّم الخطوة التالية إلى Zapier'
      };
      Object.keys(arLeft).forEach(function(k){if(LEFT[k])LEFT[k].payoff=arLeft[k]});
      Object.keys(arRight).forEach(function(k){RIGHT_PAY[k]=arRight[k]});
      Object.keys(arAi).forEach(function(k){if(AI[k])AI[k].payoff=arAi[k]});
    }
    function paintPayoff(s){
      if(!payoffText)return;
      if(!ar){payoffText.textContent=s;return}
      var brands=['Google Calendar','Google Sheets','ChatGPT','Calendly','HubSpot','Shopify','Gemini','Claude','Stripe','Zapier','Notion','Gmail','Outlook','Slack','Grain','Clay','Make','Grok','CRM'];
      var html=String(s).replace(/[&<>]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]});
      brands.forEach(function(b){
        html=html.replace(new RegExp('(?<![A-Za-z0-9])'+b.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![A-Za-z0-9])','g'),'<span dir="ltr" class="ltr">'+b+'</span>');
      });
      payoffText.innerHTML=html;
    }
    var tiles=Array.prototype.slice.call(stage.querySelectorAll('.c-tile'));
    var beams=Array.prototype.slice.call(document.querySelectorAll('#c-stage .c-beam'));
    var locked=null;

    function resolve(id){
      if(!id)return null;
      if(LEFT[id]){
        var extra=LEFT[id].also||[];
        return {side:'left',lefts:[id].concat(extra),rights:LEFT[id].rights.slice(),payoff:LEFT[id].payoff};
      }
      if(RIGHT[id])return {side:'right',lefts:RIGHT[id].lefts.slice(),rights:[id],payoff:RIGHT_PAY[id]||DEFAULT};
      if(AI[id])return {side:'core',lefts:AI[id].lefts.slice(),rights:AI[id].rights.slice(),payoff:AI[id].payoff};
      return null;
    }
    function has(list,id){return list.indexOf(id)>=0}
    function apply(id){
      var info=resolve(id);
      stage.classList.toggle('has-focus',!!info);
      if(bar)bar.classList.toggle('is-on',!!info);
      paintPayoff(info?info.payoff:DEFAULT);
      tiles.forEach(function(btn){
        var bid=btn.getAttribute('data-id');
        var side=btn.getAttribute('data-side');
        var lit=false;
        if(info){
          if(bid===id)lit=true;
          else if(side==='left'&&has(info.lefts,bid))lit=true;
          else if(side==='right'&&has(info.rights,bid))lit=true;
          else if(side==='core'&&info.side!=='core')lit=true;
        }
        btn.classList.toggle('lit',lit);
        btn.classList.toggle('dim',!!info&&!lit);
        btn.classList.toggle('is-source',!!info&&bid===id);
        btn.setAttribute('aria-pressed',locked===bid?'true':'false');
      });
      beams.forEach(function(el){
        var bid=el.getAttribute('data-id');
        var side=el.getAttribute('data-side');
        var hot=false;
        if(info){
          if(side==='left'&&has(info.lefts,bid))hot=true;
          if(side==='right'&&has(info.rights,bid))hot=true;
        }
        el.classList.toggle('hot',hot);
      });
    }
    function showTip(btn){
      if(!tip)return;
      var label=btn.getAttribute('data-label');
      if(!label)return;
      tip.textContent=label;
      tip.hidden=false;
      var r=btn.getBoundingClientRect();
      var above=r.top>42;
      tip.classList.toggle('is-below',!above);
      tip.style.left=(r.left+r.width/2)+'px';
      tip.style.top=(above?r.top-8:r.bottom+8)+'px';
    }
    function hideTip(){if(tip)tip.hidden=true}
    tiles.forEach(function(btn){
      var id=btn.getAttribute('data-id');
      btn.addEventListener('pointerenter',function(){apply(id);showTip(btn)});
      btn.addEventListener('pointerleave',function(){hideTip();apply(locked)});
      btn.addEventListener('focus',function(){apply(id);showTip(btn)});
      btn.addEventListener('blur',function(){hideTip();apply(locked)});
      btn.addEventListener('click',function(){
        locked=locked===id?null:id;
        if(resetBtn)resetBtn.hidden=!locked;
        apply(locked||id);
      });
    });
    if(resetBtn){
      resetBtn.addEventListener('click',function(){
        locked=null;
        resetBtn.hidden=true;
        hideTip();
        apply(null);
      });
    }
    window.addEventListener('scroll',hideTip,{passive:true});
    apply(null);
  })();

  // FAQs: one open at a time. Height/opacity run on a CSS transition.
  (function(){
    var items=document.querySelectorAll('.faq details');
    if(!items.length)return;
    function bodyOf(d){return d.querySelector('.faq-a')}
    function onEnd(body, id, fn){
      function handler(ev){
        if(ev.propertyName!=='height'||ev.target!==body)return;
        if(body._faq!==id)return;
        body.removeEventListener('transitionend', handler);
        fn();
      }
      body.addEventListener('transitionend', handler);
    }
    function expand(d){
      var body=bodyOf(d);
      if(!body)return;
      var id=++body._seq||(body._seq=1);
      body._faq=id;
      d.open=true;
      d.classList.add('is-open');
      var from=body.getBoundingClientRect().height;
      body.style.height='auto';
      var end=body.getBoundingClientRect().height;
      body.style.height=from+'px';
      body.style.opacity='0';
      void body.offsetWidth;
      onEnd(body, id, function(){
        if(!d.classList.contains('is-open'))return;
        body.style.height='auto';
      });
      body.style.height=end+'px';
      body.style.opacity='1';
    }
    function collapse(d){
      var body=bodyOf(d);
      if(!body)return;
      var id=++body._seq||(body._seq=1);
      body._faq=id;
      d.classList.remove('is-open');
      var from=body.getBoundingClientRect().height;
      body.style.height=from+'px';
      body.style.opacity=from?'1':'0';
      void body.offsetWidth;
      onEnd(body, id, function(){
        if(d.classList.contains('is-open'))return;
        d.open=false;
        body.style.height='';
        body.style.opacity='';
      });
      body.style.height='0px';
      body.style.opacity='0';
    }
    items.forEach(function(d){
      var summary=d.querySelector('summary');
      if(!summary)return;
      if(d.open)d.classList.add('is-open');
      summary.addEventListener('click',function(e){
        e.preventDefault();
        var opening=!d.classList.contains('is-open');
        if(opening){
          items.forEach(function(o){if(o!==d&&o.classList.contains('is-open'))collapse(o)});
          expand(d);
        }else{
          collapse(d);
        }
      });
    });
  })();

