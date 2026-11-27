/* Capture the actual running workspace into the report's existing image slots. */
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('C:/Users/shrav/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.resolve(__dirname, '../..');
const out = path.join(root, 'report with cover page/endpoint-auditor-report/screenshots');
const url = process.env.AUDITOR_URL || 'http://127.0.0.1:8765';
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try {
    const context = await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1,reducedMotion:'reduce'});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const captures = [];
    const capture = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({path:path.join(out,name),fullPage:false,animations:'disabled'});
      captures.push(name);
      console.log('Captured ' + name);
    };
    const go = async (key,title) => {
      await page.goto(url.replace(/\/$/,'')+'/#'+key);
      await page.getByRole('heading',{name:title,exact:true}).waitFor();
      await page.evaluate(() => scrollTo(0,0));
    };
    await go('overview','Fleet overview');
    const initial = await (await page.request.get(new URL('/api/data',page.url()).href)).json();
    await capture('01-fleet-overview.png');
    await go('endpoints','Your endpoints');
    await capture('02-endpoints.png');
    await go('applications','Application control');
    await capture('03-application-control.png');
    await go('vulnerabilities','Vulnerabilities');
    await capture('04-vulnerabilities.png');
    await page.locator('tbody tr').first().click();
    await page.locator('#drawer').waitFor({state:'visible'});
    await capture('05-finding-evidence.png');
    await page.keyboard.press('Escape');
    await go('patches','Patch planner');
    await capture('06-patch-proposals.png');
    await go('baseline','Baseline audit');
    await capture('07-baseline-audit.png');
    await go('reports','Audit reports');
    await capture('08-reports-export.png');
    await page.getByRole('button',{name:'Import dataset',exact:true}).click();
    await page.locator('#modal').waitFor({state:'visible'});
    await capture('09-import-dataset.png');
    const invalid = structuredClone(initial.inputs);
    invalid.inventory[0].sha256='bad';
    await page.locator('#file-input').setInputFiles({name:'invalid-example.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(invalid))});
    await page.getByRole('button',{name:'Validate & match',exact:true}).click();
    await page.locator('.error-list').waitFor({state:'visible'});
    if (!(await page.locator('.error-list').innerText()).includes('sha256')) throw new Error('Expected SHA-256 validation evidence');
    await capture('10-import-validation.png');
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:390,height:844});
    await go('overview','Fleet overview');
    await capture('11-mobile-view.png');
    await page.setViewportSize({width:1440,height:1100});
    await go('overview','Fleet overview');
    await page.getByRole('button',{name:'View engine status',exact:true}).first().click();
    await page.getByRole('heading',{name:'Engine & validation status',exact:true}).waitFor();
    await capture('12-engine-status.png');
    if (errors.length) throw new Error('Unexpected page errors: '+errors.join('; '));
    fs.writeFileSync(path.join(out,'capture-manifest.json'),JSON.stringify({
      captured_at:new Date().toISOString(),source_url:url,browser:'Google Chrome (Playwright)',
      desktop_viewport:'1440x1100',mobile_viewport:'390x844',
      source:initial.source,as_of:initial.as_of,
      counts:{assets:initial.inputs.assets.length,inventory:initial.inputs.inventory.length,findings:initial.findings.length,proposals:initial.proposals.length},
      screenshots:captures,page_errors:errors,
      validation_example:'Intentional invalid SHA-256 in a copy of the input bundle; source dataset unchanged.'
    },null,2)+'\n');
    console.log('PASS: all '+captures.length+' screenshots saved.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
