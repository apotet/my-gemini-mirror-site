import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const {chromium} = await import(process.env.NETOPS_PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.NETOPS_BASE_URL || 'http://localhost:3000/my-gemini-mirror-site/';
const out = process.env.NETOPS_SCREENSHOT_DIR || '/tmp/netops-workspace-display';
mkdirSync(out, {recursive:true});
const browser = await chromium.launch({executablePath:process.env.NETOPS_CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
const button = (p,name) => p.getByRole('button',{name,exact:true});
const waitMode = (p,value) => p.waitForFunction(value=>document.documentElement.dataset.workspaceDisplay===value,value);
async function nav(p,name) {
  if (await button(p,'Открыть меню').isVisible()) await button(p,'Открыть меню').click();
  await p.locator('header').first().getByRole('button',{name,exact:true}).click();
}
async function cycle(p, label) {
  const main=p.locator('main').first(), url=p.url();
  const node=await main.evaluateHandle(el=>el);
  const values=await main.locator('input').evaluateAll(els=>els.map(e=>[e.value,e.checked]));
  const storage=await p.evaluate(()=>JSON.stringify({...localStorage}));
  const trigger = p.locator('[data-workspace-focus]').first();
  const navBefore = await p.locator('[data-workspace-navigation]').filter({visible:true}).count();
  assert.ok(navBefore > 0, `${label}: normal navigation visible`);
  await trigger.click(); await waitMode(p,'focus');
  assert.equal(await p.locator('[data-workspace-navigation]').filter({visible:true}).count(),0,
    `${label}: concentration hides navigation`);
  const exit = button(p,'Выйти из режима экрана NetOps');
  assert.equal(await exit.isVisible(),true,`${label}: visible exit`);
  assert.equal(await main.evaluate((el,saved)=>el===saved,node),true,`${label}: persistent DOM`);
  await p.keyboard.press('Escape'); await waitMode(p,'window');
  assert.equal(await trigger.evaluate(el=>el.ownerDocument.activeElement===el),true,`${label}: focus restored`);
  assert.equal(await p.locator('[data-workspace-navigation]').filter({visible:true}).count(),navBefore);
  await p.locator('[data-workspace-fullscreen]').first().click();
  await p.waitForFunction(()=>['focus','fullscreen'].includes(document.documentElement.dataset.workspaceDisplay));
  await p.locator('[data-workspace-fullscreen]').first().click(); await waitMode(p,'window');
  assert.equal(p.url(),url,`${label}: route`);
  assert.deepEqual(await main.locator('input').evaluateAll(els=>els.map(e=>[e.value,e.checked])),values,`${label}: fields`);
  assert.equal(await p.evaluate(()=>JSON.stringify({...localStorage})),storage,`${label}: progress/attempts`);
  await node.dispose();
}
try {
 for(const width of JSON.parse(process.env.NETOPS_VIEWPORTS || '[320,390,768,1024,1440]')) {
  const p=await browser.newPage({viewport:{width,height:900}});p.setDefaultTimeout(12000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base);
  for(const dark of [true,false]) {
   if(await p.locator('html').evaluate(e=>e.classList.contains('dark'))!==dark) {
    if(await button(p,'Открыть меню').isVisible()) {
      await button(p,'Открыть меню').click();
      await p.locator('header').getByRole('button',{name:dark?'Светлая':'Тёмная',exact:true}).click();
      await button(p,'Закрыть меню').click();
    } else await button(p,dark?'Включить тёмную тему':'Включить светлую тему').click();
   }
   assert.equal(await p.locator('header').first().evaluate(el=>[...el.querySelectorAll('button')].filter(x=>x.getClientRects().length).every(x=>x.getBoundingClientRect().left>=0&&x.getBoundingClientRect().right<=innerWidth)),true,`header fits ${width}`);
   assert.equal(await p.locator('header > div').first().evaluate(el=>{
    const boxes=[...el.children].filter(x=>x.getClientRects().length&&getComputedStyle(x).display!=='none').map(x=>x.getBoundingClientRect());
    return boxes.every((box,i)=>i===0||box.left>=boxes[i-1].right-1);
   }),true,`header groups do not overlap ${width}`);
   await nav(p,'Тестирование');
   await cycle(p,`packet path ${width}/${dark}`);
   if(width===390) {
    await button(p,'Открыть меню').click();
    const expanded = button(p,'Закрыть меню');
    assert.equal(await expanded.isVisible(),true);
    const trigger = p.locator('[data-workspace-focus]');
    await trigger.click(); await waitMode(p,'focus');
    assert.equal(await expanded.isVisible(),false);
    const exit = button(p,'Выйти из режима экрана NetOps');
    await exit.focus();
    for(let i=0;i<12;i++) {
     await p.keyboard.press('Tab');
     assert.equal(await p.evaluate(()=>!!document.activeElement?.closest('[data-workspace-navigation]')),false);
    }
    await exit.click(); await waitMode(p,'window');
    assert.equal(await trigger.evaluate(el=>el.ownerDocument.activeElement===el),true);
    assert.equal(await expanded.isVisible(),true);
    await expanded.click();
   }
   if(await button(p,'Начать тестирование').first().isVisible()) await button(p,'Начать тестирование').first().click();
   if(await button(p,'Заменить попытку').isVisible()) await button(p,'Заменить попытку').click();
   await p.getByText(/^Вопрос \d+ из /).waitFor();
   await cycle(p,'live quiz');
   for(const name of ['Теория и разборы','IPv4 Тренажёр','IPv6 Тренажёр','Практика','Макет практики','Курсы']) {
    await nav(p,name);
    if(name==='Теория и разборы') { await button(p,'База знаний').click(); await p.locator('[data-catalog-lesson]').filter({hasText:'TCP/IP'}).first().click(); }
    if(name==='IPv4 Тренажёр') { await button(p,'Калькулятор').click(); await p.locator('main input[type=text]').first().fill('10.23.45.67'); }
    await cycle(p,`${name}/${width}/${dark}`);
   }
   await nav(p,'Макет Курсы');
   const f=p.frameLocator('iframe');await f.getByRole('heading',{name:'Топология развития сетевого инженера',exact:true}).waitFor();
   const current=await f.locator('html').evaluate(e=>e.classList.contains('dark'));
   if(current!==dark) await f.locator('header').first().getByRole('button',{name:width<1024?'Сменить тему':dark?'Включить тёмную тему':'Включить светлую тему',exact:true}).click();
   const iframe=p.locator('iframe');const ref=await iframe.evaluateHandle(el=>el.contentWindow);
   await p.locator('[data-workspace-focus]').click();await waitMode(p,'focus');
   await f.locator('[data-workspace-fullscreen]').filter({visible:true}).click();await waitMode(p,'window');
   assert.equal(await iframe.evaluate((el,saved)=>el.contentWindow===saved,ref),true,'iframe not reloaded');
   const frameTrigger = f.locator('[data-workspace-focus]').filter({visible:true});
   await frameTrigger.click();await waitMode(p,'focus');
   await frameTrigger.focus();await p.keyboard.press('Escape');await waitMode(p,'window');
   assert.equal(await frameTrigger.evaluate(el=>el.ownerDocument.activeElement===el),true,'iframe trigger restored');
   if(width===1440) {
    await p.locator('[data-workspace-focus]').click();
    await f.getByTitle('Открыть топологию на весь экран',{exact:true}).click();await waitMode(p,'window');
    await button(f,'Выйти (Esc)').waitFor();
    await p.keyboard.press('Escape');
    await button(f,'Выйти (Esc)').waitFor({state:'hidden'});
    const mapOpener = f.getByTitle('Открыть топологию на весь экран',{exact:true});
    await mapOpener.click();
    await f.getByRole('button',{name:/^Сетевой инженер\s+\d+\/\d+$/}).first().click();
    await button(f,'Открыть ключевой узел NET-05 · IP-адресация').click();
    await f.getByRole('heading',{name:'IP-адресация',level:1,exact:true}).waitFor();
    await button(f,'Каталог').click();
    await mapOpener.waitFor();
    assert.equal(await button(f,'Выйти (Esc)').isVisible(),false,'Academy local fullscreen stays closed');
    await mapOpener.click();
    assert.equal(await p.locator('header > div').first().evaluate(el=>{
    const boxes=[...el.children].filter(x=>x.getClientRects().length&&getComputedStyle(x).display!=='none').map(x=>x.getBoundingClientRect());
    return boxes.every((box,i)=>i===0||box.left>=boxes[i-1].right-1);
   }),true,`header groups do not overlap ${width}`);
   await nav(p,'Тестирование'); await cycle(p,'removed iframe local registration');
    await nav(p,'Макет Курсы'); await f.getByRole('heading',{name:'Топология развития сетевого инженера',exact:true}).waitFor();
   }
   await p.screenshot({path:`${out}/${width}-${dark?'dark':'light'}.png`});await ref.dispose();
  }
  assert.deepEqual(errors,[]);await p.close();console.log(`PASS viewport ${width}, both themes, routes/state/iframe`);
 }
 // Native exit, missing API (iPhone-like), rejection, delayed promises and cancellation.
 for(const kind of ['native','missing','denied','race','cancel']) {
  const p=await browser.newPage();await p.goto(base);await p.locator('[data-workspace-fullscreen]').waitFor();
  if(kind==='native') {
   await p.locator('[data-workspace-fullscreen]').click();await waitMode(p,'fullscreen');
   assert.equal(await p.evaluate(()=>document.fullscreenElement===document.documentElement),true);
   await p.evaluate(()=>document.exitFullscreen());await waitMode(p,'window');
  } else if(kind==='missing'||kind==='denied') {
   await p.evaluate(kind=>{Object.defineProperty(document,'fullscreenEnabled',{value:kind!=='missing',configurable:true});document.documentElement.requestFullscreen=()=>Promise.reject(new Error('denied'));},kind);
   await p.locator('[data-workspace-fullscreen]').click();await waitMode(p,'focus');await p.keyboard.press('Escape');await waitMode(p,'window');
  } else {
   const result=await p.evaluate(async kind=>{
    const display=window.netopsWorkspaceDisplay,button=document.querySelector('[data-workspace-fullscreen]');let active=null,exits=0;const pending=[];
    Object.defineProperty(document,'fullscreenEnabled',{value:true,configurable:true});Object.defineProperty(document,'fullscreenElement',{get:()=>active,configurable:true});
    document.documentElement.requestFullscreen=()=>new Promise(resolve=>pending.push(()=>{active=document.documentElement;document.dispatchEvent(new Event('fullscreenchange'));resolve();}));
    document.exitFullscreen=async()=>{exits++;active=null;document.dispatchEvent(new Event('fullscreenchange'));};
    display.toggle(true,button);display.exit();
    if(kind==='race'){display.toggle(true,button);pending[1]();await Promise.resolve();}
    pending[0]();await Promise.resolve();await Promise.resolve();return {mode:display.snapshot(),exits,active:!!active};
   },kind);
   assert.deepEqual(result,kind==='race'?{mode:'fullscreen',exits:0,active:true}:{mode:'window',exits:1,active:false});
  }
  await p.close();console.log(`PASS API ${kind}`);
 }
 const p=await browser.newPage();await p.goto(base);await nav(p,'Практика');
 await p.getByRole('button',{name:/CLI Lab 2.0 Cisco IOS/}).click();await p.getByRole('button',{name:/^Прикладной/}).click();
 await button(p,'С нуля: два Cisco, VLAN и IP управления').click();
 const root=p.locator('[data-cli-shell]'),input=root.locator('input[placeholder^="command"]');
 await input.fill('show running-config');const inputNode=await input.evaluateHandle(el=>el);
 await p.locator('[data-workspace-focus]').click();await waitMode(p,'focus');
 await button(root,'Полный экран').click();await waitMode(p,'window');assert.equal(await root.getAttribute('data-cli-shell'),'fullscreen');
 await p.keyboard.press('Escape');assert.equal(await root.getAttribute('data-cli-shell'),'windowed');
 await button(root,'Полный экран').click();await p.evaluate(()=>window.netopsWorkspaceDisplay.toggle(false,document.querySelector('[data-workspace-focus]')));await waitMode(p,'focus');
 assert.equal(await root.getAttribute('data-cli-shell'),'windowed');assert.equal(await input.inputValue(),'show running-config');
 assert.equal(await input.evaluate((el,saved)=>el===saved,inputNode),true);
 await p.close();console.log('PASS local CLI handoffs and draft command');
} finally {await browser.close();}
