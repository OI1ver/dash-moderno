(() => {
  'use strict';
  if (document.getElementById('volute-figma-skin')) return;
  const ASSETS = __ASSETS__;
  const STYLE = __STYLE__;
  const root = document.documentElement;
  const style = document.createElement('style');
  style.id = 'volute-figma-skin';
  style.textContent = STYLE + `\n.vs-enabled {--vs-wordmark:url("${ASSETS.wordmark}");--vs-watermark:url("${ASSETS.watermark}");--vs-moderator:url("${ASSETS.moderator}")}`;
  style.textContent += `\n.vs-enabled {--vs-im-tail-in:url("${ASSETS.messaging.imgMessageTail}");--vs-im-tail-out:url("${ASSETS.messaging.imgMessageTail1}")}`;
  document.head.append(style);
  let enabled = true;
  const mark = (el, cls) => { if (el && !el.classList.contains(cls)) el.classList.add(cls); return el; };
  const messageStates = new WeakMap();
  const openedReplyButtons = new WeakSet();
  const sizedReplyEditors = new WeakSet();
  function setAttr(el, name, value) { if (el.getAttribute(name) !== String(value)) el.setAttribute(name, String(value)); }
  function messageIcon(name) {
    const image = document.createElement('img');
    image.src = ASSETS.messaging[name]; image.alt = ''; image.width = 24; image.height = 24;
    image.setAttribute('aria-hidden', 'true'); return image;
  }
  function messageButton(label, icon, action) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'vs-im-glass vs-im-icon';
    b.setAttribute('aria-label', label); b.title = label; b.append(messageIcon(icon)); b.addEventListener('click', action); return b;
  }
  function updateSlaRing(main, head) {
    const avatar = head.querySelector('.vs-im-avatar');
    let wrap = head.querySelector('.vs-im-avatar-sla');
    if (!wrap) {
      wrap = document.createElement('button'); wrap.type='button'; wrap.className = 'vs-im-avatar-sla';
      avatar.before(wrap); wrap.append(avatar);
      const ns='http://www.w3.org/2000/svg';
      const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 68 68');svg.setAttribute('aria-hidden','true');svg.classList.add('vs-im-sla-ring');
      for(const kind of ['track','value']){const circle=document.createElementNS(ns,'circle');circle.setAttribute('cx','34');circle.setAttribute('cy','34');circle.setAttribute('r','30');circle.setAttribute('pathLength','100');circle.setAttribute('transform','rotate(126 34 34)');circle.classList.add('vs-im-sla-'+kind);svg.append(circle);}
      const tooltip=document.createElement('span');tooltip.className='vs-im-sla-tooltip';tooltip.id='vs-im-sla-tooltip';tooltip.setAttribute('role','group');
      wrap.append(svg);head.lastElementChild.before(tooltip);setAttr(wrap,'aria-controls',tooltip.id);
    }
    const sla=main.querySelector('[aria-label="Service levels"]');
    const meters=[...(sla?.querySelectorAll('[role="meter"],[role="progressbar"],progress,meter')||[])];
    const normal=s=>(s||'').replace(/\s+/g,' ').trim();
    const details=meters.map(m=>normal(m.getAttribute('aria-valuetext')) || normal(m.parentElement.textContent) || normal(m.getAttribute('aria-label')));
    if(!details.length && sla?.textContent.trim()) details.push(normal(sla.textContent));
    const headText=normal(main.querySelector('.vs-ticket-view-head')?.textContent);
    const inactive=/SLA Inactive|SLAs? (?:are )?waived|SLA paused/i.test(headText+' '+normal(sla?.textContent));
    const active=meters.find(m=>! /\bmet\b|paused|inactive|waived/i.test(m.getAttribute('aria-valuetext')||m.parentElement.textContent)) || meters[0];
    let fraction=null;
    if(active){const now=Number(active.getAttribute('aria-valuenow')??active.value),min=Number(active.getAttribute('aria-valuemin')??0),max=Number(active.getAttribute('aria-valuemax')??(active.tagName==='PROGRESS'?active.max:100));if(Number.isFinite(now)&&max>min)fraction=Math.min(1,Math.max(0,(now-min)/(max-min)));}
    const current=normal(active?.getAttribute('aria-valuetext')||active?.parentElement.textContent);
    const status=inactive?'paused':/breach|overdue|missed/i.test(current)?'breached':/\bmet\b/i.test(current)?'met':fraction!==null&&fraction>=.75?'warning':fraction!==null?'running':'unavailable';
    setAttr(wrap,'data-sla-status',status);
    const value=wrap.querySelector('.vs-im-sla-value');setAttr(value,'stroke-dasharray',`${fraction===null?0:(fraction*80).toFixed(3)} 100`);
    setAttr(wrap.querySelector('.vs-im-sla-track'),'stroke-dasharray','80 100');
    const lines=['SLA compliance',...details];if(inactive)lines.push('SLA clock is inactive or paused for the current ticket status.');if(!details.length)lines.push('No SLA details are available for this ticket.');
    const tooltip=head.querySelector('.vs-im-sla-tooltip');
    const signature=JSON.stringify({details,inactive,status});
    if (tooltip.dataset.content !== signature) {
      tooltip.dataset.content=signature;tooltip.replaceChildren();
      const part=(cls,text)=>{const node=document.createElement('span');node.className=cls;node.textContent=text;return node;};
      const heading=part('vs-sla-pop-heading','');
      const labels={paused:'Clock paused',met:'Target met',warning:'Approaching limit',breached:'Target missed',running:'In progress',unavailable:'Unavailable'};
      heading.append(part('vs-sla-pop-title','SLA compliance'),part('vs-sla-pop-status',labels[status]));tooltip.append(heading);
      details.forEach((detail,index)=>{
        const card=part('vs-sla-pop-section','');
        const split=detail.split(/\s*Warnings:\s*/i);const result=split[0].trim().replace(/\.$/,'');
        const met=result.match(/^(.*?)\s+met at\s+(.+)$/i);
        if(met){card.append(part('vs-sla-pop-label',met[1]),part('vs-sla-pop-result','Target met'),part('vs-sla-pop-time',met[2]));}
        else {const label=normal(meters[index]?.getAttribute('aria-label')).replace(/ SLA$/i,'');if(label)card.append(part('vs-sla-pop-label',label));card.append(part('vs-sla-pop-description',result));}
        if(split[1]){
          const warnings=part('vs-sla-pop-warnings','');warnings.append(part('vs-sla-pop-label','Warning thresholds'));
          for(const warning of split.slice(1).join('Warnings: ').split(';')){
            const clean=warning.trim().replace(/\.$/,'');if(!clean)continue;const match=clean.match(/^(\d+%)\s+(.+)$/);
            const row=part('vs-sla-pop-warning','');if(match)row.append(part('vs-sla-pop-threshold',match[1]),part('vs-sla-pop-warning-value',match[2]));else row.append(part('vs-sla-pop-description',clean));warnings.append(row);
          }card.append(warnings);
        }tooltip.append(card);
      });
      if(!details.length)tooltip.append(part('vs-sla-pop-muted','No SLA details are available for this ticket.'));
    }
    setAttr(wrap,'aria-label',lines.join('. '));
  }

  const reportedProfiles = new Map();
  function robloxPublicJson(url, data) {
    if (typeof GM_xmlhttpRequest === 'function') return new Promise((resolve,reject) => {
      GM_xmlhttpRequest({method:data?'POST':'GET',url,anonymous:true,timeout:12000,
        headers:data?{'Content-Type':'application/json'}:{},data:data?JSON.stringify(data):undefined,
        onload:r=>{try{if(r.status<200||r.status>=300)throw Error('Profile unavailable');resolve(JSON.parse(r.responseText));}catch(e){reject(e);}},onerror:reject,ontimeout:reject});
    });
    return fetch(url,{method:data?'POST':'GET',credentials:'omit',signal:AbortSignal.timeout(12000),...(data?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})}).then(r=>{if(!r.ok)throw Error('Profile unavailable');return r.json();});
  }
  function loadReportedProfile(username) {
    const key=username.toLowerCase();if(reportedProfiles.has(key))return reportedProfiles.get(key);
    const entry={name:username};reportedProfiles.set(key,entry);
    robloxPublicJson('https://users.roblox.com/v1/usernames/users',{usernames:[username],excludeBannedUsers:false})
      .then(result=>{const u=result.data?.find(u=>(u.requestedUsername||u.name||'').toLowerCase()===key);if(!u||!Number.isSafeInteger(u.id)||u.id<=0)throw Error('Account not found');entry.id=u.id;entry.name=u.name; schedule();return robloxPublicJson('https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds='+u.id+'&size=150x150&format=Png&isCircular=false');})
      .then(result=>{const url=result.data?.[0]?.imageUrl;if(url&&/^https:\/\/[^/]*rbxcdn\.com\//i.test(url))entry.avatar=url; schedule();})
      .catch(()=>{entry.unavailable=true;schedule();});return entry;
  }
  function reportFlag(){
      const relation=document.createElement('span');relation.className='vs-im-report-relation';relation.setAttribute('aria-label','Reports');relation.title='Reports';
      relation.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4m0 0c5-4 9 4 14 0v10c-5 4-9-4-14 0"/></svg>';
    return relation;
  }
  function applyReportStatus(panel,badge){
    const status=badge?.textContent.trim();
    if(status){
      setAttr(panel,'data-report-status',status);
      const color=badge.style.color || getComputedStyle(badge).color;
      if(panel.style.getPropertyValue('--review-status')!==color)panel.style.setProperty('--review-status',color);
    }else panel.removeAttribute('data-report-status');

  }
  function updateReviewStatus(review){
    const info=review.querySelector('.vs-report-identity > div');
    const badge=info?.querySelector(':scope > div:first-child > span:nth-child(2)');
    applyReportStatus(review,badge);
    const handler=info?.querySelector(':scope > div:nth-child(n+3):has(> span[role=presentation]:first-child)');
    const name=handler?.textContent.trim().replace(/^@/,'');
    const profile=name && /^[a-z0-9_]{3,20}$/i.test(name) && !/^(unassigned|unclaimed|none)$/i.test(name)
      ? loadReportedProfile(name) : null;
    const old=review.querySelector('.vs-handler-avatar');
    if(old && (old.parentElement!==handler || old.getAttribute('src')!==profile?.avatar))old.remove();
    if(profile?.avatar && !handler.querySelector('.vs-handler-avatar')){
      const img=document.createElement('img');
      img.className='vs-handler-avatar';img.alt='';img.referrerPolicy='no-referrer';
      img.onload=()=>img.classList.add('vs-loaded');
      img.src=profile.avatar;handler.append(img);
    }
  }

  function updateReviewPortraits(review){
    const identity=review.querySelector('.vs-report-identity');
    if(!identity)return;
    const link=identity.querySelector(':scope > div a[href^="/lookup/"]');
    const reporter=review.querySelector('.vs-report-statement > div:nth-child(2) > div:first-child > strong')?.textContent.trim();
    const player=link?.textContent.trim();
    let pair=identity.querySelector('.vs-review-pair');
    if(!reporter || !player){pair?.remove();return;}
    const names=[reporter,player];
    const key=JSON.stringify(names);
    if(pair?.dataset.people!==key){
      pair?.remove();
      pair=document.createElement('span');
      pair.className='vs-review-pair';
      pair.dataset.people=key;
      names.forEach((name,i)=>{
        if(i)pair.append(reportFlag());
        const person=document.createElement('a');
        person.className='vs-review-person';
        person.innerHTML='<span class="vs-review-face"><span></span></span><span class="vs-review-name"><strong></strong></span><small></small>';
        person.querySelector('.vs-review-face span').textContent=name.slice(0,2).toUpperCase();
        person.querySelector('strong').textContent=name;
        person.querySelector('small').textContent=i?'Reported player':'Reporter';
        pair.append(person);
      });
      identity.append(pair);
    }
    [pair.firstElementChild,pair.lastElementChild].forEach((person,i)=>{
      const profile=/^[a-z0-9_]{3,20}$/i.test(names[i])?loadReportedProfile(names[i]):null;
      const face=person.firstElementChild;
      if(profile?.avatar && !face.querySelector('img')){
        const img=document.createElement('img');img.alt='';img.referrerPolicy='no-referrer';
        img.onerror=()=>{img.hidden=true;};
        img.src=profile.avatar;face.append(img);
      }
      if(i)setAttr(person,'href',link.getAttribute('href'));
      else if(profile?.id){
        setAttr(person,'href','https://www.roblox.com/users/'+profile.id+'/profile');
        person.target='_blank';person.rel='noopener noreferrer';
      }
    });
  }

  function updateReportProfiles(main, inspector, head, state) {
    // Requester history can contain unrelated Community Report entries.
    const breadcrumb=main.querySelector('nav[aria-label="Breadcrumb"]');
    const ref=breadcrumb?.textContent.trim().match(/((?:report|support)-\d+)$/i)?.[1]?.toLowerCase();
    const report=ref?.startsWith('report-');
    if(state.reportRef!==ref){state.reportRef=ref;state.reportedUsernames=[];}
    const fields=[...inspector.querySelectorAll('section')].find(s=>/^Fields$/i.test(s.querySelector('h3')?.textContent.trim()||''));
    const field=fields&&[...fields.children].find(n=>/^Roblox Username\b/i.test(n.textContent.trim()));
    const username=field?.querySelector('input')?.value.trim();
    if(report && username!==undefined)state.reportedUsernames=[...new Set(username.split(/\s+(?:and|&|et)\s+|[,;\n]+/i).map(n=>n.trim().replace(/^@/, '')).filter(n=>/^[A-Za-z0-9_]{3,20}$/.test(n)))].slice(0,6);
    let pair=head.querySelector('.vs-im-report-pair');
    if(!report || !state.reportedUsernames?.length){if(pair)pair.replaceWith(pair.querySelector('.vs-im-person:not(.vs-im-reported)'));head.classList.remove('vs-im-report-header');return;}
    if(!pair){pair=document.createElement('div');pair.className='vs-im-report-pair';const requester=head.querySelector('.vs-im-person');requester.before(pair);pair.append(requester);
      const relation=reportFlag();
      const target=document.createElement('a');target.className='vs-im-person vs-im-reported';
      const portrait=document.createElement('span');portrait.className='vs-im-reported-portrait';const image=document.createElement('img');image.className='vs-im-reported-avatar';image.alt='';image.hidden=true;const fallback=document.createElement('span');fallback.className='vs-im-reported-initials';portrait.append(image,fallback);
      const name=document.createElement('span');name.className='vs-im-glass vs-im-name';const label=document.createElement('span');label.className='vs-im-reported-name';name.append(label,messageIcon('imgRequesterDisclosure'));target.append(portrait,name);pair.append(relation,target);
    }
    head.classList.add('vs-im-report-header');
    const names=state.reportedUsernames;
    let targets=pair.querySelector('.vs-im-reported-group');
    if(!targets){targets=document.createElement('div');targets.className='vs-im-reported-group';const first=pair.querySelector('.vs-im-reported');first.before(targets);targets.append(first);}
    const key=names.join('|');
    if(targets.dataset.names!==key){const template=targets.firstElementChild.cloneNode(true);targets.replaceChildren();for(const name of names){const item=template.cloneNode(true);item.dataset.username=name;targets.append(item);}targets.dataset.names=key;}
    pair.classList.toggle('vs-im-multiple-reported',names.length>1);
    for(const target of targets.children){const name=target.dataset.username;const profile=loadReportedProfile(name);const label=profile?.name||name;
    const text=target.querySelector('.vs-im-reported-name');if(text.textContent!==label)text.textContent=label;
    setAttr(target,'aria-label','Reported player: '+label);const image=target.querySelector('img.vs-im-reported-avatar');
    if(profile?.avatar&&image.getAttribute('src')!==profile.avatar)image.src=profile.avatar;image.hidden=!profile?.avatar;
    const fallback=target.querySelector('.vs-im-reported-initials');const initial=name.slice(0,2).toUpperCase();if(fallback.textContent!==initial)fallback.textContent=initial;fallback.hidden=!!profile?.avatar;
    if(profile?.id){const href='https://www.roblox.com/users/'+profile.id+'/profile';if(target.getAttribute('href')!==href)target.href=href;target.removeAttribute('aria-disabled');}
    else {target.removeAttribute('href');setAttr(target,'aria-disabled','true');}
    }
  }

  const ticketActionPaths={
    actions:'<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    filters:'<path d="M3 5h18l-7 8v5l-4 2v-7Z"/>',
    assign:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a6 6 0 0 1 12 0v2m2-8 2 2 4-4"/>',
    priority:'<path d="M5 21V4m0 0c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',
    escalate:'<path d="m7 10 5-5 5 5M12 5v14M5 21h14"/>',
    close:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
  };
  function ticketActionIcon(kind){const span=document.createElement('span');span.className='vs-im-action-glyph';span.setAttribute('aria-hidden','true');span.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+ticketActionPaths[kind]+'</svg>';return span;}
  function updateTicketActions(main,inspector,head,state){
    let group=head.querySelector('.vs-im-action-launcher');
    if(!group){
      group=document.createElement('div');group.className='vs-im-action-launcher';head.prepend(group);
      const trigger=document.createElement('button');trigger.type='button';trigger.className='vs-im-glass vs-im-icon vs-im-action-trigger';trigger.title='Ticket actions';trigger.setAttribute('aria-label','Ticket actions');trigger.append(ticketActionIcon('actions'));
      const fan=document.createElement('div');fan.className='vs-im-action-fan';fan.setAttribute('role','group');fan.setAttribute('aria-label','Ticket actions');
      const pop=document.createElement('div');pop.className='vs-im-action-popover';pop.hidden=true;
      trigger.onclick=()=>{state.actionsOpen=!state.actionsOpen;state.actionMenu=null;schedule();};
      for(const [kind,label] of [['assign','Assign to me'],['priority','Set priority'],['escalate','Escalate'],['filters','Filters'],['close','Close ticket']]){const b=document.createElement('button');b.type='button';b.className='vs-im-glass vs-im-icon';b.dataset.action=kind;b.setAttribute('aria-label',label);b.title=label;b.append(ticketActionIcon(kind));b.onclick=()=>{state.actionMenu=state.actionMenu===kind?null:kind;if(kind==='filters'){schedule();return;}const tab=[...inspector.querySelectorAll('[role=tab]')].find(t=>/^Details$/i.test(t.textContent.trim()));if(tab?.getAttribute('aria-selected')!=='true')tab?.click();schedule();};fan.append(b);}
      group.append(trigger,fan,pop);group._vsClose=()=>{state.actionsOpen=false;state.actionMenu=null;schedule();};
      group.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();group._vsClose();trigger.focus();}if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)&&pop.contains(e.target)){const items=[...pop.querySelectorAll('button:not(:disabled)')];if(!items.length)return;e.preventDefault();const at=items.indexOf(document.activeElement);items[e.key==='Home'?0:e.key==='End'?items.length-1:(at+(e.key==='ArrowUp'?-1:1)+items.length)%items.length].focus();}};
    }
    const trigger=group.querySelector('.vs-im-action-trigger'),fan=group.querySelector('.vs-im-action-fan'),pop=group.querySelector('.vs-im-action-popover');
    setAttr(trigger,'aria-expanded',!!state.actionsOpen);group.classList.toggle('vs-im-actions-expanded',!!state.actionsOpen);fan.inert=!state.actionsOpen;setAttr(fan,'aria-hidden',!state.actionsOpen);
    const nativeButtons=[...inspector.querySelectorAll('button')];const find=re=>nativeButtons.find(b=>re.test(b.textContent.trim())&&!b.disabled);
    const self=find(/^(Assign to me|Take|Claim)$/i),change=find(/^Change$/i),close=find(/^Close$/i),escalate=find(/^Escalate$/i);
    const priority=inspector.querySelector('select[aria-label="Priority"]'),team=inspector.querySelector('select[aria-label="Team"]');
    const onDetails=[...inspector.querySelectorAll('[role=tab]')].some(t=>/^Details$/i.test(t.textContent.trim())&&t.getAttribute('aria-selected')==='true');
    if(priority){const value=priority.selectedOptions[0]?.textContent.trim().toLowerCase()||'none';state.actionPriority=/triage/.test(value)?'triage':/urgent/.test(value)?'urgent':/high/.test(value)?'high':/medium/.test(value)?'medium':/low/.test(value)?'low':'none';}
    const mine=document.querySelector('.vs-profile > span > span')?.textContent.trim();
    const assignee=[...inspector.querySelectorAll('div')].find(n=>n.firstElementChild?.textContent.trim()==='Assignee');
    if(assignee&&mine)state.assignedToMe=[...assignee.querySelectorAll('span,a')].some(n=>n.childElementCount===0&&n.textContent.trim()===mine);
    for(const b of fan.children){
      const key=b.dataset.action;const label=key==='assign'?(state.assignedToMe?'Assigned':'Assign to me'):key==='priority'?'Priority':key==='escalate'?'Escalate':key==='filters'?'Filters':'Close';
      setAttr(b,'data-tooltip',label);setAttr(b,'aria-label',label);b.removeAttribute('title');
      if(key==='priority'){
        const level=state.actionPriority||'none';setAttr(b,'data-priority',level);
        if(b.dataset.signal!==level){b.dataset.signal=level;const glyph=document.createElement('span');glyph.className='vs-im-action-glyph';glyph.setAttribute('aria-hidden','true');
          const strength={low:1,medium:2,high:3,urgent:4}[level]||0;
          const bars=[4,9,14,19].map((height,i)=>'<rect x="'+(2+i*6)+'" y="'+(22-height)+'" width="3" height="'+height+'" rx=".6" opacity="'+(i<strength?1:.22)+'"/>').join('');
          glyph.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">'+(level==='triage'?'<path d="M10.5 2h3v6.5l5.6-3.2 1.5 2.6L15 11.2l5.6 3.3-1.5 2.6-5.6-3.2V21h-3v-7.1l-5.6 3.2-1.5-2.6L9 11.2 3.4 7.9l1.5-2.6 5.6 3.2Z"/>':bars)+'</svg>';b.replaceChildren(glyph);
        }
      }
    }

    const filters=[...head.parentElement.querySelectorAll('.vs-message-filters button[aria-pressed]')];
    if(!filters.length && state.actionMenu==='filters')state.actionMenu=null;
    for(const b of fan.children){
      const kind=b.dataset.action;
      if(kind==='filters'){
        b.hidden=!filters.length;
        b.classList.toggle('vs-filtered',filters.some(f=>f.getAttribute('aria-pressed')==='false'));
      }else{
        const available=kind==='assign'?!!(self||change):kind==='priority'?!!priority&&!priority.disabled:kind==='escalate'?!!escalate||!!team&&!team.disabled:!!close;
        b.disabled=onDetails&&!available || kind==='assign'&&!!state.assignedToMe;
      }
      setAttr(b,'aria-expanded',state.actionMenu===kind);
    }
    const kind=state.actionsOpen?state.actionMenu:null;pop.hidden=!kind;if(!kind){pop.dataset.signature='';return;}
    if(kind==='filters'){
      // Keep focus in the menu when the native buttons change or remount.
      if(pop.dataset.signature!=='filters' || pop.childElementCount!==filters.length+1){
        pop.dataset.signature='filters';
        pop.setAttribute('role','menu');setAttr(pop,'aria-label','Conversation filters');
        const title=document.createElement('div');title.className='vs-im-action-menu-title';
        title.textContent='Show in conversation';pop.replaceChildren(title);
        for(const filter of filters){
          const row=document.createElement('button');row.type='button';
          row.className='vs-im-action-menu-item';row.setAttribute('role','menuitemcheckbox');
          pop.append(row);
        }
      }
      filters.forEach((filter,index)=>{
        const row=pop.children[index+1];
        put(row,filter.textContent.trim()||filter.getAttribute('aria-label')||'');
        setAttr(row,'aria-checked',filter.getAttribute('aria-pressed'));
        row.disabled=filter.disabled||filter.getAttribute('aria-disabled')==='true';
        row.onclick=()=>{if(filter.isConnected)filter.click();};
      });
      return;
    }
    const select=kind==='priority'?priority:kind==='escalate'&&!escalate?team:null;
    const sig=JSON.stringify([kind,onDetails,select?[...select.options].map(o=>[o.value,o.text,o.disabled,o.selected]):null,!!self,!!change,!!close,!!escalate]);if(pop.dataset.signature===sig)return;pop.dataset.signature=sig;pop.replaceChildren();
    const title=document.createElement('div');title.className='vs-im-action-menu-title';title.textContent={assign:'Assign to me',priority:'Set priority',escalate:'Escalate to team',close:'Close ticket'}[kind];pop.append(title);pop.setAttribute('role','menu');pop.setAttribute('aria-label',title.textContent);
    const done=()=>{state.actionMenu=null;schedule();};const item=(label,fn,disabled=false)=>{const b=document.createElement('button');b.type='button';b.className='vs-im-action-menu-item';b.textContent=label;b.setAttribute('role','menuitem');b.disabled=disabled;b.onclick=fn;pop.append(b);return b;};
    if(!onDetails){item('Loading ticket actions…',()=>{},true);return;}
    if(select){for(const option of select.options){const b=item(option.text,()=>{if(!select.isConnected||select.disabled)return;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,option.value);select.dispatchEvent(new Event('change',{bubbles:true}));done();},option.disabled||select.disabled);b.setAttribute('role','menuitemradio');setAttr(b,'aria-checked',option.selected);}}
    else if(kind==='assign')item(self?'Assign this ticket to me':'Choose my staff account…',()=>{done();if(self)self.click();else {
      change?.click();
      const own=document.querySelector('.vs-profile > span > span')?.textContent.trim();
      if(own){let attempts=0;const prefill=()=>{const input=document.querySelector('#as-person');if(input?.getClientRects().length){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,own);input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();}else if(++attempts<20)requestAnimationFrame(prefill);};requestAnimationFrame(prefill);}
    }},!self&&!change);
    else if(kind==='escalate')item('Escalate ticket…',()=>{done();escalate?.click();},!escalate);
    else if(kind==='close'){
      const hint=document.createElement('div');
      hint.className='vs-im-action-menu-hint';
      hint.textContent='Add an optional reason and confirm in Details.';
      pop.append(hint);
      item('Close ticket',()=>{
        state.details=true;
        group._vsClose();
        // Show the native dialog's host before it mounts and tries to focus.
        main.classList.add('vs-im-details-open');
        const opener=[...inspector.querySelectorAll('button')].find(b=>
          /^Close$/i.test(b.textContent.trim()) && !b.closest('dialog,[role=dialog],[role=alertdialog]'));
        if(opener?.isConnected && !opener.disabled && opener.getAttribute('aria-disabled')!=='true')opener.click();
      },!close).classList.add('vs-im-action-danger');
    }
  }
  document.addEventListener('pointerdown',e=>{for(const g of document.querySelectorAll('.vs-im-actions-expanded'))if(!g.contains(e.target))g._vsClose?.();});

  function updateComposerAdditions(reply,actions,state){
    function restoreSender(){
      const previous=state.pendingSender;
      if(!previous)return;
      state.pendingSender=null;
      const sender=reply.querySelector('select[aria-label="Send as"]');
      if(sender?.value==='PERSONA'){
        sender.value=previous.value;
        sender.dispatchEvent(new Event('change',{bubbles:true}));
      }
    }
    let group=actions.querySelector('.vs-im-additions');
    if(!group){
      group=document.createElement('div');group.className='vs-im-additions';actions.prepend(group);
      const trigger=messageButton('Composer options','imgPlusIconOpticalCentre',()=>{state.additionsOpen=!state.additionsOpen;state.additionsMenu=null;schedule();});trigger.classList.add('vs-im-additions-trigger');
      const fan=document.createElement('div');fan.className='vs-im-additions-fan';fan.setAttribute('role','group');fan.setAttribute('aria-label','Composer options');
      const popup=document.createElement('div');popup.className='vs-im-action-popover vs-im-additions-popover';popup.hidden=true;
      const paths={upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',macro:'<path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z"/>',persona:'<path d="M3 8c4 2 14 2 18 0v6a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7V8Zm4 5h2m6 0h2m-8 4c2 1 4 1 6 0"/>'};
      for(const [kind,label] of [['upload','Upload File'],['macro','Insert Macro'],['persona','Add Persona']]){
        const b=document.createElement('button');b.type='button';b.className='vs-im-glass vs-im-icon';b.dataset.addition=kind;b.dataset.tooltip=label;b.setAttribute('aria-label',label);b.setAttribute('aria-haspopup',kind==='upload'?'dialog':'menu');const icon=document.createElement('span');icon.className='vs-im-action-glyph';icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[kind]+'</svg>';b.append(icon);
        b.onclick=()=>{state.composeOpen=true;if(kind==='upload'){reply.querySelector('input[type=file]')?.click();state.additionsOpen=false;state.additionsMenu=null;}else state.additionsMenu=state.additionsMenu===kind?null:kind;schedule();};fan.append(b);
      }
      group.append(trigger,fan,popup);group._vsClose=()=>{restoreSender();state.additionsOpen=false;state.additionsMenu=null;schedule();};
      group.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();group._vsClose();trigger.focus();}else if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){const options=[...(popup.hidden?fan:popup).querySelectorAll('button:not(:disabled)')];if(!options.length)return;e.preventDefault();const index=options.indexOf(document.activeElement);options[e.key==='Home'?0:e.key==='End'?options.length-1:(index+(e.key==='ArrowUp'?-1:1)+options.length)%options.length].focus();}};
    }
    const trigger=group.querySelector('.vs-im-additions-trigger'),fan=group.querySelector('.vs-im-additions-fan'),popup=group.querySelector('.vs-im-additions-popover');
    group.classList.toggle('vs-im-additions-open',!!state.additionsOpen);setAttr(trigger,'aria-expanded',!!state.additionsOpen);fan.inert=!state.additionsOpen;setAttr(fan,'aria-hidden',!state.additionsOpen);
    const file=reply.querySelector('input[type=file]'),macro=reply.querySelector('select[aria-label="Insert a macro"]'),persona=reply.querySelector('select[aria-label="Send as"]');
    for(const b of fan.children){const kind=b.dataset.addition;b.disabled=kind==='upload'?!file||file.disabled:kind==='macro'?!macro||macro.disabled:!persona||persona.disabled;setAttr(b,'aria-expanded',state.additionsMenu===kind||(kind==='persona'&&state.additionsMenu==='persona-options'));}
    const kind=state.additionsOpen?state.additionsMenu:null;
    if(kind!=='persona-options') restoreSender();
    popup.hidden=!kind;if(!kind){popup.dataset.signature='';return;}
    const secondary=kind==='persona-options';
    const native=kind==='macro'?macro:secondary?reply.querySelector('select[aria-label="Persona"]'):persona;
    const sig=JSON.stringify([kind,native?.disabled,native?[...native.options].map(o=>[o.value,o.text,o.disabled,o.selected]):null]);if(popup.dataset.signature===sig)return;popup.dataset.signature=sig;popup.replaceChildren();
    if(secondary){const back=document.createElement('button');back.type='button';back.className='vs-im-action-menu-item';back.textContent='‹ Send as';back.setAttribute('role','menuitem');back.onclick=()=>{state.additionsMenu='persona';schedule();};popup.append(back);}
    const title=document.createElement('div');title.className='vs-im-action-menu-title';title.textContent=kind==='macro'?'Insert Macro':secondary?'Choose persona':'Send as';popup.append(title);popup.setAttribute('role','menu');popup.setAttribute('aria-label',title.textContent);
    let count=0;
    if(native)for(const option of native.options){if(!option.value)continue;count++;const b=document.createElement('button');b.type='button';b.className='vs-im-action-menu-item';b.textContent=option.text;b.disabled=native.disabled||option.disabled;b.setAttribute('role',kind==='macro'?'menuitem':'menuitemradio');if(kind!=='macro')setAttr(b,'aria-checked',option.selected);b.onclick=()=>{if(!native.isConnected||native.disabled)return;
      if(secondary)state.pendingSender=null;
      if(kind==='persona'&&option.value==='PERSONA'){
        state.additionsMenu='persona-options';state.additionsOpen=true;
        if(native.value==='PERSONA'){schedule();return;}
        state.pendingSender={value:native.value};
      }
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(native,option.value);native.dispatchEvent(new Event('change',{bubbles:true}));
      if(kind!=='persona'||option.value!=='PERSONA'){state.additionsMenu=null;state.additionsOpen=false;}schedule();};popup.append(b);}
    if(!count){const empty=document.createElement('div');empty.className='vs-im-action-menu-hint';empty.textContent=secondary&&!native?'Loading personas…':'No options available.';popup.append(empty);}

  }
  document.addEventListener('pointerdown',e=>{for(const g of document.querySelectorAll('.vs-im-additions-open'))if(!g.contains(e.target))g._vsClose?.();});

  // Keep the native editor mounted so minimising preserves drafts and mode.
  function updateComposePill(reply,wrapper,mode,state){
    const context=reply.querySelector('.vs-im-composer-context');
    let pill=reply.querySelector('.vs-compose-pill');
    if(!pill){
      pill=document.createElement('button');pill.type='button';pill.className='vs-compose-pill';
      pill.innerHTML='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-7M17 4l3 3M9 15l1-4 8-8a2.1 2.1 0 0 1 3 3l-8 8Z"/></svg>Compose';
      reply.append(pill);
      const fold=document.createElement('button');fold.type='button';
      fold.className='vs-im-glass vs-compose-fold';fold.title='Collapse composer';
      fold.setAttribute('aria-label',fold.title);
      fold.innerHTML='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3 6 5 5 5-5"/></svg>';
      context.append(fold);
      reply.addEventListener('keydown',e=>{
        if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!context.inert && !reply.querySelector('[aria-expanded=true]:not(.vs-compose-pill)')){
          e.preventDefault();e.stopPropagation();fold.click();
        }
      });
    }
    const fold=context.querySelector('.vs-compose-fold');
    const open=!!state.composeOpen || !enabled || !wrapper || wrapper===reply;
    reply.classList.toggle('vs-compose-closed',!open);
    if(wrapper && wrapper!==reply)wrapper.inert=!open;
    context.inert=mode.inert=!open;
    pill.inert=open;
    setAttr(pill,'aria-expanded',open);
    pill.onclick=()=>{
      state.composeOpen=true;
      updateComposePill(reply,wrapper,mode,state);
      const field=reply.querySelector('textarea:not([hidden])');
      (field || context.querySelector('.vs-im-preview-toggle')).focus({preventScroll:true});
      schedule();
    };
    fold.onclick=()=>{
      state.composeOpen=false;
      updateComposePill(reply,wrapper,mode,state);
      pill.focus({preventScroll:true});
      schedule();
    };
  }

  document.addEventListener('click',event=>{
    const button=event.target.closest('button[aria-label="Reply to this message"]');
    const pill=button?.closest('.vs-conversation')?.querySelector('.vs-compose-closed .vs-compose-pill');
    if(pill)pill.click();
  },true);

  function updateComposerContext(reply, state, internal) {
    let bar=reply.querySelector(':scope > .vs-im-composer-context');
    if(!bar){
      bar=document.createElement('div');bar.className='vs-im-composer-context';
      const identity=document.createElement('button');identity.type='button';identity.className='vs-im-glass vs-im-identity-chip';
      identity.onclick=()=>{state.additionsOpen=true;state.additionsMenu='persona';schedule();};
      const preview=document.createElement('button');preview.type='button';preview.className='vs-im-glass vs-im-preview-toggle';
      preview.onclick=()=>{const controls=reply.querySelector('[aria-label="Write or preview"]');const active=controls?.querySelector('[aria-pressed="true"]');const target=[...(controls?.querySelectorAll('button')||[])].find(b=>b!==active);target?.click();schedule();};
      bar.append(identity,preview);reply.prepend(bar);
    }
    const sendAs=reply.querySelector('select[aria-label="Send as"]'),persona=reply.querySelector('select[aria-label="Persona"]');
    const identity=bar.firstElementChild;identity.hidden=internal||!sendAs;identity.disabled=!!sendAs?.disabled;
    const name=sendAs?.value==='PERSONA'?(persona?.selectedOptions[0]?.text||'Choose persona'):'My username';
    const text='Replying as '+name;if(identity.textContent!==text)identity.textContent=text;
    setAttr(identity,'aria-label',text+' — change sender');
    const controls=reply.querySelector('[aria-label="Write or preview"]');const previewing=[...(controls?.querySelectorAll('button')||[])].some(b=>b.textContent.trim()==='Preview'&&b.getAttribute('aria-pressed')==='true');
    const preview=bar.querySelector('.vs-im-preview-toggle');preview.hidden=!controls;preview.disabled=!controls||!!controls.querySelector('button:disabled');setAttr(preview,'aria-pressed',previewing);
    const title=previewing?'Back to writing':'Preview';if(preview.textContent!==title)preview.textContent=title;
    reply.classList.toggle('vs-im-previewing',previewing);
    const wrapper=reply.querySelector('.vs-im-native-composer');
    if(previewing)mark(wrapper?.querySelector('.vs-im-composer-footer')?.previousElementSibling,'vs-im-editor');
    if(wrapper)for(const child of wrapper.children){if(child.style.position==='relative'&&!child.classList.contains('vs-im-composer-footer'))mark(child,'vs-im-editor');}
  }

  function updateReportNav(columns,rows,review){
    let nav=columns.parentElement.querySelector(':scope > .vs-report-nav');
    if(!review || !rows.length){nav?.remove();return;}
    if(!nav){
      nav=document.createElement('div');
      nav.className='vs-report-nav';
      nav.setAttribute('role','group');
      nav.setAttribute('aria-label','Report navigation');
      nav.innerHTML='<button type="button" aria-expanded="false">Browse reports</button><span aria-live="polite"></span><button type="button" aria-label="Previous report">←</button><button type="button" aria-label="Next report">→</button>';
      columns.before(nav);
    }
    const [toggle,count,prev,next]=nav.children;
    const current=rows.findIndex(row=>row.classList.contains('vs-report-selected'));
    const label=current<0?rows.length+' shown':(current+1)+' of '+rows.length;
    if(count.textContent!==label)count.textContent=label;
    const expand=open=>{
      setAttr(toggle,'aria-expanded',String(open));
      const text=open?'Hide reports':'Browse reports';
      if(toggle.textContent!==text)toggle.textContent=text;
    };
    toggle.onclick=()=>expand(toggle.getAttribute('aria-expanded')!=='true');
    nav.onkeydown=e=>{if(e.key==='Escape'){expand(false);toggle.focus();}};
    prev.disabled=current<=0;
    next.disabled=current<0 || current===rows.length-1;
    prev.onclick=()=>rows[current-1]?.click();
    next.onclick=()=>rows[current+1]?.click();
    if(nav.activeRow!==rows[current]){
      nav.activeRow=rows[current];
      expand(false);
    }
  }

  function updateReportQueue(columns,review){
    const rows=[...columns.firstElementChild.querySelectorAll(':scope > [href]')];
    const identity=review?.firstElementChild;
    const reference=node=>node?.textContent.match(/[A-Z0-9]+\/R\/\d+\/\d+/i)?.[0];
    const selected=reference(identity);
    const player=identity?.querySelector('a[href^="/lookup/"]')?.textContent.trim();
    const matches=rows.filter(row=>row.querySelector('strong')?.textContent.trim()===player);
    for(const row of rows){
      const ref=reference(row);
      const current=!!review && (selected && ref ? selected===ref :
        row.matches('[aria-current=page],[aria-selected=true]') || (matches.length===1 && row===matches[0]));
      row.classList.toggle('vs-report-selected',current);
      applyReportStatus(row,row.querySelector(':scope > div:nth-child(3) > span:first-child'));
      const deadline=row.children[1];
      if(deadline)deadline.classList.toggle('vs-report-due',/SLA|left|overdue|breached/i.test(deadline.textContent));
      const claim=[...row.querySelectorAll('button')].find(b=>/^Claim( report)?$/i.test(b.textContent.trim()));
      mark(claim,'vs-report-claim');
      const meta=row.firstElementChild?.lastElementChild?.lastElementChild;
      if(meta?.matches('span') && !meta.children.length && /^\s*·/.test(meta.textContent)){
        setAttr(meta,'data-summary',meta.textContent.replace(/^\s*·\s*/,''));
      }else meta?.removeAttribute('data-summary');
    }
    updateReportNav(columns,rows,review);
    if(!review)return;
    const key=selected||player;
    if(key && review.dataset.vsReport!==key){
      review.dataset.vsReport=key;
      if(review.animate && window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches){
        review.vsArrival?.cancel();
        review.vsArrival=review.animate([{opacity:.55,translate:'0 7px'},{opacity:1,translate:'0 0'}],
          {duration:230,easing:'cubic-bezier(.2,.75,.3,1)'});
      }
      review.classList.remove('vs-report-context-open');
      review.querySelector('.vs-report-context-toggle')?.setAttribute('aria-expanded','false');
    }
    for(const b of review.querySelectorAll('.vs-report-actions button')){
      b.classList.toggle('vs-report-claim',/^Claim( report)?$/i.test(b.textContent.trim()));
    }
    const links=review.querySelectorAll('.vs-report-statement a[target="_blank"]');
    links.forEach((link,i)=>{
      if(!/^https?:\/\//i.test(link.textContent.trim()) || !/^https?:$/.test(link.protocol)){
        link.removeAttribute('data-evidence');return;
      }
      const host=link.host.replace(/^www\./,'');
      setAttr(link,'data-evidence','Evidence '+(i+1)+' · '+host+' ↗');
    });
  }

  function updateServerFilters(main,body){
    const history = main.querySelector('[role="tab"][aria-selected="true"]')?.textContent.trim()==='History';
    body?.classList.toggle('vs-server-history',history);
    const cards = history ? [] : [...(body?.querySelectorAll('section') || [])].filter(card =>
      [...card.querySelectorAll('span')].some(span=>/^\d+\s*\/\s*\d+$/.test(span.textContent.trim())));
    const grid=cards[0]?.parentElement;
    const metrics=grid && body.firstElementChild!==grid && !body.firstElementChild.matches('.vs-server-filters') ? body.firstElementChild : null;
    for(const old of main.querySelectorAll('.vs-servers-grid,.vs-servers-metrics')){
      old.classList.toggle('vs-servers-grid',old===grid);
      old.classList.toggle('vs-servers-metrics',old===metrics);
    }
    if(!grid){
      main.querySelectorAll('.vs-server-filters,.vs-server-filter-empty').forEach(el=>el.remove());
      return;
    }
    mark(grid,'vs-servers-grid');
    mark(metrics,'vs-servers-metrics');
    let bar=main.querySelector('.vs-server-filters');
    if(!bar){
      bar=document.createElement('div');bar.className='vs-server-filters';bar.setAttribute('role','group');bar.setAttribute('aria-label','Filter servers');
      for(const [key,label,options] of [['region','Region',[['','All regions']]],['type','Server type',[['','All servers'],['public','Public'],['event','Event']]],['space','Availability',[['','Any availability'],['available','Spaces available']]],['sort','Sort servers',[['','Default order'],['most','Most players'],['fewest','Fewest players']]]]){
        const wrap=document.createElement('label');wrap.textContent=label;const select=document.createElement('select');select.dataset.filter=key;select.setAttribute('aria-label',label);
        for(const [value,text] of options){const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o);}select.onchange=schedule;wrap.append(select);bar.append(wrap);
      }
      const reset=document.createElement('button');reset.type='button';reset.textContent='Reset';reset.onclick=()=>{for(const select of bar.querySelectorAll('select'))select.value='';schedule();};bar.append(reset);
      const count=document.createElement('span');count.className='vs-server-filter-count';count.setAttribute('role','status');bar.append(count);grid.before(bar);
    }
    if(bar.nextElementSibling!==grid)grid.before(bar);
    const data=cards.map(card=>{const spans=[...card.querySelectorAll('span')];const region=spans.find(e=>!e.children.length&&e.textContent.includes(' · '))||spans.find(e=>/^[^·]+ · [^·]+$/.test(e.textContent.trim()));const population=spans.map(e=>e.textContent.trim()).find(t=>/^\d+\s*\/\s*\d+$/.test(t));const [players,capacity]=(population||'').split('/').map(Number);return {card,region:region?.textContent.trim()||'Unknown',event:spans.some(e=>e.textContent.trim()==='Event'),players,capacity};});
    const region=bar.querySelector('[data-filter=region]'),regions=[...new Set(data.map(d=>d.region))].sort();const signature=JSON.stringify(regions);
    if(region.dataset.options!==signature){const current=region.value;region.replaceChildren(new Option('All regions',''),...regions.map(r=>new Option(r,r)));region.value=regions.includes(current)?current:'';region.dataset.options=signature;}
    const value=key=>bar.querySelector('[data-filter='+key+']').value;const sorted=[...data].sort((a,b)=>value('sort')==='most'?b.players-a.players:value('sort')==='fewest'?a.players-b.players:0);
    let visible=0;for(const [index,d] of sorted.entries()){const show=(!region.value||region.value===d.region)&&(!value('type')||(value('type')==='event')===d.event)&&(!value('space')||d.players<d.capacity);d.card.classList.toggle('vs-server-filtered',!show);const order=String(index);if(d.card.style.order!==order)d.card.style.order=order;if(show)visible++;}
    const count=bar.querySelector('.vs-server-filter-count'),text=visible+' of '+data.length+' servers';if(count.textContent!==text)count.textContent=text;
    let empty=main.querySelector('.vs-server-filter-empty');if(!empty){empty=document.createElement('p');empty.className='vs-server-filter-empty';empty.textContent='No servers match these filters.';grid.after(empty);}empty.hidden=visible>0||!data.length;
  }

  function put(node, value) {
    if(node.textContent !== value) node.textContent=value;
  }

  function trackLatest(conversation, state, staff) {
    const list=conversation.querySelector('.vs-message-list'), scroll=list?.parentElement;
    let jump=conversation.querySelector(':scope > .vs-latest');
    if(!scroll){jump?.remove();state.tracker=null;return;}
    if(!jump){
      jump=document.createElement('button');jump.type='button';
      jump.className='vs-im-glass vs-latest';jump.setAttribute('aria-live','polite');
      conversation.append(jump);
    }
    if(state.tracker?.list!==list || state.tracker.staff!==staff){
      state.tracker={list,staff,count:0};
      if(state.scroll!==scroll){
        state.scroll?.removeEventListener('scroll',schedule);
        state.scroll=scroll;scroll.addEventListener('scroll',schedule,{passive:true});
      }
      jump.onclick=()=>scroll.scrollTo({top:scroll.scrollHeight,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
    const tracker=state.tracker;
    const items=[...list.querySelectorAll('.vs-message-bubble:not(.vs-message-cluster),.vs-message-piece')];
    const previous=items.indexOf(tracker.last);
    const away=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight>64;
    if(!away) tracker.count=0;
    else if(previous>=0) tracker.count+=items.length-previous-1;
    tracker.last=items.at(-1);
    jump.hidden=!away;
    jump.style.bottom=(conversation.clientHeight-scroll.offsetTop-scroll.offsetHeight+52)+'px';
    put(jump,tracker.count?'↓ '+tracker.count+' new':'↓ Latest');
  }

  function supportControls(main,conversation,head,state,inspector) {
    const toolbar=main.querySelector('.vs-ticket-view-head');
    const tabs=[...conversation.querySelectorAll('[aria-label="Ticket messages"] [role=tab]')];
    const staff=tabs.find(t=>/^Staff chat/i.test(t.textContent.trim()));
    const active=staff?.getAttribute('aria-selected')==='true';
    const target=active?tabs.find(t=>/^Conversation/i.test(t.textContent.trim())):staff;
    const clip=head.lastElementChild;
    const person=head.querySelector('.vs-im-person:not(.vs-im-reported)');
    const name=person.querySelector('.vs-im-name'), ring=person.querySelector('.vs-im-avatar-sla');
    const sla=head.querySelector('.vs-im-sla-tooltip');
    let chat=head.querySelector('.vs-staff');
    if(!chat){
      chat=document.createElement('button');chat.type='button';chat.className='vs-im-glass vs-im-icon vs-staff';
      chat.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M21 11a9 8 0 0 1-9 8H9l-6 3 1.6-6A9 8 0 1 1 21 11Z"/><path d="M8 11h8"/></svg><small></small>';
      const nav=document.createElement('div');nav.className='vs-neighbours';
      nav.innerHTML=['M15 6l-6 6 6 6','M9 6l6 6-6 6'].map(path=>
        '<button type="button"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg></button>').join('');
      const info=document.createElement('div');info.className='vs-im-glass vs-summary';info.hidden=true;
      info.innerHTML='<strong></strong><span></span><button type="button" class="vs-im-action-menu-item" title="Copy ticket reference"></button><button type="button" class="vs-im-action-menu-item">View requester profile ↗</button>';
      clip.before(chat,nav,info);
      const close=()=>{info.hidden=true;head.classList.remove('vs-sla-open');setAttr(name,'aria-expanded',false);setAttr(ring,'aria-expanded',false);};
      head._dismiss=close;
      name.onclick=()=>{const show=info.hidden;close();info.hidden=!show;setAttr(name,'aria-expanded',show);if(show)info.querySelector('button:not(:disabled)')?.focus();};
      ring.onclick=()=>{const show=!head.classList.contains('vs-sla-open');close();head.classList.toggle('vs-sla-open',show);setAttr(ring,'aria-expanded',show);if(show)sla.querySelector('button')?.focus();};
      info.lastElementChild.onclick=()=>{
        close();state.details=true;schedule();
        [...inspector.querySelectorAll('[role=tab]')].find(t=>/^Requester\b/i.test(t.textContent.trim()))?.click();
      };
    }
    chat.hidden=!target;chat.disabled=!!target?.disabled;
    const count=[staff?.ariaLabel,staff?.title,staff?.textContent].map(s=>s?.match(/\d+\+?/)?.[0]).find(Boolean);
    put(chat.lastChild,count && count!=='0'&&!active?count:'');
    chat.title=active?'Return to conversation':'Staff chat';
    setAttr(chat,'aria-label',chat.title+(chat.lastChild.textContent?' · '+count+' unread':''));
    setAttr(chat,'aria-pressed',active);
    chat.onclick=()=>target?.click();
    conversation.classList.toggle('vs-staff-active',active);
    trackLatest(conversation,state,active);

    const controls=[...(toolbar?.querySelectorAll('button,a')||[]),...main.querySelectorAll('.vs-ticket-flow > :not(.vs-ticket-workspace) button,.vs-ticket-inspector button')];
    const find=re=>controls.find(b=>[b.ariaLabel,b.title,b.textContent.trim()].some(s=>s&&re.test(s)));
    const bind=(button,native)=>{
      button.disabled=!native||native.disabled||native.getAttribute('aria-disabled')==='true';
      button.onclick=()=>{if(native?.isConnected&&!button.disabled)native.click();};
    };
    head.querySelectorAll('.vs-neighbours button').forEach((button,i)=>{
      const label=i?'Next ticket (j)':'Previous ticket (k)';
      const native=find(i?/^Next ticket\b/i:/^Previous ticket\b/i);
      button.title=label;setAttr(button,'aria-label',label);button.hidden=!native;bind(button,native);
    });
    const info=head.querySelector('.vs-summary'),copy=find(/^Copy ticket reference/i);
    const crumb=toolbar?.querySelector('nav')?.textContent.trim().split(/[\/›»\s]+/).pop();
    const ref=copy?.previousElementSibling?.textContent.trim().match(/^#?[\w-]+-\d+$/)?.[0] ||
      crumb?.match(/^[\w-]+-\d+$/)?.[0] || toolbar?.innerText?.match(/[\w-]+-\d+\b/)?.[0] || crumb;
    const status=inspector.querySelector('select[aria-label="Status"]')?.selectedOptions[0]?.textContent ||
      [...(toolbar?.querySelectorAll('span,div,[role=status]')||[])].find(n=>/^(under monitoring(?: \(SLA Inactive\))?|open|new|pending|closed|resolved|awaiting (reply|response)|escalated|in progress|on hold)$/i.test(n.textContent.trim()))?.textContent;
    put(info.firstChild,toolbar?.querySelector('h1')?.textContent.trim()||'No subject');
    if(status)state.ticketStatus=status.trim();
    put(info.children[1],state.ticketStatus||'Status unavailable');
    const reference=info.children[2];
    put(reference,(ref||'Ticket reference')+'  ⧉');
    bind(reference,copy);
    if(!copy&&ref&&navigator.clipboard){
      reference.disabled=false;
      reference.onclick=()=>navigator.clipboard.writeText(ref).catch(()=>window.prompt('Copy ticket reference',ref));
    }

    const action=find(/^Resume$/i)||find(/^Awaiting reply$/i);
    const notice=[...main.querySelectorAll('.vs-ticket-flow > :not(.vs-ticket-workspace),.vs-ticket-view-head')].find(n=>/auto(?:matic(?:ally)?)?[- ]?clos|clos\w* automatically/i.test(n.textContent));
    let card=sla.querySelector('.vs-closure');
    if(!notice&&!action){card?.remove();return;}
    if(!card){
      card=document.createElement('span');card.className='vs-sla-pop-section vs-closure';
      card.innerHTML='<span></span><button type="button" class="vs-im-action-menu-item"></button>';sla.append(card);
    }
    const time=[...(notice?.querySelectorAll('time[datetime]')||[])].find(t=>/auto(?:matic(?:ally)?)?[- ]?clos|clos\w* automatically/i.test(t.parentElement.textContent));
    const deadline=Date.parse(time?.dateTime);
    let text=notice?.textContent.match(/(?:auto(?:matic(?:ally)?)?[- ]?clos\w*|clos\w* automatically)[^\n]{0,100}/i)?.[0]?.split(/Resume|Awaiting reply/i)[0]||'';
    if(Number.isFinite(deadline)){
      const minutes=Math.max(0,Math.ceil((deadline-Date.now())/60000));
      text='Automatic closure · '+Math.floor(minutes/60)+'h '+minutes%60+'m';
      if(!state.tick)state.tick=setTimeout(()=>{state.tick=null;if(head.isConnected)schedule();},30000);
    }
    put(card.firstChild,text);
    const button=card.lastChild;button.hidden=!action;
    put(button,action?.textContent.trim()||action?.ariaLabel||action?.title||'');bind(button,action);
  }
  document.addEventListener('pointerdown',e=>{
    for(const head of document.querySelectorAll('.vs-im-header'))if(!head.contains(e.target)||!e.target.closest('.vs-summary,.vs-im-sla-tooltip,.vs-im-person'))head._dismiss?.();
  });
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    for(const head of document.querySelectorAll('.vs-im-header')){
      const trigger=head.querySelector('.vs-im-person [aria-expanded=true]');
      if(trigger){head._dismiss();trigger.focus();}
    }
  });

  function sizeComposer(textarea) {
    if (textarea && !sizedReplyEditors.has(textarea)) {
      sizedReplyEditors.add(textarea); textarea.rows = 1;
      const fit = () => {
        textarea.style.setProperty('height', '26px', 'important');
        textarea.style.setProperty('height', Math.min(160, Math.max(26, textarea.scrollHeight)) + 'px', 'important');
      };
      textarea.addEventListener('input', fit); fit();
    }
  }

  function styleStaffChat(conversation) {
    // Keep the staff editor and its native mention, preview and send handlers.
    const buttons=[...conversation.querySelectorAll('button')].filter(b=>!b.closest('.vs-im-header,.vs-im-reply,ol'));
    const label=b=>b.textContent.trim()||b.getAttribute('aria-label')||'';
    const send=buttons.find(b=>/^Send(?: staff)?(?: message)?$/i.test(label(b)));
    const preview=buttons.find(b=>/^Preview$/i.test(label(b)));
    const area=[...conversation.querySelectorAll('textarea')].find(t=>!t.closest('.vs-im-reply'));
    if(!send || (!area&&!preview))return;
    let box=send.parentElement;
    while(box && box!==conversation && !box.contains(area||preview))box=box.parentElement;
    if(!box || box===conversation)return;
    // Preview mode may replace the textarea entirely.
    const composer=send.closest('.vs-staff-composer')||box;
    mark(composer,'vs-staff-composer');
    mark(send,'vs-im-send');
    if(!send.hasAttribute('aria-label'))setAttr(send,'aria-label','Send staff message');
    for(const hint of composer.querySelectorAll('span,small')){
      if(!hint.querySelector('button') && /^(ctrl|cmd|⌘)\s*\+?\s*enter$/i.test(hint.textContent.trim()))mark(hint,'vs-staff-shortcut');
    }
    sizeComposer(area);
    for(const b of buttons){
      if(!composer.contains(b)||!/^(Write|Preview)$/i.test(label(b)))continue;
      mark(b,'vs-staff-mode');b.dataset.mode=label(b).toLowerCase();
      if(b.parentElement!==composer && !b.parentElement.contains(send))mark(b.parentElement,'vs-staff-modes');
    }
    for(let node=send.parentElement;node!==composer;node=node.parentElement){
      if(!node.contains(area) && !node.contains(preview))mark(node,'vs-staff-send-wrap');
      else mark(node,'vs-staff-footer');
    }
    if(area && area.parentElement!==composer)mark(area.parentElement,'vs-staff-input');
  }

  // Track multiline drafts and preview changes without reserving a footer row.
  const replySizes = typeof ResizeObserver === 'function' && new ResizeObserver(entries=>{
    for(const {target} of entries){
      const conversation=target.closest('.vs-conversation');
      const height=target.offsetHeight;
      if(!conversation || !height)continue;
      const scroll=conversation.querySelector('.vs-message-scroll');
      const atEnd=scroll && scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<2;
      conversation.style.setProperty('--vs-reply-height',height+'px');
      if(atEnd)scroll.scrollTo({top:scroll.scrollHeight,behavior:'instant'});
    }
    schedule();
  });

  // Leave native banners in place so live regions, links and dismissals still work.
  const noticeSizes = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  function updateTicketNotices(main,flow,grid){
    const header=main.querySelector('.vs-ticket-view-head');
    // The dashboard mounts its notification stack alongside the ticket grid.
    // Only in-flow banners should receive the glass panel and reserve space.
    const isOverlay=node=>['fixed','absolute'].includes(getComputedStyle(node).position);
    const candidates=[...flow.children].filter(n=>n!==grid &&
      !n.matches('.vs-ticket-sla,script,style,template') && !isOverlay(n));
    if(header){
      for(const node of header.querySelectorAll('[role=alert],[role=note],[role=status],[style*="-soft"]')){
        if(isOverlay(node) || node.closest('nav,button,a,h1') || node.querySelector('h1,nav') ||
           node.parentElement.closest('[role=alert],[role=note]'))continue;
        if(node.matches('[role=alert],[role=note],[role=status]') || /warning|info|danger|error/.test(node.style.background))candidates.push(node);
      }
    }
    const current=new Set(candidates);
    for(const old of main.querySelectorAll('.vs-ticket-notice')){
      if(!current.has(old)){
        noticeSizes?.unobserve(old);
        old.classList.remove('vs-ticket-notice','vs-notice-warning','vs-notice-danger','vs-discord-info');
      }
    }
    for(const node of candidates){
      if(!node.classList.contains('vs-ticket-notice'))noticeSizes?.observe(node);
      mark(node,'vs-ticket-notice');
      const tone=node.style.background+' '+(node.dataset.variant||'')+' '+(node.dataset.severity||'');
      const danger=/danger|error|critical|destructive/i.test(tone);
      node.classList.toggle('vs-notice-danger',danger);
      node.classList.toggle('vs-notice-warning',!danger && (node.matches('[role=alert]') ||
        !!node.querySelector('[role=alert]') || /warning|caution|warn/i.test(tone)));
      const discordInfo=/^Discord[-‑–]to[-‑–]Discord ticket\b/i.test(node.textContent.trim());
      node.classList.toggle('vs-discord-info',discordInfo &&
        !node.matches('.vs-notice-warning,.vs-notice-danger') &&
        !node.querySelector('button,a[href],input,select,[role=button]'));
    }
    // Measure only the space taken by banners, independent of scroll position.
    const body=flow.parentElement;
    const extra=grid.getBoundingClientRect().top-flow.getBoundingClientRect().top+
      (header?.getBoundingClientRect().height||0);
    const height=Math.max(0,extra)+'px';
    if(body.style.getPropertyValue('--vs-notice-height')!==height)body.style.setProperty('--vs-notice-height',height);
  }

  function modernMessaging(main, conversation, inspector) {
    let state = messageStates.get(conversation);
    if (!state || state.path !== location.pathname) {
      conversation.querySelectorAll(':scope > .vs-im-header').forEach(n => n.remove());
      state = {path:location.pathname, details:false, name:'Requester', avatar:''}; messageStates.set(conversation,state);
    }
    mark(main, 'vs-imessage');
    updateTyping(conversation);
    const openDetails = () => { state.details = !state.details; schedule(); };
    let head = conversation.querySelector(':scope > .vs-im-header');
    if (!head) {
      head = document.createElement('div'); head.className = 'vs-im-header';
      const person = document.createElement('div'); person.className='vs-im-person'; person.setAttribute('aria-label','Show requester details');
      const avatar=document.createElement('img');avatar.className='vs-im-avatar';avatar.alt='';avatar.hidden=true;
      const name=document.createElement('button');name.type='button';name.className='vs-im-glass vs-im-name';const label=document.createElement('span');label.className='vs-im-username';name.append(label,messageIcon('imgRequesterDisclosure'));person.append(avatar,name);
      head.append(person,messageButton('Toggle ticket details', 'imgClipboardIconCentred24Px', openDetails)); conversation.prepend(head);
    }
    updateTicketActions(main,inspector,head,state);
    // Read the actual requester from the native People section; retain it when inspector tabs change.
    const people=[...inspector.querySelectorAll('section')].find(s=>/^people$/i.test(s.querySelector('h3')?.textContent.trim()||''));
    const row=people && [...people.children].find(n=>[...n.querySelectorAll('span')].some(s=>/^requester$/i.test(s.textContent.trim())));
    const profile=row?.querySelector('img');
    if(profile){state.avatar=profile.currentSrc||profile.src; const identity=profile.parentElement.nextElementSibling; const username=identity?.querySelector('span > span')?.textContent.trim();if(username)state.name=username.replace(/(\S)([“"])/,'$1 $2');}
    if(!state.avatar){const incoming=conversation.querySelector('.vs-message-row:not(.vs-message-out)');const image=incoming?.querySelector('img');if(image)state.avatar=image.currentSrc||image.src;const name=incoming?.querySelector('.vs-message-meta > span')?.textContent.trim();if(name)state.name=name;}
    const avatar=head.querySelector('.vs-im-avatar');if(state.avatar && avatar.getAttribute('src')!==state.avatar)avatar.src=state.avatar;avatar.hidden=!state.avatar;
    updateSlaRing(main, head);
    updateReportProfiles(main, inspector, head, state);
    supportControls(main,conversation,head,state,inspector);
    const label=head.querySelector('.vs-im-username');if(label.textContent!==state.name)label.textContent=state.name;
    main.classList.toggle('vs-im-details-open',state.details);
    setAttr(head.lastElementChild,'aria-expanded',state.details);
    setAttr(head.lastElementChild,'aria-controls','vs-im-inspector');if(inspector.id!=='vs-im-inspector')inspector.id='vs-im-inspector';
    if(conversation.classList.contains('vs-staff-active')){styleStaffChat(conversation);return;}
    const reply=conversation.querySelector('[role="region"][aria-label="Reply"]');if(!reply)return;
    mark(reply,'vs-im-reply');
    if(replySizes && state.observedReply!==reply){
      if(state.observedReply)replySizes.unobserve(state.observedReply);
      replySizes.observe(reply);
      state.observedReply=reply;
    }
    // Open the site's own editor once, without submitting or taking focus.
    const opener = [...reply.querySelectorAll('button')].find(b => /^Write from the dashboard$/i.test(b.textContent.trim()));
    if (enabled && opener && !opener.disabled && !openedReplyButtons.has(opener)) {
      openedReplyButtons.add(opener); opener.click(); schedule(); return;
    }
    const tabs=[...reply.querySelectorAll('[role="tab"]')];const publicTab=tabs.find(t=>/^Public reply$/i.test(t.textContent.trim()));const noteTab=tabs.find(t=>/^Internal note$/i.test(t.textContent.trim()));
    const nativeWrapper=publicTab?.parentElement.parentElement;mark(nativeWrapper,'vs-im-native-composer');mark(publicTab?.parentElement,'vs-im-mode-tabs');
    const textarea=reply.querySelector('textarea');mark(textarea?.parentElement,'vs-im-editor');
    sizeComposer(textarea);
    if(nativeWrapper){for(const child of nativeWrapper.children){if(child.querySelector('select[aria-label="Send as"], select[aria-label="Insert a macro"]'))mark(child,'vs-im-composer-tools');}const footer=nativeWrapper.lastElementChild;mark(footer,'vs-im-composer-footer');const send=[...footer.querySelectorAll('button')].find(b=>/^(Send reply|Add note|Send note|Send|Post note)$/i.test(b.textContent.trim()));mark(send,'vs-im-send');}
    let actions=reply.querySelector(':scope > .vs-im-reply-actions');
    if(!actions){actions=document.createElement('div');actions.className='vs-im-reply-actions';const mode=messageButton('Switch to internal note','imgPublicIconCentred24Px',()=>{const nativeTabs=[...reply.querySelectorAll('[role="tab"]')];const current=nativeTabs.find(t=>t.getAttribute('aria-selected')==='true');const target=nativeTabs.find(t=>/Internal note/i.test(t.textContent) !== /Internal note/i.test(current?.textContent||''));target?.click();});actions.append(mode);reply.append(actions);}
    const internal=noteTab?.getAttribute('aria-selected')==='true';reply.classList.toggle('vs-im-internal',internal);
    const mode=actions.lastElementChild;const desired=internal?'internal':'public';if(mode.dataset.mode!==desired){mode.dataset.mode=desired;mode.replaceChildren(messageIcon(internal?'imgBriefcaseIconCentred24Px':'imgPublicIconCentred24Px'));}
    const title=internal?'Internal note — switch to public reply':'Public reply — switch to internal note';setAttr(mode,'aria-label',title);if(mode.title!==title)mode.title=title;mode.disabled=!publicTab||!noteTab;setAttr(mode,'aria-pressed',internal);
    updateComposerAdditions(reply,actions,state);
    updateComposerContext(reply,state,internal);
    updateComposePill(reply,nativeWrapper,mode,state);
    if(textarea){const placeholder=internal?'Internal note · only visible to staff':'Public reply';setAttr(textarea,'placeholder',placeholder);}
  }

  // Only filter links supplied by the dashboard for the current account.
  function updateNavigationSearch(nav,collapsed){
    const scroll=nav.firstElementChild;
    if(!scroll)return;
    const links=[...scroll.querySelectorAll('li > a.vd-nav-item')];
    let search=scroll.querySelector('.vs-nav-find');
    const available=links.length>=12;
    if(!available&&!search)return;
    if(!search){
      search=document.createElement('label');search.className='vs-nav-find';
      search.innerHTML='<input type="search" aria-label="Filter navigation" placeholder="Find a page…" autocomplete="off"><span role="status" hidden>No matching pages</span>';
      scroll.prepend(search);
      // Only mask links when they actually scroll underneath the search field.
      const updateBackdrop=()=>search.classList.toggle('vs-nav-scrolled',scroll.scrollTop>0);
      scroll.addEventListener('scroll',updateBackdrop,{passive:true});
      updateBackdrop();
      const input=search.firstElementChild;
      input.oninput=()=>{scroll.scrollTop=0;schedule();};
      input.onkeydown=e=>{
        if(e.key==='Escape'){e.preventDefault();input.value='';schedule();}
        if(e.key==='ArrowDown'){
          e.preventDefault();
          scroll.querySelector('li:not(.vs-nav-miss) > a.vd-nav-item')?.focus();
        }
      };
    }
    const field=search.firstElementChild;
    if(!enabled||collapsed||!available||search.dataset.path!==location.pathname){
      field.value='';
      search.dataset.path=location.pathname;
    }
    search.hidden=!available||collapsed;
    const query=field.value.trim().toLowerCase();
    let matches=0;
    for(const link of links){
      const match=link.textContent.toLowerCase().includes(query);
      link.parentElement.classList.toggle('vs-nav-miss',!match);
      if(match)matches++;
    }
    search.lastElementChild.hidden=!query||!!matches;
  }

  function styleCaptures(body){
    for(const section of body.querySelectorAll(':scope > section')){
      const header=section.querySelector(':scope > header');
      const title=header?.querySelector('h3')?.textContent.trim();
      if(title==='Retention'){
        mark(section,'vs-retention');
        if(!header.querySelector('.vs-retention-toggle')){
          const toggle=document.createElement('button');
          toggle.type='button';toggle.className='vs-retention-toggle';toggle.textContent='Details';
          toggle.setAttribute('aria-expanded','false');
          toggle.onclick=()=>setAttr(toggle,'aria-expanded',toggle.getAttribute('aria-expanded')!=='true');
          header.append(toggle);
        }
      }
      if(!header)continue;
      const list=header.nextElementSibling;
      const cards=[...(list?.children||[])].filter(row=>row.querySelector(':scope > div:first-child > div > a') && row.querySelector(':scope > div:last-child > button'));
      let tools=header.querySelector('.vs-capture-tools');
      if(!cards.length){tools?.remove();list?.classList.remove('vs-capture-grid');continue;}
      mark(section,'vs-captures');mark(list,'vs-capture-grid');
      if(!tools){
        tools=document.createElement('div');tools.className='vs-capture-tools';
        tools.innerHTML='<input type="search" placeholder="Search captures…" aria-label="Search loaded captures"><select aria-label="Filter captures"><option value="">All captures</option><option value="attached">Attached</option><option value="shared">Shared with you</option></select><span role="status"></span>';
        tools.oninput=tools.onchange=schedule;
        header.append(tools);
      }
      const [input,filter,count]=tools.children;
      const query=input.value.trim().toLowerCase();
      let shown=0;
      for(const row of cards){
        mark(row,'vs-capture-card');
        const info=row.firstElementChild;
        // Keep the dashboard's wall time, including around midnight.
        const stamp=info.lastElementChild?.textContent.match(/\b(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})\b/);
        let time=row.querySelector(':scope > time.vs-capture-time');
        if(stamp){
          if(!time){
            time=document.createElement('time');
            time.className='vs-capture-time';
            time.innerHTML='<span></span><strong></strong><b></b>';
            info.after(time);
          }
          if(time.dateTime!==stamp[0].replace(' ','T')){
            time.dateTime=stamp[0].replace(' ','T');
            time.title=stamp[0];
            const date=new Date(time.dateTime+'Z');
            time.firstElementChild.textContent=date.toLocaleDateString('en-GB',{weekday:'short',timeZone:'UTC'});
            time.children[1].textContent=date.toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
            time.lastElementChild.textContent=stamp[4];
          }
        }else time?.remove();
        const badges=[...info.firstElementChild.children].map(el=>el.textContent).join(' ');
        const match=(!query||info.textContent.toLowerCase().includes(query)) &&
          (!filter.value || (filter.value==='attached'?/\bAttached\b/i:/Shared with you/i).test(badges));
        row.classList.toggle('vs-capture-filtered',!match);
        if(match)shown++;
        for(const button of row.lastElementChild.querySelectorAll('button')){
          const action=button.textContent.trim().toLowerCase();
          if(['open','share','delete'].includes(action))setAttr(button,'data-capture-action',action);
        }
      }
      const label=shown?shown+' of '+cards.length:'No matches';
      if(count.textContent!==label)count.textContent=label;
    }
  }

  const moderationPages=new Set(['automod-hits','capture','captures','infractions','appeals','ticket-review','support/qa','staff',
    'all-checks','disclosures','audit-log','game-commands']);
  function styleModeration(main){
    const route=location.pathname.replace(/^\/|\/$/g,'');
    const page=route.startsWith('capture/')?'capture':route;
    if(!moderationPages.has(page)){main.removeAttribute('data-vs-moderation');return;}
    setAttr(main,'data-vs-moderation',page);
    // Checks and disclosures wrap their heading and content in one extra container.
    const shell=['all-checks','disclosures'].includes(page)?main.firstElementChild:main;
    const heading=shell?.firstElementChild,body=shell?.children[1];
    if(!body||!heading?.querySelector('h1'))return;
    mark(heading,'vs-mod-head');mark(body,'vs-mod-body');
    if(page==='automod-hits'){
      const actions = {'Uphold':'uphold','False positive':'false','Dismiss':'dismiss'};
      for(const section of body.querySelectorAll(':scope > section')){
        const content=section.firstElementChild?.firstElementChild;
        if(!content)continue;
        if(content.querySelector('select') && !section.querySelector('code')){
          mark(content,'vs-am-filters');
          continue;
        }
        const [header,meta]=content.children;
        const status=header?.firstElementChild?.textContent.trim();
        if(!['Open','Upheld','False positive','Dismissed'].includes(status))continue;
        setAttr(section,'data-am-status',status);
        mark(header,'vs-am-header');
        mark(meta,'vs-am-meta');
        for(const button of content.querySelectorAll(':scope > div > button')){
          const label=button.textContent.trim();
          if(Object.hasOwn(actions,label))setAttr(button,'data-am-action',actions[label]);
          else button.removeAttribute('data-am-action');
        }
      }
      return;
    }
    if(page==='capture'){
      for(const button of heading.querySelectorAll('button')){
        const action=button.textContent.trim().toLowerCase();
        if(action==='share'||action==='delete')setAttr(button,'data-capture-action',action);
      }
      for(const section of body.querySelectorAll(':scope > section')){
        const title=section.querySelector('header h3')?.textContent.trim();
        section.classList.toggle('vs-capture-messages',title==='Messages');
      }
      return;
    }
    if(page==='captures')styleCaptures(body);
    for(const table of body.querySelectorAll('table:has(thead)')){
      if(table.closest('[role=dialog],td'))continue;
      const scroll=table.parentElement;
      if(scroll===body||scroll.children.length!==1)continue;
      mark(table,'vs-mod-table');mark(scroll,'vs-mod-scroll');
      const panel=scroll.parentElement;
      if(panel!==body){
        mark(panel,'vs-mod-panel');
        for(const row of panel.children){
          if(row!==scroll && row.matches('div') && !row.querySelector('table'))mark(row,'vs-mod-toolbar');
        }
      }
    }
    if(page==='infractions'){
      const section=body.querySelector(':scope > section');
      const content=section?.querySelector(':scope > div');
      const controls=content?.firstElementChild;
      if(controls && controls.querySelector('select,button[aria-pressed]')){
        mark(section,'vs-infractions');
        mark(controls,'vs-inf-content');
        for(const row of controls.children){
          if(row.querySelector('table'))continue;
          if(row.querySelector('select'))mark(row,'vs-inf-selects');
          if(row.querySelector('button[aria-pressed]'))mark(row,'vs-inf-dates');
        }
      }
      for(const search of body.querySelectorAll('.vs-mod-toolbar input:is(:not([type]),[type=text],[type=search])')){
        mark(search.parentElement,'vs-inf-search');
      }
      for(const table of body.querySelectorAll('.vs-mod-table')){
        const headers=[...table.querySelectorAll('thead tr:first-child > th')];
        const widths=headers.length===9?[16,16,6,12,10,10,10,10,10]:
          headers.length===8?[16,17,12,10,11,11,12,11]:null;
        table.classList.toggle('vs-inf-fit',!!widths);
        if(widths)headers.forEach((th,i)=>{
          const width=widths[i]+'%';
          if(th.style.getPropertyValue('--vs-col')!==width)th.style.setProperty('--vs-col',width);
        });
      }
    }
    if(page==='staff'){
      const metrics=mark(body.querySelector(':scope > div:first-child > .vd-cols'),'vs-mod-metrics');
      const summary=metrics?.nextElementSibling;
      if(summary){
        const key=node=>node.textContent.toLowerCase().replace(/[\s_·]+/g,'');
        const roles=[...summary.children].slice(1);
        const filters=new Set([...body.querySelectorAll('.vs-mod-toolbar > span > button')].map(key));
        summary.classList.toggle('vs-staff-duplicate',roles.length>0 && !summary.querySelector('button,a,input') &&
          roles.every(role=>filters.has(key(role))));
      }
    }
    if(page==='ticket-review'||page==='support/qa'){
      const metrics=mark(body.querySelector(':scope > .vd-cols'),'vs-mod-metrics');
      const empty=metrics?.nextElementSibling;
      if(empty)empty.classList.toggle('vs-mod-empty',/No tickets assigned for review/i.test(empty.textContent));
    }
    if(page==='appeals')mark(body.querySelector(':scope > .vd-cols'),'vs-mod-appeals');
    if(page==='game-commands')mark(body.querySelector(':scope > .vd-cols:has(select)'),'vs-mod-filters');
  }

  function updateToasts(){
    // Keep the native stack, expiry, severity stripe and dismiss controls.
    const surfaces=new Set();
    for(const stack of document.querySelectorAll('[style*="fixed"],[aria-live],[aria-label*="notification" i],[data-sonner-toaster],.vs-ticket-flow > :not(.vs-ticket-workspace)')){
      if(!stack.childElementCount || stack.matches('header,nav,aside,[role=dialog]'))continue;
      if(!['fixed','absolute'].includes(getComputedStyle(stack).position))continue;
      if(!stack.style.bottom && !stack.matches('[aria-live],[aria-label*="notification" i],[data-sonner-toaster],.vs-ticket-flow > :not(.vs-ticket-workspace)'))continue;
      for(const card of stack.children){
        if(card.matches('main,section[aria-label="Ticket details"],[role=dialog]'))continue;
        if(card.matches('[role=status],[role=alert],[data-sonner-toast]') ||
           (card.querySelector('button') && (stack.hasAttribute('aria-live') ||
            /solid/.test(card.style.borderLeft) || card.querySelector('button:is([aria-label*="dismiss" i],[aria-label*="close" i])')))){
          // A live region may wrap several individually painted notifications.
          const buttons=card.querySelectorAll('button');
          if(!buttons.length)surfaces.add(card);
          for(const button of buttons){
            let surface=button.parentElement;
            while(surface && surface!==card && surface!==stack){
              const css=getComputedStyle(surface);
              if(parseFloat(css.borderLeftWidth)>=2 || (surface.textContent.trim() &&
                 css.backgroundColor!=='rgba(0, 0, 0, 0)' && css.backgroundColor!=='transparent'))break;
              surface=surface.parentElement;
            }
            if(surface && surface!==stack)surfaces.add(surface);
          }
        }
      }
    }
    // Nested live regions can identify the same notification at two levels.
    for(const surface of surfaces){
      for(let parent=surface.parentElement;parent;parent=parent.parentElement)surfaces.delete(parent);
    }
    for(const old of document.querySelectorAll('.vs-toast')){
      if(!surfaces.has(old))old.classList.remove('vs-toast');
    }
    for(const surface of surfaces)mark(surface,'vs-toast');
  }

  function updateTyping(conversation){
    // Ignore message bodies and drafts, even when someone sends the literal status.
    const sources=[];
    const walker=document.createTreeWalker(conversation,NodeFilter.SHOW_ELEMENT,{
      acceptNode(el){
        return el.matches('.vs-message-row,.vs-im-header,.vs-typing,button,textarea,input,[contenteditable],blockquote,pre,[hidden],[aria-hidden=true],svg')
          ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    for(let el=walker.nextNode();el;el=walker.nextNode()){
      if(![...el.childNodes].some(n=>n.nodeType===3 && /typing/i.test(n.data)))continue;
      if(!/^(?:.{1,120}\s+)?(?:is|are) typing[.…\s]*$/i.test(el.textContent.trim()) ||
         el.querySelector('button,input,textarea,[contenteditable],ol') || !el.getClientRects().length ||
         getComputedStyle(el).visibility==='hidden')continue;
      const parent=el.parentElement;
      const splitName=/^(is|are) typing/i.test(el.textContent.trim()) && parent!==conversation &&
        parent.textContent.trim().length<140 && parent.textContent.trim().endsWith(el.textContent.trim()) &&
        !parent.querySelector('button,input,textarea,[contenteditable],ol');
      sources.push(splitName ? parent : el);
    }
    for(const old of conversation.querySelectorAll('.vs-typing-source')){
      if(!sources.includes(old))old.classList.remove('vs-typing-source');
    }
    let bubble=conversation.querySelector(':scope > .vs-typing');
    if(!sources.length){bubble?.remove();return;}
    sources.forEach(el=>mark(el,'vs-typing-source'));
    if(!bubble){
      bubble=document.createElement('span');
      bubble.className='vs-typing';
      bubble.setAttribute('aria-hidden','true');
      bubble.innerHTML='<i></i><i></i><i></i>';
      conversation.append(bubble);
    }
    bubble.title=sources.map(el=>el.textContent.trim()).join(', ');
  }

  function update() {
    const nav = document.querySelector('nav[aria-label="Primary"]');
    const header = document.querySelector('header:has([aria-label="Global search"])');
    const main = document.querySelector('main');
    // Never restyle a login screen or an unrelated document.
    root.classList.toggle('vs-enabled', enabled && !!nav && !!header && !!main);
    if (!nav || !header || !main) return;
    updateToasts();
    const shell = mark(header.parentElement, 'vs-shell');
    mark(nav.parentElement, 'vs-layout');
    mark(header, 'vs-header'); mark(nav, 'vs-nav'); mark(main, 'vs-main');
    shell.classList.toggle('vs-collapsed', !!nav.querySelector('.vd-nav-item[data-collapsed="true"]'));
    mark(header.querySelector('a[aria-label="Volute Dashboard home"]'), 'vs-brand');
    const input = header.querySelector('[aria-label="Global search"]');
    if (input) {
      mark(input.parentElement, 'vs-search-field');
      mark(input.parentElement.parentElement, 'vs-search-box');
      mark(input.parentElement.parentElement.parentElement, 'vs-search-area');
    }
    const command = header.querySelector('button[aria-label="Command palette"]');
    mark(command?.parentElement, 'vs-actions');
    const profile = mark(header.querySelector('button[aria-haspopup="menu"]'), 'vs-profile');
    mark(header.querySelector('button[aria-label="Notifications"]'), 'vs-notifications');
    const profileMenu = profile?.parentElement.querySelector('[role="menu"]');
    if (profileMenu) {
      mark(profileMenu, 'vs-profile-menu');
      mark(profileMenu.firstElementChild, 'vs-profile-menu-heading');
      for (const item of profileMenu.querySelectorAll('[role="menuitem"]')) {
        item.classList.toggle('vs-profile-signout', /^sign out$/i.test(item.textContent.trim()));
      }
    }
    const role = profile?.querySelector('span > span:nth-child(2)');
    // The custom emblem is specific to moderators; other roles keep their real label.
    if (role) role.classList.toggle('vs-role', /^moderator$/i.test(role.textContent.trim()));
    role?.classList.toggle('vs-senior-role',/^senior moderator$/i.test(role.textContent.trim()));
    mark(nav.firstElementChild, 'vs-nav-scroll');
    updateNavigationSearch(nav,shell.classList.contains('vs-collapsed'));
    styleModeration(main);
    const issuePath = location.pathname.replace(/\/$/, '');
    main.classList.toggle('vs-issue', issuePath === '/issue' || issuePath === '/issue-discord');
    main.classList.toggle('vs-issue-discord', issuePath === '/issue-discord');
    const collapse = nav.querySelector('button[aria-label="Collapse navigation"],button[aria-label="Expand navigation"]');
    mark(collapse, 'vs-collapse'); mark(collapse?.parentElement, 'vs-nav-footer');
    for (const h of nav.querySelectorAll('.vd-nav-heading')) {
      const original = h.textContent.trim();
      const label = /^home$/i.test(original) ? 'WORKSPACE' : /^me$/i.test(original) ? 'PERSONAL' : original.toUpperCase();
      if (h.dataset.vsLabel !== label) h.dataset.vsLabel = label;
    }
    if (location.pathname.startsWith('/support/')) {
      const breadcrumb = main.querySelector('nav[aria-label="Breadcrumb"]');
      mark(breadcrumb?.parentElement, 'vs-support-head');
    }
    const lookupInput = main.hasAttribute('data-vs-moderation') ? null : main.querySelector('#lookup-q');
    main.classList.toggle('vs-lookup', !!lookupInput);
    if (lookupInput) {
      mark(main.firstElementChild, 'vs-lookup-head');
      const searchSection = lookupInput.closest('section');
      mark(searchSection, 'vs-lookup-search');
      mark(searchSection?.parentElement, 'vs-lookup-body');
      mark(lookupInput.parentElement, 'vs-lookup-field');
      for (const section of searchSection?.parentElement.querySelectorAll(':scope > section') || []) {
        if (section !== searchSection) mark(section, 'vs-lookup-results');
      }
    }
    const profilePage = !lookupInput && location.pathname.startsWith('/lookup') && !!main.querySelector('[role="tablist"]');
    main.classList.toggle('vs-user-dossier', profilePage);
    if (profilePage) {
      const head = mark(main.firstElementChild, 'vs-dossier-head');
      mark(head?.querySelector('[role="tablist"]')?.parentElement, 'vs-dossier-tabs');
      const actions = [...head.querySelectorAll('button')].find(b => b.textContent.trim() === 'New lookup')?.parentElement;
      mark(actions, 'vs-dossier-actions');
      const tones = {
        'Issue infraction':'red', 'Discord infraction':'indigo', 'Raise flag':'amber',
        'Link alt account':'teal', 'Raise task':'blue'
      };
      for (const button of actions?.querySelectorAll('button') || []) {
        const label = button.textContent.trim();
        button.classList.toggle('vs-dossier-new-lookup', label === 'New lookup');
        if (Object.hasOwn(tones,label)) setAttr(button,'data-vs-tone',tones[label]);
        else button.removeAttribute('data-vs-tone');
      }
      for (const section of main.children[1]?.children || []) {
        if (section.tagName !== 'SECTION') continue;
        const heading = section.querySelector('h3')?.textContent.trim() || '';
        if (/Identities.*usernames/i.test(heading)) mark(section, 'vs-dossier-identities');
        if (/Staff notes/i.test(heading)) mark(section, 'vs-dossier-notes');
      }

      mark(actions?.parentElement, 'vs-dossier-heading-row');
      const body = mark(main.children[1], 'vs-dossier-body');
      for (const section of body?.children || []) {
        if (section.tagName !== 'SECTION') continue;
        section.classList.toggle('vs-dossier-identity', !!section.querySelector('dl'));
        if (!section.querySelector('dl')) mark(section, 'vs-dossier-section');
      }
    }
    const historyActive = profilePage && [...main.querySelectorAll('[role="tab"][aria-selected="true"]')].some(t => /^History/.test(t.textContent.trim()));
    main.classList.toggle('vs-user-history', historyActive);
    if (historyActive) {
      const body = main.children[1];
      const restrictions = [...body.querySelectorAll('section')].find(s => s.querySelector('h3')?.textContent.trim() === 'Report restrictions');
      mark(restrictions, 'vs-history-restrictions');
      const firstSource = body.querySelector('button[aria-pressed]');
      mark(firstSource?.parentElement.parentElement, 'vs-history-sources');
      for (const list of body.querySelectorAll('ol')) {
        mark(list, 'vs-history-timeline'); mark(list.closest('section'), 'vs-history-records');
      }
      const emptyTitle = [...(restrictions?.querySelectorAll('div') || [])].find(d => d.children.length === 0 && d.textContent.trim() === 'Never restricted');
      mark(emptyTitle?.parentElement, 'vs-history-unrestricted');
    }
    const serversPage = /^\/servers\/?$/.test(location.pathname);
    main.classList.toggle('vs-servers', serversPage);
    if (serversPage) {
      mark(main.firstElementChild, 'vs-servers-head');
      const refresh = [...main.firstElementChild.querySelectorAll('button')].find(b => b.textContent.trim() === 'Refresh');
      if (refresh) {
        mark(refresh, 'vs-servers-refresh');
        setAttr(refresh, 'aria-label', 'Refresh servers');
        refresh.title = 'Refresh servers';
        mark(refresh.parentElement, 'vs-servers-controls');
      }

      const body = mark(main.children[1], 'vs-servers-body');
      updateServerFilters(main,body);
    }
    const discordSearch = main.querySelector('#dl-q');
    main.classList.toggle('vs-discord-lookup', !!discordSearch);
    if (discordSearch) {
      mark(main.firstElementChild, 'vs-discord-head');
      const searchPanel = mark(discordSearch.closest('section'), 'vs-discord-search');
      mark(searchPanel?.parentElement, 'vs-discord-body');
      mark(discordSearch.parentElement, 'vs-discord-field');
      for (const section of searchPanel?.parentElement.children || []) {
        if (section !== searchPanel) mark(section, 'vs-discord-results');
      }
    }
    const reportsPage = /^\/reports\/?$/.test(location.pathname);
    main.classList.toggle('vs-player-reports', reportsPage);
    if (reportsPage) {
      mark(main.firstElementChild, 'vs-reports-head');
      mark(main.children[1], 'vs-reports-body');
      mark(main.querySelector('[role="tablist"]'), 'vs-reports-tabs');
      const archive = [...main.querySelectorAll('table')].find(t => t.caption?.textContent.includes('Every decided report'));
      if (archive) {
        mark(archive, 'vs-reports-table');
        mark(archive.parentElement, 'vs-reports-table-scroll');
        const panel = mark(archive.parentElement.parentElement, 'vs-reports-archive');
        mark(panel.firstElementChild, 'vs-reports-filters');
        mark(panel.querySelector('input')?.parentElement, 'vs-reports-filter-field');
        const density=mark(panel.querySelector('[aria-label="Row density"]'), 'vs-reports-density');
        archive.classList.toggle('vs-reports-compact',[...(density?.querySelectorAll('button')||[])].some(b=>b.textContent.trim()==='Compact'&&b.getAttribute('aria-pressed')==='true'));
      }

      for(const section of main.querySelectorAll('section'))if(section.querySelector('h3')?.textContent.trim()==='Information requested'){
        mark(section,'vs-report-followup');const list=section.lastElementChild?.firstElementChild;mark(list,'vs-report-followup-list');
        for(const entry of list?.children||[]){
          mark(entry,'vs-report-followup-entry');
          for(const child of entry.children){
            const text=child.textContent.trim();
            child.classList.toggle('vs-followup-author',/^Asked by\b/i.test(text) && child===entry.firstElementChild);
            child.classList.toggle('vs-report-followup-reply',/^Reporter replied\b/i.test(text) && !!child.children.length);
            child.classList.toggle('vs-report-followup-deadline',/^Waiting for a reply until/i.test(text));
          }
        }
      }
      const columns = main.children[1]?.querySelector('.vd-cols');
      if(!columns)main.querySelector('.vs-report-nav')?.remove();
      mark(columns, 'vs-reports-columns');
      mark(columns?.firstElementChild, 'vs-reports-queue');
      mark(columns?.children[1], 'vs-reports-review');
      const review = columns?.children[1]?.firstElementChild;
      const populated=!!review?.querySelector('a[href^="/lookup/"]');
      columns?.classList.toggle('vs-reports-populated',populated);
      if (populated) {
        mark(review, 'vs-report-sheet');
        mark(review.children[0], 'vs-report-identity');
        mark(review.children[1], 'vs-report-actions');
        mark(review.children[2], 'vs-report-statement');
        updateReviewPortraits(review);
        updateReviewStatus(review);
        updateReportQueue(columns,review);
        const restrictions = [...review.querySelectorAll('section')].find(n => n.querySelector('h3')?.textContent.trim() === 'Report restrictions');
        if (!restrictions)review.querySelector('.vs-report-context-toggle')?.remove();
        if (restrictions) {
          mark(restrictions, 'vs-report-context');
          let toggle = review.querySelector('.vs-report-context-toggle');
          if (!toggle) {
            toggle = document.createElement('button');
            toggle.type = 'button'; toggle.className = 'vs-report-context-toggle';
            toggle.textContent = 'Report restrictions'; toggle.setAttribute('aria-expanded','false');
            toggle.addEventListener('click', () => {
              const panel=review.querySelector('.vs-report-context');
              const start=panel?.getBoundingClientRect().height;
              if(panel?.vsSlide){
                panel.vsSlide.cancel();
                panel.style.removeProperty('display');
              }
              const open = review.classList.toggle('vs-report-context-open');
              if(panel?.animate && window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches){
                const end=panel.getBoundingClientRect().height;
                if(!open)panel.style.setProperty('display','block','important');
                panel.vsSlide=panel.animate([
                  {height:start+'px',opacity:open?0:1,overflow:'hidden'},
                  {height:end+'px',opacity:open?1:0,overflow:'hidden'}
                ],{duration:230,easing:'ease-out'});
                panel.vsSlide.onfinish=()=>{
                  if(!open)panel.style.removeProperty('display');
                  panel.vsSlide=null;
                };
              }
              toggle.setAttribute('aria-expanded', String(open));
            });
            review.insertBefore(toggle, restrictions);
          }
        }
      }else if(columns?.firstElementChild)updateReportQueue(columns,null);

    }
    const conversation = main.querySelector('[role="tablist"][aria-label="Ticket messages"]')?.closest('section');
    const inspector = main.querySelector('section[aria-label="Ticket details"]');
    main.classList.toggle('vs-ticket-view', !!conversation && !!inspector);
    if (!conversation || !inspector) main.classList.remove('vs-imessage','vs-im-details-open');
    if (conversation && inspector) {
      mark(conversation, 'vs-conversation'); mark(inspector, 'vs-ticket-inspector');
      const grid = mark(conversation.parentElement, 'vs-ticket-workspace');
      const flow = mark(grid.parentElement, 'vs-ticket-flow');
      mark(flow?.parentElement, 'vs-ticket-view-body');
      mark(main.querySelector('nav[aria-label="Breadcrumb"]')?.parentElement, 'vs-ticket-view-head');
      mark(main.querySelector('[aria-label="Service levels"]'), 'vs-ticket-sla');
      updateTicketNotices(main,flow,grid);
      mark(conversation.querySelector('[role=tablist][aria-label="Ticket messages"]').parentElement, 'vs-conversation-tabs');
      mark(conversation.querySelector('[aria-label="Show in the conversation"]'), 'vs-message-filters');
      const list = mark(conversation.querySelector('ol'), 'vs-message-list');
      mark(list?.parentElement, 'vs-message-scroll');
      mark(conversation.querySelector('[aria-label="Reply"]'), 'vs-ticket-reply');
      for (const row of list?.children || []) {
        const isMessage = ['row', 'row-reverse'].includes(row.style.flexDirection) && !!row.querySelector(':scope > div');
        row.classList.toggle('vs-message-event', !isMessage);
        row.classList.toggle('vs-message-row', isMessage);
        if (!isMessage) continue;
        const outgoing = row.style.flexDirection === 'row-reverse';
        row.classList.toggle('vs-message-out', outgoing);
        const group = mark(row.querySelector(':scope > div'), 'vs-message-group');
        if (!group) continue;
        mark(group.firstElementChild, 'vs-message-meta');
        // Quoted replies insert a preview between the sender and bubble.
        // Identify the native painted body, rather than relying on child order.
        for (const node of group.querySelectorAll('[class*="vs-message-"]')) {
          for (const cls of [...node.classList]) if (/^vs-message-(bubble|cluster|piece|content|actions|quote)$/.test(cls)) node.classList.remove(cls);
        }
        const bubble = mark([...group.children].filter(el => el.tagName === 'DIV' && el.style.background && el.style.padding).pop(), 'vs-message-bubble');
        if (bubble) for (const child of group.children) {
          if (child !== bubble && child !== group.firstElementChild) mark(child, 'vs-message-quote');
        }
        if (bubble) {
          const internal = /warning|caution/.test(bubble.style.background) || /\b(internal note|private note)\b/i.test(group.firstElementChild?.textContent || '');
          row.classList.toggle('vs-message-note', internal);
          const replies = bubble.querySelectorAll('button[aria-label="Reply to this message"]');
          const pieces = new Set();
          if (replies.length > 1) for (const button of replies) {
            let piece = button;
            while (piece.parentElement && piece.parentElement !== bubble) piece = piece.parentElement;
            if (piece.parentElement === bubble) pieces.add(piece);
          }
          const clustered = pieces.size > 1;
          bubble.classList.toggle('vs-message-cluster', clustered);
          if (clustered) {
            bubble.classList.remove('vs-message-content', 'vs-message-actions');
            for (const piece of pieces) mark(piece, 'vs-message-piece');
          }
          if (!clustered) {
            mark(bubble.firstElementChild, 'vs-message-content');
            if (bubble.children.length > 1) mark(bubble.lastElementChild, 'vs-message-actions');
          } else {
            for (const piece of pieces) piece.classList.remove('vs-message-content', 'vs-message-actions');
          }
        }
      }
      for (const section of inspector.querySelectorAll(':scope > div > section')) {
        for (const field of section.children) if (field.style.display === 'grid') mark(field, 'vs-ticket-field');
      }
    }
    if (conversation && inspector) modernMessaging(main, conversation, inspector);
    const statistics = main.querySelector('table[aria-label="Recent infractions"]') || [...main.querySelectorAll('table')].find(t => t.querySelector('caption')?.textContent.trim() === 'Recent infractions');
    const isStats = !!statistics && main.querySelector('h1')?.textContent.trim() === 'LiveShield statistics';
    main.classList.toggle('vs-stats', !!isStats);
    if (isStats) {
      const head = mark(main.querySelector('nav[aria-label="Breadcrumb"]')?.parentElement, 'vs-stats-head');
      const body = mark(main.children[1], 'vs-stats-body');
      mark(body?.children[0], 'vs-stats-metrics');
      const columns = mark(body?.children[1], 'vs-stats-columns');
      for (const col of columns?.children || []) mark(col, 'vs-stats-column');
      mark(columns?.children[0]?.children[0], 'vs-stats-chart');
      mark(statistics.parentElement, 'vs-stats-table-scroll');
      mark(statistics.parentElement.parentElement, 'vs-stats-records');
      mark(columns?.children[1]?.children[0], 'vs-stats-queues');
      mark(columns?.children[1]?.children[1], 'vs-stats-activity');
      mark(head?.querySelector('select')?.parentElement.parentElement, 'vs-stats-controls');
    }
    const ticketTable = main.hasAttribute('data-vs-moderation') ? null : [...main.querySelectorAll('table')].find(t => {
      const headings = [...t.querySelectorAll('thead th')].map(h => h.textContent.trim().toUpperCase());
      return headings.includes('SUBJECT') && headings.includes('STATUS') && headings.includes('REQUESTER');
    });
    main.classList.toggle('vs-tickets', !!ticketTable);
    if (ticketTable) {
      const scroll = mark(ticketTable.parentElement, 'vs-ticket-scroll');
      const panel = mark(scroll.parentElement, 'vs-ticket-panel');
      mark(panel.parentElement.parentElement, 'vs-ticket-content');
      const filters = mark(scroll.previousElementSibling, 'vs-ticket-filters');
      mark(main.querySelector('nav[aria-label="Breadcrumb"]')?.parentElement, 'vs-ticket-head');
      const advanced = ['Type','Team','Tag','Channel'];
      for (const select of filters.querySelectorAll('select')) {
        const label = select.getAttribute('aria-label');
        mark(select.parentElement, 'vs-filter-' + label?.toLowerCase());
        if (advanced.includes(label)) mark(select.parentElement, 'vs-filter-extra');
      }
      mark(filters.querySelector('input:not([type="checkbox"])')?.parentElement, 'vs-ticket-search');
      mark(filters.querySelector('input[type="checkbox"]')?.closest('label'), 'vs-filter-extra');
      let more = filters.querySelector('.vs-more-filters');
      if (!more) {
        more = document.createElement('button'); more.type = 'button'; more.className = 'vs-more-filters';
        more.setAttribute('aria-expanded', 'false');
        more.addEventListener('click', () => {
          const open = filters.classList.toggle('vs-filters-open');
          more.setAttribute('aria-expanded', String(open));
        });
        filters.append(more);
      }
      const active = [...filters.querySelectorAll('.vs-filter-extra select')].filter(s => s.selectedIndex > 0).length + (filters.querySelector('.vs-filter-extra input[type="checkbox"]')?.checked ? 1 : 0);
      const caption = 'More filters' + (active ? ' · ' + active : '');
      if (more.textContent !== caption) more.textContent = caption;
      mark(ticketTable, 'vs-dispatch-table');
      const headings = [...ticketTable.querySelectorAll('thead tr:first-child > *')].map(h => h.textContent.trim().toLowerCase());
      for (const row of ticketTable.tBodies[0]?.rows || []) {
        if (row.querySelector('td[colspan]')) continue;
        mark(row, 'vs-dispatch-card');
        for (const [i, cell] of [...row.cells].entries()) {
          cell.classList.remove('vs-ticket-secondary');
          const field = headings[i] || 'select';
          mark(cell, 'vs-dispatch-' + field.replace(/[^a-z]/g, ''));
          if (field === 'priority') {
            const value = cell.textContent.trim().toLowerCase();
            const key = /urgent/.test(value) ? 'urgent' : /high/.test(value) ? 'high' : /medium/.test(value) ? 'medium' : /low/.test(value) ? 'low' : /triage/.test(value) ? 'triage' : 'none';
            if (cell.dataset.vsPriority !== key) cell.dataset.vsPriority = key;
          }
          if (field === 'sla') {
            const missing = !cell.textContent.trim() || /^[—–-]$/.test(cell.textContent.trim());
            cell.classList.toggle('vs-dispatch-no-sla', missing);
          }
          if (field === 'status') {
            const status = cell.textContent.trim();
            const key = /new/i.test(status) ? 'new' : /on hold/i.test(status) ? 'hold' :
              /closed/i.test(status) ? 'closed' : /solved|completed/i.test(status) ? 'solved' :
              /waiting|pending|monitoring|verification/i.test(status) ? 'pending' : /open/i.test(status) ? 'open' : 'other';
            if (row.dataset.vsStatus !== key) row.dataset.vsStatus = key;
          }

          if (cell.title !== cell.textContent.trim()) cell.title = cell.textContent.trim();
        }
      }
      ticketTable.classList.toggle('vs-ticket-empty', !!ticketTable.querySelector('tbody td[colspan]'));
    }
    // Native informational badges, not capsule buttons, inputs or content cards.
    for (const badge of document.querySelectorAll('main span[style], [role="dialog"] span[style]')) {
      if (badge.style.display !== 'inline-flex' || badge.style.height !== '18px' || !badge.style.fontSize) continue;
      // These cells already supply their own status, priority and clock treatments.
      if (badge.closest('td.vs-dispatch-status,td.vs-dispatch-priority,td.vs-dispatch-sla')) {
        badge.classList.remove('vs-modern-badge', 'vs-dispatch-priority');
        delete badge.dataset.vsPriority;
        continue;
      }
      mark(badge, 'vs-modern-badge');
      const text = badge.textContent.trim().toLowerCase();
      const priority = /^(none|low|medium|high|urgent|awaiting triage)$/.test(text);
      badge.classList.toggle('vs-dispatch-priority', priority);
      if (priority) {
        const key = text === 'awaiting triage' ? 'triage' : text;
        if (badge.dataset.vsPriority !== key) badge.dataset.vsPriority = key;
      }
    }
    const composer = document.querySelector('[role="dialog"][aria-label="Raise a task"]');
    if (composer && composer.querySelector('#t-type') && composer.querySelector('#t-title')) {
      mark(composer, 'vs-composer');
      const form = composer.querySelector('#t-type').closest('[role="dialog"] > div > div');
      if (form) {
        mark(form, 'vs-compose-grid'); mark(form.parentElement, 'vs-compose-scroll');
        for (const group of form.children) {
          const label = group.querySelector(':scope > label')?.textContent.trim().replace(/\s*\*$/, '');
          const key = {Type:'type', Title:'title', Remarks:'remarks', Priority:'priority', 'Assign to':'assign', Due:'due'}[label];
          if (key) mark(group, 'vs-compose-' + key);
          const last = group.lastElementChild;
          if (last?.tagName === 'DIV' && !last.children.length && last.textContent.trim()) mark(last, 'vs-compose-hint');
        }
      }
    }
    const detailHead = main.querySelector('h1')?.closest('main > div');
    if (detailHead) detailHead.classList.toggle('vs-detail-head', !!detailHead.querySelector('nav[aria-label="Breadcrumb"]'));
    const caseSection = main.querySelector('section:has(select[aria-label="Priority"]):has(dl):has(ol)');
    main.classList.toggle('vs-case-page', !!caseSection);
    if (caseSection) {
      mark(detailHead, 'vs-case-head');
      mark(caseSection, 'vs-case'); mark(caseSection.parentElement, 'vs-case-wrap');
      const fields = caseSection.querySelector('dl');
      const meta = fields?.parentElement;
      mark(meta, 'vs-case-meta'); mark(fields?.nextElementSibling, 'vs-case-remarks');
      mark(caseSection.querySelector('ol')?.parentElement, 'vs-case-activity');
      mark(caseSection.querySelector('select[aria-label="Priority"]')?.closest('section > div'), 'vs-case-actions');
    }
    const views = main.querySelector('[aria-label="Task view"]');
    const tasks = !!views;
    main.classList.toggle('vs-tasks', tasks);
    // Remove page-specific markers after SPA navigation reuses the main container.
    if (!tasks) {
      main.querySelectorAll('[class*="vs-task"],.vs-status,.vs-counts,.vs-raise,.vs-empty,.vs-empty-grid').forEach(el => {
        for (const cls of [...el.classList]) if (/^vs-(task|status|counts|raise|empty)/.test(cls)) el.classList.remove(cls);
      });
      return;
    }
    mark(views, 'vs-task-views'); mark(views.parentElement, 'vs-task-body');
    const heading = main.querySelector('h1');
    const head = heading?.closest('main > div');
    mark(head, 'vs-task-head');
    if (heading) mark(heading.parentElement.parentElement.children[1], 'vs-counts');
    const raise = head && [...head.querySelectorAll('button')].find(b => b.textContent.trim() === 'Raise task');
    mark(raise, 'vs-raise');
    const status = views.nextElementSibling;
    if (status?.querySelector('button[aria-pressed]')) mark(status, 'vs-status');
    const grid = status?.nextElementSibling;
    if (grid) {
      // Only tag the verified empty-state card; real task cards retain their contents.
      const empty = [...grid.children].find(el => /^Nothing active here/.test(el.textContent.trim()));
      grid.classList.toggle('vs-empty-grid', !!empty);
      if (empty) mark(empty, 'vs-empty');
    }
  }
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','aria-hidden','aria-current','aria-pressed','aria-selected','aria-label','data-collapsed','aria-valuenow','aria-valuetext','aria-valuemin','aria-valuemax','datetime','aria-disabled']});
  window.addEventListener('popstate', schedule);
  document.addEventListener('change', schedule);
  update();
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Toggle Volute skin', () => { enabled = !enabled; update(); });
  }
})();
