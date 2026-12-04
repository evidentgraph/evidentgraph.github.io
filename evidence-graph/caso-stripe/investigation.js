'use strict';
/* Shared graph/list workspace. No new risk classification is inferred here. */
(() => {
  let list=false,ready=false;
  const captions={upstream:'De que depende?',downstream:'Quem depende dele?',process:'Qual operação está envolvida?'};
  const pretty=p=>({clientes:'Relacionamento com clientes',pedidos:'Registro de pedidos',precos:'Gestão de preços',catalogo:'Catálogo comercial',chamados:'Atendimento de chamados',conversas:'Conversas de atendimento',conhecimento:'Base de conhecimento',satisfacao:'Satisfação do cliente',reposicao:'Planejamento da reposição',conciliacao:'Conciliação financeira',pagamentos:'Pagamentos',faturas:'Faturamento',previsao:'Previsão de demanda',estoque:'Controle de estoque',expedicao:'Expedição',entregas:'Entregas',cobranca:'Fechamento e cobrança',ingestao:'Ingestão de dados',qualidade:'Qualidade dos dados',indicadores:'Indicadores de negócio',identidade:'Gestão de identidades',configuracao:'Configuração de serviços',auditoria:'Auditoria técnica',notificacoes:'Notificações'}[p]||p);
  const processNames=a=>a.processes.map(id=>pretty(processes[id]?.name||id));
  function ask(mode){const id=EGGraph.snapshot().selected;const q=EGExplore.query(data,id,mode,Number($('investigationDepth').value));EGGraph.explore(q);}
  function distanceLabel(id,s){
    if(id===s.root)return 'Ativo em foco';
    if(!s.custom)return 'No contexto';
    if(s.custom.mode==='process')return 'Processo compartilhado';
    const n=s.custom.distance[id];return n===1?'Direto':n?`Indireto · ${n} níveis`:'No contexto';
  }
  function relationshipLabel(id,s){
    const example=data.provenance?.review;
    if(id===s.root)return example?'Item em foco':'Ativo em foco';
    const verbs={CALLS:'chama',READS:'lê',WRITES:'grava em',DERIVES_TO:'origina',ROUTES_TO:'encaminha para',CONTAINS:'contém',USES_TOOL:'usa a ferramenta',HOSTS:'hospeda',HAS_IDENTITY:'tem identidade',USES_MODEL:'usa o modelo',TRAINED_ON:'é treinado com'};
    const edge=s.edgeIds.map(key=>relations[key]).find(r=>r&&((r.source===s.root&&r.target===id)||(r.target===s.root&&r.source===id)));
    if(edge){
      if(example)return EGGraph.describeRelation(edge);
      const verb=verbs[edge.kind]||edge.kind;
      return `${EGGraph.label(assets[edge.source])} ${verb} ${EGGraph.label(assets[edge.target])}`;
    }
    if($('graphScope').value==='impact'&&s.root===result.change.target){
      const path=result.consumers.find(row=>row.consumer===id)?.paths.find(p=>p.length>1&&relations[p[0]]?.source===id&&relations[p.at(-1)]?.target===s.root);
      if(path)return 'Caminho registrado: '+[id,...path.map(key=>relations[key].target)].map(key=>EGGraph.label(assets[key])).join(' → ');
    }
    if(s.custom?.mode==='upstream')return `Recurso a montante do foco · ${distanceLabel(id,s)}`;
    if(s.custom?.mode==='downstream')return `Consumidor a jusante do foco · ${distanceLabel(id,s)}`;
    return s.custom?.mode==='process'?'Processo compartilhado; não comprova dependência':example?'Outro item do caso':'Sem vínculo direto com o foco neste recorte';
  }
  function addActions(){
    if(!ready)return;const {selected,custom}=EGGraph.snapshot(),a=assets[selected];if(!a)return;
    const meta=$('graphInspector').querySelector('.inspector-meta');
    const actions=document.createElement('section');actions.className='investigate-actions';actions.setAttribute('aria-label','Investigar ativo selecionado');
    actions.innerHTML='<h3>Investigar este ativo</h3>'+Object.entries(captions).map(([mode,label])=>`<button class="secondary" data-investigate="${mode}" aria-pressed="${custom?.root===selected&&custom?.mode===mode}"><span>${mode==='upstream'?'←':mode==='downstream'?'→':'▦'}</span>${label}</button>`).join('');
    meta.after(actions);
    const dd=meta.querySelectorAll('dd');if(dd[1])dd[1].textContent=processNames(a).join(' · ')||'Processo não mapeado';
    // A selected consumer is shared even when leaving the graph for the review list.
    if(result.consumers.some(r=>r.consumer===selected)){
      const button=document.createElement('button');button.className='primary inspector-main-action';button.dataset.reviewSelected=selected;button.textContent='Revisar este consumidor →';actions.after(button);
    }
  }
  function refresh(){
    if(!ready)return;
    const s=EGGraph.snapshot(),q=s.custom,a=assets[s.root];
    $('investigationTitle').textContent=q?`${captions[q.mode]} ${EGGraph.label(a)}`:`Explorando: ${$('graphFocusName').textContent}`;
    const hidden=q?q.ids.length-s.ids.length:0;
    $('investigationNote').textContent=q?(q.mode==='process'?'Ativos associados aos processos do foco. Associação não comprova dependência.':`Vínculos do catálogo, não uma previsão de falha. ${q.maxDepth===1?'Somente relações diretas.':`Até ${q.maxDepth} níveis.`}${q.hasMore?' Há conexões além deste alcance.':''}`)+(hidden>0?` ${hidden} ativos ocultos pelos filtros.`:''):data.provenance?.review?'Abra “Lista de conexões” para ver os mesmos itens em tabela.':'Selecione um ativo para destacar suas conexões. “Lista de conexões” exibe os mesmos itens. Use “Lista da análise” para ver os consumidores da mudança.';
    $('depthControl').hidden=!q||q.mode==='process';
    const origins={public_contract_case:'Contratos públicos',synthetic_contract_case:'Contratos sintéticos'};
    $('workspaceEnvironment').textContent=origins[data.provenance?.kind]||(data.provenance?'Fonte em revisão':'Demonstração · dados fictícios');
    $('graphAsGraph').classList.toggle('selected',!list);$('graphAsGraph').setAttribute('aria-pressed',String(!list));
    $('graphToList').classList.toggle('selected',list);$('graphToList').setAttribute('aria-pressed',String(list));
    $('graphViewport').hidden=list;$('graphListPanel').hidden=!list;$('graphNavigation').hidden=list;
    document.querySelector('.graph-legend').hidden=list;
    renderList(s);
  }
  function renderList(s){
    const example=data.provenance?.review;
    const caseOrder={api:0,column:1,service:2};
    const ids=example?[...s.ids].sort((a,b)=>
      EGGraph.caseAssetVersion(assets[a]).localeCompare(EGGraph.caseAssetVersion(assets[b]))||
      caseOrder[assets[a].kind]-caseOrder[assets[b].kind]
    ):[...s.ids].sort((a,b)=>a===s.root?-1:b===s.root?1:(s.custom?.distance[a]??0)-(s.custom?.distance[b]??0)||EGGraph.label(assets[a]).localeCompare(EGGraph.label(assets[b]),'pt-BR'));
    $('exploreRows').innerHTML=ids.map(id=>{
      const a=assets[id];
      const caseVersion=EGGraph.caseAssetVersion(a);
      const context=example
        ? `<td data-label="Fonte">${esc(caseVersion)}${a.material_kind==='simulated_consumer'?'<small>Simulação</small>':''}</td>`
        : `<td data-label="Responsável / operação">${esc(team(a.owner))}<small>${esc(processNames(a).join(' · ')||'Processo não mapeado')}</small></td>`;
      const path=EGGraph.technicalName(a);
      const status=EGGraph.caseStatus(a);
      const details=path?`<code class="case-list-path">${esc(path)}</code>`:'';
      const flag=status?`<small class="case-list-flag case-list-flag--${esc(status.kind)}"><span aria-hidden="true">${esc(status.symbol)}</span> ${esc(status.label)}${status.context?' · '+esc(status.context):''}</small>`:'';
      return `<tr data-explore-row="${esc(id)}" class="${id===s.selected?'active-row':''}"><td data-label="${example?'Item':'Ativo'}"><button class="text-btn asset-select" data-select-asset="${esc(id)}">${esc(EGGraph.label(a))}</button>${details}<small>${esc(EGGraph.kindLabel(a))}${example?'':' · '+esc(envLabel(a.environment))}</small>${flag}</td><td data-label="Relação com o foco">${esc(relationshipLabel(id,s))}</td>${context}<td data-label="Ações"><button class="row-open" data-explore-detail="${esc(id)}">Detalhes</button></td></tr>`;
    }).join('')||'<tr><td colspan="4" class="empty">Nenhum ativo corresponde aos filtros.</td></tr>';
    $('exploreCount').textContent=EGGraph.sizeLabel(ids.length,s.edgeIds.length)+' — mesmo recorte do grafo';
    $('exportContext').disabled=!ids.length;
  }
  function showRepresentation(value){list=value;refresh();if(!value)EGGraph.repaint();emit('representation');}
  function reviewSelected(id){
    const row=result.consumers.find(r=>r.consumer===id);if(!row)return;
    clear();$('search').value=row.name;renderConsumers();setView('analysis');$('search').focus();
  }
  function contextReport(){if(data.provenance?.review||data.provenance?.kind==='public_contract_case')return window.EGContractCase.report();
    const s=EGGraph.snapshot();const lines=['# EvidentGraph — investigação de dependências','', '**Grupo Aurora: organização e dados fictícios.**', '',$('investigationTitle').textContent,$('investigationNote').textContent,`Dataset: ${data.dataset_version}. Relógio: ${data.clock}.`,`Área: ${$('graphDomain').value||'todas'}. Colunas/identidades: ${$('graphTechnical').checked?'incluídas':'ocultas'}.`,`Ativos: ${s.ids.length}. Relações: ${s.edgeIds.length}.`,'','| Ativo | Tipo | Relação com o foco | Responsável | Operação |','|---|---|---|---|---|'];
    for(const id of s.ids){const a=assets[id];lines.push(`| ${md(EGGraph.label(a))} | ${KINDS[a.kind]} | ${distanceLabel(id,s)} | ${md(team(a.owner))} | ${md(processNames(a).join('; '))} |`);}
    lines.push('','## Relações do recorte');
    for(const id of s.edgeIds){const r=relations[id];lines.push(`- ${r.source} — ${r.kind} → ${r.target}; evidências: ${r.evidence_ids.join(', ')}`);}
    lines.push('','## Limites','Relações do catálogo não comprovam acesso efetivo, permissão, quebra ou causalidade. Processos são vínculos declarados. A análise de impacto específica permanece limitada aos três cenários preparados.');
    return lines.join('\n')+'\n';
  }
  function exportContext(){const blob=new Blob([contextReport()],{type:'text/markdown;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='EvidentGraph_investigacao.md';link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);notify('Recorte exportado com as relações e limitações.');}
  function markSelected(){const s=EGGraph.snapshot();$('exploreRows').querySelectorAll('[data-explore-row]').forEach(row=>row.classList.toggle('active-row',row.dataset.exploreRow===s.selected));}
  // Add an explicit return to the graph next to each review result.
  function decorateResults(){
    if(!ready)return;
    $('consumerRows').querySelectorAll('[data-detail]').forEach(button=>{
      const id=button.dataset.detail;button.closest('tr').classList.toggle('active-row',id===EGGraph.snapshot().selected);
      const b=document.createElement('button');b.className='row-open in-graph';b.dataset.returnGraph=id;b.textContent='Ver no grafo';button.after(b);
    });
  }
  function initializeInvestigation(){
    if(ready)return;
    ready=true;
    $('graphAsGraph').addEventListener('click',()=>showRepresentation(false));$('graphToList').addEventListener('click',()=>showRepresentation(true));
    $('graphAsGraph').disabled=false;$('graphToList').disabled=false;
    $('investigationDepth').addEventListener('change',()=>{const q=EGGraph.snapshot().custom;if(q)EGGraph.explore(EGExplore.query(data,q.root,q.mode,Number($('investigationDepth').value)));});
    $('exportContext').addEventListener('click',exportContext);
    $('graphInspector').addEventListener('click',e=>{const b=e.target.closest('button');if(b?.dataset.investigate)ask(b.dataset.investigate);if(b?.dataset.reviewSelected)reviewSelected(b.dataset.reviewSelected);});
    $('exploreRows').addEventListener('click',e=>{const b=e.target.closest('button');if(b?.dataset.selectAsset)EGGraph.select(b.dataset.selectAsset);if(b?.dataset.exploreDetail){EGGraph.select(b.dataset.exploreDetail);openDetails(b.dataset.exploreDetail);}});
    $('consumerRows').addEventListener('click',e=>{const b=e.target.closest('[data-return-graph]');if(b){setView('lineage');EGGraph.select(b.dataset.returnGraph);showRepresentation(false);if(!EGGraph.snapshot().ids.includes(b.dataset.returnGraph))EGGraph.focus(b.dataset.returnGraph);}});
    document.querySelector('#aboutDialog .dialog-body').insertAdjacentHTML('beforeend','<p>Os vínculos usados na exploração são os do catálogo sintético; registros antigos e atuais não são reconciliados por essa navegação. “De que depende?” segue recursos usados e origens dos dados. “Quem depende dele?” percorre o sentido inverso. Estrutura e identidade não autorizam acesso. Notas são locais e podem ser apagadas pelo navegador.</p>');
    addActions();refresh();decorateResults();initializeNavigation();
  }
  // Share view state and evidence identifiers; local notes and checks never do.
  let navigationReady=false,restoring=false,navigationTimer=null;
  const entryView=document.querySelector('base[data-entry-view]')?.dataset.entryView;
  const routeKeys=['view','change','open','focus','asset','scope','area','technical','mode','depth','expanded','rep','impact','owner','activity','search','sort','inventory','kind','inventoryArea','page','detail','detailKind','evidence','example','version','compare','sim'];
  function routeURL(){
    const url=new URL(location.href),s=EGGraph.snapshot();
    for(const key of routeKeys)url.searchParams.delete('eg_'+key);
    const values={view,change:$('changeSelect').value,
      open:result.change.id!==$('changeSelect').value?result.change.id:'',
      focus:s.root!==result.change.target?s.root:'',asset:s.selected!==s.root?s.selected:'',
      scope:$('graphScope').value!=='context'?$('graphScope').value:'',area:$('graphDomain').value,
      technical:$('graphTechnical').checked?'1':data.provenance?.review?'0':'',mode:s.custom?.mode||'',
      depth:[2,4].includes(s.custom?.maxDepth)?String(s.custom.maxDepth):'',expanded:s.expanded.join(','),rep:list?'list':'graph',
      impact:impactFilter,owner:$('ownerFilter').value,activity:$('activityFilter').value,
      search:$('search').value,sort:ascending===null?'':ascending?'asc':'desc',
      inventory:$('inventorySearch').value,kind:$('kindFilter').value,inventoryArea:$('domainFilter').value,
      page:inventoryPage?String(inventoryPage):'',
      example:window.EGConsumerDemo?.sharedSelection()||'',version:s.caseVersion||'',compare:s.comparison?'1':'',sim:s.simulation?'1':'',
      detail:$('detailDialog').open?detailContext?.id||'':'',detailKind:$('detailDialog').open?detailContext?.kind||'':'',evidence:$('detailDialog').open?detailContext?.evidence||'':''};
    for(const [key,value] of Object.entries(values))if(value!=='')url.searchParams.set('eg_'+key,value);
    return url;
  }
  // Keep the public entry URL short while comparing the full, normalized view state.
  let lastRoute='', lastPanel='', traversing=false;
  const webHistory=location.protocol==='http:'||location.protocol==='https:';
  function panelState(){
    return [window.EGContractCase?.navigationState?.(),$('aboutDialog').open?'about':''].filter(Boolean).join(',');
  }
  function restorePanels(state){
    const panels=state.split(',');
    window.EGContractCase?.restoreNavigation?.(panels.filter(name=>name!=='about').join(','));
    const about=$('aboutDialog');
    if(about.open&&!panels.includes('about'))about.close();
    if(!about.open&&panels.includes('about'))about.showModal();
  }
  function previousAppPage(){
    const nav=window.navigation;
    const previous=nav?.entries?.()[nav.currentEntry?.index-1];
    if(nav?.currentEntry)return Boolean(previous?.url&&new URL(previous.url).origin===location.origin);
    return history.length>1&&Boolean(document.referrer)&&new URL(document.referrer).origin===location.origin;
  }
  function updateParentLink(){
    const link=$('workspaceHome');
    if(!link)return;
    if(view==='governance'){
      const aurora=document.querySelector('[data-case-link="aurora"]');
      if(aurora)link.href=aurora.href;
      return;
    }
    const target=routeURL();
    target.hash='';
    for(const key of ['detail','detailKind','evidence','example'])target.searchParams.delete('eg_'+key);
    target.searchParams.set('eg_view','lineage');
    link.href=target.href;
  }
  function recordRoute(replace=false){
    if(!navigationReady||restoring||traversing||!webHistory)return;
    const url=routeURL(), panel=panelState();
    if(url.href===lastRoute&&panel===lastPanel)return;
    const previous=history.state?.egWorkspace||{};
    const nextDetail=url.searchParams.get('eg_detail');
    const hadDetail=lastRoute&&new URL(lastRoute).searchParams.has('eg_detail');
    // An externally shared record has no workspace underneath it in this tab.
    // Keep edits to that record in its own entry so closing it can cleanly reveal the view.
    if(entryView&&nextDetail&&hadDetail&&!previous.detailSteps)replace=true;
    const state=replace?{...previous}:{
      canReturn:true, parentRoute:lastRoute, parentPanel:lastPanel,
      detailSteps:0
    };
    if(!replace&&nextDetail)state.detailSteps=hadDetail?(previous.detailSteps||0)+1:1;
    state.panel=panel;
    // Local-only panels can change without expanding a clean URL or altering a shared link.
    const address=url.href===lastRoute?location.href:url.href;
    history[replace?'replaceState':'pushState']({...history.state,egWorkspace:state},'',address);
    lastRoute=url.href;lastPanel=panel;
    updateParentLink();
  }
  function returnSteps(steps){
    if(traversing)return;
    clearTimeout(navigationTimer);
    traversing=true;
    history.go(-steps);
  }
  function followParent(replace=false){
    const link=$('workspaceHome'),target=new URL(link.href);
    if(!webHistory||target.pathname!==location.pathname){
      location[replace?'replace':'assign'](target.href);
      return;
    }
    // Use the live map (including filters and version) and keep the crumb a real link.
    if($('detailDialog').open)$('detailDialog').close();
    window.EGConsumerDemo?.restore('');
    setView('lineage');
    clearTimeout(navigationTimer);recordRoute(replace);
    const main=$('main');main.focus({preventScroll:true});main.scrollIntoView({block:'start'});
  }
  function workspaceBack(){
    if(traversing)return;
    clearTimeout(navigationTimer);
    recordRoute();
    if(webHistory&&history.state?.egWorkspace?.canReturn){returnSteps(1);return;}
    if($('detailDialog').open){
      $('detailDialog').close();detailContext=null;recordRoute(true);return;
    }
    if(view==='analysis'&&window.EGConsumerDemo?.sharedSelection?.()){
      window.EGConsumerDemo.restore('');recordRoute(true);
      const title=$('analysisView').querySelector('h1');
      title.tabIndex=-1;title.focus();return;
    }
    if(view==='analysis'||view==='inventory'){followParent(true);return;}
    const home=document.querySelector('.brand-home');
    if(home)location.assign(home.href);
  }
  function scheduleRoute(replace=false){
    if(!navigationReady||restoring)return;
    clearTimeout(navigationTimer);navigationTimer=setTimeout(()=>recordRoute(replace),0);
  }
  function readRoute(){
    const p=new URL(location.href).searchParams,get=key=>(p.get('eg_'+key)||'').slice(0,12000);
    if(entryView&&entryView!=='lineage'&&!p.has('eg_view'))p.set('eg_view',entryView);
    const choice=(key,allowed,fallback)=>allowed.includes(get(key))?get(key):fallback;
    const changes=data.results.map(r=>r.change.id),change=choice('change',changes,changes[0]);
    const open=choice('open',changes,change),opened=data.results.find(r=>r.change.id===open);
    const exists=id=>Object.hasOwn(assets,id),root=exists(get('focus'))?get('focus'):opened.change.target;
    const modes=Object.keys(captions),mode=choice('mode',modes,'');
    const domain=key=>choice(key,data.domains.map(d=>d.id),'');
    const detailKind=choice('detailKind',['asset','consumer','relation'],''),detailId=get('detail');
    const row=detailKind==='consumer'&&change===open?opened.consumers.find(r=>r.consumer===detailId):null;
    const detail=detailKind==='asset'&&exists(detailId)||row||detailKind==='relation'&&Object.hasOwn(relations,detailId)?{kind:detailKind,id:detailId,evidence:''}:null;
    if(detail){const allowed=detail.kind==='relation'?relations[detail.id].evidence_ids:row?.evidence_ids||assets[detail.id]?.evidence_ids||[];if(allowed.includes(get('evidence')))detail.evidence=get('evidence');}
    const review=data.provenance?.review;
    // Older links identify a field or evidence record without specifying its version.
    const detailAsset=detail?.kind==='relation'?relations[detail.id].target:detail?.id;
    const contextualVersion=EGGraph.caseAssetVersion(assets[get('asset')])||EGGraph.caseAssetVersion(assets[get('focus')])||EGGraph.caseAssetVersion(assets[detailAsset]);
    const version=choice('version',review?.versions.map(item=>item.tag)||[],contextualVersion||review?.versions.at(-1)?.tag||'');
    return {view:choice('view',['lineage','analysis','inventory'],'lineage'),change,open,
      root,selected:exists(get('asset'))?get('asset'):root,
      caseVersion:version,comparison:get('compare')==='1',
      simulation:get('sim')==='1'&&Boolean(data.provenance?.consumer_demo),
      mode,depth:Number(choice('depth',['1','2','4'],'1')),
      scope:mode?'investigation':choice('scope',['context','impact','all'],review||(!p.has('eg_view')&&data.provenance?.kind==='public_contract_case')?'all':p.has('eg_view')?'context':'impact'),domain:domain('area'),
      technical:get('technical')==='1'||(!p.has('eg_technical')&&(Boolean(review)||(!p.has('eg_view')&&data.provenance?.kind==='public_contract_case'))),expanded:[...new Set(get('expanded').split(',').filter(exists))],example:get('example'),
      list:choice('rep',['list','graph'],!review&&window.matchMedia?.('(max-width: 780px)').matches?'list':'graph')==='list',detail,impact:choice('impact',Object.keys(IMPACT),''),
      owner:choice('owner',[...new Set(opened.consumers.map(r=>r.owner))],''),
      activity:choice('activity',Object.keys(ACTIVITY),''),search:get('search').slice(0,160),
      ascending:get('sort')==='asc'?true:get('sort')==='desc'?false:null,
      inventory:get('inventory').slice(0,160),kind:choice('kind',[...new Set(data.assets.map(a=>a.kind))],''),
      inventoryArea:domain('inventoryArea'),page:Math.max(0,Math.min(Math.ceil(data.assets.length/15)-1,Number.parseInt(get('page'),10)||0))};
  }
  function restoreRoute(){
    clearTimeout(navigationTimer);const s=readRoute();restoring=true;
    try{
      dismissNotice();detailContext=null;
      if($('detailDialog').open)$('detailDialog').close();
      $('changeSelect').value=s.open;meta();openAnalysis();
      $('search').value=s.search;$('ownerFilter').value=s.owner;$('activityFilter').value=s.activity;
      impactFilter=s.impact;ascending=s.ascending;renderConsumers();
      if(s.change!==s.open){$('changeSelect').value=s.change;meta();$('analysisResult').hidden=true;$('notAnalyzed').hidden=false;analysisStatus(true);}
      $('inventorySearch').value=s.inventory;$('kindFilter').value=s.kind;$('domainFilter').value=s.inventoryArea;inventoryPage=s.page;
      $('investigationDepth').value=String(s.depth);setView('lineage');EGGraph.restore(s);showRepresentation(s.list);setView(s.view);
      window.EGConsumerDemo?.restore(s.example);
      if(s.detail){
        if(s.detail.kind==='relation')EGGraph.openEdge(s.detail.id);else openDetails(s.detail.id,s.detail.kind==='asset');
        const ev=Array.from($('detailBody').querySelectorAll('[data-evidence-id]')).find(el=>el.dataset.evidenceId===s.detail.evidence);
        if(ev){detailContext.evidence=s.detail.evidence;ev.open=true;ev.querySelector('summary').focus();ev.scrollIntoView?.({block:'nearest'});}
      }
      restorePanels(history.state?.egWorkspace?.panel||'');
    }finally{
      restoring=false;traversing=false;
      lastRoute=routeURL().href;lastPanel=panelState();
      updateParentLink();
    }
  }
  function initializeNavigation(){
    if(navigationReady)return;
    navigationReady=true;restoreRoute();
    if(webHistory){
      const state=history.state?.egWorkspace||{canReturn:previousAppPage(),panel:lastPanel};
      history.replaceState({...history.state,egWorkspace:state},'',entryView?location.href:lastRoute);
    }
    if(entryView){
      for(const link of document.querySelectorAll('[data-demo-entry]'))link.href=link.dataset.demoEntry;
      document.querySelector('.skip').addEventListener('click',event=>{
        event.preventDefault();
        $('main').focus({preventScroll:true});
        $('main').scrollIntoView();
      });
    }
    for(const event of ['view','analysis','graphpaint','graphselect','filtered','representation','detail','caseversion'])document.addEventListener('eg:'+event,()=>scheduleRoute());
    // Record a selected example before an immediate copy or reload can lose it.
    document.addEventListener('eg:example',()=>{clearTimeout(navigationTimer);recordRoute();});
    document.addEventListener('change',e=>{if(['changeSelect','inventorySearch','kindFilter','domainFilter'].includes(e.target.id))scheduleRoute();});
    document.addEventListener('input',e=>{if(['search','inventorySearch'].includes(e.target.id))scheduleRoute(true);});
    document.addEventListener('click',e=>{if(e.target.closest('#prevPage,#nextPage'))scheduleRoute();});
    window.addEventListener('popstate',restoreRoute);
    window.addEventListener('pageshow',()=>{traversing=false;});
    const backButton=$('workspaceBack');
    if(backButton){
      backButton.addEventListener('click',workspaceBack);
      backButton.disabled=false;
    }
    $('workspaceHome')?.addEventListener('click',event=>{
      if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();followParent();
    });
    const recordPanel=()=>{clearTimeout(navigationTimer);recordRoute();};
    const dismissPanel=()=>{
      if(restoring||traversing||!webHistory)return;
      const recorded=history.state?.egWorkspace;
      if(recorded?.parentRoute===routeURL().href&&recorded.parentPanel===panelState())returnSteps(1);
      else recordPanel();
    };
    document.addEventListener('eg:casepanel',recordPanel);
    document.addEventListener('eg:casepanelreplace',()=>{
      clearTimeout(navigationTimer);
      // A disclosure belongs to its current view. A pending transition to a new view needs its own entry.
      recordRoute(routeURL().href===lastRoute);
    });
    document.addEventListener('eg:paneldismissed',dismissPanel);
    $('aboutBtn').addEventListener('click',recordPanel);
    $('closeAbout').addEventListener('click',dismissPanel);
    $('aboutDialog').addEventListener('cancel',event=>{
      event.preventDefault();$('aboutDialog').close();dismissPanel();
    });
    // Commit dismissal before an immediate reload can restore the previous dialog URL.
    const dismissDetailRoute=()=>{if(restoring||traversing)return;detailContext=null;recordRoute();};
    const explicitDismiss=()=>{
      const steps=history.state?.egWorkspace?.detailSteps;
      if(webHistory&&steps>0){returnSteps(steps);return;}
      if(entryView){detailContext=null;recordRoute(true);return;}
      dismissDetailRoute();
    };
    $('closeDetail').addEventListener('click',explicitDismiss);
    $('detailDialog').addEventListener('cancel',explicitDismiss);
    $('detailDialog').addEventListener('close',()=>{if(!$('detailDialog').open)dismissDetailRoute();});
    $('detailBody').addEventListener('toggle',e=>{
      if(!detailContext||!e.target.matches('[data-evidence-id]'))return;
      if(e.target.open)detailContext.evidence=e.target.dataset.evidenceId;
      else if(detailContext.evidence===e.target.dataset.evidenceId)detailContext.evidence='';
      scheduleRoute();
    },true);
    for(const id of ['copyContextLink','copyDetailLink'])$(id).disabled=!['http:','https:'].includes(location.protocol);
    const copyLink=async()=>{
      let message;
      try{await navigator.clipboard.writeText(routeURL().href);message=$('detailDialog').open?'Link copiado. Reabre este detalhe e a evidência selecionada. Notas continuam locais.':'Link copiado. Ele reabre esta vista, a seleção e os filtros. Notas continuam locais.';}
      catch{
        clearTimeout(navigationTimer);recordRoute(true);
        if(webHistory)history.replaceState(history.state,'',routeURL().href);
        message='Copie o endereço na barra do navegador. Notas continuam locais.';
      }
      if($('detailDialog').open)$('detailShareStatus').textContent=message;else notify(message);
    };
    $('copyContextLink').addEventListener('click',copyLink);$('copyDetailLink').addEventListener('click',copyLink);
    window.EGNavigation={url:()=>routeURL().href};
  }
  document.addEventListener('eg:ready',initializeInvestigation);
  document.addEventListener('eg:graphinspect',addActions);
  document.addEventListener('eg:graphpaint',refresh);
  document.addEventListener('eg:graphselect',()=>{if(ready)markSelected();});
  document.addEventListener('eg:filtered',decorateResults);
  window.EGInvestigation={report:contextReport,showGraph:()=>showRepresentation(false)};
  if(window.EG_READY)initializeInvestigation();
})();
