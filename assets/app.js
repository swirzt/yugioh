// Carpeta de Duelos: carga los datos de /data y arma la página.
// Datos: data/config.json (qué export usar), data/mazos.json (los mazos), data/ajustes.json (correcciones manuales).
const TCG='https://partner.tcgplayer.com/c/5616751/1830156/21018?u=';

async function getJSON(path){
  const r=await fetch(path,{cache:'no-cache'});
  if(!r.ok)throw new Error(path+' respondió '+r.status);
  return r.json();
}

// Une la colección exportada con la definición de los mazos y devuelve el mismo formato que usaba el artifact.
function buildData(m,actual,anterior,ajustes){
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
  return {decks,col,armados:m.armados};
}

async function boot(){
  const cfg=await getJSON('data/config.json');
  const [m,actual,anterior,ajustes]=await Promise.all([getJSON('data/mazos.json'),getJSON(cfg.actual),getJSON(cfg.anterior),getJSON(cfg.ajustes)]);
  start(buildData(m,actual,anterior,ajustes));
}

function start(DATA){
  const TYPES=[['normal','Monstruos normales'],['effect','Monstruos de efecto'],['ritual','Rituales'],['spell','Magias'],['trap','Trampas'],['fusion','Extra Deck (Fusión)']];
  const TLABEL=Object.fromEntries(TYPES);
  const KCOL={A:'var(--a)',B:'var(--b)',C:'var(--c)',D:'var(--d)',E:'var(--e)',F:'var(--f)',G:'var(--g)',H:'var(--h)'};
  const SHORT=Object.fromEntries(Object.entries(DATA.decks).map(([k,d])=>[k,d.corto]));
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const api=n=>'https://db.ygoprodeck.com/api/v7/cardinfo.php?name='+encodeURIComponent(n);
  const img=id=>'https://images.ygoprodeck.com/images/cards/'+id+'.jpg';
  const wiki=n=>'https://yugipedia.com/wiki/'+encodeURIComponent(n.replace(/ /g,'_'));
  let state={};try{state=JSON.parse(localStorage.getItem('ygo-check')||'{}')}catch(e){}
  const save=()=>{try{localStorage.setItem('ygo-check',JSON.stringify(state))}catch(e){}};
  let tab=DATA.armados[0];try{tab=localStorage.getItem('ygo-tab')||tab}catch(e){}
  if(location.hash&&/^#(A|B|C|D|E|F|G|H|col|ana)$/.test(location.hash))tab=location.hash.slice(1);

  function links(c){
    return `<span class="links"><a href="${img(c.id)}" target="_blank" rel="noopener">Imagen</a><a href="${api(c.n)}" target="_blank" rel="noopener">API</a><a href="${wiki(c.n)}" target="_blank" rel="noopener">Wiki</a><a href="${TCG+c.prints[0].u}" target="_blank" rel="noopener">TCGplayer</a></span>`;
  }
  const BUILD=DATA.armados;
  const OWN=Object.fromEntries(DATA.col.map(c=>[c.n,c.own]));
  const USEDB={};for(const k of BUILD)for(const c of DATA.decks[k].cards)USEDB[c.n]=(USEDB[c.n]||0)+c.q;
  function stock(c,k){const o=OWN[c.n]||0;
    if(!BUILD.includes(k))return `<span class="stock">Tenés ${o}</span>`;
    const sp=o-(USEDB[c.n]||0);
    const others=BUILD.filter(x=>x!==k&&DATA.decks[x].cards.some(d=>d.n===c.n));
    return `<span class="stock">Tenés ${o} · usás ${c.q} acá${others.length?` y ${USEDB[c.n]-c.q} en ${others.map(x=>esc(SHORT[x])).join(', ').replace(/, ([^,]*)$/,' y $1')}`:''}</span>`+(sp>0?`<span class="spare">${sp} de repuesto para elegir la mejor</span>`:sp<0?`<span class="loan">Te faltan ${-sp}: hoy se comparte entre mazos</span>`:`<span class="nospare">Sin repuesto</span>`)}
  function prints(c){return c.prints.map(p=>`<span>${esc(p.set)} · ${esc(p.r)}${p.e!=='Unlimited'?' · '+esc(p.e):''} <span class="mono">×${p.q}</span></span>`).join('')}

  function renderTabs(){
    const t=document.getElementById('tabs');
    const btn=([k,d])=>`<button class="tab" role="tab" id="tab-${k}" style="--k:${KCOL[k]}" aria-selected="${tab===k}" data-k="${k}"><span class="dot"></span>${esc(d.name)}</button>`;
    const rest=Object.keys(DATA.decks).filter(k=>!BUILD.includes(k));
    t.innerHTML=`<span class="tlabel">Mis mazos</span>`+BUILD.map(k=>btn([k,DATA.decks[k]])).join('')+`<span class="tlabel">Análisis y colección</span>`+rest.map(k=>btn([k,DATA.decks[k]])).join('')+
     `<button class="tab" role="tab" id="tab-ana" aria-selected="${tab==='ana'}" data-k="ana"><span class="dot"></span>Análisis y préstamos</button><button class="tab" role="tab" id="tab-col" aria-selected="${tab==='col'}" data-k="col"><span class="dot"></span>Buscar en la colección</button>`;
    t.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{tab=b.dataset.k;try{localStorage.setItem('ygo-tab',tab)}catch(e){};render()});
  }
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
      cs.map(c=>{const id='ck-'+k+'-'+c.n.replace(/[^a-z0-9]/gi,'');return `<div class="row${st[c.n]?' done':''}"><input type="checkbox" id="${id}" data-n="${esc(c.n)}" ${st[c.n]?'checked':''} aria-label="Separada: ${esc(c.n)}"><span class="qty">${c.q}×</span><label for="${id}"><div class="nm">${esc(c.n)}</div>${c.b?`<span class="loan">Préstamo de ${esc(DATA.decks[c.b].name)}</span>`:''}${c.nw&&!['G','H'].includes(k)?`<span class="newtag">Nueva en el mazo</span>`:''}<div class="pr">${stock(c,k)}</div></label>${links(c)}</div>`}).join('')+`</div></div>`}
    v.innerHTML=`<div class="band"><div><div class="eyebrow">${esc(d.sub)}</div><h2>${esc(d.name)}</h2><span class="lvl">Nivel de poder: ${esc(d.lvl)}</span></div>
     <div class="counts"><div><b>${mon+sp+tr}</b><span>Main</span></div><div><b>${mon}</b><span>Monstruos</span></div><div><b>${sp}</b><span>Magias</span></div><div><b>${tr}</b><span>Trampas</span></div><div><b>${sum(extra,()=>1)}</b><span>Extra</span></div></div></div>
     <div class="cols"><div class="main">
       <p class="plan">${esc(d.plan)}</p>
       <div class="toolbar"><span class="progress">${done} de ${total} cartas separadas</span><span class="bar"><i style="width:${total?done/total*100:0}%"></i></span><span class="grow"></span><span class="copied" id="copied" hidden>Lista copiada</span><button class="btn" id="copy">Copiar lista</button><button class="btn" id="reset">Desmarcar todo</button></div>
       ${groups}
       <textarea id="fallback" readonly hidden style="width:100%;height:160px;font-family:var(--mono)"></textarea>
     </div><aside class="side">
       ${d.ch&&d.ch.length?`<div class="chg"><h3>Cambios de noviembre</h3><ul>${d.ch.map(([o,i])=>`<li><span class="out">${esc(o)}</span> → <b>${esc(i)}</b></li>`).join('')}</ul></div>`:''}
       ${['G','H'].includes(k)?`<div class="chg"><h3>Mazo nuevo</h3><p>Se armó gracias a las cartas de la actualización de noviembre.</p></div>`:''}
       <div><h3>Jugadas clave</h3></div><ul class="combos">${d.combos.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
       <h3>Sugerencias (no las tenés)</h3>
       <div class="sug">${d.sug.map(({n,por_que:w})=>`<div><b>${esc(n)}</b><p>${esc(w)}</p><a href="${api(n)}" target="_blank" rel="noopener">Ver en la API</a> · <a href="${wiki(n)}" target="_blank" rel="noopener">Wiki</a></div>`).join('')}</div>
     </aside></div>`;
    v.querySelectorAll('input[type=checkbox]').forEach(i=>i.onchange=()=>{state[k]=state[k]||{};if(i.checked)state[k][i.dataset.n]=1;else delete state[k][i.dataset.n];save();renderDeck(k)});
    document.getElementById('reset').onclick=()=>{state[k]={};save();renderDeck(k)};
    document.getElementById('copy').onclick=()=>{const txt=deckText(k);const ok=()=>{document.getElementById('copied').hidden=false};
      try{navigator.clipboard.writeText(txt).then(ok,()=>fb(txt))}catch(e){fb(txt)}};
    function fb(txt){const f=document.getElementById('fallback');f.hidden=false;f.value=txt;f.select()}
  }
  function renderCol(){
    const v=document.getElementById('view');v.style.removeProperty('--k');
    v.innerHTML=`<div class="band" style="--k:var(--muted)"><div><div class="eyebrow">${DATA.col.length} cartas distintas · ${DATA.col.reduce((s,c)=>s+c.own,0)} copias</div><h2 style="color:var(--ink)">Tu colección</h2></div></div>
    <div class="cpanel"><div class="search"><input id="q" type="search" placeholder="Buscar por nombre (ej. Dark Magician)" aria-label="Buscar carta"><select id="f" aria-label="Filtrar"><option value="all">Todas</option><option value="new">Nuevas o con más copias</option>${Object.keys(DATA.decks).map(k=>`<option value="${k}">En ${esc(DATA.decks[k].name)}</option>`).join("")}<option value="free">Libres (en ningún mazo)</option></select></div>
    <div class="progress" id="cnt"></div><div class="rows" id="res"></div></div>`;
    const q=document.getElementById('q'),f=document.getElementById('f');
    const draw=()=>{const s=q.value.trim().toLowerCase(),fv=f.value;
      let r=DATA.col.filter(c=>(!s||c.n.toLowerCase().includes(s))&&(fv==='all'||(fv==='new'?c.dl>0:fv==='free'?c.w.reduce((a,b)=>a+(b[2]?0:b[1]),0)<c.own:c.w.some(w=>w[0]===fv))));
      document.getElementById('cnt').textContent=r.length+' resultados'+(r.length>200?' (mostrando 200)':'');
      document.getElementById('res').innerHTML=r.slice(0,200).map(c=>{const u=c.w.reduce((a,b)=>a+(b[2]?0:b[1]),0);
        return `<div class="row crow"><div><div class="nm">${esc(c.n)}${c.dl>0?` <span class="newtag">+${c.dl} nuevas</span>`:''}</div><div class="pr"><span class="stock">${c.own} ${c.own===1?'copia':'copias'}</span></div></div><div class="use">${c.w.map(([k,n,b])=>`<span class="pill" style="--k:${KCOL[k]}">${esc(SHORT[k])} ×${n}${b?' (prestada)':''}</span>`).join('')}${u<c.own?`<span class="pill free">libres ×${c.own-u}</span>`:''}</div>${links(c)}</div>`}).join('')};
    q.oninput=draw;f.onchange=draw;draw();
  }

  function renderAna(){
    const v=document.getElementById('view');v.style.removeProperty('--k');
    const ks=Object.keys(DATA.decks);
    const P=['B','D','H'];
    const clash=(a,b)=>a!==b&&P.includes(a)&&P.includes(b);
    const tbl=`<table><tr><th></th>${ks.map(k=>`<th style="color:${KCOL[k]}">${esc(SHORT[k])}</th>`).join('')}</tr>${ks.map(a=>`<tr><th style="color:${KCOL[a]}">${esc(SHORT[a])}</th>${ks.map(b=>a===b?'<td>—</td>':clash(a,b)?'<td class="x" title="Comparten Polymerization">✕</td>':'<td class="o">✓</td>').join('')}</tr>`).join('')}</table>`;
    const nNew=DATA.col.filter(c=>c.dl>0).length, cNew=DATA.col.reduce((s,c)=>s+Math.max(0,c.dl),0);
    v.innerHTML=`<div class="band" style="--k:var(--muted)"><div><div class="eyebrow">Actualización de noviembre</div><h2 style="color:var(--ink)">Análisis y préstamos</h2></div>
     <div class="counts"><div><b>+${cNew}</b><span>Copias nuevas</span></div><div><b>${nNew}</b><span>Cartas con más copias</span></div><div><b>2</b><span>Mazos nuevos</span></div></div></div>
    <div class="ana">
     <section><h3>Qué cambió con la actualización</h3>
      <p>Llegaron muchas copias de cartas genéricas que antes eran escasas: Monster Reborn pasó de 3 a 8, Change of Heart de 1 a 6 y Fissure de 4 a 9. Con eso cada mazo tiene su propio Monster Reborn y los mazos más flojos (HEROs, Máquinas y Damas) recibieron Change of Heart y Fissure. Cada mazo muestra sus cambios en la columna derecha.</p>
      <p>Además se completó Exodia (ahora tenés las 5 piezas) y aparecieron 7 Red-Eyes Black Dragon con Black Skull Dragon y Thunder Dragon. Eso dio dos mazos nuevos: <b>Exodia el Prohibido</b> y <b>Dragones de Joey</b>.</p>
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
      <div><b>HEROs</b><span class="tag mid">Mejoró</span><p>Llegaron una Sparkman y dos The Light - Hex-Sealed Fusion más, que ya están en el mazo. Siguen faltando Avian y Wildheart para usar tus 3 Wild Wingman.</p></div>
     </div>
     <section><h3>Cómo quedan de fuerza</h3>
      <p>Dragones de Kaiba, Magos de Yugi y Guerreros de Joey siguen arriba. Dragones de Joey queda muy cerca: tiene Change of Heart, Monster Reborn y monstruos grandes, pero depende del azar. HEROs, Máquinas y Exodia están en un nivel medio y se enfrentan bien entre sí. Damas de Mai sigue siendo el más débil pero achicó la distancia. Exodia es distinto a todos: contra mazos lentos gana solo, contra mazos agresivos (Guerreros, Dragones de Joey) sufre.</p>
     </section>
    </div>`;
  }
  function render(){renderTabs();tab==='col'?renderCol():tab==='ana'?renderAna():renderDeck(tab)}
  render();
}

boot().catch(err=>{
  const v=document.getElementById('view');
  v.textContent='No se pudieron cargar los datos: '+err.message+'. Si abriste el archivo directo desde la carpeta, levantá un servidor local (ver README).';
  v.style.padding='20px';
});
