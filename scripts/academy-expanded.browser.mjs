import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
await build({entryPoints:['src/courses-prototypes/data/academyTopologyData.ts'],bundle:true,platform:'node',format:'esm',outfile:'scripts/.cache/academy-browser-data.mjs'});
const {ACADEMY_NODES:nodes,CAREER_ROLES:roles}=await import('./.cache/academy-browser-data.mjs');
const {chromium}=await import(process.env.NETOPS_PLAYWRIGHT_MODULE || 'playwright');
const base=process.env.NETOPS_BASE_URL || 'http://localhost:3000/my-gemini-mirror-site/';
const browser=await chromium.launch({executablePath:process.env.NETOPS_CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
const errors=[];
const out=process.env.NETOPS_SCREENSHOT_DIR;
if(out)mkdirSync(out,{recursive:true});
try {
  for(const width of [390,768,1440,1920]) {
    const p=await browser.newPage({viewport:{width,height:1000}});p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base+'?mock=courses');
    const f=p.frameLocator('iframe');
    await f.getByRole('heading',{name:'Топология развития сетевого инженера',exact:true}).waitFor();
    await f.getByRole('note').filter({hasText:'Проценты ролей — демонстрационные оценки'}).waitFor();
    const before=await p.evaluate(()=>({...localStorage}));
    const outerTheme=await p.locator('html').getAttribute('class');
    for(const dark of [false,true]) {
      const current=await f.locator('html').evaluate(e=>e.classList.contains('dark'));
      if(current!==dark)await f.locator('header').first().getByRole('button',{name:width<1024?'Сменить тему':dark?'Включить тёмную тему':'Включить светлую тему',exact:true}).click();
      assert.equal(await p.locator('html').getAttribute('class'),outerTheme);
      if(width>=1024) {
        const selector=f.getByRole('region',{name:'Выбор целевой профессии для выделения персонального пути'});
        for(const role of roles) {
          await selector.getByRole('button',{name:new RegExp('^'+role.shortTitle)}).click();
          assert.ok((await f.locator('body').innerText()).includes(`Подсвечены ${role.criticalNodeIds.length} критичных узлов`));
          assert.ok(await f.getByRole('img',{name:/Интерактивная карта 16/}).locator('g').evaluateAll(gs=>gs.some(g=>Number(g.style.opacity)>0&&Number(g.style.opacity)<0.5)));
        }
        for(const mode of ['Карта компетенций','Эволюция и роли (9)','Полная панорама']) {
          await btn(f,mode).first().click();
          if(mode!=='Эволюция и роли (9)') {
            const svg=f.getByRole('img',{name:mode==='Карта компетенций'?/Интерактивная карта 16/:/Полная панорама компетенций/});
            // Every rendered label and shape must lie within its independent SVG viewBox.
            const geometry=await svg.evaluate(e=>{const b=e.getBBox(),v=e.viewBox.baseVal;return {b:{x:b.x,y:b.y,w:b.width,h:b.height},v:{x:v.x,y:v.y,w:v.width,h:v.height}}});
            assert.ok(geometry.b.x>=geometry.v.x-1&&geometry.b.y>=geometry.v.y-1&&geometry.b.x+geometry.b.w<=geometry.v.x+geometry.v.w+1&&geometry.b.y+geometry.b.h<=geometry.v.y+geometry.v.h+1,JSON.stringify({width,mode,geometry}));
            assert.equal(await svg.getByText(nodes[0].shortTitle,{exact:true}).count(),1);
            await btn(f,'Увеличить масштаб').click();
            assert.ok(await svg.evaluate(e=>{const p=e.parentElement;return e.getBoundingClientRect().left>=p.getBoundingClientRect().left-1;}),'zoom left edge reachable');
            assert.ok(await svg.evaluate(e=>{const p=e.parentElement;p.scrollLeft=p.scrollWidth;return e.getBoundingClientRect().right<=p.getBoundingClientRect().right+1;}),'zoom right edge reachable');
            await f.getByTitle('Автоматически вписать схему целиком').click();
          } else for(const role of roles)await f.getByText(role.title,{exact:true}).first().waitFor();
          if(out)await p.screenshot({path:`${out}/academy-${width}-${dark?'dark':'light'}-${mode==='Карта компетенций'?'core':mode==='Эволюция и роли (9)'?'roles':'panorama'}.png`,fullPage:true});
        }
        await btn(f,'Карта компетенций').first().click();
        await f.getByTitle('Свернуть инспектор',{exact:true}).click();await f.getByTitle('Открыть инспектор',{exact:true}).click();
        for(const lens of [/Включить сквозной слой безопасности/,/Включить сквозной слой мониторинга/]) {await f.getByTitle(lens).click();}
        await f.getByTitle('Открыть топологию на весь экран').click();await f.getByText('NetOps Academy · Полноэкранная топология',{exact:true}).waitFor();
        await p.keyboard.press('Escape');await f.getByText('NetOps Academy · Полноэкранная топология',{exact:true}).waitFor({state:'hidden'});
      } else {
        for(const role of roles) {await btn(f,role.shortTitle).click();await btn(f,'Только мой путь').click();await btn(f,'Показать все').click();}
        for(const tab of ['Профессии и рост (9)','Карта маршрута (18)']) {await btn(f,tab).click();if(out)await p.screenshot({path:`${out}/academy-${width}-${dark?'dark':'light'}-${tab.startsWith('Профессии')?'roles':'route'}.png`,fullPage:true});}
        for(const node of nodes)assert.ok((await f.locator('body').innerText()).includes(node.code),node.code);
      }
      assert.ok(await f.locator('html').evaluate(e=>e.scrollWidth<=innerWidth+1),`${width} overflow`);
    }
    const after=await p.evaluate(()=>({...localStorage}));for(const [k,v] of Object.entries(before))if(k!=='netops_courses_theme')assert.equal(after[k],v);
    assert.deepEqual(Object.keys(after).filter(k=>k!=='netops_courses_theme').sort(),Object.keys(before).filter(k=>k!=='netops_courses_theme').sort());
    await p.close();console.log(`PASS ${width}px × light/dark: roles, layouts, geometry, controls, screenshots, storage/theme isolation`);
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
