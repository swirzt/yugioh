// Carpeta de Duelos: carga los datos de /data y arma la página (carpeta, guía de juego, reglas y artes locales).
// Datos: data/config.json, data/mazos.json, data/ajustes.json, data/cartas.json, data/guias.json.
const TCG='https://partner.tcgplayer.com/c/5616751/1830156/21018?u=';

async function getJSON(path){
  const r=await fetch(path,{cache:'no-cache'});
  if(!r.ok)throw new Error(path+' respondió '+r.status);
  return r.json();
}

// Une la colección exportada con los mazos, la enciclopedia de cartas y las guías de juego.
function buildData(m,actual,anterior,ajustes,cartasDoc,guiasDoc){
  const rows={};for(const r of actual)(rows[r.name]=rows[r.name]||[]).push(r);
  const old={};for(const r of anterior)old[r.name]=(old[r.name]||0)+r.quantity;
  const adj=(ajustes&&ajustes.cartas)||{};
  const info=n=>{const ps=rows[n]||[];const own=ps.reduce((s,r)=>s+r.quantity,0)+((adj[n]&&adj[n].delta)||0);
    return {id:ps[0]?String(parseInt(ps[0].id,10)):'',u:ps[0]?ps[0].tcgplayerUrl.replace(TCG,''):'',own}};
  const decks={},where={};
  for(const[k,d]of Object.entries(m.mazos)){
    decks[k]={...d,cards:d.cards.map(c=>{const i=info(c.n);(where[c.n]=where[c.n]||[]).push([k,c.q,c.b?1:0]);
      return {...c,b:c.b||null,nw:c.nw||0,id:i.id,prints:[{u:i.u}]}})};
  }
  const names=[...new Set([...Object.keys(rows),...Object.keys(adj)])].sort();
  const col=names.map(n=>{const i=info(n);return {n,dl:i.own-(old[n]||0),id:i.id,own:i.own,w:where[n]||[],prints:[{u:i.u}]}});
  return {
    decks,
    col,
    armados:m.armados,
    cartas:(cartasDoc&&cartasDoc.cartas)||{},
    guias:(guiasDoc&&guiasDoc.guias)||{},
  };
}

async function boot(){
  const cfg=await getJSON('data/config.json');
  const [m,actual,anterior,ajustes,cartasDoc,guiasDoc]=await Promise.all([
    getJSON('data/mazos.json'),
    getJSON(cfg.actual),
    getJSON(cfg.anterior),
    getJSON(cfg.ajustes),
    getJSON('data/cartas.json'),
    getJSON('data/guias.json'),
  ]);
  start(buildData(m,actual,anterior,ajustes,cartasDoc,guiasDoc));
}

function start(DATA){
  const TYPES=[['normal','Monstruos normales'],['effect','Monstruos de efecto'],['ritual','Rituales'],['spell','Magias'],['trap','Trampas'],['fusion','Extra Deck (Fusión)']];
  const KCOL={A:'var(--a)',B:'var(--b)',C:'var(--c)',D:'var(--d)',E:'var(--e)',F:'var(--f)',G:'var(--g)',H:'var(--h)'};
  const POLY_DECKS=['B','D','H'];
  const CANONICAL_YDK={'Dian Keto the Cure Master':'84257639','La Jinn the Mystical Genie of the Lamp':'97590747','Spellbinding Circle':'18807108'};
  const SHORT=Object.fromEntries(Object.entries(DATA.decks).map(([k,d])=>[k,d.corto]));
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const slug=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  function buildYdk(k){
    const d=DATA.decks[k],main=[],extra=[];
    for(const c of d.cards){
      const raw=CANONICAL_YDK[c.n]||(DATA.cartas[c.n]&&DATA.cartas[c.n].id)||c.id;
      const cid=String(parseInt(raw,10));
      const dst=c.part==='main'?main:extra;
      for(let i=0;i<c.q;i++)dst.push(cid);
    }
    return ['#created by Carpeta de Duelos - '+d.name,'#main',...main,'#extra',...extra,'!side',''].join('\n');
  }
  function downloadYdk(k){
    const d=DATA.decks[k];
    const blob=new Blob([buildYdk(k)],{type:'text/plain;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download=slug(d.name)+'.ydk';
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const api=n=>'https://db.ygoprodeck.com/api/v7/cardinfo.php?name='+encodeURIComponent(n);
  const img=id=>'https://images.ygoprodeck.com/images/cards/'+id+'.jpg';
  const localArt=id=>'assets/art/'+id+'.jpg';
  const wiki=n=>'https://yugipedia.com/wiki/'+encodeURIComponent(n.replace(/ /g,'_'));

  let state={};try{state=JSON.parse(localStorage.getItem('ygo-check')||'{}')}catch(e){}
  const save=()=>{try{localStorage.setItem('ygo-check',JSON.stringify(state))}catch(e){}};

  // Preferencias de arte alterno por nombre de carta
  let artPref={};try{artPref=JSON.parse(localStorage.getItem('ygo-art')||'{}')}catch(e){}
  const saveArt=()=>{try{localStorage.setItem('ygo-art',JSON.stringify(artPref))}catch(e){}};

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
    // Actualiza en vivo todas las imágenes y contadores visibles de esta carta sin perder scroll ni filtros
    const src=localArt(nextId);
    document.querySelectorAll('img[data-art-img]').forEach(el=>{
      if(el.dataset.artImg===cardName){el.src=src;el.hidden=false}
    });
    document.querySelectorAll('[data-art-label]').forEach(el=>{
      if(el.dataset.artLabel===cardName){
        el.textContent=el.dataset.artFormat==='short'?`⇄ ${nextIdx+1}/${list.length}`:`Arte ${nextIdx+1}/${list.length}`;
      }
    });
    document.querySelectorAll('a[data-art-full]').forEach(el=>{
      if(el.dataset.artFull===cardName)el.href=img(nextId);
    });
  }

  let tab=DATA.armados[0];
  let guideDeck=null;
  let guideSub='estrategia';
  const handSel={}; // { deckKey: Set<cardName> }
  const sitSel={};  // { deckKey: situationId }
  const rivalSel={};// { deckKey: rivalDeckKey }
  const cardFilterState={q:'',f:'all'};

  try{
    tab=localStorage.getItem('ygo-tab')||tab;
    const savedG=localStorage.getItem('ygo-guide-deck');
    if(savedG&&DATA.decks[savedG])guideDeck=savedG;
    const savedSub=localStorage.getItem('ygo-guide-sub');
    if(savedSub&&['estrategia','jugar','cartas','rival'].includes(savedSub))guideSub=savedSub;
  }catch(e){}

  function applyHash(){
    const h=location.hash;
    if(!h)return;
    if(h==='#guia'){tab='guia';guideDeck=null;return}
    const mg=h.match(/^#guia-([A-H])$/);
    if(mg&&DATA.decks[mg[1]]){tab='guia';guideDeck=mg[1];return}
    if(/^#(A|B|C|D|E|F|G|H|col|ana|reglas)$/.test(h)){tab=h.slice(1)}
  }
  applyHash();

  function syncHash(){
    const next=tab==='guia'?(guideDeck?'#guia-'+guideDeck:'#guia'):'#'+tab;
    if(location.hash!==next){
      try{history.replaceState(null,'',next)}catch(e){}
    }
    try{
      localStorage.setItem('ygo-tab',tab);
      if(guideDeck)localStorage.setItem('ygo-guide-deck',guideDeck);
      else localStorage.removeItem('ygo-guide-deck');
      localStorage.setItem('ygo-guide-sub',guideSub);
    }catch(e){}
  }

  window.addEventListener('hashchange',()=>{applyHash();render()});

  const BUILD=DATA.armados;
  const OWN=Object.fromEntries(DATA.col.map(c=>[c.n,c.own]));
  const USEDB={};for(const k of BUILD)for(const c of DATA.decks[k].cards)USEDB[c.n]=(USEDB[c.n]||0)+c.q;

  function links(c,deckKey){
    const hasEs=Boolean(DATA.cartas[c.n]);
    const fullId=hasEs?getArtId(c.n):c.id;
    return `<span class="links">${hasEs?`<button type="button" class="link-es" data-card="${esc(c.n)}" data-deck="${esc(deckKey||'')}">Texto ES</button>`:''}<a href="${img(fullId)}" ${hasEs?`data-art-full="${esc(c.n)}"`:''} target="_blank" rel="noopener">Carta</a><a href="${wiki(c.n)}" target="_blank" rel="noopener">Wiki</a>${c.prints[0]&&c.prints[0].u?`<a href="${TCG+c.prints[0].u}" target="_blank" rel="noopener">TCGplayer</a>`:''}</span>`;
  }

  function stock(c,k){
    const o=OWN[c.n]||0;
    if(!BUILD.includes(k))return `<span class="stock">Tenés ${o}</span>`;
    const sp=o-(USEDB[c.n]||0);
    const others=BUILD.filter(x=>x!==k&&DATA.decks[x].cards.some(d=>d.n===c.n));
    return `<span class="stock">Tenés ${o} · usás ${c.q} acá${others.length?` y ${USEDB[c.n]-c.q} en ${others.map(x=>esc(SHORT[x])).join(', ').replace(/, ([^,]*)$/,' y $1')}`:''}</span>`+(sp>0?`<span class="spare">${sp} de repuesto para elegir la mejor</span>`:sp<0?`<span class="loan">Te faltan ${-sp}: hoy se comparte entre mazos</span>`:`<span class="nospare">Sin repuesto</span>`);
  }

  function cardStatsLine(info){
    if(!info)return '';
    const parts=[`<span>${esc(info.tipo)}</span>`];
    if(info.lvl!=null)parts.push(`<span>Nivel ${info.lvl}</span>`);
    if(info.atr)parts.push(`<span>${esc(info.atr)}</span>`);
    if(info.raza)parts.push(`<span>${esc(info.raza)}</span>`);
    if(info.atk!==undefined)parts.push(`<span class="stat-atk">ATK ${esc(info.atk)} / DEF ${esc(info.def)}</span>`);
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
    const atk=info&&info.atk!==undefined?`<small>${esc(info.atk)}/${esc(info.def)}</small>`:'';
    return `<button type="button" class="cchip" style="--t:var(--${frame})" data-card="${esc(cardName)}" data-deck="${esc(deckKey||'')}">${esc(cardName)}${atk}</button>`;
  }

  function thumbHtml(cardName,deckKey,sizeCls){
    const info=DATA.cartas[cardName];
    const aid=getArtId(cardName);
    if(!info||!aid)return '';
    return `<button type="button" class="art-thumb-btn" data-card="${esc(cardName)}" data-deck="${esc(deckKey||'')}" title="Ver ficha en español de ${esc(cardName)}"><img class="art-thumb ${sizeCls}" style="--t:var(--${info.frame})" data-art-img="${esc(cardName)}" src="${localArt(aid)}" alt="${esc(cardName)}" loading="lazy" onerror="this.hidden=true"></button>`;
  }

  function artSwitchBtn(cardName){
    const list=artList(cardName);
    if(list.length<2)return '';
    const idx=artIndex(cardName);
    return `<button type="button" class="art-switch" data-art-cycle="${esc(cardName)}" data-art-label="${esc(cardName)}" data-art-format="short" title="Cambiar al arte alterno (se recuerda en este navegador)">⇄ ${idx+1}/${list.length}</button>`;
  }

  // ===== Modal de detalle de carta en español + selector de arte alterno =====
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

    modal.innerHTML=`<div class="cm-inner" style="--t:var(--${info.frame})">
      <div class="cm-top">
        <div>
          <div class="eyebrow">${esc(info.tipo)}${deckCard?` · ${deckCard.q}× en ${esc(deck.name)}`:''}</div>
          <h3>${esc(cardName)}</h3>
        </div>
        <button type="button" class="cm-close" aria-label="Cerrar">&times;</button>
      </div>
      ${cardStatsLine(info)}
      ${info.mat?`<div class="cmat">Materiales: ${esc(info.mat)}</div>`:''}
      <div class="cm-art-wrap">
        ${curId?`<div class="cm-art-box">
          <img class="cm-art" data-art-img="${esc(cardName)}" src="${localArt(curId)}" alt="${esc(cardName)}" onerror="this.hidden=true">
          ${artes.length>1?`<div class="cm-art-ctrl">
            <button type="button" class="art-nav" data-art-prev="${esc(cardName)}" aria-label="Arte anterior">←</button>
            <span class="art-count" data-art-label="${esc(cardName)}">Arte ${idx+1}/${artes.length}</span>
            <button type="button" class="art-nav" data-art-next="${esc(cardName)}" aria-label="Arte siguiente">→</button>
          </div>`:''}
        </div>`:''}
        <div class="cm-art-col">
          <p class="cefecto"><b>Qué hace:</b> ${esc(info.efecto)}</p>
          ${info.ojo?`<div class="cojo"><b>Ojo / Reglas:</b> ${esc(info.ojo)}</div>`:''}
          ${tip?`<p class="ctip"><b>Tip${deckKey?' en este mazo':''}:</b> ${esc(tip)}</p>`:''}
        </div>
      </div>
      <div class="ccard-foot">
        ${curId?`<a href="${img(curId)}" data-art-full="${esc(cardName)}" target="_blank" rel="noopener">Ver carta completa</a> · `:''}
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
  if(modal){
    modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
  }

  // Delegación global para abrir ficha de carta o rotar arte alterno
  document.getElementById('view').addEventListener('click',e=>{
    const cyc=e.target.closest('[data-art-cycle]');
    if(cyc){
      e.stopPropagation();
      cycleArt(cyc.dataset.artCycle,1);
      return;
    }
    const btn=e.target.closest('[data-card]');
    if(btn&&!btn.classList.contains('hand-chip')){
      openCardModal(btn.dataset.card,btn.dataset.deck||'');
    }
  });

  function renderTabs(){
    const t=document.getElementById('tabs');
    const btn=([k,d])=>`<button class="tab" role="tab" id="tab-${k}" style="--k:${KCOL[k]}" aria-selected="${tab===k}" data-k="${k}"><span class="dot"></span>${esc(d.name)}</button>`;
    const rest=Object.keys(DATA.decks).filter(k=>!BUILD.includes(k));
    t.innerHTML=
      `<span class="tlabel">Modo Duelo</span>`+
      `<button class="tab tab-guide" role="tab" id="tab-guia" aria-selected="${tab==='guia'}" data-k="guia"><span class="dot"></span>Guía de juego</button>`+
      `<button class="tab tab-rules" role="tab" id="tab-reglas" style="--k:var(--e)" aria-selected="${tab==='reglas'}" data-k="reglas"><span class="dot"></span>Cómo jugar</button>`+
      `<span class="tlabel">Armar mazos (carpeta)</span>`+
      BUILD.map(k=>btn([k,DATA.decks[k]])).join('')+
      `<span class="tlabel">Análisis y colección</span>`+
      rest.map(k=>btn([k,DATA.decks[k]])).join('')+
      `<button class="tab" role="tab" id="tab-ana" aria-selected="${tab==='ana'}" data-k="ana"><span class="dot"></span>Análisis y préstamos</button>`+
      `<button class="tab" role="tab" id="tab-col" aria-selected="${tab==='col'}" data-k="col"><span class="dot"></span>Buscar en la colección</button>`;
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
    const v=document.getElementById('view');
    v.style.removeProperty('--k');
    v.innerHTML=`
      <div class="band" style="--k:var(--a)">
        <div>
          <div class="eyebrow">Modo Duelo · Referencia para la mesa</div>
          <h2>Elegí tu mazo para jugar</h2>
          <p class="lede">Cada guía trae el plan de juego, el flujo del truco principal, un asistente según tu mano y el texto oficial de todas las cartas con sus dibujos (y cambio de arte alterno).</p>
        </div>
      </div>
      <div class="gbody">
        <div class="rules-banner">
          <p><b>¿Hace mucho que no jugás o hay dudas de reglas?</b> Revisá las fases, el robo del Turno 1, dirigir vs. no dirigir, magias rápidas y acuerdos rápidos.</p>
          <button type="button" class="btn" id="picker-to-rules">Abrir Cómo jugar →</button>
        </div>
        <div class="deck-grid">
          ${BUILD.map(k=>{
            const d=DATA.decks[k],g=DATA.guias[k];
            return `<button type="button" class="deck-card" style="--k:${KCOL[k]}" data-pick="${k}">
              <span class="dc-sub">${esc(d.sub)}</span>
              <h3>${esc(d.name)}</h3>
              <p class="dc-tag">${esc(g?g.tagline:d.plan)}</p>
              <div class="dc-meta">
                <span class="meta-pill k">Nivel: ${esc(d.lvl)}</span>
                ${g?`<span class="meta-pill">Velocidad: ${esc(g.velocidad)}</span><span class="meta-pill">Uso: ${esc(g.dificultad)}</span>`:''}
              </div>
            </button>`;
          }).join('')}
        </div>
      </div>`;
    document.getElementById('picker-to-rules').onclick=()=>{tab='reglas';syncHash();render()};
    v.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
      guideDeck=b.dataset.pick;
      cardFilterState.q='';cardFilterState.f='all';
      syncHash();
      render();
    });
  }

  function renderGuide(){
    if(!guideDeck||!DATA.decks[guideDeck]){renderGuidePicker();return}
    const k=guideDeck,d=DATA.decks[k],g=DATA.guias[k],v=document.getElementById('view');
    v.style.setProperty('--k',KCOL[k]);

    const uniqCount=d.cards.length;
    v.innerHTML=`
      <div class="gswitch">
        <span class="gswitch-lbl">Mazo:</span>
        <button type="button" class="gpill" id="g-all">← Todos</button>
        ${BUILD.map(x=>`<button type="button" class="gpill" style="--k:${KCOL[x]}" data-gdeck="${x}" aria-current="${x===k}"><span class="dot"></span>${esc(SHORT[x])}</button>`).join('')}
      </div>
      <div class="band">
        <div>
          <div class="eyebrow">Guía de juego · ${esc(d.sub)}</div>
          <h2>${esc(d.name)}</h2>
          <div class="band-actions">
            <span class="lvl">Nivel: ${esc(d.lvl)}</span>
            ${g?`<span class="meta-pill">Velocidad: ${esc(g.velocidad)}</span><span class="meta-pill">Dificultad: ${esc(g.dificultad)}</span>`:''}
            ${(g&&g.estilo||[]).map(e=>`<span class="meta-pill">${esc(e)}</span>`).join('')}
          </div>
        </div>
        <div class="band-actions">
          <button type="button" class="btn" id="g-ydk" title="Descargar mazo para EDOPro / Dueling Nexus">Descargar .ydk</button>
          <button type="button" class="btn" id="g-to-rules">Cómo jugar</button>
          <button type="button" class="btn" id="g-to-list">Ver lista / carpeta →</button>
        </div>
      </div>
      <div class="gsubtabs" role="tablist">
        <button type="button" class="gsub" role="tab" data-sub="estrategia" aria-selected="${guideSub==='estrategia'}">Estrategia y flujo</button>
        <button type="button" class="gsub" role="tab" data-sub="jugar" aria-selected="${guideSub==='jugar'}">¿Qué juego ahora?</button>
        <button type="button" class="gsub" role="tab" data-sub="cartas" aria-selected="${guideSub==='cartas'}">Cartas en español (${uniqCount})</button>
        <button type="button" class="gsub" role="tab" data-sub="rival" aria-selected="${guideSub==='rival'}">Vs. rival</button>
      </div>
      <div class="gbody" id="g-content"></div>`;

    document.getElementById('g-all').onclick=()=>{guideDeck=null;syncHash();render()};
    document.getElementById('g-ydk').onclick=()=>downloadYdk(k);
    document.getElementById('g-to-rules').onclick=()=>{tab='reglas';syncHash();render()};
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
        <h3>Combos y sinergias existentes</h3>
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
        <h3>Ojo en la mesa (reglas clave y erratas)</h3>
        <ul class="rules-list">${g.reglas_clave.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>
      </section>`;
  }

  const SITUATIONS=[
    {id:'apertura',title:'Arranco (Turnos 1–2)',sub:'Qué bajar primero',roles:['apertura','buscador'],desc:'Priorizá establecer mesa segura o buscar tus piezas clave sin gastar tus remociones fuertes demasiado pronto.'},
    {id:'remocion',title:'Rival tiene monstruo grande',sub:'Sacar jefes y muros',roles:['remocion'],desc:'Estas son las cartas de tu mazo que destruyen, destierran, roban o devuelven monstruos peligrosos del rival:'},
    {id:'backrow',title:'Muchas magias / trampas',sub:'Limpiar fila trasera',roles:['backrow'],desc:'Antes de comprometer tu monstruo jefe o atacar con todo, buscá limpiar sus defensas con estas cartas:'},
    {id:'defensa',title:'Necesito aguantar',sub:'Frenar ataques y daño',roles:['defensa'],desc:'Cartas para comprar turnos, frenar ataques o castigar al rival cuando se lanza a pegar:'},
    {id:'recursos',title:'Buscar / usar cementerio',sub:'Robar y revivir',roles:['buscador','cementerio'],desc:'Herramientas de tu mazo para buscar piezas, refrescar mano o aprovechar el cementerio:'},
    {id:'cierre',title:'Quiero cerrar el duelo',sub:'Rematadores y boosts',roles:['cierre','boost'],desc:'Tus cartas para empujar los últimos puntos de vida o concretar tu condición de victoria:'},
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
      const rank=info&&info.roles?Math.min(...info.roles.map(r=>roleOrder[r]||99)):99;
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
              return `<div class="rec-item" style="--t:var(--${info.frame})">
                <div class="rec-row">
                  ${thumbHtml(c.n,k,'rec-art')}
                  <div class="rec-body">
                    <div class="rec-item-head">
                      <div><b>${c.q}× ${esc(c.n)}</b> <span class="mono">${info.atk!==undefined?`ATK ${info.atk}/${info.def}`:esc(info.tipo)}</span></div>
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
            <p class="note">Tocá las cartas que robaste para detectar combos listos, qué carta te falta y cómo conviene jugarlas.</p>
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
                        <div><b>${esc(n)}</b> · <span class="mono">${info.atk!==undefined?`Nv.${info.lvl} · ${info.atk}/${info.def}`:esc(info.tipo)}</span></div>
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

    box.querySelectorAll('[data-sit]').forEach(b=>b.onclick=()=>{
      sitSel[k]=b.dataset.sit;
      renderGuidePlayHelper(box,k,d,g);
    });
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
    const FILTERS=[
      ['all','Todas'],
      ['mon','Monstruos'],
      ['spell','Magias'],
      ['trap','Trampas'],
      ['fusion','Extra'],
      ['ojo','Con reglas / erratas'],
    ];
    box.innerHTML=`
      <section class="gsec">
        <h3>Explicación de todas las cartas del mazo en español</h3>
        <p class="note">Con dibujo central y estadísticas oficiales. En las cartas que tienen arte alterno tocá <b>⇄</b> para elegir el dibujo igual al de tu carta física (se recuerda en este navegador).</p>
        <div class="search">
          <input id="gc-q" type="search" value="${esc(cardFilterState.q)}" placeholder="Buscar por nombre, efecto o palabra (ej. reborn, destruir, dragón...)" aria-label="Buscar carta del mazo">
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
        if(f==='mon'&&!['normal','effect','ritual'].includes(info.frame))return false;
        if(f==='spell'&&info.frame!=='spell')return false;
        if(f==='trap'&&info.frame!=='trap')return false;
        if(f==='fusion'&&info.frame!=='fusion')return false;
        if(f==='ojo'&&!info.ojo)return false;
        if(s){
          const hay=norm([c.n,info.tipo,info.raza||'',info.atr||'',info.efecto,info.ojo||'',cardTip(c.n,k)].join(' '));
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
                <div class="ccard-name">${esc(c.n)}</div>
                <span class="ccard-qty">${c.q}×${c.part==='extra'?' · Extra':''}</span>
              </div>
              ${cardStatsLine(info)}
            </div>
          </div>
          ${info.mat?`<div class="cmat">Materiales: ${esc(info.mat)}</div>`:''}
          <p class="cefecto">${esc(info.efecto)}</p>
          ${info.ojo?`<div class="cojo"><b>Ojo / Errata:</b> ${esc(info.ojo)}</div>`:''}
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
    const rivals=BUILD.filter(x=>x!==k);
    if(!rivalSel[k]||rivalSel[k]===k)rivalSel[k]=rivals[0];
    const rk=rivalSel[k],rd=DATA.decks[rk],rg=DATA.guias[rk];
    const polyClash=POLY_DECKS.includes(k)&&POLY_DECKS.includes(rk);
    const rivalThreats=rd.cards.filter(c=>{
      const info=DATA.cartas[c.n];
      return info&&info.roles&&info.roles.includes('cierre');
    });

    box.innerHTML=`
      <section class="gsec">
        <h3>¿Contra qué mazo jugás?</h3>
        <div class="vs-picker">
          ${rivals.map(x=>`<button type="button" class="vs-btn" style="--rk:${KCOL[x]}" data-rival="${x}" aria-pressed="${x===rk}"><span class="dot"></span>${esc(DATA.decks[x].name)}</button>`).join('')}
        </div>

        ${polyClash?`<div class="clash-warn">
          <b>Ojo · Comparten Polymerization:</b> ${esc(d.name)} y ${esc(rd.name)} usan la misma copia física de Polymerization. Uno se la queda y el otro la reemplaza por un <b>Kuriboh</b> de repuesto para este duelo.
        </div>`:''}

        <div class="vs-box">
          <div class="gboxes">
            <div class="gbox tint">
              <h4>Tu estrategia contra ${esc(rd.name)}</h4>
              <p>${esc((g.matchups&&g.matchups[rk])||'Seguí tu plan principal y cuidá tus trampas para sus cartas clave.')}</p>
            </div>
            <div class="gbox">
              <h4>Cómo juega el rival (${esc(rd.name)})</h4>
              <p>${esc(rg?rg.tagline:rd.plan)}</p>
              <div class="dc-meta">
                <span class="meta-pill">Nivel rival: ${esc(rd.lvl)}</span>
                ${rg?`<span class="meta-pill">Velocidad rival: ${esc(rg.velocidad)}</span>`:''}
              </div>
            </div>
          </div>

          <div class="gsec">
            <h4>Amenazas principales de ${esc(rd.name)} (tocá para ver qué hacen)</h4>
            <div class="cchips">${rivalThreats.map(c=>cardChip(c.n,rk)).join('')}</div>
          </div>
        </div>
      </section>`;

    box.querySelectorAll('[data-rival]').forEach(b=>b.onclick=()=>{
      rivalSel[k]=b.dataset.rival;
      renderGuideRival(box,k,d,g);
    });
  }

  // ===== Vista: Cómo jugar (Reglas básicas · Era Clásica / GX) =====
  function renderRules(){
    const v=document.getElementById('view');
    v.style.setProperty('--k','var(--e)');

    const chips=names=>`<div class="cchips">${names.map(n=>cardChip(n,'')).join('')}</div>`;
    v.innerHTML=`
      <div class="band">
        <div>
          <div class="eyebrow">Manual rápido para la mesa · Era Clásica / GX</div>
          <h2>Cómo jugar</h2>
          <p class="lede">Todo lo esencial para jugar sin trabarse: fases del turno, quién levanta carta, tipos de invocación, magias rápidas, trampas continuas, qué significa dirigir o proteger y los acuerdos de la casa.</p>
        </div>
        <div class="band-actions">
          <button type="button" class="btn btn-accent" id="rules-to-guide">Elegir mi mazo →</button>
        </div>
      </div>
      <div class="rjumps">
        <button type="button" class="rjump" data-jump="r-inicio">Inicio y Turno 1</button>
        <button type="button" class="rjump" data-jump="r-fases">Fases del turno</button>
        <button type="button" class="rjump" data-jump="r-invocar">Invocaciones</button>
        <button type="button" class="rjump" data-jump="r-magias">Magias y Trampas</button>
        <button type="button" class="rjump" data-jump="r-dirigir">Dirigir (Target)</button>
        <button type="button" class="rjump" data-jump="r-proteger">Proteger y zonas</button>
        <button type="button" class="rjump" data-jump="r-cadenas">Cadenas</button>
        <button type="button" class="rjump" data-jump="r-casa">Reglas de la casa</button>
      </div>
      <div class="gbody">
        <section class="gsec" id="r-inicio">
          <h3>Arranque del duelo (reglas de la era clásica / GX)</h3>
          <div class="rquick">
            <div class="rstat"><b>8000 LP</b><span>Cada jugador arranca con 8000 Puntos de Vida. Gana quien deje al rival en 0 (o junte Exodia / deje al rival sin cartas para robar).</span></div>
            <div class="rstat"><b>5 cartas iniciales</b><span>Mezclás, cortás y robás 5. El Extra Deck (Fusiones) va aparte boca abajo.</span></div>
            <div class="rstat"><b>Turno 1: SÍ levanta · NO ataca</b><span>Quien empieza roba su 6.ª carta en su Draw Phase, pero no tiene Battle Phase ese turno.</span></div>
            <div class="rstat"><b>Máximo 6 en mano</b><span>Al final de TU turno, si tenés más de 6 cartas en mano, descartás hasta quedar en 6 (salvo con Infinite Cards).</span></div>
          </div>
          <div class="rcallout">
            <b>¿Por qué acá el que empieza SÍ roba carta (y no usamos la regla actual)?</b>
            <p>En el Yu-Gi-Oh! moderno (desde 2014) el jugador 1 no levanta carta porque con combos de 1 sola carta arma 5 negaciones en el primer turno. En <b>esta carpeta (era clásica / GX)</b>, abrir primero suele ser bajar 1 monstruo de nivel 4 y colocar 1 trampa sin poder pegar. El segundo jugador ya tiene ventaja natural porque ve tu mesa, puede responder con <i>Dark Hole</i>, <i>Fissure</i> o <i>Change of Heart</i> y <b>es el primero en atacar</b>. Por eso la regla clásica (robar 6 en Turno 1 sin atacar) deja los 8 mazos mucho más parejos y evita que los mazos de tributos o fusiones se traben al arrancar.</p>
            <p><i>Nota práctica:</i> para evitar enredos viejos, jugamos <b>sin prioridad de ignición</b> (si bajás un monstruo con efecto activable como Exiled Force o BLS, el rival puede responder con Bottomless Trap Hole antes de que actives el efecto).</p>
          </div>
        </section>

        <section class="gsec" id="r-fases">
          <h3>Las 6 fases de cada turno (en orden)</h3>
          <div class="flow">
            <div class="flow-step">
              <b>1 · Draw Phase (Robo)</b>
              <p>Levantás 1 carta de arriba de tu mazo. (También el que empieza en el Turno 1). Si tenés que robar y no te quedan cartas en el mazo, perdés.</p>
            </div>
            <div class="flow-step">
              <b>2 · Standby Phase (Espera)</b>
              <p>Se resuelven efectos de mantenimiento o espera antes de jugar.</p>
              ${chips(['Messenger of Peace','Destiny HERO - Fear Monger','Sinister Serpent','Destiny HERO - Dogma'])}
            </div>
            <div class="flow-step">
              <b>3 · Main Phase 1 (Principal 1)</b>
              <p>Tu momento fuerte: <b>1 Invocación Normal / Sacrificio / Colocación</b>, Invocaciones Especiales ilimitadas, activar Magias, colocar Trampas boca abajo y cambiar la posición de monstruos que ya estaban desde el turno anterior.</p>
            </div>
            <div class="flow-step">
              <b>4 · Battle Phase (Batalla)</b>
              <p>Atacás con tus monstruos en Ataque (cada uno ataca 1 vez, salvo efectos como Mataza). <b>Se saltea en el Turno 1 del duelo.</b></p>
              <p><i>Ataque vs. Ataque:</i> muere el menor ATK y la diferencia va a los LP. <i>Ataque vs. Defensa:</i> si tu ATK supera su DEF muere sin daño a LP (salvo daño perforante como Ancient Gear Golem o Spear Dragon).</p>
            </div>
            <div class="flow-step">
              <b>5 · Main Phase 2 (Principal 2)</b>
              <p>Después de pelear podés seguir bajando Magias, colocando Trampas, haciendo Invocaciones Especiales o tu Invocación Normal si todavía no la usaste. No podés cambiar la posición de un monstruo que ya atacó.</p>
            </div>
            <div class="flow-step">
              <b>6 · End Phase (Final)</b>
              <p>Terminan efectos de "hasta el final del turno" y se disparan cierres. Si tenés más de 6 cartas en mano, descartás el sobrante.</p>
              ${chips(['Change of Heart','Interdimensional Matter Transporter','Elemental HERO Aqua Neos','Mystic Swordsman LV2'])}
            </div>
          </div>
        </section>

        <section class="gsec" id="r-invocar">
          <h3>Tipos de Invocación</h3>
          <div class="tbl">
            <table class="rtbl">
              <tr><th>Tipo</th><th>Cómo se hace</th><th>¿Gasta tu Normal?</th></tr>
              <tr><td><b>Invocación Normal</b></td><td>Monstruo de <b>Nivel 1 a 4</b> desde tu mano en <b>Ataque boca arriba</b>.</td><td>Sí (1 por turno)</td></tr>
              <tr><td><b>Por Sacrificio (Tributo)</b></td><td><b>Nivel 5 o 6</b> pide 1 sacrificio; <b>Nivel 7 o más</b> pide 2 sacrificios (mandás tus monstruos del campo al cementerio).</td><td>Sí (cuenta como tu Normal)</td></tr>
              <tr><td><b>Colocar boca abajo (Set)</b></td><td>Bajás un monstruo en <b>Defensa boca abajo</b> (si es Nivel 5+ igual pide tributos).</td><td>Sí (cuenta como tu Normal)</td></tr>
              <tr><td><b>Invocación por Volteo (Flip)</b></td><td>En tu Main Phase das vuelta boca arriba (en Ataque) un monstruo tuyo que ya estaba boca abajo desde un turno anterior. Activa su efecto <b>FLIP</b>.</td><td>No (es cambio de posición)</td></tr>
              <tr><td><b>Invocación Especial</b></td><td>Por efecto de carta (<i>Monster Reborn</i>, <i>Polymerization</i>, <i>BLS</i>, <i>Marauding Captain</i>, fusiones XYZ). Se puede hacer <b>las veces que puedas</b> en el turno.</td><td><b>No</b></td></tr>
            </table>
          </div>
        </section>

        <section class="gsec" id="r-magias">
          <h3>Magias y Trampas: velocidades y cuándo se juegan</h3>
          <div class="gboxes">
            <div class="gbox">
              <h4>Magias Normales, Continuas, Equipo y Campo</h4>
              <p>Se juegan <b>solo en tu Main Phase 1 o 2</b>. Las <b>Normales</b> hacen su efecto y van al cementerio. Las <b>Continuas</b> (<i>Level Limit - Area B</i>, <i>Messenger of Peace</i>), de <b>Equipo</b> (<i>United We Stand</i>, <i>Snatch Steal</i>) y de <b>Campo</b> (<i>Harpies' Hunting Ground</i>) quedan boca arriba en mesa.</p>
            </div>
            <div class="gbox tint">
              <h4>Magias de Juego Rápido (ícono de rayo ⚡)</h4>
              <p>Son las más flexibles: en <b>tu turno</b> podés activarlas directo desde la mano en cualquier fase (¡incluso en tu Battle Phase!). Si las <b>colocás boca abajo</b>, funcionan como una Trampa: no podés usarlas ese mismo turno, pero sí responder en el <b>turno del rival</b>.</p>
              ${chips(['Mystical Space Typhoon','Magical Dimension','Scapegoat','Rush Recklessly','Graceful Dice','Ring of Defense','Bubble Shuffle'])}
            </div>
            <div class="gbox">
              <h4>Trampas Normales y Continuas</h4>
              <p><b>SIEMPRE</b> se colocan boca abajo en tu turno y recién pueden activarse a partir del turno siguiente (en el turno rival o en tu próximo turno). Las <b>Continuas</b> (<i>Call of the Haunted</i>, <i>Gravity Bind</i>, <i>Ultimate Offering</i>, <i>Solemn Wishes</i>) permanecen en campo mientras estén activas.</p>
            </div>
            <div class="gbox">
              <h4>Regla de oro: destruir NO es negar (MST)</h4>
              <p>Si el rival activa una Magia o Trampa <b>Normal</b> (como <i>Dark Hole</i>, <i>Monster Reborn</i> o <i>Magic Cylinder</i>) y vos le tirás <i>Mystical Space Typhoon</i> o <i>Dust Tornado</i>, <b>NO la negás</b>: igual resuelve su efecto.</p>
              <p>En cambio, si destruís en cadena una carta <b>Continua, de Equipo o de Campo</b> (como <i>Call of the Haunted</i>, <i>Snatch Steal</i> o <i>Swords of Revealing Light</i>), como necesita quedar en mesa para funcionar, <b>su efecto NO se aplica</b>.</p>
            </div>
          </div>
        </section>

        <section class="gsec" id="r-dirigir">
          <h3>¿Qué significa "Dirigir" (seleccionar objetivo / Target)?</h3>
          <p class="glead">Una carta <b>dirige</b> cuando al activarla tenés que señalar con el dedo una carta puntual ("elegí 1 monstruo..."). Si afecta a todo el campo o elige automáticamente por una condición ("el de menor ATK", "todos los monstruos"), <b>NO dirige</b>. En tus mazos esto es clave por <b>Lord of D.</b> (protege Dragones solo contra efectos que dirigen) y <b>Spirit Reaper</b> (se autodestruye apenas un efecto lo dirige).</p>
          <div class="target-grid">
            <div class="target-box yes">
              <h4>SÍ dirigen (Lord of D. los frena · matan a Spirit Reaper)</h4>
              <p>Señalás una carta concreta al activarla:</p>
              ${chips(['Sakuretsu Armor','Magic Cylinder','Compulsory Evacuation Device','Snatch Steal','Change of Heart','Trap Hole','Raigeki Break','Tribute to the Doomed','Spellbinding Circle','Rush Recklessly'])}
            </div>
            <div class="target-box no">
              <h4>NO dirigen (atraviesan Lord of D.!)</h4>
              <p>Afectan a varios o eligen al resolverse sin señalar antes:</p>
              ${chips(['Dark Hole','Fissure','Torrential Tribute','Bottomless Trap Hole','Hammer Shot','Dimension Wall','Heavy Storm','Magical Dimension','Time Wizard','Ceasefire'])}
            </div>
          </div>
        </section>

        <section class="gsec" id="r-proteger">
          <h3>Proteger ataques, indestructibles y zonas</h3>
          <div class="gboxes">
            <div class="gbox">
              <h4>"No puede ser destruido en batalla"</h4>
              <p>Cartas como <b>Marshmallon</b>, <b>Spirit Reaper</b>, <b>Phoenix Enforcer</b> o <b>Gyroid</b> no mueren por golpes de monstruos, PERO:</p>
              <p>• <b>Sí mueren por efectos</b> (<i>Fissure</i>, <i>Dark Hole</i>, <i>Exiled Force</i>, <i>Bottomless</i>, <i>Raigeki Break</i>).</p>
              <p>• Si están en Posición de Ataque, <b>el daño de batalla igual te entra</b> salvo que la carta diga lo contrario.</p>
              ${chips(['Marshmallon','Spirit Reaper','Elemental HERO Phoenix Enforcer','Gyroid'])}
            </div>
            <div class="gbox">
              <h4>Frenar ataques vs. "Guardaespaldas"</h4>
              <p>• <b>Frenar daño/ataque:</b> <i>Waboku</i> evita daño y destrucción en batalla todo el turno; <i>Kuriboh</i> evita el daño de 1 combate desde la mano (¡funciona hasta contra Ancient Gear Golem!); <i>Threatening Roar</i> impide declarar ataques (activala <b>antes</b> de que ataque!).</p>
              <p>• <b>Guardaespaldas:</b> <i>Marauding Captain</i>, <i>Amazoness Tiger</i> y <i>Magician's Valkyria</i> obligan al rival a atacarles a ellos primero. Si tenés <b>2 Marauding Captain</b> juntos, el rival no puede atacar a ningún Guerrero.</p>
              ${chips(['Waboku','Kuriboh','Threatening Roar','Marauding Captain','Amazoness Tiger','Staunch Defender'])}
            </div>
            <div class="gbox">
              <h4>Destruir vs. Desterrar vs. Devolver a la mano</h4>
              <p>• <b>Destruir:</b> va al Cementerio (puede volver con <i>Monster Reborn</i> si no tiene restricción).</p>
              <p>• <b>Desterrar (Banish):</b> sale fuera del juego (<i>Bottomless Trap Hole</i>, <i>D.D. Warrior</i>, <i>BLS</i>, <i>Nobleman of Crossout</i>). No se puede revivir con <i>Monster Reborn</i>.</p>
              <p>• <b>Devolver a la mano:</b> (<i>Compulsory</i>, <i>Wall of Illusion</i>) si era un Monstruo de Fusión, vuelve directo al <b>Extra Deck</b>!</p>
            </div>
          </div>
        </section>

        <section class="gsec" id="r-cadenas">
          <h3>Cadenas: cuando respondés a una carta</h3>
          <div class="chain-demo">
            <p>Cuando un jugador activa una carta y el otro responde con una Trampa o Magia de Juego Rápido, se forma una <b>Cadena</b>. <b>Siempre se resuelve al revés: lo último que se activó pasa primero.</b></p>
            <ol>
              <li><b>Ejemplo 1:</b> Atacás con Blue-Eyes → rival activa <b>Magic Cylinder</b> (Cadena 1) → vos respondés con <b>Ring of Defense</b> (Cadena 2). Se resuelve primero Ring of Defense y el daño de Magic Cylinder queda en 0.</li>
              <li><b>Ejemplo 2:</b> Rival activa <b>Heavy Storm</b> (Cadena 1) → vos encadenás tu <b>Jar of Greed</b> o <b>Waboku</b> boca abajo (Cadena 2). Primero robás la carta / activás la protección de Waboku, y recién después Heavy Storm limpia la mesa.</li>
            </ol>
          </div>
        </section>

        <section class="gsec" id="r-casa">
          <h3>Acuerdos rápidos antes de empezar (Reglas de la casa)</h3>
          <p class="note">Como varias cartas son clásicas/fake y tuvieron erratas oficiales años después, conviene acordar estos 5 puntos en 30 segundos antes de mezclar:</p>
          <ul class="rules-list">
            <li><b>Card of Sanctity (Exodia):</b> en el anime (y como se pensó el mazo) ambos roban hasta tener 6 cartas. En la carta oficial actual destierras todo tu campo y mano para robar 2. Definan cuál usan antes de empezar.</li>
            <li><b>Sinister Serpent (Exodia):</b> clásica de la era GX (vuelve a la mano en cada Standby Phase infinitamente) vs. errata moderna (vuelve una vez y se destierra al turno siguiente).</li>
            <li><b>Sangan y Witch of the Black Forest:</b> clásica GX (podés usar la carta buscada en el mismo turno) vs. errata moderna (no podés activarla ese turno — igual si buscás la 5.ª pieza de Exodia ganás al instante!).</li>
            <li><b>Re-Fusion (HEROs):</b> oficialmente Phoenix Enforcer y Mariner solo entran por Fusión y no reviven con Re-Fusion; en casual pueden permitirlo si quieren darle una mano a HEROs.</li>
            <li><b>Polymerization compartida:</b> si juegan entre sí Magos, HEROs o Dragones de Joey, uno se queda la Polymerization física y el otro la reemplaza por un <b>Kuriboh</b> de repuesto.</li>
          </ul>
        </section>
      </div>`;

    document.getElementById('rules-to-guide').onclick=()=>{tab='guia';syncHash();render()};
    v.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{
      const el=document.getElementById(b.dataset.jump);
      if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
    });
  }

  // ===== Vista original: Lista / Carpeta de cada mazo =====
  function deckText(k){
    const d=DATA.decks[k];let s=d.name+'\n';
    for(const[t,l]of TYPES){const cs=d.cards.filter(c=>c.t===t);if(!cs.length)continue;s+='\n'+l+'\n'+cs.map(c=>c.q+'x '+c.n).join('\n')+'\n'}
    return s;
  }

  function renderDeck(k){
    const d=DATA.decks[k],v=document.getElementById('view');v.style.setProperty('--k',KCOL[k]);
    const main=d.cards.filter(c=>c.part==='main'),extra=d.cards.filter(c=>c.part==='extra');
    const sum=(a,f)=>a.filter(f).reduce((s,c)=>s+c.q,0);
    const mon=sum(main,c=>['normal','effect','ritual'].includes(c.t)),sp=sum(main,c=>c.t==='spell'),tr=sum(main,c=>c.t==='trap');
    const st=state[k]||{};const total=d.cards.length,done=d.cards.filter(c=>st[c.n]).length;
    let groups='';
    for(const[t,l]of TYPES){const cs=d.cards.filter(c=>c.t===t);if(!cs.length)continue;
      groups+=`<div class="group" style="--t:var(--${t})"><h4><span class="sw"></span>${l} <small>${cs.reduce((s,c)=>s+c.q,0)}</small></h4><div class="rows">`+
      cs.map(c=>{const id='ck-'+k+'-'+c.n.replace(/[^a-z0-9]/gi,'');return `<div class="row${st[c.n]?' done':''}"><input type="checkbox" id="${id}" data-n="${esc(c.n)}" ${st[c.n]?'checked':''} aria-label="Separada: ${esc(c.n)}"><span class="qty">${c.q}×</span><div class="row-art">${thumbHtml(c.n,k,'mini-art')}<label for="${id}"><div class="nm">${esc(c.n)}</div>${c.b?`<span class="loan">Préstamo de ${esc(DATA.decks[c.b].name)}</span>`:''}${c.nw&&!['G','H'].includes(k)?`<span class="newtag">Nueva en el mazo</span>`:''}<div class="pr">${stock(c,k)}</div></label></div>${links(c,k)}</div>`}).join('')+`</div></div>`}
    v.innerHTML=`<div class="band"><div><div class="eyebrow">${esc(d.sub)}</div><h2>${esc(d.name)}</h2><div class="band-actions"><span class="lvl">Nivel de poder: ${esc(d.lvl)}</span><button type="button" class="btn btn-accent" id="open-guide">Abrir guía de juego →</button></div></div>
     <div class="counts"><div><b>${mon+sp+tr}</b><span>Main</span></div><div><b>${mon}</b><span>Monstruos</span></div><div><b>${sp}</b><span>Magias</span></div><div><b>${tr}</b><span>Trampas</span></div><div><b>${sum(extra,()=>1)}</b><span>Extra</span></div></div></div>
     <div class="cols"><div class="main">
       <p class="plan">${esc(d.plan)}</p>
       <div class="toolbar"><span class="progress">${done} de ${total} cartas separadas</span><span class="bar"><i style="width:${total?done/total*100:0}%"></i></span><span class="grow"></span><span class="copied" id="copied" hidden>Lista copiada</span><button class="btn" id="ydk">Descargar .ydk</button><button class="btn" id="copy">Copiar lista</button><button class="btn" id="reset">Desmarcar todo</button></div>
       ${groups}
       <textarea id="fallback" readonly hidden style="width:100%;height:160px;font-family:var(--mono)"></textarea>
     </div><aside class="side">
       ${d.ch&&d.ch.length?`<div class="chg"><h3>Cambios del mazo (salen → entran)</h3><ul>${d.ch.map(([o,i])=>`<li><span class="out">${esc(o)}</span> → <b>${esc(i)}</b></li>`).join('')}</ul></div>`:''}
       ${['G','H'].includes(k)?`<div class="chg"><h3>Mazo nuevo</h3><p>Se armó gracias a las cartas de la actualización de noviembre.</p></div>`:''}
       <div><h3>Jugadas clave</h3></div><ul class="combos">${d.combos.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
       <h3>Sugerencias (no las tenés)</h3>
       <div class="sug">${d.sug.map(({n,por_que:w})=>`<div><b>${esc(n)}</b><p>${esc(w)}</p><a href="${api(n)}" target="_blank" rel="noopener">Ver en la API</a> · <a href="${wiki(n)}" target="_blank" rel="noopener">Wiki</a></div>`).join('')}</div>
     </aside></div>`;
    document.getElementById('open-guide').onclick=()=>{tab='guia';guideDeck=k;syncHash();render()};
    v.querySelectorAll('input[type=checkbox]').forEach(i=>i.onchange=()=>{state[k]=state[k]||{};if(i.checked)state[k][i.dataset.n]=1;else delete state[k][i.dataset.n];save();renderDeck(k)});
    document.getElementById('reset').onclick=()=>{state[k]={};save();renderDeck(k)};
    document.getElementById('ydk').onclick=()=>downloadYdk(k);
    document.getElementById('copy').onclick=()=>{const txt=deckText(k);const ok=()=>{document.getElementById('copied').hidden=false};
      try{navigator.clipboard.writeText(txt).then(ok,()=>fb(txt))}catch(e){fb(txt)}};
    function fb(txt){const f=document.getElementById('fallback');f.hidden=false;f.value=txt;f.select()}
  }

  function renderCol(){
    const v=document.getElementById('view');v.style.removeProperty('--k');
    v.innerHTML=`<div class="band" style="--k:var(--muted)"><div><div class="eyebrow">${DATA.col.length} cartas distintas · ${DATA.col.reduce((s,c)=>s+c.own,0)} copias</div><h2 style="color:var(--ink)">Tu colección</h2></div></div>
    <div class="cpanel"><div class="search"><input id="q" type="search" placeholder="Buscar por nombre (ej. Dark Magician)" aria-label="Buscar carta"><select id="f" aria-label="Filtrar"><option value="all">Todas</option><option value="new">Nuevas o con más copias</option>${Object.keys(DATA.decks).map(k=>`<option value="${k}">En ${esc(DATA.decks[k].name)}</option>`).join('')}<option value="free">Libres (en ningún mazo)</option></select></div>
    <div class="progress" id="cnt"></div><div class="rows" id="res"></div></div>`;
    const q=document.getElementById('q'),f=document.getElementById('f');
    const draw=()=>{const s=q.value.trim().toLowerCase(),fv=f.value;
      let r=DATA.col.filter(c=>(!s||c.n.toLowerCase().includes(s))&&(fv==='all'||(fv==='new'?c.dl>0:fv==='free'?c.w.reduce((a,b)=>a+(b[2]?0:b[1]),0)<c.own:c.w.some(w=>w[0]===fv))));
      document.getElementById('cnt').textContent=r.length+' resultados'+(r.length>200?' (mostrando 200)':'');
      document.getElementById('res').innerHTML=r.slice(0,200).map(c=>{const u=c.w.reduce((a,b)=>a+(b[2]?0:b[1]),0);
        return `<div class="row crow"><div class="row-art">${thumbHtml(c.n,'','mini-art')}<div><div class="nm">${esc(c.n)}${c.dl>0?` <span class="newtag">+${c.dl} nuevas</span>`:''}</div><div class="pr"><span class="stock">${c.own} ${c.own===1?'copia':'copias'}</span></div></div></div><div class="use">${c.w.map(([k,n,b])=>`<span class="pill" style="--k:${KCOL[k]}">${esc(SHORT[k])} ×${n}${b?' (prestada)':''}</span>`).join('')}${u<c.own?`<span class="pill free">libres ×${c.own-u}</span>`:''}</div>${links(c,'')}</div>`}).join('')};
    q.oninput=draw;f.onchange=draw;draw();
  }

  function renderAna(){
    const v=document.getElementById('view');v.style.removeProperty('--k');
    const ks=Object.keys(DATA.decks);
    const clash=(a,b)=>a!==b&&POLY_DECKS.includes(a)&&POLY_DECKS.includes(b);
    const tbl=`<table><tr><th></th>${ks.map(k=>`<th style="color:${KCOL[k]}">${esc(SHORT[k])}</th>`).join('')}</tr>${ks.map(a=>`<tr><th style="color:${KCOL[a]}">${esc(SHORT[a])}</th>${ks.map(b=>a===b?'<td>—</td>':clash(a,b)?'<td class="x" title="Comparten Polymerization">✕</td>':'<td class="o">✓</td>').join('')}</tr>`).join('')}</table>`;
    const nNew=DATA.col.filter(c=>c.dl>0).length, cNew=DATA.col.reduce((s,c)=>s+Math.max(0,c.dl),0);
    v.innerHTML=`<div class="band" style="--k:var(--muted)"><div><div class="eyebrow">Actualización de diciembre (7/12/2026)</div><h2 style="color:var(--ink)">Análisis y préstamos</h2></div>
     <div class="counts"><div><b>+${cNew}</b><span>Copias nuevas</span></div><div><b>${nNew}</b><span>Cartas con más copias</span></div><div><b>${ks.length}</b><span>Mazos armados</span></div></div></div>
    <div class="ana">
     <section><h3>Qué cambió con la actualización</h3>
      <p>Llegaron muchas copias de cartas genéricas que antes eran escasas: Monster Reborn pasó de 3 a 8, Change of Heart de 1 a 6 y Fissure de 4 a 9. Con eso cada mazo tiene su propio Monster Reborn y los mazos más flojos (HEROs, Máquinas y Damas) recibieron Change of Heart y Fissure. Cada mazo muestra sus cambios en la columna derecha.</p>
      <p>Además se completó Exodia (ahora tenés las 5 piezas) y aparecieron 7 Red-Eyes Black Dragon con Black Skull Dragon y Thunder Dragon. Eso dio dos mazos nuevos: <b>Exodia el Prohibido</b> y <b>Dragones de Joey</b>.</p>
      <p>En diciembre (7/12/2026) entraron 5 cartas de un lote de amigo: <b>Blade Knight</b> a Guerreros (sale Cyber Gymnast), <b>Elemental HERO Clayman</b> y un 2.º <b>Bubbleman</b> a HEROs (salen Kuriboh y el 2.º Dreadmaster), un 2.º <b>Gyroid</b> a Máquinas (sale Ancient Gear) y una 5.ª <b>Card Destruction</b> a Magos (sale Reinforcements).</p>
     </section>
     <section><h3>Qué mazos pueden jugarse a la vez</h3>
      <p>Los ocho mazos usan copias distintas, salvo Polymerization: tenés una sola y la quieren Magos de Yugi, HEROs de Jaden y Dragones de Joey. Entre esos tres solo puede jugarse uno con la fusión a la vez.</p>
      <div class="tbl">${tbl}</div>
      <p><b>Si se enfrentan dos de ellos:</b> uno se queda la Polymerization y el otro la cambia por un Kuriboh (te sobran varios). Magos pierde a Dark Paladin, HEROs a Phoenix Enforcer y Mariner, y Dragones de Joey a Black Skull Dragon. Comprar 2 Polymerization resuelve todo y es la mejor compra que podés hacer ahora mismo.</p>
     </section>
     <section><h3>Qué sigue sin armarse</h3></section>
     <div class="verdict">
      <div><b>Cyber Dragon</b><span class="tag no">Sigue sin Cyber Dragon</span><p>Ahora tenés 3 Cyber End Dragon y 2 Cyber Twin Dragon, pero ningún Cyber Dragon. Con 3 copias y Power Bond saldría un mazo muy fuerte. Es la compra que más valor le agrega a tu colección después de Polymerization.</p></div>
      <div><b>Dioses Egipcios</b><span class="tag no">No recomendados</span><p>Tenés Obelisk, Slifer y Ra en cantidad. Las versiones de cartas físicas piden 3 tributos y no tienen la protección del anime, así que en partida rinden poco. Sirven como colección.</p></div>
      <div><b>Gate Guardian</b><span class="tag mid">Faltan piezas</span><p>Tenés 9 Gate Guardian pero solo Sanga of the Thunder. Faltan Kazejin y Suijin.</p></div>
      <div><b>Gladiator Beast</b><span class="tag no">Solo magias</span><p>Llegaron Battle Halberd, Battle Manica y Gladiator's Return, pero ningún monstruo Gladiator Beast.</p></div>
      <div><b>Dark World</b><span class="tag mid">Sin cambios</span><p>Sigue a 4 o 5 cartas de ser un mazo (2 Trade-In y Dark World Dealings).</p></div>
      <div><b>HEROs</b><span class="tag mid">Mejoró</span><p>Sumó Elemental HERO Clayman, un 2.º Bubbleman, Sparkman y dos The Light - Hex-Sealed Fusion. Siguen faltando Avian y Wildheart para usar tus 3 Wild Wingman.</p></div>
     </div>
     <section><h3>Cómo quedan de fuerza</h3>
      <p>Dragones de Kaiba, Magos de Yugi y Guerreros de Joey siguen arriba. Dragones de Joey queda muy cerca: tiene Change of Heart, Monster Reborn y monstruos grandes, pero depende del azar. HEROs, Máquinas y Exodia están en un nivel medio y se enfrentan bien entre sí. Damas de Mai sigue siendo el más débil pero achicó la distancia. Exodia es distinto a todos: contra mazos lentos gana solo, contra mazos agresivos (Guerreros, Dragones de Joey) sufre.</p>
     </section>
    </div>`;
  }

  function render(){
    renderTabs();
    if(tab==='guia')renderGuide();
    else if(tab==='reglas')renderRules();
    else if(tab==='col')renderCol();
    else if(tab==='ana')renderAna();
    else renderDeck(tab);
  }
  render();
}

boot().catch(err=>{
  const v=document.getElementById('view');
  v.textContent='No se pudieron cargar los datos: '+err.message+'. Si abriste el archivo directo desde la carpeta, levantá un servidor local (ver README).';
  v.style.padding='20px';
});
