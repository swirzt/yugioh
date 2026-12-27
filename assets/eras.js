// Viaje por las Eras (Proxies): 7 etapas históricas de Yu-Gi-Oh! (21 mazos, guía de juego en español,
// reglas progresivas por Master Rule, buscador de staples repetidas e impresor de proxies A4 59x86 mm).
// Datos: data/eras/mazos.json, data/eras/cartas.json, data/eras/guias.json.

async function getJSON(path){
  const r=await fetch(path,{cache:'no-cache'});
  if(!r.ok)throw new Error(path+' respondió '+r.status);
  return r.json();
}

async function boot(){
  const [mazosDoc,cartasDoc,guiasDoc]=await Promise.all([
    getJSON('data/eras/mazos.json'),
    getJSON('data/eras/cartas.json'),
    getJSON('data/eras/guias.json'),
  ]);
  start({
    eras:mazosDoc.eras,
    erasById:Object.fromEntries(mazosDoc.eras.map(e=>[e.id,e])),
    decks:mazosDoc.mazos,
    cartas:(cartasDoc&&cartasDoc.cartas)||{},
    guias:(guiasDoc&&guiasDoc.guias)||{},
  });
}

function start(DATA){
  const TYPES=[
    ['normal','Monstruos normales'],
    ['effect','Monstruos de efecto'],
    ['ritual','Monstruos de Ritual'],
    ['pendulum','Monstruos Péndulo'],
    ['spell','Magias'],
    ['trap','Trampas'],
    ['fusion','Extra · Fusión'],
    ['synchro','Extra · Synchro'],
    ['xyz','Extra · Xyz'],
    ['link','Extra · Link'],
  ];
  const EXTRA_TYPES=new Set(['fusion','synchro','xyz','link']);
  const MAIN_MON_TYPES=new Set(['normal','effect','ritual','pendulum']);
  const ARROW_MAP={
    'Top-Left':'↖','Top':'↑','Top-Right':'↗',
    'Left':'←','Right':'→',
    'Bottom-Left':'↙','Bottom':'↓','Bottom-Right':'↘'
  };

  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const slug=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

  const api=n=>'https://db.ygoprodeck.com/api/v7/cardinfo.php?name='+encodeURIComponent(n);
  const fullImg=id=>'https://images.ygoprodeck.com/images/cards/'+id+'.jpg';
  const cropImg=id=>'https://images.ygoprodeck.com/images/cards_cropped/'+id+'.jpg';
  const wiki=n=>'https://yugipedia.com/wiki/'+encodeURIComponent(n.replace(/ /g,'_'));

  // Índice global de dónde se usa cada carta (para ver staples que se repiten entre eras!)
  const USAGE={}; // { cardName: { eras: Set<eraId>, decks: [{k, era, name, corto, q}], maxQ } }
  for(const [k,d] of Object.entries(DATA.decks)){
    for(const c of d.cards){
      const u=USAGE[c.n]||(USAGE[c.n]={eras:new Set(),decks:[],maxQ:0});
      u.eras.add(d.era);
      u.decks.push({k,era:d.era,name:d.name,corto:d.corto,q:c.q});
      if(c.q>u.maxQ)u.maxQ=c.q;
    }
  }

  // Persistencia local: checkboxes de proxies armados y artes alternos
  let state={};try{state=JSON.parse(localStorage.getItem('ygo-eras-check')||'{}')}catch(e){}
  const save=()=>{try{localStorage.setItem('ygo-eras-check',JSON.stringify(state))}catch(e){}};

  let artPref={};try{artPref=JSON.parse(localStorage.getItem('ygo-art')||'{}')}catch(e){}
  const saveArt=()=>{try{localStorage.setItem('ygo-art',JSON.stringify(artPref))}catch(e){}};

  let proxyLang='es';try{const pl=localStorage.getItem('ygo-eras-proxy-lang');if(pl==='en'||pl==='es')proxyLang=pl}catch(e){}
  const saveProxyLang=()=>{try{localStorage.setItem('ygo-eras-proxy-lang',proxyLang)}catch(e){}};

  // Preferencias de revisión ES por carta y marcas de "se lee mal" para revisar scans
  let scanPref={};try{scanPref=JSON.parse(localStorage.getItem('ygo-eras-scan-pref')||'{}')}catch(e){}
  const saveScanPref=()=>{try{localStorage.setItem('ygo-eras-scan-pref',JSON.stringify(scanPref))}catch(e){}};

  let badScans={};try{badScans=JSON.parse(localStorage.getItem('ygo-eras-bad-scans')||'{}')}catch(e){}
  const saveBadScans=()=>{try{localStorage.setItem('ygo-eras-bad-scans',JSON.stringify(badScans))}catch(e){}};

  function esScanList(cardName){
    const info=DATA.cartas[cardName];
    if(!info)return [];
    if(Array.isArray(info.imgs_es)&&info.imgs_es.length)return info.imgs_es;
    return info.img_es?[{u:info.img_es,y:'',w:0,h:0}]:[];
  }
  function esScanIndex(cardName){
    const list=esScanList(cardName);
    if(!list.length)return 0;
    const saved=scanPref[cardName];
    if(!saved)return 0;
    const idx=list.findIndex(x=>x.u===saved);
    return idx>=0?idx:0;
  }
  function getEsScan(cardName){
    const list=esScanList(cardName);
    if(!list.length)return null;
    return list[esScanIndex(cardName)];
  }
  function proxyImg(cardName,lang){
    const id=getArtId(cardName);
    if(lang==='es'){
      const sc=getEsScan(cardName);
      if(sc&&sc.u)return sc.u;
    }
    return id?fullImg(id):'';
  }

  function artList(cardName){
    const info=DATA.cartas[cardName];
    if(!info)return [];
    if(Array.isArray(info.artes)&&info.artes.length)return info.artes;
    return info.id?[info.id]:[];
  }
  function artIndex(cardName){
    const list=artList(cardName);
    if(!list.length)return 0;
    const saved=artPref[cardName];
    const idx=saved?list.indexOf(String(saved)):0;
    return idx>=0?idx:0;
  }
  function getArtId(cardName){
    const list=artList(cardName);
    if(!list.length)return '';
    return list[artIndex(cardName)];
  }
  function cycleArt(cardName,delta=1){
    const list=artList(cardName);
    if(list.length<2)return;
    const nextIdx=(artIndex(cardName)+delta+list.length)%list.length;
    const nextId=list[nextIdx];
    artPref[cardName]=nextId;
    saveArt();
    const src=cropImg(nextId);
    document.querySelectorAll('img[data-art-img]').forEach(el=>{
      if(el.dataset.artImg===cardName){el.src=src;el.hidden=false}
    });
    document.querySelectorAll('[data-art-label]').forEach(el=>{
      if(el.dataset.artLabel===cardName){
        el.textContent=el.dataset.artFormat==='short'?`⇄ ${nextIdx+1}/${list.length}`:`Arte ${nextIdx+1}/${list.length}`;
      }
    });
    document.querySelectorAll('a[data-art-full]').forEach(el=>{
      if(el.dataset.artFull===cardName)el.href=fullImg(nextId);
    });
  }

  // Descarga .ydk
  function buildYdk(k){
    const d=DATA.decks[k],main=[],extra=[];
    for(const c of d.cards){
      const raw=(DATA.cartas[c.n]&&DATA.cartas[c.n].id)||'';
      if(!raw)continue;
      const cid=String(parseInt(raw,10));
      const dst=c.part==='main'?main:extra;
      for(let i=0;i<c.q;i++)dst.push(cid);
    }
    return ['#created by Viaje por las Eras - '+d.name,'#main',...main,'#extra',...extra,'!side',''].join('\n');
  }
  function downloadYdk(k){
    const d=DATA.decks[k];
    const blob=new Blob([buildYdk(k)],{type:'text/plain;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download=slug(d.era+'-'+d.name)+'.ydk';
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  // Estado de navegación
  let eraId=DATA.eras[0].id;
  let tab='guia'; // 'guia' | 'reglas' | 'staples' | <deckKey>
  let guideDeck=null;
  let guideSub='estrategia';
  const handSel={};
  const sitSel={};
  const rivalSel={};
  const cardFilterState={q:'',f:'all'};
  const staplesState={q:'',era:'all',frame:'all',onlyShared:true};
  const reviewState={q:'',era:'E1',filter:'all',size:'normal'};

  try{
    const se=localStorage.getItem('ygo-eras-era');
    if(se&&DATA.erasById[se])eraId=se;
    const st=localStorage.getItem('ygo-eras-tab');
    if(st&&(st==='guia'||st==='reglas'||st==='staples'||st==='revisar'||DATA.decks[st]))tab=st;
    const sg=localStorage.getItem('ygo-eras-guide-deck');
    if(sg&&DATA.decks[sg]&&DATA.decks[sg].era===eraId)guideDeck=sg;
    const ss=localStorage.getItem('ygo-eras-guide-sub');
    if(ss&&['estrategia','jugar','cartas','rival'].includes(ss))guideSub=ss;
  }catch(e){}

  function applyHash(){
    const h=location.hash;
    if(!h)return;
    const mEra=h.match(/^#(E[1-7])(?:-(guia|reglas))?$/);
    if(mEra&&DATA.erasById[mEra[1]]){
      eraId=mEra[1];
      tab=mEra[2]||'guia';
      guideDeck=null;
      return;
    }
    const mGuide=h.match(/^#guia-(E[1-7][A-C])$/);
    if(mGuide&&DATA.decks[mGuide[1]]){
      eraId=DATA.decks[mGuide[1]].era;
      tab='guia';
      guideDeck=mGuide[1];
      return;
    }
    const mDeck=h.match(/^#(E[1-7][A-C])$/);
    if(mDeck&&DATA.decks[mDeck[1]]){
      eraId=DATA.decks[mDeck[1]].era;
      tab=mDeck[1];
      return;
    }
    if(h==='#staples'){tab='staples';return}
    if(h==='#revisar'){tab='revisar';return}
  }
  applyHash();

  function syncHash(){
    let next='#'+eraId;
    if(tab==='staples')next='#staples';
    else if(tab==='revisar')next='#revisar';
    else if(tab==='reglas')next='#'+eraId+'-reglas';
    else if(tab==='guia')next=guideDeck?'#guia-'+guideDeck:'#'+eraId+'-guia';
    else if(DATA.decks[tab])next='#'+tab;
    if(location.hash!==next){
      try{history.replaceState(null,'',next)}catch(e){}
    }
    try{
      localStorage.setItem('ygo-eras-era',eraId);
      localStorage.setItem('ygo-eras-tab',tab);
      if(guideDeck)localStorage.setItem('ygo-eras-guide-deck',guideDeck);
      else localStorage.removeItem('ygo-eras-guide-deck');
      localStorage.setItem('ygo-eras-guide-sub',guideSub);
    }catch(e){}
  }
  window.addEventListener('hashchange',()=>{applyHash();render()});

  function deckColor(k){
    return (DATA.decks[k]&&DATA.decks[k].color)||DATA.erasById[eraId].color||'var(--a)';
  }

  function cardStatsLine(info){
    if(!info)return '';
    const parts=[`<span>${esc(info.tipo)}</span>`];
    if(info.lvl!=null)parts.push(`<span>Nivel ${info.lvl}</span>`);
    if(info.rank!=null)parts.push(`<span>Rango ${info.rank}</span>`);
    if(info.linkval!=null){
      const arr=(info.linkmarkers||[]).map(m=>ARROW_MAP[m]||m).join('');
      parts.push(`<span class="link-arrows">LINK-${info.linkval}${arr?' '+arr:''}</span>`);
    }
    if(info.scale!=null)parts.push(`<span>Escala ${info.scale}</span>`);
    if(info.atr)parts.push(`<span>${esc(info.atr)}</span>`);
    if(info.raza)parts.push(`<span>${esc(info.raza)}</span>`);
    if(info.atk!==undefined){
      const atkTxt=info.frame==='link'?`ATK ${esc(info.atk)}`:`ATK ${esc(info.atk)} / DEF ${esc(info.def)}`;
      parts.push(`<span class="stat-atk">${atkTxt}</span>`);
    }
    return `<div class="cstats">${parts.join(' · ')}</div>`;
  }

  function cardTip(cardName,deckKey){
    const g=deckKey&&DATA.guias[deckKey];
    if(g&&g.tips_cartas&&g.tips_cartas[cardName])return g.tips_cartas[cardName];
    const info=DATA.cartas[cardName];
    return info?info.tip:'';
  }

  function cardChip(cardName,deckKey){
    const info=DATA.cartas[cardName];
    const frame=info?info.frame:'effect';
    const atk=info&&info.atk!==undefined?(info.frame==='link'?`<small>${esc(info.atk)} L${info.linkval}</small>`:`<small>${esc(info.atk)}/${esc(info.def)}</small>`):'';
    return `<button type="button" class="cchip" style="--t:var(--${frame})" data-card="${esc(cardName)}" data-deck="${esc(deckKey||'')}">${esc(cardName)}${atk}</button>`;
  }

  function thumbHtml(cardName,deckKey,sizeCls){
    const info=DATA.cartas[cardName];
    const aid=getArtId(cardName);
    if(!info||!aid)return '';
    return `<button type="button" class="art-thumb-btn" data-card="${esc(cardName)}" data-deck="${esc(deckKey||'')}" title="Ver ficha en español de ${esc(cardName)}"><img class="art-thumb ${sizeCls}" style="--t:var(--${info.frame})" data-art-img="${esc(cardName)}" src="${cropImg(aid)}" alt="${esc(cardName)}" loading="lazy" onerror="this.hidden=true"></button>`;
  }

  function artSwitchBtn(cardName){
    const list=artList(cardName);
    if(list.length<2)return '';
    const idx=artIndex(cardName);
    return `<button type="button" class="art-switch" data-art-cycle="${esc(cardName)}" data-art-label="${esc(cardName)}" data-art-format="short" title="Cambiar al arte alterno (se recuerda en este navegador)">⇄ ${idx+1}/${list.length}</button>`;
  }

  function links(c,deckKey){
    const info=DATA.cartas[c.n];
    const hasEs=Boolean(info);
    const fullId=hasEs?getArtId(c.n):'';
    const esUrl=info&&info.img_es;
    return `<span class="links">${hasEs?`<button type="button" class="link-es" data-card="${esc(c.n)}" data-deck="${esc(deckKey||'')}">Texto ES</button>`:''}${esUrl?`<a href="${esUrl}" target="_blank" rel="noopener">Carta ES</a>`:''}${fullId?`<a href="${fullImg(fullId)}" data-art-full="${esc(c.n)}" target="_blank" rel="noopener">Carta EN</a>`:''}<a href="${wiki(c.n)}" target="_blank" rel="noopener">Wiki</a></span>`;
  }

  function reuseBadge(cardName,currentEraId){
    const u=USAGE[cardName];
    if(!u)return '';
    const otherEras=[...u.eras].filter(e=>e!==currentEraId).sort();
    const otherDecks=u.decks.filter(x=>x.era===currentEraId);
    const parts=[];
    if(otherDecks.length>1)parts.push(`en ${otherDecks.length} mazos de esta era`);
    if(otherEras.length)parts.push(`se reutiliza en ${otherEras.map(e=>DATA.erasById[e].orden+'°').join(', ')} etapa`);
    if(!parts.length)return '';
    return `<span class="reuse-tag">Proxy reutilizable · ${esc(parts.join(' · '))}</span>`;
  }

  // ===== Modal de detalle de carta en español =====
  const modal=document.getElementById('card-modal');
  function openCardModal(cardName,deckKey){
    const info=DATA.cartas[cardName];
    if(!info||!modal)return;
    const deck=deckKey&&DATA.decks[deckKey];
    const deckCard=deck&&deck.cards.find(c=>c.n===cardName);
    const tip=cardTip(cardName,deckKey);
    const artes=artList(cardName);
    const idx=artIndex(cardName);
    const curId=getArtId(cardName);
    const u=USAGE[cardName];
    const matCls=info.frame?'mat-'+info.frame:'';

    modal.innerHTML=`<div class="cm-inner" style="--t:var(--${info.frame})">
      <div class="cm-top">
        <div>
          <div class="eyebrow">${esc(info.tipo)}${deckCard?` · ${deckCard.q}× en ${esc(deck.name)}`:''}</div>
          <h3>${esc(info.nombre_es||cardName)}</h3>
          ${info.nombre_es&&info.nombre_es!==cardName?`<div class="mono" style="margin-top:2px">${esc(cardName)}</div>`:''}
        </div>
        <button type="button" class="cm-close" aria-label="Cerrar">&times;</button>
      </div>
      ${cardStatsLine(info)}
      ${info.mat?`<div class="cmat ${matCls}">Materiales: ${esc(info.mat)}</div>`:''}
      <div class="cm-art-wrap">
        ${curId?`<div class="cm-art-box">
          <img class="cm-art" data-art-img="${esc(cardName)}" src="${cropImg(curId)}" alt="${esc(cardName)}" onerror="this.hidden=true">
          ${artes.length>1?`<div class="cm-art-ctrl">
            <button type="button" class="art-nav" data-art-prev="${esc(cardName)}" aria-label="Arte anterior">←</button>
            <span class="art-count" data-art-label="${esc(cardName)}">Arte ${idx+1}/${artes.length}</span>
            <button type="button" class="art-nav" data-art-next="${esc(cardName)}" aria-label="Arte siguiente">→</button>
          </div>`:''}
        </div>`:''}
        <div class="cm-art-col">
          ${info.pre_errata?`<div class="pre-errata-tag">Texto histórico vigente (pre-errata ${info.pre_errata.anio})</div>`:''}
          <p class="cefecto"><b>Qué hace:</b> ${esc(info.efecto)}</p>
          ${info.ojo?`<div class="cojo"><b>Ojo / Reglas:</b> ${esc(info.ojo)}</div>`:''}
          ${tip?`<p class="ctip"><b>Tip${deckKey?' en este mazo':''}:</b> ${esc(tip)}</p>`:''}
          ${u&&u.decks.length>1?`<p class="ctip"><b>Aparece en:</b> ${u.decks.map(x=>esc(`${x.corto} (${x.era}) ×${x.q}`)).join(' · ')}</p>`:''}
        </div>
      </div>
      <div class="ccard-foot">
        ${info.img_es?`<a href="${info.img_es}" target="_blank" rel="noopener">Ver carta oficial ES</a> · `:''}
        ${curId?`<a href="${fullImg(curId)}" data-art-full="${esc(cardName)}" target="_blank" rel="noopener">Ver carta EN</a> · `:''}
        <a href="${wiki(cardName)}" target="_blank" rel="noopener">Yugipedia</a> ·
        <a href="${api(cardName)}" target="_blank" rel="noopener">API YGOPRODeck</a>
      </div>
    </div>`;

    modal.querySelector('.cm-close').onclick=()=>modal.close();
    const prev=modal.querySelector('[data-art-prev]');
    const next=modal.querySelector('[data-art-next]');
    if(prev)prev.onclick=()=>cycleArt(cardName,-1);
    if(next)next.onclick=()=>cycleArt(cardName,1);

    if(typeof modal.showModal==='function'){
      if(!modal.open)modal.showModal();
    }else{
      modal.setAttribute('open','');
    }
  }
  if(modal)modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});

  // ===== Impresor de Proxies A4 (59mm x 86mm, 9 cartas por hoja) =====
  const proxyModal=document.getElementById('proxy-modal');
  const printArea=document.getElementById('print-area');

  function openProxyModal(title,color,entries,deckKey){
    // entries: [{n, q, part}]
    if(!proxyModal)return;
    let mode='all'; // 'all' | 'main' | 'extra' | 'pending'
    const st=(deckKey&&state[deckKey])||{};

    const getCards=()=>{
      const filtered=entries.filter(c=>{
        if(mode==='main')return c.part==='main';
        if(mode==='extra')return c.part==='extra';
        if(mode==='pending')return !st[c.n];
        return true;
      });
      const out=[];
      for(const c of filtered){
        const src=proxyImg(c.n,proxyLang);
        const fallback=getArtId(c.n)?fullImg(getArtId(c.n)):'';
        if(!src&&!fallback)continue;
        for(let i=0;i<c.q;i++)out.push({n:c.n,src:src||fallback,fallback});
      }
      return out;
    };

    const draw=()=>{
      const list=getCards();
      const pages=Math.ceil(list.length/9);
      const hasExtra=entries.some(c=>c.part==='extra');
      const uniqInList=[...new Set(list.map(c=>c.n))];
      const modernErrataNames=uniqInList.filter(n=>{
        const pe=DATA.cartas[n]&&DATA.cartas[n].pre_errata;
        if(!pe)return false;
        return !(proxyLang==='es'&&pe.scan_es_historico);
      });
      const historicScanNames=proxyLang==='es'?uniqInList.filter(n=>DATA.cartas[n]&&DATA.cartas[n].pre_errata&&DATA.cartas[n].pre_errata.scan_es_historico):[];
      proxyModal.innerHTML=`<div class="cm-inner" style="--t:${color};--k:${color}">
        <div class="cm-top">
          <div>
            <div class="eyebrow">Impresor de Proxies · Tamaño oficial Yu-Gi-Oh! (59 × 86 mm)</div>
            <h3>${esc(title)}</h3>
          </div>
          <button type="button" class="cm-close" aria-label="Cerrar">&times;</button>
        </div>
        <div class="proxy-opts">
          <button type="button" class="proxy-opt" data-plang="es" aria-pressed="${proxyLang==='es'}">Español oficial (Wiki ES)</button>
          <button type="button" class="proxy-opt" data-plang="en" aria-pressed="${proxyLang==='en'}">Inglés oficial (YGOPRODeck)</button>
        </div>
        ${deckKey?`<div class="proxy-opts">
          <button type="button" class="proxy-opt" data-pm="all" aria-pressed="${mode==='all'}">Todo el mazo</button>
          <button type="button" class="proxy-opt" data-pm="main" aria-pressed="${mode==='main'}">Solo Main</button>
          ${hasExtra?`<button type="button" class="proxy-opt" data-pm="extra" aria-pressed="${mode==='extra'}">Solo Extra</button>`:''}
          <button type="button" class="proxy-opt" data-pm="pending" aria-pressed="${mode==='pending'}">Solo sin marcar</button>
        </div>`:''}
        <div class="proxy-preview-meta">
          <span><b>${list.length}</b> cartas a imprimir</span>
          <span><b>${pages}</b> ${pages===1?'hoja A4':'hojas A4'} (3×3 por hoja)</span>
        </div>
        ${historicScanNames.length?`<div class="flow-result"><b>Scans históricos pre-errata incluidos:</b> ${historicScanNames.map(n=>esc(DATA.cartas[n].nombre_es||n)).join(', ')} ya salen impresas con su texto original de la época.</div>`:''}
        ${modernErrataNames.length?`<div class="cojo"><b>Ojo · Pre-errata solo en texto:</b> ${modernErrataNames.map(n=>esc(proxyLang==='es'?(DATA.cartas[n].nombre_es||n):n)).join(', ')}. El scan disponible trae la errata moderna, pero en esta etapa se juegan con su regla histórica (ver <b>Reglas de esta era</b>).</div>`:''}
        <p class="note">Al tocar <b>Imprimir / Guardar PDF</b>, elegí papel <b>A4</b>, escala <b>100%</b> (sin "ajustar a página") y márgenes mínimos para que queden del tamaño exacto de un folio Yu-Gi-Oh! (59 × 86 mm).</p>
        ${list.length?`<div class="proxy-grid-mini">${list.map(c=>`<img src="${c.src}" alt="${esc(c.n)}" loading="lazy" onerror="if(this.dataset.fb&&this.src!==this.dataset.fb)this.src=this.dataset.fb" data-fb="${c.fallback}">`).join('')}</div>`:`<p class="note">No hay cartas en esta selección.</p>`}
        <div class="band-actions">
          <button type="button" class="btn btn-accent" id="do-print" ${list.length?'':'disabled'}>Imprimir / Guardar PDF (${list.length} cartas · ${proxyLang.toUpperCase()})</button>
          <button type="button" class="btn" id="cancel-print">Cerrar</button>
        </div>
      </div>`;

      proxyModal.querySelector('.cm-close').onclick=()=>proxyModal.close();
      proxyModal.querySelector('#cancel-print').onclick=()=>proxyModal.close();
      proxyModal.querySelectorAll('[data-plang]').forEach(b=>b.onclick=()=>{proxyLang=b.dataset.plang;saveProxyLang();draw()});
      proxyModal.querySelectorAll('[data-pm]').forEach(b=>b.onclick=()=>{mode=b.dataset.pm;draw()});
      const printBtn=proxyModal.querySelector('#do-print');
      if(printBtn){
        printBtn.onclick=async ()=>{
          printBtn.disabled=true;
          printBtn.textContent='Cargando imágenes en alta resolución...';
          let html='';
          for(let i=0;i<list.length;i+=9){
            const slice=list.slice(i,i+9);
            html+='<div class="print-page">'+slice.map(c=>`<div class="print-card"><img src="${c.src}" alt="${esc(c.n)}" data-fb="${c.fallback}" onerror="if(this.dataset.fb&&this.src!==this.dataset.fb)this.src=this.dataset.fb"></div>`).join('')+'</div>';
          }
          printArea.innerHTML=html;
          const imgs=[...printArea.querySelectorAll('img')];
          await Promise.all(imgs.map(im=>im.complete?Promise.resolve():new Promise(res=>{im.onload=res;im.onerror=res;setTimeout(res,12000)})));
          proxyModal.close();
          window.print();
        };
      }
    };
    draw();
    if(typeof proxyModal.showModal==='function'){
      if(!proxyModal.open)proxyModal.showModal();
    }else{
      proxyModal.setAttribute('open','');
    }
  }
  if(proxyModal)proxyModal.addEventListener('click',e=>{if(e.target===proxyModal)proxyModal.close()});

  // Delegación global de clics en #view
  document.getElementById('view').addEventListener('click',e=>{
    const cyc=e.target.closest('[data-art-cycle]');
    if(cyc){e.stopPropagation();cycleArt(cyc.dataset.artCycle,1);return}
    const btn=e.target.closest('[data-card]');
    if(btn&&!btn.classList.contains('hand-chip')){
      openCardModal(btn.dataset.card,btn.dataset.deck||'');
    }
  });

  // ===== Barra de Eras y Tabs =====
  function renderEraBar(){
    const bar=document.getElementById('era-bar');
    bar.innerHTML=DATA.eras.map(e=>`
      <button type="button" class="era-pill" style="--ek:${e.color}" data-era="${e.id}" aria-current="${e.id===eraId&&tab!=='staples'&&tab!=='revisar'}">
        <b>${esc(e.corto)}</b>
        <span>${esc(e.master_rule.replace(' (pre-MR1)','').replace(' (Revisión 2020)',''))}</span>
      </button>`).join('');
    bar.querySelectorAll('[data-era]').forEach(b=>b.onclick=()=>{
      eraId=b.dataset.era;
      if(tab==='revisar'){
        reviewState.era=eraId;
        syncHash();
        render();
        return;
      }
      if(DATA.decks[tab]&&DATA.decks[tab].era!==eraId){
        tab=DATA.erasById[eraId].mazos[0];
      }else if(tab==='staples'){
        tab='guia';
      }
      guideDeck=null;
      cardFilterState.q='';cardFilterState.f='all';
      syncHash();
      render();
    });
  }

  function renderTabs(){
    const era=DATA.erasById[eraId];
    const t=document.getElementById('tabs');
    const eraDecks=era.mazos;
    const badCnt=Object.keys(badScans).length;
    t.innerHTML=
      `<span class="tlabel">${esc(era.nombre)} · ${esc(era.master_rule)}</span>`+
      `<button class="tab tab-guide" role="tab" style="--k:${era.color}" aria-selected="${tab==='guia'}" data-k="guia"><span class="dot"></span>Guía de juego</button>`+
      `<button class="tab tab-rules" role="tab" style="--k:var(--e)" aria-selected="${tab==='reglas'}" data-k="reglas"><span class="dot"></span>Reglas de esta era</button>`+
      eraDecks.map(k=>{
        const d=DATA.decks[k];
        return `<button class="tab" role="tab" style="--k:${deckColor(k)}" aria-selected="${tab===k}" data-k="${k}"><span class="dot"></span>${esc(d.name)}</button>`;
      }).join('')+
      `<button class="tab" role="tab" style="--k:var(--muted)" aria-selected="${tab==='staples'}" data-k="staples"><span class="dot"></span>Buscador y staples</button>`+
      `<button class="tab tab-review" role="tab" style="--k:var(--warn)" aria-selected="${tab==='revisar'}" data-k="revisar"><span class="dot"></span>Revisar scans ES${badCnt?` (${badCnt})`:''}</button>`;

    t.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{
      const next=b.dataset.k;
      if(next==='guia'&&tab==='guia')guideDeck=null;
      tab=next;
      syncHash();
      render();
    });
  }

  // ===== Vista: Guía de juego =====
  function renderGuidePicker(){
    const era=DATA.erasById[eraId];
    const v=document.getElementById('view');
    v.style.setProperty('--k',era.color);
    v.innerHTML=`
      <div class="band">
        <div>
          <div class="eyebrow">Etapa ${era.orden} de 7 · ${esc(era.anio)} · ${esc(era.master_rule)}</div>
          <h2>${esc(era.nombre)}</h2>
          <p class="lede">${esc(era.resumen)}</p>
        </div>
        <div class="band-actions">
          <button type="button" class="btn btn-accent" id="picker-proxy-era">Imprimir etapa (3 mazos · A4)</button>
          <button type="button" class="btn" id="picker-to-rules">Ver reglas de esta era →</button>
        </div>
      </div>
      <div class="gbody">
        <div class="era-summary">
          <p><b>Mecánica principal:</b> ${esc(era.mecanica)}</p>
          <p><b>Banlist de referencia:</b> ${esc(era.banlist_clave)}</p>
          <ul>${era.cambios_reglas.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>
        </div>
        <div>
          <h3 style="font-family:var(--display);font-weight:400;font-size:21px;margin:0 0 12px">Elegí tu mazo de esta etapa</h3>
          <div class="deck-grid">
            ${era.mazos.map(k=>{
              const d=DATA.decks[k],g=DATA.guias[k];
              return `<button type="button" class="deck-card" style="--k:${deckColor(k)}" data-pick="${k}">
                <span class="dc-sub">${esc(d.sub)}</span>
                <h3>${esc(d.name)}</h3>
                <p class="dc-tag">${esc(g?g.tagline:d.plan)}</p>
                <div class="dc-meta">
                  <span class="meta-pill k">${esc(d.lvl)}</span>
                  ${g?`<span class="meta-pill">Velocidad: ${esc(g.velocidad)}</span><span class="meta-pill">Uso: ${esc(g.dificultad)}</span>`:''}
                </div>
              </button>`;
            }).join('')}
          </div>
        </div>
      </div>`;
    document.getElementById('picker-to-rules').onclick=()=>{tab='reglas';syncHash();render()};
    document.getElementById('picker-proxy-era').onclick=()=>{
      const allCards=era.mazos.flatMap(mk=>DATA.decks[mk].cards);
      openProxyModal(`${era.nombre} (3 mazos juntos)`, era.color, allCards, null);
    };
    v.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
      guideDeck=b.dataset.pick;
      cardFilterState.q='';cardFilterState.f='all';
      syncHash();
      render();
    });
  }

  function renderGuide(){
    const era=DATA.erasById[eraId];
    if(!guideDeck||!DATA.decks[guideDeck]||DATA.decks[guideDeck].era!==eraId){renderGuidePicker();return}
    const k=guideDeck,d=DATA.decks[k],g=DATA.guias[k],v=document.getElementById('view');
    v.style.setProperty('--k',deckColor(k));

    const uniqCount=d.cards.length;
    v.innerHTML=`
      <div class="gswitch">
        <span class="gswitch-lbl">${esc(era.corto)}:</span>
        <button type="button" class="gpill" id="g-all">← Resumen de etapa</button>
        ${era.mazos.map(x=>`<button type="button" class="gpill" style="--k:${deckColor(x)}" data-gdeck="${x}" aria-current="${x===k}"><span class="dot"></span>${esc(DATA.decks[x].corto)}</button>`).join('')}
      </div>
      <div class="band">
        <div>
          <div class="eyebrow">${esc(era.nombre)} · ${esc(d.sub)}</div>
          <h2>${esc(d.name)}</h2>
          <div class="band-actions">
            <span class="lvl">${esc(era.master_rule)}</span>
            ${g?`<span class="meta-pill">Velocidad: ${esc(g.velocidad)}</span><span class="meta-pill">Dificultad: ${esc(g.dificultad)}</span>`:''}
            ${(g&&g.estilo||[]).map(e=>`<span class="meta-pill">${esc(e)}</span>`).join('')}
          </div>
        </div>
        <div class="band-actions">
          <button type="button" class="btn btn-accent" id="g-proxy">Imprimir proxies (A4)</button>
          <button type="button" class="btn" id="g-ydk">Descargar .ydk</button>
          <button type="button" class="btn" id="g-to-list">Ver lista / checklist →</button>
        </div>
      </div>
      <div class="gsubtabs" role="tablist">
        <button type="button" class="gsub" role="tab" data-sub="estrategia" aria-selected="${guideSub==='estrategia'}">Estrategia y flujo</button>
        <button type="button" class="gsub" role="tab" data-sub="jugar" aria-selected="${guideSub==='jugar'}">¿Qué juego ahora?</button>
        <button type="button" class="gsub" role="tab" data-sub="cartas" aria-selected="${guideSub==='cartas'}">Cartas en español (${uniqCount})</button>
        <button type="button" class="gsub" role="tab" data-sub="rival" aria-selected="${guideSub==='rival'}">Vs. rival de la era</button>
      </div>
      <div class="gbody" id="g-content"></div>`;

    document.getElementById('g-all').onclick=()=>{guideDeck=null;syncHash();render()};
    document.getElementById('g-proxy').onclick=()=>openProxyModal(d.name,deckColor(k),d.cards,k);
    document.getElementById('g-ydk').onclick=()=>downloadYdk(k);
    document.getElementById('g-to-list').onclick=()=>{tab=k;syncHash();render()};
    v.querySelectorAll('[data-gdeck]').forEach(b=>b.onclick=()=>{
      guideDeck=b.dataset.gdeck;
      cardFilterState.q='';cardFilterState.f='all';
      syncHash();
      render();
    });
    v.querySelectorAll('[data-sub]').forEach(b=>b.onclick=()=>{
      guideSub=b.dataset.sub;
      syncHash();
      renderGuide();
    });

    const box=document.getElementById('g-content');
    if(!g){box.innerHTML='<p class="note">Guía no encontrada para este mazo.</p>';return}
    if(guideSub==='estrategia')renderGuideStrategy(box,k,d,g);
    else if(guideSub==='jugar')renderGuidePlayHelper(box,k,d,g);
    else if(guideSub==='cartas')renderGuideCards(box,k,d,g);
    else renderGuideRival(box,k,d,g);
  }

  function renderGuideStrategy(box,k,d,g){
    const tp=g.truco_principal;
    box.innerHTML=`
      <section class="gsec">
        <h3>Cómo se juega este mazo</h3>
        <p class="glead">${esc(g.resumen)}</p>
        <div class="gboxes">
          <div class="gbox tint">
            <h4>Mano inicial ideal (Turnos 1–2)</h4>
            <p>${esc(g.mano_ideal.texto)}</p>
            <div class="cchips">${g.mano_ideal.cartas.map(n=>cardChip(n,k)).join('')}</div>
          </div>
          <div class="gbox">
            <h4>Si te trabás / mano pesada</h4>
            <p>${esc(g.si_te_trabas)}</p>
          </div>
        </div>
      </section>

      <section class="gsec">
        <h3>Flujo del truco principal</h3>
        <div class="flow-wrap">
          <p class="flow-title">${esc(tp.titulo)}</p>
          <div class="flow">
            ${tp.pasos.map(p=>`<div class="flow-step">
              <b>${esc(p.titulo)}</b>
              <p>${esc(p.detalle)}</p>
              <div class="cchips">${p.cartas.map(n=>cardChip(n,k)).join('')}</div>
            </div>`).join('')}
          </div>
          <div class="flow-result"><b>Resultado:</b> ${esc(tp.resultado)}</div>
        </div>
      </section>

      <section class="gsec">
        <h3>Ritmo de la partida</h3>
        <div class="phases">
          <div class="phase"><span class="phase-lbl">1 · Inicio (Turnos 1–2)</span><p>${esc(g.fases.inicio)}</p></div>
          <div class="phase"><span class="phase-lbl">2 · Desarrollo</span><p>${esc(g.fases.medio)}</p></div>
          <div class="phase"><span class="phase-lbl">3 · Cierre</span><p>${esc(g.fases.cierre)}</p></div>
        </div>
      </section>

      <section class="gsec">
        <h3>Combos y sinergias clave</h3>
        <p class="note">Tocá cualquier carta para ver su dibujo, texto oficial en español, stats y aclaraciones.</p>
        <div class="combo-grid">
          ${g.combos.map(cb=>`<div class="combo-card">
            <div class="combo-head"><h4>${esc(cb.titulo)}</h4></div>
            <div class="cchips">${cb.cartas.map(n=>cardChip(n,k)).join('')}</div>
            <p>${esc(cb.pasos)}</p>
            <div class="combo-res">→ ${esc(cb.resultado)}</div>
          </div>`).join('')}
        </div>
      </section>

      <section class="gsec">
        <h3>Ojo en la mesa (reglas clave y timing)</h3>
        <ul class="rules-list">${g.reglas_clave.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>
      </section>`;
  }

  const SITUATIONS=[
    {id:'apertura',title:'Arranco (Turnos 1–2)',sub:'Qué bajar primero',roles:['apertura','buscador'],desc:'Priorizá armar tu motor o asegurar mesa sin malgastar tus interrupciones antes de tiempo.'},
    {id:'remocion',title:'Rival tiene monstruo grande',sub:'Sacar jefes y muros',roles:['remocion'],desc:'Cartas de tu mazo para destruir, desterrar, negar o devolver amenazas del rival:'},
    {id:'backrow',title:'Muchas magias / trampas',sub:'Limpiar fila trasera',roles:['backrow'],desc:'Antes de comprometer tu jugada fuerte, buscá limpiar sus defensas con estas cartas:'},
    {id:'defensa',title:'Necesito frenar al rival',sub:'Trampas, hand traps y muros',roles:['defensa'],desc:'Tus herramientas defensivas e interrupciones en el turno del rival:'},
    {id:'recursos',title:'Buscar / usar cementerio',sub:'Motores y reciclado',roles:['buscador','cementerio','combo'],desc:'Piezas clave para acelerar, buscar combos o jugar desde el cementerio:'},
    {id:'cierre',title:'Quiero cerrar el duelo',sub:'Rematadores y OTK',roles:['cierre','boost'],desc:'Tus jefes y cartas de cierre para terminar la partida:'},
  ];

  function renderGuidePlayHelper(box,k,d,g){
    if(!sitSel[k])sitSel[k]='apertura';
    if(!handSel[k])handSel[k]=new Set();
    const selSit=SITUATIONS.find(s=>s.id===sitSel[k])||SITUATIONS[0];
    const hand=handSel[k];

    const sitCards=d.cards.filter(c=>{
      const info=DATA.cartas[c.n];
      return info&&info.roles&&info.roles.some(r=>selSit.roles.includes(r));
    });

    const selectedArr=[...hand];
    const readyCombos=[];
    const nearCombos=[];
    if(selectedArr.length){
      for(const cb of g.combos){
        const req=cb.cartas;
        const missing=req.filter(n=>!hand.has(n));
        if(missing.length===0)readyCombos.push(cb);
        else if(missing.length===1&&req.length>=2)nearCombos.push({cb,missing:missing[0]});
      }
    }

    const roleOrder={apertura:1,buscador:2,combo:3,backrow:4,remocion:5,cementerio:6,boost:7,defensa:8,cierre:9};
    const handDetails=selectedArr.map(n=>{
      const info=DATA.cartas[n];
      const rank=info&&info.roles&&info.roles.length?Math.min(...info.roles.map(r=>roleOrder[r]||99)):99;
      return {n,info,rank};
    }).sort((a,b)=>a.rank-b.rank);

    box.innerHTML=`
      <section class="gsec">
        <h3>1 · ¿En qué situación estás?</h3>
        <div class="sit-grid">
          ${SITUATIONS.map(s=>`<button type="button" class="sit-btn" data-sit="${s.id}" aria-pressed="${s.id===selSit.id}">
            <b>${esc(s.title)}</b><small>${esc(s.sub)}</small>
          </button>`).join('')}
        </div>
        <div class="sit-out">
          <p class="glead">${esc(selSit.desc)}</p>
          ${selSit.id==='apertura'?`<p class="ctip"><b>Plan de apertura de ${esc(d.name)}:</b> ${esc(g.fases.inicio)}</p>`:''}
          ${sitCards.length?`<div class="rec-list">
            ${sitCards.map(c=>{
              const info=DATA.cartas[c.n];
              const tip=cardTip(c.n,k);
              const stat=info.atk!==undefined?(info.frame==='link'?`ATK ${info.atk} · L${info.linkval}`:`ATK ${info.atk}/${info.def}`):info.tipo;
              return `<div class="rec-item" style="--t:var(--${info.frame})">
                <div class="rec-row">
                  ${thumbHtml(c.n,k,'rec-art')}
                  <div class="rec-body">
                    <div class="rec-item-head">
                      <div><b>${c.q}× ${esc(c.n)}</b> <span class="mono">${esc(stat)}</span></div>
                      <button type="button" class="btn btn-sm" data-card="${esc(c.n)}" data-deck="${k}">Ver texto ES</button>
                    </div>
                    <p>${esc(tip||info.efecto)}</p>
                    ${info.ojo?`<div class="cojo"><b>Ojo:</b> ${esc(info.ojo)}</div>`:''}
                  </div>
                </div>
              </div>`;
            }).join('')}
          </div>`:`<p class="note">Este mazo no tiene cartas dedicadas para esta situación: apoyate en tu plan principal.</p>`}
        </div>
      </section>

      <section class="gsec">
        <div class="hand-bar">
          <div>
            <h3>2 · Marcá las cartas que tenés en mano o campo</h3>
            <p class="note">Tocá las cartas que robaste para detectar combos listos, qué carta te falta y el orden sugerido.</p>
          </div>
          ${selectedArr.length?`<button type="button" class="btn" id="clear-hand">Limpiar selección (${selectedArr.length})</button>`:''}
        </div>
        <div class="search"><input id="hand-q" type="search" placeholder="Filtrar cartas del mazo para marcar rápido..." aria-label="Filtrar cartas de mano"></div>
        <div class="hand-picker" id="hand-picker">
          ${d.cards.map(c=>{
            const info=DATA.cartas[c.n];
            const on=hand.has(c.n);
            return `<button type="button" class="hand-chip" style="--t:var(--${info?info.frame:c.t})" data-hand="${esc(c.n)}" aria-pressed="${on}">${esc(c.n)}</button>`;
          }).join('')}
        </div>

        ${selectedArr.length?`
          ${readyCombos.length?`<div class="gsec">
            <h4>¡Tenés combos listos para jugar ahora!</h4>
            <div class="combo-grid">
              ${readyCombos.map(cb=>`<div class="combo-card combo-ready">
                <div class="combo-head"><h4>${esc(cb.titulo)}</h4><span class="badge-ready">Combo listo</span></div>
                <div class="cchips">${cb.cartas.map(n=>cardChip(n,k)).join('')}</div>
                <p>${esc(cb.pasos)}</p>
                <div class="combo-res">→ ${esc(cb.resultado)}</div>
              </div>`).join('')}
            </div>
          </div>`:''}

          ${nearCombos.length?`<div class="gsec">
            <h4>A 1 carta de armar un combo</h4>
            <div class="combo-grid">
              ${nearCombos.map(({cb,missing})=>`<div class="combo-card combo-near">
                <div class="combo-head"><h4>${esc(cb.titulo)}</h4><span class="badge-near">Te falta: ${esc(missing)}</span></div>
                <div class="cchips">${cb.cartas.map(n=>cardChip(n,k)).join('')}</div>
                <p>${esc(cb.pasos)}</p>
              </div>`).join('')}
            </div>
          </div>`:''}

          <div class="gsec">
            <h4>Orden sugerido y tips para tus cartas marcadas</h4>
            <div class="rec-list">
              ${handDetails.map(({n,info})=>{
                const tip=cardTip(n,k);
                return `<div class="rec-item" style="--t:var(--${info.frame})">
                  <div class="rec-row">
                    ${thumbHtml(n,k,'rec-art')}
                    <div class="rec-body">
                      <div class="rec-item-head">
                        <div><b>${esc(n)}</b> · <span class="mono">${esc(info.tipo)}</span></div>
                        <button type="button" class="btn btn-sm" data-card="${esc(n)}" data-deck="${k}">Ver texto ES</button>
                      </div>
                      <p><b>Qué hace:</b> ${esc(info.efecto)}</p>
                      ${tip?`<p class="ctip"><b>Consejo:</b> ${esc(tip)}</p>`:''}
                      ${info.ojo?`<div class="cojo"><b>Ojo:</b> ${esc(info.ojo)}</div>`:''}
                    </div>
                  </div>
                </div>`;
              }).join('')}
            </div>
          </div>
        `:`<p class="note">Tocá 2 o más cartas de arriba para ver si tenés algún combo armado y el orden recomendado.</p>`}
      </section>`;

    box.querySelectorAll('[data-sit]').forEach(b=>b.onclick=()=>{sitSel[k]=b.dataset.sit;renderGuidePlayHelper(box,k,d,g)});
    box.querySelectorAll('[data-hand]').forEach(b=>b.onclick=()=>{
      const n=b.dataset.hand;
      if(hand.has(n))hand.delete(n);else hand.add(n);
      renderGuidePlayHelper(box,k,d,g);
    });
    const clr=document.getElementById('clear-hand');
    if(clr)clr.onclick=()=>{hand.clear();renderGuidePlayHelper(box,k,d,g)};
    const hq=document.getElementById('hand-q');
    if(hq){
      hq.oninput=()=>{
        const s=norm(hq.value.trim());
        box.querySelectorAll('#hand-picker .hand-chip').forEach(ch=>{
          ch.hidden=Boolean(s&&!norm(ch.dataset.hand).includes(s));
        });
      };
    }
  }

  function renderGuideCards(box,k,d,g){
    const hasExtra=d.cards.some(c=>c.part==='extra');
    const FILTERS=[
      ['all','Todas'],
      ['mon','Monstruos Main'],
      ['spell','Magias'],
      ['trap','Trampas'],
      ...(hasExtra?[['extra','Extra Deck']]:[]),
      ['ojo','Con reglas / ojo'],
    ];
    box.innerHTML=`
      <section class="gsec">
        <h3>Explicación de todas las cartas del mazo en español</h3>
        <p class="note">Con dibujo central, estadísticas oficiales y tips. Tocá <b>⇄</b> en las cartas con arte alterno para elegir qué arte imprimir en los proxies.</p>
        <div class="search">
          <input id="gc-q" type="search" value="${esc(cardFilterState.q)}" placeholder="Buscar por nombre, efecto o palabra (ej. desterrar, negar, synchro...)" aria-label="Buscar carta del mazo">
        </div>
        <div class="cfilters">
          ${FILTERS.map(([id,lbl])=>`<button type="button" class="fchip${id==='ojo'?' warn-chip':''}" data-cf="${id}" aria-pressed="${cardFilterState.f===id}">${esc(lbl)}</button>`).join('')}
        </div>
        <div class="progress" id="gc-cnt"></div>
        <div class="ccard-grid" id="gc-grid"></div>
      </section>`;

    const input=document.getElementById('gc-q');
    const grid=document.getElementById('gc-grid');
    const cnt=document.getElementById('gc-cnt');

    const draw=()=>{
      const s=norm(cardFilterState.q.trim());
      const f=cardFilterState.f;
      const list=d.cards.filter(c=>{
        const info=DATA.cartas[c.n];
        if(!info)return false;
        if(f==='mon'&&c.part!=='main'||(f==='mon'&&!MAIN_MON_TYPES.has(info.frame)))return false;
        if(f==='spell'&&info.frame!=='spell')return false;
        if(f==='trap'&&info.frame!=='trap')return false;
        if(f==='extra'&&c.part!=='extra')return false;
        if(f==='ojo'&&!info.ojo)return false;
        if(s){
          const hay=norm([c.n,info.nombre_es||'',info.tipo,info.raza||'',info.atr||'',info.efecto,info.ojo||'',cardTip(c.n,k)].join(' '));
          if(!hay.includes(s))return false;
        }
        return true;
      });
      cnt.textContent=`Mostrando ${list.length} de ${d.cards.length} cartas distintas del mazo`;
      grid.innerHTML=list.map(c=>{
        const info=DATA.cartas[c.n];
        const tip=cardTip(c.n,k);
        return `<article class="ccard" style="--t:var(--${info.frame})">
          <div class="ccard-top">
            <div class="ccard-art-col">
              ${thumbHtml(c.n,k,'ccard-art')}
              ${artSwitchBtn(c.n)}
            </div>
            <div class="ccard-meta">
              <div class="ccard-head">
                <div class="ccard-name">${esc(info.nombre_es||c.n)}${info.nombre_es&&info.nombre_es!==c.n?` <span class="mono" style="font-weight:400">(${esc(c.n)})</span>`:''}</div>
                <span class="ccard-qty">${c.q}×${c.part==='extra'?' · Extra':''}</span>
              </div>
              ${cardStatsLine(info)}
            </div>
          </div>
          ${info.mat?`<div class="cmat mat-${info.frame}">Materiales: ${esc(info.mat)}</div>`:''}
          ${info.pre_errata?`<div class="pre-errata-tag">Texto histórico (pre-errata ${info.pre_errata.anio})</div>`:''}
          <p class="cefecto">${esc(info.efecto)}</p>
          ${info.ojo?`<div class="cojo"><b>Ojo / Reglas:</b> ${esc(info.ojo)}</div>`:''}
          ${tip?`<p class="ctip"><b>Tip:</b> ${esc(tip)}</p>`:''}
          <div class="ccard-foot">
            <button type="button" class="btn btn-sm" data-card="${esc(c.n)}" data-deck="${k}">Ampliar ficha</button>
            <a href="${wiki(c.n)}" target="_blank" rel="noopener">Wiki</a>
          </div>
        </article>`;
      }).join('');
    };

    input.oninput=()=>{cardFilterState.q=input.value;draw()};
    box.querySelectorAll('[data-cf]').forEach(b=>b.onclick=()=>{
      cardFilterState.f=b.dataset.cf;
      box.querySelectorAll('[data-cf]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.cf===cardFilterState.f));
      draw();
    });
    draw();
  }

  function renderGuideRival(box,k,d,g){
    const era=DATA.erasById[d.era];
    const rivals=era.mazos.filter(x=>x!==k);
    if(!rivalSel[k]||!rivals.includes(rivalSel[k]))rivalSel[k]=rivals[0];
    const rk=rivalSel[k],rd=DATA.decks[rk],rg=DATA.guias[rk];
    const rivalThreats=rd.cards.filter(c=>{
      const info=DATA.cartas[c.n];
      return info&&info.roles&&info.roles.includes('cierre');
    });

    box.innerHTML=`
      <section class="gsec">
        <h3>¿Contra qué mazo de ${esc(era.corto)} jugás?</h3>
        <div class="vs-picker">
          ${rivals.map(x=>`<button type="button" class="vs-btn" style="--rk:${deckColor(x)}" data-rival="${x}" aria-pressed="${x===rk}"><span class="dot"></span>${esc(DATA.decks[x].name)}</button>`).join('')}
        </div>

        <div class="vs-box">
          <div class="gboxes">
            <div class="gbox tint">
              <h4>Tu estrategia contra ${esc(rd.name)}</h4>
              <p>${esc((g.matchups&&g.matchups[rk])||'Seguí tu plan principal y guardá tus interrupciones para sus cartas clave.')}</p>
            </div>
            <div class="gbox">
              <h4>Cómo juega el rival (${esc(rd.name)})</h4>
              <p>${esc(rg?rg.tagline:rd.plan)}</p>
              <div class="dc-meta">
                <span class="meta-pill">Velocidad rival: ${esc(rg?rg.velocidad:'Alta')}</span>
                <span class="meta-pill">Dificultad: ${esc(rg?rg.dificultad:'Media')}</span>
              </div>
            </div>
          </div>

          ${rivalThreats.length?`<div class="gsec">
            <h4>Amenazas principales de ${esc(rd.name)} (tocá para ver qué hacen)</h4>
            <div class="cchips">${rivalThreats.map(c=>cardChip(c.n,rk)).join('')}</div>
          </div>`:''}
        </div>
      </section>`;

    box.querySelectorAll('[data-rival]').forEach(b=>b.onclick=()=>{
      rivalSel[k]=b.dataset.rival;
      renderGuideRival(box,k,d,g);
    });
  }

  // ===== Vista: Reglas de esta era (Manual progresivo de Master Rules) =====
  const ERA_MANUAL={
    E1:{
      titulo:'Reglas Clásicas · Goat Format (Abril 2005)',
      intro:'Las reglas fundacionales de Yu-Gi-Oh!, igual que la carpeta clásica pero con la banlist competitiva de abril 2005.',
      bloques:[
        {h:'Turno 1 y mano',p:'8000 LP, mano de 5 cartas. El jugador que empieza SÍ roba su 6.ª carta en el Turno 1, pero no tiene Battle Phase.'},
        {h:'Prioridad de efectos de ignición',p:'En el Goat oficial de 2005, al invocar un monstruo con efecto activable (BLS, Tribe-Infecting Virus, Exiled Force, Chaos Sorcerer), el jugador activo tiene prioridad para activar su efecto ANTES de que el rival responda con Torrential Tribute o Ring of Destruction. (Si prefieren simplificar, pueden acordar jugar sin prioridad.)'},
        {h:'Metamorphosis y Fusion Deck',p:'Metamorphosis sacrifica 1 monstruo (incluso una ficha de Scapegoat de Nivel 1) para invocar una Fusión del MISMO Nivel directo del Fusion Deck. Como no fue Invocación por Fusión propiamente dicha, esa Fusión NO se puede revivir con Premature Burial ni Call of the Haunted.'},
        {h:'La Trinidad de Magias',p:'Pot of Greed, Graceful Charity y Delinquent Duo están a 1 copia. Saber cuándo guardar Magician of Faith para reciclarlas define casi todas las partidas.'},
      ],
    },
    E2:{
      titulo:'Reglas Clásicas · Era GX (Septiembre 2007)',
      intro:'El tablero y las fases no cambian respecto a Goat, pero la banlist limpia las magias rotas y el juego se vuelve 100% de motores y arquetipos.',
      bloques:[
        {h:'¿Qué cambia respecto a Goat?',p:'Mismas reglas de turno (Turno 1 roba y no ataca; prioridad vigente). La diferencia real es el diseño de cartas: sin Pot of Greed ni Graceful Charity, la ventaja viene de Destiny Draw + Disk Commander, los Gadgets en cadena o el swarm de Six Samurai.'},
        {h:'Timing ("Cuándo... podés")',p:'Empezá a prestar atención a "When... you can" (ej. Peten o efectos opcionales al caer al cementerio): si ocurre como Cadena 2 o en medio de otro efecto, puede perder el timing. En cambio "If..." (como Malicious o Treeborn Frog) nunca pierde timing.'},
        {h:'Future Fusion + Overload Fusion',p:'En Gadgets (2007), Future Fusion manda los materiales del mazo al cementerio INMEDIATAMENTE al activarse (texto original pre-errata 2017) para luego desterrarlos ese mismo turno con Overload Fusion y bajar Chimeratech Overdragon.'},
      ],
    },
    E3:{
      titulo:'Master Rule 1 · Invocación Synchro (Edison, Abril 2010)',
      intro:'El primer gran salto mecánico: entra el Extra Deck de 15 cartas y los monstruos blancos (Synchro).',
      bloques:[
        {h:'Cómo se hace una Invocación Synchro',p:'En tu Main Phase, enviás al cementerio desde tu campo boca arriba 1 monstruo Cantante (Tuner) + 1 o más monstruos No-Cantante cuya suma de Niveles sea EXACTA al Nivel del Synchro. Ejemplo: Gale (Cantante Nv.3) + Bora (Nv.4) = Blackwing Armor Master (Nv.7).'},
        {h:'Extra Deck de 15 cartas',p:'El viejo Fusion Deck pasa a llamarse Extra Deck y tiene tope de 15 cartas entre Fusiones y Synchros. Ya no necesitás robar ninguna magia como Polymerization: tus Synchros siempre están listos ahí.'},
        {h:'Reglas especiales de esta era',p:'Turno 1 sigue robando carta y la prioridad de ignición sigue activa (por eso Brionac o Lonefire Blossom podían activar antes de Bottomless en 2010). Además, los Synchro invocados correctamente SÍ pueden revivirse luego con Call of the Haunted.'},
        {h:'Ojo con Starlight Road y Vayu',p:'Stardust Dragon invocado por Starlight Road NO fue Invocado por Synchro, así que si se sacrifica para negar algo NO vuelve en la End Phase. Lo mismo pasa con las Synchros invocadas desde el cementerio por Blackwing - Vayu.'},
      ],
    },
    E4:{
      titulo:'Master Rule 2 · Invocación Xyz y fin de la Prioridad (HAT, 2014)',
      intro:'Entran los monstruos negros (Xyz) con Rangos en lugar de Niveles, y se limpia para siempre la vieja regla de prioridad.',
      bloques:[
        {h:'Cómo se hace una Invocación Xyz',p:'En tu Main Phase, apilás 2 (o más) monstruos boca arriba de tu campo con el MISMO Nivel uno encima del otro y colocás encima el monstruo Xyz de ese mismo Rango. Ejemplo: 2 monstruos Nivel 4 = Gear Gigant X o Abyss Dweller (Rango 4).'},
        {h:'Materiales Xyz y Rangos',p:'Los monstruos apilados debajo son Materiales Xyz: NO cuentan como estar en el campo (cuando los desacoplás al cementerio, NO disparan efectos de "cuando deja el campo", aunque SÍ disparan efectos de "cuando es enviado al cementerio" como Atlantean Dragoons si fue costo de un monstruo AGUA!). Y los Xyz tienen Rango, NO Nivel (no sirven para Synchro ni les afecta Gravity Bind).'},
        {h:'Se elimina la Prioridad de Ignición',p:'Desde MR2 ya no podés activar el efecto de ignición de un monstruo apenas lo invocás antes de que el rival responda. Si bajás un Xyz y el rival tira Bottomless Trap Hole o Torrential Tribute, se resuelve la trampa antes.'},
        {h:'Ojo con los Artifacts',p:'Los monstruos Artifact se pueden colocar boca abajo en tu zona de Magias/Trampas como si fueran Magias. Si el rival los destruye en su turno (con MST o Heavy), se invocan solos al campo y disparan efectos explosivos como Moralltach.'},
      ],
    },
    E5:{
      titulo:'Master Rule 3 · Invocación por Péndulo y Turno 1 sin robo (Nov 2016)',
      intro:'El mayor cambio de ritmo hasta entonces: el jugador 1 ya no roba en su primer turno, ambos pueden tener Magia de Campo y entran las Escalas Péndulo.',
      bloques:[
        {h:'Cómo se hace una Invocación por Péndulo',p:'Los Péndulos son mitad Monstruo y mitad Magia. Colocás 2 Péndulos en tus Zonas de Péndulo (por ejemplo, una Escala 1 y una Escala 8 de Metalfoes). Una vez por turno en tu Main Phase, podés invocar simultáneamente TODOS los monstruos de tu mano —y tus Péndulos boca arriba en el Extra Deck— cuyos Niveles estén estrictamente entre esas escalas (Niveles 2 al 7).'},
        {h:'¿A dónde van los Péndulos cuando mueren?',p:'Siempre que una carta Péndulo iría del CAMPO al cementerio (por batalla, destruida o como material de Fusión/Synchro), va BOCA ARRIBA encima de tu Extra Deck. Ojo: si la descartás de la mano, la enviás del mazo o la desacoplás como Material Xyz, SÍ va al cementerio normal.'},
        {h:'Turno 1 sin robo y doble Campo',p:'A partir de MR3 el jugador que va primero arranca con 5 cartas y NO roba en su primer turno (para compensar la ventaja de armar mesa primero). Además, activar una Magia de Campo como Union Hangar ya no destruye la Magia de Campo del rival.'},
      ],
    },
    E6:{
      titulo:'Master Rule 4 · Invocación Link y Zona de Monstruo Extra (TOSS, 2019)',
      intro:'Se rediseña el tablero con 2 Zonas de Monstruo Extra (EMZ) y entran los monstruos azules (Link) y las hand traps modernas.',
      bloques:[
        {h:'Cómo se hace una Invocación Link',p:'Enviás monstruos boca arriba de tu campo al cementerio que cumplan los requisitos y sumen el Rating Link (ej. LINK-2 pide 2 monstruos; un LINK-2 puede contar como 1 o como 2 materiales para subir a un LINK-3 o LINK-4!). Los Link NO tienen Nivel ni DEF y NUNCA pueden ponerse en Posición de Defensa ni boca abajo.'},
        {h:'Zona de Monstruo Extra (EMZ) y Flechas',p:'Entre ambos campos hay 2 EMZ centrales (cada jugador usa 1). En MR4 estricto, CUALQUIER monstruo invocado desde el Extra Deck (Fusión, Synchro, Xyz, Péndulo boca arriba o Link) SOLO puede caer en una EMZ vacía o en una Zona Principal a la que apunte la flecha roja de un Link.'},
        {h:'Zonas de Péndulo integradas',p:'Las Zonas de Péndulo dejan de estar aparte y pasan a ser los 2 casilleros extremos de tu fila de Magias/Trampas.'},
        {h:'Era de las Hand Traps',p:'Cartas como Ash Blossom, Effect Veiler, Ghost Ogre e Infinite Impermanence se juegan directo desde la mano en el Turno 1 del rival para frenar su combo antes de que te toque jugar.'},
      ],
    },
    E7:{
      titulo:'Master Rule 5 (Revisión 2020) · Yu-Gi-Oh! Moderno (Mayo 2022)',
      intro:'La regla actual del juego: mantiene las Zonas Extra y los Link, pero devuelve libertad total a Fusión, Synchro y Xyz.',
      bloques:[
        {h:'¿Qué cambia respecto a MR4?',p:'Los monstruos de Fusión (Branded), Synchro (Swordsoul) y Xyz (Zoodiac / AA-ZEUS) vuelven a poder invocarse libremente en CUALQUIER Zona de Monstruo Principal sin necesitar flechas Link. Solo los monstruos Link y los Péndulos invocados boca arriba desde el Extra Deck siguen necesitando una EMZ o flecha Link.'},
        {h:'Tokens y cadenas modernas',p:'Los Tokens (como los Cantantes Nivel 4 de Swordsoul) cuentan como Monstruos Normales en campo (por eso habilitan a los Tenyi!), nunca pueden ponerse boca abajo ni usarse como material Xyz, y desaparecen al dejar el campo.'},
        {h:'Orden de cadena (SEGOC)',p:'Cuando varios efectos se disparan a la vez (ej. Mo Ye + Chixiao al hacer Synchro, o Tragedy + Lubellion al fusionar), vos elegís en qué orden ponerlos en la cadena para proteger el efecto más importante de una Ash Blossom rival (Chain Blocking!).'},
      ],
    },
  };

  function renderRules(){
    const era=DATA.erasById[eraId];
    const m=ERA_MANUAL[eraId];
    const v=document.getElementById('view');
    v.style.setProperty('--k',era.color);
    const eraPreErrata=[...new Set(era.mazos.flatMap(mk=>DATA.decks[mk].cards.map(c=>c.n)))].filter(n=>DATA.cartas[n]&&DATA.cartas[n].pre_errata).sort();

    v.innerHTML=`
      <div class="band">
        <div>
          <div class="eyebrow">Etapa ${era.orden} de 7 · ${esc(era.master_rule)}</div>
          <h2>${esc(m.titulo)}</h2>
          <p class="lede">${esc(m.intro)}</p>
        </div>
        <div class="band-actions">
          <button type="button" class="btn btn-accent" id="rules-to-guide">Elegir mazo de esta era →</button>
        </div>
      </div>
      <div class="gbody">
        <section class="gsec">
          <h3>Qué entra o cambia en esta etapa</h3>
          <div class="gboxes">
            ${m.bloques.map((b,i)=>`<div class="gbox${i===0?' tint':''}">
              <h4>${esc(b.h)}</h4>
              <p>${esc(b.p)}</p>
            </div>`).join('')}
          </div>
        </section>

        ${eraPreErrata.length?`<section class="gsec">
          <h3>Cartas con texto pre-errata en esta etapa (${eraPreErrata.length})</h3>
          <p class="note">En esta época se juega con el texto histórico vigente en ${esc(era.anio)}, <b>no</b> con las erratas posteriores que Konami sacó años después (aunque la imagen del proxy de YGOPRODeck muestre la impresión moderna):</p>
          <div class="tbl">
            <table class="rtbl">
              <tr><th>Carta</th><th>Así se juega en ${esc(era.anio)}</th><th>Qué dice el proxy moderno (ignorar)</th></tr>
              ${eraPreErrata.map(n=>{
                const pe=DATA.cartas[n].pre_errata;
                const badge=pe.scan_es_historico?`<br><span class="reuse-tag">✓ El proxy ES ya sale con el scan pre-errata</span>`:`<br><span class="pre-errata-tag">El scan impreso trae texto moderno (ignorar)</span>`;
                return `<tr><td>${cardChip(n,'')}</td><td><b>${esc(pe.como_juega)}</b>${badge}</td><td style="color:var(--muted)">Errata ${pe.anio}: ${esc(pe.impresion_moderna)}</td></tr>`;
              }).join('')}
            </table>
          </div>
        </section>`:`<section class="gsec">
          <h3>Erratas en esta etapa</h3>
          <p class="note">Todas las cartas de los 3 mazos de ${esc(era.anio)} funcionan exactamente igual que su texto moderno impreso: no hay erratas posteriores que cambien su efecto.</p>
        </section>`}

        <section class="gsec">
          <h3>Banlist de referencia (${esc(era.anio)})</h3>
          <div class="era-summary">
            <p>${esc(era.banlist_clave)}</p>
            <p style="color:var(--muted)">Los 3 mazos de esta etapa ya están armados respetando los límites exactos de esa fecha para que las partidas sean parejas.</p>
          </div>
        </section>

        <section class="gsec">
          <h3>Mapa completo de evolución de las 7 etapas</h3>
          <div class="tbl">
            <table class="rtbl">
              <tr><th>Etapa</th><th>Master Rule</th><th>Mecánica nueva</th><th>¿Turno 1 roba?</th><th>¿Extra libre?</th></tr>
              <tr><td><b>1 · Goat (2005)</b></td><td>Clásica</td><td>Fusión / Ritual / Flips</td><td>Sí</td><td>Sí (sin tope 15)</td></tr>
              <tr><td><b>2 · GX (2007)</b></td><td>Clásica</td><td>Arquetipos con motor</td><td>Sí</td><td>Sí</td></tr>
              <tr><td><b>3 · Edison (2010)</b></td><td>MR1</td><td>Synchro + Extra max 15</td><td>Sí</td><td>Sí (max 15)</td></tr>
              <tr><td><b>4 · HAT (2014)</b></td><td>MR2</td><td>Xyz + sin prioridad</td><td>Sí</td><td>Sí (max 15)</td></tr>
              <tr><td><b>5 · Nov 2016</b></td><td>MR3</td><td>Péndulo + doble Campo</td><td><b>No</b> (5 cartas)</td><td>Sí (max 15)</td></tr>
              <tr><td><b>6 · TOSS (2019)</b></td><td>MR4</td><td>Link + EMZ + Hand Traps</td><td>No</td><td><b>Solo EMZ / flecha</b></td></tr>
              <tr><td><b>7 · Pre-POTE (2022)</b></td><td>MR5</td><td>Fusión/Synchro/Xyz libres</td><td>No</td><td>Sí (salvo Link/Péndulo)</td></tr>
            </table>
          </div>
        </section>
      </div>`;

    document.getElementById('rules-to-guide').onclick=()=>{tab='guia';syncHash();render()};
  }

  // ===== Vista: Lista / Proxies de cada mazo =====
  function deckText(k){
    const d=DATA.decks[k];
    const era=DATA.erasById[d.era];
    let s=`${d.name} (${era.nombre} - ${era.anio})\n`;
    for(const[t,l]of TYPES){
      const cs=d.cards.filter(c=>c.t===t);
      if(!cs.length)continue;
      s+='\n'+l+'\n'+cs.map(c=>c.q+'x '+c.n).join('\n')+'\n';
    }
    return s;
  }

  function renderDeck(k){
    const d=DATA.decks[k],era=DATA.erasById[d.era],g=DATA.guias[k];
    const v=document.getElementById('view');
    const col=deckColor(k);
    v.style.setProperty('--k',col);

    const main=d.cards.filter(c=>c.part==='main'),extra=d.cards.filter(c=>c.part==='extra');
    const sum=(a,f)=>a.filter(f).reduce((s,c)=>s+c.q,0);
    const mon=sum(main,c=>MAIN_MON_TYPES.has(c.t)),sp=sum(main,c=>c.t==='spell'),tr=sum(main,c=>c.t==='trap');
    const exCnt=sum(extra,()=>1);
    const st=state[k]||{};
    const total=d.cards.length,done=d.cards.filter(c=>st[c.n]).length;
    const totalProxies=mon+sp+tr+exCnt;

    let groups='';
    for(const[t,l]of TYPES){
      const cs=d.cards.filter(c=>c.t===t);
      if(!cs.length)continue;
      groups+=`<div class="group" style="--t:var(--${t})"><h4><span class="sw"></span>${l} <small>${cs.reduce((s,c)=>s+c.q,0)}</small></h4><div class="rows">`+
        cs.map(c=>{
          const id='ck-'+k+'-'+c.n.replace(/[^a-z0-9]/gi,'');
          const info=DATA.cartas[c.n];
          const brief=info?info.tipo:'';
          return `<div class="row${st[c.n]?' done':''}">
            <input type="checkbox" id="${id}" data-n="${esc(c.n)}" ${st[c.n]?'checked':''} aria-label="Proxy impreso: ${esc(c.n)}">
            <span class="qty">${c.q}×</span>
            <div class="row-art">
              ${thumbHtml(c.n,k,'mini-art')}
              <label for="${id}">
                <div class="nm">${esc(info&&info.nombre_es?info.nombre_es:c.n)}${info&&info.pre_errata?` <span class="pre-errata-tag">Pre-errata ${esc(era.anio.split(' ').pop())}</span>`:''}</div>
                <div class="pr"><span class="stock">${esc(info&&info.nombre_es&&info.nombre_es!==c.n?c.n+' · ':'')}${esc(brief)}</span>${reuseBadge(c.n,d.era)}</div>
              </label>
            </div>
            ${links(c,k)}
          </div>`;
        }).join('')+`</div></div>`;
    }

    v.innerHTML=`
      <div class="band">
        <div>
          <div class="eyebrow">${esc(era.nombre)} · ${esc(d.sub)}</div>
          <h2>${esc(d.name)}</h2>
          <div class="band-actions">
            <span class="lvl">${esc(era.master_rule)}</span>
            <button type="button" class="btn btn-accent" id="open-guide">Abrir guía de juego →</button>
            <button type="button" class="btn" id="open-proxy">Imprimir proxies (A4 · ${totalProxies} cartas)</button>
          </div>
        </div>
        <div class="counts">
          <div><b>${mon+sp+tr}</b><span>Main</span></div>
          <div><b>${mon}</b><span>Monstruos</span></div>
          <div><b>${sp}</b><span>Magias</span></div>
          <div><b>${tr}</b><span>Trampas</span></div>
          <div><b>${exCnt}</b><span>Extra</span></div>
        </div>
      </div>
      <div class="cols">
        <div class="main">
          <p class="plan">${esc(d.plan)}</p>
          <div class="toolbar">
            <span class="progress">${done} de ${total} cartas con proxy listo</span>
            <span class="bar"><i style="width:${total?done/total*100:0}%"></i></span>
            <span class="grow"></span>
            <span class="copied" id="copied" hidden>Lista copiada</span>
            <button class="btn" id="ydk">Descargar .ydk</button>
            <button class="btn" id="copy">Copiar lista</button>
            <button class="btn" id="reset">Desmarcar todo</button>
          </div>
          ${groups}
          <textarea id="fallback" readonly hidden style="width:100%;height:160px;font-family:var(--mono)"></textarea>
        </div>
        <aside class="side">
          <div class="chg">
            <h3>Resumen para imprimir proxies</h3>
            <p><b>${totalProxies} cartas totales</b> (${Math.ceil(totalProxies/9)} hojas A4 en grilla 3×3 a escala real 59×86 mm). Usá las casillas para marcar las que ya imprimiste o recortaste.</p>
          </div>
          ${g?`<div><h3>Jugadas clave</h3></div>
          <ul class="combos">${g.combos.map(cb=>`<li><b>${esc(cb.titulo)}:</b> ${esc(cb.resultado)}</li>`).join('')}</ul>
          <div><h3>Reglas clave de esta era</h3></div>
          <ul class="combos">${g.reglas_clave.slice(0,4).map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`:''}
        </aside>
      </div>`;

    document.getElementById('open-guide').onclick=()=>{tab='guia';guideDeck=k;syncHash();render()};
    document.getElementById('open-proxy').onclick=()=>openProxyModal(d.name,col,d.cards,k);
    v.querySelectorAll('input[type=checkbox]').forEach(i=>i.onchange=()=>{
      state[k]=state[k]||{};
      if(i.checked)state[k][i.dataset.n]=1;
      else delete state[k][i.dataset.n];
      save();
      renderDeck(k);
    });
    document.getElementById('reset').onclick=()=>{state[k]={};save();renderDeck(k)};
    document.getElementById('ydk').onclick=()=>downloadYdk(k);
    document.getElementById('copy').onclick=()=>{
      const txt=deckText(k);
      const ok=()=>{document.getElementById('copied').hidden=false};
      try{navigator.clipboard.writeText(txt).then(ok,()=>fb(txt))}catch(e){fb(txt)}
    };
    function fb(txt){const f=document.getElementById('fallback');f.hidden=false;f.value=txt;f.select()}
  }

  // ===== Vista: Buscador global y Staples repetidas entre eras =====
  function renderStaples(){
    const v=document.getElementById('view');
    v.style.removeProperty('--k');
    const allNames=Object.keys(USAGE).sort();
    const sharedCount=allNames.filter(n=>USAGE[n].eras.size>=2||USAGE[n].decks.length>=2).length;

    v.innerHTML=`
      <div class="band" style="--k:var(--muted)">
        <div>
          <div class="eyebrow">${allNames.length} cartas distintas en las 7 etapas · ${sharedCount} repetidas en 2+ mazos</div>
          <h2 style="color:var(--ink)">Buscador global y staples repetidas</h2>
          <p class="lede">Útil antes de imprimir proxies: acá ves qué cartas se repiten entre mazos y etapas (como Mystical Space Typhoon, Ash Blossom, Book of Moon o Torrential Tribute) para imprimirlas una sola vez e ir pasándolas de mazo.</p>
        </div>
        <div class="band-actions">
          <button type="button" class="btn btn-accent" id="print-filtered-staples">Imprimir selección filtrada (A4)</button>
        </div>
      </div>
      <div class="cpanel">
        <div class="search">
          <input id="sq" type="search" value="${esc(staplesState.q)}" placeholder="Buscar por nombre o efecto (ej. Ash Blossom, Mirror Force, Book of Moon...)" aria-label="Buscar carta en todas las eras">
          <select id="sera" aria-label="Filtrar por etapa">
            <option value="all">Todas las etapas</option>
            ${DATA.eras.map(e=>`<option value="${e.id}" ${staplesState.era===e.id?'selected':''}>${esc(e.corto)}</option>`).join('')}
          </select>
          <select id="sframe" aria-label="Filtrar por tipo">
            <option value="all">Todos los tipos</option>
            ${TYPES.map(([id,lbl])=>`<option value="${id}" ${staplesState.frame===id?'selected':''}>${esc(lbl)}</option>`).join('')}
          </select>
        </div>
        <div class="cfilters">
          <button type="button" class="fchip" id="sonly" aria-pressed="${staplesState.onlyShared}">Solo repetidas (2+ mazos)</button>
        </div>
        <div class="progress" id="scnt"></div>
        <div class="rows" id="sres"></div>
      </div>`;

    let lastList=[];
    const sq=document.getElementById('sq');
    const sera=document.getElementById('sera');
    const sframe=document.getElementById('sframe');
    const sonly=document.getElementById('sonly');

    const draw=()=>{
      const s=norm(staplesState.q.trim());
      const list=allNames.filter(n=>{
        const u=USAGE[n],info=DATA.cartas[n];
        if(staplesState.onlyShared&&u.decks.length<2)return false;
        if(staplesState.era!=='all'&&!u.eras.has(staplesState.era))return false;
        if(staplesState.frame!=='all'&&(!info||info.frame!==staplesState.frame))return false;
        if(s){
          const hay=norm([n,info?info.nombre_es||'':'',info?info.tipo:'',info?info.efecto:''].join(' '));
          if(!hay.includes(s))return false;
        }
        return true;
      }).sort((a,b)=>(USAGE[b].eras.size-USAGE[a].eras.size)||(USAGE[b].decks.length-USAGE[a].decks.length)||a.localeCompare(b));

      lastList=list;
      document.getElementById('scnt').textContent=`${list.length} cartas`+(list.length>150?' (mostrando 150)':'');
      document.getElementById('sres').innerHTML=list.slice(0,150).map(n=>{
        const u=USAGE[n],info=DATA.cartas[n];
        return `<div class="row crow" style="border-left-color:var(--${info?info.frame:'line'})">
          <div class="row-art">
            ${thumbHtml(n,'','mini-art')}
            <div>
              <div class="nm">${esc(info&&info.nombre_es?info.nombre_es:n)}${info&&info.nombre_es&&info.nombre_es!==n?` <span class="mono" style="font-weight:400">(${esc(n)})</span>`:''}</div>
              <div class="pr"><span class="stock">${esc(info?info.tipo:'')} · Máx. ${u.maxQ}× por mazo · ${u.eras.size} ${u.eras.size===1?'etapa':'etapas'}</span></div>
            </div>
          </div>
          <div class="use">${u.decks.map(x=>`<span class="pill" style="--k:${deckColor(x.k)}">${esc(x.era)} ${esc(x.corto)} ×${x.q}</span>`).join('')}</div>
          ${links({n},'')}
        </div>`;
      }).join('');
    };

    sq.oninput=()=>{staplesState.q=sq.value;draw()};
    sera.onchange=()=>{staplesState.era=sera.value;draw()};
    sframe.onchange=()=>{staplesState.frame=sframe.value;draw()};
    sonly.onclick=()=>{staplesState.onlyShared=!staplesState.onlyShared;sonly.setAttribute('aria-pressed',staplesState.onlyShared);draw()};
    document.getElementById('print-filtered-staples').onclick=()=>{
      const entries=lastList.slice(0,60).map(n=>({n,q:USAGE[n].maxQ,part:'main'}));
      openProxyModal('Selección de staples (máx. por mazo)', 'var(--a)', entries, null);
    };
    draw();
  }

  // ===== Vista: Revisar scans ES (QA visual antes de generar el PDF 310x460) =====
  function openScanZoom(cardName){
    if(!modal)return;
    const info=DATA.cartas[cardName];
    const list=esScanList(cardName);
    const idx=esScanIndex(cardName);
    const cur=list[idx];
    const enUrl=getArtId(cardName)?fullImg(getArtId(cardName)):'';
    modal.innerHTML=`<div class="cm-inner" style="--t:var(--${info?info.frame:'a'})">
      <div class="cm-top">
        <div>
          <div class="eyebrow">Inspección de scan · ${esc(cardName)}</div>
          <h3>${esc((info&&info.nombre_es)||cardName)}</h3>
        </div>
        <button type="button" class="cm-close" aria-label="Cerrar">&times;</button>
      </div>
      <div class="zoom-pair">
        <div class="zoom-col">
          <div class="zoom-lbl">Scan ES actual (${idx+1}/${list.length}${cur&&cur.y?' · '+cur.y:''}${cur&&cur.w?' · '+cur.w+'×'+cur.h:''})</div>
          ${cur?`<img class="zoom-img" src="${cur.u}" alt="${esc(cardName)}">`:''}
        </div>
        ${enUrl?`<div class="zoom-col">
          <div class="zoom-lbl">Referencia EN (YGOPRODeck)</div>
          <img class="zoom-img" src="${enUrl}" alt="${esc(cardName)} EN">
        </div>`:''}
      </div>
      <div class="band-actions">
        ${list.length>1?`<button type="button" class="btn" id="zm-prev">← Edición anterior</button><button type="button" class="btn" id="zm-next">Siguiente edición →</button>`:''}
        <button type="button" class="btn ${badScans[cardName]?'btn-warn-on':''}" id="zm-bad">${badScans[cardName]?'✓ Marcada: se lee mal':'⚑ Marcar: se lee mal'}</button>
        <button type="button" class="btn" id="zm-close">Cerrar</button>
      </div>
    </div>`;
    modal.querySelector('.cm-close').onclick=()=>modal.close();
    modal.querySelector('#zm-close').onclick=()=>modal.close();
    const stepRev=d=>{
      const nIdx=(esScanIndex(cardName)+d+list.length)%list.length;
      if(nIdx===0)delete scanPref[cardName];else scanPref[cardName]=list[nIdx].u;
      saveScanPref();
      openScanZoom(cardName);
      if(tab==='revisar')renderReview();
    };
    const zp=modal.querySelector('#zm-prev'),zn=modal.querySelector('#zm-next');
    if(zp)zp.onclick=()=>stepRev(-1);
    if(zn)zn.onclick=()=>stepRev(1);
    modal.querySelector('#zm-bad').onclick=()=>{
      if(badScans[cardName])delete badScans[cardName];else badScans[cardName]=1;
      saveBadScans();
      openScanZoom(cardName);
      if(tab==='revisar'){renderTabs();renderReview()}
    };
    if(typeof modal.showModal==='function'){if(!modal.open)modal.showModal()}else modal.setAttribute('open','');
  }

  function renderReview(){
    const v=document.getElementById('view');
    v.style.setProperty('--k','var(--warn)');
    const allNames=Object.keys(USAGE).sort((a,b)=>{
      const ea=Math.min(...[...USAGE[a].eras].map(x=>DATA.erasById[x].orden));
      const eb=Math.min(...[...USAGE[b].eras].map(x=>DATA.erasById[x].orden));
      return (ea-eb)||a.localeCompare(b);
    });
    const badCount=Object.keys(badScans).length;
    const changedCount=Object.keys(scanPref).length;

    v.innerHTML=`
      <div class="band">
        <div>
          <div class="eyebrow">Control de calidad visual · 431 cartas únicas</div>
          <h2>Revisar scans ES antes del PDF</h2>
          <p class="lede">Revisá los scans por etapa. Si una carta tiene foil brillante o marca de agua, tocá <b>⇄ Otra edición</b> para probar scans anteriores de la misma Wiki ES; si ninguna se lee bien, tocala con <b>⚑ Se lee mal</b> y al final tocá <b>Copiar reporte</b> para pasármelo.</p>
        </div>
        <div class="band-actions">
          <button type="button" class="btn btn-accent" id="rev-copy">Copiar reporte (${badCount} mal · ${changedCount} cambiadas)</button>
          <span class="copied" id="rev-copied" hidden>¡Reporte copiado!</span>
        </div>
      </div>
      <div class="cpanel">
        <div class="search">
          <input id="rq" type="search" value="${esc(reviewState.q)}" placeholder="Buscar por nombre en español o inglés..." aria-label="Buscar carta para revisar">
          <select id="rera" aria-label="Filtrar por etapa">
            <option value="all" ${reviewState.era==='all'?'selected':''}>Todas las etapas (431)</option>
            ${DATA.eras.map(e=>{
              const cnt=allNames.filter(n=>USAGE[n].eras.has(e.id)).length;
              return `<option value="${e.id}" ${reviewState.era===e.id?'selected':''}>${esc(e.corto)} (${cnt} cartas)</option>`;
            }).join('')}
          </select>
          <select id="rfilt" aria-label="Filtrar por estado">
            <option value="all" ${reviewState.filter==='all'?'selected':''}>Todas</option>
            <option value="bad" ${reviewState.filter==='bad'?'selected':''}>Marcadas: se lee mal (${badCount})</option>
            <option value="multi" ${reviewState.filter==='multi'?'selected':''}>Con varias ediciones</option>
            <option value="changed" ${reviewState.filter==='changed'?'selected':''}>Editadas por vos (${changedCount})</option>
          </select>
          <button type="button" class="btn" id="rsize">${reviewState.size==='large'?'Vista normal':'Vista grande'}</button>
        </div>
        <div class="toolbar">
          <span class="progress" id="rcnt"></span>
          <span class="grow"></span>
          ${badCount?`<button type="button" class="btn" id="rclear-bad">Desmarcar las ${badCount} malas</button>`:''}
        </div>
        <textarea id="rev-fallback" readonly hidden style="width:100%;height:140px;font-family:var(--mono);font-size:12px"></textarea>
        <div class="rev-grid${reviewState.size==='large'?' large':''}" id="rgrid"></div>
      </div>`;

    const rq=document.getElementById('rq'),rera=document.getElementById('rera'),rfilt=document.getElementById('rfilt');
    const grid=document.getElementById('rgrid'),cnt=document.getElementById('rcnt');

    const draw=()=>{
      const s=norm(reviewState.q.trim());
      const list=allNames.filter(n=>{
        const u=USAGE[n],info=DATA.cartas[n];
        if(reviewState.era!=='all'&&!u.eras.has(reviewState.era))return false;
        if(reviewState.filter==='bad'&&!badScans[n])return false;
        if(reviewState.filter==='multi'&&esScanList(n).length<2)return false;
        if(reviewState.filter==='changed'&&!scanPref[n])return false;
        if(s){
          const hay=norm([n,info?info.nombre_es||'':''].join(' '));
          if(!hay.includes(s))return false;
        }
        return true;
      });
      cnt.textContent=`Mostrando ${list.length} cartas · Tocá cualquier carta para ampliarla junto a la versión en inglés`;
      grid.innerHTML=list.map(n=>{
        const info=DATA.cartas[n];
        const revs=esScanList(n);
        const idx=esScanIndex(n);
        const cur=revs[idx];
        const isBad=Boolean(badScans[n]);
        const isChg=Boolean(scanPref[n]);
        const erasLbl=[...USAGE[n].eras].sort().join(', ');
        return `<article class="rev-card${isBad?' is-bad':''}${isChg?' is-chg':''}">
          <button type="button" class="rev-img-btn" data-zoom="${esc(n)}" title="Ampliar y comparar con EN">
            <img src="${cur?cur.u:''}" alt="${esc(n)}" loading="lazy">
          </button>
          <div class="rev-meta">
            <div class="rev-name">${esc((info&&info.nombre_es)||n)}</div>
            <div class="rev-sub">${esc(n)} · ${esc(erasLbl)}${cur&&cur.y?' · '+cur.y:''}${cur&&cur.w?' · '+cur.w+'×'+cur.h:''}</div>
          </div>
          <div class="rev-actions">
            ${revs.length>1?`<button type="button" class="btn btn-sm" data-rnext="${esc(n)}">⇄ ${idx+1}/${revs.length}</button>`:`<span class="mono">1 edición</span>`}
            <button type="button" class="btn btn-sm${isBad?' btn-warn-on':''}" data-rbad="${esc(n)}">${isBad?'✓ Mal':'⚑ Se lee mal'}</button>
          </div>
        </article>`;
      }).join('');

      grid.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>openScanZoom(b.dataset.zoom));
      grid.querySelectorAll('[data-rnext]').forEach(b=>b.onclick=()=>{
        const n=b.dataset.rnext,revs=esScanList(n);
        if(revs.length<2)return;
        const nextIdx=(esScanIndex(n)+1)%revs.length;
        if(nextIdx===0)delete scanPref[n];else scanPref[n]=revs[nextIdx].u;
        saveScanPref();
        // Actualiza solo esta tarjeta sin perder el scroll!
        const card=b.closest('.rev-card');
        const cur=revs[nextIdx];
        card.classList.toggle('is-chg',Boolean(scanPref[n]));
        card.querySelector('img').src=cur.u;
        b.textContent=`⇄ ${nextIdx+1}/${revs.length}`;
        const sub=card.querySelector('.rev-sub');
        sub.textContent=`${n} · ${[...USAGE[n].eras].sort().join(', ')}${cur.y?' · '+cur.y:''}${cur.w?' · '+cur.w+'×'+cur.h:''}`;
        document.getElementById('rev-copy').textContent=`Copiar reporte (${Object.keys(badScans).length} mal · ${Object.keys(scanPref).length} cambiadas)`;
      });
      grid.querySelectorAll('[data-rbad]').forEach(b=>b.onclick=()=>{
        const n=b.dataset.rbad;
        if(badScans[n])delete badScans[n];else badScans[n]=1;
        saveBadScans();
        const isBad=Boolean(badScans[n]);
        const card=b.closest('.rev-card');
        card.classList.toggle('is-bad',isBad);
        b.classList.toggle('btn-warn-on',isBad);
        b.textContent=isBad?'✓ Mal':'⚑ Se lee mal';
        document.getElementById('rev-copy').textContent=`Copiar reporte (${Object.keys(badScans).length} mal · ${Object.keys(scanPref).length} cambiadas)`;
        renderTabs();
      });
    };

    rq.oninput=()=>{reviewState.q=rq.value;draw()};
    rera.onchange=()=>{reviewState.era=rera.value;draw()};
    rfilt.onchange=()=>{reviewState.filter=rfilt.value;draw()};
    document.getElementById('rsize').onclick=()=>{reviewState.size=reviewState.size==='large'?'normal':'large';renderReview()};
    const clr=document.getElementById('rclear-bad');
    if(clr)clr.onclick=()=>{badScans={};saveBadScans();renderTabs();renderReview()};
    document.getElementById('rev-copy').onclick=()=>{
      const badList=Object.keys(badScans).sort();
      const chgList=Object.entries(scanPref).sort((a,b)=>a[0].localeCompare(b[0]));
      let txt='=== REPORTE DE SCANS ES ===\n';
      txt+=`\nSE LEEN MAL (${badList.length}):\n`;
      txt+=badList.length?badList.map(n=>`- ${n} (${(DATA.cartas[n]&&DATA.cartas[n].nombre_es)||n})`).join('\n'):'(ninguna marcada)';
      txt+=`\n\nEDICIONES ELEGIDAS MANUALMENTE (${chgList.length}):\n`;
      txt+=chgList.length?chgList.map(([n,u])=>`- ${n} => ${u}`).join('\n'):'(ninguna cambiada)';
      const ok=()=>{const el=document.getElementById('rev-copied');if(el)el.hidden=false};
      const fb=()=>{const f=document.getElementById('rev-fallback');f.hidden=false;f.value=txt;f.select()};
      try{navigator.clipboard.writeText(txt).then(ok,fb)}catch(e){fb()}
    };
    draw();
  }

  function render(){
    renderEraBar();
    renderTabs();
    if(tab==='guia')renderGuide();
    else if(tab==='reglas')renderRules();
    else if(tab==='staples')renderStaples();
    else if(tab==='revisar')renderReview();
    else if(DATA.decks[tab])renderDeck(tab);
    else{tab='guia';renderGuide()}
  }
  render();
}

boot().catch(err=>{
  const v=document.getElementById('view');
  v.textContent='No se pudieron cargar los datos de Eras: '+err.message+'. Levantá un servidor local (python3 -m http.server 8000).';
  v.style.padding='20px';
});
