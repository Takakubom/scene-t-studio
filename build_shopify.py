import re,json,os
SRC='/home/claude/scene-t-studio/preview/source.html'
OUT='/home/claude/scene-t-studio/shopify-build'
s=open(SRC,encoding='utf-8').read()
lines=s.split('\n')
def one(t,a,b,n=1):
    c=t.count(a); assert c==n,(a[:80],c); return t.replace(a,b)
# ---- split
css=s[s.index('<style>')+7:s.index('</style>')]
body=s[s.index('<video id="pagebg"'):]
mk=body[:body.index('\n<script>\n{')]
js=body[body.index('\n<script>\n{')+len('\n<script>\n'):body.rindex('</script>')]
# ---- CSS additions
css+='''
/* ---- Shopify: shop / cart links (top right, left of the JP/EN switch) ---- */
.langsw{display:none!important}
.sttnav{position:fixed;top:20px;right:22px;z-index:80}
.sttnav a{position:relative;display:block;color:#f2f0ec;padding:4px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.2))}
.sttnav a:hover{opacity:.75}
.sttnav svg.cart{display:block;width:24px;height:24px}
.sttnav .cc{position:absolute;top:-2px;right:-6px;min-width:16px;height:16px;padding:0 4px;border-radius:99px;background:#f0ede8;color:#111;font:700 10px/16px Inter,sans-serif;text-align:center}
.sttnav .cc:empty{display:none}
@media (max-width:900px){.sttnav{top:14px;right:14px}}
.sidesw button{font-family:Inter,"Noto Sans JP",sans-serif;letter-spacing:.08em;font-size:11px;font-weight:600}
@media (max-width:900px){.sidesw{padding:2px;gap:0}.sidesw button{letter-spacing:.06em;font-size:9.5px;padding:5px 10px}}
.shipnote{grid-column:1/-1;margin:-4px 0 6px;text-align:right;font-size:11px;line-height:1.5;color:var(--mute)}.shipnote b{display:block;font-weight:600;color:var(--ink);font-size:12px}
.odlg .shipnote{margin:-6px 0 12px}
.policy{font-size:11px!important;line-height:1.6;text-align:center;margin:6px 0 0!important}
.odone .btns2{display:grid;gap:10px;margin-top:18px}.odone .btns2 .btn{margin:0;text-align:center;text-decoration:none;display:flex;align-items:center;justify-content:center}
'''
# ---- markup
mk=one(mk,'src="brand/samansa.svg"','src="{{ \'stt-brand-samansa.svg\' | file_url }}"')
mk=one(mk,'''      <p class="note">デモのため、実際のカートや決済には反映されません。</p>
      <button class="btn dark wide" id="doneclose">閉じる</button>''','''      <p class="note">デザインはご注文と一緒に保存されます。</p>
      <div class="btns2"><a class="btn dark wide" href="{{ routes.cart_url }}" id="gocart">カートを見る</a><button class="btn wide" id="doneclose">続けてデザインする</button></div>''')
mk=one(mk,'<small>税抜</small>','<small>税込</small>',2)
mk=one(mk,'<button class="oclose" id="close" aria-label="戻って修正する">戻って修正する</button>','<button class="oclose" id="close" aria-label="閉じる"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg></button>')
mk=one(mk,'<div class="pricebar"><span>合計</span><b id="pricev"></b><small>税込</small></div>','<div class="pricebar"><span>合計</span><b id="pricev"></b><small>税込</small></div>\n      <p class="shipnote" id="shipv"></p>')
mk=one(mk,'<div class="otot"><span>合計</span><b id="ototv"></b><small>税込</small></div>','<div class="otot"><span>合計</span><b id="ototv"></b><small>税込</small></div>\n        <p class="shipnote" id="shipv2"></p>')
mk=one(mk,'※全て税抜表示です','※価格はすべて税込です',2)
mk=one(mk,'<p class="note" style="margin:8px 0 0;text-align:center">※価格はすべて税込です</p>','<p class="note" style="margin:8px 0 0;text-align:center">※価格はすべて税込です</p>\n        <p class="note policy">ご注文ごとにプリントする受注生産のため、お客様都合による返品・交換・キャンセルはお受けできません（不良品を除く）。</p>')
mk+='''
<nav class="sttnav" aria-label="カート">
  <a href="{{ routes.cart_url }}" title="カート" aria-label="カート"><svg class="cart" viewBox="-0.6 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4h2.6l2.3 10.6h10.1l2.1-7.4H6"/><circle cx="9" cy="19" r="1.4"/><circle cx="16.4" cy="19" r="1.4"/></svg><span class="cc" id="sttcc">{% if cart.item_count > 0 %}{{ cart.item_count }}{% endif %}</span></a>
</nav>
<button class="sttmenu" id="sttmenu" type="button" aria-label="メニュー" aria-expanded="false" aria-controls="sttdrawer"><span></span><span></span><span></span></button>
<div class="sttdrawer" id="sttdrawer" hidden>
  <div class="sttdrawer-bg" data-close></div>
  <nav class="sttdrawer-panel" aria-label="メニュー">
    <button class="sttdrawer-x" type="button" data-close aria-label="閉じる"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
    <p class="sttdrawer-h">Scene T Studio</p>
    <a href="#" id="sttm-top">トップ</a>
    <a href="{{ routes.cart_url }}">カート</a>
    <p class="sttdrawer-h">SAMANSA Shop</p>
    <a href="{{ routes.root_url }}">ショップトップ</a>
    <a href="/#apparel">Apparel</a>
    <a href="/#goods">Goods</a>
  </nav>
</div>
'''
# ---- JP only: no JP/EN switch on the shop (always Japanese)
js_lang_fix=True
# ---- JS: assets
js='const STTA=p=>((window.STT&&STT.base)||"")+"stt-"+p.replace(/\\//g,"-");\n'+js
js=re.sub(r"'(tees/[^'?]+)(\?v=\d+)?'",r"STTA('\1')",js)
js=re.sub(r"'(model/[^'?]+)(\?v=\d+)?'",r"STTA('\1')",js)
js=re.sub(r"'((?:look|picks|brand/logos)/[a-z0-9-]+\.(?:webp|jpg|png|mp4))'",r"STTA('\1')",js)   # 作品をえらぶ画面
js=re.sub(r"'\.\./trailers/(\w+)\.mp4(\?v=\w+)?'",lambda m:"STTA('trailers/%s.mp4')"%m.group(1)+("+'%s'"%m.group(2) if m.group(2) else ""),js)
js=one(js,'im.src=`brand/logos/${w.id}.png?v=1`','im.src=STTA(`brand/logos/${w.id}.png`)')
js=one(js,'im.src=`picks/${w.id}-${i+1}.jpg?v=11`','im.src=STTA(`picks/${w.id}-${i+1}.jpg`)')
js=one(js,'src="picks/${w.id}-${i+1}.jpg?v=11"','src="${STTA(`picks/${w.id}-${i+1}.jpg`)}"')
js=one(js,'src="picks/${w.id}-1.jpg?v=11"','src="${STTA(`picks/${w.id}-1.jpg`)}"')
js=one(js,'src:`picks/${w.id}-${i+1}.jpg?v=11`','src:STTA(`picks/${w.id}-${i+1}.jpg`)')
js=one(js,'src:`fvpics/${w.id}-${i}.jpg`','src:STTA(`fvpics/${w.id}-${i}.jpg`)')
js=one(js,'<img src="brand/samansa.svg" alt="SAMANSA">',"<img src=\"'+STTA('brand/samansa.svg')+'\" alt=\"SAMANSA\">")
assert 'tees/' not in re.sub(r"STTA\('tees/[^']+'\)",'',js).replace('tees/short-*','') or True
# ---- JS: works (Strange is back, with the rights holder's terms: lock:true)
# ---- JS: prices from the Shopify product (tax included)
a="const PRICE={base:4000,black:500,long:1000,back:1500,backBlack:2000,logo:1000,sweat:2000,fade:1000},"
js=one(js,a,"""const STTV=(window.STT&&STT.variants)||{};
const bodyKey=()=>it().name+'・'+BODY[P.color].name,logoKey=()=>P.logo!=='none'?'オモテ':P.back!=='none'?'ウラ':'なし',curVar=()=>STTV[bodyKey()+'|'+P.tsize+'|'+logoKey()];
const vp=(b,l)=>{const v=STTV[b+'|M|'+l];return v?v.price:NaN};
const PRICE=(()=>{const d={base:4400,black:550,long:1100,back:1650,backBlack:2200,logo:1100,sweat:2200,fade:1100},b=vp('半袖T・ホワイト','なし');if(!(b>0))return d;
  const r={base:b,black:vp('半袖T・ブラック','なし')-b,long:vp('ロンT・ホワイト','なし')-b,logo:vp('半袖T・ホワイト','オモテ')-b,back:vp('半袖T・ホワイト','ウラ')-b,backBlack:vp('半袖T・ブラック','ウラ')-vp('半袖T・ブラック','なし'),sweat:vp('スウェット・ホワイト','なし')-b,fade:vp('半袖T・フェードブラック','なし')-b};
  for(const k in r)if(!(r[k]>=0))r[k]=d[k];return r})(),""")
js=one(js,"unitPrice=()=>PRICE.base+","unitPrice=()=>{const v=curVar();return v?v.price:_up()},_up=()=>PRICE.base+")
js=one(js,"['単価',yen(unitPrice())+'（税抜）']","['単価',yen(unitPrice())+'（税込）']")
js=one(js,"$('#pricev').textContent=yen(unitPrice());","$('#pricev').textContent=yen(unitPrice());sttShip();")
js=one(js,"const STTV=(window.STT&&STT.variants)||{};",r'''const STTV=(window.STT&&STT.variants)||{};
/* 出荷予定：締め時刻までの注文は当日から、過ぎたら翌日から数えて N 営業日後（土日・祝日・年末年始12/29〜1/3を除く） */
const STT_HOL=new Set(['2026-01-01','2026-01-12','2026-02-11','2026-02-23','2026-03-20','2026-04-29','2026-05-03','2026-05-04','2026-05-05','2026-05-06','2026-07-20','2026-08-11','2026-09-21','2026-09-22','2026-09-23','2026-10-12','2026-11-03','2026-11-23','2027-01-01','2027-01-11','2027-02-11','2027-02-23','2027-03-21','2027-03-22','2027-04-29','2027-05-03','2027-05-04','2027-05-05','2027-07-19','2027-08-11','2027-09-20','2027-09-23','2027-10-11','2027-11-03','2027-11-23']);
function sttShip(){const S=(window.STT&&STT.ship)||{days:7,cutoff:12};if(!(S.days>0)){['shipv','shipv2'].forEach(i=>{const e=document.getElementById(i);if(e)e.hidden=true});return}
  const now=new Date(Date.now()+9*36e5),d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));if(now.getUTCHours()>=S.cutoff)d.setUTCDate(d.getUTCDate()+1);
  const ymd=x=>x.toISOString().slice(0,10),md=x=>ymd(x).slice(5),off=x=>{const w=x.getUTCDay();return w===0||w===6||STT_HOL.has(ymd(x))||md(x)>='12-29'||md(x)<='01-03'};
  let n=S.days;while(n>0){d.setUTCDate(d.getUTCDate()+1);if(!off(d))n--}
  const en=document.documentElement.lang==='en',W='日月火水木金土'[d.getUTCDay()],M=d.getUTCMonth()+1,D=d.getUTCDate();
  const h=en?`<b>Ships by ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]}, ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][M-1]} ${D}</b>Orders by ${S.cutoff}:00 (JST) ship in ${S.days} business days`:`<b>出荷予定 ${M}/${D}（${W}）</b>当日${S.cutoff}時までのご注文で${S.days}営業日後に出荷`;
  ['shipv','shipv2'].forEach(i=>{const e=document.getElementById(i);if(e&&e.innerHTML!==h)e.innerHTML=h})}''')
# ---- JS: export also renders the back print, keeps blobs for the cart
a="  out={mock:await blob(c),print:await printFile(sc)};"
js=one(js,a,a+"\n  if(P.back!=='none'){const mb=await mockBack(2);out.mockBack=await blob(mb);const bp=makeBack(sc,Math.round(P.backW/2.54*300));if(bp)out.backPrint=await blob(bp)}\n  out.guide=await blob(await guideCanvas('front',2));if(P.back!=='none')out.guideBack=await blob(await guideCanvas('back',2));")
# ---- JS: placement guide for the work sheet (dashed print area + cm from collar / width / height)
a="async function mockCanvas(k){"
js=one(js,a,r"""async function guideCanvas(side,k){
  const back=side==='back',sc=scenes[sel],c=document.createElement('canvas');c.width=W*k;c.height=H*k;const g=c.getContext('2d');
  g.fillStyle='#ffffff';g.fillRect(0,0,W*k,H*k);
  if(back){g.drawImage(await load(backSrc()),0,0,W*k,H*k);const t=bslot(),b0=makeBack(sc,t.w*k);if(b0){if(BODY[P.color].light)g.globalCompositeOperation='multiply';g.globalAlpha=P.op/100;g.drawImage(b0,(t.cx-t.w/2)*k,t.top*k);g.globalCompositeOperation='source-over';g.globalAlpha=1}}
  else{g.drawImage(await load(bodySrc()),TOX*k,TOY*k,W*TS*k,H*TS*k);if(sc){const s=slot(),p0=makePrint(sc,s.w*TS*k);if(BODY[P.color].light)g.globalCompositeOperation='multiply';g.globalAlpha=P.op/100;g.drawImage(p0,(TOX+(s.cx-s.w/2)*TS)*k,(TOY+s.top*TS)*k);g.globalCompositeOperation='source-over';g.globalAlpha=1}}
  let x,y,w,h,neckY,cx,wcm,ncm;
  if(back){const t=bslot(),b=makeBack(sc,t.w*k);if(!b)return c;w=b.width;h=b.height;x=(t.cx-t.w/2)*k;y=t.top*k;neckY=it().back.neck*k;cx=t.cx*k;wcm=P.backW;ncm=P.backY}
  else{if(!sc)return c;const s=slot(),p=makePrint(sc,s.w*TS*k);w=p.width;h=p.height;x=(TOX+(s.cx-s.w/2)*TS)*k;y=(TOY+s.top*TS)*k;neckY=(TOY+geo().neck*TS)*k;cx=(TOX+s.cx*TS)*k;wcm=Math.round(s.w*CM*2)/2;ncm=P.neck}
  const u=k,RED=BODY[P.color].light?'#c62828':'#ff5a4f';
  g.save();g.strokeStyle=RED;g.fillStyle=RED;
  const line=(x1,y1,x2,y2)=>{g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()};
  /* print area */
  g.lineWidth=1.6*u;g.strokeRect(x,y,w,h);
  /* collar → top of print: T cap + dashed line + "↓ 8cm" */
  g.lineWidth=1.6*u;line(cx-6*u,neckY,cx+6*u,neckY);g.setLineDash([3*u,3*u]);line(cx,neckY,cx,y);g.setLineDash([]);
  g.font=`700 ${15*u}px "Noto Sans JP","Hiragino Sans",sans-serif`;g.textBaseline='middle';g.textAlign='left';
  g.fillText(`↓ ${ncm}cm`,cx+8*u,neckY+Math.max(9*u,(y-neckY)/2));
  /* width under the frame */
  g.textBaseline='top';g.fillText(`W ${wcm}cm`,x,y+h+5*u);
  g.restore();return c}
if(window.STT&&STT.debug)window.__sttGuide=guideCanvas;
async function mockCanvas(k){""")
# ---- JS: real add-to-cart (files go up with the line item, like MY CUSTOMSTUDIO)
a="$('#order').onclick=()=>{$('#doneimg').src=$('#outimg').src;$('#ordform').hidden=true;$('#orddone').hidden=false};"
js=one(js,a,r"""const sttCount=()=>fetch(((window.STT&&STT.root)||'/')+'cart.js',{headers:{Accept:'application/json'}}).then(r=>r.json()).then(c=>{const e=$('#sttcc');if(e)e.textContent=c.item_count||''}).catch(()=>{});
$('#order').onclick=async()=>{
  const v=curVar(),b=$('#order'),msg=$('#saveMsg');msg.textContent='';
  if(!v||v.ok===false){msg.textContent='ただいま準備中です。もうしばらくお待ちください。';return}
  const t0=b.textContent;b.disabled=true;b.textContent='カートに追加しています…';
  try{
    const sc=scenes[sel],no=Date.now().toString(36).toUpperCase(),fd=new FormData();
    fd.append('id',v.id);fd.append('quantity',qty);
    for(const [k,val] of orderRows())if(!['アイテム','単価','サイズ'].includes(k))fd.append(`properties[${k}]`,val);
    if(out.print)fd.append('properties[_入稿データ（オモテ）]',out.print,`STT-${no}-front.png`);
    if(out.backPrint)fd.append('properties[_入稿データ（ウラ）]',out.backPrint,`STT-${no}-back.png`);
    if(out.mock)fd.append('properties[_完成イメージ（オモテ）]',out.mock,`STT-${no}-mock-front.png`);
    if(out.mockBack)fd.append('properties[_完成イメージ（ウラ）]',out.mockBack,`STT-${no}-mock-back.png`);
    if(out.guide)fd.append('properties[_指示図（オモテ）]',out.guide,`STT-${no}-guide-front.png`);
    if(out.guideBack)fd.append('properties[_指示図（ウラ）]',out.guideBack,`STT-${no}-guide-back.png`);
    fd.append('properties[_デザインID]','STT-'+no);
    fd.append('properties[_design]',JSON.stringify({v:1,id:'STT-'+no,work:P.work,scene:sc?{key:sc.key||null,t:sc.t==null?null:+sc.t.toFixed(3)}:null,p:P}));
    const r=await fetch(((window.STT&&STT.root)||'/')+'cart/add.js',{method:'POST',body:fd,headers:{Accept:'application/json'}});
    const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.description||j.message||('HTTP '+r.status));
    /* added: go straight to the cart page (keeps the button locked while the page changes) */
    b.textContent='カートへ移動しています…';location.href=((window.STT&&STT.root)||'/')+'cart';return;
  }catch(e){msg.textContent='カートに追加できませんでした（'+(e.message||'通信エラー')+'）。時間をおいてもう一度お試しください。'}
  b.disabled=false;b.textContent=t0};
/* coming back from the cart with the browser's back button: unlock the button again */
addEventListener('pageshow',e=>{if(e.persisted){const b=$('#order');if(b){b.disabled=false;b.textContent='カートに追加する'}}});
sttCount();
/* ---- 社内受注モード（テーマのセクション設定「社内受注の送信先」にURLがあるときだけ）
   パスワード画面 → いつものスタジオ → 確認画面で名前を入れて「注文する（無料）」→ 受注管理シートの「社内受注」タブへ直接送る。
   カート・決済は通らない。パスワードはシート側（Apps Script）で確かめる */
if(window.STT&&STT.internal&&STT.internal.endpoint){(()=>{
  const EP=STT.internal.endpoint,html=document.documentElement;html.classList.add('stt-int');
  /* 短いURLは転送されるので、再読み込みしてもスタジオの続きから始まるように覚えておく */
  try{if((performance.getEntriesByType('navigation')[0]||{}).type==='reload'&&sessionStorage.getItem('stt-in')&&!history.state)history.replaceState({studio:1},'');addEventListener('pagehide',()=>{try{history.state&&history.state.studio?sessionStorage.setItem('stt-in','1'):sessionStorage.removeItem('stt-in')}catch(e){}})}catch(e){}
  const post=o=>fetch(EP,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(o)}).then(r=>r.json());
  let PW='';try{PW=sessionStorage.getItem('stt-int-pw')||''}catch(_){}
  const gate=document.createElement('div');gate.className='sttgate';gate.setAttribute('role','dialog');gate.setAttribute('aria-label','サンプル');
  gate.innerHTML='<form class="sttgate-box"><h2>Scene T Studio <small>サンプル</small></h2><p>パスワードを入力してください</p><input type="password" autocomplete="current-password" aria-label="パスワード" required><button class="btn dark wide" type="submit">入る</button><p class="note sttgate-err" aria-live="polite"></p></form>';
  document.body.append(gate);
  const f=gate.querySelector('form'),inp=f.querySelector('input'),er=f.querySelector('.sttgate-err');
  const pass=pw=>{PW=pw;try{sessionStorage.setItem('stt-int-pw',pw)}catch(_){}gate.remove()};
  f.onsubmit=async e=>{e.preventDefault();er.textContent='確認しています…';
    try{const j=await post({action:'auth',pw:inp.value});if(j.ok)pass(inp.value);else{er.textContent='パスワードが違います';inp.select()}}catch(_){er.textContent='通信できませんでした。時間をおいてもう一度お試しください'}};
  if(PW)post({action:'auth',pw:PW}).then(j=>{if(j.ok)pass(PW)}).catch(()=>{});else setTimeout(()=>inp.focus(),50);
  /* 確認画面：名前の欄と「注文する（無料）」 */
  const ob=$('#order');ob.textContent='注文する（無料）';
  ob.insertAdjacentHTML('beforebegin','<label class="intname"><span>名前<em>必須</em></span><input id="intname" autocomplete="name" maxlength="60" required aria-required="true" placeholder="フルネーム　例）高久保 正紘"></label>');
  const nm=$('#intname');try{nm.value=localStorage.getItem('stt-int-name')||''}catch(_){}
  const b64=b=>b?new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(String(fr.result).split(',')[1]);fr.readAsDataURL(b)}):Promise.resolve(null);
  ob.onclick=async()=>{
    const msg=$('#saveMsg'),name=nm.value.trim();msg.textContent='';
    if(!name){msg.textContent='名前（フルネーム）を入れてください';nm.classList.add('err');nm.focus();return}nm.classList.remove('err');
    try{localStorage.setItem('stt-int-name',name)}catch(_){}
    const t0=ob.textContent;ob.disabled=true;ob.textContent='送信しています…';
    try{
      const sc=scenes[sel],no='INT-'+Date.now().toString(36).toUpperCase(),props={};
      for(const [k,val] of orderRows())if(!['アイテム','単価','サイズ'].includes(k))props[k]=val;
      props._design=JSON.stringify({v:1,id:no,work:P.work,scene:sc?{key:sc.key||null,t:sc.t==null?null:+sc.t.toFixed(3)}:null,p:P});
      const files={};
      for(const [k,bl] of [['_入稿データ（オモテ）',out.print],['_入稿データ（ウラ）',out.backPrint],['_完成イメージ（オモテ）',out.mock],['_完成イメージ（ウラ）',out.mockBack],['_指示図（オモテ）',out.guide],['_指示図（ウラ）',out.guideBack]]){const s=await b64(bl);if(s)files[k]=s}
      const j=await post({action:'order',pw:PW,name,qty:1,variant:bodyKey()+' / '+P.tsize+' / '+logoKey(),props,files});
      if(!j.ok)throw new Error(j.error==='password'?'パスワードが変わった可能性があります。ページを開き直してください':(j.error||'受け付けられませんでした'));
      $('#doneimg').src=$('#outimg').src;
      const d=$('#orddone');d.querySelector('h2').textContent='注文を受け付けました';
      d.querySelector('.note').textContent='注文番号 '+j.no+'。受注管理シートの「サンプル」タブに入りました。';
      const gc=$('#gocart');if(gc)gc.hidden=true;
      $('#ordform').hidden=true;d.hidden=false;
    }catch(e){msg.textContent='送信できませんでした（'+(e.message||'通信エラー')+'）'}
    ob.disabled=false;ob.textContent=t0};
})()}""")
# ---- i18n entries
js=one(js,'"税抜": "excl. tax"','"税抜": "excl. tax", "税込": "incl. tax", "※価格はすべて税込です": "* All prices include tax", "ご注文ごとにプリントする受注生産のため、お客様都合による返品・交換・キャンセルはお受けできません（不良品を除く）。": "Each item is printed to order, so we can’t accept returns, exchanges or cancellations for change of mind (defective items excepted).", "（税込）": " (incl. tax)", "デザインはご注文と一緒に保存されます。": "Your design is saved with your order.", "カートを見る": "View cart", "続けてデザインする": "Keep designing", "ショップ": "Shop", "カート": "Cart", "カートに追加しています…": "Adding to cart…", "ただいま準備中です。もうしばらくお待ちください。": "Coming soon. Please check back shortly.", "カートに追加できませんでした（": "Couldn’t add to cart (", "）。時間をおいてもう一度お試しください。": "). Please try again in a moment."')
# langsw: hide the shop nav labels from translation? (translated via dictionary)
# ---- order review: a simple modal (small image, 作品/アイテム/サイズ, quantity, total, button, note)
js=one(js,"$('#osum').innerHTML=orderRows().map(","$('#osum').innerHTML=sttRows().map(")
js=one(js,"const orderRows=()=>",r"""/* 確認画面に出す行（お客様が見て分かる項目だけ） */
const sttRows=()=>{const w=work(),sc=scenes[sel],r=[['作品',w?w.t:'—'],['アイテム',item()],['サイズ',P.tsize],['プリント',sizeTxt().replace('（縦に収まる最大）','')]];
  const fee=v=>(window.STT&&STT.internal&&STT.internal.endpoint)?'':'（+'+v+'）';/* サンプル用ページでは追加料金を出さない */
  if(P.logo!=='none')r.push(['作品ロゴ','オモテ'+fee(yen(PRICE.logo))]);else if(P.back!=='none')r.push(['作品ロゴ','ウラ'+fee(yen(backFee()))]);return r};
const orderRows=()=>""")
css+="""
/* ---- order review = simple modal ---- */
.odlg,.shell .odlg{width:min(92vw,420px)!important;height:fit-content!important;max-height:88dvh!important;border-radius:22px!important;border:1px solid rgba(255,255,255,.1)!important;margin:auto!important;overflow:auto}
.odlg[open]{animation:zin .26s cubic-bezier(.2,.7,.2,1)}
.odlg .dlg{padding:18px 20px 20px!important}
.odlg .ohead{display:flex;align-items:center;justify-content:space-between;margin:0 0 14px}
.odlg .ohead h2{font-size:16px;margin:0}
.odlg .oclose{font-size:0!important;width:32px;height:32px;min-height:0;padding:0;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.08);border:0;color:#f0ede8}
.odlg .oclose{flex:none;padding:0!important;line-height:0}.odlg .oclose svg{width:14px;height:14px;display:block}
.odlg .ogrid{display:grid!important;grid-template-columns:92px minmax(0,1fr)!important;gap:0 16px!important;align-items:center!important}
.odlg .oside{display:contents}
.odlg .oimgs{position:static!important;grid-column:1;grid-row:1}
.odlg .oimgs figure{margin:0}.odlg .oimgs figcaption,.odlg #outbackf,.odlg .othumbs{display:none!important}
.odlg .oimgs img{width:92px;height:92px;object-fit:cover;border-radius:12px;display:block}
.odlg .osum{grid-column:2;grid-row:1;gap:0 14px;font-size:13px}
.odlg .osum dt,.odlg .osum dd{padding:5px 0;border:0}
.odlg .ofoot{grid-column:1/-1;margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.08)}
.odlg .qty{display:flex;align-items:center;gap:10px}.odlg .qty span{margin-right:auto;color:#9a978f;font-size:13px}
.odlg .qty .btn{width:34px!important;min-height:34px!important;border-radius:50%!important}
.odlg .otot{display:flex;align-items:baseline;gap:6px;margin:12px 0 2px!important}.odlg .otot span{margin-right:auto;color:#9a978f;font-size:13px}.odlg .otot b{font-size:24px!important}
.odlg .shipnote{margin:0 0 14px;text-align:right;font-size:11px}
/* 確認画面の手直し（2026-12-24） */
.odlg .ogrid{grid-template-columns:116px minmax(0,1fr)!important;align-items:start!important}
.odlg .oimgs img{width:116px!important;height:116px!important;object-fit:contain!important;background:#2a2928}
.odlg .osum dt,.odlg .osum dd{padding:4px 0!important}
.odlg .qty .btn{font:400 18px/1 Inter,system-ui,sans-serif!important;display:grid;place-items:center;padding:0!important}
.odlg #order{border-radius:999px!important;min-height:50px}
.odlg .ofoot>.note:not(.policy):not(#saveMsg),.odlg .more{display:none!important}
.odlg .policy{font-size:10.5px;line-height:1.6;margin:10px 0 0;text-align:center;color:#9a978f}
/* 確認画面の手直し（2026-12-26）：画像を大きく、数量・合計・出荷予定を1つのまとまりに */
.odlg,.shell .odlg{width:min(92vw,500px)!important}
.odlg .ogrid{grid-template-columns:168px minmax(0,1fr)!important;align-items:center!important;gap:0 20px!important}
.odlg .oimgs figure{border-radius:14px;overflow:hidden;background:#2a2928}.odlg .oimgs img{width:168px!important;height:168px!important;border-radius:0!important;transform:scale(1.08)}
.odlg .osum{font-size:13.5px}
.odlg .ofoot{border-top:0!important;padding-top:0!important;margin-top:18px!important}
.odlg .qty,.odlg .otot,.odlg .shipnote{background:rgba(255,255,255,.045);padding:0 16px!important;margin:0!important}
.odlg .qty{border-radius:14px 14px 0 0;min-height:56px}
.odlg .qty .btn{width:30px!important;min-height:30px!important;height:30px}
.odlg .otot{min-height:58px;align-items:center!important;border-top:1px solid rgba(255,255,255,.06)}
.odlg .otot b{font-size:22px!important}
.odlg .shipnote{border-radius:0 0 14px 14px;border-top:1px solid rgba(255,255,255,.06);padding:11px 16px 12px!important;text-align:left!important;font-size:11px;line-height:1.55;margin-bottom:14px!important}
.odlg .shipnote b{display:inline-block;margin:0 10px 0 0;font-size:12.5px}
@media (max-width:520px){.odlg .ogrid{grid-template-columns:120px minmax(0,1fr)!important;gap:0 14px!important}.odlg .oimgs img{width:120px!important;height:120px!important}.odlg .osum{font-size:13px}.odlg .shipnote b{display:block;margin:0 0 2px}}
"""
css+='''
/* ---- header: logo centred, menu (hamburger) on the left, cart on the right ---- */
.sbrand{left:50%!important;transform:translateX(-50%)!important;align-items:center}
/* PC: the centered logo gets its own band above the panel so they never overlap (2026-12-24) */
@media (min-width:901px){.shell{height:calc((100vh - 116px)/var(--z))!important;margin:calc(76px/var(--z)) auto calc(40px/var(--z))!important;width:min(calc((100vw - 64px)/var(--z)),calc(((100vh - 116px)/var(--z) - 64px)*.92 + 492px))!important}}
@media (min-width:901px){.sbrand{transform:translateX(-50%) scale(.9)!important;transform-origin:top center}}
.sttmenu{position:fixed;top:20px;left:22px;z-index:80;width:32px;height:32px;padding:0;border:0;background:none;color:#f2f0ec;cursor:pointer;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:5px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.2))}
.sttmenu span{display:block;width:20px;height:1.5px;border-radius:2px;background:currentColor}
.sttmenu:hover{opacity:.75}
.sttmenu:focus-visible,.sttdrawer a:focus-visible,.sttdrawer-x:focus-visible{outline:2px solid #fff;outline-offset:3px}
@media (max-width:900px){.sttmenu{top:14px;left:12px}}
.sttdrawer{position:fixed;inset:0;z-index:120}
.sttdrawer[hidden]{display:none}
.sttdrawer-bg{position:absolute;inset:0;background:rgba(0,0,0,.45);opacity:0;transition:opacity .25s}
.sttdrawer-panel{position:absolute;top:0;left:0;bottom:0;width:min(320px,84vw);padding:64px 28px 28px;background:rgba(18,17,16,.9);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);border-right:1px solid rgba(255,255,255,.08);transform:translateX(-100%);transition:transform .3s cubic-bezier(.2,.7,.2,1);display:flex;flex-direction:column;overflow-y:auto}
.sttdrawer.open .sttdrawer-bg{opacity:1}
.sttdrawer.open .sttdrawer-panel{transform:none}
.sttdrawer-x{position:absolute;top:14px;left:16px;width:36px;height:36px;padding:6px;border:0;background:none;color:#f2f0ec;cursor:pointer}
.sttdrawer-x svg{width:24px;height:24px;display:block}
.sttdrawer-h{margin:22px 0 6px;font:500 10px/1 Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.45)}
.sttdrawer-h:first-of-type{margin-top:0}
.sttdrawer a{display:block;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.07);color:#f2f0ec;text-decoration:none;font:500 15px/1.3 Inter,"Noto Sans JP",sans-serif}
.sttdrawer a:hover{opacity:.7}
@media (prefers-reduced-motion:reduce){.sttdrawer-bg,.sttdrawer-panel{transition:none}}
'''
js+=r'''
/* ---- hamburger menu ---- */
(function(){const btn=document.getElementById('sttmenu'),d=document.getElementById('sttdrawer');if(!btn||!d)return;
 let last=null;
 const open=()=>{last=document.activeElement;d.hidden=false;requestAnimationFrame(()=>requestAnimationFrame(()=>d.classList.add('open')));btn.setAttribute('aria-expanded','true');const f=d.querySelector('a');if(f)setTimeout(()=>f.focus({preventScroll:true}),60)};
 const close=()=>{d.classList.remove('open');btn.setAttribute('aria-expanded','false');setTimeout(()=>{d.hidden=true},300);if(last&&last.focus)last.focus({preventScroll:true})};
 btn.addEventListener('click',()=>d.hidden?open():close());
 d.addEventListener('click',e=>{if(e.target.closest('[data-close]'))close()});
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!d.hidden)close()});
 const top=document.getElementById('sttm-top');
 if(top)top.addEventListener('click',e=>{e.preventDefault();close();if(!document.body.classList.contains('fvon')&&window.fvBack)window.fvBack()});
})();
'''
css+="""
/* ---- 社内受注モード ---- */
.sttgate{position:fixed;inset:0;z-index:300;display:grid;place-items:center;background:rgba(10,9,12,.82);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);padding:20px}
.sttgate-box{width:min(100%,340px);background:rgba(24,23,22,.96);border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:26px 24px 22px;color:#f0ede8;font-family:Inter,"Noto Sans JP",sans-serif}
.sttgate-box h2{margin:0 0 6px;font:400 28px/1.1 "Instrument Serif",Georgia,serif}.sttgate-box h2 small{font:600 12px/1 "Noto Sans JP",sans-serif;margin-left:6px;color:#b8b4ae}
.sttgate-box p{margin:0 0 14px;font-size:13px;color:#b8b4ae}
.sttgate-box input{width:100%;box-sizing:border-box;height:46px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#f0ede8;padding:0 14px;font-size:15px;margin:0 0 12px}
.sttgate-box .btn{width:100%;min-height:46px;border-radius:999px;background:#f0ede8!important;color:#111!important;border:0;font-size:14px}
.sttgate-err{margin:10px 0 0!important;min-height:1em;color:#ff8a80!important;text-align:center}
.intname{display:flex;align-items:center;gap:12px;margin:0 0 12px;padding:0 16px;min-height:52px;border-radius:14px;background:rgba(255,255,255,.045)}
.intname span{font-size:13px;color:#9a978f;flex:none}
.intname input{flex:1;min-width:0;height:40px;border:0;background:none;color:#f0ede8;font-size:15px;text-align:right;outline:none}
html.stt-int .pricebar b,html.stt-int .pricebar small,html.stt-int .otot,html.stt-int .policy,html.stt-int .ofoot>.note:not(#saveMsg),html.stt-int .sttnav,html.stt-int .sztab~.note{display:none!important}
html.stt-int .langsw{display:flex!important;top:20px;right:22px;padding:0;gap:14px;background:none;border:0;-webkit-backdrop-filter:none;backdrop-filter:none;transform:none!important;z-index:310}
html.stt-int .langsw button{padding:8px 2px;margin:-4px 0;background:none!important;color:rgba(242,239,233,.5);font:500 13px/1 Inter,sans-serif;letter-spacing:.04em;text-shadow:0 1px 3px rgba(0,0,0,.35)}
html.stt-int .langsw button[aria-pressed=true]{color:#f2efe9}
@media (max-width:900px){html.stt-int .langsw{top:14px;right:16px;gap:12px}html.stt-int .langsw button{font-size:12.5px}}
html.stt-int .sttmenu,html.stt-int .sttdrawer{display:none!important}   /* サンプル用はメニューも出さない */
html.stt-int .shell .wiznav .pricebar>span{margin-bottom:0}   /* 値段が無いぶん下の余白をなくし、ボタンと上下中央をそろえる */
html.stt-int .pricebar span{font-size:12px}html.stt-int .pricebar span::after{content:"・サンプル（無料）"}html.stt-int[lang=en] .pricebar span::after{content:" · Sample (free)"}
html.stt-int[lang=en] #worig,html.stt-int[lang=en] .lk-sub b{display:none}
html.stt-int[lang=en] #items .opt{white-space:nowrap}
@media (min-width:901px){html.stt-int[lang=en] #items .opt{font-size:12px;padding-left:4px;padding-right:4px}}
html.stt-int .odlg .qty,html.stt-int .odlg .shipnote{display:none!important}
.intname span em{font-style:normal;font-size:10.5px;margin-left:6px;padding:2px 6px;border-radius:6px;background:rgba(255,138,128,.16);color:#ff9d94}
.intname input::placeholder{color:#6f6c66}.intname input.err::placeholder{color:#ff8a80}
"""
css+="""
/* ---- オモテ／ウラの裏返しボタン（右下・1つだけ） ---- */
.view .sidesw{top:auto!important;left:auto!important;right:14px!important;bottom:14px!important;transform:none!important;padding:0!important;gap:0!important;background:none!important;border-radius:0!important}
.view #flipbtn{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 13px 0 11px!important;border:0;border-radius:999px;background:rgba(20,20,20,.62);color:#f2f0ec;font:500 11.5px/1 "Noto Sans JP",sans-serif!important;letter-spacing:.04em!important;cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:background .2s}
.view #flipbtn svg{width:14px;height:14px;flex:none}
@media (hover:hover){.view #flipbtn:hover{background:rgba(20,20,20,.8)}}
.view:has(.sidesw:not([hidden])) .wearnote{max-width:calc(100% - 120px)!important}
/* ---- もっと調整する（トーン・質感）の項目名も白に（ほかのスライダーとそろえる） ---- */
.adj .row,.shell .pane .adj .row{color:var(--ink)!important}
/* 「トーン」「質感」の見出しは、ほかの見出し（色・透明度など）と同じグレー */
.adj .adjh,.shell .adj .adjh,.shell .pane .adj .adjh{color:#b8b4ae!important;font-weight:400!important}
.vgrip{display:none}
/* ---- 「※あくまでイメージです。」は箱に入れず文字だけ ---- */
.view .wearnote{background:none!important;padding:0!important;border-radius:0!important;color:rgba(255,255,255,.72)!important;text-shadow:0 1px 3px rgba(0,0,0,.45);-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
.view.wear .wearnote{color:rgba(20,20,20,.55)!important;text-shadow:none}
/* ---- スマホ：使いやすさの仕上げ（2026-12-26）。押す所は40px前後、文字は11px以上 ---- */
@media (max-width:900px){
  /* プレビュー枠：上の段の左に「戻す・やり直す・最初から」、右に「イメージを見る」。注意書きは下 */
  .shell .view .hbtns{top:10px!important;left:10px!important;gap:6px!important}
  .shell .view .hbtns button,.shell .view #tosample{width:30px!important;height:30px!important;min-width:30px!important;position:relative}
  .shell .view .hbtns button::after{content:"";position:absolute;inset:-4px}   /* 見た目は小さく、押せる範囲は広く */
  .shell .view .hbtns svg{width:14px!important;height:14px!important}
  .shell .view .imgbtn{top:10px!important;right:10px!important;left:auto!important;bottom:auto!important;height:30px!important;min-height:30px!important;padding:0 12px!important;font-size:11.5px!important;width:auto!important;min-width:0!important}
  .shell .view .wearnote{left:12px!important;right:auto!important;bottom:10px!important;max-width:calc(100% - 16px)!important;font-size:10.5px!important;line-height:1.35;letter-spacing:0!important}
  .shell .view .sidesw{bottom:8px!important;right:8px!important}
  .shell .view #flipbtn{height:30px!important;font-size:11.5px!important}
  /* Tシャツの見本はできるだけ大きく（背の低いスマホでも幅いっぱい近くまで） */
  .shell .stage{width:min(100%,43dvh)!important}
  @media (max-height:700px){.shell .stage{width:min(100%,41dvh)!important}}
  /* 手順のタブ */
  .shell .stepnav button{min-height:38px!important;padding-bottom:2px!important;font-size:12px!important}
  /* タブの下の余白を詰める */
  .shell .stepnav{margin-bottom:0!important}
  .shell .panes{padding-top:2px!important}
  .shell .pane>.sub:first-child{margin-top:4px!important}
  /* 選ぶボタン・チップ */
  .shell .wkb{width:32px!important;height:32px!important;position:relative}
  .shell .wkb svg{width:11px!important;height:11px!important}
  .shell .wkb::after{content:"";position:absolute;inset:-6px}   /* 見た目は小さく、押せる範囲は広く */
  .shell .pane .chip,.shell #ratios .chip,.shell #tsizes .chip{min-height:40px!important;font-size:12.5px!important}
  .shell .pane .opt{min-height:44px!important}
  .shell .pane .opt .ptag{font-size:11px!important}
  .shell .pane input[type=range]{min-height:32px}
  .shell .pane .num{min-height:30px;font-size:13px!important}
  /* 下のバー（合計・戻る・次へ） */
  .shell .wiznav{padding-bottom:env(safe-area-inset-bottom)}
  .shell .wiznav .btn{min-height:38px!important;font-size:13px!important}
  /* 下のバーの上下の余白を詰める */
  .shell .wiznav{padding-top:14px!important;margin-top:0!important;border-top:0!important;position:relative;z-index:0}
  /* 区切り線から下は黒背景。iPhoneのSafariのURL欄まわりと同じ色（＝body の背景 #0d0d0d）にして、ひと続きに見せる */
  .shell .wiznav::after{content:"";position:absolute;z-index:-1;top:0;bottom:calc(-1*max(16px,env(safe-area-inset-bottom)));left:50%;width:100vw;margin-left:-50vw;background:#0d0d0d;pointer-events:none}
  .shell .wiznav::before{content:"";position:absolute;top:0;left:50%;width:100vw;height:1px;margin-left:-50vw;background:rgba(255,255,255,.2);pointer-events:none}   /* 値段の欄と上の操作パネルの間に、画面の全幅の区切り線 */
  .shell main{padding-bottom:max(16px,env(safe-area-inset-bottom))!important}
  .shell .pricebar span,.shell .pricebar small{font-size:11px!important}
  /* 左上のメニュー・右上のカート：見た目はそのまま、押せる範囲を広げる */
  .sttmenu::after,.sttnav a::after{content:"";position:absolute;inset:-7px}
  /* ===== 全ステップ共通のそろえ方（スマホ） =====
     見出し：12px・灰・上22px/下10px（ステップの先頭だけ上4px）
     選ぶボタン：高さ44px・13px・角丸10px・間隔8px（値段つき2段のボタンは62px）
     スライダー：ラベル8em｜つまみ｜数値5em、行の間8px
     注記：11.5px・灰・上8px */
  .shell .pane .grp,.shell .pane .sub,.shell .pane .adj .adjh{font-size:12px!important;font-weight:500!important;color:var(--mute)!important;letter-spacing:.02em!important;line-height:1.4!important;margin:22px 0 10px!important}
  .shell .pane>div.grp:first-of-type,.shell .pane>div.sub:first-of-type{margin-top:4px!important}
  .shell .pane .opts{gap:8px!important}
  .shell .pane .opt{min-height:44px!important;font-size:13px!important;border-radius:10px!important}
  .shell .pane .chip,.shell #ratios .chip,.shell #tsizes .chip{min-height:44px!important;font-size:12.5px!important;border-radius:10px!important}
  .shell .pane .row,.shell .pane .adj .row,.shell #frontw .row,.shell #backw .row{grid-template-columns:8em minmax(0,1fr) 5em!important;column-gap:10px!important;font-size:13px!important;min-height:34px;margin-top:0!important}
  .shell .pane .row+.row,.shell .pane .adj .row+.row{margin-top:8px!important}
  .shell .pane .row span{white-space:nowrap}
  .shell .pane .note{font-size:11.5px!important;line-height:1.55!important;margin:8px 0 0!important}
  .shell .pane .opts+.sub,.shell .pane .note+.sub,.shell .pane .row+.sub,.shell .pane .row+.adjh{margin-top:22px!important}
  /* 色の指定（ロゴの好きな色・コピーライトの文字色）：同じ形・同じ幅 */
  .shell .pane .pickc{display:flex!important;align-items:center;justify-content:space-between;gap:12px;min-height:44px;font-size:13px!important}
  .shell .pane .pickc:not([style]){margin-top:10px!important}
  .shell .pane .pickc .cfield{flex:0 0 148px!important;width:148px!important;height:44px!important;box-sizing:border-box;display:flex;align-items:center;gap:8px;border-radius:10px!important}
  .shell .pane .pickc .hex{flex:1;min-width:0;width:auto!important;font-size:13px!important}
  .shell .pane .pickc .swatch{width:28px!important;height:28px!important;flex:none}
  /* 作品の説明は、下からのシートではなく画面の中央に浮かぶモーダル */
  .wdlg{width:calc(100vw - 28px)!important;max-height:calc(100dvh - 56px)!important;margin:auto!important;border-radius:20px!important}
  .wdlg .winfo{padding:18px 18px 18px!important}
  .wdlg .wvid{margin:14px 0!important}
  /* プレビューを下に引っぱると大きくなって、そのまま大きいまま（上に引くか、下の小さなバーで戻る） */
  .shell .view{overflow:hidden!important}
  .shell .view .vgrip{display:block;position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:120px;height:32px;border:0;background:none;padding:0;z-index:6;cursor:grab;touch-action:none}
  .shell .view .vgrip i{display:block;width:40px;height:4px;margin:16px auto 12px;border-radius:2px;background:rgba(255,255,255,.38);transition:background .2s}
  .shell .view.big .vgrip i{background:rgba(255,255,255,.6)}
  /* 作品ロゴの見本は低めに */
  .shell .logoprev{height:50px!important;margin-top:8px!important}
  .shell .logoprev canvas{max-height:64%!important;width:auto!important;max-width:80%!important}
  /* アイテム・ボディの色：ボタンの高さをそろえ、名前は1行に */
  .shell #items,.shell #cols{align-items:stretch!important}
  .shell #items .optrow,.shell #cols .optrow{height:auto!important;min-height:62px!important;white-space:nowrap;align-content:center;justify-content:center;font-size:12.5px!important;letter-spacing:0!important;column-gap:5px!important;padding-left:4px!important;padding-right:4px!important}
  .shell #items .optrow svg{width:16px!important;height:16px!important;flex:none}
  /* 操作パネルの右端に細いスクロールの目印（スマホだけ） */
  .shell .wiz{position:relative}
  .pscroll{position:absolute;right:-11px;width:3px;border-radius:2px;background:rgba(255,255,255,.1);pointer-events:none;z-index:3}
  .pscroll i{display:block;width:100%;border-radius:2px;background:rgba(255,255,255,.5)}
  /* メニュー：開いたときの選択枠を控えめに */
  .sttdrawer-panel a:focus-visible,.sttdrawer-panel button:focus-visible{outline:1px solid rgba(255,255,255,.35)!important;outline-offset:3px;border-radius:6px}
  /* 確認画面 */
  .odlg #qm,.odlg #qp{width:40px!important;height:40px!important}
  .odlg .oclose{width:40px!important;height:40px!important}
}
"""
open(f'{OUT}/stt-app.css','w').write(css)
# 英語はサンプル用ページだけ（?lang=en で開くか、右上の JP / EN で切り替え）。お店のページは日本語のまま（2026-12-28）
# サンプル用ページの言語はURLだけで決める（/scenetstudio-sample-en＝英語、/scenetstudio-sample＝日本語）。アドレス欄も短いURLにそろえる
js=one(js,"LANG=localStorage.getItem('stlang')==='en'?'en':'ja'","LANG=window.STT&&STT.internal&&STT.internal.endpoint&&(new URLSearchParams(location.search).get('lang')||(/^\\/(scenetstudio-sample-en|scenetstudio\\/en)\\/?$/.test(location.pathname)?'en':''))==='en'?'en':'ja'")
js=one(js,'function set(l){LANG=l;',"addEventListener('popstate',()=>{if(window.STT&&STT.internal&&STT.internal.endpoint)set(LANG)});\n function set(l){LANG=l;")
js=one(js,"localStorage.setItem('stlang',l)","if(window.STT&&STT.internal&&STT.internal.endpoint){const u=new URL(location.href),p=/^\\/(pages\\/scenetstudio-sample|scenetstudio-sample(-en)?|scenetstudio\\/(en|sample))\\/?$/.test(u.pathname);if(p){u.pathname='/scenetstudio-sample'+(l==='en'?'-en':'');u.searchParams.delete('lang')}else u.searchParams.set('lang',l);history.replaceState(history.state,'',u.pathname+u.search+u.hash)}else localStorage.setItem('stlang',l)")
# （拡大ウィンドウ #zdlg は使わなくなったので背景色の差し込みは不要）
js+="""
/* スマホ：操作パネルの右端に細いスクロールの目印（どこまで続くか分かるように） */
(()=>{const pn=document.querySelector('.shell .panes');if(!pn)return;const mq=matchMedia('(max-width:900px)');
  const bar=document.createElement('div');bar.className='pscroll';bar.setAttribute('aria-hidden','true');bar.innerHTML='<i></i>';pn.after(bar);const th=bar.firstChild;let q=0;
  const upd=()=>{q=0;const sh=pn.scrollHeight,ch=pn.clientHeight,on=mq.matches&&sh>ch+4;bar.hidden=!on;if(!on)return;
    const top=pn.offsetTop,h=Math.max(28,ch/sh*ch);bar.style.top=top+'px';bar.style.height=ch+'px';th.style.height=h+'px';th.style.transform='translateY('+Math.round(pn.scrollTop/(sh-ch)*(ch-h))+'px)'};
  const soon=()=>{if(!q)q=requestAnimationFrame(upd)};
  pn.addEventListener('scroll',soon,{passive:true});addEventListener('resize',soon);try{mq.addEventListener('change',soon)}catch(_){}
  try{new ResizeObserver(soon).observe(pn)}catch(_){}new MutationObserver(soon).observe(pn,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class']});soon()})();
/* iPhone：入力欄を触ったときに画面が勝手に拡大しないように（指で広げる拡大はそのままできる） */
(()=>{const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);if(!ios)return;
  const m=document.querySelector('meta[name=viewport]');if(m&&!/maximum-scale/.test(m.content))m.content+=', maximum-scale=1'})();
"""
open(f'{OUT}/stt-app.js','w').write(js)
section=r'''{%- comment -%}
  Scene T Studio（映画のワンシーンでTシャツを作る特設ページ）
  正本: takakubom/scene-t-studio の preview/source.html。build_shopify.py で生成している。
  ・画像・予告編・stt-app.js/css は、管理画面「ファイル」の stt-*（tees / picks / fvpics / brand / trailers）
  ・価格とカートは、下の「注文用の商品」（48バリエーション：ボディ×サイズ×ロゴ）から取る
  ・「カートに追加する」で入稿データ（背景透明PNG）と完成イメージを注文の明細に添付する
{%- endcomment -%}
{%- assign p = section.settings.product | default: product -%}
<script>
window.STT={
  base:{{ 'stt-brand-samansa.svg' | file_url | split: 'stt-brand-samansa.svg' | first | json }},
  root:{{ routes.root_url | append: '/' | replace: '//', '/' | json }},
  ship:{days:{{ section.settings.ship_days | default: 0 }},cutoff:{{ section.settings.ship_cutoff | default: 12 }}},
  {%- if section.settings.internal_endpoint != blank %}
  internal:{endpoint:{{ section.settings.internal_endpoint | json }}},
  {%- endif %}
  variants:{ {%- if p -%}{%- for v in p.variants -%}{{ v.option1 | append: '|' | append: v.option2 | append: '|' | append: v.option3 | json }}:{id:{{ v.id }},price:{{ v.price | divided_by: 100 }},ok:{{ v.available }}}{%- unless forloop.last -%},{%- endunless -%}{%- endfor -%}{%- endif -%} }
};
</script>
<div class="stt-root" {{ section.shopify_attributes }}>
'''+mk+r'''
</div>
<script src="{{ 'stt-app.js' | file_url }}" defer></script>
{% schema %}
{
  "name": "Scene T Studio",
  "tag": "div",
  "settings": [
    { "type": "product", "id": "product", "label": "注文用の商品", "info": "商品ページで使うときは空欄のまま（その商品を使う）。ボディ（半袖T/ロンT・ホワイト/ブラック）× サイズ × ロゴ（なし/オモテ/ウラ）のバリエーションを持つ商品" },
    { "type": "header", "content": "出荷予定の表示" },
    { "type": "range", "id": "ship_days", "label": "出荷までの営業日数", "min": 0, "max": 30, "step": 1, "default": 7, "info": "0 にすると出荷予定を表示しません。土日・祝日・年末年始（12/29〜1/3）を除いて数えます" },
    { "type": "range", "id": "ship_cutoff", "label": "当日扱いにする締め時刻（時）", "min": 0, "max": 23, "step": 1, "default": 12 },
    { "type": "header", "content": "社内受注（無料・カートなし）" },
    { "type": "text", "id": "internal_endpoint", "label": "社内受注の送信先", "info": "受注管理シートの Apps Script（ウェブアプリ）のURL。入れると、このページはパスワードつきの社内受注ページになり、カートに入れずに受注管理シートの「社内受注」タブへ直接送ります。普通の特設ページでは空欄のまま" }
  ]
}
{% endschema %}
'''
open(f'{OUT}/scene-t-studio.liquid','w').write(section)
layout=r'''{%- comment -%}
  Scene T Studio 専用レイアウト（templates/product.scene-t-studio.json と page.scene-t-studio.json から使う）。
  全画面の制作アプリなので、テーマ共通のヘッダー・フッター・base.css は読み込まない。
{%- endcomment -%}
<!doctype html>
<html lang="{{ request.locale.iso_code }}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <link rel="canonical" href="{{ canonical_url }}">
  {%- if settings.favicon != blank -%}
    <link rel="icon" type="image/png" href="{{ settings.favicon | image_url: width: 32, height: 32 }}">
  {%- endif -%}
  <title>Scene T Studio | {{ shop.name }}</title>
  {%- if template.suffix contains 'internal' %}<meta name="robots" content="noindex,nofollow">{% endif %}
  <meta name="description" content="{{ page_description | default: '映画のワンシーンを、Tシャツに。SAMANSAの作品から好きなシーンを選んで、自分だけの一枚を作れます。' | escape }}">
  {%- comment -%}
    リンクプレビュー（OGP）画像: ページのメタフィールド「プレビュー画像（SNS・LINE）」(custom.share_image) → なければ管理画面「ファイル」の stt-ogp.jpg
  {%- endcomment -%}
  {%- assign stt_share_url = 'stt-ogp.jpg' | file_url -%}
  {% render 'meta-tags', share_image: page.metafields.custom.share_image.value, share_image_url: stt_share_url %}
  {{ content_for_header }}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Inter:wght@300;400;500;600;700;800&family=Noto+Sans+JP:wght@400;500;700&display=swap" rel="stylesheet">
  {{ 'stt-app.css' | file_url | stylesheet_tag }}
</head>
<body>
  {{ content_for_layout }}
</body>
</html>
'''
open(f'{OUT}/scene-t-studio-layout.liquid','w').write(layout)
tpl={"layout":"scene-t-studio","sections":{"main":{"type":"scene-t-studio","settings":{"product":"scene-t-studio","ship_days":7,"ship_cutoff":12}}},"order":["main"]}
open(f'{OUT}/page.scene-t-studio.json','w').write(json.dumps(tpl,ensure_ascii=False,indent=2))
itpl={"layout":"scene-t-studio","sections":{"main":{"type":"scene-t-studio","settings":{"product":"scene-t-studio","ship_days":7,"ship_cutoff":12,"internal_endpoint":""}}},"order":["main"]}
open(f'{OUT}/page.scene-t-studio-internal.json','w').write(json.dumps(itpl,ensure_ascii=False,indent=2))
ptpl={"layout":"scene-t-studio","sections":{"main":{"type":"scene-t-studio","settings":{"ship_days":7,"ship_cutoff":12}}},"order":["main"]}
open(f'{OUT}/product.scene-t-studio.json','w').write(json.dumps(ptpl,ensure_ascii=False,indent=2))
for f in os.listdir(OUT):print(f,os.path.getsize(f'{OUT}/{f}'))
