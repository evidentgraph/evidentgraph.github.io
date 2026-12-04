'use strict';
// Presentation and review for the published contract case.
(() => {
  const isCase=()=>['public_contract_case','synthetic_contract_case'].includes(data?.provenance?.kind);
  const facts=()=>data.provenance.facts;
  const review=()=>data?.provenance?.review;
  const hasInvoiceGuide=()=>isCase()&&Boolean(data.provenance.consumer_demo);
  const assetExplanations={
    'response-before':'A Stripe descrevia a referência da assinatura diretamente nos dados da fatura.',
    'response-after':'A Stripe passou a indicar a referência da assinatura nos detalhes de origem da fatura, quando ela veio de uma assinatura.',
    'field-before':'Este campo informa qual assinatura gerou a fatura. Na versão anterior ele vinha diretamente na resposta.',
    'field-after':'Este é o caminho indicado pela Stripe para encontrar a referência quando a fatura veio de uma assinatura.',
    'demo-legacy':'Este código de exemplo procura a assinatura onde ela aparecia no contrato anterior.',
    'demo-migrated':'Este código de exemplo procura a assinatura nos detalhes de origem da versão nova.'
  };

  const contextualHelp={
    status:{
      title:'Resultado da simulação',
      text:'Uma execução diverge quando a saída obtida é diferente da esperada. A contagem inclui todos os cenários registrados para esta versão.',
      check:'Abra “Execuções registradas” para conferir os totais de cada implementação e a saída do cenário selecionado.'
    },
    contract:{
      title:'Mudança no contrato',
      text:'O contrato registra a estrutura da resposta para uma operação e versão da API.',
      check:'Compare os caminhos nos dois contratos e consulte a fonte da versão nova.'
    },
    impact:{
      title:'Impacto nas integrações',
      text:'A verificação em produção depende de uma execução de uma integração real que utilize o campo.',
      check:'Identifique uma integração que consulte o campo e confira o resultado esperado nas duas versões.'
    },
    versions:{
      title:'Versão do contrato',
      text:'O mapa mostra os campos documentados na versão selecionada. Uma integração pode usar outra versão.',
      check:'Marque “Comparar com a anterior” para destacar a alteração no mesmo mapa.'
    },
    map:{
      title:'Como ler o mapa',
      text:'A seta tracejada liga o contrato ao campo que ele declara. Ao exibir código de exemplo, a seta contínua indica o campo que esse código procura.',
      check:'Selecione um item para abrir a fonte. Use a lista para ler as mesmas conexões em tabela.'
    },
    evidence:{
      title:'O que sustenta a revisão',
      text:'Os contratos registram a mudança de estrutura. A verificação com uma integração real continua pendente.',
      check:'Compare as versões e use “Preparar validação” para conferir o mesmo comportamento nas duas.'
    },
    inventory:{
      title:'Itens do caso',
      text:'O inventário reúne os ativos registrados para a API escolhida.',
      check:'Busque pelo nome ou pelo caminho do campo e abra o item para conferir a versão e a fonte.'
    },
    assistant:{
      title:'O que o assistente consulta',
      text:'O assistente responde sobre as evidências do caso selecionado. A pergunta e os fatos desse recorte são enviados ao provedor configurado.',
      check:'Abra as fontes citadas na resposta e confira se sustentam a conclusão.'
    },
    test:{
      title:'Como interpretar o teste',
      text:'As execuções usam faturas fictícias. Uma execução pode terminar sem exceção e ainda devolver um resultado diferente do esperado.',
      check:'Compare o resultado obtido com a expectativa na versão correspondente. Abra a entrada para entender a diferença.'
    }
  };

  function helpButton(topic,label,reference=''){
    return `<button type="button" class="case-help-trigger" data-case-help="${esc(topic)}" data-case-ref="${esc(reference)}" aria-label="${esc(label)}" aria-controls="caseHelp" aria-expanded="false" aria-haspopup="dialog"><span aria-hidden="true">i</span></button>`;
  }

  function helpContent(topic,reference){
    if(topic==='failure'){
      const {label,example}=runSelection(caseRelease());
      const mismatches=example?.runs.filter(run=>!run.matches)||[];
      return {title:'Divergência no cenário “'+label+'”',
        text:mismatches.map(run=>run.name+' devolveu “'+run.actual+'”.').join(' '),
        check:'Abra “Ver execução” para conferir a entrada e o resultado esperado.'};
    }
    if(topic==='asset'){
      const asset=assets[reference];
      if(!asset)return null;
      const explanation=hasInvoiceGuide()?assetExplanations[reference]:null;
      return {
        title:EGGraph.label(asset),
        text:explanation||(asset.kind==='column'?'O contrato desta versão declara o campo no caminho indicado.':'Este registro identifica a operação e a versão da API.'),
        check:asset.material_kind==='simulated_consumer'?'Confira a entrada e o resultado registrado para esta versão.':'Confira a versão e o campo na fonte original.'
      };
    }
    if(topic==='comparison')return {
      title:'Como comparar os contratos',
      text:(review()&&caseRelease().changeNote)||facts().migration_note,
      check:'Abra a fonte de cada versão para conferir o caminho e o escopo da resposta.'
    };
    if(topic==='relationship'){
      const relation=relations[reference];
      if(!relation)return null;
      return {
        title:EGGraph.relationLabel(relation),
        text:relation.kind==='CONTAINS'?'A seta liga uma versão do contrato ao campo que ela descreve.':'A seta liga o código de exemplo ao campo que ele procura na simulação.',
        check:'Abra a evidência de origem para conferir como a relação foi registrada.'
      };
    }
    if(topic==='example'){
      const rows=data.provenance.consumer_demo.runs.filter(run=>run.case_id===reference);
      const row=rows[0];
      if(!row)return contextualHelp.test;
      return {
        title:row.label,
        text:row.category==='robustness'?'A entrada está incompleta ou fora do formato esperado. A saída esperada é “Pedir revisão”.':'Este cenário compara o comportamento dos códigos usando um recorte de fatura fictícia.',
        check:'Abra a entrada nos cartões e compare o que era esperado com o resultado registrado.'
      };
    }
    return contextualHelp[topic];
  }

  function installContextualHelp(){
    document.body.insertAdjacentHTML('beforeend',`
      <section id="caseHelp" popover="manual" role="dialog" aria-labelledby="caseHelpTitle" aria-describedby="caseHelpText caseHelpCheck">
        <div class="case-help-heading">
          <h3 id="caseHelpTitle"></h3>
          <button type="button" class="case-help-close" aria-label="Fechar ajuda">×</button>
        </div>
        <p id="caseHelpText"></p><p id="caseHelpCheck"></p>
      </section>`);
    const popup=$('caseHelp'),close=popup.querySelector('.case-help-close');
    let trigger=null,preview=false,timer;
    const isOpen=()=>popup.matches(':popover-open');
    const stopTimer=()=>window.clearTimeout(timer);
    function dismiss(restoreFocus=false){
      stopTimer();
      const origin=trigger;
      if(isOpen())popup.hidePopover();
      if(restoreFocus&&origin?.isConnected)origin.focus({preventScroll:true});
    }
    function position(){
      if(!isOpen()||!trigger)return;
      if(!trigger.isConnected||!trigger.getClientRects().length){
        dismiss();
        return;
      }
      const anchor=trigger.getBoundingClientRect(),gap=8,margin=10;
      if(anchor.bottom<=0||anchor.top>=window.innerHeight){
        dismiss();
        return;
      }
      const width=popup.offsetWidth,height=popup.offsetHeight;
      const left=anchor.left+(anchor.width-width)/2;
      const top=anchor.bottom+gap+height<=window.innerHeight-margin?anchor.bottom+gap:anchor.top-gap-height;
      popup.style.left=Math.max(margin,Math.min(left,window.innerWidth-width-margin))+'px';
      popup.style.top=Math.max(margin,Math.min(top,window.innerHeight-height-margin))+'px';
    }
    function show(button,temporary){
      const info=helpContent(button.dataset.caseHelp,button.dataset.caseRef);
      if(!info)return;
      dismiss();
      const surface=button.closest('dialog[open]')||document.body;
      if(popup.parentElement!==surface)surface.append(popup);
      trigger=button;preview=temporary;
      $('caseHelpTitle').textContent=info.title;
      $('caseHelpText').textContent=info.text;
      $('caseHelpCheck').replaceChildren();
      const label=document.createElement('strong');
      label.textContent='Confira';
      $('caseHelpCheck').append(label,info.check);
      button.setAttribute('aria-expanded','true');
      popup.showPopover({source:button});
      position();
      if(!temporary)close.focus({preventScroll:true});
    }
    const findButton=event=>event.target.closest?.('[data-case-help]');
    popup.addEventListener('beforetoggle',event=>{
      if(event.newState==='closed'){
        trigger?.setAttribute('aria-expanded','false');
        trigger=null;preview=false;
      }
    });
    document.addEventListener('pointerdown',event=>{
      if(!findButton(event)&&!popup.contains(event.target))dismiss();
    });
    document.addEventListener('click',event=>{
      const button=findButton(event);
      if(!button){
        if(!popup.contains(event.target))dismiss();
        return;
      }
      stopTimer();
      if(button===trigger&&isOpen()){
        if(preview){
          preview=false;
          close.focus({preventScroll:true});
        }else dismiss(true);
      }else show(button,false);
    });
    document.addEventListener('pointerover',event=>{
      if(event.pointerType!=='mouse'||(trigger&&!preview))return;
      const button=findButton(event);
      if(!button||button.contains(event.relatedTarget))return;
      stopTimer();
      if(button!==trigger)timer=window.setTimeout(()=>{
        if(button.matches(':hover'))show(button,true);
      },320);
    });
    document.addEventListener('pointerout',event=>{
      if(event.pointerType!=='mouse')return;
      const region=findButton(event)||event.target.closest?.('#caseHelp');
      if(!region||region.contains(event.relatedTarget))return;
      stopTimer();
      if(preview&&!popup.contains(event.relatedTarget)&&!trigger?.contains(event.relatedTarget)){
        timer=window.setTimeout(dismiss,180);
      }
    });
    popup.addEventListener('pointerenter',stopTimer);
    close.addEventListener('click',()=>dismiss(true));
    document.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||!isOpen())return;
      event.preventDefault();
      event.stopPropagation();
      dismiss(!preview);
    },true);
    document.addEventListener('scroll',position,true);
    window.addEventListener('resize',position);
    document.addEventListener('eg:view',()=>dismiss());
    document.addEventListener('eg:graphinspect',()=>{
      if(trigger&&!trigger.isConnected)dismiss();
    });
    // A native detail dialog can also be closed by a navigation action.
    $('detailDialog').addEventListener('close',()=>{
      if(popup.parentElement===$('detailDialog'))dismiss();
    });
  }

  function assetProperties(asset){
    const path=asset.kind==='column'?'<p class="case-field-name"><strong>Caminho no contrato</strong> <code>'+esc(asset.name)+'</code></p>':'';
    const version=asset.material_kind==='simulated_consumer'?'Simulação':asset.version;
    return '<p class="case-asset-version"><strong>Fonte</strong> '+esc(version)+'</p>'+path;
  }
  function showAssetEvidence(asset,refs){
    const simulated=asset.material_kind==='simulated_consumer';
    $('detailKind').textContent=EGGraph.kindLabel(asset);
    const destination=simulated?'consumerDemoTitle':'contractComparisonTitle';
    const compare=simulated?'Ver resultados do exemplo':'Ver evidências do contrato';
    const source=simulated?'Execução registrada':'Contrato da API';
    const origin=simulated?'Simulação':review().contractOrigin;
    $('detailBody').innerHTML=`
      <section class="case-asset-properties" aria-labelledby="caseAssetPropertiesTitle">
        <div class="case-help-anchor"><h3 id="caseAssetPropertiesTitle">Identificação</h3>${helpButton('asset','Sobre este item',asset.id)}</div>
        ${assetProperties(asset)}
      </section>
      <div class="case-evidence-links">
        <button class="secondary" data-case-return="${destination}">${compare}</button>
        <button class="text-btn" data-map="${esc(asset.id)}">Localizar no grafo</button>
      </div>
      <h3>${source}</h3><p>${esc(origin)}</p>
      ${refs.map(ref=>`<details class="ev" data-evidence-id="${esc(ref.id)}">
        <summary>${simulated?'Ver registro técnico do teste':'Ver registro técnico do contrato'}</summary>
        <pre>${esc(JSON.stringify(ref,null,2))}</pre>
      </details>`).join('')}
      ${simulated||!refs[0]?.reference?'':`<p><a href="${esc(refs[0].reference)}" target="_blank" rel="noopener noreferrer">Abrir fonte do contrato ↗</a></p>`}`;
  }
  function caseReport(){
    const f=facts(),snapshot=EGGraph.snapshot();
    const model=review();
    const material=model?'Origem dos contratos: '+model.contractOrigin+'.':'Caso público documental.';
    const lines=['# EvidentGraph — '+f.title,'',material,'',
      `Operação: ${f.method} ${f.endpoint}; resposta ${f.response_status}.`,
      `Versões: ${f.sources[0].version} → ${f.sources[1].version}.`,
      `Campo: ${f.field.join('.')}. Declarado antes; não declarado depois neste objeto.`,
      `Obrigatório no contrato anterior: ${f.previous.required?'sim':'não'}.`,
      'Consumidores e responsáveis por integrações: UNKNOWN. Execução: NOT_VERIFIED.',
      'A ausência de consumidores no material não significa ausência de uso.','',
      '## Orientação documental',model?.versions.at(-1)?.changeNote||f.migration_note,
      `Caminho indicado: ${f.replacement_field.join('.')||'não informado'}. Sua presença foi conferida; equivalência não foi inferida.`,
      `Documentação: ${f.documentation_url}`,'','## Fontes'];
    for(const source of f.sources)lines.push(`- ${source.id}: ${source.url}`,`  Versão ${source.version}; SHA-256 ${source.sha256}; cópia local ${source.file}.`);
    lines.push('','## Recorte visível');
    if(snapshot.caseVersion)lines.push('Versão exibida no mapa: '+snapshot.caseVersion+'.');
    if(model){
      const release=caseRelease(),selection=runSelection(release);
      lines.push('','## Resultado da simulação',selection.verdict+'.');
      for(const row of release.execution?.byImplementation||[])lines.push(`- ${row.name}: ${row.diverged} de ${row.total} com divergência.`);
      if(selection.label)lines.push('Cenário “'+selection.label+'”. '+(selection.example?.finding||'Sem execução registrada para este cenário nesta versão.'));
      lines.push('','Produção: '+model.impact.status+'.','');
    }
    lines.push(`Ativos: ${snapshot.ids.length}. Relações: ${snapshot.edgeIds.length}.`);
    for(const id of snapshot.edgeIds){const r=relations[id];lines.push(`- ${r.source} — ${r.kind} → ${r.target}; fontes: ${r.evidence_ids.join(', ')}.`);}
    lines.push('','## O que falta para avaliar impacto','Identificar sistemas reais que usam a resposta, a versão de API adotada e o uso do campo; obter um teste pertinente e o responsável.','As relações CONTAINS descrevem a estrutura de cada contrato, sem chamadas ou conexões operacionais entre versões.','Conferência documental limitada à presença do campo selecionado em JSON OpenAPI autocontido. Não executa oasdiff ou chamadas HTTP à API.');
    if(data.provenance.consumer_demo&&window.EGConsumerDemo)lines.push('',EGConsumerDemo.report());
    else if(model){
      for(const version of model.versions){
        const execution=version.execution;
        if(!execution?.runs.length)continue;
        lines.push('','## Execuções registradas · '+version.tag,execution.origin+' · '+execution.scenario,'Esperado: '+execution.expectation);
        for(const run of execution.runs)lines.push('- '+run.name+': '+run.actual);
      }
    }else lines.push('Nenhum código de consumidor foi executado neste espaço documental.');
    return lines.join('\n')+'\n';
  }
  const originalDetails=openDetails;
  openDetails=function(id,inventory=false){
    originalDetails(id,inventory);
    if(!isCase()||!assets[id]||!$('detailDialog').open)return;
    const asset=assets[id];
    const refs=(asset.evidence_ids||[]).map(key=>evidences[key]).filter(Boolean);
    if(review()){
      showAssetEvidence(asset,refs);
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
    if(review()&&asset){
      const panel=$('graphInspector');
      if(panel.querySelector('.case-asset-properties'))return;
      panel.querySelector('.inspector-overline').textContent='ITEM SELECIONADO';
      const title=panel.querySelector('.inspector-title');
      title.insertAdjacentHTML('beforeend',helpButton('asset','Sobre este item',asset.id));
      panel.querySelector('.inspector-type').textContent=EGGraph.kindLabel(asset);
      panel.querySelector('.inspector-meta').hidden=true;
      const content=document.createElement('div');
      content.className='case-asset-properties';
      content.innerHTML=assetProperties(asset);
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
  function openReview(headingId,recordType='contract'){
    if($('detailDialog').open)$('detailDialog').close();
    if($('analysisView').hidden)setView('analysis');
    if(headingId==='contractComparisonTitle'&&review()){
      $('contractComparison').querySelector(`[data-evidence-type="${recordType}"]`).open=true;
    }
    const heading=$(headingId);
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start',behavior:'auto'});
    emit('casepanel');
  }
  function updateCaseNotice(){
    if(isCase()&&!review())$('contractCaseNotice').hidden=!$('analysisView').hidden;
  }
  function versionLabel(version){
    const match=/^(\d{4})-(\d{2})-(\d{2})\.(.+)$/.exec(version);
    if(!match)return version;
    const [,year,month,day,name]=match;
    return day+'/'+month+'/'+year+' · '+name[0].toUpperCase()+name.slice(1);
  }
  function releasePicker(id){
    const options=review().versions.slice().reverse().map(version=>
      `<option value="${esc(version.tag)}">${esc(version.label)}</option>`).join('');
    return `<div class="case-version-picker">
      <div class="case-help-anchor"><label for="${id}">Versão do contrato</label>${helpButton('versions','Sobre as versões')}</div>
      <select id="${id}">${options}</select>
    </div>`;
  }
  function caseRelease(){
    const versions=review().versions;
    return versions.find(version=>version.tag===EGGraph.snapshot().caseVersion)||versions.at(-1);
  }
  function outcomeHeader(){
    return `<section class="case-outcome" aria-label="Resultado da simulação">
      <div class="case-outcome-line"><span>Simulação</span><strong data-execution-verdict></strong>
        ${helpButton('status','Sobre o resultado da simulação')}</div>
      <p><span data-scenario-label></span> <span data-execution-finding></span></p>
    </section>`;
  }
  function runSelection(version){
    const execution=version.execution;
    if(!execution)return {label:'',verdict:'Sem execuções registradas',diverged:0};
    const selected=window.EGConsumerDemo?.selection()||execution.id;
    const example=execution.id===selected?execution:execution.otherExamples.find(item=>item.id===selected);
    const label=example?.scenario||data.provenance.consumer_demo?.runs.find(row=>row.case_id===selected)?.label||selected;
    const total=execution.byImplementation.reduce((n,row)=>n+row.total,0);
    const diverged=execution.byImplementation.reduce((n,row)=>n+row.diverged,0);
    const verdict=diverged===0
      ? (total===1?'A execução conferiu com a expectativa':`As ${total} execuções conferiram com a expectativa`)
      : `${diverged} de ${total} execuções ${diverged===1?'divergiu':'divergiram'} da expectativa`;
    return {example,selected,label,total,diverged,verdict};
  }
  function syncOutcome(block,selection){
    if(!block)return;
    block.querySelector('[data-execution-verdict]').textContent=selection.verdict;
    block.dataset.outcome=selection.diverged?'diverged':'matched';
    block.querySelector('[data-scenario-label]').textContent=selection.label?'Cenário “'+selection.label+'”.':'';
    block.querySelector('[data-execution-finding]').textContent=selection.example?.finding||
      (selection.label?'Sem execução registrada para este cenário nesta versão.':'');
  }
  // Only UI identifiers belong in a history entry. Questions and checklist text stay out.
  const caseDialogs={guide:'caseDemoDialog',validation:'caseValidationDialog'};
  const restoredDisclosures=new WeakMap();
  let initialPanelState='';
  function activeDisclosures(){
    const panel=view==='analysis'?$('contractComparison'):view==='lineage'?$('caseEvidence'):null;
    return panel?.querySelectorAll('details[data-evidence-type]')||[];
  }
  function navigationState(){
    if(!$('caseDemoDialog'))return initialPanelState;
    const items=Array.from(activeDisclosures()).filter(item=>item.open).map(item=>item.dataset.evidenceType);
    for(const [name,id] of Object.entries(caseDialogs)){
      if($(id)?.open)items.push(name);
    }
    return items.join(',');
  }
  function restoreNavigation(value=''){
    if(!$('caseDemoDialog')){initialPanelState=value;return;}
    const items=new Set(value.split(','));
    for(const item of activeDisclosures()){
      const open=items.has(item.dataset.evidenceType);
      if(item.open!==open){restoredDisclosures.set(item,open);item.open=open;}
    }
    for(const [name,id] of Object.entries(caseDialogs)){
      const dialog=$(id);
      if(dialog.open&&!items.has(name))dialog.close();
      if(!dialog.open&&items.has(name))dialog.showModal();
    }
  }
  function openCaseDialog(id){
    $(id).showModal();
    emit('casepanel');
  }
  function makeEvidencePanel(id,headingId,title){
    const section=document.createElement('section');
    section.id=id;
    section.className='case-evidence-panel';
    section.setAttribute('aria-labelledby',headingId);
    section.innerHTML=`
      <div class="case-evidence-head">
        <div class="case-help-anchor"><h2 id="${headingId}">${title}</h2>${helpButton('evidence','Sobre as fontes desta revisão')}</div>
        ${id==='contractComparison'?releasePicker('analysisVersion'):''}
      </div>
      <details data-evidence-type="contract">
        <summary><span>Contrato da API</span><small data-contract-origin></small></summary>
        <div class="case-record">
          <div class="case-help-anchor"><h3>Registro do contrato</h3>${helpButton('contract','Sobre o contrato')}</div><dl><div><dt>Versão</dt><dd data-contract-version></dd></div><div><dt>Campo documentado</dt><dd><code data-contract-field></code></dd></div></dl>
          <div class="case-evidence-links"><a data-contract-source target="_blank" rel="noopener noreferrer">Abrir fonte do contrato ↗</a><button type="button" class="text-btn" data-contract-detail>Examinar registro</button></div>
        </div>
      </details>
      <details data-evidence-type="execution">
        <summary><span>Execuções registradas</span><small data-execution-summary></small></summary>
        <div class="case-record">
          <h3>Resultados por implementação</h3><dl data-run-counts></dl>
          <h3 data-run-scenario></h3><dl data-runs></dl>
        </div>
      </details>
      <details data-evidence-type="impact">
        <summary><span>Verificação em produção</span><small data-impact-status></small></summary>
        <div class="case-record"><p data-impact-detail></p><div class="case-help-anchor"><button type="button" class="text-btn" data-case-validation>Preparar validação</button>${helpButton('impact','Sobre a verificação em produção')}</div></div>
      </details>`;
    section.addEventListener('toggle',event=>{
      const item=event.target;
      if(!item.matches('details[data-evidence-type]'))return;
      const restored=restoredDisclosures.get(item);
      restoredDisclosures.delete(item);
      if(restored!==item.open && !section.closest('[hidden]'))emit('casepanelreplace');
    },true);
    section.querySelector('[data-contract-detail]').addEventListener('click',()=>{
      const asset=data.assets.find(item=>item.kind==='api'&&item.version===caseRelease().tag);
      if(asset)openDetails(asset.id,true);
    });
    const select=section.querySelector('select');
    if(select)select.addEventListener('change',()=>{EGGraph.setCaseVersion(select.value);syncVersionControls();});
    return section;
  }
  function syncEvidencePanel(section,version,selection){
    if(!section||(section.dataset.release===version.tag&&section.dataset.scenario===selection.selected))return;
    section.dataset.scenario=selection.selected||'';
    section.dataset.release=version.tag;
    const model=review(),set=(selector,value)=>{section.querySelector(selector).textContent=value;};
    set('[data-contract-origin]',model.contractOrigin);
    set('[data-contract-version]',version.tag);
    set('[data-contract-field]',version.field);
    const source=section.querySelector('[data-contract-source]');
    source.hidden=!version.source;
    if(version.source)source.href=version.source;
    set('[data-impact-status]',model.impact.status);
    set('[data-impact-detail]',model.impact.detail);
    const execution=version.execution;
    const records=section.querySelector('[data-evidence-type="execution"]');
    records.hidden=!selection.total;
    if(records.hidden)return;
    set('[data-execution-summary]',`${selection.total} ${selection.total===1?'execução':'execuções'}`);
    const counts=execution.byImplementation.map(row=>`<div><dt>${esc(row.name)}</dt><dd>${row.diverged} de ${row.total} com divergência</dd></div>`);
    section.querySelector('[data-run-counts]').innerHTML=counts.join('');
    set('[data-run-scenario]','Cenário “'+selection.label+'”');
    const example=selection.example;
    if(!example){
      section.querySelector('[data-runs]').innerHTML='<div><dt>Execução</dt><dd>Sem registro nesta versão</dd></div>';
      return;
    }
    const pairs=[['Origem',execution.origin],['Esperado','“'+example.expectation+'”']];
    section.querySelector('[data-runs]').innerHTML=pairs.map(([term,value])=>`<div><dt>${esc(term)}</dt><dd>${esc(value)}</dd></div>`).join('')+
      example.runs.map(run=>`<div><dt>${esc(run.name)}</dt><dd>“${esc(run.actual)}” <small class="case-run-status">${run.matches?'✓ Conforme':'× Diverge'}</small></dd></div>`).join('');
  }
  function syncVersionControls(){
    if(!review()||!$('caseVersion'))return;
    const snapshot=EGGraph.snapshot(),versions=review().versions,version=caseRelease();
    const previous=versions[versions.indexOf(version)-1];
    $('caseVersion').value=version.tag;
    if($('analysisVersion'))$('analysisVersion').value=version.tag;
    const compare=$('caseCompare');
    compare.disabled=!previous;
    compare.checked=Boolean(previous&&snapshot.comparison);
    $('caseCompareLabel').textContent=previous?'Comparar com a anterior':'Primeira versão disponível';
    const delta=$('caseVersionDelta');
    delta.hidden=!compare.checked;
    if(compare.checked){
      delta.querySelector('h3').textContent='Mudança desde '+previous.label;
      delta.querySelector('[data-previous]').textContent=previous.field;
      delta.querySelector('[data-current]').textContent=version.field;
      const note=delta.querySelector('[data-change-note]');
      note.textContent=version.changeNote||'';
      note.hidden=!version.changeNote;
    }
    $('graphReset').textContent='Focar contrato desta versão';
    $('caseSimulationMode').hidden=!snapshot.simulation;
    const runFailure=$('caseMapFailure');
    const selection=runSelection(version);
    if(runFailure)runFailure.hidden=!snapshot.simulation||!selection.example?.runs.some(run=>!run.matches);
    for(const block of document.querySelectorAll('.case-outcome'))syncOutcome(block,selection);
    syncEvidencePanel($('caseEvidence'),version,selection);
    syncEvidencePanel($('contractComparison'),version,selection);
  }
  function renderVersionComparison(controls,workspace){
    const title=document.querySelector('#stripeReviewHeader .case-review-title');
    title.insertAdjacentHTML('beforeend',releasePicker('caseVersion'));
    $('caseVersion').addEventListener('change',event=>{EGGraph.setCaseVersion(event.target.value);syncVersionControls();});
    controls.insertAdjacentHTML('beforeend',`
      <label class="case-compare-toggle"><input type="checkbox" id="caseCompare"><span id="caseCompareLabel">Comparar com a anterior</span></label>`);
    $('caseCompare').addEventListener('change',event=>{EGGraph.setComparison(event.target.checked);syncVersionControls();});
    const canvas=workspace.querySelector('.graph-canvas-card');
    canvas.insertAdjacentHTML('beforeend',`
      <section id="caseVersionDelta" class="case-delta" hidden>
        <div class="case-help-anchor"><h3></h3>${helpButton('comparison','Sobre a alteração documentada')}</div>
        <dl><div><dt>Caminho anterior</dt><dd><code data-previous></code></dd></div>
        <div><dt>Caminho documentado</dt><dd><code data-current></code></dd></div></dl>
        <details><summary>Orientação do caso</summary><p data-change-note></p></details>
      </section>`);
    if(hasInvoiceGuide()){
      canvas.querySelector('.graph-canvas-head').insertAdjacentHTML('afterend',`
          <div id="caseMapFailure" class="case-map-failure" hidden>
            <span class="case-failure-icon" aria-hidden="true">×</span>
            <div class="case-help-anchor"><strong>Divergência na simulação</strong>${helpButton('failure','Sobre a divergência registrada')}</div>
            <button type="button" id="caseMapFailureLink" class="text-btn">Ver execução</button>
          </div>`);
      $('caseMapFailureLink').addEventListener('click',()=>openSimulationResult());
    }
    workspace.after(makeEvidencePanel('caseEvidence','caseEvidenceTitle','Evidências'));
    document.addEventListener('eg:graphpaint',syncVersionControls);
    document.addEventListener('eg:view',syncVersionControls);
    document.addEventListener('eg:example',syncVersionControls);
    document.addEventListener('eg:example-restored',syncVersionControls);
    syncVersionControls();
  }
  function openSimulationResult(example=window.EGConsumerDemo.selection()){
    if($('analysisView').hidden)setView('analysis');
    window.EGConsumerDemo.restore(example);
    emit('example');
    openReview('consumerDemoTitle');
  }
  function caseOperation(f){
    return `<code>${esc(f.method)} ${esc(f.endpoint)}</code> <span>HTTP ${esc(f.response_status)}</span>`;
  }
  function renderCaseActions(f){
    const dates=f.sources.map(source=>versionLabel(source.version));
    const checklist=[
      `Identifique quais integrações usam o campo “${f.field.join('.')}” nessa operação.`,
      'Registre qual comportamento de negócio precisa ser preservado e selecione uma entrada representativa.',
      `Execute a mesma verificação em uma integração autorizada com as versões “${dates[0]}” e “${dates[1]}”.`,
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
          ${hasInvoiceGuide()?`<h3>Por que a fatura apareceu sem assinatura?</h3>
          <p>A Stripe mudou o lugar onde informa qual assinatura gerou a fatura. No teste com fatura fictícia, o código antigo buscou no lugar anterior e devolveu “Sem assinatura”.</p>
          <p>O mapa abre na versão mais recente do recorte. As setas tracejadas ligam o contrato ao campo descrito. Com a simulação visível, as setas contínuas ligam o código ao campo que ele procura.</p>`:
          `<h3>${esc(review().operation)}</h3><p>${esc(review().versions.at(-1).changeNote||'Selecione uma versão e confira o caminho documentado.')}</p>`}
          <div class="case-evidence-links">
            ${hasInvoiceGuide()?'<button type="button" id="showCaseSimulation" class="primary">Ver simulação no mapa</button>':''}
            <button type="button" id="openCaseDemoRuns" class="secondary">${hasInvoiceGuide()?'Ver resultados simulados':'Ver execuções registradas'}</button>
          </div>
        </div>
      </dialog>`));
    for(const id of ['caseValidationDialog','caseDemoDialog']){
      const dialog=$(id);
      function dismiss(){
        dialog.close();
        emit('paneldismissed');
      }
      dialog.querySelector('[data-case-close]').addEventListener('click',dismiss);
      dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
    }
    $('openCaseGuide').addEventListener('click',()=>openCaseDialog('caseDemoDialog'));
    $('main').addEventListener('click',event=>{
      if(event.target.closest('[data-case-validation]'))openCaseDialog('caseValidationDialog');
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
    $('showCaseSimulation')?.addEventListener('click',()=>{
      $('caseDemoDialog').close();
      setView('lineage');
      EGGraph.setSimulation(true);
      const heading=$('caseMapTitle');
      heading.tabIndex=-1;heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start'});
    });
    $('openCaseDemoRuns').addEventListener('click',()=>{
      $('caseDemoDialog').close();
      if(hasInvoiceGuide())openSimulationResult();
      else{
        openReview('contractComparisonTitle','execution');
        const disclosure=$('contractComparison').querySelector('[data-evidence-type="execution"]');
        disclosure.querySelector('summary').focus();
      }
    });
  }
  function renderMapWorkspace(f){
    document.body.classList.add('case-explained');
    const map=$('lineageView');
    const heading=map.querySelector('.page-head');
    const title=document.createElement('h2');
    title.id='caseMapTitle';
    title.textContent=heading.querySelector('h1').textContent;
    heading.querySelector('h1').replaceWith(title);
    const titleRow=title.parentElement;
    titleRow.classList.add('case-help-anchor');
    title.insertAdjacentHTML('afterend',helpButton('map','Sobre o mapa de dependências'));
    heading.classList.add('case-map-head');
    heading.querySelector('.eyebrow').hidden=true;
    heading.querySelector('p').hidden=true;
    heading.querySelector('.catalog-totals').hidden=true;
    heading.insertAdjacentHTML('beforebegin',`
      <section id="stripeReviewHeader" class="case-review-header" aria-label="Revisão da mudança">
        <div class="case-review-title">
          <div><h1>${esc(review().operation)}</h1><p class="case-operation">${caseOperation(f)}</p></div>
          <div class="case-review-actions">
            <button type="button" class="primary" data-case-validation aria-haspopup="dialog">Preparar validação</button>
            <button type="button" id="reviewPublicCase" class="secondary">Ver evidências</button>
          </div>
        </div>
        ${outcomeHeader()}
      </section>`);
    const controls=map.querySelector('.graph-context-bar');
    controls.querySelector('label').hidden=true;
    heading.append(controls);
    $('graphReview').hidden=true;
    const workspace=map.querySelector('.graph-workspace');
    workspace.querySelector('.graph-canvas-head').insertAdjacentHTML('afterend',`
      <div id="caseSimulationMode" class="case-simulation-bar" hidden>
        <strong>Simulação · Código de exemplo</strong>
        <button type="button" id="hideCaseSimulation" class="text-btn">Ocultar simulação</button>
      </div>`);
    $('hideCaseSimulation').addEventListener('click',()=>{
      EGGraph.setSimulation(false);
      $('openCaseGuide').focus();
    });
    renderVersionComparison(controls,workspace);
    const inventory=$('inventoryView').querySelector('.page-head');
    inventory.querySelector('p').hidden=true;
    const inventoryTitle=inventory.querySelector('h1');
    const inventoryTitleRow=document.createElement('div');
    inventoryTitleRow.className='case-help-anchor';
    inventoryTitle.before(inventoryTitleRow);
    inventoryTitleRow.append(inventoryTitle);
    inventoryTitleRow.insertAdjacentHTML('beforeend',helpButton('inventory','Sobre o inventário'));
    renderCaseActions(f);
    installContextualHelp();
    queueMicrotask(()=>{
      const prompt=document.querySelector('[data-assistant-mount="stripe"] label[for="governance-question"]');
      if(!prompt)return;
      const row=document.createElement('div');
      row.className='case-help-anchor';
      prompt.before(row);
      row.append(prompt);
      row.insertAdjacentHTML('beforeend',helpButton('assistant','Sobre a consulta ao assistente'));
    });
    const tools=document.createElement('details');
    tools.className='case-map-tools';
    tools.innerHTML='<summary>Filtros e exportação do mapa</summary>';
    tools.append(map.querySelector('.graph-toolbar'), map.querySelector('.investigation-context'));
    $('caseEvidence').after(tools);
    const assistant=map.querySelector('[data-assistant-mount="stripe"]');
    if(assistant)tools.after(assistant);
    const listHeaders=$('graphListPanel').querySelectorAll('th');
    listHeaders[0].textContent='Item';
    listHeaders[2].textContent='Fonte';
  }
  function renderOverview(f){
    const analysis=$('analysisView');
    const heading=analysis.querySelector('.page-head');
    heading.querySelector('h1').textContent=review()?.operation||f.title;
    heading.querySelector('p').hidden=true;
    heading.querySelector('.eyebrow').hidden=true;
    analysis.querySelector('.change-card').hidden=true;
    const overview=$('conclusionTitle').closest('.conclusion');
    overview.classList.add('case-overview');
    $('conclusionText').hidden=true;
    $('scopeNote').hidden=true;
    overview.querySelector('.conclusion-mark').hidden=true;
    if(review()){
      const label=$('conclusionTitle');
      const row=document.createElement('div');
      row.className='case-help-anchor';
      label.before(row);
      row.append(label);
      overview.insertAdjacentHTML('beforeend',outcomeHeader());
      row.insertAdjacentHTML('beforeend',helpButton('evidence','Sobre as evidências da mudança'));
    }
    $('scopeNote').insertAdjacentHTML('afterend',`
      ${review()?'':`<dl class="case-findings">
        <div><dt>Contrato público</dt><dd>O contrato de <code>${esc(f.method)} ${esc(f.endpoint)}</code> deixou de declarar <code>${esc(f.field.join('.'))}</code> no objeto da resposta JSON ${esc(f.response_status)}.</dd></div>
        <div><dt>Verificação em produção</dt><dd>Sem execução registrada.</dd></div>
        <div><dt>Próxima verificação</dt><dd>Teste a mesma expectativa nas duas versões da API com uma integração autorizada que use o campo.</dd></div>
      </dl>`}
      <div class="case-evidence-links">
        <button class="secondary" data-case-section="contractComparisonTitle">${review()?'Ver contrato':'Comparar contratos'}</button>
        <button id="caseSimulationLink" class="secondary" data-case-section="consumerDemoTitle" hidden>Ver resultados simulados</button>
        ${review()?'<button type="button" class="secondary" data-case-validation aria-haspopup="dialog">Preparar validação</button>':''}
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
    $('conclusionTitle').textContent=review()?'Revisão da mudança':'Resumo da revisão';
    $('metrics').hidden=true;document.querySelector('#analysisResult .table-card').hidden=true;
    $('exportBtn').disabled=false;
    if(!$('contractComparison')){
      renderOverview(f);
      if(review()){
        const section=makeEvidencePanel('contractComparison','contractComparisonTitle','Evidências');
        document.querySelector('.analysis-view-tabs').after(section);
        const version=caseRelease(),selection=runSelection(version);
        syncOutcome($('analysisView').querySelector('.case-outcome'),selection);
        syncEvidencePanel(section,version,selection);
        return;
      }
      const section=document.createElement('section');section.id='contractComparison';section.className='contract-comparison';section.setAttribute('aria-label','Antes e depois do contrato');
      section.innerHTML=`<div class="case-comparison-heading case-help-anchor"><h2 id="contractComparisonTitle">Comparação dos contratos</h2>${hasInvoiceGuide()?helpButton('comparison','Sobre a comparação dos contratos'):''}</div><div class="contract-versions"><article><h3>Antes</h3><p>${esc(f.sources[0].version)}</p><code>${esc(f.field.join('.'))}</code><p>Campo declarado · ${f.previous.required?'obrigatório':'opcional'}</p><button class="secondary" data-contract-detail="response-before">Examinar contrato anterior</button></article><article><h3>Depois</h3><p>${esc(f.sources[1].version)}</p><code>${esc(f.replacement_field.join('.')||'Sem caminho alternativo informado')}</code><p>${hasInvoiceGuide()?'Campo original ausente':'O campo original não está declarado no mesmo objeto.'}</p><button class="secondary" data-contract-detail="response-after">Examinar contrato posterior</button></article></div>${hasInvoiceGuide()?'':`<p class="case-migration">${esc(f.migration_note)}</p>`}<details><summary>Fontes e verificação dos arquivos</summary><p><a href="${esc(f.documentation_url)}" target="_blank" rel="noopener noreferrer">Orientação publicada pelo fornecedor ↗</a></p>${f.sources.map(s=>`<p><strong>${esc(s.version)}</strong> · <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Fonte original ↗</a> · <a href="${esc(s.file)}" download>Cópia preservada</a><br><small>SHA-256: <code>${esc(s.sha256)}</code></small></p>`).join('')}<p>A conferência verifica o campo selecionado nos contratos. Não executa a API nem determina automaticamente os consumidores.</p></details>`;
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
    $('contextName').textContent=review()?.name||(hasInvoiceGuide()?'Stripe':'Caso público');
    document.querySelector('.company').innerHTML='Contratos de API<small>Caso público documentado</small>';
    document.querySelector('.side-foot .workspace-label').textContent='REVISÃO DOCUMENTAL';
    document.querySelector('.catalog-totals small').textContent='na estrutura deste caso';
    document.querySelector('.footer>span').textContent='EvidentGraph · '+(review()?.name||'caso público');
    $('datasetLabel').textContent=f.captured_at?'Fontes preservadas em '+date(f.captured_at):'';
    $('graphScope').querySelector('[value="all"]').textContent='Caso completo';
    $('graphTechnical').closest('label').lastChild.textContent=hasInvoiceGuide()?' Mostrar campos da resposta':' Campos e identidades';
    $('graphReset').textContent='Focar contrato anterior';
    $('graphReview').textContent='← Revisar esta mudança';
    if(review()){
      if(data.provenance.kind==='synthetic_contract_case'){
        document.querySelector('.company').innerHTML='Contratos de API<small>Exemplo sintético</small>';
        $('workspaceEnvironment').textContent='Contratos sintéticos';
      }
      const header=document.querySelector('.workspace-tools');
      const options=Object.values(window.EGReviewData).map(entry=>entry.provenance?.review||entry).map(model=>
        `<option value="${esc(model.id)}">${esc(model.name)}</option>`).join('');
      header.insertAdjacentHTML('afterbegin',`<label class="case-api-picker" for="caseApi">API
        <select id="caseApi">${options}</select>
      </label>`);
      const api=$('caseApi');
      api.value=review().id;
      api.addEventListener('change',()=>{
        const url=new URL(location.href);
        for(const key of [...url.searchParams.keys()])if(key.startsWith('eg_'))url.searchParams.delete(key);
        if(api.value!=='stripe')url.searchParams.set('eg_api',api.value);
        url.hash='';
        location.assign(url.href);
      });
      renderMapWorkspace(f);
    }
    else $('contractCaseNotice').innerHTML=`<strong>${esc(f.title)}</strong><button id="reviewPublicCase" class="primary">Ver resumo da revisão</button>`;
    $('reviewPublicCase').addEventListener('click',()=>openReview('conclusionTitle'));
    $('detailBody').addEventListener('click',e=>{
      const button=e.target.closest('[data-case-return]');
      if(!button)return;
      if(button.dataset.caseReturn==='consumerDemoTitle'){
        $('detailDialog').close();
        detailContext=null;
        openSimulationResult();
      }else{
        if(review()){
          const reference=assets[detailContext?.id];
          if(reference?.version)EGGraph.setCaseVersion(reference.version);
        }
        openReview(button.dataset.caseReturn);
      }
    });
    $('analysisToGraph').addEventListener('click',()=>{$('graphScope').value='all';$('graphTechnical').checked=true;EGGraph.repaint();});
    document.querySelector('#aboutDialog .dialog-body').innerHTML=review()?`<p>${esc(review().name)} · ${esc(review().contractOrigin)}</p><p>${esc(review().impact.detail)}</p>`:'<p>Este espaço apresenta contratos preservados e a conferência local dos campos declarados. As fontes deste caso não incluem execuções de integrações em produção.</p>';
    renderCase();renderCaseInspector();updateCaseNotice();
    if(initialPanelState){restoreNavigation(initialPanelState);initialPanelState='';}
  });
  document.addEventListener('eg:analysis',renderCase);
  document.addEventListener('eg:view',updateCaseNotice);
  document.addEventListener('eg:graphinspect',renderCaseInspector);
  window.EGContractCase={report:caseReport,helpButton,navigationState,restoreNavigation};
})();
