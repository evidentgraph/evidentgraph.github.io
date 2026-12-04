'use strict';
// User-visible regression checks. Evidence stays outside the public repository.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.EG_PLAYWRIGHT_MODULE||'playwright');
const preview=process.env.EG_PREVIEW_URL,caseURL=process.env.EG_CASE_URL,documentary=process.env.EG_DOCUMENTARY_URL,out=process.env.EG_BROWSER_OUTPUT;
assert(preview&&caseURL&&out,'Set preview/case URLs and a new output directory');fs.mkdirSync(out,{recursive:false});
const caseAnalysis=new URL('?source=case&eg_view=analysis&eg_change=CASE-001&eg_scope=all&eg_technical=1',caseURL).href;
const analysis=new URL('?eg_view=analysis&eg_change=CHG-001',preview).href;
const record={started:new Date().toISOString(),preview,caseURL,documentary:documentary||null,sandboxRequested:true,checks:[],pageErrors:[],failedRequests:[],externalRequests:[]};
const save=()=>fs.writeFileSync(path.join(out,'RESULTADO.json'),JSON.stringify(record,null,2)+'\n');
async function open(p,url){assert.equal((await p.goto(url,{waitUntil:'networkidle'})).status(),200);await p.waitForFunction(()=>window.EG_READY&&window.EGNavigation&&(!document.querySelector('#workspaceSource')||window.EG_WORKSPACE_READY));}
function caseLink(p,name){return p.getByRole('navigation',{name:'Casos',exact:true}).getByRole('link',{name,exact:true});}
function caseHelpButton(scope,topic){
 return scope.locator(`[data-case-help="${topic}"]`).and(scope.getByRole('button',{name:/^Sobre /}));
}
async function openCaseHelp(p,button){
 const url=p.url();
 await button.click();
 const help=p.locator('#caseHelp:popover-open').and(p.getByRole('dialog'));
 await help.waitFor({state:'visible'});
 assert.notEqual(await help.getAttribute('aria-modal'),'true');
 assert.equal(p.url(),url);
 return help;
}
async function closeCaseHelp(p,button){
 await p.keyboard.press('Escape');
 await p.locator('#caseHelp:popover-open').waitFor({state:'hidden'});
 assert(await button.evaluate(trigger=>trigger===document.activeElement));
}
async function showResults(p){
 await p.getByRole('button',{name:'Ver resultados simulados',exact:true}).click();
 await p.locator('#demoCaseSelect').waitFor({state:'visible'});
}
async function showMapSimulation(p){
 await p.getByRole('button',{name:'Guia da demonstração',exact:true}).click();
 const guide=p.getByRole('dialog',{name:'Guia da demonstração',exact:true});
 await guide.getByRole('button',{name:'Ver simulação no mapa',exact:true}).click();
 await p.waitForURL(url=>url.searchParams.get('eg_sim')==='1');
}
async function example(p,id){await p.locator('#demoCaseSelect').selectOption(id);await p.waitForFunction(id=>new URL(location.href).searchParams.get('eg_example')===id,id);}
async function state(p){return {id:await p.locator('#demoCaseSelect').inputValue(),cards:await p.locator('.demo-run').allInnerTexts()};}
async function copy(p,ctx,button='copyContextLink'){await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(p.url()).origin});await p.locator('#'+button).click();return p.evaluate(()=>navigator.clipboard.readText());}
function contrast(a,b){const lum=s=>s.match(/[\d.]+/g).slice(0,3).map(Number).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
async function main(){
 const browser=await chromium.launch({headless:true,chromiumSandbox:true});record.browser=browser.version();
 async function context(viewport={width:1440,height:900}){
  const ctx=await browser.newContext({viewport,acceptDownloads:true});ctx.on('page',p=>{p.setDefaultTimeout(10000);p.on('pageerror',e=>record.pageErrors.push(e.message));p.on('requestfailed',r=>record.failedRequests.push({url:r.url(),error:r.failure()}));p.on('request',r=>{if(new URL(r.url()).origin!==new URL(preview).origin)record.externalRequests.push(r.url());});});return ctx;
 }
 async function check(name,fn,url=caseAnalysis){const ctx=await context(),p=await ctx.newPage();try{await open(p,url);await fn(p,ctx);record.checks.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){record.checks.push({name,status:'FAIL',error:e.stack});await p.screenshot({path:path.join(out,'failure-'+record.checks.length+'.png'),fullPage:true}).catch(()=>{});console.log('FAIL '+name+' '+e.message);}finally{await ctx.close();save();}}
 try{
  if(process.env.EG_TEST_SHORT_DEMOS)await check('short paths open clean and sharing preserves the selected view',async(p,ctx)=>{
   const entry=pathname=>new URL(pathname,preview).href;
   await p.goto(entry('/'),{waitUntil:'networkidle'});
   assert.equal(p.url(),entry('/'));
   const enter=p.getByRole('link',{name:'Entrar',exact:true});
   assert.equal(await enter.count(),1);
   const route=p.locator('.graph-route');
   const graphStyle=()=>route.evaluate(node=>{const style=getComputedStyle(node);return {duration:style.animationDuration,iterations:style.animationIterationCount,playing:style.animationPlayState};});
   assert.deepEqual(await graphStyle(),{duration:'7s',iterations:'infinite',playing:'running'});
   assert.equal(await p.getByRole('button',{name:/Pausar|Retomar/}).count(),0);
   await p.emulateMedia({reducedMotion:'reduce'});
   assert.equal(await route.evaluate(node=>getComputedStyle(node).animationName),'none');
   await p.emulateMedia({reducedMotion:'no-preference'});
   await enter.focus();await p.keyboard.press('Enter');
   await p.waitForURL(entry('/aurora/'),{waitUntil:'networkidle'});
   await p.getByRole('heading',{name:'Mapa de dependências'}).waitFor();
   await p.goto(entry('/'),{waitUntil:'networkidle'});
   for(const [name,route] of [['Caso Stripe','/stripe/'],['Grupo Aurora','/aurora/'],['Governança de IA','/governanca/']]){
    assert.equal(await p.getByRole('link',{name:new RegExp(name)}).getAttribute('href'),route);
   }
   await open(p,entry('/stripe'));
   assert.equal(p.url(),entry('/stripe/'));
   assert(await p.getByRole('heading',{name:'Mapa de dependências'}).isVisible());
   assert.equal(await p.locator('.sidebar [data-view="lineage"]').getAttribute('aria-current'),'page');
   assert.equal(await p.locator('#graphScope').inputValue(),'all');
   assert(await p.locator('#graphTechnical').isChecked());
   await p.locator('.skip').focus();await p.keyboard.press('Enter');
   assert.equal(await p.evaluate(()=>document.activeElement.id),'main');
   const shared=new URL(await copy(p,ctx));
   assert.equal(shared.pathname,'/stripe/');
   assert.equal(shared.searchParams.get('eg_view'),'lineage');
   assert.equal(shared.searchParams.get('eg_change'),'CASE-001');
   assert.equal(shared.searchParams.get('eg_example'),null);
   assert.equal(shared.searchParams.get('eg_sim'),null);
   assert.equal(p.url(),entry('/stripe/'));
   const receiver=await ctx.newPage();
   await open(receiver,shared.href);
   assert(await receiver.getByRole('heading',{name:'Mapa de dependências'}).isVisible());
   await p.getByRole('button',{name:'Ver evidências',exact:true}).click();
   await p.waitForURL(url=>url.searchParams.get('eg_view')==='analysis');
   const reviewLink=await copy(p,ctx);
   await open(receiver,reviewLink);
   assert(await receiver.getByRole('heading',{name:/Stripe · referência de assinatura/}).isVisible());
   assert(await receiver.locator('#demoCaseSelect').isHidden());
   await receiver.close();
   await p.goBack();
   await p.getByRole('heading',{name:'Mapa de dependências'}).waitFor();
   assert.equal(p.url(),entry('/stripe/'));
   const caseNames=['Caso Stripe','Grupo Aurora','Governança de IA'];
   const sidebar=p.getByRole('navigation',{name:'Casos',exact:true});
   const assertSidebar=async current=>{
    assert.deepEqual(await sidebar.getByRole('link').allTextContents().then(labels=>labels.map(label=>label.replace(/^[^A-Za-z]+/,''))),caseNames);
    assert.equal(await sidebar.locator('[aria-current=page]').count(),1);
    assert(!(await p.locator('.sidebar .company').isVisible()));
    assert.match(await p.locator('.topbar').innerText(),current==='Caso Stripe'?/Stripe/:/Grupo Aurora/);
    const active=caseLink(p,current);
    assert.equal(await active.getAttribute('aria-current'),'page');
    assert.equal(await p.getByRole('link',{name:'EvidentGraph · Início'}).getAttribute('href'),'/');
   };
   await assertSidebar('Caso Stripe');
   await caseLink(p,'Grupo Aurora').click();
   await p.waitForURL(entry('/aurora/'),{waitUntil:'networkidle'});
   assert.equal(p.url(),entry('/aurora/'));
   assert(await p.getByRole('heading',{name:'Mapa de dependências'}).isVisible());
   await assertSidebar('Grupo Aurora');
   await caseLink(p,'Caso Stripe').click();
   await p.waitForURL(entry('/stripe/'),{waitUntil:'networkidle'});
   await caseLink(p,'Governança de IA').click();
   await p.waitForURL(entry('/governanca/'),{waitUntil:'networkidle'});
   await assertSidebar('Governança de IA');
   assert.equal(p.url(),entry('/governanca/'));
   const panel=p.locator('#governanceView');
   await panel.getByRole('heading',{name:'Leitura de CPF por um agente'}).waitFor();
   assert(await p.locator('#workspaceLabel').isHidden());
   assert.equal(await p.getByRole('navigation',{name:'Navegação principal'}).count(),0);
   assert.equal(new URL(await copy(p,ctx)).searchParams.get('eg_view'),'governance');
   assert.equal(p.url(),entry('/governanca/'));
   await panel.getByLabel('Cenário',{exact:true}).selectOption('modelo');
   await p.waitForURL(url=>url.searchParams.get('eg_governance_case')==='modelo');
   const governanceCaseURL=p.url();
   assert(await panel.getByRole('heading',{name:'Ativos no mapa do Grupo Aurora'}).isVisible());
   await panel.locator('#governance-assets a').first().click();
   await p.waitForURL(url=>url.pathname==='/aurora/'&&url.searchParams.get('eg_governance_case')==='modelo');
   await p.waitForFunction(()=>window.EGNavigation&&EGGraph.snapshot().root==='agent-dados-previsao');
   assert(await p.getByRole('heading',{name:'Mapa de dependências'}).isVisible());
   await assertSidebar('Grupo Aurora');
   assert(await p.getByRole('navigation',{name:'Navegação principal'}).isVisible());
   assert.equal(new URL(await caseLink(p,'Governança de IA').getAttribute('href'),p.url()).searchParams.get('eg_governance_case'),'modelo');
   await p.goBack();
   await panel.getByRole('heading',{name:'Indisponibilidade de um modelo'}).waitFor();
   assert.equal(p.url(),governanceCaseURL);
   assert(await p.locator('#workspaceLabel').isHidden());
   await caseLink(p,'Caso Stripe').click();
   await p.waitForURL(entry('/stripe/'),{waitUntil:'networkidle'});
   await p.getByRole('link',{name:'EvidentGraph · Início'}).click();
   await p.waitForURL(entry('/'),{waitUntil:'networkidle'});
  },preview);
  if(process.env.EG_TEST_SHORT_DEMOS)await check('entry navigation is correct before the demo data loads',async p=>{
   const entry=path=>new URL(path,preview).href;
   const dataScript=/\/(?:caso-stripe|preview-m2)\/data\.js(?:[?]|$)/;
   const map='Mapa de dependências';
   const review='Análises de mudança';
   const governance='Governança de IA';
   const destinations=[
    {path:'/stripe/',card:'Caso Stripe',current:'Caso Stripe',breadcrumb:map,heading:map},
    {path:'/aurora/',card:'Grupo Aurora',current:'Grupo Aurora',breadcrumb:map,heading:map},
    {path:'/governanca/',card:governance,current:governance,breadcrumb:governance,heading:'Leitura de CPF por um agente'},
    {path:'/stripe/?eg_view=analysis&eg_example=explicit-null',current:'Caso Stripe',breadcrumb:review,heading:/Stripe · referência de assinatura/,example:'explicit-null'},
    {path:'/governanca/?eg_view=governance&eg_governance_case=modelo',current:governance,breadcrumb:governance,heading:'Indisponibilidade de um modelo'},
   ];
   for(const destination of destinations){
    if(destination.card)await p.goto(entry('/'),{waitUntil:'networkidle'});
    let releaseData, requestContinued;
    const heldData=new Promise(resolve=>{releaseData=resolve;});
    const waitForRelease=route=>{
     requestContinued=heldData.then(()=>route.continue());
     return requestContinued;
    };
    await p.route(dataScript,waitForRelease);
    try{
     const navigate=async()=>{
      if(destination.card){
       await p.getByRole('region',{name:'Casos para explorar',exact:true}).getByRole('link',{name:destination.card,exact:true}).click({noWaitAfter:true});
       await p.waitForURL(entry(destination.path),{waitUntil:'commit'});
      }else{
       assert.equal((await p.goto(entry(destination.path),{waitUntil:'commit'})).status(),200);
      }
     };
     await Promise.all([p.waitForRequest(dataScript),navigate()]);
     const breadcrumb=p.locator('#breadcrumb');
     await breadcrumb.waitFor({state:'visible'});
     assert(!(await p.evaluate(()=>window.EG_READY===true)),destination.path);
     assert(await p.locator('#loadStatus').isVisible(),destination.path);
     assert.equal((await breadcrumb.textContent()).trim(),destination.breadcrumb,destination.path);

     const cases=p.getByRole('navigation',{name:'Casos',exact:true});
     assert.equal(await cases.getByRole('link').count(),3,destination.path);
     for(const name of ['Caso Stripe','Grupo Aurora',governance]){
      assert(await cases.getByRole('link',{name,exact:true}).isVisible(),name);
     }
     assert.equal(await cases.locator('[aria-current="page"]').count(),1,destination.path);
     assert.equal(await caseLink(p,destination.current).getAttribute('aria-current'),'page',destination.path);
     const workspace=p.getByRole('navigation',{name:'Navegação principal',exact:true});
     if(destination.current===governance){
      assert.equal(await workspace.count(),0,destination.path);
      assert(await p.locator('#workspaceLabel').isHidden(),destination.path);
     }else{
      const active=workspace.getByRole('button',{name:destination.breadcrumb,exact:true});
      assert(await active.isVisible(),destination.path);
      assert.equal(await active.getAttribute('aria-current'),'page',destination.path);
     }
     if(destination.current==='Caso Stripe'){
      assert.equal(await p.locator('#contextName').innerText(),'Stripe');
      assert.equal(await p.locator('#workspaceEnvironment').innerText(),'Contratos públicos');
     }
     assert.equal(p.url(),entry(destination.path));
    }finally{
     releaseData();
     try{await requestContinued;}
     finally{await p.unroute(dataScript,waitForRelease);}
    }
    await p.waitForFunction(()=>window.EG_READY&&window.EGNavigation);
    await p.getByRole('heading',{name:destination.heading,exact:true}).waitFor();
    assert(await p.locator('#loadStatus').isHidden(),destination.path);
    if(destination.example){
     assert(await p.locator('#demoCaseSelect').isVisible());
     assert.equal(await p.locator('#demoCaseSelect').inputValue(),destination.example);
    }
    await p.waitForLoadState('networkidle');
   }
  },preview);
  await check('Stripe starts with a review workflow and keeps the demonstration guide closed',async(p,ctx)=>{
   const review=p.getByRole('region',{name:'Revisão da mudança',exact:true});
   assert.equal(await review.getAttribute('id'),'stripeReviewHeader');
   await review.getByRole('heading',{name:/Stripe · referência de assinatura/}).waitFor();
   assert(await review.getByText('Validação pendente',{exact:true}).isVisible());
   const order=await review.evaluate(header=>{
    const map=document.querySelector('#lineageView .graph-workspace');
    return Boolean(header.compareDocumentPosition(map)&Node.DOCUMENT_POSITION_FOLLOWING);
   });
   assert(order);
   const prepare=review.getByRole('button',{name:'Preparar validação',exact:true});
   const guideButton=p.getByRole('button',{name:'Guia da demonstração',exact:true});
   const validation=p.locator('#caseValidationDialog');
   const guide=p.locator('#caseDemoDialog');
   const narrative=p.getByRole('heading',{name:'Por que a fatura apareceu sem assinatura?',exact:true});
   assert(await validation.isHidden());
   assert(await guide.isHidden());
   assert(await narrative.isHidden());
   await prepare.focus();
   await p.keyboard.press('Enter');
   const validationDialog=p.getByRole('dialog',{name:'Preparar validação',exact:true});
   assert.equal(await validationDialog.getAttribute('id'),'caseValidationDialog');
   await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(p.url()).origin});
   await validationDialog.getByRole('button',{name:'Copiar checklist',exact:true}).click();
   await p.waitForFunction(async()=>/GET\s+\/v1\/invoices\/\{invoice\}/.test(await navigator.clipboard.readText()));
   await p.keyboard.press('Escape');
   assert(await validation.isHidden());
   assert(await prepare.evaluate(button=>button===document.activeElement));

   await guideButton.focus();
   await p.keyboard.press('Enter');
   const demoGuide=p.getByRole('dialog',{name:'Guia da demonstração',exact:true});
   assert.equal(await demoGuide.getAttribute('id'),'caseDemoDialog');
   assert(await demoGuide.getByRole('heading',{name:'Guia da demonstração',level:2,exact:true}).isVisible());
   assert(await demoGuide.getByRole('heading',{name:'Por que a fatura apareceu sem assinatura?',level:3,exact:true}).isVisible());
   assert.match(await demoGuide.innerText(),/setas tracejadas ligam o contrato ao campo descrito.*contínuas ligam o código ao campo/s);
   await p.keyboard.press('Escape');
   assert(await guide.isHidden());
   assert(await guideButton.evaluate(button=>button===document.activeElement));
   assert.equal(new URL(p.url()).searchParams.get('eg_sim'),null);

   await p.getByRole('button',{name:'Ver evidências',exact:true}).click();
   await p.waitForURL(url=>url.searchParams.get('eg_view')==='analysis');
   await p.getByRole('heading',{name:/Stripe · referência de assinatura/}).waitFor();
   assert(await p.locator('#demoCaseSelect').isHidden());
   await showResults(p);
   assert.equal(await p.locator('#demoCaseSelect').inputValue(),'subscription-id');
  },caseURL);
  await check('Stripe contextual help previews on hover and opens beside its control without navigating',async()=>{
   for(const width of [1440,390,320]){
    const viewport={width,height:900};
    const ctx=await context(viewport);
    try{
     const p=await ctx.newPage();
     await open(p,caseURL);
     const review=p.getByRole('region',{name:'Revisão da mudança',exact:true});
     const status=caseHelpButton(review,'status');
     assert(await status.isVisible());
     assert(await caseHelpButton(review,'contract').isVisible());
     assert(await caseHelpButton(review,'impact').isVisible());
     assert.equal(await p.locator('#caseHelp:popover-open').count(),0);
     if(width===1440){
      const prepare=review.getByRole('button',{name:'Preparar validação',exact:true});
      await prepare.focus();
      await status.hover();
      await p.locator('#caseHelp:popover-open').waitFor({state:'visible'});
      assert(await prepare.evaluate(button=>button===document.activeElement));
     }
     const help=await openCaseHelp(p,status);
     assert.match(await help.innerText(),/validar|validação/i);
     const panel=await help.boundingBox(),anchor=await status.boundingBox();
     const horizontalGap=Math.max(0,panel.x-anchor.x-anchor.width,anchor.x-panel.x-panel.width);
     const verticalGap=Math.max(0,panel.y-anchor.y-anchor.height,anchor.y-panel.y-panel.height);
     assert(Math.hypot(horizontalGap,verticalGap)<=32,'O popover deve permanecer junto ao controle.');
     assert(panel.x>=0&&panel.y>=0&&panel.x+panel.width<=viewport.width+1&&panel.y+panel.height<=viewport.height+1);
     await closeCaseHelp(p,status);
     if(width===1440){
      await openCaseHelp(p,status);
      await status.click();
      await help.waitFor({state:'hidden'});
      await openCaseHelp(p,status);
      await review.getByRole('heading',{level:1}).click();
      await help.waitFor({state:'hidden'});
     }

     const map=p.locator('#lineageView');
     assert(await caseHelpButton(map,'map').isVisible());
     const versions=caseHelpButton(map,'versions');
     await versions.focus();
     await p.keyboard.press('Enter');
     await p.locator('#caseHelp:popover-open').waitFor({state:'visible'});
     await closeCaseHelp(p,versions);
    }finally{await ctx.close();}
   }
  },caseURL);
  await check('Stripe explains the graph and opens the contract source on desktop and mobile',async()=>{
   for(const width of [1440,390]){
    const ctx=await context({width,height:900});
    try{
     const p=await ctx.newPage();
     await open(p,caseURL);
     const map=p.locator('#lineageView');
     await map.getByRole('heading',{name:'Mapa de dependências',exact:true}).waitFor();
     if(width===390){
      await map.getByRole('button',{name:/Lista de conexões/}).click();
      await map.locator('[data-explore-row="field-before"]').getByRole('button',{name:'Assinatura na fatura',exact:true}).click();
     }else{
      const field=map.locator('[data-node="field-before"]');
      assert.match(await field.getAttribute('aria-label'),/^Assinatura na fatura, Campo da resposta/);
      await field.click();
     }
     const inspector=map.locator('#graphInspector');
     await inspector.getByRole('heading',{name:'Assinatura na fatura',exact:true}).waitFor();
     assert.equal(await inspector.locator('.inspector-type').innerText(),'Campo da resposta');
     assert.equal(await inspector.locator('.case-field-name code').innerText(),'subscription');
     assert.doesNotMatch(await inspector.innerText(),/qual assinatura gerou a fatura/);
     await p.waitForURL(url=>url.searchParams.get('eg_asset')==='field-before');
     const assetHelp=caseHelpButton(inspector,'asset');
     assert.match(await (await openCaseHelp(p,assetHelp)).innerText(),/qual assinatura gerou a fatura/);
     await closeCaseHelp(p,assetHelp);
     for(const label of ['Responsável','Processo','Ambiente']){
      assert(await inspector.getByText(label,{exact:true}).isHidden());
     }
     await inspector.getByRole('button',{name:'Ver fonte do contrato',exact:true}).click();
     const detail=p.locator('#detailDialog');
     await detail.getByRole('heading',{name:'Assinatura na fatura',exact:true}).waitFor();
     assert.doesNotMatch(await detail.innerText(),/qual assinatura gerou a fatura/);
     assert.equal(await detail.locator('.case-field-name code').innerText(),'subscription');
     await p.waitForURL(url=>url.searchParams.get('eg_detail')==='field-before');
     const evidenceHelp=caseHelpButton(detail,'asset');
     assert.match(await (await openCaseHelp(p,evidenceHelp)).innerText(),/qual assinatura gerou a fatura/);
     await closeCaseHelp(p,evidenceHelp);
     assert(await detail.isVisible());
     const evidence=detail.locator('[data-evidence-id="contract-before"]');
     const disclosure=evidence.getByText('Ver registro técnico do contrato',{exact:true});
     assert(await disclosure.isVisible());
     assert.equal(await evidence.evaluate(item=>item.open),false);
     assert(await evidence.locator('pre').isHidden());
     await disclosure.click();
     assert(await evidence.locator('pre').isVisible());
    }finally{await ctx.close();}
   }
  },caseURL);
  await check('Stripe compares both contracts by default and restores the selected version from its URL',async p=>{
   const stripeEntry=process.env.EG_TEST_SHORT_DEMOS?new URL('/stripe/',caseURL).href:caseURL;
   const acacia='2025-02-24.acacia',basil='2025-03-31.basil';
   const fields=[
    ['field-before','subscription'],
    ['field-after','parent.subscription_details.subscription'],
   ];
   await open(p,stripeEntry);
   const map=p.locator('#lineageView');
   const version=map.getByRole('combobox',{name:'Versões no mapa',exact:true});
   assert.equal(await version.getAttribute('id'),'caseVersion');
   assert.equal(await version.evaluate(select=>select.tagName),'SELECT');
   assert.deepEqual(await version.locator('option').evaluateAll(options=>options.map(option=>option.value)),['',acacia,basil]);
   assert.equal(await version.inputValue(),'');
   const node=id=>map.locator(`[data-node="${id}"]`);
   for(const [id,rawPath] of fields){
    const pathLabel=node(id).locator('.stripe-field-path');
    await pathLabel.waitFor({state:'visible'});
    assert.equal(await pathLabel.textContent(),rawPath);
   }
   assert.equal(await map.locator('.stripe-field-path:visible').count(),2);
   assert.equal(await map.locator('[data-node]').count(),4);
   assert.equal(await map.locator('[data-edge]').count(),2);
   assert(await map.locator('.stripe-node-flag--change').isVisible());

   const marker=map.locator('.stripe-node-flag--failure');
   const failure=map.locator('#caseMapFailure');
   const openTest=failure.getByRole('button',{name:'Ver teste da quebra',exact:true});
   assert(await marker.isHidden());
   assert(await failure.isHidden());
   const simulation=map.getByText('Simulação · Faturas fictícias',{exact:true});
   assert(await simulation.isHidden());
   await showMapSimulation(p);
   assert(await simulation.isVisible());
   assert.equal(await map.locator('[data-node]').count(),6);
   assert.equal(await map.locator('[data-edge]').count(),4);
   assert(await marker.isVisible());
   await version.selectOption(acacia);
   assert(await node('field-before').isVisible());
   assert(await node('field-after').isHidden());
   assert(await node('response-after').isHidden());
   assert(await marker.isHidden());
   assert(await failure.isHidden());

   await version.selectOption(basil);
   await p.waitForURL(url=>url.searchParams.get('eg_version')===basil);
   assert(await node('field-before').isHidden());
   assert(await node('response-before').isHidden());
   assert(await node('demo-legacy').isHidden());
   assert(await node('field-after').isVisible());
   assert(await marker.isHidden());
   assert(await failure.isVisible());
   assert.doesNotMatch(await failure.innerText(),/código antigo mostrou “Sem assinatura” para uma fatura fictícia vinculada a uma assinatura/);
   const failureHelp=caseHelpButton(failure,'failure');
   assert.match(await (await openCaseHelp(p,failureHelp)).innerText(),/código antigo mostrou “Sem assinatura” para uma fatura fictícia vinculada a uma assinatura/);
   await closeCaseHelp(p,failureHelp);
   const link=p.url();
   await node('field-after').click();
   await map.getByRole('button',{name:'Focar contrato desta versão',exact:true}).click();
   assert.equal(await version.inputValue(),basil);
   assert(await node('field-after').isVisible());
   assert(await node('field-before').isHidden());
   assert.equal(await p.evaluate(()=>EGGraph.snapshot().selected),'response-after');
   await openTest.click();
   const divergence=p.locator('#consumerDemo .demo-run.differs');
   await divergence.waitFor({state:'visible'});
   assert.match(await divergence.innerText(),/Sem assinatura.*terminou sem exceção/s);

   const mobile=await context({width:390,height:900});
   try{
    const page=await mobile.newPage();
    const mobileMap=page.locator('#lineageView');
    const showList=()=>mobileMap.getByRole('button',{name:/Lista de conexões/}).click();
    const row=id=>mobileMap.locator(`[data-explore-row="${id}"]`);
    await open(page,stripeEntry);
    await showList();
    for(const [id,rawPath] of fields)assert(await row(id).getByText(rawPath,{exact:true}).isVisible());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

    await open(page,link);
    assert.equal(await mobileMap.getByRole('combobox',{name:'Versões no mapa',exact:true}).inputValue(),basil);
    await showList();
    assert(await row('field-before').isHidden());
    assert(await row('field-after').getByText(fields[1][1],{exact:true}).isVisible());
    assert(await row('demo-migrated').isVisible());
    assert.equal(new URL(page.url()).searchParams.get('eg_sim'),'1');
    await page.getByRole('button',{name:'Ocultar simulação',exact:true}).click();
    await page.waitForURL(url=>!url.searchParams.has('eg_sim'));
    assert(await row('demo-migrated').isHidden());
    assert(await row('field-after').isVisible());
    assert.equal(new URL(page.url()).searchParams.get('eg_version'),basil);
   }finally{await mobile.close();}
  },caseURL);
  await check('all nine examples keep selection and outcomes in a copied link opened in a fresh context',async(p,ctx)=>{
   await showResults(p);
   const ids=await p.locator('#demoCaseSelect option').evaluateAll(options=>options.map(o=>o.value));assert.equal(ids.length,9);
   for(const id of ids){await example(p,id);const before=await state(p);assert.equal(before.id,id);const url=await copy(p,ctx);assert.equal(new URL(url).searchParams.get('eg_example'),id);
    const receiver=await context();try{const fresh=await receiver.newPage();await open(fresh,url);assert.deepEqual(await state(fresh),before);if(id==='optional-omitted')await fresh.locator('#consumerDemo').screenshot({path:path.join(out,'exemplo-compartilhado.png')});}finally{await receiver.close();}
   }
  });
  await check('example survives back forward reload and a shared simulated-reader evidence',async(p,ctx)=>{
   await showResults(p);
   await example(p,'optional-omitted');await example(p,'explicit-null');await p.goBack();await p.waitForFunction(()=>document.querySelector('#demoCaseSelect').value==='optional-omitted');
   await p.goForward();await p.waitForFunction(()=>document.querySelector('#demoCaseSelect').value==='explicit-null');await p.reload({waitUntil:'networkidle'});assert.equal(await p.locator('#demoCaseSelect').inputValue(),'explicit-null');
   await p.locator('[data-demo-detail="demo-migrated"]').click();await p.locator('[data-evidence-id="demo-evidence-migrated"] summary').click();await p.waitForFunction(()=>location.search.includes('eg_evidence='));
   const url=await copy(p,ctx,'copyDetailLink'),receiver=await context();try{const fresh=await receiver.newPage();await open(fresh,url);assert.equal(await fresh.locator('#demoCaseSelect').inputValue(),'explicit-null');assert.equal(await fresh.locator('[data-evidence-id][open]').getAttribute('data-evidence-id'),'demo-evidence-migrated');await fresh.keyboard.press('Escape');await fresh.reload({waitUntil:'networkidle'});assert(!await fresh.locator('#detailDialog').isVisible());assert.equal(await fresh.locator('#demoCaseSelect').inputValue(),'explicit-null');}finally{await receiver.close();}
  });
  await check('unknown examples show a clear fallback and do not leak into Aurora',async p=>{
   await open(p,caseAnalysis+'&eg_example=unavailable-example');assert.equal(await p.locator('#demoCaseSelect').inputValue(),'subscription-id');assert.match(await p.locator('#demoLinkStatus').innerText(),/não foi encontrado/);assert.equal(new URL(p.url()).searchParams.get('eg_example'),'subscription-id');
   await p.reload({waitUntil:'networkidle'});
   assert(await p.locator('#demoCaseSelect').isVisible());
   assert.equal(await p.locator('#demoCaseSelect').inputValue(),'subscription-id');
   await example(p,'explicit-null');assert.equal(await p.locator('#demoLinkStatus').innerText(),'');await caseLink(p,'Grupo Aurora').click();await p.waitForURL(url=>url.pathname===new URL(preview).pathname,{waitUntil:'networkidle'});
   assert.equal(await p.locator('#demoCaseSelect').count(),0);assert.equal(new URL(p.url()).searchParams.get('eg_example'),null);assert.match(await p.locator('#workspaceEnvironment').innerText(),/fictícios/);
  });
  await check('320 and 390 pixel analysis keeps owner and actions beside each consumer',async()=>{
   for(const width of [320,390]){const ctx=await context({width,height:900});try{const p=await ctx.newPage();await open(p,analysis);const row=p.locator('#consumerRows tr').first();assert.match(await row.innerText(),/Serviço de pedidos/);assert.match(await row.innerText(),/Equipe Comercial/);
    const bounds=await row.evaluate(r=>({viewport:innerWidth,document:document.documentElement.scrollWidth,scroll:r.closest('.table-scroll').scrollWidth,client:r.closest('.table-scroll').clientWidth,parts:[r.children[2],r.querySelector('[data-detail]'),r.querySelector('[data-return-graph]')].map(e=>{const x=e.getBoundingClientRect();return {left:x.left,right:x.right};})}));
    assert(bounds.document<=width+1);assert(bounds.scroll<=bounds.client+1);assert(bounds.parts.every(x=>x.left>=0&&x.right<=width));
    assert.match(await p.locator('.consumer-table').ariaSnapshot(),/columnheader "Responsável"/);await row.screenshot({path:path.join(out,'consumidor-celular-'+width+'.png')});
    await row.locator('[data-check]').check();await row.locator('[data-detail]').click();assert.match(await p.locator('#detailBody').innerText(),/Equipe Comercial/);assert(await p.locator('#detailBody [data-check]').isChecked());await p.keyboard.press('Escape');
    await p.locator('#sortName').click();assert.equal(await p.locator('#sortName').evaluate(e=>e.closest('th').getAttribute('aria-sort')),'ascending');await p.locator('#search').fill('Serviço de pedidos');assert.equal(await p.locator('#consumerRows tr').count(),1);await p.locator('#consumerRows [data-return-graph]').click();assert(await p.locator('#graphViewport').isVisible());
   }finally{await ctx.close();}}
  },analysis);
  await check('review buttons focus the contracts, example and overview at their reading positions',async()=>{
   for(const width of [1440,390]){const ctx=await context({width,height:900});try{const p=await ctx.newPage();await open(p,caseAnalysis);
    for(const [name,target] of [['Comparar contratos','contractComparisonTitle'],['Ver resultados simulados','consumerDemoTitle']]){
      await p.getByRole('button',{name,exact:true}).click();
      assert.equal(await p.evaluate(()=>document.activeElement.id),target);
      const box=await p.locator('#'+target).boundingBox();
      const atEnd=await p.evaluate(()=>Math.abs(scrollY-(document.documentElement.scrollHeight-innerHeight))<=1);
      assert(box.y>=0&&box.y+box.height<=900&&(box.y<45||atEnd));
    }
    await p.locator('[data-view="lineage"]').click();
    await p.getByRole('button',{name:'Ver evidências',exact:true}).click();
    assert.equal(await p.evaluate(()=>document.activeElement.id),'conclusionTitle');
    const overview=await p.locator('#conclusionTitle').boundingBox();
    assert(overview.y>=0&&overview.y+overview.height<=900);
    await p.screenshot({path:path.join(out,'comparacao-foco-'+width+'.png')});
   }finally{await ctx.close();}}
  });
  await check('posterior contract and adapted reader return to their comparison without inventing consumers',async p=>{
   await showResults(p);
   for(const [name,returnTitle,target] of [
    ['Examinar contrato posterior','Ver comparação dos contratos','contractComparisonTitle'],
    ['Examinar leitor adaptado','Ver resultados do exemplo','consumerDemoTitle'],
   ]){
    await p.getByRole('button',{name,exact:true}).click();
    assert(!/Não há revisão de mudança disponível/.test(await p.locator('#detailBody').innerText()));
    assert(!await p.locator('#detailSourceNote').isVisible());
    const back=p.locator('#detailDialog').getByRole('button',{name:returnTitle,exact:true});
    assert.equal(await back.getAttribute('data-case-return'),target);
    await back.click();
    assert(!await p.locator('#detailDialog').isVisible());
    assert.equal(await p.evaluate(()=>document.activeElement.id),target);
   }
   assert.deepEqual(await p.evaluate(()=>result.consumers),[]);assert.deepEqual(await p.evaluate(()=>data.coverage),[]);assert.equal(await p.evaluate(()=>data.provenance.facts.consumer_runtime_result),'NOT_VERIFIED');
  });
  await check('sidebar keyboard focus contrasts on its dark background and accessible names retain visible labels',async p=>{
   for(const width of [1440,390]){await p.setViewportSize({width,height:900});await open(p,preview);const measurements=[];
    for(let i=0;i<25;i++){await p.keyboard.press('Tab');const value=await p.evaluate(()=>{const e=document.activeElement;if(!e.matches('.sidebar .nav'))return null;const s=getComputedStyle(e);return {text:e.innerText,outline:s.outlineColor,background:getComputedStyle(document.querySelector('.sidebar')).backgroundColor,visible:e.matches(':focus-visible')};});if(value){value.ratio=contrast(value.outline,value.background);assert(value.visible);assert(value.ratio>=3);measurements.push(value);if(measurements.length===4)break;}}
    assert.equal(measurements.length,4);record['focus_'+width]=measurements;await p.screenshot({path:path.join(out,'foco-menu-'+width+'.png')});
   }
   assert(await caseLink(p,'Caso Stripe').isVisible());await p.locator('[data-view="analysis"]').click();assert(await p.getByRole('button',{name:'Consumidor — ordenar por nome',exact:true}).isVisible());
  },preview);
  await check('shared Aurora details identify fictional data locally without relabelling public contracts',async(p,ctx)=>{
   await p.locator('[data-detail="svc-comercial-pedidos"]').click();const ev=p.locator('[data-evidence-id="obs:rel-order-customer"]');assert.match(await ev.locator('summary').innerText(),/Uso observado neste cenário fictício/);await ev.locator('summary').click();await p.waitForFunction(()=>location.search.includes('eg_evidence='));
   const url=await copy(p,ctx,'copyDetailLink'),receiver=await context();try{const fresh=await receiver.newPage();await open(fresh,url);assert.equal(await fresh.locator('#detailTitle').innerText(),'Serviço de pedidos');assert(await fresh.locator('#detailSourceNote').isVisible());assert.equal(await fresh.locator('#detailSourceNote').innerText(),'Dados fictícios da demonstração');assert.equal(await fresh.locator('[data-evidence-id][open]').getAttribute('data-evidence-id'),'obs:rel-order-customer');await fresh.screenshot({path:path.join(out,'detalhe-ficticio-compartilhado.png')});}finally{await receiver.close();}
   await open(p,caseAnalysis);await p.getByRole('button',{name:'Examinar contrato posterior',exact:true}).click();assert(!await p.locator('#detailSourceNote').isVisible());assert.match(await p.locator('#detailBody').innerText(),/Documentação pública/);
  },analysis);
  await check('The shared cases menu opens manual AI governance with working graph links',async p=>{
   await p.setViewportSize({width:390,height:900});
   let releaseScript;
   const scriptGate=new Promise(resolve=>{releaseScript=resolve;});
   await p.route('**/api/governance/status',route=>route.fulfill({json:{available:false,providers:[]}}));
   await p.route('**/preview-m2/governance.js?*',async route=>{
    await scriptGate;
    await route.continue();
   });
   try{
    await caseLink(p,'Governança de IA').click({noWaitAfter:true});
    await p.waitForURL(url=>url.pathname===new URL(preview).pathname&&url.searchParams.get('eg_view')==='governance',{waitUntil:'commit'});
    // Force the core to become ready before the deferred governance script arrives.
    await p.waitForFunction(()=>window.EG_READY===true);
   }finally{releaseScript();}
   const panel=p.locator('#governanceView');
   await panel.getByRole('heading',{name:'Leitura de CPF por um agente'}).waitFor();
   assert.match(await panel.innerText(),/cenários e as fontes são fictícios/);
   assert.match(await panel.locator('#governance-facts').innerText(),/Envio ao modelo\s+UNKNOWN/);
   const send=panel.locator('#governance-facts li').filter({has:p.getByRole('heading',{name:'Envio ao modelo',exact:true})});
   assert.match(await send.locator('dl').innerText(),/Sem fonte registrada[\s\S]*Lacuna de evidência/);
   await panel.getByText('Assistente indisponível neste servidor.').waitFor();
   await panel.getByText('Configurar um provedor local',{exact:true}).click();
   assert(await panel.getByText('python -B evidence-graph/governance/serve.py --port 8765').isVisible());
   assert(await panel.locator('#governance-ask').isHidden());
   const select=panel.getByLabel('Cenário',{exact:true});
   await select.focus();
   await p.keyboard.press('ArrowDown');
   await p.waitForURL(url=>url.searchParams.get('eg_governance_case')==='modelo');
   assert.match(await panel.locator('#governance-facts').innerText(),/Fallback de svc-operacoes-reposicao\s+.*UNKNOWN/);
   const fallback=panel.locator('#governance-facts li').filter({has:p.getByRole('heading',{name:'Fallback de svc-operacoes-reposicao',exact:true})});
   assert.match(await fallback.locator('dl').innerText(),/Configuração[\s\S]*Parcial/);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await select.focus();
   await p.keyboard.press('Tab');
   await p.keyboard.press('Enter');
   await p.waitForFunction(()=>window.EGNavigation&&EGGraph.snapshot().root==='agent-dados-previsao');
   assert(await p.locator('#lineageView').isVisible());
   await p.goBack();
   await panel.getByRole('heading',{name:'Indisponibilidade de um modelo'}).waitFor();
   await panel.getByText('Assistente indisponível neste servidor.').waitFor();
   assert(await p.locator('#workspaceLabel').isHidden());
   assert.equal(await p.getByRole('navigation',{name:'Navegação principal'}).count(),0);
   await caseLink(p,'Grupo Aurora').click();
   await p.getByRole('heading',{name:'Mapa de dependências'}).waitFor();
   await p.locator('[data-view="analysis"]').click();
   const navigation=caseLink(p,'Governança de IA');
   const bounds=await navigation.boundingBox();
   assert(bounds.x>=0&&bounds.x+bounds.width<=390);
   await navigation.click();
   await panel.getByRole('heading',{name:'Leitura de CPF por um agente'}).waitFor();
   await p.screenshot({path:path.join(out,'governanca-celular.png'),fullPage:true});
  });
  await check('shared model-change and revocation cases show scoped evidence and open the same graph',async p=>{
   const panel=p.locator('#governanceView');
   await panel.getByRole('heading',{name:'Troca de modelo em produção'}).waitFor();
   const facts=panel.locator('#governance-facts');
   assert.match(await facts.innerText(),/homologação/i);
   assert.match(await facts.innerText(),/UNKNOWN.*produção/i);
   const select=panel.getByLabel('Cenário',{exact:true});
   assert.equal(await select.inputValue(),'troca-modelo');
   await select.selectOption('revogacao');
   await p.waitForURL(url=>url.searchParams.get('eg_governance_case')==='revogacao');
   await p.reload({waitUntil:'networkidle'});
   await panel.getByRole('heading',{name:'Revogação de leitura de CPF'}).waitFor();
   assert.match(await facts.innerText(),/negad|negou|recusad/i);
   assert.match(await facts.innerText(),/UNKNOWN/);
   await panel.locator('#governance-assets').getByRole('link').first().click();
   await p.waitForFunction(()=>window.EGNavigation&&EGGraph.snapshot().root==='agent-comercial');
   assert(await p.locator('#lineageView').isVisible());
   assert.equal(new URL(p.url()).searchParams.get('eg_governance_case'),'revogacao');
   await p.reload({waitUntil:'networkidle'});
   await caseLink(p,'Governança de IA').click();
   await panel.getByRole('heading',{name:'Revogação de leitura de CPF'}).waitFor();
   assert.equal(await select.inputValue(),'revogacao');
  },new URL('?eg_view=governance&eg_governance_case=troca-modelo',preview).href);
  await check('governance assistant posts the selected case and links only its evidence',async p=>{
   await p.route('**/api/governance/status',route=>route.fulfill({json:{available:true,model:'modelo-local'}}));
   let sent;
   await p.route('**/api/governance/ask',route=>{
    assert.equal(route.request().method(),'POST');
    assert.equal(route.request().headers()['x-eg-access-code'],undefined);
    sent=route.request().postDataJSON();
    return route.fulfill({json:{model:'modelo-local',evidence_ids:['read','foreign-fact','policy-initiator','read'],message:'<strong>Texto literal</strong>'}});
   });
   await caseLink(p,'Governança de IA').click();
   const panel=p.locator('#governanceView');
   const question=panel.getByLabel('Pergunta sobre o cenário');
   await question.fill('Qual etapa foi registrada?');
   assert(await panel.getByLabel('Provedor de IA').isHidden());
   assert.equal(await panel.locator('input[type=password]').count(),0);
   await panel.getByRole('button',{name:'Consultar assistente'}).click();
   await panel.getByText('Modelo usado · modelo-local').waitFor();
   assert.deepEqual(sent,{case_id:'cpf',question:'Qual etapa foi registrada?'});
   assert.equal(await panel.locator('#governance-answer-message').innerText(),'<strong>Texto literal</strong>');
   assert.equal(await panel.locator('#governance-answer-message strong').count(),0);
   const sources=panel.getByRole('list',{name:'Fontes da resposta'});
   assert.deepEqual(await sources.getByRole('link').allTextContents(),['Leitura do campo','Permissão de quem iniciou']);
   await sources.getByRole('link',{name:'Leitura do campo'}).click();
   assert.match(await p.locator(':target').innerText(),/O serviço retornou o campo ao agente/);
   await panel.getByLabel('Cenário',{exact:true}).selectOption('modelo');
   assert(await panel.locator('#governance-answer').isHidden());
  },analysis);
  await check('Stripe and Aurora use the same assistant with the selected evidence and clear replies on scope change',async p=>{
   const provider={id:'gemini',label:'Gemini',model:'gemini-demo'};
   const cases=JSON.parse(fs.readFileSync(path.join(__dirname,'../governance/demo-scenarios.json'),'utf8')).cases;
   const selected={ 'stripe-subscription-id':'after-legacy', 'aurora-CHG-001':'consumer-svc-comercial-pedidos' };
   const sent=[];
   await p.route('**/api/governance/status',route=>route.fulfill({json:{available:true,providers:[provider],default_provider:'gemini'}}));
   await p.route('**/api/governance/ask',route=>{
    const body=route.request().postDataJSON();
    sent.push(body);
    assert(selected[body.case_id]);
    return route.fulfill({json:{provider:'gemini',model:provider.model,evidence_ids:[selected[body.case_id],'other-case'],message:'Consulta de teste'}});
   });
   for(const [scope,url,id,selectionId,changed] of [
    ['stripe',caseAnalysis,'stripe-subscription-id','#demoCaseSelect','explicit-null'],
    ['aurora',new URL('?eg_view=lineage&eg_change=CHG-001',preview).href,'aurora-CHG-001','#graphChange','CHG-002'],
   ]){
    await open(p,url);
    if(scope==='stripe')await showResults(p);
    const card=p.locator('[data-assistant-mount='+scope+'] .assistant-card:visible');
    const scenario=cases.find(item=>item.id===id);
    await card.locator('.assistant-heading').click();
    const question=card.getByLabel('Pergunta sobre o cenário');
    await question.waitFor();
    assert.equal(await question.inputValue(),scenario.question);
    assert.equal(await card.getByText('Assistente disponível.',{exact:true}).count(),0);
    await card.getByRole('button',{name:'Consultar assistente'}).click();
    await card.getByText('Consulta de teste',{exact:true}).waitFor();
    const sources=card.getByRole('list',{name:'Fontes da resposta'}).getByRole('link');
    const fact=scenario.facts.find(item=>item.id===selected[id]);
    assert.deepEqual(await sources.allTextContents(),[fact.label]);
    const cited=new URL(await sources.first().getAttribute('href'),p.url());
    const expected=new URL(fact.href,url);
    assert.equal(cited.origin,expected.origin);
    assert.equal(cited.hash,expected.hash);
    assert([expected.pathname,new URL(url).pathname].includes(cited.pathname));
    for(const [key,value] of expected.searchParams)assert.equal(cited.searchParams.get(key),value);
    await p.locator(selectionId).selectOption(changed);
    assert(await card.locator('#governance-answer').isHidden());
    const next=cases.find(item=>item.id===scope+"-"+changed);
    await card.getByText(next.title,{exact:true}).waitFor();
    assert.equal(await question.inputValue(),next.question);
   }
   assert.deepEqual(sent,Object.keys(selected).map(case_id=>({case_id,provider:'gemini',question:cases.find(item=>item.id===case_id).question})));
  },caseAnalysis);
  await check('configured AI providers switch on mobile and discard a late reply',async p=>{
   await p.setViewportSize({width:390,height:900});
   await p.addInitScript(()=>{
    const fetchRequest=window.fetch.bind(window);
    window.fetch=(resource,options)=>resource==='/api/governance/ask'
      ? fetchRequest(resource,{...options,signal:undefined}) : fetchRequest(resource,options);
   });
   const providers=[{id:'gemini',label:'Gemini',model:'gemini-demo'},{id:'openai',label:'OpenAI',model:'gpt-demo'}];
   await p.route('**/api/governance/status',route=>route.fulfill({json:{available:true,model:'gpt-demo',providers,default_provider:'openai'}}));
   let releaseGemini;
   const replyGate=new Promise(resolve=>{releaseGemini=resolve;});
   const sent=[];
   await p.route('**/api/governance/ask',async route=>{
    const payload=route.request().postDataJSON();
    sent.push(payload);
    const settings=providers.find(provider=>provider.id===payload.provider);
    assert(settings);
    if(payload.provider==='gemini')await replyGate;
    await route.fulfill({json:{provider:settings.id,model:settings.model,evidence_ids:['read'],message:'Resposta de '+settings.label}});
   });
   try{
    await open(p,analysis);
    await caseLink(p,'Governança de IA').click();
    const panel=p.locator('#governanceView');
    const question=panel.getByLabel('Pergunta sobre o cenário');
    const provider=panel.getByLabel('Provedor de IA');
    const submit=panel.getByRole('button',{name:'Consultar assistente'});
    const answer=panel.locator('#governance-answer');
    await question.fill('O que ficou registrado?');
    assert.equal(await provider.inputValue(),'openai');
    await submit.click();
    await panel.getByText('Modelo usado · OpenAI · gpt-demo').waitFor();
    await provider.focus();
    await p.keyboard.press('ArrowUp');
    assert.equal(await provider.inputValue(),'gemini');
    assert(await answer.isHidden());
    assert.equal(await panel.locator('#governance-answer-message').textContent(),'');
    assert.equal(await question.inputValue(),'O que ficou registrado?');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const gemini=p.waitForRequest(request=>request.url().endsWith('/api/governance/ask')&&request.postDataJSON().provider==='gemini');
    await submit.click();
    await gemini;
    await provider.selectOption('openai');
    await submit.click();
    await panel.getByText('Modelo usado · OpenAI · gpt-demo').waitFor();
    const delayed=p.waitForResponse(response=>response.url().endsWith('/api/governance/ask')&&response.request().postDataJSON().provider==='gemini');
    releaseGemini();
    await delayed;
    await p.waitForLoadState('networkidle');
    assert.equal(await panel.locator('#governance-answer-message').innerText(),'Resposta de OpenAI');
    assert.deepEqual(sent,['openai','gemini','openai'].map(id=>({case_id:'cpf',question:'O que ficou registrado?',provider:id})));
   }finally{releaseGemini();}
  },analysis);
  await check('AI providers without a default require an explicit choice',async p=>{
   const providers=[{id:'openai',label:'OpenAI',model:'gpt-demo'}];
   await p.route('**/api/governance/status',route=>route.fulfill({json:{available:true,providers}}));
   const sent=[];
   await p.route('**/api/governance/ask',route=>{
    sent.push(route.request().postDataJSON());
    return route.fulfill({json:{provider:'openai',model:'gpt-demo',evidence_ids:[],message:'Resposta de OpenAI'}});
   });
   await caseLink(p,'Governança de IA').click();
   const panel=p.locator('#governanceView');
   const provider=panel.getByLabel('Provedor de IA');
   const submit=panel.getByRole('button',{name:'Consultar assistente'});
   await panel.getByLabel('Pergunta sobre o cenário').fill('O que foi registrado?');
   assert.equal(await provider.inputValue(),'');
   assert.equal(await provider.locator('option:checked').textContent(),'Escolha um provedor');
   await submit.click();
   assert(await provider.evaluate(select=>select.validity.valueMissing));
   assert.deepEqual(sent,[]);
   await provider.selectOption('openai');
   await submit.click();
   await panel.getByText('Modelo usado · OpenAI · gpt-demo').waitFor();
   assert.deepEqual(sent,[{case_id:'cpf',question:'O que foi registrado?',provider:'openai'}]);
  },analysis);
  await check('public assistant preserves manual review at quota limits and links evidence on success',async p=>{
   const provider={id:'openai',label:'OpenAI',model:'gpt-demo'};
   const sent=[];
   await p.route('**/api/governance/status',route=>route.fulfill({json:{available:true,providers:[provider],default_provider:'openai'}}));
   await p.route('**/api/governance/ask',route=>{
    assert.equal(route.request().headers()['x-eg-access-code'],undefined);
    assert.equal(new URL(route.request().url()).origin,new URL(preview).origin);
    sent.push(route.request().postDataJSON());
    if(sent.length===1)return route.fulfill({status:429,json:{error:'quota_exceeded'}});
    if(sent.length===2)return route.fulfill({status:503,json:{error:'assistant_unavailable'}});
    return route.fulfill({json:{provider:'openai',model:'gpt-demo',evidence_ids:['read'],message:'Evidência de leitura disponível.'}});
   });
   await caseLink(p,'Governança de IA').click();
   const panel=p.locator('#governanceView');
   const submit=panel.getByRole('button',{name:'Consultar assistente'});
   const question=panel.getByLabel('Pergunta sobre o cenário');
   const status=panel.locator('#governance-answer-status');
   const facts=panel.locator('#governance-facts');
   const text='Qual registro comprova a leitura?';
   await submit.waitFor();
   assert.equal(await panel.locator('input[type=password]').count(),0);
   await question.fill(text);
   for(const message of [/Limite de consultas atingido/,/Assistente temporariamente indisponível/]){
    await submit.click();
    await panel.getByText(message).waitFor();
    assert.match(await status.innerText(),/fontes da revisão manual/);
    assert(await facts.isVisible());
    assert(await facts.getByRole('heading',{name:'Leitura do campo'}).isVisible());
    assert(await panel.locator('#governance-answer').isHidden());
   }
   await submit.click();
   await panel.getByText('Evidência de leitura disponível.').waitFor();
   const citation=panel.locator('#governance-answer-sources').getByRole('link',{name:'Leitura do campo'});
   assert.match(await citation.getAttribute('href'),/^#governance-fact-cpf-\d+$/);
   await citation.click();
   assert(await p.locator(':target').getByRole('heading',{name:'Leitura do campo'}).isVisible());
   const expected={case_id:'cpf',provider:'openai',question:text};
   assert.deepEqual(sent,[expected,expected,expected]);
  },analysis);
  if(documentary)await check('documentary-only mode supports comparison and return without a simulated example',async p=>{
   assert.equal(await p.locator('#consumerDemo').count(),0);assert.equal(new URL(p.url()).searchParams.get('eg_example'),null);assert(await p.locator('#caseSimulationLink').isHidden());await p.getByRole('button',{name:'Comparar contratos',exact:true}).focus();await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),'contractComparisonTitle');
   // A shorter page stops scrolling at its end; the focused title must still be fully visible.
   const destination=await p.locator('#contractComparisonTitle').evaluate(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,viewport:innerHeight,scroll:scrollY,maxScroll:document.documentElement.scrollHeight-innerHeight}));
   assert(destination.scroll>0);assert(destination.top>=0&&destination.bottom<=destination.viewport);assert(destination.top<45||Math.abs(destination.scroll-destination.maxScroll)<=1);record.documentaryDestination=destination;await p.screenshot({path:path.join(out,'comparacao-documental-foco.png')});
   await p.getByRole('button',{name:'Examinar contrato posterior',exact:true}).click();assert(!await p.locator('#detailSourceNote').isVisible());await p.locator('[data-case-return]').click();assert.equal(await p.evaluate(()=>document.activeElement.id),'contractComparisonTitle');assert.deepEqual(await p.evaluate(()=>result.consumers),[]);
  },new URL('?source=case&eg_view=analysis&eg_change=CASE-001&eg_example=explicit-null',documentary).href);
 }finally{await browser.close();record.finished=new Date().toISOString();save();}
 assert(record.checks.every(c=>c.status==='PASS'));assert.deepEqual(record.pageErrors,[]);assert.deepEqual(record.failedRequests,[]);assert.deepEqual(record.externalRequests,[]);
}
main().catch(e=>{record.error=e.stack;save();console.error(e.message);process.exitCode=1;});
