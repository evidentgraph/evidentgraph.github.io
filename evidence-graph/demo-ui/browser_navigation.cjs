'use strict';

async function switchWorkspace(page, source) {
 const selector=page.locator('#workspaceSource');
 if(await selector.count()){
  await selector.selectOption(source);
  await page.waitForURL(url=>url.searchParams.get('source')===source,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.EG_WORKSPACE_READY);
  return;
 }

 const menu=page.getByRole('navigation',{name:'Casos',exact:true});
 const label=source==='case'?'Caso Stripe':'Grupo Aurora';
 const link=menu.getByRole('link',{name:label,exact:true});
 const destination=new URL(await link.evaluate(node=>node.href));
 await link.click();
 await page.waitForURL(url=>url.origin===destination.origin&&url.pathname===destination.pathname,{waitUntil:'networkidle'});
 await page.waitForFunction(()=>window.EG_READY&&window.EGNavigation);
}

module.exports={switchWorkspace};
