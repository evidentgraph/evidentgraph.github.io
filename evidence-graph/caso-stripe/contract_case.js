'use strict';
// Presentation and review for the published contract case.
(() => {
  const isCase=()=>data?.provenance?.kind==='public_contract_case';
  const facts=()=>data.provenance.facts;
  const hasInvoiceGuide=()=>isCase()&&Boolean(data.provenance.consumer_demo);
  const assetExplanations={
    'response-before':'A Stripe descrevia a referência da assinatura diretamente nos dados da fatura.',
    'response-after':'A Stripe passou a indicar a referência da assinatura nos detalhes de origem da fatura, quando ela veio de uma assinatura.',
    'field-before':'Este campo informa qual assinatura gerou a fatura. Na versão anterior ele vinha diretamente na resposta.',
    'field-after':'Este é o caminho indicado pela Stripe para encontrar a referência quando a fatura veio de uma assinatura.',
    'demo-legacy':'Este código de exemplo procura a assinatura onde ela aparecia no contrato anterior.',
    'demo-migrated':'Este código de exemplo procura a assinatura nos detalhes de origem da versão nova.'
  };
  function assetExplanation(asset){
    const path=asset.kind==='column'?'<p class="case-field-name"><strong>Caminho no contrato</strong> <code>'+esc(asset.name)+'</code></p>':'';
    return '<p>'+esc(assetExplanations[asset.id])+'</p>'+path;
  }
  function showInvoiceEvidence(asset,refs){
    const simulated=asset.material_kind==='simulated_consumer';
    $('detailKind').textContent=EGGraph.kindLabel(asset);
    const provenance=simulated?'Os resultados foram registrados com faturas fictícias.':'O arquivo público descreve os campos disponíveis nesta versão da API.';
    const destination=simulated?'consumerDemoTitle':'contractComparisonTitle';
    const compare=simulated?'Ver resultados do exemplo':'Ver comparação dos contratos';
    const source=simulated?'Teste com faturas fictícias':'Documentação pública';
    $('detailBody').innerHTML=`
      <section class="case-evidence-intro" aria-label="O que este item mostra">
        <h3>O que este item mostra</h3>
        ${assetExplanation(asset)}
        <p>${esc(provenance)}</p>
      </section>
      <div class="case-evidence-links">
        <button class="secondary" data-case-return="${destination}">${compare}</button>
        <button class="text-btn" data-map="${esc(asset.id)}">Localizar no grafo</button>
      </div>
      <h3>${source}</h3>
      ${simulated?'':`<p>Versão ${esc(asset.version)}</p>`}
      ${refs.map(ref=>`<details class="ev" data-evidence-id="${esc(ref.id)}">
        <summary>${simulated?'Ver registro técnico do teste':'Ver registro técnico do contrato'}</summary>
        <pre>${esc(JSON.stringify(ref,null,2))}</pre>
      </details>`).join('')}
      ${simulated||!refs[0]?.reference?'':`<p><a href="${esc(refs[0].reference)}" target="_blank" rel="noopener noreferrer">Abrir contrato publicado pela Stripe ↗</a></p>`}`;
  }
  function caseReport(){
    const f=facts(),snapshot=EGGraph.snapshot();
    const lines=['# EvidentGraph — '+f.title,'','Caso público documental. Não é execução de clientes nem aprovação de publicação.','',
      `Operação: ${f.method} ${f.endpoint}; resposta ${f.response_status}.`,
      `Versões: ${f.sources[0].version} → ${f.sources[1].version}.`,
      `Campo: ${f.field.join('.')}. Declarado antes; não declarado depois neste objeto.`,
      `Obrigatório no contrato anterior: ${f.previous.required?'sim':'não'}.`,
      'Consumidores e responsáveis por integrações: UNKNOWN. Execução: NOT_VERIFIED.',
      'A ausência de consumidores no material não significa ausência de uso.','',
      '## Orientação documental',f.migration_note,
      `Caminho indicado: ${f.replacement_field.join('.')||'não informado'}. Sua presença foi conferida; equivalência não foi inferida.`,
      `Documentação: ${f.documentation_url}`,'','## Fontes'];
    for(const source of f.sources)lines.push(`- ${source.id}: ${source.url}`,`  Versão ${source.version}; SHA-256 ${source.sha256}; cópia local ${source.file}.`);
    lines.push('','## Recorte visível');
    if(snapshot.caseVersion)lines.push('Versão exibida no mapa: '+snapshot.caseVersion+'.');
    lines.push(`Ativos: ${snapshot.ids.length}. Relações: ${snapshot.edgeIds.length}.`);
    for(const id of snapshot.edgeIds){const r=relations[id];lines.push(`- ${r.source} — ${r.kind} → ${r.target}; fontes: ${r.evidence_ids.join(', ')}.`);}
    lines.push('','## O que falta para avaliar impacto','Identificar sistemas reais que usam a resposta, a versão de API adotada e o uso do campo; obter um teste pertinente e o responsável.','As relações CONTAINS descrevem a estrutura de cada contrato, sem chamadas ou conexões operacionais entre versões.','Conferência documental limitada à presença do campo selecionado em JSON OpenAPI autocontido. Não executa oasdiff ou chamadas HTTP à API.');
    if(data.provenance.consumer_demo&&window.EGConsumerDemo)lines.push('',EGConsumerDemo.report());
    else lines.push('Nenhum código de consumidor foi executado neste espaço documental.');
    return lines.join('\n')+'\n';
  }
  const originalDetails=openDetails;
  openDetails=function(id,inventory=false){
    originalDetails(id,inventory);
    if(!isCase()||!assets[id]||!$('detailDialog').open)return;
    const asset=assets[id];
    const refs=(asset.evidence_ids||[]).map(key=>evidences[key]).filter(Boolean);
    if(hasInvoiceGuide()&&Object.hasOwn(assetExplanations,id)){
      showInvoiceEvidence(asset,refs);
      return;
    }
    const simulated=asset.material_kind==='simulated_consumer';
    const heading=Array.from($('detailBody').querySelectorAll('h3')).find(h=>h.textContent==='Análises disponíveis');
    if(heading){
      heading.textContent='Nesta comparação';
      const destination=simulated?'consumerDemoTitle':'contractComparisonTitle';
      const label=simulated?'Voltar ao exemplo':'Voltar aos contratos';
      heading.nextElementSibling.innerHTML=`<button class="secondary" data-case-return="${destination}">${label} · ${esc(result.change.id)}</button>`;
    }
    $('detailBody').insertAdjacentHTML('beforeend',simulated?'<h3>Execução do exemplo simulado</h3><p>Código próprio executado localmente em recortes fictícios. Não identifica uso real da Stripe.</p>'+refs.map(evidenceMarkup).join(''):'<h3>Contrato e origem</h3><p>O registro descreve o contrato nesta versão. Não comprova consumo ou execução.</p>'+refs.map(evidenceMarkup).join(''));
  };
  const originalReport=report;
  report=()=>isCase()?caseReport():originalReport();
  function renderCaseInspector(){
    if(!isCase())return;
    const asset=assets[EGGraph.snapshot().selected];
    if(hasInvoiceGuide()&&asset&&Object.hasOwn(assetExplanations,asset.id)){
      const panel=$('graphInspector');
      if(panel.querySelector('.case-asset-description'))return;
      panel.querySelector('.inspector-overline').textContent='ITEM SELECIONADO';
      panel.querySelector('.inspector-type').textContent=EGGraph.kindLabel(asset);
      panel.querySelector('.inspector-meta').hidden=true;
      const content=document.createElement('div');
      content.className='case-asset-description';
      content.innerHTML=assetExplanation(asset);
      const actions=panel.querySelector('.inspector-actions');
      const impact=panel.querySelector('.inspector-impact');
      if(impact)impact.replaceWith(content);
      else actions.before(content);
      actions.querySelector('[data-inspect]').textContent=asset.material_kind==='simulated_consumer'?'Ver teste do código':'Ver fonte do contrato';
      return;
    }
    const explanation=document.querySelector('.inspector-impact p');
    if(explanation)explanation.textContent='Consumidores desconhecidos. Consulte o contrato e a orientação documental antes de investigar uma integração.';
  }
  function openReview(headingId){
    if($('detailDialog').open)$('detailDialog').close();
    if($('analysisView').hidden)setView('analysis');
    const heading=$(headingId);
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start',behavior:'auto'});
  }
  function updateCaseNotice(){
    if(isCase()&&!hasInvoiceGuide())$('contractCaseNotice').hidden=!$('analysisView').hidden;
  }
  function versionLabel(version){
    const match=/^(\d{4})-(\d{2})-(\d{2})\.(.+)$/.exec(version);
    if(!match)return version;
    const [,year,month,day,name]=match;
    return day+'/'+month+'/'+year+' · '+name[0].toUpperCase()+name.slice(1);
  }
  function renderVersionComparison(controls,workspace){
    const versions=facts().sources.map(source=>source.version);
    controls.insertAdjacentHTML('beforeend',`
      <div class="case-version-picker">
        <label for="caseVersion">Versões no mapa</label>
        <select id="caseVersion">
          <option value="">Comparar as duas versões</option>
          ${versions.map(version=>`<option value="${esc(version)}">${esc(versionLabel(version))}</option>`).join('')}
        </select>
      </div>`);
    const select=$('caseVersion');
    select.addEventListener('change',()=>EGGraph.setCaseVersion(select.value));

    const failure=data.provenance.consumer_demo.runs.find(run=>
      run.case_id==='subscription-id'&&run.stage==='after'&&run.implementation==='legacy'&&
      run.expected?.status==='LINKED'&&run.actual?.status==='NO_SUBSCRIPTION'&&!run.matches_expectation&&!run.exception);
    const canvas=workspace.querySelector('.graph-canvas-head');
    if(failure){
      canvas.insertAdjacentHTML('afterend',`
        <div id="caseMapFailure" class="case-map-failure" hidden>
          <span class="case-failure-icon" aria-hidden="true">×</span>
          <p><strong>Quebra no teste com ${esc(versionLabel(versions[1]))}</strong>
          O código antigo mostrou “Sem assinatura” para uma fatura fictícia vinculada a uma assinatura.</p>
          <button type="button" id="caseMapFailureLink" class="text-btn">Ver teste da quebra</button>
        </div>`);
      $('caseMapFailureLink').addEventListener('click',()=>openSimulationResult(failure.case_id));
    }
    const update=()=>{
      const snapshot=EGGraph.snapshot();
      select.value=snapshot.caseVersion||'';
      $('graphReset').textContent=snapshot.caseVersion?'Focar contrato desta versão':'Focar contrato anterior';
      $('caseSimulationMode').hidden=!snapshot.simulation;
      if(failure)$('caseMapFailure').hidden=!snapshot.simulation||!snapshot.ids.includes('response-after');
    };
    document.addEventListener('eg:graphpaint',update);
    update();
  }
  function openSimulationResult(example=window.EGConsumerDemo.selection()){
    if($('analysisView').hidden)setView('analysis');
    window.EGConsumerDemo.restore(example);
    emit('example');
    openReview('consumerDemoTitle');
  }
  function reviewStatus(f){
    const needsValidation=f.consumer_coverage==='UNKNOWN'||f.consumer_runtime_result==='NOT_VERIFIED';
    return {
      change:f.previous.present&&!f.current.present?'Campo removido da resposta':'Alteração no contrato',
      impact:needsValidation?'Impacto a verificar':'Consultar evidências',
      label:needsValidation?'Validação pendente':'Validação a revisar'
    };
  }
  function caseOperation(f){
    return `<code>${esc(f.method)} ${esc(f.endpoint)}</code> <span>HTTP ${esc(f.response_status)}</span>`;
  }
  function renderCaseActions(f){
    const dates=f.sources.map(source=>versionLabel(source.version));
    const checklist=[
      `Identifique quais integrações usam o campo ${f.field.join('.')} nessa operação.`,
      'Registre qual comportamento de negócio precisa ser preservado e selecione uma entrada representativa.',
      `Execute a mesma verificação em uma integração autorizada com as versões ${dates[0]} e ${dates[1]}.`,
      'Anexe os resultados à revisão e registre a decisão com a equipe responsável.'
    ];
    const checklistText=[f.title,`${f.method} ${f.endpoint} · HTTP ${f.response_status}`,'',
      ...checklist.map((step,index)=>`${index+1}. ${step}`)].join('\n');
    document.querySelector('.workspace-tools').insertAdjacentHTML('beforeend',
      '<button type="button" id="openCaseGuide" class="text-btn" aria-haspopup="dialog">Guia da demonstração</button>');
    document.querySelector('#aboutDialog').after(document.createRange().createContextualFragment(`
      <dialog id="caseValidationDialog" class="case-action-dialog" aria-labelledby="caseValidationTitle">
        <div class="dialog-head"><h2 id="caseValidationTitle">Preparar validação</h2><button type="button" data-case-close class="close-btn" aria-label="Fechar" autofocus>×</button></div>
        <div class="dialog-body">
          <p class="case-operation">${caseOperation(f)}</p>
          <ol class="case-checklist">${checklist.map(step=>'<li>'+esc(step)+'</li>').join('')}</ol>
          <div class="case-evidence-links">
            <button type="button" id="copyCaseChecklist" class="primary">Copiar checklist</button>
            <button type="button" id="openCaseContract" class="secondary">Conferir contratos</button>
          </div>
          <p id="caseClipboardStatus" role="status"></p>
          <label id="caseClipboardFallback" hidden>Checklist para copiar <textarea rows="6" readonly></textarea></label>
        </div>
      </dialog>
      <dialog id="caseDemoDialog" class="case-action-dialog" aria-labelledby="caseDemoTitle">
        <div class="dialog-head"><h2 id="caseDemoTitle">Guia da demonstração</h2><button type="button" data-case-close class="close-btn" aria-label="Fechar" autofocus>×</button></div>
        <div class="dialog-body">
          <h3>Por que a fatura apareceu sem assinatura?</h3>
          <p>A Stripe mudou o lugar onde informa qual assinatura (plano recorrente) gerou a fatura. No teste com fatura fictícia, o código antigo buscou no lugar anterior e devolveu “Sem assinatura”.</p>
          <p>O mapa começa pelos contratos públicos. Na simulação, ele reúne também os dois códigos de exemplo. As setas tracejadas ligam o contrato ao campo descrito. As contínuas ligam o código ao campo que ele procura.</p>
          <div class="case-evidence-links">
            <button type="button" id="showCaseSimulation" class="primary">Ver simulação no mapa</button>
            <button type="button" id="openCaseDemoRuns" class="secondary">Ver resultados simulados</button>
          </div>
        </div>
      </dialog>`));
    for(const id of ['caseValidationDialog','caseDemoDialog']){
      const dialog=$(id);
      dialog.querySelector('[data-case-close]').addEventListener('click',()=>dialog.close());
    }
    $('openCaseGuide').addEventListener('click',()=>$('caseDemoDialog').showModal());
    $('main').addEventListener('click',event=>{
      if(event.target.closest('[data-case-validation]'))$('caseValidationDialog').showModal();
    });
    $('copyCaseChecklist').addEventListener('click',async()=>{
      try{
        await navigator.clipboard.writeText(checklistText);
        $('caseClipboardStatus').textContent='Checklist copiado.';
      }catch{
        const fallback=$('caseClipboardFallback');
        fallback.hidden=false;
        const text=fallback.querySelector('textarea');
        text.value=checklistText;text.focus();text.select();
        $('caseClipboardStatus').textContent='O checklist está selecionado para copiar.';
      }
    });
    $('openCaseContract').addEventListener('click',()=>{
      $('caseValidationDialog').close();
      openReview('contractComparisonTitle');
    });
    $('showCaseSimulation').addEventListener('click',()=>{
      $('caseDemoDialog').close();
      setView('lineage');
      EGGraph.setSimulation(true);
      const heading=$('caseMapTitle');
      heading.tabIndex=-1;heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start'});
    });
    $('openCaseDemoRuns').addEventListener('click',()=>{
      $('caseDemoDialog').close();
      openSimulationResult();
    });
  }
  function renderMapWorkspace(f){
    document.body.classList.add('case-explained');
    const map=$('lineageView');
    const heading=map.querySelector('.page-head');
    const status=reviewStatus(f);
    const title=document.createElement('h2');
    title.id='caseMapTitle';
    title.textContent=heading.querySelector('h1').textContent;
    heading.querySelector('h1').replaceWith(title);
    heading.querySelector('.eyebrow').hidden=true;
    heading.querySelector('p').hidden=true;
    heading.querySelector('.catalog-totals').hidden=true;
    heading.insertAdjacentHTML('beforebegin',`
      <section id="stripeReviewHeader" class="case-review-header" aria-label="Revisão da mudança">
        <div class="case-review-title">
          <div><p class="case-operation">${caseOperation(f)}</p><h1>${esc(f.title)}</h1></div>
          <span class="case-review-state">${esc(status.label)}</span>
        </div>
        <dl class="case-review-facts">
          <div><dt>Contrato</dt><dd>${esc(status.change)} <code>${esc(f.field.join('.'))}</code></dd></div>
          <div><dt>Integrações</dt><dd>${esc(status.impact)}${f.consumer_coverage==='UNKNOWN'?'<small>Consumidores ainda não identificados</small>':''}</dd></div>
        </dl>
        <div class="case-review-actions">
          <button type="button" class="primary" data-case-validation aria-haspopup="dialog">Preparar validação</button>
          <button type="button" id="reviewPublicCase" class="secondary">Ver evidências</button>
        </div>
      </section>`);
    const controls=map.querySelector('.graph-context-bar');
    controls.querySelector('label').hidden=true;
    $('graphReview').hidden=true;
    const workspace=map.querySelector('.graph-workspace');
    workspace.querySelector('.graph-canvas-head').insertAdjacentHTML('afterend',`
      <div id="caseSimulationMode" class="case-simulation-bar" hidden>
        <strong>Simulação · Faturas fictícias</strong>
        <button type="button" id="hideCaseSimulation" class="text-btn">Ocultar simulação</button>
      </div>`);
    $('hideCaseSimulation').addEventListener('click',()=>{
      EGGraph.setSimulation(false);
      $('openCaseGuide').focus();
    });
    renderVersionComparison(controls,workspace);
    renderCaseActions(f);
    const tools=document.createElement('details');
    tools.className='case-map-tools';
    tools.innerHTML='<summary>Filtros e exportação do mapa</summary>';
    tools.append(map.querySelector('.graph-toolbar'), map.querySelector('.investigation-context'));
    workspace.after(tools);
    const assistant=map.querySelector('[data-assistant-mount="stripe"]');
    if(assistant)tools.after(assistant);
    const listHeaders=$('graphListPanel').querySelectorAll('th');
    listHeaders[0].textContent='Item';
    listHeaders[2].textContent='Fonte';
  }
  function renderOverview(f){
    const analysis=$('analysisView');
    const heading=analysis.querySelector('.page-head');
    heading.querySelector('h1').textContent=f.title;
    heading.querySelector('p').hidden=true;
    heading.querySelector('.eyebrow').hidden=true;
    analysis.querySelector('.change-card').hidden=true;
    const overview=$('conclusionTitle').closest('.conclusion');
    overview.classList.add('case-overview');
    $('conclusionText').hidden=true;
    $('scopeNote').hidden=true;
    overview.querySelector('.conclusion-mark').hidden=true;
    $('scopeNote').insertAdjacentHTML('afterend',`
      <dl class="case-findings">
        <div><dt>Contrato público</dt><dd>O contrato de <code>${esc(f.method)} ${esc(f.endpoint)}</code> deixou de declarar <code>${esc(f.field.join('.'))}</code> no objeto da resposta JSON ${esc(f.response_status)}.</dd></div>
        <div><dt>Impacto real</dt><dd>Desconhecido. Falta verificar quais integrações usam o campo.</dd></div>
        <div><dt>Próxima verificação</dt><dd>Teste a mesma expectativa nas duas versões da API com uma integração autorizada que use o campo.</dd></div>
      </dl>
      <div class="case-evidence-links">
        <button class="secondary" data-case-section="contractComparisonTitle">Comparar contratos</button>
        <button id="caseSimulationLink" class="secondary" data-case-section="consumerDemoTitle" hidden>Ver resultados simulados</button>
        ${hasInvoiceGuide()?'<button type="button" class="secondary" data-case-validation aria-haspopup="dialog">Preparar validação</button>':''}
      </div>`);
    overview.querySelector('.case-evidence-links').addEventListener('click',e=>{
      const button=e.target.closest('[data-case-section]');
      if(!button)return;
      if(button.id==='caseSimulationLink')openSimulationResult();
      else openReview(button.dataset.caseSection);
    });
    const views=analysis.querySelector('.analysis-view-tabs');
    views.querySelector('.selected').hidden=true;
    $('analysisToGraph').textContent='Explorar no grafo';
    overview.after(views);
    const assistant=analysis.querySelector('[data-assistant-mount="stripe"]');
    if(assistant)overview.after(assistant);
    const reportHeading=analysis.querySelector('#analysisResult .section-heading');
    reportHeading.querySelector('h2').textContent='Relatório da revisão';
    $('summaryLine').hidden=true;
    analysis.querySelector('#analysisResult .bottom-note').hidden=true;
  }
  function renderCase(){
    if(!isCase())return;
    const f=facts();
    document.body.classList.add('contract-case');
    $('conclusionTitle').textContent=hasInvoiceGuide()?'Evidências da mudança':'Resumo da revisão';
    $('metrics').hidden=true;document.querySelector('#analysisResult .table-card').hidden=true;
    $('exportBtn').disabled=false;
    if(!$('contractComparison')){
      renderOverview(f);
      const section=document.createElement('section');section.id='contractComparison';section.className='contract-comparison';section.setAttribute('aria-label','Antes e depois do contrato');
      section.innerHTML=`<h2 id="contractComparisonTitle">Comparação dos contratos</h2><div class="contract-versions"><article><h3>Antes</h3><p>${esc(f.sources[0].version)}</p><code>${esc(f.field.join('.'))}</code><p>Campo declarado · ${f.previous.required?'obrigatório':'opcional'}</p><button class="secondary" data-contract-detail="response-before">Examinar contrato anterior</button></article><article><h3>Depois</h3><p>${esc(f.sources[1].version)}</p><code>${esc(f.replacement_field.join('.')||'Sem caminho alternativo informado')}</code><p>O campo original não está declarado no mesmo objeto.</p><button class="secondary" data-contract-detail="response-after">Examinar contrato posterior</button></article></div><p class="case-migration">${esc(f.migration_note)}</p><details><summary>Fontes e verificação dos arquivos</summary><p><a href="${esc(f.documentation_url)}" target="_blank" rel="noopener noreferrer">Orientação publicada pelo fornecedor ↗</a></p>${f.sources.map(s=>`<p><strong>${esc(s.version)}</strong> · <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Fonte original ↗</a> · <a href="${esc(s.file)}" download>Cópia preservada</a><br><small>SHA-256: <code>${esc(s.sha256)}</code></small></p>`).join('')}<p>A conferência verifica o campo selecionado nos contratos. Não executa a API nem determina automaticamente os consumidores.</p></details>`;
      document.querySelector('.analysis-view-tabs').after(section);
      section.addEventListener('click',e=>{const b=e.target.closest('[data-contract-detail]');if(b)openDetails(b.dataset.contractDetail,true);});
    }
  }
  document.addEventListener('eg:ready',()=>{
    const select=$('workspaceSource');
    if(select){
      select.value=isCase()?'case':'aurora';
      select.addEventListener('change',()=>{
        if(document.querySelector('base[data-entry-view]')){
          location.assign({case:'/stripe/',aurora:'/aurora/',governance:'/governanca/'}[select.value]);
          return;
        }
        if(select.value==='governance'){
          location.assign('../preview-m2/?eg_view=governance');
          return;
        }
        const url=new URL(location.href);
        for(const key of [...url.searchParams.keys()])if(key.startsWith('eg_'))url.searchParams.delete(key);
        url.searchParams.set('source',select.value);
        url.hash='';
        location.assign(url.href);
      });
    }
    for(const link of document.querySelectorAll('.sidebar-cases [data-case-link]')){
      const currentCase=isCase()?'stripe':'aurora';
      if(link.dataset.caseLink===currentCase)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    if(!isCase())return;
    const f=facts();
    $('contextName').textContent=hasInvoiceGuide()?'Stripe':'Caso público';
    document.querySelector('.company').innerHTML='Contratos de API<small>Caso público documentado</small>';
    document.querySelector('.side-foot .workspace-label').textContent='REVISÃO DOCUMENTAL';
    document.querySelector('.catalog-totals small').textContent='na estrutura deste caso';
    document.querySelector('.footer>span').textContent='EvidentGraph · caso público';
    $('datasetLabel').textContent='Fontes preservadas em '+date(f.captured_at);
    $('graphScope').querySelector('[value="all"]').textContent='Caso completo';
    $('graphTechnical').closest('label').lastChild.textContent=hasInvoiceGuide()?' Mostrar campos da resposta':' Campos e identidades';
    $('graphReset').textContent='Focar contrato anterior';
    $('graphReview').textContent='← Revisar esta mudança';
    if(hasInvoiceGuide())renderMapWorkspace(f);
    else $('contractCaseNotice').innerHTML=`<strong>${esc(f.title)}</strong><button id="reviewPublicCase" class="primary">Ver resumo da revisão</button>`;
    $('reviewPublicCase').addEventListener('click',()=>openReview('conclusionTitle'));
    $('detailBody').addEventListener('click',e=>{
      const button=e.target.closest('[data-case-return]');
      if(!button)return;
      if(button.dataset.caseReturn==='consumerDemoTitle'){
        $('detailDialog').close();
        detailContext=null;
        openSimulationResult();
      }else openReview(button.dataset.caseReturn);
    });
    $('analysisToGraph').addEventListener('click',()=>{$('graphScope').value='all';$('graphTechnical').checked=true;EGGraph.repaint();});
    document.querySelector('#aboutDialog .dialog-body').innerHTML='<p>Este espaço apresenta contratos públicos preservados e uma conferência local do campo selecionado. As relações do mapa representam campos documentados em cada versão, sem conectar as versões como fluxo operacional.</p><p>Nenhum consumidor foi identificado, nenhuma chamada à API foi executada e nenhum responsável de integração foi confirmado. UNKNOWN não significa ausência de risco.</p><p>O caminho alternativo foi indicado na descrição do caso e conferido no contrato posterior. Isso não comprova equivalência semântica ou sucesso de migração. Grupo Aurora permanece disponível como conjunto fictício separado.</p>';
    renderCase();renderCaseInspector();updateCaseNotice();
  });
  document.addEventListener('eg:analysis',renderCase);
  document.addEventListener('eg:view',updateCaseNotice);
  document.addEventListener('eg:graphinspect',renderCaseInspector);
  window.EGContractCase={report:caseReport};
})();
