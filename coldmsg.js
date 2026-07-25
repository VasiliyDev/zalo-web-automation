const puppeteer = require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const PHONE = process.argv[2];
const MSG = process.argv.slice(3).join(' ');

const FIRE = `function fire(el){if(!el)return false;const r=el.getBoundingClientRect();const o={bubbles:true,cancelable:true,view:window,clientX:r.x+r.width/2,clientY:r.y+r.height/2,button:0};['pointerdown','mousedown','pointerup','mouseup','click'].forEach(t=>{const E=t.startsWith('pointer')?PointerEvent:MouseEvent;el.dispatchEvent(new E(t,o));});return true;}`;

(async () => {
  if(!PHONE||!MSG){console.log('usage: coldmsg.js <phone> <message>');process.exit(1);}
  const b = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: null });
  const z = (await b.pages()).find(p => p.url().includes('zalo.me'));
  await z.bringToFront();
  await z.keyboard.press('Escape'); await sleep(400); await z.keyboard.press('Escape'); await sleep(400);

  const o1=await z.evaluate((F)=>{eval(F);return fire([...document.querySelectorAll('[title="Thêm bạn"]')][0]);},FIRE);
  if(!o1){console.log(PHONE,'-> NO_ADD_BTN');return b.disconnect();}
  await sleep(1200);

  const ok=await z.evaluate((PHONE)=>{const inp=[...document.querySelectorAll('input')].find(i=>i.placeholder&&i.placeholder.includes('điện thoại'));if(!inp)return false;const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,PHONE);inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));return true;},PHONE);
  if(!ok){console.log(PHONE,'-> NO_PHONE_INPUT');return b.disconnect();}
  await sleep(500);

  await z.evaluate((F)=>{eval(F);fire([...document.querySelectorAll('button,[class*="btn"]')].find(x=>x.offsetParent!==null&&/Tìm kiếm/.test(x.innerText)));},FIRE);
  await sleep(2300);

  const r1=await z.evaluate((F)=>{eval(F);const body=document.body.innerText;if(/Không tìm thấy|chưa đăng ký|không có trên Zalo|số điện thoại không/i.test(body))return 'NOT_ON_ZALO';const nt=[...document.querySelectorAll('button,[class*="btn"]')].find(x=>x.offsetParent!==null&&/Nhắn tin/.test(x.innerText));if(!nt)return 'NO_MSG_BTN';fire(nt);return 'OPENING';},FIRE);
  if(r1!=='OPENING'){console.log(PHONE,'->',r1);return b.disconnect();}
  await sleep(1900);

  const inp=await z.$('#richInput');
  if(!inp){console.log(PHONE,'-> NO_INPUT_AFTER_OPEN');return b.disconnect();}
  const one=MSG.replace(/\s*\n\s*/g,' — ').replace(/\s+/g,' ').trim();
  await inp.click();await sleep(200);
  await z.keyboard.type(one,{delay:12});await sleep(400);await z.keyboard.press('Enter');await sleep(800);
  const head=await z.evaluate(()=>{const t=[...document.querySelectorAll('*')].find(e=>/header/i.test(e.className||'')&&e.innerText&&e.innerText.length<40);return t?t.innerText:'?';});
  console.log(PHONE,'-> SENT to',JSON.stringify(head));
  await b.disconnect();
})().catch(e=>console.error('ERR',e.message));
