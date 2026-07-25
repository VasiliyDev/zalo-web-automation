const puppeteer = require('puppeteer-core');

async function withZalo(fn){
  const b = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: null });
  const z = (await b.pages()).find(p => p.url().includes('zalo.me'));
  if(!z){ console.log('NO_ZALO_TAB'); await b.disconnect(); process.exit(2);}
  try { return await fn(z); } finally { await b.disconnect(); }
}
const sleep = ms => new Promise(r=>setTimeout(r,ms));

// LIST: all conversations with last-message preview + who sent last
async function list(z){
  const items = await z.evaluate(()=>{
    return [...document.querySelectorAll('.msg-item')].map(n=>{
      const t=(n.innerText||'').replace(/\s+/g,' ').trim();
      return t;
    }).filter(Boolean);
  });
  items.forEach(t=>console.log('•', t.slice(0,110)));
}

// OPEN by name — in-page match + dispatched pointer events (Zalo ignores CDP coord clicks)
async function open(z, name){
  const r = await z.evaluate((name)=>{
    const norm = s => (s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/gi,'d').replace(/\s+/g,' ').toLowerCase();
    const target = norm(name);
    const rows=[...document.querySelectorAll('.msg-item')];
    const row = rows.find(r=>norm(r.innerText).includes(target));
    if(!row) return {ok:false, rows:rows.map(r=>norm(r.innerText).replace(/\n/g,' ').slice(0,38))};
    const el = row.querySelector('.conv-item') || row;
    const b=el.getBoundingClientRect();
    const o={bubbles:true,cancelable:true,view:window,clientX:b.x+b.width/2,clientY:b.y+b.height/2,button:0};
    el.dispatchEvent(new PointerEvent('pointerdown',o));
    el.dispatchEvent(new MouseEvent('mousedown',o));
    el.dispatchEvent(new PointerEvent('pointerup',o));
    el.dispatchEvent(new MouseEvent('mouseup',o));
    el.dispatchEvent(new MouseEvent('click',o));
    return {ok:true, matched:norm(row.innerText).replace(/\n/g,' ').slice(0,40)};
  }, name);
  if(!r.ok){ console.log('ROW_NOT_FOUND:', name, '\n  rows:', r.rows.join(' / ')); return; }
  await sleep(1500);
  const head = await z.evaluate(()=>{ const t=[...document.querySelectorAll('*')].find(e=>/header/i.test(e.className||'')&&e.innerText&&e.innerText.length<40); return t?t.innerText:'?';});
  console.log('OPENED:', head, '(matched row:', r.matched + ')');
}

// READ open thread (text bubbles, ME/THEM)
async function read(z){
  const head = await z.evaluate(()=>{ const t=[...document.querySelectorAll('*')].find(e=>/header/i.test(e.className||'')&&e.innerText&&e.innerText.length<40); return t?t.innerText:'?';});
  const msgs = await z.evaluate(()=>{
    return [...document.querySelectorAll('[class*="message-frame"]')].map(n=>({
      side: / me /.test(' '+n.className+' ')?'ME':'THEM',
      text:(n.innerText||'').replace(/\n/g,' ').trim()
    })).filter(o=>o.text);
  });
  console.log('=== THREAD:', head, '===');
  msgs.forEach(m=>console.log(`[${m.side}] ${m.text}`));
}

// SEND text to open thread — single line, slow typing (avoids Zalo input reorder race)
async function send(z, text){
  const oneLine = text.replace(/\s*\n\s*/g, ' — ').replace(/\s+/g,' ').trim();
  await z.bringToFront();
  const inp = await z.$('#richInput');
  if(!inp){ console.log('NO_INPUT (open a chat first)'); return; }
  await inp.click();
  await sleep(200);
  await z.keyboard.type(oneLine, { delay: 12 });
  await sleep(400);
  await z.keyboard.press('Enter');
  await sleep(700);
  console.log('SENT ('+oneLine.length+' chars): '+oneLine.slice(0,60)+'...');
}

const [,,cmd,...rest]=process.argv;
const arg=rest.join(' ');
withZalo(async z=>{
  if(cmd==='list') return list(z);
  if(cmd==='open') return open(z,arg);
  if(cmd==='read') return read(z);
  if(cmd==='send') return send(z,arg);
  console.log('usage: list | open <name> | read | send <text>');
}).catch(e=>{console.error('ERR',e.message);process.exit(1);});
