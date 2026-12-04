'use strict';
// One graph model; task results remain the bounded Python analysis, not graph heuristics.
(() => {
  const NS='http://www.w3.org/2000/svg';
  const W=208,H=78,DX=246,DY=100,TOP=57;
  const cols={application:0,agent:0,identity:0,api:1,mcp_tool:1,mcp_server:1,service:2,pipeline:2,table:3,column:4,model:4,dashboard:4};
  const headings=['APLICAÇÕES & AGENTES','APIs & FERRAMENTAS','SERVIÇOS & PIPELINES','DADOS','MODELOS & PAINÉIS'];
  const domainNames={demonstracao:'Consumidor simulado',documentos:'Contratos documentados',comercial:'Comercial',atendimento:'Atendimento',operacoes:'Operações',financeiro:'Financeiro',dados:'Dados',plataforma:'Plataforma'};
  const names={clientes:'Clientes',pedidos:'Pedidos',precos:'Preços',catalogo:'Catálogo',chamados:'Chamados',conhecimento:'Conhecimento',conversas:'Conversas',satisfacao:'Satisfação',reposicao:'Reposição',conciliacao:'Conciliação',pagamentos:'Pagamentos',faturas:'Faturas',previsao:'Previsão',estoque:'Estoque',expedicao:'Expedição',fornecedores:'Fornecedores',qualidade:'Qualidade',acessos:'Acessos',monitoramento:'Monitoramento',custos:'Custos',contratos:'Contratos'};
  const relNames={DEMO_READS:'Lê no exemplo',CALLS:'Chama',READS:'Lê',WRITES:'Grava',DERIVES_TO:'Origina',ROUTES_TO:'Encaminha para',CONTAINS:'Contém',USES_TOOL:'Usa ferramenta',HOSTS:'Hospeda',HAS_IDENTITY:'Tem identidade',USES_MODEL:'Usa modelo',TRAINED_ON:'Treinado com'};
  const contractKinds={api:'Contrato',column:'Campo da resposta',service:'Código de exemplo'};
  const reviewCardHeight=122,contractGap=110,contractRowHeight=161;
  const stripeRelations={
    CONTAINS:'Declara o campo',
    DEMO_READS:'Busca no exemplo'
  };
  const symbols={application:'▣',agent:'✧',api:'↗',service:'⊞',pipeline:'⇢',table:'▤',column:'#',model:'◇',dashboard:'▥',mcp_server:'⌘',mcp_tool:'⚒',identity:'○'};
  let custom=null,caseVersion='',comparison=false,simulation=false,vertical=false;
  let root,selected,shown=[],links=[],positions={},expanded=new Set(),zoom=1,tx=0,ty=0,graphWidth=0,graphHeight=0,pan=null,ready=false,resizeObserver,activeColumns=[],keyboardNavigation=false;
  const review=()=>data?.provenance?.review;
  const versions=()=>review()?.versions || [];
  const versionByValue=value=>versions().find(version=>version.tag===value);
  const versionOf=id=>versionByValue(caseAssetVersion(assets[id]));
  const contractId=version=>data.assets.find(asset=>asset.kind==='api'&&asset.version===version?.tag)?.id;
  const fieldId=version=>data.assets.find(asset=>asset.kind==='column'&&asset.version===version?.tag&&asset.name===version.field)?.id;
  const latest=()=>versions().at(-1);
  const sizeLabel=(assets,relations)=>`${assets} ${assets===1?'ativo':'ativos'} · ${relations} ${relations===1?'relação':'relações'}`;
  const isSimulatedAsset=id=>assets[id]?.material_kind==='simulated_consumer';
  function isSimulatedRelation(id){
    const link=relations[id];
    return Boolean(link&&(link.material_kind==='simulated_consumer'||isSimulatedAsset(link.source)||isSimulatedAsset(link.target)));
  }
  const isSimulatedDetail=detail=>detail?.kind==='relation'?isSimulatedRelation(detail.id):isSimulatedAsset(detail?.id);
  function caseAssetVersion(asset){
    if(!review()||!asset)return '';
    if(!isSimulatedAsset(asset.id))return asset.version;
    // A declared read describes a code path, independent of its results on other versions.
    const path=data.relations.find(relation=>relation.kind==='DEMO_READS'&&relation.source===asset.id);
    return assets[path?.target]?.version || '';
  }
  const showAsset=id=>!review()||(caseAssetVersion(assets[id])===caseVersion&&(simulation||!isSimulatedAsset(id)));
  const kindLabel=a=>a?((review()?contractKinds[a.kind]:null)||KINDS[a.kind]):'';
  const relationLabel=r=>(review()?stripeRelations[r.kind]:null)||relNames[r.kind]||r.kind;
  const technicalName=a=>review()&&a?.kind==='column'?a.name:'';
  const cardHeight=()=>review()?reviewCardHeight:H;
  function previousVersion(){
    const index=versions().findIndex(version=>version.tag===caseVersion);
    return versions()[index-1];
  }
  function caseStatus(asset){
    const version=versionByValue(caseVersion),previous=previousVersion();
    if(!comparison||!previous||asset?.id!==fieldId(version)||previous.field===version.field)return null;
    return {kind:'change',symbol:'↳',label:'Alteração no contrato',description:version.changeNote||'Caminho diferente do registrado na versão anterior.'};
  }
  const label=a=>{
    if(!a)return '';
    if(review()){
      if(a.kind==='api')return review().operation;
      if(a.kind==='column'){
        const version=versionOf(a.id);
        if(version?.field===a.name)return version.fieldName;
      }
      return a.name;
    }
    if(a.name!==a.id)return a.name;
    const bits=a.id.split('-'),tail=bits.slice(2).join(' '),topic=names[bits[2]]||tail||domainNames[a.domain];
    if(a.kind==='table')return (bits.at(-1)==='raw'?'Bruto · ':'Tratado · ')+topic;
    if(a.kind==='column'){const layer=a.id.includes('-raw.')?'Bruto':a.id.includes('-curated.')?'Tratado':'';const field=a.id.split('.').at(-1);return `${layer?layer+' · ':''}${topic.replace(/ (raw|curated)\.[^.]+$/,'')}.${field}`;}
    if(['service','pipeline','api'].includes(a.kind))return `${{service:'Serviço',pipeline:'Pipeline',api:'API'}[a.kind]} · ${topic}`;
    return ({agent:'Agente',model:'Modelo',dashboard:'Painel',application:'Portal',mcp_tool:'Ferramenta',mcp_server:'Servidor MCP',identity:'Identidade'}[a.kind]||'Ativo')+' · '+(domainNames[a.domain]||a.domain)+(bits[2]?` ${names[bits[2]]||bits[2]}`:'');
  };
  function describeRelation(r){
    const source=label(assets[r.source]),target=label(assets[r.target]);
    const verb=relationLabel(r).toLowerCase();
    return review()?`“${source}” ${verb} “${target}”`:`${source} ${verb} ${target}`;
  }
  function svgEl(tag,attrs={},text){const e=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(text!==undefined)e.textContent=text;return e;}
  function addText(g,x,y,text,cls){const t=svgEl('text',{x,y,class:cls},text);g.appendChild(t);return t;}
  function short(text,n=24){return text.length>n?text.slice(0,n-1)+'…':text;}
  function nameLines(text,measure){
    const limit=W-22;if(measure(text)<=limit)return [text];
    let cut=text.lastIndexOf(' ');
    while(cut>0&&measure(text.slice(0,cut))>limit)cut=text.lastIndexOf(' ',cut-1);
    if(cut<=0){cut=text.length;while(cut>1&&measure(text.slice(0,cut))>limit)cut--;}
    const rest=text.slice(cut).trim();let second=rest;
    if(measure(second)>limit){let length=second.length;while(length>1&&measure(second.slice(0,length)+'…')>limit)length--;second=second.slice(0,length)+'…';}
    return [text.slice(0,cut),second];
  }
  function neighbors(ids){const out=new Set(ids);for(const r of data.relations)if(ids.has(r.source)||ids.has(r.target)){out.add(r.source);out.add(r.target);}return out;}
  function visibleSet(){
    let ids;
    if(custom)ids=new Set(custom.ids);
    else if($('graphScope').value==='all')ids=new Set(data.assets.map(a=>a.id));
    else if($('graphScope').value==='impact'){
      ids=new Set([review()?contractId(versionByValue(caseVersion)):result.change.target]);if(review())ids=neighbors(ids);for(const row of visibleRows())for(const p of row.paths)for(const id of p){const r=relations[id];ids.add(r.source);ids.add(r.target);}
    }else{
      ids=neighbors(neighbors(new Set([root])));
      // Include dashboards that read this neighborhood: actual links only, no invented edges.
      for(const r of data.relations)if(r.kind==='READS'&&ids.has(r.target)&&assets[r.source].kind==='dashboard')ids.add(r.source);
    }
    for(const id of expanded)for(const n of neighbors(new Set([id])))ids.add(n);
    const d=$('graphDomain').value,technical=$('graphTechnical').checked;
    return new Set([...ids].filter(id=>assets[id]&&showAsset(id)&&(!d||assets[id].domain===d)&&(technical||!['column','identity'].includes(assets[id].kind))));
  }
  function layoutContract(){
    const lanes=['api','column','service'].map(kind=>shown.filter(asset=>asset.kind===kind));
    const rest=shown.filter(asset=>!contractKinds[asset.kind]);
    if(rest.length)lanes.push(rest);
    const populated=lanes.filter(lane=>lane.length);
    const longest=Math.max(1,...populated.map(lane=>lane.length));
    const margin=18;
    vertical=$('graphViewport').clientWidth<W*2+contractGap+margin*2;
    activeColumns=[];positions={};
    const rows=vertical?populated.length:longest,columns=vertical?longest:populated.length;
    const rowPitch=vertical?reviewCardHeight+54:contractRowHeight,columnPitch=W+contractGap;
    for(const [lane,items] of populated.entries()){
      for(const [index,asset] of items.entries()){
        const row=vertical?lane:index+(longest-items.length)/2;
        const column=vertical?index+(longest-items.length)/2:lane;
        positions[asset.id]={x:margin+column*columnPitch,y:margin+row*rowPitch};
      }
    }
    graphWidth=2*margin+W+Math.max(0,columns-1)*columnPitch;
    graphHeight=2*margin+reviewCardHeight+Math.max(0,rows-1)*rowPitch;
  }
  function layout(){
    if(review()){layoutContract();return;}
    const buckets=Array.from({length:5},()=>[]);
    const columnFor=a=>cols[a.kind]??2;
    for(const a of shown)buckets[columnFor(a)].push(a);
    for(const b of buckets)b.sort((a,b)=>a.domain.localeCompare(b.domain)||label(a).localeCompare(label(b),'pt-BR'));
    // Deterministic barycentric ordering reduces unnecessary crossings between adjacent columns.
    for(let pass=0;pass<3;pass++){
      const ranks={};buckets.forEach(b=>b.forEach((a,i)=>ranks[a.id]=i));
      buckets.forEach((b,c)=>{
        const mean=a=>{const ns=links.filter(r=>r.source===a.id||r.target===a.id).map(r=>r.source===a.id?r.target:r.source).filter(id=>columnFor(assets[id])!==c);return ns.length?ns.reduce((s,id)=>s+(ranks[id]??0),0)/ns.length:ranks[a.id];};
        b.sort((a,b)=>mean(a)-mean(b)||a.id.localeCompare(b.id));
      });
    }
    if(data.provenance?.kind==='public_contract_case')for(const bucket of buckets)bucket.sort((a,b)=>Number(a.id.endsWith('after')||a.id==='demo-migrated')-Number(b.id.endsWith('after')||b.id==='demo-migrated'));
    const longest=Math.max(1,...buckets.map(b=>b.length));
    activeColumns=buckets.map((b,i)=>b.length?i:-1).filter(i=>i>=0);
    const rowHeight=DY;
    positions={};activeColumns.forEach((c,column)=>buckets[c].forEach((a,i)=>positions[a.id]={x:24+column*DX,y:TOP+i*rowHeight+(longest-buckets[c].length)*Math.min(18,rowHeight/2)}));
    graphWidth=48+Math.max(0,activeColumns.length-1)*DX+W;graphHeight=TOP+longest*rowHeight+20;
  }
  function verticalEdge(a,b){
    const h=cardHeight(),down=b.y>a.y;
    return {x:a.x+W/2,y1:down?a.y+h:a.y,y2:down?b.y-4:b.y+h+4};
  }
  function route(r){
    const a=positions[r.source],b=positions[r.target],half=cardHeight()/2;
    if(review()&&vertical&&a.x===b.x){
      const {x,y1,y2}=verticalEdge(a,b);
      return `M${x},${y1} V${y2}`;
    }
    if(a.x===b.x){const x=a.x+W,y1=a.y+half,y2=b.y+half,off=26;return `M${x},${y1} C${x+off},${y1} ${x+off},${y2} ${x},${y2}`;}
    const right=b.x>a.x,x1=a.x+(right?W:0),x2=b.x+(right?0:W),y1=a.y+half,y2=b.y+half,curve=Math.max(30,Math.abs(x2-x1)*.5),s=right?1:-1;
    return `M${x1},${y1} C${x1+s*curve},${y1} ${x2-s*curve},${y2} ${x2},${y2}`;
  }
  function edgeType(r){return r.kind==='DERIVES_TO'?'lineage':['CONTAINS','HAS_IDENTITY','HOSTS'].includes(r.kind)?'structure':'dependency';}
  function addFieldPath(node,path,top){
    const lines=[''];
    path.split('.').map((part,i,all)=>part+(i<all.length-1?'.':'')).forEach(part=>{
      const last=lines.at(-1);
      if(last&&last.length+part.length>28)lines.push(part);
      else lines[lines.length-1]+=part;
    });
    const text=svgEl('text',{class:'stripe-field-path'});
    lines.forEach((line,i)=>text.appendChild(svgEl('tspan',{x:11,y:top+i*13},line)));
    node.appendChild(text);
  }
  function addCaseFlag(node,status){
    const flag=svgEl('g',{class:`stripe-node-flag stripe-node-flag--${status.kind}`,'aria-hidden':'true'});
    flag.appendChild(svgEl('rect',{x:8,y:99,width:W-16,height:16,rx:4,class:'stripe-node-flag-bg'}));
    addText(flag,15,111,status.symbol,'stripe-node-flag-mark');
    addText(flag,29,111,status.label,'stripe-node-flag-label');
    if(status.context)addText(flag,11,92,status.context,'stripe-node-flag-context');
    node.appendChild(flag);
  }
  function paint(){
    if(!ready||view!=='lineage')return;
    const ids=visibleSet();shown=data.assets.filter(a=>ids.has(a.id));links=data.relations.filter(r=>ids.has(r.source)&&ids.has(r.target)&&(!custom||custom.edgeIds.includes(r.id))&&(!review()||simulation||!isSimulatedRelation(r.id)));layout();
    const svg=$('lineageSvg');svg.replaceChildren();
    if(review()){
      svg.dataset.stripeSimulation=String(simulation);
      $('graphViewport').dataset.stripeSimulation=String(simulation);
      $('graphViewport').dataset.orientation=vertical?'vertical':'horizontal';
    }
    const defs=svgEl('defs');for(const [id,color] of [['dependency','#a1b0bf'],['lineage','#4e917d'],['structure','#b4bec9'],['selected','#3869b0']]){const m=svgEl('marker',{id:'arr-'+id,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:6,markerHeight:6,orient:'auto-start-reverse',markerUnits:'strokeWidth'});m.appendChild(svgEl('path',{d:'M1 1 L9 5 L1 9 z',fill:color}));defs.appendChild(m);}svg.appendChild(defs);
    const scene=svgEl('g',{id:'graphScene'});svg.appendChild(scene);
    if(review())scene.setAttribute('data-api-version',caseVersion);
    const context=typeof window.CanvasRenderingContext2D==='function'?document.createElement('canvas').getContext('2d'):null;
    if(context){const probe=addText(scene,0,0,'','node-name');context.font=getComputedStyle(probe).font;probe.remove();}
    const measure=text=>context?context.measureText(text).width:text.length*8;
    activeColumns.forEach((column,i)=>{scene.appendChild(svgEl('rect',{x:12+i*DX,y:14,width:DX-10,height:graphHeight-14,rx:10,class:'graph-lane'}));addText(scene,24+i*DX,35,column===4&&shown.some(a=>a.kind==='column')?'CAMPOS, MODELOS & PAINÉIS':headings[column],'lane-title');});
    for(const r of links){
      const type=edgeType(r),path=route(r),source=positions[r.source],target=positions[r.target];
      const g=svgEl('g',{'data-edge':r.id,class:'graph-edge-group',role:'button',tabindex:-1,'aria-label':describeRelation(r)});
      g.appendChild(svgEl('path',{d:path,class:`graph-edge ${type}`,'marker-end':`url(#arr-${type})`}));
      g.appendChild(svgEl('path',{d:path,class:'edge-hit'}));
      g.appendChild(svgEl('title',{},`${label(assets[r.source])} → ${label(assets[r.target])} · ${relationLabel(r)}`));
      if(review()){
        if(vertical&&source.x===target.x){
          const {x,y1,y2}=verticalEdge(source,target);
          addText(g,x+10,(y1+y2)/2+4,relationLabel(r),'stripe-edge-label');
        }else if(!vertical&&source.x!==target.x){
          const x=(source.x+target.x+W)/2;
          addText(g,x,(source.y+target.y)/2+cardHeight()/2-8,relationLabel(r),'stripe-edge-label').setAttribute('text-anchor','middle');
        }
      }
      scene.appendChild(g);
    }
    const consumers=new Map(result.consumers.map(r=>[r.consumer,r]));
    for(const a of shown){
      const pos=positions[a.id],row=consumers.get(a.id),isTarget=!review()&&a.id===result.change.target,h=cardHeight();
      const technical=technicalName(a),status=caseStatus(a),descriptionId='stripe-note-'+a.id;
      const ariaLabel=[label(a),kindLabel(a),domainNames[a.domain],technical,status?.label].filter(Boolean).join(', ');
      const g=svgEl('g',{transform:`translate(${pos.x},${pos.y})`,class:`graph-node kind-${a.kind}${isTarget?' change-target':''}`,role:'button',tabindex:0,'aria-label':ariaLabel,'data-node':a.id});
      g.appendChild(svgEl('rect',{width:W,height:h,rx:7,class:'node-card'}));g.appendChild(svgEl('rect',{x:0,y:10,width:3,height:h-20,rx:1.5,class:'node-stripe'}));g.appendChild(svgEl('rect',{x:11,y:11,width:25,height:25,rx:5,class:'node-icon-bg'}));addText(g,23.5,28,symbols[a.kind]||'◇','node-symbol');addText(g,44,23,short(kindLabel(a).toUpperCase(),23),'node-kind');const lines=nameLines(label(a),measure);
      addText(g,11,lines.length>1?46:51,lines[0],'node-name');
      if(lines.length>1)addText(g,11,64,lines[1],'node-name');
      if(row){g.appendChild(svgEl('circle',{cx:W-12,cy:16,r:4,class:'node-status '+IMPACT[row.impact][1]}));}
      if(technical)addFieldPath(g,technical,lines.length>1?79:71);
      else if(review()&&a.kind==='api')addText(g,11,74,caseVersion,'stripe-field-path');
      if(status){
        addCaseFlag(g,status);
        g.appendChild(svgEl('desc',{id:descriptionId},status.description));
        g.setAttribute('aria-describedby',descriptionId);
      }
      g.appendChild(svgEl('title',{},[label(a),technical,a.id,team(a.owner),row?IMPACT[row.impact][0]:'',status?.description].filter(Boolean).join('\n')));scene.appendChild(g);
    }
    const isPublicCase=data.provenance?.kind==='public_contract_case';
    if(review())$('graphFocusName').textContent=review().operation+' · '+caseVersion;
    else $('graphFocusName').textContent=custom?label(assets[custom.root]):$('graphScope').value==='all'?(isPublicCase?'Contratos antes e depois':'Visão corporativa'):$('graphScope').value==='impact'?'Caminhos da mudança':label(assets[root]);
    $('graphVisibleCount').textContent=sizeLabel(shown.length,links.length)+' neste recorte';
    const catalogAssets=data.assets.filter(asset=>showAsset(asset.id)).length;
    const catalogRelations=data.relations.filter(relation=>showAsset(relation.source)&&showAsset(relation.target)).length;
    $('graphCatalogTotal').textContent=sizeLabel(catalogAssets,catalogRelations);
    $('graphEmpty').hidden=shown.length>0;
    frameGraph();highlight();inspector();emit('graphpaint');
  }
  function viewportState(){
    const v=$('graphViewport'),h=cardHeight(),boxes=shown.map(a=>{const p=positions[a.id];return {x:p.x*zoom+tx,y:p.y*zoom+ty,right:(p.x+W)*zoom+tx,bottom:(p.y+h)*zoom+ty};});
    return {width:v.clientWidth,height:v.clientHeight,whole:boxes.filter(b=>b.x>=0&&b.y>=0&&b.right<=v.clientWidth&&b.bottom<=v.clientHeight).length,
      left:boxes.some(b=>b.x<0),right:boxes.some(b=>b.right>v.clientWidth),up:boxes.some(b=>b.y<0),down:boxes.some(b=>b.bottom>v.clientHeight)};
  }
  function transform(){const g=$('graphScene');if(g)g.setAttribute('transform',`translate(${tx},${ty}) scale(${zoom})`);$('graphZoomLabel').textContent=Math.round(zoom*100)+'%';
    const s=viewportState();$('graphViewportStatus').textContent=s.whole===shown.length?`${shown.length} ativos inteiros na área visível.`:`${s.whole} de ${shown.length} ativos inteiros na área visível. Use as setas, “Ajustar tudo” ou “Lista de conexões” para ver o restante.`;
    $('graphPanControls').querySelectorAll('[data-pan]').forEach(b=>b.disabled=!s[b.dataset.pan]);
  }
  function moveMap(direction){const s=viewportState();if(!s[direction])return;if(direction==='left')tx+=s.width*.65;if(direction==='right')tx-=s.width*.65;if(direction==='up')ty+=s.height*.65;if(direction==='down')ty-=s.height*.65;transform();}
  function fit(maxZoom=1.15){const v=$('graphViewport');zoom=Math.max(.16,Math.min(maxZoom,(v.clientWidth-32)/graphWidth,(v.clientHeight-28)/graphHeight));tx=(v.clientWidth-graphWidth*zoom)/2;ty=Math.max(12,(v.clientHeight-graphHeight*zoom)/2);transform();}
  function frameGraph(){if(review())fit(1);else readable();}
  function readable(){
    const v=$('graphViewport'),p=positions[selected]||positions[root];zoom=1;
    tx=p?v.clientWidth/2-(p.x+W/2):16;
    ty=p?v.clientHeight/2-(p.y+cardHeight()/2):16;
    tx=Math.min(16,Math.max(v.clientWidth-graphWidth-16,tx));
    ty=Math.min(16,Math.max(v.clientHeight-graphHeight-16,ty));transform();
  }
  function zoomAt(factor,cx,cy){const v=$('graphViewport');cx=cx??v.clientWidth/2;cy=cy??v.clientHeight/2;const next=Math.max(.12,Math.min(2.8,zoom*factor));tx=cx-(cx-tx)*next/zoom;ty=cy-(cy-ty)*next/zoom;zoom=next;transform();}
  function highlight(){
    const row=result.consumers.find(r=>r.consumer===selected),edgeIds=new Set(row?row.paths.flat():[]),nodeIds=new Set([selected]);
    if(!row)for(const r of links)if(r.source===selected||r.target===selected)edgeIds.add(r.id);
    $('lineageSvg').classList.toggle('has-highlight',edgeIds.size>0);
    for(const id of edgeIds){const r=relations[id];if(r){nodeIds.add(r.source);nodeIds.add(r.target);}}
    $('lineageSvg').querySelectorAll('[data-node]').forEach(n=>{n.classList.toggle('selected',n.dataset.node===selected);n.classList.toggle('path-node',nodeIds.has(n.dataset.node));});
    $('lineageSvg').querySelectorAll('[data-edge]').forEach(g=>{const active=edgeIds.has(g.dataset.edge);g.classList.toggle('edge-selected',active);const r=relations[g.dataset.edge];g.firstElementChild.setAttribute('marker-end',`url(#arr-${active?'selected':edgeType(r)})`);});
  }
  function inspector(){
    const a=assets[selected];if(!a)return;const row=result.consumers.find(r=>r.consumer===a.id),matches=data.results.filter(r=>r.change.target===a.id);
    const connected=data.relations.filter(r=>r.source===a.id||r.target===a.id);
    const expandable=review()?connected.filter(r=>showAsset(r.source)&&showAsset(r.target)&&!links.includes(r)).length:connected.length;
    let html=`<div class="inspector-overline">ATIVO SELECIONADO</div><div class="inspector-title"><span>${symbols[a.kind]||'◇'}</span><h2>${esc(label(a))}</h2></div><p class="inspector-type">${esc(kindLabel(a))} · ${esc(domainNames[a.domain])}</p><dl class="inspector-meta"><dt>Responsável</dt><dd>${esc(team(a.owner))}</dd><dt>Processo</dt><dd>${esc(proc(a.processes))}</dd><dt>Ambiente</dt><dd>${esc(envLabel(a.environment))} · v${esc(a.version)}</dd></dl>`;
    if(row)html+=`<div class="inspector-impact"><span class="inspector-overline">NESTA MUDANÇA</span>${badge(row)}<p>${esc(consumerReason(row))}</p><strong>Próximo passo</strong><p>${esc(row.next_step)}</p></div>`;
    else if(a.id===result.change.target)html+=`<div class="inspector-impact"><span class="inspector-overline">${esc(result.change.id)}</span><strong>${esc(SCENARIOS[result.change.id])}</strong><p>${result.consumers.length} consumidores na revisão. Selecione um para destacar seu caminho.</p></div>`;
    html+=`<div class="inspector-actions"><button class="secondary" data-inspect="${esc(a.id)}">Ver detalhes e evidências</button>${expandable?`<button class="text-btn" data-expand="${esc(a.id)}">Expandir conexões (${expandable})</button>`:''}<button class="text-btn" data-center="${esc(a.id)}">Focar este ativo</button></div>`;
    if(matches.length)html+=`<button class="primary inspector-main-action" data-review="${esc(matches[0].change.id)}">Revisar impacto →</button>`;
    if(a.id===result.change.target)html+='<div class="inspector-consumers"><h3>Consumidores em análise</h3>'+visibleRows().map(r=>`<button data-select-node="${esc(r.consumer)}"><i class="state-dot ${IMPACT[r.impact][1]}"></i><span>${esc(r.name)}<small>${esc(IMPACT[r.impact][0])}</small></span><b>↗</b></button>`).join('')+'</div>';
    if(!positions[selected])html+='<p class="local-note">O ativo selecionado está fora deste recorte. Use “Focar este ativo” para localizá-lo.</p>';
    const adjacent=links.filter(r=>r.source===a.id||r.target===a.id);
    if(adjacent.length)html+='<details class="inspector-connections"><summary>Conexões com evidências ('+adjacent.length+')</summary>'+adjacent.map(r=>`<button class="text-btn" data-relation="${esc(r.id)}">${esc(describeRelation(r))}</button>`).join('')+'</details>';
    html+='<p class="inspector-hint">Clique em um nó para destacar suas conexões. Duplo clique para abrir sua vizinhança.</p>';
    $('graphInspector').innerHTML=html;emit('graphinspect');
  }
  function select(id){if(!assets[id])return;selected=id;highlight();inspector();emit('graphselect');}
  function updateSearchAssets(){
    $('graphAssets').innerHTML=data.assets.filter(a=>showAsset(a.id)).map(a=>`<option value="${esc(a.id)}">${esc(label(a))}</option>`).join('');
  }
  function setSimulation(value){
    if(!review()||!data.provenance.consumer_demo||simulation===Boolean(value))return;
    simulation=Boolean(value);
    if(!simulation){
      const documented=id=>isSimulatedAsset(id)?contractId(versionByValue(caseVersion)):id;
      root=documented(root);selected=documented(selected);
      if(custom&&isSimulatedAsset(custom.root)){custom=null;$('graphScope').value='context';}
      expanded=new Set([...expanded].filter(showAsset));
      if($('detailDialog').open&&isSimulatedDetail(detailContext))$('detailDialog').close();
    }
    updateSearchAssets();paint();
  }
  function setComparison(value){
    comparison=Boolean(value&&previousVersion());paint();emit('caseversion');
  }
  function setCaseVersion(value){
    const version=versionByValue(value);
    if(!version)return;
    const original=versionByValue(caseVersion);
    const corresponding=id=>{
      if(assets[id]?.kind==='api')return contractId(version);
      if(original&&id===fieldId(original))return fieldId(version)||contractId(version);
      return caseAssetVersion(assets[id])===version.tag?id:null;
    };
    root=corresponding(root)||contractId(version);
    selected=corresponding(selected)||root;
    expanded=new Set([...expanded].map(corresponding).filter(Boolean));
    if(custom)custom=EGExplore.query(data,root,custom.mode,custom.maxDepth);
    caseVersion=version.tag;
    comparison=Boolean(comparison&&previousVersion());
    updateSearchAssets();paint();emit('caseversion');
  }
  function resetContract(){
    root=selected=contractId(versionByValue(caseVersion));
    expanded.clear();custom=null;$('graphScope').value='all';$('graphDomain').value='';
    $('graphTechnical').checked=true;paint();
  }
  function focus(id){
    const asset=assets[id];if(!asset)return;
    if(review()){
      if(isSimulatedAsset(id))simulation=true;
      caseVersion=caseAssetVersion(asset);
      comparison=Boolean(comparison&&previousVersion());
      updateSearchAssets();
    }
    custom=null;root=selected=id;expanded.clear();$('graphScope').value='context';$('graphDomain').value='';
    if(['column','identity'].includes(asset.kind))$('graphTechnical').checked=true;
    setView('lineage');paint();
  }
  function openEdge(id){
    const r=relations[id];if(!r)return;
    const stripeRelation=review();
    const help=stripeRelation?window.EGContractCase.helpButton('relationship','Sobre esta conexão',r.id):'';
    const note=stripeRelation?'':'<p class="local-note">A relação descreve o vínculo indicado, não comprova por si só uma execução, permissão ou falha.</p>';
    detailSourceNote();$('detailTitle').textContent=relationLabel(r);$('detailKind').textContent='RELAÇÃO';
    $('detailBody').innerHTML=`
      <div class="path"><span>${esc(label(assets[r.source]))}</span><em>↓ ${esc(stripeRelation?relationLabel(r):r.kind)}</em><span>${esc(label(assets[r.target]))}</span></div>
      <div class="case-help-anchor"><h3>Evidências de origem</h3>${help}</div>
      ${r.evidence_ids.map(id=>evidences[id]).filter(Boolean).map(evidenceMarkup).join('')}${note}`;
    detailContext={kind:'relation',id,evidence:''};$('detailShareStatus').textContent='';$('detailDialog').showModal();$('closeDetail').focus();emit('detail');
  }
  function currentAnalysis(id){$('changeSelect').value=id;meta();openAnalysis();$('graphChange').value=id;}
  // Explicit bridge: selection and filtered IDs are shared by the two representations.
  window.EGGraph={
    label,kindLabel,relationLabel,describeRelation,technicalName,sizeLabel,caseStatus,caseAssetVersion,setCaseVersion,setComparison,setSimulation,select,focus,openEdge,
    snapshot:()=>({root,selected,custom,caseVersion,comparison,simulation,expanded:[...expanded],ids:shown.map(a=>a.id),edgeIds:links.map(r=>r.id)}),
    restore:state=>{
      const version=versionByValue(state.caseVersion)||latest();
      caseVersion=version?.tag||'';
      comparison=Boolean(state.comparison&&previousVersion());
      simulation=Boolean(data.provenance?.consumer_demo&&(state.simulation||isSimulatedAsset(state.root)||isSimulatedAsset(state.selected)||isSimulatedDetail(state.detail)));
      const validAsset=id=>Object.hasOwn(assets,id)&&showAsset(id);
      root=validAsset(state.root)?state.root:(version?contractId(version):result.change.target);
      selected=validAsset(state.selected)?state.selected:root;
      expanded=new Set((state.expanded||[]).filter(validAsset));
      custom=state.mode?EGExplore.query(data,root,state.mode,state.depth):null;
      $('graphScope').value=custom?'investigation':state.scope;$('graphDomain').value=state.domain;
      $('graphTechnical').checked=state.technical;updateSearchAssets();paint();
    },
    explore:(query)=>{custom=query;root=selected=query.root;expanded.clear();$('graphDomain').value='';$('graphScope').value='investigation';setView('lineage');paint();},
    repaint:paint
  };
  function initializeGraph(){
    if(ready)return;
    ready=true;caseVersion=latest()?.tag||'';root=selected=review()?contractId(latest()):result.change.target;
    $('graphChange').innerHTML=$('changeSelect').innerHTML;
    $('graphDomain').innerHTML+=data.domains.map(d=>`<option value="${esc(d.id)}">${esc(domainNames[d.id]||d.name)}</option>`).join('');
    updateSearchAssets();
    $('graphChange').addEventListener('change',()=>currentAnalysis($('graphChange').value));
    $('graphScope').addEventListener('change',()=>{custom=null;expanded.clear();if($('graphScope').value==='all')$('graphTechnical').checked=true;paint();});
    for(const id of ['graphDomain','graphTechnical'])$(id).addEventListener('change',paint);
    $('graphReset').addEventListener('click',()=>{
      if(review())resetContract();
      else focus(result.change.target);
    });
    $('graphReview').addEventListener('click',()=>setView('analysis'));
    // Workspace tabs are managed by investigation.js; analysis remains a separate task.
    $('analysisToGraph').addEventListener('click',()=>{if(review())resetContract();else{custom=null;root=selected=result.change.target;expanded.clear();$('graphScope').value='impact';$('graphDomain').value='';}setView('lineage');window.EGInvestigation?.showGraph();});
    $('analysisToGraph').disabled=$('analysisResult').hidden;
    $('graphReview').disabled=false;
    $('graphZoomIn').addEventListener('click',()=>zoomAt(1.25));$('graphZoomOut').addEventListener('click',()=>zoomAt(.8));$('graphFit').addEventListener('click',()=>fit());$('graphReadable').addEventListener('click',readable);
    $('graphFocusSelected').addEventListener('click',()=>{if(positions[selected])readable();else focus(selected);});
    $('graphPanControls').addEventListener('click',e=>{const b=e.target.closest('[data-pan]');if(b)moveMap(b.dataset.pan);});
    $('graphViewport').addEventListener('keydown',e=>{const direction={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}[e.key];if(e.target===$('graphViewport')&&direction){e.preventDefault();moveMap(direction);}});
    const find=()=>{
      const query=$('graphSearch').value,q=norm(query);if(!q)return;
      const available=data.assets.filter(a=>showAsset(a.id));
      const asset=available.find(a=>a.id===query)
        ||available.find(a=>norm(label(a))===q||(review()&&norm(a.name)===q))
        ||available.find(a=>norm(label(a)+' '+a.id+(review()?' '+a.name:'')).includes(q));
      if(asset)focus(asset.id);else notify('Nenhum ativo encontrado.');
    };
    $('graphFind').addEventListener('click',find);$('graphSearch').addEventListener('keydown',e=>{if(e.key==='Enter')find();});
    $('lineageSvg').addEventListener('click',e=>{const n=e.target.closest('[data-node]'),r=e.target.closest('[data-edge]');if(n)select(n.dataset.node);else if(r)openEdge(r.dataset.edge);});
    $('lineageSvg').addEventListener('dblclick',e=>{const n=e.target.closest('[data-node]');if(n)focus(n.dataset.node);});
    $('lineageSvg').addEventListener('keydown',e=>{const n=e.target.closest('[data-node]');if(n&&['Enter',' '].includes(e.key)){e.preventDefault();select(n.dataset.node);}});
    $('graphInspector').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.relation){openEdge(b.dataset.relation);return;}if(b.dataset.inspect)openDetails(b.dataset.inspect,!result.consumers.some(r=>r.consumer===b.dataset.inspect));if(b.dataset.expand){custom=null;$('graphScope').value='context';expanded.add(b.dataset.expand);paint();}if(b.dataset.center)focus(b.dataset.center);if(b.dataset.selectNode)select(b.dataset.selectNode);if(b.dataset.review){currentAnalysis(b.dataset.review);setView('analysis');}});
    $('detailBody').addEventListener('click',e=>{const b=e.target.closest('[data-map]');if(b){$('detailDialog').close();focus(b.dataset.map);}});
    const vp=$('graphViewport');vp.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('[data-node],[data-edge],button'))return;pan={x:e.clientX,y:e.clientY,tx,ty};vp.setPointerCapture(e.pointerId);vp.classList.add('panning');});vp.addEventListener('pointermove',e=>{if(!pan)return;tx=pan.tx+e.clientX-pan.x;ty=pan.ty+e.clientY-pan.y;transform();});const end=()=>{pan=null;vp.classList.remove('panning');};vp.addEventListener('pointerup',end);vp.addEventListener('pointercancel',end);
    vp.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();const b=vp.getBoundingClientRect();zoomAt(e.deltaY>0?.9:1.1,e.clientX-b.left,e.clientY-b.top);}}, {passive:false});
    document.addEventListener('pointerdown',()=>{keyboardNavigation=false;},true);
    document.addEventListener('keydown',e=>{if(e.key==='Tab')keyboardNavigation=true;},true);
    $('lineageSvg').addEventListener('focusin',e=>{const node=e.target.closest('[data-node]');if(!node||!keyboardNavigation)return;const p=positions[node.dataset.node],v=$('graphViewport');if(p){tx=v.clientWidth/2-(p.x+W/2)*zoom;ty=v.clientHeight/2-(p.y+H/2)*zoom;transform();}});
    resizeObserver=new ResizeObserver(()=>{
      if(view!=='lineage'||vp.hidden)return;
      if(review()&&vertical!==(vp.clientWidth<W*2+contractGap+36))paint();
      else frameGraph();
    });
    resizeObserver.observe(vp);
    setView('lineage');
  }
  document.addEventListener('eg:ready',initializeGraph);
  document.addEventListener('eg:view',()=>{if(ready&&view==='lineage')paint();});
  document.addEventListener('eg:analysis',()=>{if(!ready)return;if(!review()){custom=null;root=selected=result.change.target;expanded.clear();}$('graphChange').value=result.change.id;paint();});
  document.addEventListener('eg:filtered',()=>{if(ready)paint();});
  // Register dependent listeners before catching up with an earlier eg:ready.
  if(window.EG_READY)initializeGraph();
})();
