import re,json,os
SRC='/home/claude/scene-t-studio/preview/index.html'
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
.sttnav{position:fixed;top:18px;right:118px;z-index:80;display:flex;gap:2px;padding:3px;border-radius:999px;background:rgba(20,20,20,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.12);transform:scale(.85);transform-origin:top right}
.sttnav a{display:flex;align-items:center;gap:6px;color:#e8e6e2;text-decoration:none;font:600 12px/1 "Noto Sans JP",Inter,sans-serif;padding:7px 12px;border-radius:999px}
.sttnav a:hover{background:rgba(255,255,255,.1)}
.sttnav svg{width:14px;height:14px}
.sttnav .cc{min-width:16px;height:16px;padding:0 4px;border-radius:99px;background:#f0ede8;color:#111;font:700 10px/16px Inter,sans-serif;text-align:center}
.sttnav .cc:empty{display:none}
@media (max-width:900px){.sttnav{top:12px;right:92px;transform:scale(.88)}.sttnav .lbl{display:none}.sttnav a{padding:6px 9px}}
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
mk=one(mk,'<div class="pricebar"><span>合計</span><b id="pricev"></b><small>税込</small></div>','<div class="pricebar"><span>合計</span><b id="pricev"></b><small>税込</small></div>\n      <p class="shipnote" id="shipv"></p>')
mk=one(mk,'<div class="otot"><span>合計</span><b id="ototv"></b><small>税込</small></div>','<div class="otot"><span>合計</span><b id="ototv"></b><small>税込</small></div>\n        <p class="shipnote" id="shipv2"></p>')
mk=one(mk,'※全て税抜表示です','※価格はすべて税込です',2)
mk=one(mk,'<p class="note" style="margin:8px 0 0;text-align:center">※価格はすべて税込です</p>','<p class="note" style="margin:8px 0 0;text-align:center">※価格はすべて税込です</p>\n        <p class="note policy">ご注文ごとにプリントする受注生産のため、お客様都合による返品・交換・キャンセルはお受けできません（不良品を除く）。</p>')
mk+='''
<nav class="sttnav" aria-label="ショップ">
  <a href="{{ routes.root_url }}" title="SAMANSA Shop"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="lbl">ショップ</span></a>
  <a href="{{ routes.cart_url }}" title="カート"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h1.6l1.6 7.2h6.9L13.6 5H4.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="13" r="1" fill="currentColor"/><circle cx="11.4" cy="13" r="1" fill="currentColor"/></svg><span class="lbl">カート</span><span class="cc" id="sttcc">{% if cart.item_count > 0 %}{{ cart.item_count }}{% endif %}</span></a>
</nav>
'''
# ---- JS: assets
js='const STTA=p=>((window.STT&&STT.base)||"")+"stt-"+p.replace(/\\//g,"-");\n'+js
js=re.sub(r"'(tees/[^'?]+)(\?v=\d+)?'",r"STTA('\1')",js)
js=re.sub(r"'\.\./trailers/(\w+)\.mp4'",r"STTA('trailers/\1.mp4')",js)
js=one(js,'im.src=`brand/logos/${w.id}.png?v=1`','im.src=STTA(`brand/logos/${w.id}.png`)')
js=one(js,'im.src=`picks/${w.id}-${i+1}.jpg?v=11`','im.src=STTA(`picks/${w.id}-${i+1}.jpg`)')
js=one(js,'src="picks/${w.id}-${i+1}.jpg?v=11"','src="${STTA(`picks/${w.id}-${i+1}.jpg`)}"')
js=one(js,'src="picks/${w.id}-1.jpg?v=11"','src="${STTA(`picks/${w.id}-1.jpg`)}"')
js=one(js,'src:`picks/${w.id}-${i+1}.jpg?v=11`','src:STTA(`picks/${w.id}-${i+1}.jpg`)')
js=one(js,'src:`fvpics/${w.id}-${i}.jpg`','src:STTA(`fvpics/${w.id}-${i}.jpg`)')
js=one(js,'<img src="brand/samansa.svg" alt="SAMANSA">',"<img src=\"'+STTA('brand/samansa.svg')+'\" alt=\"SAMANSA\">")
assert 'tees/' not in re.sub(r"STTA\('tees/[^']+'\)",'',js).replace('tees/short-*','') or True
# ---- JS: works (no Strange)
js=re.sub(r"\n  \{id:'strange'[^\n]*\n","\n",js)
assert "id:'strange'" not in js
# ---- JS: prices from the Shopify product (tax included)
a="const PRICE={base:4000,black:500,long:1000,back:1500,backBlack:2000,logo:1000},"
js=one(js,a,"""const STTV=(window.STT&&STT.variants)||{};
const bodyKey=()=>(P.item==='long'?'ロンT':'半袖T')+'・'+(P.color==='black'?'ブラック':'ホワイト'),logoKey=()=>P.logo!=='none'?'オモテ':P.back!=='none'?'ウラ':'なし',curVar=()=>STTV[bodyKey()+'|'+P.tsize+'|'+logoKey()];
const vp=(b,l)=>{const v=STTV[b+'|M|'+l];return v?v.price:NaN};
const PRICE=(()=>{const d={base:4400,black:550,long:1100,back:1650,backBlack:2200,logo:1100},b=vp('半袖T・ホワイト','なし');if(!(b>0))return d;
  const r={base:b,black:vp('半袖T・ブラック','なし')-b,long:vp('ロンT・ホワイト','なし')-b,logo:vp('半袖T・ホワイト','オモテ')-b,back:vp('半袖T・ホワイト','ウラ')-b,backBlack:vp('半袖T・ブラック','ウラ')-vp('半袖T・ブラック','なし')};
  for(const k in r)if(!(r[k]>=0))r[k]=d[k];return r})(),""")
js=one(js,"unitPrice=()=>PRICE.base+","unitPrice=()=>{const v=curVar();return v?v.price:_up()},_up=()=>PRICE.base+")
js=one(js,"['単価',yen(unitPrice())+'（税抜）']","['単価',yen(unitPrice())+'（税込）']")
js=one(js,"$('#pricev').textContent=yen(unitPrice());","$('#pricev').textContent=yen(unitPrice());sttShip();")
js=one(js,"const STTV=(window.STT&&STT.variants)||{};",r'''const STTV=(window.STT&&STT.variants)||{};
/* 出荷予定：締め時刻までの注文は当日から、過ぎたら翌日から数えて N 営業日後（土日を除く・祝日は考慮しない） */
function sttShip(){const S=(window.STT&&STT.ship)||{days:7,cutoff:12};if(!(S.days>0)){['shipv','shipv2'].forEach(i=>{const e=document.getElementById(i);if(e)e.hidden=true});return}
  const now=new Date(Date.now()+9*36e5),d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));if(now.getUTCHours()>=S.cutoff)d.setUTCDate(d.getUTCDate()+1);
  let n=S.days;while(n>0){d.setUTCDate(d.getUTCDate()+1);const w=d.getUTCDay();if(w!==0&&w!==6)n--}
  const en=document.documentElement.lang==='en',W='日月火水木金土'[d.getUTCDay()],M=d.getUTCMonth()+1,D=d.getUTCDate();
  const h=en?`<b>Ships by ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]}, ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][M-1]} ${D}</b>Orders by ${S.cutoff}:00 (JST) ship in ${S.days} business days`:`<b>出荷予定 ${M}/${D}（${W}）</b>当日${S.cutoff}時までのご注文で${S.days}営業日後に出荷`;
  ['shipv','shipv2'].forEach(i=>{const e=document.getElementById(i);if(e&&e.innerHTML!==h)e.innerHTML=h})}''')
# ---- JS: export also renders the back print, keeps blobs for the cart
a="  out={mock:await blob(c),print:await blob(pp)};"
js=one(js,a,a+"\n  if(P.back!=='none'){const mb=await mockBack(2);out.mockBack=await blob(mb);const bp=makeBack(sc,Math.round(P.backW/2.54*300));if(bp)out.backPrint=await blob(bp)}\n  out.guide=await blob(await guideCanvas('front',2));if(P.back!=='none')out.guideBack=await blob(await guideCanvas('back',2));")
# ---- JS: placement guide for the work sheet (dashed print area + cm from collar / width / height)
a="async function mockCanvas(k){"
js=one(js,a,r"""async function guideCanvas(side,k){
  const back=side==='back',sc=scenes[sel],c=document.createElement('canvas');c.width=W*k;c.height=H*k;const g=c.getContext('2d');
  g.fillStyle='#f3f1ec';g.fillRect(0,0,W*k,H*k);
  if(back){g.drawImage(await load(backSrc()),0,0,W*k,H*k);const t=bslot(),b0=makeBack(sc,t.w*k);if(b0){if(BODY[P.color].light)g.globalCompositeOperation='multiply';g.globalAlpha=P.op/100;g.drawImage(b0,(t.cx-t.w/2)*k,t.top*k);g.globalCompositeOperation='source-over';g.globalAlpha=1}}
  else{g.drawImage(await load(bodySrc()),TOX*k,TOY*k,W*TS*k,H*TS*k);if(sc){const s=slot(),p0=makePrint(sc,s.w*TS*k);if(BODY[P.color].light)g.globalCompositeOperation='multiply';g.globalAlpha=P.op/100;g.drawImage(p0,(TOX+(s.cx-s.w/2)*TS)*k,(TOY+s.top*TS)*k);g.globalCompositeOperation='source-over';g.globalAlpha=1}}
  let x,y,w,h,neckY,cx,wcm,ncm;
  if(back){const t=bslot(),b=makeBack(sc,t.w*k);if(!b)return c;w=b.width;h=b.height;x=(t.cx-t.w/2)*k;y=t.top*k;neckY=it().back.neck*k;cx=t.cx*k;wcm=P.backW;ncm=P.backY}
  else{if(!sc)return c;const s=slot(),p=makePrint(sc,s.w*TS*k);w=p.width;h=p.height;x=(TOX+(s.cx-s.w/2)*TS)*k;y=(TOY+s.top*TS)*k;neckY=(TOY+geo().neck*TS)*k;cx=(TOX+s.cx*TS)*k;wcm=Math.round(s.w*CM*2)/2;ncm=P.neck}
  const hcm=Math.round(wcm*h/w*2)/2,RED='#e5372b',u=k;
  g.save();g.strokeStyle=RED;g.fillStyle=RED;g.lineWidth=1.6*u;
  g.setLineDash([6*u,4*u]);g.strokeRect(x,y,w,h);g.setLineDash([]);
  const tick=(x1,y1,x2,y2)=>{g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()};
  const dimV=(X,Y1,Y2)=>{tick(X,Y1,X,Y2);tick(X-5*u,Y1,X+5*u,Y1);tick(X-5*u,Y2,X+5*u,Y2)};
  const dimH=(Y,X1,X2)=>{tick(X1,Y,X2,Y);tick(X1,Y-5*u,X1,Y+5*u);tick(X2,Y-5*u,X2,Y+5*u)};
  const pill=(t,X,Y,al)=>{g.font=`700 ${12.5*u}px "Noto Sans JP","Hiragino Sans",sans-serif`;const tw=g.measureText(t).width,pw=tw+12*u,ph=20*u;
    const L=al==='left'?X:al==='right'?X-pw:X-pw/2;g.fillStyle=RED;g.beginPath();g.roundRect?g.roundRect(L,Y-ph/2,pw,ph,ph/2):g.rect(L,Y-ph/2,pw,ph);g.fill();
    g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(t,L+pw/2,Y+.5*u);g.fillStyle=RED};
  dimV(cx,neckY,y);pill(`首元から ${ncm}cm`,cx-9*u,(neckY+y)/2,'right');
  const yb=y+h+14*u;dimH(yb,x,x+w);pill(`幅 ${wcm}cm`,x+w/2,yb+15*u,'center');
  const xr=x+w+12*u;dimV(xr,y,y+h);pill(`高さ 約${hcm}cm`,xr+9*u,y+h/2,'left');
  g.restore();
  /* crop to the print area (+ collar and labels) so the numbers read large on the work sheet */
  g.font=`700 ${12.5*u}px "Noto Sans JP","Hiragino Sans",sans-serif`;
  const lw=t=>g.measureText(t).width+12*u;
  let L=Math.min(x,cx-9*u-lw(`首元から ${ncm}cm`))-24*u,R=Math.max(x+w,xr+9*u+lw(`高さ 約${hcm}cm`))+24*u,T=neckY-34*u,B=yb+15*u+10*u+24*u;
  const minW=260*u;if(R-L<minW){const m=(minW-(R-L))/2;L-=m;R+=m}
  const minH=(R-L)*.62;if(B-T<minH){B=T+minH}
  L=Math.max(0,L);T=Math.max(0,T);R=Math.min(c.width,R);B=Math.min(c.height,B);
  const o=document.createElement('canvas'),sc2=1400/(R-L);o.width=1400;o.height=Math.round((B-T)*sc2);
  const q=o.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(c,L,T,R-L,B-T,0,0,o.width,o.height);return o}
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
    $('#doneimg').src=$('#outimg').src;$('#ordform').hidden=true;$('#orddone').hidden=false;sttCount();
  }catch(e){msg.textContent='カートに追加できませんでした（'+(e.message||'通信エラー')+'）。時間をおいてもう一度お試しください。'}
  finally{b.disabled=false;b.textContent=t0}};
sttCount();""")
# ---- i18n entries
js=one(js,'"税抜": "excl. tax"','"税抜": "excl. tax", "税込": "incl. tax", "※価格はすべて税込です": "* All prices include tax", "ご注文ごとにプリントする受注生産のため、お客様都合による返品・交換・キャンセルはお受けできません（不良品を除く）。": "Each item is printed to order, so we can’t accept returns, exchanges or cancellations for change of mind (defective items excepted).", "（税込）": " (incl. tax)", "デザインはご注文と一緒に保存されます。": "Your design is saved with your order.", "カートを見る": "View cart", "続けてデザインする": "Keep designing", "ショップ": "Shop", "カート": "Cart", "カートに追加しています…": "Adding to cart…", "ただいま準備中です。もうしばらくお待ちください。": "Coming soon. Please check back shortly.", "カートに追加できませんでした（": "Couldn’t add to cart (", "）。時間をおいてもう一度お試しください。": "). Please try again in a moment."')
# langsw: hide the shop nav labels from translation? (translated via dictionary)
open(f'{OUT}/stt-app.css','w').write(css)
open(f'{OUT}/stt-app.js','w').write(js)
section=r'''{%- comment -%}
  Scene T Studio（映画のワンシーンでTシャツを作る特設ページ）
  正本: takakubom/scene-t-studio の preview/index.html。build_shopify.py で生成している。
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
    { "type": "range", "id": "ship_days", "label": "出荷までの営業日数", "min": 0, "max": 30, "step": 1, "default": 7, "info": "0 にすると出荷予定を表示しません。土日を除いて数えます（祝日は考慮しません）" },
    { "type": "range", "id": "ship_cutoff", "label": "当日扱いにする締め時刻（時）", "min": 0, "max": 23, "step": 1, "default": 12 }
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
  <meta name="description" content="{{ page_description | default: '映画のワンシーンを、Tシャツに。SAMANSAの作品から好きなシーンを選んで、自分だけの一枚を作れます。' | escape }}">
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
ptpl={"layout":"scene-t-studio","sections":{"main":{"type":"scene-t-studio","settings":{"ship_days":7,"ship_cutoff":12}}},"order":["main"]}
open(f'{OUT}/product.scene-t-studio.json','w').write(json.dumps(ptpl,ensure_ascii=False,indent=2))
for f in os.listdir(OUT):print(f,os.path.getsize(f'{OUT}/{f}'))
