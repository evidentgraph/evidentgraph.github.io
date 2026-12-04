'use strict';
// Shows recorded, locally executed examples; switching cards never reruns Python.
(() => {
  const demo=()=>data?.provenance?.consumer_demo;
  const labels={LINKED:'Assinatura associada',NO_SUBSCRIPTION:'Sem assinatura',REVIEW:'Pedir revisão'};
  let selected='subscription-id',ready=false,invalidExample=false,resultsOpen=false;
  const readerName=implementation=>implementation==='legacy'?'Leitor antigo':'Leitor adaptado';
  const htmlCode=value=>'<code>'+esc(value)+'</code>';
  const markdownCode=value=>'`'+value+'`';
  function outcome(value,code){
    if(!value)return 'Sem resultado';
    const label=labels[value.status];
    const result=label?'“'+label+'”':code(value.status);
    return value.subscription_id?result+' · '+code(value.subscription_id):result;
  }
  function report(){
    const d=demo();if(!d)return '';
    const lines=['## Consumidor simulado: execução local registrada',d.business_expectation,
      `Execução: ${d.executed_at}. Escopo: ${d.execution_scope}.`,
      'As execuções usaram faturas fictícias e leitores locais.',
      'A relação `DEMO_READS` liga o código de exemplo ao campo consultado na simulação.',
      '','| Cenário | Código / contrato | Esperado | Obtido | Conferência |',
      '|---|---|---|---|---|'];
    for(const r of d.runs)lines.push(`| ${r.label} | ${readerName(r.implementation)} / ${markdownCode(r.api_version)} | ${outcome(r.expected,markdownCode)} | ${r.exception?'Exceção '+markdownCode(r.exception.type):outcome(r.actual,markdownCode)} | ${r.matches_expectation?'Confere':'Diverge'} |`);
    lines.push('','Resultados completos em `demo/result.json`. Código e entradas:');
    for(const f of d.files)lines.push(`- ${markdownCode(f.file)} · SHA-256 ${markdownCode(f.sha256)}`);
    lines.push('','Limites:',...d.limitations.map(t=>'- '+t),'A simulação não inclui registros de uso em produção. Cobertura de consumidores: '+markdownCode(d.real_consumer_coverage)+'. Verificação em produção: '+markdownCode(d.real_consumer_runtime)+'.');
    return lines.join('\n');
  }
  function renderSelection(){
    if(!$('demoCaseSelect'))return;
    $('demoCaseSelect').value=selected;
    const d=demo(),host=$('demoExample');if(!d||!host)return;
    const rows=d.runs.filter(r=>r.case_id===selected);
    const scenario=rows[0]?.label||'';
    $('demoLinkStatus').textContent=invalidExample?`O exemplo do link não foi encontrado. Exibindo “${scenario}”.`:'';
    $('demoExampleHelp').innerHTML=window.EGContractCase.helpButton('example','Sobre este cenário',selected);
    host.classList.toggle('two',rows.length===2);
    host.innerHTML=rows.map(r=>`
      <article class="demo-run ${r.matches_expectation?'matches':'differs'}">
        <h3>${readerName(r.implementation)}<small>Contrato ${htmlCode(r.api_version)}</small></h3>
        <p class="demo-outcome">${r.exception?'Exceção '+htmlCode(r.exception.type):outcome(r.actual,htmlCode)}</p>
        <p><strong>${r.matches_expectation?'Confere com a expectativa':'Diverge da expectativa'}</strong></p>
        <p>Resultado esperado: ${outcome(r.expected,htmlCode)}.</p>
        <p>${r.exception?'A execução lançou uma exceção.':'A execução terminou sem exceção.'}</p>
        <details><summary>Ver entrada e resultado</summary><pre>${esc(JSON.stringify({entrada:r.input,esperado:r.expected,obtido:r.actual,excecao:r.exception},null,2))}</pre></details>
      </article>`).join('');
    const isRobustness=rows[0]?.category==='robustness';
    $('demoCategory').textContent=isRobustness?'Caso de robustez':'';
    $('demoCategory').hidden=!isRobustness;
    $('demoSelectionStatus').textContent=`Cenário “${scenario}”. ${rows.length} execuções registradas.`;
  }
  function render(){
    const d=demo();if(!ready||!d)return;
    document.body.classList.add('has-consumer-demo');
    if(!$('consumerDemo')){
      const section=document.createElement('section');section.id='consumerDemo';section.hidden=!resultsOpen;section.className='consumer-demo';section.setAttribute('aria-labelledby','consumerDemoTitle');
      const cases=[...new Map(d.runs.map(r=>[r.case_id,r])).values()];
      const helpButton=window.EGContractCase.helpButton;
      section.innerHTML=`
        <header>
          <div class="case-help-anchor"><h2 id="consumerDemoTitle">Resultados do leitor simulado</h2>${helpButton('test','Sobre os resultados do teste')}</div>
          <p class="demo-scope">Simulação · Faturas fictícias</p>
          <p>Execução registrada em <time datetime="${esc(d.executed_at)}">${esc(date(d.executed_at))}</time></p>
        </header>
        <div class="case-help-anchor"><label for="demoCaseSelect">Cenário</label><span id="demoExampleHelp"></span></div>
        <select id="demoCaseSelect">${cases.map(r=>`<option value="${esc(r.case_id)}">${esc(r.label)}</option>`).join('')}</select>
        <p id="demoCategory" class="demo-scope" hidden></p>
        <div id="demoExample" class="demo-results"></div>
        <p id="demoSelectionStatus" class="sr-only" role="status"></p>
        <div class="demo-actions">
          <button class="secondary" data-demo-detail="demo-legacy">Examinar leitor antigo</button>
          <button class="secondary" data-demo-detail="demo-migrated">Examinar leitor adaptado</button>
        </div>
        <details class="demo-evidence">
          <summary>Resultados completos, código e limites</summary>
          <p>${d.runs.length} execuções registradas · ${cases.length} cenários</p>
          <ul>${d.summary.map(s=>`<li>${readerName(s.implementation)} / ${s.stage==='before'?'contrato anterior':'contrato novo'}: ${s.matched} de ${s.total} resultados conferem; ${s.mismatched} divergem; ${s.exceptions} exceções.</li>`).join('')}</ul>
          <p><a href="demo/result.json" download>Baixar resultados completos</a> · <a href="demo/consumer_demo.py" download>Baixar código do exemplo</a> · <a href="demo/consumer_demo_cases.json" download>Baixar recortes e expectativas</a></p>
          <ul>${d.limitations.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>
        </details>`;
      $('contractComparison').after(section);
      $('caseSimulationLink').hidden=false;
      const status=document.createElement('p');status.id='demoLinkStatus';status.className='demo-scope';status.setAttribute('role','status');$('demoCaseSelect').after(status);
      $('demoCaseSelect').addEventListener('change',e=>{selected=e.target.value;invalidExample=false;renderSelection();emit('example');});
      section.addEventListener('click',e=>{const b=e.target.closest('[data-demo-detail]');if(b)openDetails(b.dataset.demoDetail,true);});
      renderSelection();
    }
    const about=document.querySelector('#aboutDialog .dialog-body');
    if(!about.querySelector('[data-demo-about]'))about.innerHTML='<p data-demo-about><strong>Contratos públicos e faturas fictícias.</strong> O mapa mostra os campos descritos em duas versões publicadas pela Stripe e onde cada código de exemplo procura a assinatura. Os testes foram executados no nosso código, com faturas fictícias. A demonstração registra apenas o comportamento desses leitores. Para verificar o efeito em produção, é preciso consultar os registros de uma integração que use o campo.</p><p>O navegador exibe os resultados registrados. Abra “Contrato da API” em “Evidências” para consultar a fonte da versão selecionada.</p>';
  }
  window.EGConsumerDemo={report,
    selection:()=>demo()?selected:'',
    sharedSelection:()=>demo()&&resultsOpen?selected:'',
    restore:value=>{
      const ids=new Set((demo()?.runs||[]).map(r=>r.case_id));
      invalidExample=Boolean(value)&&ids.size>0&&!ids.has(value);
      selected=ids.has(value)?value:'subscription-id';
      resultsOpen=Boolean(value);
      if(ready&&demo()){
        const section=$('consumerDemo');
        if(section)section.hidden=!resultsOpen;
        renderSelection();
      }
      emit('example-restored');
    }
  };
  document.addEventListener('eg:ready',()=>{ready=true;render();});
  document.addEventListener('eg:analysis',render);
  document.addEventListener('eg:view',render);
})();
