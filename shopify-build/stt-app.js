const STTA=p=>((window.STT&&STT.base)||"")+"stt-"+p.replace(/\//g,"-");
{
const $=s=>document.querySelector(s);
const W=600,H=600,FPS=24;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const tc=t=>{const f=Math.round(t*FPS),s=Math.floor(f/FPS);return [Math.floor(s/60),s%60,f%FPS].map(n=>String(n).padStart(2,'0')).join(':')};
const CAPFONT='Inter,"Noto Sans JP","Hiragino Kaku Gothic ProN",sans-serif';

/* ---------- tee body (long-sleeve photos, 800×800) ---------- */
const BODY={
  black:{name:'ブラック',dot:'#232325',body:'#1c1c1c',ink:'#f2f2ef'},
  white:{name:'ホワイト',dot:'#ffffff',body:'#f6f6f4',ink:'#1a1a1a',light:true},
  wash:{name:'ウォッシュブラック',short:'ウォッシュ',dot:'#3a3a3c',body:'#2e2e30',ink:'#f2f2ef'},
  fade:{name:'フェードブラック',dot:'#46464a',body:'#38383b',ink:'#f2f2ef'},
  fadew:{name:'フェードホワイト',dot:'#efe9dc',body:'#f1ece0',ink:'#1a1a1a',light:true}
};
/* フェードホワイト（United Athle 4230／4231・0958）は半袖T・ロンTだけ */
const COLORS=['white','black','fadew','fade'],colsFor=i=>i==='sweat'?['white','black','fade']:COLORS,dark=()=>!BODY[P.color].light;

/* tee photo fills the stage (TS=1); kept as variables in case the tee is ever inset */
const TS=1,TOX=0,TOY=0;
/* items: each has black/white transparent cut-outs (800×800 → 600×600) and its own collar/centre position.
   Both photos are shot at the same scale, so one cm scale (CM) serves both. */
/* All body photos are scaled to one cm scale (CM) and aligned so the collar centre sits at the same point
   (front x299 y127 / back x299 y96), so the print never moves when the body is changed. Only hem/side differ. */
const ITEMS={
  short:{name:'半袖T',back:{neck:96,cx:299,src:{black:STTA('tees/short-black-back.png'),white:STTA('tees/short-white-back.png'),fade:STTA('tees/short-fade-back.png'),fadew:STTA('tees/short-fadew-back.png')}},neck:127,cx:299,hem:516,side:144,src:{black:STTA('tees/short-black.png'),white:STTA('tees/short-white.png'),fade:STTA('tees/short-fade.png'),fadew:STTA('tees/short-fadew.png')},geo:{fade:{hem:507,side:142},fadew:{hem:507,side:142}}},
  long:{name:'ロンT',back:{neck:96,cx:299,src:{black:STTA('tees/long-black-back.png'),white:STTA('tees/long-white-back.png'),fade:STTA('tees/long-fade-back.png'),fadew:STTA('tees/long-fadew-back.png')}},neck:127,cx:299,hem:527,side:144,src:{black:STTA('tees/long-black.png'),white:STTA('tees/long-white.png'),fade:STTA('tees/long-fade.png'),fadew:STTA('tees/long-fadew.png')},geo:{fade:{hem:481,side:142},fadew:{hem:481,side:142}}},
  /* United Athle 5399 (white/black) · 5267 (fade black) */
  sweat:{name:'スウェット',back:{neck:96,cx:299,src:{black:STTA('tees/sweat-black-back.png'),white:STTA('tees/sweat-white-back.png'),fade:STTA('tees/sweat-fade-back.png')}},neck:127,cx:299,hem:511,side:150,src:{black:STTA('tees/sweat-black.png'),white:STTA('tees/sweat-white.png'),fade:STTA('tees/sweat-fade.png')},geo:{black:{hem:517},fade:{hem:511}}}
};
/* small tee silhouettes for the item swatches */
const TEEICON={
  long:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3c.6 1.3 5.4 1.3 6 0l4.2 1.8 2.8 15.4-2.6.6L17 9v12H7V9l-2.4 11.8-2.6-.6L4.8 4.8Z" fill="currentColor"/></svg>',
  short:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4c.6 1.3 5.4 1.3 6 0l5 2.2 2.2 5-3 1.4-1.7-2.6V20H6.5V10L4.8 12.6l-3-1.4 2.2-5Z" fill="currentColor"/></svg>',
  sweat:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 3.4c.9 1.5 5.9 1.5 6.8 0l4.6 2 2.6 13.4-.9 1.7-2.5.5-.7-1.4L17 10v9.2l.6 1.8H6.4l.6-1.8V10l-1.5 9.6-.7 1.4-2.5-.5-.9-1.7L4 5.4Z" fill="currentColor"/></svg>'
};
const TSIZES=['S','M','L','XL'];
const it=()=>ITEMS[P.item]||ITEMS.short,bodySrc=()=>it().src[P.color]||it().src.black,geo=()=>({neck:it().neck,cx:it().cx,hem:it().hem,side:it().side,...((it().geo||{})[P.color]||{})});
/* ---------- fixed print spots (stage 600×600 = photo 800×800 at .75) ---------- */
const SLOTS=[
  {id:'L',name:'センター',cx:299,top:150,w:214}
];
const RATIOS=[{id:'169',name:'16:9',r:16/9},{id:'43',name:'4:3',r:4/3},{id:'11',name:'1:1',r:1},{id:'45',name:'4:5',r:.8},{id:'239',name:'シネスコ',r:2.39}];
const FINS=[{id:'color',name:'カラー'},{id:'mono',name:'モノクロ'}];
/* カラー／モノクロのアイコン：カラーは色相の円（高久保さんが案1を選択）、モノクロは半分だけ白い丸 */
const FINICON={color:'<i class="fic fic-c" aria-hidden="true"></i>',mono:'<svg class="fic" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8 1.7a6.3 6.3 0 0 1 0 12.6z" fill="currentColor"/></svg>'};
/* 仕上がりのテイスト：押すと濃さ・明るさ・コントラスト・彩度・黒/白抜き・ノイズ・フチがまとめて決まる */
const LOOKS=[
  {id:'natural',name:'ナチュラル',v:{op:85,br:0,ct:0,sat:0,kb:0,kw:0,gr:0,fe:0}},
  {id:'vintage',name:'ビンテージ',v:{op:80,br:3,ct:-10,sat:-22,kb:0,kw:10,gr:55,fe:25}},
  {id:'crisp',name:'くっきり',v:{op:95,br:0,ct:16,sat:10,kb:0,kw:0,gr:0,fe:0}},
  {id:'soft',name:'やわらか',v:{op:80,br:8,ct:-16,sat:-10,kb:0,kw:0,gr:15,fe:50}}];
const lookNow=()=>{const L=LOOKS.find(l=>Object.entries(l.v).every(([k,v])=>P[k]===v));return L?L.id:''};
/* copyright always sits under the photo, right-aligned */
/* works — Japanese titles from the SAMANSA AWARD 2026 nominee page; copyright lines confirmed 2026-12-16
   (picks = seconds of the 4 recommended stills, bundled as picks/<id>-<n>.jpg; null = a still supplied by SAMANSA, not from the trailer): c = copyright line (fixed per work; '' = not registered yet → nothing printed), col = text colour, v = bundled trailer */
const WORKS=[
  {id:'curfew',t:'リッチーとの1日',o:'Curfew',c:'©2012 FUZZY LOGIC PICTURES',v:STTA('trailers/curfew.mp4')+'?v=2',bg:STTA('trailers/bg_curfew.mp4')+'?v=1',picks:[null,null,null,null,null,null]},
  {id:'stilldark',t:'still dark',o:'still dark',c:'©2019 Yusuke Takahashi',v:STTA('trailers/stilldark.mp4'),picks:[null,null,null,null,null,null]},
  {id:'sandwitch',t:'もう一度ここで',o:'The Second Time Around',c:'© Jack Howard',v:STTA('trailers/sandwitch.mp4'),picks:[null,null,null,null,null,null]},
  {id:'strange',t:'ストレンジ',o:'Strange',c:'©ショートフィルム『ストレンジ』製作委員会　©つゆきゆるこ／リイド社',v:STTA('trailers/strange.mp4'),picks:[null,null,null,null,null,null],lock:true,pickOnly:true},
];
const work=()=>WORKS.find(w=>w.id===P.work);
const DEF={item:'short',iv:1,color:'white',slot:'L',ratio:'169',size:28,sv:2,neck:8,zoom:100,px:50,py:50,trim:true,fin:'color',op:90,opv:6,ccv:2,cv:2,rv:2,work:'curfew',mode:'pick',capColor:'',tsize:'M',br:0,ct:0,sat:0,kb:0,kw:0,gr:0,fe:0,cr:0,crv:2,logo:'none',logoCol:'orig',logoHex:'#1a1a1a',logoAl:'c',logoX:50,logoW:45,logoY:10,back:'none',backPos:'neck',logoPos:'over',lpv:1,backCr:true,backW:9,backY:3};
/* the letterbox trim is no longer a choice: it is always on */
let P={...DEF};
try{const v=JSON.parse(localStorage.getItem('photot-studio'));if(v&&typeof v==='object'){for(const k in DEF)if(typeof v[k]===typeof DEF[k])P[k]=v[k];
  if(v.sv!==2){P.size=28;P.sv=2} /* default print width is now 28cm */
  if(v.opv!==6){if(v.opv!==5||P.op===85)P.op=90;P.opv=6} /* 写真の濃さの基本は90%（2026-12-28 高久保さん）。前の基本の85%のままの下書きは90%に。自分で変えた値はそのまま */
  P.op=Math.min(100,Math.max(70,P.op));
  if(v.crv!==2){P.cr=P.cr?70:0;P.crv=2} /* ひび割れ加工はオン／オフから強さ(0〜100)に。以前のオンは 70 */
  if(v.ccv!==2){P.capColor='';P.ccv=2} /* copyright colour no longer follows the work: back to the body default */
  if(v.rv!==2){P.ratio='169';P.rv=2} /* default ratio moved to 16:9 */
  if(v.cv!==2){P.color='white';P.cv=2} /* default body colour moved to white */
  if(v.lpv!==1){if(P.logo==='none')P.logoPos='over';P.lpv=1} /* front logo now defaults to over the scene */
  if(v.iv!==1){P.item='short';P.iv=1} /* default body moved to short sleeve */}}catch(e){}
const ok=(a,id)=>a.some(x=>x.id===id);if(P.size>35.5)P.size=Math.round(P.size*52/283*2)/2;P.size=clamp(P.size,15,35);P.op=clamp(Math.round(P.op),70,100);for(const k of ['kb','kw','gr','fe','cr'])P[k]=clamp(Math.round(+P[k]||0),0,100);P.neck=clamp(Math.round(P.neck*2)/2,3,15);
if(!BODY[P.color])P.color='black';if(P.color==='wash')P.color='white';if(!['none','above','below','over'].includes(P.logo))P.logo='none';if(!['orig','white','black','custom'].includes(P.logoCol))P.logoCol='orig';if(!/^#[0-9a-f]{6}$/i.test(P.logoHex||''))P.logoHex='#1a1a1a';if(!['l','c','r'].includes(P.logoAl))P.logoAl='c';if(!(P.logoX>=0&&P.logoX<=100))P.logoX=({l:0,c:50,r:100})[P.logoAl];if(P.back==='logocr')P.back='logo';if(!['none','logo'].includes(P.back))P.back='none';if(P.back!=='none'&&P.logo!=='none')P.back='none';if(!['above','below','over'].includes(P.logoPos))P.logoPos=P.logo!=='none'?P.logo:'over';P.backCr=P.backCr!==false;P.backW=clamp(+P.backW||9,5,35);P.backY=clamp(+P.backY||3,1,30);if(!['neck','center'].includes(P.backPos))P.backPos='neck';P.logoW=clamp(Math.round(+P.logoW||45),15,100);P.logoY=clamp(Math.round(P.logoY==null?10:+P.logoY),0,100);if(!TSIZES.includes(P.tsize))P.tsize=P.tsize==='XXL'?'XL':'M';if(!ITEMS[P.item])P.item='short';if(!ok(SLOTS,P.slot))P.slot='L';if(!ok(RATIOS,P.ratio))P.ratio='169';if(!ok(FINS,P.fin))P.fin='color';
if(!/^#[0-9a-f]{6}$/i.test(P.capColor))P.capColor='';
if(!WORKS.some(w=>w.id===P.work))P.work='curfew';if(P.mode!=='video')P.mode='pick';
/* copyright text is fixed per work; no work chosen → the company line */
const credit=()=>{const w=work();return w?w.c:'©SAMANSA, Inc'};
const save=()=>{try{localStorage.setItem('photot-studio',JSON.stringify(P));const sc=typeof scenes!=='undefined'&&scenes[sel];
  if(sc&&!sc.sample)localStorage.setItem('stt-scene',JSON.stringify({w:P.work,key:sc.key||'',t:sc.t==null?null:+sc.t,step:window.sttIn&&typeof stepI==='number'?stepI:(()=>{try{return JSON.parse(localStorage.getItem('stt-scene')).step||0}catch(_){return 0}})(),at:Date.now()}))}catch(e){};hist.note()};
/* ---------- undo / redo: snapshots of the settings + the chosen scene ---------- */
const hist={list:[],i:-1,busy:false,t:0,
  snap(){return {p:JSON.stringify(P),sc:scenes[sel]||null}},
  same(a,b){return a&&b&&a.p===b.p&&a.sc===b.sc},
  note(){if(this.busy)return;clearTimeout(this.t);this.t=setTimeout(()=>this.commit(),350)},
  commit(){const s=this.snap();if(this.same(s,this.list[this.i]))return;this.list=this.list.slice(0,this.i+1);this.list.push(s);
    if(this.list.length>80)this.list.shift();this.i=this.list.length-1;this.ui()},
  go(d){clearTimeout(this.t);this.commit();const j=this.i+d;if(j<0||j>=this.list.length)return;this.i=j;const s=this.list[j];
    this.busy=true;P=JSON.parse(s.p);if(s.sc){const k=scenes.indexOf(s.sc);if(k>=0)sel=k}
    if(typeof setBg==='function')setBg();render();this.busy=false;this.ui()},
  ui(){const u=document.getElementById('undo'),r=document.getElementById('redo');if(!u)return;u.disabled=this.i<=0;r.disabled=this.i>=this.list.length-1}
};
/* rights holder's terms for some works (lock:true): the whole frame at its own ratio (no crop, zoom or shift), full colour only (no finish or colour adjustments); print width and position stay free */
const LOCK=()=>{const w=work();return !!(w&&w.lock)};
const VIDOK=()=>{const w=work();return !!(w&&w.v&&!w.pickOnly)};
const ratio=()=>{if(LOCK()){const sc=scenes[sel];return {id:'nat',name:'元の比率（全体）',r:sc?sc.cv.width/sc.cv.height:1600/844}}return RATIOS.find(r=>r.id===P.ratio)};
/* stage px: the torso is ~283px wide (身幅52cm・Mサイズ換算). Collar seam at centre front sits at y130;
   the print's top is P.neck cm below it (standard 8cm) and its bottom stays above y492 (≈4cm over the hem) */
/* garment specs (cm): 身丈・身幅・肩幅・袖丈 per item & size — United Athle 5300 (short) / 4511 (long) */
const SPEC={short:{S:[66,50,47,20],M:[69,53,50,21],L:[72,56,53,22],XL:[75,59,56,23]},long:{S:[69,50,47,61],M:[72,53,50,62],L:[75,56,53,63],XL:[78,59,56,65]},sweat:{S:[65,52,48,58],M:[68,55,51,59],L:[71,58,54,60],XL:[74,61,57,61]}};
/* fade black is a different body per item: 4230 (short) / 4231 (long) / 5267 (sweat, M–XL only) */
const SPECX={short:{fade:{S:[65,49,46,22],M:[68,52,49,23],L:[71,55,52,24],XL:[74,58,55,25]}},long:{fade:{S:[65,49,46,60],M:[68,52,49,61],L:[71,55,52,62],XL:[74,58,55,64]}},sweat:{fade:{M:[64,55,51,59],L:[67,58,54,60],XL:[70,61,57,61]}}};
SPECX.short.fadew=SPECX.short.fade;SPECX.long.fadew=SPECX.long.fade;
const spec=()=>((SPECX[P.item]||{})[P.color])||SPEC[P.item]||SPEC.short,sizes=()=>TSIZES.filter(z=>spec()[z]);
const TORSO={short:289,long:281,sweat:286},TORSOX={short:{fade:279},long:{fade:285},sweat:{black:284,fade:281}}; /* body width in stage px on the photos */
let CM=53/289;/* preview is always drawn at M size (one photo for every size); the chart shows the real differences */
/* one scale for every body (the photos were resized to match), so a 28cm print is the same size on screen on any body */
const setCM=()=>{if(!sizes().includes(P.tsize))P.tsize='M';CM=53/289};setCM();
const LIMIT=492;
/* 首元からの標準の距離は比率で変える：縦長ほど首元に近く（4:5は5.5cm、1:1は6cm、4:3は7cm、16:9は8cm、シネスコは9cm） */
const NECK_BY={'239':9,'169':8,'43':7,'11':6,'45':5.5},neckStd=r=>NECK_BY[r||P.ratio]??8;
const PT12=12*.035278; /* コピーライトの文字は実寸12pt（=12px、約4.23mm） */
const CR=PT12/(53/289); /* copyright font size in stage px */
/* film title logos (transparent PNGs); 'below' = centred under the scene, 'over' = laid on the scene's lower left */
const LOGOS={};
const logoImg=()=>{const w=work();if(!w)return null;let im=LOGOS[w.id];if(!im){im=LOGOS[w.id]=new Image();im.onload=()=>render();im.src=STTA(`brand/logos/${w.id}.png`)}return im.complete&&im.naturalWidth?im:null};
const logoK=()=>{const im=(P.logo==='below'||P.logo==='above')&&logoImg();return im?P.logoW/100*im.naturalHeight/im.naturalWidth:0};
/* back print: front/back preview switch + what goes on the back */
let VIEW='front';
/* the wearing view's canvas and note are made here, not in the markup, so the live store needs only the stt-app.js / stt-app.css swap.
   The FRONT / WEAR switch was taken out (2026-12-26): イメージを見る shows the wearing view in the preview box (press again for the T-shirt). To bring the switch back, add a
   <button data-side="wear">WEAR</button> to #sidesw here and show #sidesw always in render(). */
{const sw=$('#sidesw'),st=$('#stage'),vw=document.querySelector('.view');
 if(vw&&!$('#wear'))vw.insertAdjacentHTML('beforeend','<canvas id="wear" hidden aria-label="着用イメージ"></canvas>');
 {const b=$('#imgbtn');if(b)b.hidden=false}
 if(vw&&!$('#wearnote'))vw.insertAdjacentHTML('beforeend','<p class="wearnote" id="wearnote" hidden></p>')}
const BACK_W={neck:{logo:9,logocr:9,scene:10},center:{logo:24,logocr:24,scene:26}},BACK_TOP={neck:3,center:10};
const backSrc=()=>it().back.src[P.color]||it().back.src.white;
const BACK_PRESET={neck:{w:9,y:3},center:{w:24,y:10}};
const bslot=()=>{const b={...it().back,...((it().back.geo||{})[P.color]||{})};return {cx:b.cx,top:b.neck+P.backY/CM,w:P.backW/CM}};
function makeBack(sc,IW){
  IW=Math.round(IW);const cm=P.backW,cs=IW*PT12/cm,C=credit();
  const cv=document.createElement('canvas'),g=cv.getContext('2d');g.imageSmoothingQuality='high';
  if(P.back==='scene'){if(!sc)return null;const c=cropRect(sc),IH=Math.round(IW/ratio().r),capH=C?cs*2.1:0;cv.width=IW;cv.height=Math.round(IH+capH);
    g.drawImage(sc.cv,c.x,c.y,c.w,c.h,0,0,IW,IH);adjust(g,0,0,IW,IH);if(P.fin==='mono')tone(g,0,0,IW,IH);
    if(C){g.fillStyle=ink();g.font=`500 ${cs}px ${CAPFONT}`;g.textAlign='right';g.fillText(C,IW,IH+cs*1.55)}return cv}
  const L=logoImg();if(!L)return null;const lh=Math.round(IW*L.naturalHeight/L.naturalWidth),capH=P.back==='logocr'&&C?cs*2.6:0;
  cv.width=IW;cv.height=Math.round(lh+capH);g.drawImage(L,0,0,IW,lh);
  if(P.logoCol!=='orig'){g.globalCompositeOperation='source-in';g.fillStyle=logoFill();g.fillRect(0,0,IW,lh);g.globalCompositeOperation='source-over'}
  if(capH){g.fillStyle=ink();g.font=`500 ${cs}px ${CAPFONT}`;g.textAlign='center';g.fillText(C,IW/2,lh+cs*2)}
  return cv}
const logoGapCm=()=>.2+P.logoY/100*5.8;
const logoFill=()=>({white:'#ffffff',black:'#111111',custom:P.logoHex})[P.logoCol]||'#111111';
/* 「作品ロゴ」の下に、この作品のロゴがどんなものかを小さく見せる（ボディの色の上に、選んだロゴの色で） */
function drawLogoPrev(){const box=document.getElementById('logoprev');if(!box)return;const im=logoImg();box.hidden=!im;if(!im)return;
  const cv=box.firstElementChild,r=Math.min(1,220/im.naturalWidth,46/im.naturalHeight),w=Math.round(im.naturalWidth*r),h=Math.round(im.naturalHeight*r),d=2;
  cv.width=w*d;cv.height=h*d;cv.style.width=w+'px';cv.style.height=h+'px';const g=cv.getContext('2d');g.clearRect(0,0,cv.width,cv.height);g.drawImage(im,0,0,cv.width,cv.height);
  if(P.logoCol!=='orig'){g.globalCompositeOperation='source-in';g.fillStyle=logoFill();g.fillRect(0,0,cv.width,cv.height);g.globalCompositeOperation='source-over'}
  /* 背景は透過を表す市松模様。ふだんは暗い市松、黒に近いロゴだけ明るい市松にする */
  const px=g.getImageData(0,0,cv.width,cv.height).data;let s=0,n=0;for(let i=0;i<px.length;i+=16){if(px[i+3]>128){s+=px[i]*.299+px[i+1]*.587+px[i+2]*.114;n++}}
  box.classList.toggle('lt',!!n&&s/n<70)}
const slot=()=>{const b=SLOTS[0],r=ratio().r,cap=credit()?CR*2.1:0,k=logoK(),gap=k?logoGapCm()/CM:0,top=geo().neck+P.neck/CM;return {...b,cx:geo().cx,top,w:Math.min(P.size/CM,(Math.min(LIMIT,geo().hem-4/CM)-top-cap-gap)/(1/r+k))}};
const sizeTxt=()=>{const s=slot(),cm=Math.round(s.w*CM*2)/2;return `幅 約${cm}cm`+(cm<P.size?'（縦に収まる最大）':'')};
const ink=()=>P.capColor||BODY[P.color].ink;

let scenes=[],sel=-1;

/* ---------- letterbox detection ---------- */
function bars(cv){
  const w=cv.width,h=cv.height,d=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
  const dark=(x0,y0,dx,dy,n)=>{let mx=0,s=0;for(let i=0;i<n;i++){const x=x0+dx*i,y=y0+dy*i,p=(y*w+x)*4,l=d[p]*.3+d[p+1]*.59+d[p+2]*.11;s+=l;if(l>mx)mx=l}return s/n<7&&mx<26};
  const nx=Math.floor(w/8),ny=Math.floor(h/8);
  let t=0;while(t<h*.3&&dark(0,t,8,0,nx))t++;let b=h-1;while(b>h*.7&&dark(0,b,8,0,nx))b--;
  let l=0;while(l<w*.3&&dark(l,0,0,8,ny))l++;let r=w-1;while(r>w*.7&&dark(r,0,0,8,ny))r--;
  if(t>=Math.floor(h*.3)||b<=Math.ceil(h*.7)){t=0;b=h-1}if(l>=Math.floor(w*.3)||r<=Math.ceil(w*.7)){l=0;r=w-1}
  return {x:l,y:t,w:r-l+1,h:b-t+1};
}
function cropRect(sc){
  if(LOCK()){const f={x:0,y:0,w:sc.cv.width,h:sc.cv.height};return {...f,a:f}}
  const R=ratio().r,a=sc.rect;
  let w0,h0;if(a.w/a.h>R){h0=a.h;w0=h0*R}else{w0=a.w;h0=w0/R}
  const w=w0*100/P.zoom,h=h0*100/P.zoom;
  return {x:a.x+(a.w-w)*P.px/100,y:a.y+(a.h-h)*P.py/100,w,h,a};
}

/* ---------- print composition ---------- */
/* もっと調整する: brightness, contrast and saturation, each −50…+50 (0 = untouched), applied to the cropped scene before the finish */
/* 黒をなじませる／白をなじませる：明るさがしきい値より暗い（明るい）ところを透明にする（境目は少しぼかす）。
   ノイズ：フィルムの粒子。プリント幅を900マスに割った決まった模様なので、画面と入稿データで同じ粒になる */
/* ひび割れ加工の素材。
   tees/cracks.png：ひびの模様（白い所がひび）。実寸で作ってある：横36cm×縦46cm（0.15mm/px）。プリントの実際の幅(cm)ぶんだけ中央から切り出して使うので、
     プリントを大きくしても小さくしても、ひびの間隔と太さは実物で同じ。画面と入稿データでも同じ場所に入る
   tees/cracks-wear.png：インクのうすれ（ゆるいムラ）。同じ36×46cm
   K：ひびの抜け（黒系ボディ）、KL：白系ボディ（白い線が目立つので弱め）、M：うすれ、G：生地の目のかすれ。どれも強さ 70 のときの値（P.cr/70 を掛ける） */
const CRKM={K:.95,KL:.45,M:.12,G:.2,cm:36,p:null};
function crkLoad(){if(CRKM.p)return CRKM.p;
  const ld=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
  const inv=im=>{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.globalCompositeOperation='difference';g.drawImage(im,0,0);return c};
  return CRKM.p=Promise.all([ld(STTA('tees/cracks.png')),ld(STTA('tees/cracks-wear.png'))]).then(([a,b])=>{
    const lv=[inv(a)];while(lv[lv.length-1].width>300)lv.push(crkHalf(lv[lv.length-1]));CRKM.lv=lv;CRKM.wear=inv(b);CRKM.k='';return true}).catch(()=>{CRKM.p=null;return false})}
function crkHalf(c){const n=document.createElement('canvas');n.width=Math.max(1,Math.round(c.width/2));n.height=Math.max(1,Math.round(c.height/2));const g=n.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,n.width,n.height);return n}
/* 生地の目のかすれ：決まった乱数の粒（1粒＝mm ミリ）。プリントの実寸で粒の数が決まるので、画面と入稿データで同じ粒になる。白＝そのまま、暗い所ほどインクがうすい */
function crkGrain(gw,gh,seed){const c=document.createElement('canvas');c.width=gw;c.height=gh;const g=c.getContext('2d'),id=g.createImageData(gw,gh),d=id.data;let s=seed>>>0;
  for(let i=0;i<d.length;i+=4){s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;const v=((t^(t>>>14))>>>0)/4294967296,k=255-clamp((v-.5)*1.6+.5,0,1)*255;d[i]=d[i+1]=d[i+2]=k;d[i+3]=255}
  g.putImageData(id,0,0);return c}
/* 黒系ボディの入稿データには半透明を残さない（2026-12-27）。濃色のインクジェットは半透明の下にも白インクを敷くので、
   「フチをなじませる」などで薄くした所が、生地の黒ではなく白っぽく浮く。入稿データを作るときだけ：
   ・透明度は細かい点（刷る／刷らない）に置きかえる。点は 0.17mm（300dpi で 2px）。SMP-0003 の試し刷りで確認した大きさ
   ・濃さは透かさず、色をボディの色に寄せて入れる（黒の上に重ねた見た目は同じ）
   ・文字とロゴのふちは点にせず、半分を境にくっきり切る
   画面の見た目と、白系ボディの入稿データは変えない。DOT.b は 64×64 のしきい値表（ブルーノイズ。模様が出ない並び） */
const DOT={mm:.17,t:null,b:'lhnair0UkWLZRMHuKlvLmSTw1p26hFDEPtGl9YJzwKcUekD5TJCrXoul/ZTlu03KdYxm50GsejLAT+lt2kZW5sw/YKow4EywMnMHs3/c+0W/aBlYBfURs35wBkia2D5n7rIeZNp3zjbfIGcurHoB4lk3pSscvFsV4T2BGbt59Q6CwU/zcCKe6hnRmU44oxJ2rIw+53TOZDTqkeEayFQBkzDMmgi4Lhnuf0rKVxHTap4Vv+5/kPnUmKZkyyudN69qoioFlM1DgbxYi/Qhb7pVL+sKxpYrqUebJVm2ZC2v+IDlV3I79VWXbLMFnOiGOfUoskkFzVQMcEfuCJH3XQPTH+t1uOUQZ/oAO6liyeYF0IVh2099HN+H+xbUO/OLcR9GvRDUieSkDMQ/8ya4Rl/Fk3zYbZo8ty6FIrB2UeTEj0w72VqGNaXGdyriDX1CkfUdm7Y291uyAGy+oIMJp9DdX58qrEllI4PeYI932RumCOpAWvckq+naWsY51RJChWP+mxStR9UeXZbYS7efMV6uSihtEaHTPMhTMXdExVARNo8Y/nsCvzbQThKqNWf8jHEwHYnDEGR4jRf7Zp+5HqstC8pqJZLsUbLxhhts/cIU4ch88cCNJHOT8BDd7CNr6H6zxGnflfGubvksu88LTciu3ruj4zXRSQO+lSqA8nHbvnlEtPN9BHAvDz/PViWKdTqkAthDYwrjSaVgr5FYuphA700xWBRCixubfFnpn4AkWEQTak+CmfSoPVPfDko1k1XliV4zz8Oh5Lx0nazcCe9PaIguVaz+frkrHoED1S2jCCFzzabYKV3H5QNDkRg51vCYefoHtSseYOp3r85f6wGlHNYImhhAZI1M+Bc3YbmX0h275ZjOOBXba8z1OnH8x17aiw+6gOx1tjrZasT1tmUAiME6Xs3gcMSHCiSiisVtKfk8vXL3VdsKKcaS6YBEK6pb7Q9xH4agWEGXwE6JE0d9rvM6mkoGolETqIUoUHakL88h550Yj0022LhG/RQ/tn9PZuGngrYeqXxoUwTNcPoLj3tAtE7D7wd46A6mtmbklSpUax/6YtIjlPxcsArgQetTb6tFfrHvFJVoL3SaW+jLlRMlSS6T6TjT4rMyox/eSsYz1/dlKauN1DFfJdk2G70B6NDCjDDif8o06ByXxoQRt44K2SxbAqT2VcLj0x8zCrCN0e0MbL1diEQQ9b+GX7JtI6SDBN89aR2zgJryd8tao0V7DKY/uWgISnjUbCtgnv43ZvG7yT96zxqBBEyHqHb0OWB6yVD6AqIkl1h3PJ4V8ZRYF86YU/zHRuxVBkKO+YMvs1lv6xdVkL+fPfVN3Bp6yyRQc4rqZSevPJ+87WTcU8IYsp8+HHjO72rJGejWAMxC4692Mr0KdJIVvNKtI2feE9byJ5iv1/IpD4i1A6vBRuOUpg0dm0rdjF/4bhFCKJz+hzDmj9qvSTOCrE0rjlJ/LrtiSPKFoyjgN26gTg64PJ2KTMkFgUNyquJXznSRMVsIszz52DK3COfGMSKRzrkASddxB1cpZrsU3wX9t2TAcfgJjB/ZEVuuzGOJ9C3pc8dgH3g44F8wHshkGDXoIfeGb9Bhe8JZbqUUUHit31d/ayNcrMDzg5rsXJBzoDjcIZmoO+idyG485ksAHth+VpLiA/67oY71vZxO/YOlaEuc1xbsK6ERhu5Bf9KaBfA1ounMmToSR88LPcQo0kSFDetIE9NqK1C4lXz6vZlAxRilM0WsahZQDdp7AJNC3MAHsDq8UY5FzR+Vvij8XEWHHLQOi/h53mqlIH2qU/EbarBXx3pctIIE7hUjMad0XbD3C4HVV+wt0LJsOum5KhJ271l+JacC4lX1NttqGbnJZdh1QWMsGbSTNPvbbwi1lMz0LIviIv5BodxajdRQCuQoaU2+jCLFekOJWias0WCKzTCT4GX9wXS1YwdNsIs5oSr2UcTco1bnTMdejkbmNF19A6M4rAqUz3I1wq1r8MmJONqd7nEQmKfoHPieDm/zUqlFDcgZhT0vnYKpd+kL1W8QlawI7IG/AoYpDbwYnsUj2k1zwGhTxRli8keCEj8dlnm1Glww3zthBL7XS4A+F5og+LhxTpjbD+gb0i2ZVfRI5H0kOGlFIXL01a557WiGP/ycHOlE9DGKqSYG5rpeo/xKAtBDrMn7UpNzMrON58PZfGHkNK/QXG5KxftBvCGEqMZcuo8Usc82nGY+VC7UsBJjuNAOhNh5uU3UdZ0u3W8nwWX0kHsJtoMo42fKB1wssjkBiKIiCPa6JoteAHDOZDEYQPzVm/FdjeIbpvmTAEvkjjNWlimhAecZlfpTh80KquWFLKIga0nVFKpCIPClTnKS01byRnmQqDV7ot+Srw7bnnMDUy94CcJQD8qDIcN2pySA8W6zWz9syV85sRZEfFc7E07E2+80nsH1V5d53Q/6HcFsLcndGlTu1BRPN/JGi+qyy4en2iVBtXPoYjneV/fMBUjC5BP4ri2BCOC89ZPYtpvqdFkQi192AojTM2Wduz/mEpy0Yj7DC2i15yR6vVYnZh5H7muU+IAtn0m6mQ1qPqHbHzeJz5lI76VtJWMwGspnBKw+tMwf5zu3GMNGhCVdqkp/BIjjdJksg8VcnAb5OoDlu18XyKta0AfzGIiyK750kGGqTnUMvx6N0k2d63WLNf6DKZb3R6RsUf2pCu/Qjnbw1jf8JLBM90GnGc9tlK3WEDSgUgE43h6QcNk0X+/iUhf5ftYnZdxXeDXEAa5T4SJJx91pCX3YJuGSLHBU4gUvuRaUW6QP0o4DZO8z3RPETXWPv33mi0Znv6RRyn0flQm4MMUDnfZAt+cO+oVBE7qXX6YXT8AysYYMYc1/tDqjaFLOcUTAa+k1yni2UIVCYaQI/kDRK3K2+yg+7BKtSdSGpkPrWbEygxaTaKhez/Ft1Qfwdo3rWhfHn0LpHZoRyPcgquws3Bx+WaAn4pEg9SzN4SWxG+6lC1TThAKabP42XcxqII3fcabNLEjbH3wroj2BLrs705ln9nc1vFrZSniQPYEMnYpPuBL9RQ2rc7mYfFdsm0xexpIVdrFi4CnBdxXjm3sTSsIGVPO1mzjBjw6zVOIhqwBFKddPqwX5iSbmvl3fxmP2OqnXlmvDVdgC5zkXjNoGgDbhoPIxvoxCowjwUCq8/Dlh7SOJbhVa5ktn9suUYPttt4gP7iKUb7FlMgCuGkh5BMsiYDGE8jwdZ0qmwPEyt/lrQx1cS+gaVtuzjjyp1w2S0p984ELJ/AOu3hl0QRKhfufCnGGCxz0U057+UZcosuNwj+q8BtGijsf7gg1jdswlrYfYypUMcc9+JGbIclqBtGsaNr0MkaV4hjcpwInZTTMeVjvRL+RV70WAcNmI8TSeU0ERdk4nelsyrybSQooWmFYDuXkpqfQ1nkj4GwXuRC3lUK1f1y9RINRgm6kH7LPOC3Pfrxl5vqMJzCI7vGfPF8L6q9yXte7hC3FRneuoS+PwL2X8QIa1AF7hu4eb3SGjygH5l3XtabTyRcpSayRekvSnjEoCmGQojLdeEegGWX0nh144G2hDFr2T3RpcxAlyPMWkDlTkaMyRFS6uUWLCiXI+gxImRsUGlhbmgP05eMNDKmn6t+g50vNLq3ugRJLhpAnSvvaBqs439Hy1LmbWsoCP3huavyJN7XdA1H048hVX6rPRoeOLOnq6MA6u058FhBPXWyCGUnMW4jHI+266N/BIcipSBJ1gS2sBP/0fnBFZJUhu03s6EaXCaf0mDraY1h5nTr5dHPpUbdyOSRvhV/CtyTSfwwqwlWmIVB0r1RJmspvgjsTsIYvXo8uERuk39sq17jCr+ITcVgWgkOVrR6ksjzYPf6/WnCSmW8ZnMrpvTpN77ETW+SY/BNqZrYRSySB7ED5sMN4PuylUkm++eaFjAodYDGGXK7Qfzky/ggr5eMjg9HAtCchC6AH2h5km5j0cDWwsYX+/ou+4YQv2QZDqWv64zX5YrHPvFt0vBk7aGJdB4brKR2/wPnlfLt06XbQEmkKmT+1igr50PLQQeNGi/L3ekKkZWM9ySDjldaS9BjSmTBSg+EQ3mWK2ps+NKK/9cSSPGucJ1omt9hek0YrsUyWF0biQNBKWH1HsyUcHX4VTrwJK5zQNjyCAzBYvadCE2WQnkQO/5YEL+nxb6mo2v1HUpjl/m1kyxwGUciNFGW3CYAwe3m/7rtktnmOMsdsfMHbK95tt4bHzwZVZ3iNHlhuy43bSZx3HUT0iD8VFg+QIemXzT8GnHGjrUrjF5p+u/to9e1ajRc5dfuIY9zfBmu9mOyOIxFAqYwBMrft9ue1wP/QzU4oqqt6Q1rP3GqqcFcYvsg8n+XffQIUyZRB9OCqNqvPAJwSJORCpcSdWe0UP07h8FNc+eqDbNHAPoFQDwl2pDZy3R+twn0xld5EuYPFIluBu0Y5HtROi1fNMls0AaUkQlORmtPTDS9SY6wSo4Y1PpF4Jq/oYibfqjzvVLowXyX/X9wZeEzPuADzRUrXXgR5YhTsEYZfLJVsHdOC1WOrVcjHLTxxukQm6P4fNblwaK/Hku5FryEMmz2Ib93ek30sjazt6zb2EqZjC3yNyBD72yqq87dwvffutkb4gQ4MWm7lbhe+e2zNa+mQgtzT+w5dxSDUiUuZcBn9KscVoQ/CYWeSwG5L+J+NXfhHto8BpnQsqThqhVQ1tPekxYqHywzshrQpAdyXIgBaf3lASf0GxAcuC2gyZvPCo35YnC4QzEb2MLaJSP2rLHTRjh0uQM+dffP5wh7rlS8YXitEJbyzefPzSFajqR7DkLHWqlenWIWSg9nWvOoZuMhBY6bvZrXTQAvJj3LYJSKC8r/wo0BLbspVD1TbNIpqCWaj4T7GQVWZJi8FilQFsjNA9xwVpVIjtMBBa0if9HMl6PYpLYSH6PoJMxBN4ivNt5kEGWqd0PyLGFKgHZLHyA9wmeT/jGswDouUtVbk18lIOYPgouTenvk2Sw0SlZVCf1/inBc6cU2mo6jaXI9IsD3mW2sGB7VKKaeBZ7I9GdTi5accNnIHxtzZvHfaE2SGnv35JjeV3C90dbOYVjN0CwCFjci7tjhi2Jwtv4K1dksVUFzFmHLUC9b0unH4bKtShTJPnM8BcJkOU3XsRy0N2l+0c1Z4Xy2BA+J57Nbjrf0aSthPGfTfiw9iGoU/5PbTrhM6e40eUzzh4DEu39sNdDvsVYaxJddWrD8dNsaBmBjG0ajlWsC2WgrEoyFUMbS9c8DnfV7BGDnVYQMsWfgFnSCauPPFuKaJWq+XTPG2o4XqHzCDtjgj8aIjrXzqP/dFa4A2D6m/02FEH1GLxp5jTrgqDmSXzoGL9li/vY7/WpHT7B1h8xwz9hR5lkxaIAVEysEJuLd2fHVYwuiMM4ylPisahJsEARBW/czwaiEAk+xjETtdsANCJILMHqI0iMw=='};
const dotT=()=>DOT.t||(DOT.t=Uint8Array.from(atob(DOT.b),c=>c.charCodeAt(0)));
function inkOnly(g,w,h,k){
  const im=g.getImageData(0,0,w,h),d=im.data,m=parseInt(BODY[P.color].body.slice(1),16),br=(m>>16)*(1-k),bg=(m>>8&255)*(1-k),bb=(m&255)*(1-k);
  for(let i=0;i<d.length;i+=4){if(d[i+3]<128)d[i+3]=0;else{d[i]=d[i]*k+br;d[i+1]=d[i+1]*k+bg;d[i+2]=d[i+2]*k+bb;d[i+3]=255}}
  g.putImageData(im,0,0)}
function finish(g,x,y,w,h,dot){
  if(!(P.kb||P.kw||P.gr||P.fe||(P.cr&&CRKM.lv)))return;
  const T=dot?dotT():null;
  const im=g.getImageData(x,y,w,h),d=im.data,S=28,tb=P.kb*1.7,tw=255-P.kw*1.7,amp=P.gr*.35,cell=Math.max(w/900,1e-6);
  /* フチをなじませる：四辺から内側へ、短い辺の最大35%の幅でなめらかに透明にする（四隅は丸く抜ける） */
  const F=P.fe/100*Math.min(w,h)*.35,ss=v=>v>=1?1:v<=0?0:v*v*(3-2*v);
  /* ひび割れ加工（古着のプリント）。強さ 0〜100（0 でオフ、70 が標準）。ひび・うすれ・かすれを1枚に重ねて（白＝そのまま）、その明るさをインクの濃さに掛ける。
     ひびの所はインクが抜けて、ボディの色が見える */
  const CRK=P.cr&&CRKM.lv?(()=>{const light=!!BODY[P.color].light,cmw=clamp(slot().w*CM,5,CRKM.cm),sv=P.cr/70,k=[w,h,cmw.toFixed(2),light,P.cr].join();
    if(CRKM.k!==k){const t=document.createElement('canvas');t.width=w;t.height=h;const tg=t.getContext('2d',{willReadFrequently:true});tg.imageSmoothingQuality='high';
      tg.fillStyle='#fff';tg.fillRect(0,0,w,h);tg.globalCompositeOperation='multiply';
      const f=cmw/CRKM.cm,win=c=>{const sw=c.width*f,sh=Math.min(c.height,sw*h/w);return [(c.width-sw)/2,(c.height-sh)/2,sw,sh]};
      let L=CRKM.lv[0];for(const c of CRKM.lv)if(c.width*f>=w)L=c;
      {const K=light?CRKM.KL:CRKM.K;tg.globalAlpha=K*Math.min(1,sv);tg.drawImage(L,...win(L),0,0,w,h);if(sv>1){tg.globalAlpha=K*(sv-1);tg.drawImage(L,...win(L),0,0,w,h)}}
      tg.globalAlpha=Math.min(1,CRKM.M*sv);tg.drawImage(CRKM.wear,...win(CRKM.wear),0,0,w,h);
      for(const [mm,wt,sd] of [[.45,.6,7],[1.4,.4,19]]){const gw=Math.max(2,Math.round(cmw*10/mm));let c=crkGrain(gw,Math.max(2,Math.round(gw*h/w)),sd);while(c.width>w*2)c=crkHalf(c);
        tg.globalAlpha=Math.min(1,CRKM.G*wt*sv);tg.drawImage(c,0,0,c.width,c.height,0,0,w,h)}
      CRKM.md=tg.getImageData(0,0,w,h).data;CRKM.k=k}
    const md=CRKM.md;return (px,py)=>md[(py*w+px)*4]/255})():null;
  for(let yy=0,i=0;yy<h;yy++){const cy=Math.floor(yy/cell),fy=F?ss(Math.min(yy+.5,h-yy-.5)/F):1,ty=dot?(Math.floor(yy/dot)&63)<<6:0;
    for(let xx=0;xx<w;xx++,i+=4){const r=d[i],gg=d[i+1],b=d[i+2],l=r*.299+gg*.587+b*.114;
      if(amp){let s=(Math.floor(xx/cell)*374761393+cy*668265263)|0;s=Math.imul(s^(s>>>13),1274126177);s^=s>>>16;
        const n=(((s&1023)+((s>>>10)&1023))/1023-1)*amp;d[i]=r+n;d[i+1]=gg+n;d[i+2]=b+n}
      let a=fy;if(F)a*=ss(Math.min(xx+.5,w-xx-.5)/F);if(CRK)a*=CRK(xx,yy);if(P.kb)a*=clamp((l-tb)/S,0,1);if(P.kw)a*=clamp((tw-l)/S,0,1);if(a<1)d[i+3]=dot?(a*255>T[ty|(Math.floor(xx/dot)&63)]?255:0):d[i+3]*a}}
  g.putImageData(im,x,y);
}
function adjust(g,x,y,w,h){
  if(!(P.br||P.ct||P.sat))return;
  const im=g.getImageData(x,y,w,h),d=im.data,b=P.br*1.6,c=1+P.ct/62.5,s=1+P.sat/50;
  for(let i=0;i<d.length;i+=4){let r=d[i],gg=d[i+1],bb=d[i+2];const l=r*.299+gg*.587+bb*.114;
    r=l+(r-l)*s;gg=l+(gg-l)*s;bb=l+(bb-l)*s;
    d[i]=(r-128)*c+128+b;d[i+1]=(gg-128)*c+128+b;d[i+2]=(bb-128)*c+128+b}
  g.putImageData(im,x,y);
}
function tone(g,x,y,w,h){
  const im=g.getImageData(x,y,w,h),d=im.data;
  for(let i=0;i<d.length;i+=4){const l=clamp(((d[i]*.3+d[i+1]*.59+d[i+2]*.11)/255-.5)*1.12+.5,0,1)*255;d[i]=d[i+1]=d[i+2]=l}
  g.putImageData(im,x,y);
}
function makePrint(sc,IW,hard){
  IW=Math.round(IW);
  const c=cropRect(sc),IH=Math.round(IW/ratio().r),C=credit();
  const cs=CR*IW/slot().w,capH=C?cs*2.1:0,L=P.logo!=='none'?logoImg():null,out=L&&P.logo!=='over';
  const lw=L?IW*P.logoW/100:0,lh=L?lw*L.naturalHeight/L.naturalWidth:0,lgap=out?logoGapCm()/CM*IW/slot().w:0,oy=L&&P.logo==='above'?Math.round(lh+lgap):0;
  const cv=document.createElement('canvas');cv.width=IW;cv.height=Math.round(IH+capH+(out?lgap+lh:0));
  const g=cv.getContext('2d');
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.drawImage(sc.cv,c.x,c.y,c.w,c.h,0,oy,IW,IH);
  adjust(g,0,oy,IW,IH);
  if(P.fin==='mono')tone(g,0,oy,IW,IH);
  finish(g,0,oy,IW,IH,hard?Math.max(1,Math.round(DOT.mm*IW/(slot().w*CM*10))):0);
  /* 濃さは写真だけにかける。作品ロゴとコピーライトはいつも100%（2026-12-28 高久保さん「ロゴは100%で」） */
  if(hard)inkOnly(g,cv.width,cv.height,P.op/100);
  else if(P.op<100){g.globalCompositeOperation='destination-in';g.fillStyle=`rgba(0,0,0,${P.op/100})`;g.fillRect(0,0,cv.width,cv.height);g.globalCompositeOperation='source-over'}
  if(C){g.fillStyle=ink();g.textBaseline='alphabetic';g.font=`500 ${cs}px ${CAPFONT}`;
    if('letterSpacing' in g)g.letterSpacing='0px';
    g.textAlign='right';g.fillText(C,IW,oy+IH+cs*1.55)}
  if(L){const t=document.createElement('canvas');t.width=Math.max(1,Math.round(lw));t.height=Math.max(1,Math.round(lh));const tg=t.getContext('2d');
    tg.imageSmoothingQuality='high';tg.drawImage(L,0,0,t.width,t.height);
    if(P.logoCol!=='orig'){tg.globalCompositeOperation='source-in';tg.fillStyle=logoFill();tg.fillRect(0,0,t.width,t.height)}
    const m=P.logo==='over'?IW*.045:0,lx=m+(IW-2*m-t.width)*P.logoX/100;
    const om=IW*.045,oyy=IH-om-t.height-(IH-2*om-t.height)*P.logoY/100;
    g.drawImage(t,lx,P.logo==='above'?0:P.logo==='below'?IH+capH+lgap:oy+Math.max(om,oyy))}
  if(hard)inkOnly(g,cv.width,cv.height,1);
  return cv;
}

/* ---------- sample scene (drawn, letterboxed 2.39) ---------- */
function sample(){
  const c=document.createElement('canvas');c.width=1920;c.height=1080;const g=c.getContext('2d');
  g.fillStyle='#000';g.fillRect(0,0,1920,1080);g.save();g.translate(0,138);const h=804;
  g.beginPath();g.rect(0,0,1920,h);g.clip();
  let gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#203a4a');gr.addColorStop(.45,'#6e8c8a');gr.addColorStop(.74,'#e2b285');gr.addColorStop(1,'#f0cf9f');g.fillStyle=gr;g.fillRect(0,0,1920,h);
  gr=g.createRadialGradient(1330,560,10,1330,560,420);gr.addColorStop(0,'rgba(255,240,210,.95)');gr.addColorStop(.12,'rgba(255,226,180,.7)');gr.addColorStop(1,'rgba(255,220,170,0)');g.fillStyle=gr;g.fillRect(0,0,1920,h);
  g.fillStyle='#fff4dd';g.beginPath();g.arc(1330,560,46,0,7);g.fill();
  g.fillStyle='#3d4b48';g.beginPath();g.moveTo(0,600);g.bezierCurveTo(420,540,760,630,1100,590);g.bezierCurveTo(1450,550,1700,610,1920,580);g.lineTo(1920,h);g.lineTo(0,h);g.fill();
  g.fillStyle='#161d1c';g.beginPath();g.moveTo(0,690);g.bezierCurveTo(500,640,900,700,1400,672);g.bezierCurveTo(1650,660,1800,690,1920,680);g.lineTo(1920,h);g.lineTo(0,h);g.fill();
  g.strokeStyle='#161d1c';g.lineWidth=7;for(const x of [1520,1760]){g.beginPath();g.moveTo(x,676);g.lineTo(x,350);g.stroke();g.beginPath();g.moveTo(x-34,372);g.lineTo(x+34,372);g.stroke()}
  g.lineWidth=2;for(const o of [0,14]){g.beginPath();g.moveTo(1300,360+o);g.quadraticCurveTo(1400,410+o,1520,372+o);g.quadraticCurveTo(1640,420+o,1760,372+o);g.quadraticCurveTo(1860,410+o,1960,380+o);g.stroke()}
  const fx=690,fy=668;g.fillStyle='#121717';g.beginPath();g.ellipse(fx,fy-150,17,20,0,0,7);g.fill();
  g.beginPath();g.moveTo(fx-26,fy-128);g.quadraticCurveTo(fx,fy-138,fx+26,fy-128);g.lineTo(fx+32,fy-30);g.lineTo(fx+14,fy);g.lineTo(fx-14,fy);g.lineTo(fx-32,fy-30);g.fill();
  g.strokeStyle='#121717';g.lineWidth=5;g.beginPath();g.moveTo(fx+24,fy-110);g.lineTo(fx+40,fy-208);g.stroke();
  g.fillStyle='#c8372d';g.beginPath();g.moveTo(fx-48,fy-196);g.quadraticCurveTo(fx+30,fy-300,fx+128,fy-214);g.quadraticCurveTo(fx+40,fy-226,fx-48,fy-196);g.fill();
  const n=document.createElement('canvas');n.width=n.height=256;const ng=n.getContext('2d'),id=ng.createImageData(256,256);
  for(let i=0;i<id.data.length;i+=4){const v=Math.random()*255;id.data[i]=id.data[i+1]=id.data[i+2]=v;id.data[i+3]=22}ng.putImageData(id,0,0);
  g.fillStyle=g.createPattern(n,'repeat');g.fillRect(0,0,1920,h);
  gr=g.createRadialGradient(960,400,500,960,400,1150);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.45)');g.fillStyle=gr;g.fillRect(0,0,1920,h);
  g.restore();return c;
}
/* 選んだシーンを、Tシャツの後ろ（グレーの所）に半透明で敷く */
function sceneBg(){const v=document.querySelector('.view');if(!v)return;let bg=v.querySelector('.scenebg');
  if(!bg){bg=document.createElement('div');bg.className='scenebg';bg.setAttribute('aria-hidden','true');v.prepend(bg)}
  const sc=scenes[sel];if(!sc){bg.style.backgroundImage='';bg.classList.remove('on');return}
  if(!sc._bg){const s=Math.min(1,900/Math.max(sc.cv.width,sc.cv.height)),c=document.createElement('canvas');c.width=Math.round(sc.cv.width*s);c.height=Math.round(sc.cv.height*s);c.getContext('2d').drawImage(sc.cv,0,0,c.width,c.height);sc._bg='url('+c.toDataURL('image/jpeg',.72)+')'}
  if(bg.dataset.k!==String(sel)+(sc.key||'')+sc.cv.width){bg.dataset.k=String(sel)+(sc.key||'')+sc.cv.width;bg.style.backgroundImage=sc._bg}
  bg.classList.add('on')}
function addScene(cv,t,name,sample=false,key=''){
  const rect=bars(cv),th=document.createElement('canvas');th.width=240;th.height=150;
  const tg=th.getContext('2d'),r=rect.w/rect.h,R=240/150;let sw=rect.w,sh=rect.h;if(r>R)sw=sh*R;else sh=sw/R;
  tg.drawImage(cv,rect.x+(rect.w-sw)/2,rect.y+(rect.h-sh)/2,sw,sh,0,0,240,150);
  if(!sample)scenes=scenes.filter(s=>!s.sample);
  scenes.push({cv,rect,t,name,sample,key,thumb:th.toDataURL('image/jpeg',.8)});sel=scenes.length-1;render();
}

/* ---------- render ---------- */
const pressed=b=>`aria-pressed="${b}"`;
const item=()=>`${it().name}・${BODY[P.color].name}`;
const STTV=(window.STT&&STT.variants)||{};
/* 出荷予定：締め時刻までの注文は当日から、過ぎたら翌日から数えて N 営業日後（土日・祝日・年末年始12/29〜1/3を除く） */
const STT_HOL=new Set(['2026-01-01','2026-01-12','2026-02-11','2026-02-23','2026-03-20','2026-04-29','2026-05-03','2026-05-04','2026-05-05','2026-05-06','2026-07-20','2026-08-11','2026-09-21','2026-09-22','2026-09-23','2026-10-12','2026-11-03','2026-11-23','2027-01-01','2027-01-11','2027-02-11','2027-02-23','2027-03-21','2027-03-22','2027-04-29','2027-05-03','2027-05-04','2027-05-05','2027-07-19','2027-08-11','2027-09-20','2027-09-23','2027-10-11','2027-11-03','2027-11-23']);
function sttShip(){const S=(window.STT&&STT.ship)||{days:7,cutoff:12};if(!(S.days>0)){['shipv','shipv2'].forEach(i=>{const e=document.getElementById(i);if(e)e.hidden=true});return}
  const now=new Date(Date.now()+9*36e5),d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));if(now.getUTCHours()>=S.cutoff)d.setUTCDate(d.getUTCDate()+1);
  const ymd=x=>x.toISOString().slice(0,10),md=x=>ymd(x).slice(5),off=x=>{const w=x.getUTCDay();return w===0||w===6||STT_HOL.has(ymd(x))||md(x)>='12-29'||md(x)<='01-03'};
  let n=S.days;while(n>0){d.setUTCDate(d.getUTCDate()+1);if(!off(d))n--}
  const en=document.documentElement.lang==='en',W='日月火水木金土'[d.getUTCDay()],M=d.getUTCMonth()+1,D=d.getUTCDate();
  const h=en?`<b>Ships by ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]}, ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][M-1]} ${D}</b>Orders by ${S.cutoff}:00 (JST) ship in ${S.days} business days`:`<b>出荷予定 ${M}/${D}（${W}）</b>当日${S.cutoff}時までのご注文で${S.days}営業日後に出荷`;
  ['shipv','shipv2'].forEach(i=>{const e=document.getElementById(i);if(e&&e.innerHTML!==h)e.innerHTML=h})}
const bodyKey=()=>it().name+'・'+BODY[P.color].name,logoKey=()=>P.logo!=='none'?'オモテ':P.back!=='none'?'ウラ':'なし',curVar=()=>STTV[bodyKey()+'|'+P.tsize+'|'+logoKey()];
const vp=(b,l)=>{const v=STTV[b+'|M|'+l];return v?v.price:NaN};
const PRICE=(()=>{const d={base:4400,black:550,long:1100,back:1650,backBlack:2200,logo:1100,sweat:2200,fade:1100},b=vp('半袖T・ホワイト','なし');if(!(b>0))return d;
  const r={base:b,black:vp('半袖T・ブラック','なし')-b,long:vp('ロンT・ホワイト','なし')-b,logo:vp('半袖T・ホワイト','オモテ')-b,back:vp('半袖T・ホワイト','ウラ')-b,backBlack:vp('半袖T・ブラック','ウラ')-vp('半袖T・ブラック','なし'),sweat:vp('スウェット・ホワイト','なし')-b,fade:vp('半袖T・フェードブラック','なし')-b};
  for(const k in r)if(!(r[k]>=0))r[k]=d[k];return r})(),colFee=c=>c==='black'?PRICE.black:c==='fade'||c==='fadew'?PRICE.fade:0,itFee=i=>i==='long'?PRICE.long:i==='sweat'?PRICE.sweat:0,backFee=()=>dark()?PRICE.backBlack:PRICE.back,unitPrice=()=>{const v=curVar();return v?v.price:_up()},_up=()=>PRICE.base+colFee(P.color)+itFee(P.item)+(P.logo!=='none'?PRICE.logo:P.back!=='none'?backFee():0),yen=n=>'¥'+n.toLocaleString('ja-JP'),setTot=()=>{$('#ototv').textContent=yen(unitPrice()*qty)};
function applyLock(){
  const on=LOCK();
  if(on){P.zoom=100;P.px=P.py=50;P.fin='color';P.br=P.ct=P.sat=P.kb=P.kw=P.gr=P.fe=P.cr=0;P.op=DEF.op}
  const row=id=>{const e=document.getElementById(id);return e&&e.closest('.row')};
  const hide=[$('#ratios'),$('#ratios')&&$('#ratios').previousElementSibling,row('zoom'),row('zoom')&&row('zoom').previousElementSibling,row('px'),row('py'),
    $('#fins'),$('#fins')&&$('#fins').previousElementSibling,row('op'),row('op')&&row('op').previousElementSibling,row('op')&&row('op').nextElementSibling,$('#adjbox')];
  hide.forEach(e=>{if(e)e.hidden=on});
  const note=(pane,txt)=>{let n=document.querySelector(`.pane[data-p="${pane}"] .locknote`);
    if(!n){n=document.createElement('p');n.className='note locknote';n.textContent=txt;document.querySelector(`.pane[data-p="${pane}"]`).prepend(n)}n.hidden=!on};
  note(2,'この作品は、場面の全体をそのままプリントします（切り取り・拡大・位置のずらしはできません）。プリントの幅と位置は調整できます。');
  note(3,'この作品は、フルカラーのみです（モノクロや色の調整はできません）。');
}
function render(){
  applyLock();
  setCM();
  /* FRONT/BACK only matters when something is printed on the back (the title logo on the back); otherwise show the front and hide the switch */
  if(P.back==='none'&&VIEW==='back')VIEW='front';$('#sidesw').hidden=P.back==='none'||VIEW==='wear';
  {const w=VIEW==='wear',n=$('#wearnote'),ib=$('#imgbtn');if(ib){ib.textContent=w?'デザインを見る':'イメージを見る';ib.setAttribute('aria-pressed',w)}document.querySelector('.view').classList.toggle('wear',w);$('#wear').hidden=!w;n.hidden=false;n.textContent=matchMedia('(max-width:900px)').matches?'※あくまでイメージです。'+(w&&P.item==='sweat'&&wearKey()!=='sweat'?'着用イメージはロンTで表示しています。':''):(w?wearNote():'※あくまでイメージです。実際の仕上がりとは異なる場合があります。')}
  document.querySelector('.view').classList.toggle('onblack',dark());
  const B=BODY[P.color];
  {const src=VIEW==='back'?backSrc():bodySrc();if($('#base').getAttribute('src')!==src)$('#base').src=src}
  {const fb=$('#flipbtn');if(fb){const to=VIEW==='back'?'オモテ':'ウラ';fb.querySelector('span').textContent=to;fb.setAttribute('aria-label',to+'を見る')}}
  $('#base').alt=item();
  $('#items').innerHTML=Object.entries(ITEMS).map(([k,v])=>`<button class="opt optrow" data-it="${k}" ${pressed(k===P.item)}>${TEEICON[k]}${v.name}${itFee(k)?`<span class="ptag">+${yen(itFee(k))}</span>`:''}</button>`).join('');
  $('#stage').classList.toggle('light',!!B.light);
  drawLogoPrev();
  /* sceneBg(); 選んだシーンを背景に敷くのは一旦なし（2026-12-24）。戻すときはこの行を有効にする */
  if(!colsFor(P.item).includes(P.color))P.color='white';
  $('#cols').classList.toggle('c4',colsFor(P.item).includes('fade'));
  $('#cols').innerHTML=colsFor(P.item).map(k=>[k,BODY[k]]).map(([k,c])=>`<button class="opt optrow" data-c="${k}" ${pressed(k===P.color)}><i class="dot" style="background:${c.dot}"></i>${c.short||c.name}${colFee(k)?`<span class="ptag">+${yen(colFee(k))}</span>`:''}</button>`).join('');
  {let n=document.getElementById('fadenote');if(!n){n=document.createElement('p');n.id='fadenote';n.className='note fadenote';$('#cols').after(n)}n.textContent=(P.color==='fadew'?'フェードホワイト':'フェードブラック')+'は製品洗い加工のボディです。1枚ずつ色の出方や風合いが違い、プリントに色ムラが出ることがあります。';n.hidden=true/* フェードの注意書きは不要とのことで出さない（2026-12-26） */}
  $('#pricev').textContent=yen(unitPrice());sttShip();
  {const sp=spec(),hl=z=>z===P.tsize?' class="on"':'';$('#sztab').innerHTML=`<tr><th>cm</th>${sizes().map(z=>`<th${hl(z)}>${z}</th>`).join('')}</tr>`+['身丈','身幅','肩幅','袖丈'].map((l,i)=>`<tr><td>${l}</td>${sizes().map(z=>`<td${hl(z)}>${sp[z][i]}</td>`).join('')}</tr>`).join('')}
  $('#tsizes').innerHTML=sizes().map(z=>`<button class="opt chip" data-z="${z}" ${pressed(z===P.tsize)}>${z}</button>`).join('');$('#tsizes').style.gridTemplateColumns=`repeat(${sizes().length},minmax(0,1fr))`;
  $('#ratios').innerHTML=RATIOS.map(r=>`<button class="opt chip" data-r="${r.id}" ${pressed(r.id===P.ratio)}>${r.name}</button>`).join('');
  {const side=P.logo!=='none'?'front':P.back!=='none'?'back':'none';
  $('#logoside').innerHTML=[['none','なし',0],['front','オモテ',PRICE.logo],['back','ウラ',backFee()]].map(([k,n,f])=>`<button class="opt chip" data-ls="${k}" ${pressed(k===side)}>${n}${f?`<span class="ptag">+${yen(f)}</span>`:''}</button>`).join('');
  $('#frontw').hidden=side!=='front';$('#backw').hidden=side!=='back';$('#logocolw2').hidden=side==='none';
}
  $('#logos').innerHTML=[['above','写真の上'],['below','写真の下'],['over','重ねる']].map(([k,n])=>`<button class="opt chip" data-logo="${k}" ${pressed(k===P.logo)}>${n}</button>`).join('');
  $('#logocolor').value=P.logoCol==='orig'?P.logoHex:logoFill();if(document.activeElement!==$('#logohex'))$('#logohex').value=P.logoCol==='orig'?'':logoFill().toUpperCase();$('#logohex').placeholder=P.logoHex.toUpperCase();
  $('#logocols').innerHTML=[['orig','オフィシャル'],['white','白'],['black','黒']].map(([k,n])=>`<button class="opt chip" data-lc="${k}" ${pressed(k===P.logoCol)}>${n}</button>`).join('');
  if(P.logo!=='none'||P.back!=='none')logoImg();
  $('#backposs').innerHTML=[['neck','首の後ろ'],['center','背中の中央']].map(([k,n])=>`<button class="opt chip" data-bp="${k}" ${pressed(BACK_PRESET[k].w===P.backW&&BACK_PRESET[k].y===P.backY)}>${n}</button>`).join('');
  $('#fins').innerHTML=FINS.map(f=>`<button class="opt chip" data-fin="${f.id}" ${pressed(f.id===P.fin)}>${FINICON[f.id]}<span>${f.name}</span></button>`).join('');
  {const pre=[['','標準（'+(P.color==='white'?'白Tは黒':'濃色Tは白')+'）',B.ink]],cur=P.capColor.toLowerCase();
   $('#capc').innerHTML=pre.map(([v,n,d])=>`<button class="opt chip" data-cc="${v}" ${pressed(cur===v)}><i class="dot" style="background:${d||v};display:inline-block;vertical-align:-3px;margin-right:8px"></i>${n}</button>`).join('');}
  $('#capcolor').value=P.capColor||B.ink;if(document.activeElement!==$('#caphex'))$('#caphex').value=(P.capColor||B.ink).toUpperCase();
  {if(P.mode==='video'&&!VIDOK())P.mode='pick';const w=work(),hv=!!(w&&w.v),pk=hv&&P.mode==='pick',cur=scenes[sel]?.key;
   $('#modes').hidden=!VIDOK();{const g=$('#modes').previousElementSibling;if(g&&g.classList.contains('grp')){g.hidden=false;const s=VIDOK()?'シーンの選び方':'シーンを選ぶ';if(g.dataset.k!==s){g.dataset.k=s;g.textContent=s}}}$('#pknote2').hidden=!VIDOK();$('#pickwrap').hidden=!pk;$('#videowrap').hidden=pk;
   $('#modes').innerHTML=`<button class="opt" data-m="pick" ${pressed(P.mode==='pick')}><svg class="mic" viewBox="0 0 16 16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><rect x="2" y="6.5" width="12" height="7.5" rx="1.2"/><path d="M2.2 6.3 13.2 3.4l-.6-2.1L1.6 4.2z"/><path d="M4.6 5.6 6 2.9M8.1 4.7l1.4-2.7M11.6 3.8l.9-1.8" stroke-linecap="round"/></g></svg><span>おすすめから選ぶ</span></button><button class="opt" data-m="video" ${pressed(P.mode==='video')}><svg class="mic" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6.6 5.4v5.2L10.8 8z" fill="currentColor"/></svg><span>映像から選ぶ</span></button>`;
   $('#picks').innerHTML=pk?w.picks.map((t,i)=>`<button class="opt pk" data-k="${i}" ${pressed(cur===w.id+'-'+i)} title="${esc(w.t)}${t==null?'':' '+tc(t)}">${i===0&&w.id==='stilldark'?'<span class="pkbadge"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13.6S2.2 10.1 2.2 6.1A3 3 0 0 1 8 4.6a3 3 0 0 1 5.8 1.5c0 4-5.8 7.5-5.8 7.5z" fill="currentColor"/></svg>監督お気に入り</span>':''}<img src="${STTA(`picks/${w.id}-${i+1}.jpg`)}" alt="${esc(w.t)}${t==null?'':' '+tc(t)}"></button>`).join(''):''}
  document.querySelectorAll('#work .wk').forEach(b=>b.setAttribute('aria-checked',b.dataset.w===P.work));$('#crline').textContent=credit()||'未登録（プリントには入りません）';
  draw();
}
function draw(){
  if(VIEW==='wear')wearSoon();
  for(const k of ['size','neck','op','zoom','px','py','br','ct','sat','kb','kw','gr','fe','cr','logoW','logoX','logoY','backW','backY'])$('#'+k).value=P[k];$('#backWv').textContent=P.backW+'cm';document.querySelectorAll('#backposs [data-bp]').forEach(b=>{const q=BACK_PRESET[b.dataset.bp];b.setAttribute('aria-pressed',q.w===P.backW&&q.y===P.backY)});$('#backYv').textContent=P.backY+'cm';$('#logoWv').textContent=P.logoW+'%';$('#logoXv').textContent=P.logoX+'%';$('#logoYl').textContent=P.logo==='over'?'上下':'間隔';$('#logoYv').textContent=P.logo==='over'?P.logoY+'%':logoGapCm().toFixed(1)+'cm';{const sg=v=>(v>0?'+':'')+v;$('#brv').textContent=sg(P.br);$('#ctv').textContent=sg(P.ct);$('#satv').textContent=sg(P.sat);$('#adjreset').hidden=!(P.br||P.ct||P.sat)}$('#neckv').textContent=P.neck+'cm';$('#neckdef').hidden=P.neck===neckStd();$('#neckdef').textContent='首元を標準（'+neckStd()+'cm）に戻す';/* 首元からの「標準」の目盛りは、比率で変わる標準値（neckStd）に合わせて動かす */try{const el=$('#neck');if(el&&el.parentNode.classList.contains('rng')){SNAP.neck=neckStd();el.parentNode.style.setProperty('--d',(SNAP.neck-el.min)/(el.max-el.min))}}catch(_){}
  $('#zoomv').textContent=P.zoom+'%';$('#opv').textContent=P.op+'%';$('#print').style.opacity=1;$('#sizev').textContent=Math.round(slot().w*CM*2)/2+'cm';$('#sizenote').textContent=`${sizeTxt()}・首元から${P.neck}cm（標準${neckStd()}cm）。`;$('#pxv').textContent=P.px;$('#pyv').textContent=P.py;
  const s=slot(),pr=$('#print'),gh=$('#ghost'),sc=scenes[sel];
  const pos=el=>{el.style.left=(TOX+(s.cx-s.w/2)*TS)/W*100+'%';el.style.top=(TOY+s.top*TS)/H*100+'%';el.style.width=s.w*TS/W*100+'%'};
  const bp=$('#bprint');
  if(VIEW==='back'){pr.hidden=true;gh.hidden=true;const b=P.back!=='none'&&makeBack(sc,bslot().w*2);
    if(b){const t=bslot();bp.width=b.width;bp.height=b.height;bp.getContext('2d').drawImage(b,0,0);bp.style.left=(t.cx-t.w/2)/W*100+'%';bp.style.top=t.top/H*100+'%';bp.style.width=t.w/W*100+'%';bp.style.opacity=1;bp.hidden=false}else bp.hidden=true}
  else{bp.hidden=true;
  if(sc){const cv=makePrint(sc,s.w*2);pr.width=cv.width;pr.height=cv.height;pr.getContext('2d').drawImage(cv,0,0);pos(pr);pr.hidden=false;gh.hidden=true}
  else{pr.hidden=true;pos(gh);gh.style.height=s.w*TS/ratio().r/H*100+'%';gh.hidden=false}}
  $('#export').disabled=!sc;$('#next').disabled=stepI===NSTEP-1&&!sc;
  if(window.__numsReady)syncNums();
  save();
}
let qty=1;
/* 確認画面に出す行（お客様が見て分かる項目だけ） */
const sttRows=()=>{const w=work(),sc=scenes[sel],r=[['作品',w?w.t:'—'],['アイテム',item()],['サイズ',P.tsize],['プリント',sizeTxt().replace('（縦に収まる最大）','')]];
  const fee=v=>(window.STT&&STT.internal&&STT.internal.endpoint)?'':'（+'+v+'）';/* サンプル用ページでは追加料金を出さない */
  if(P.logo!=='none')r.push(['作品ロゴ','オモテ'+fee(yen(PRICE.logo))]);else if(P.back!=='none')r.push(['作品ロゴ','ウラ'+fee(yen(backFee()))]);return r};
const orderRows=()=>{const sc=scenes[sel],w=work();return [['作品',w?w.t:'—'],['アイテム',item()],['単価',yen(unitPrice())+'（税込）'],['サイズ',P.tsize],['シーン',sc?(sc.t==null?'おすすめ':tc(sc.t)):'—'],['プリント',`センター・${sizeTxt()}・首元から${P.neck}cm・${ratio().name}`],['色味',`${FINS.find(f=>f.id===P.fin).name}・濃さ${P.op}%${P.br||P.ct||P.sat?`・明るさ${P.br}・コントラスト${P.ct}・彩度${P.sat}`:''}${P.kb||P.kw?`・黒をなじませる${P.kb}・白をなじませる${P.kw}`:''}${P.gr?`・ノイズ${P.gr}`:''}${P.fe?`・フチをなじませる${P.fe}`:''}${P.cr?'・ひび割れ'+P.cr:''}`],[P.logo==='none'?'作品ロゴ':'作品ロゴ（オモテ）',P.logo==='none'?'なし':({above:'写真の上',below:'写真の下',over:'写真に重ねる'})[P.logo]+'・'+(({0:'左',50:'中央',100:'右'})[P.logoX]||('左右'+P.logoX+'%'))+'・幅'+P.logoW+'%・'+(P.logoCol==='custom'?P.logoHex.toUpperCase():({orig:'オフィシャル',white:'白',black:'黒'})[P.logoCol])+'（+'+yen(PRICE.logo)+'）'],...(P.back!=='none'?[['作品ロゴ（ウラ）','首元から'+P.backY+'cm・幅'+P.backW+'cm'+'・'+(P.logoCol==='custom'?P.logoHex.toUpperCase():({orig:'オフィシャル',white:'白',black:'黒'})[P.logoCol])+'（+'+yen(backFee())+'）']]:[]),['コピーライト',credit()||'なし']].filter(([k,v])=>!(k==='作品ロゴ'&&v==='なし'&&P.back!=='none'))};
const summary=()=>{const sc=scenes[sel],s=slot();return [item(),`シーン：${sc?sc.name+(sc.t==null?'':' '+tc(sc.t)):'なし'}`,`位置：${s.name}・首元から${P.neck}cm・${sizeTxt()}`,`トリミング：${ratio().name}・拡大${P.zoom}%・横${P.px}・縦${P.py}`,`色味：${FINS.find(f=>f.id===P.fin).name}・不透明度${P.op}%${P.br||P.ct||P.sat?`・明るさ${P.br}・コントラスト${P.ct}・彩度${P.sat}`:''}${P.kb||P.kw?`・黒をなじませる${P.kb}・白をなじませる${P.kw}`:''}${P.gr?`・ノイズ${P.gr}`:''}${P.fe?`・フチをなじませる${P.fe}`:''}${P.cr?'・ひび割れ'+P.cr:''}`,`コピーライト：${credit()?credit()+'（'+'右下'+'）':'なし'}`,`文字色：${ink().toUpperCase()}`].join('\n')};

/* ---------- events ---------- */
const on=(sel,attr,fn)=>$(sel).addEventListener('click',e=>{const b=e.target.closest(`[${attr}]`);if(b)fn(b.getAttribute(attr))});
on('#cols','data-c',v=>{P.color=v;render()});
on('#items','data-it',v=>{P.item=v;render()});
on('#tsizes','data-z',v=>{P.tsize=v;render()});
on('#ratios','data-r',v=>{const was=neckStd();if(P.neck===was)P.neck=neckStd(v);P.ratio=v;SNAP.neck=neckStd();render()});
on('#fins','data-fin',v=>{P.fin=v;render()});
/* 大きさの小・中・大ボタンは不要とのことで外した（2026-12-26）。PSIZES は残してある */
/* 仕上がりのテイスト（プリセット）は不要とのことで外した（2026-12-24）。LOOKS は残してある */
on('#logos','data-logo',v=>{P.logo=P.logoPos=v;VIEW='front';render()});
on('#logoside','data-ls',v=>{if(v==='front'){P.logo=P.logoPos;P.back='none';VIEW='front'}else if(v==='back'){P.logo='none';P.back='logo';VIEW='back'}else{P.logo=P.back='none';VIEW='front'}render()});
on('#logocols','data-lc',v=>{P.logoCol=v;render()});
$('#logocolor').addEventListener('input',e=>{P.logoHex=e.target.value.toLowerCase();P.logoCol='custom';render()});
$('#logohex').addEventListener('input',e=>{let v=e.target.value.trim();if(v&&v[0]!=='#')v='#'+v;if(/^#[0-9a-f]{6}$/i.test(v)){P.logoHex=v.toLowerCase();P.logoCol='custom';render()}});
on('#backposs','data-bp',v=>{P.backPos=v;P.backW=BACK_PRESET[v].w;P.backY=BACK_PRESET[v].y;VIEW='back';render()});
/* オモテ／ウラ：ボタン1つで裏返す（ウラにプリントがあるときだけ出る。ウラのロゴを選ぶと自動でウラを表示） */
$('#flipbtn').onclick=()=>{VIEW=VIEW==='back'?'front':'back';render()};
/* 画面幅がスマホ／PCで切り替わったら注意書きの長さも合わせる */
try{matchMedia('(max-width:900px)').addEventListener('change',()=>render())}catch(_){}
$('#capc').addEventListener('click',e=>{const b=e.target.closest('[data-cc]');if(b){P.capColor=b.dataset.cc;render()}});

$('#capcolor').addEventListener('input',e=>{P.capColor=e.target.value.toLowerCase();render()});
$('#neckdef').onclick=()=>{P.neck=neckStd();draw()};
/* sliders stick at their standard value: within 4% of it the thumb holds there (a short buzz on phones), and a tick marks the spot */
if(!document.getElementById('cr')&&document.getElementById('fe'))document.getElementById('fe').closest('.row').insertAdjacentHTML('afterend',`<div class="row"><span>ひび割れ</span><input type="range" id="cr" min="0" max="100" step="1" aria-label="ひび割れの強さ"><output id="crv"></output></div>`);
if(!document.getElementById('fe')&&document.getElementById('kb'))document.getElementById('gr').closest('.row').insertAdjacentHTML('afterend',`<div class="row"><span>フチをなじませる</span><input type="range" id="fe" min="0" max="100" step="1" aria-label="フチをなじませる"><output id="fev"></output></div><div class="row"><span>ひび割れ</span><input type="range" id="cr" min="0" max="100" step="1" aria-label="ひび割れの強さ"><output id="crv"></output></div>`);
if(!document.getElementById('kb')){const r=$('#adjreset');if(r)r.insertAdjacentHTML('beforebegin',`<div class="row"><span>黒をなじませる</span><input type="range" id="kb" min="0" max="100" step="1" aria-label="黒をなじませる"><output id="kbv"></output></div><div class="row"><span>白をなじませる</span><input type="range" id="kw" min="0" max="100" step="1" aria-label="白をなじませる"><output id="kwv"></output></div><div class="row"><span>ノイズ</span><input type="range" id="gr" min="0" max="100" step="1" aria-label="ノイズ"><output id="grv"></output></div><div class="row"><span>フチをなじませる</span><input type="range" id="fe" min="0" max="100" step="1" aria-label="フチをなじませる"><output id="fev"></output></div><div class="row"><span>ひび割れ</span><input type="range" id="cr" min="0" max="100" step="1" aria-label="ひび割れの強さ"><output id="crv"></output></div>`)}
const PSIZES=[{id:'s',name:'小',cm:22},{id:'m',name:'中',cm:28},{id:'l',name:'大',cm:33}];
const SNAP={size:28,neck:8,op:DEF.op,zoom:100,px:50,py:50,br:0,ct:0,sat:0,kb:0,kw:0,gr:0,fe:0,logoW:45,logoX:50,logoY:10,backW:9,backY:3};SNAP.neck=neckStd();
for(const [k,d] of Object.entries(SNAP)){const el=$('#'+k),w=document.createElement('span');w.className='rng';w.style.setProperty('--d',(d-el.min)/(el.max-el.min));el.before(w);w.append(el,document.createElement('i'))}
for(const k of ['size','neck','op','zoom','px','py','br','ct','sat','kb','kw','gr','fe','cr','logoW','logoX','logoY','backW','backY'])$('#'+k).addEventListener('input',e=>{if(k==='size')setTimeout(()=>showBadge(sizeTxt()));if(k==='neck')setTimeout(()=>showBadge('首元から '+P.neck+'cm'));if(k==='zoom')setTimeout(()=>showBadge('拡大 '+P.zoom+'%'));if((k==='backW'||k==='backY')&&VIEW!=='back'){VIEW='back';render()}const el=e.target;let v=+el.value;const d=SNAP[k];
  if(d!=null){if(Math.abs(v-d)<=(el.max-el.min)*.04){v=d;el.value=d}
    if(v===d&&P[k]!==d){try{navigator.vibrate&&navigator.vibrate(12)}catch(_){}const o=el.parentNode.nextElementSibling;if(o){o.classList.remove('hit');void o.offsetWidth;o.classList.add('hit')}}}
  P[k]=v;draw()});
$('#adjreset').onclick=()=>{P.br=P.ct=P.sat=P.kb=P.kw=P.gr=P.fe=P.cr=0;render()};
/* editable numbers beside each slider: type a value (or use ↑↓) for fine adjustment */
const NUMK={size:'cm',neck:'cm',zoom:'%',px:'',py:'',op:'%',br:'',ct:'',sat:'',kb:'',kw:'',gr:'',fe:'',cr:'',logoY:'',logoX:'%',logoW:'%',backY:'cm',backW:'cm'};
const gapMode=()=>P.logo!=='over';
const numSpec=k=>{const r=$('#'+k);if(k==='logoY'&&gapMode())return {min:.2,max:6,step:.1,unit:'cm',get:()=>+logoGapCm().toFixed(1),set:v=>{P.logoY=Math.round((v-.2)/5.8*100)}};
  return {min:+r.min,max:+r.max,step:+r.step||1,unit:k==='logoY'?'%':NUMK[k],get:()=>P[k],set:v=>{P[k]=v}}};
for(const k of Object.keys(NUMK)){const o=$('#'+k+'v');if(!o)continue;const w=document.createElement('span');w.className='numw';
  w.innerHTML=`<input class="num" type="number" inputmode="decimal" aria-label="${$('#'+k).getAttribute('aria-label')||k}の数値"><i></i>`;o.after(w);o.hidden=true;
  const inp=w.firstChild,commit=()=>{const sp=numSpec(k);let v=parseFloat(inp.value);if(isNaN(v)){syncNums();return}
    v=clamp(Math.round(v/sp.step)*sp.step,sp.min,sp.max);v=+v.toFixed(2);if(v!==sp.get()){hist.commit&&hist.commit();sp.set(v);if(k==='backW'||k==='backY')VIEW='back';render()}else syncNums()};
  inp.addEventListener('change',commit);inp.addEventListener('keydown',e=>{if(e.key==='Enter'){inp.blur()}});}
function syncNums(){for(const k of Object.keys(NUMK)){const o=$('#'+k+'v');if(!o)continue;const w=o.nextElementSibling;if(!w||!w.classList.contains('numw'))continue;
  const sp=numSpec(k),inp=w.firstChild;inp.min=sp.min;inp.max=sp.max;inp.step=sp.step;if(document.activeElement!==inp)inp.value=sp.get();w.lastChild.textContent=sp.unit}}
window.__numsReady=true;syncNums();
{const n=$('#pickwrap .note');if(n&&!$('#pknote2'))n.innerHTML='おすすめのシーンです。<span id="pknote2">ほかの場面にしたいときは「映像から選ぶ」へ</span>'}
$('#work').innerHTML=WORKS.map(w=>`<div class="wkr"><button class="opt wk" role="radio" data-w="${w.id}"><img src="${STTA(`picks/${w.id}-1.jpg`)}" alt=""><span><b>${esc(w.t)}</b>${w.o?`<small>${esc(w.o)}</small>`:''}</span></button><div class="wkact">${w.v?`<button type="button" class="wkb" data-wplay="${w.id}" aria-label="${esc(w.t)}の予告編を再生"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6L13 8z" fill="currentColor"/></svg></button>`:''}</div></div>`).join('');
/* 作品情報モーダル：▶は予告編をすぐ再生、＋はあらすじから */
const WINFO={
  curfew:{tv:STTA('trailers/full_curfew.mp4'),d:'ショーン・クリステンセン',y:'2012',c:'アメリカ',m:'19分',a:'第85回アカデミー賞 短編実写映画賞',s:'人生を終わらせようとしていたその夜、リッチーのもとに疎遠だった姉から「数時間だけ娘を見ていてほしい」と電話が入る。計画を中断して、姪のソフィアと過ごすことになったリッチー。彼を警戒する少女との一夜が、少しずつ二人を変えていく。'},
  strange:{tv:STTA('trailers/full_strange.mp4'),d:'落合賢',y:'',c:'日本',m:'15分',a:'原作：つゆきゆるこ',s:'東京郊外に暮らす内気な高校生は、ある晩、公園で泣いている女装姿の青年・クマと出会う。ぎこちなくもまっすぐな友情が育つなかで、自分らしく生きようともがくクマの姿が、臆病だった主人公の心も動かしていく。'},
  sandwitch:{tv:STTA('trailers/full_sandwitch.mp4'),d:'ジャック・ハワード',y:'2025',c:'イギリス',m:'12分',a:'',s:'雨の夜、カフェで店じまいをしていた若いウェイトレスのもとに、見知らぬ年配の女性が「入れてほしい」と訪ねてくる。謎めいた来客との会話は、思いがけない方向へ進んでいく。'},
  stilldark:{tv:STTA('trailers/full_stilldark.mp4'),d:'髙橋雄祐',y:'2019',c:'日本',m:'40分',a:'',s:'目の見えない青年ユウキは、ふと入ったレストランのナポリタンに惚れ込み、料理人になると決めて見習いとして働きはじめる。同い年の先輩ケンタや料理長とぶつかり合いながら、自分の夢と一歩ずつ向き合っていく。'}};
function openWork(id,play){const w0=WORKS.find(x=>x.id===id);if(!w0)return;const I=WINFO[id]||{},w={...w0,v:I.tv||w0.v},d=$('#wdlg'),v=$('#wvid');
  $('#wtitle').textContent=w.t;$('#worig').textContent=w.o||'';$('#worig').hidden=!w.o;
  $('#wmeta').textContent=[I.d&&'監督：'+I.d,[I.c,I.y,I.m].filter(Boolean).join('・')].filter(Boolean).join('　');
  $('#waward').textContent=I.a||'';$('#waward').hidden=!I.a;$('#wsyn').textContent=I.s||'あらすじは準備中です';$('#wcr').textContent=w.c||'';
  /* SAMANSA への導線：作品ページの URL が入っていればそこへ、なければ SAMANSA のトップへ（どこから来たか分かるよう utm を付ける） */
  {const u=new URL(I.u||'https://samansa.com/');u.searchParams.set('utm_source','scene_t_studio');u.searchParams.set('utm_medium','referral');u.searchParams.set('utm_campaign','scene_t_studio');u.searchParams.set('utm_content',id);$('#wsam').href=u.toString()}
  $('#wuse').textContent=id===P.work?'選択中':'この作品でつくる';$('#wuse').disabled=id===P.work;$('#wuse').dataset.w=id;
  if(w.v){if(v.dataset.src!==w.v){v.dataset.src=w.v;v.poster=typeof STTA==='function'?STTA(`picks/${id}-1.jpg`):`picks/${id}-1.jpg?v=11`;v.src=w.v}v.parentElement.hidden=false;v.currentTime=0}else{v.removeAttribute('src');v.parentElement.hidden=true}
  d.showModal();d.scrollTop=0;if(play&&w.v){v.muted=false;v.play().catch(()=>{v.muted=true;v.play().catch(()=>{})})}}
$('#wvid').addEventListener('loadedmetadata',e=>{const v=e.target;if(v.videoWidth&&v.videoHeight)v.style.setProperty('--war',(v.videoWidth/(v.videoHeight-4)).toFixed(4))});
const closeWork=()=>{const v=$('#wvid');v.pause();$('#wdlg').close()};
$('#work').addEventListener('click',e=>{const p=e.target.closest('[data-wplay]'),i=e.target.closest('[data-winfo]');if(p)openWork(p.dataset.wplay,true);else if(i)openWork(i.dataset.winfo,false)});
$('#wclose').onclick=closeWork;$('#wdlg').addEventListener('click',e=>{if(e.target===e.currentTarget)closeWork()});$('#wdlg').addEventListener('close',()=>$('#wvid').pause());
$('#wuse').onclick=()=>{const id=$('#wuse').dataset.w;closeWork();const b=document.querySelector(`#work [data-w="${id}"]`);if(b)b.click()};
on('#work','data-w',v=>{if(v===P.work)return;P.work=v;const w=work();setBg();
  if(w&&w.v){if(P.mode==='video'&&VIDOK())openTrailer(w);else{P.mode='pick';loadPick(0)}}render()});
/* ひび割れ加工の素材は、初めて 1 以上にしたときに読み込む */
{const c=document.getElementById('cr'),go=()=>{if(P.cr&&!CRKM.lv)crkLoad().then(ok=>{if(ok)render()})};if(c){c.addEventListener('input',()=>setTimeout(go));c.addEventListener('change',()=>setTimeout(go))}}
if(P.cr)crkLoad().then(ok=>{if(ok)render()});
on('#modes','data-m',v=>{if(v==='video'&&!VIDOK())return;P.mode=v;const w=work();if(v==='video'&&w&&w.v&&trailer!==w.v)openTrailer(w);render()});
on('#picks','data-k',v=>loadPick(+v));
function loadPick(i){
  const w=work();if(!w||!w.picks)return;const key=w.id+'-'+i,ex=scenes.findIndex(s=>s.key===key);
  if(ex>=0){sel=ex;render();return}
  const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);addScene(c,w.picks[i],w.t,false,key)};
  im.src=STTA(`picks/${w.id}-${i+1}.jpg`);
}


/* drag the print to reframe */
let drag=null;const pr=$('#print');
/* 写真をじかに動かす：1本指/マウスでドラッグ＝位置、2本指（ピンチ）・ホイール＝拡大 */
const PTS=new Map();let pinch=null;
const pdist=()=>{const [a,b]=[...PTS.values()];return Math.hypot(a.x-b.x,a.y-b.y)||1};
pr.addEventListener('pointerdown',e=>{if(sel<0||LOCK())return;PTS.set(e.pointerId,{x:e.clientX,y:e.clientY});pr.setPointerCapture(e.pointerId);hintDone();
  if(PTS.size===2){drag=null;pinch={d:pdist(),z:P.zoom}}else if(PTS.size===1)drag={x:e.clientX,y:e.clientY,px:P.px,py:P.py,neck:P.neck,move:e.pointerType==='mouse'}});
pr.addEventListener('pointermove',e=>{if(PTS.has(e.pointerId))PTS.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&PTS.size>=2){P.zoom=Math.round(clamp(pinch.z*pdist()/pinch.d,100,300));showBadge('拡大 '+P.zoom+'%');draw();return}
  if(!drag)return;
  /* PC（マウス）：ドラッグでプリントそのものを上下に動かす（首元からの距離、0.5cm刻み） */
  if(drag.move){const u=W/$('#stage').getBoundingClientRect().width,v=clamp(Math.round((drag.neck+(e.clientY-drag.y)*u*CM)*2)/2,3,15);
    if(v!==P.neck){P.neck=v;draw()}showBadge('首元から '+P.neck+'cm');return}
  const c=cropRect(scenes[sel]),k=c.w/pr.getBoundingClientRect().width;
  if(c.a.w-c.w>1)P.px=Math.round(clamp(drag.px-(e.clientX-drag.x)*k/(c.a.w-c.w)*100,0,100));
  if(c.a.h-c.h>1)P.py=Math.round(clamp(drag.py-(e.clientY-drag.y)*k/(c.a.h-c.h)*100,0,100));draw()});
const end=e=>{PTS.delete(e.pointerId);const was=drag||pinch;if(PTS.size<2)pinch=null;drag=null;if(was)render()};pr.addEventListener('pointerup',end);pr.addEventListener('pointercancel',end);
pr.addEventListener('wheel',e=>{if(sel<0||LOCK())return;e.preventDefault();P.zoom=Math.round(clamp(P.zoom*Math.exp(-e.deltaY*(e.ctrlKey?.01:.0015)),100,300));showBadge('拡大 '+P.zoom+'%');draw();clearTimeout(pr._wt);pr._wt=setTimeout(render,250)},{passive:false});
/* 操作中だけ、Tシャツの下に「幅 約28cm」などを出す */
function showBadge(txt){return;/* 操作中の数字の表示（幅 約31cm など）は出さない */const st=$('#stage');if(!st)return;let b=st.querySelector('.pbadge');if(!b){b=document.createElement('div');b.className='pbadge';b.setAttribute('aria-hidden','true');st.append(b)}
  b.textContent=txt;b.classList.add('on');clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove('on'),1200)}
/* はじめて「位置」を開いたとき、写真の上に操作のヒントを出す */
let hintShown=false;function hintDone(){const h=document.querySelector('.phint');if(h)h.classList.remove('on');try{localStorage.setItem('stt-hint','1')}catch(_){}}
function hintMaybe(){if(hintShown||sel<0||LOCK())return;try{if(localStorage.getItem('stt-hint'))return}catch(_){}hintShown=true;
  const st=$('#stage'),r=$('#print').getBoundingClientRect(),s=st.getBoundingClientRect();let h=st.querySelector('.phint');if(!h){h=document.createElement('div');h.className='phint';h.setAttribute('role','note');st.append(h)}
  const touch=matchMedia('(pointer:coarse)').matches;h.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${touch?'指で動かす・2本指で拡大':'ドラッグで動かす・スクロールで拡大'}</span>`;
  h.style.left=((r.left+r.width/2-s.left)/s.width*100)+'%';h.style.top=((r.top+r.height/2-s.top)/s.height*100)+'%';requestAnimationFrame(()=>h.classList.add('on'));setTimeout(hintDone,6000)}

/* ---------- video ---------- */
const vid=$('#vid'),scrub=$('#scrub');let fileName='',url='',loadId=0;
const once=(el,ev,ms=6000)=>new Promise(r=>{const t=setTimeout(r,ms);el.addEventListener(ev,()=>{clearTimeout(t);r()},{once:true})});
function openFile(f){
  if(!f)return;fileName=f.name.replace(/\.[^.]+$/,'');$('#fname').textContent=f.name;
  if(f.type.startsWith('image/')){const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);addScene(c,null,fileName);URL.revokeObjectURL(im.src)};im.onerror=()=>{$('#fname').textContent='この画像は読み込めませんでした'};im.src=URL.createObjectURL(f);return}
  const w=work();openVideo(URL.createObjectURL(f),w?w.t:fileName,f.name,true);
}
/* bundled trailers are fetched once into blob URLs so seeking always works */
const cache={};let trailer='';
function openTrailer(w){
  trailer=w.v;$('#fname').textContent=w.t+'（予告編）を読み込み中…';$('#vwrap').hidden=true;
  const go=b=>{if(trailer===w.v)openVideo(b,w.t,w.t+'（予告編）')};
  if(cache[w.v])return go(cache[w.v]);
  fetch(w.v).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>{cache[w.v]=URL.createObjectURL(b);go(cache[w.v])}).catch(()=>{$('#fname').textContent='予告編を読み込めませんでした'});
}
function openVideo(src,name,label,blob){
  if(url&&!Object.values(cache).includes(url)&&url.startsWith('blob:'))URL.revokeObjectURL(url);if(blob)trailer='';url=src;fileName=name;$('#fname').textContent='';const id=++loadId;
  vid.src=url;$('#vwrap').hidden=false;$('#sheet').innerHTML='';
  vid.onerror=()=>{$('#fname').textContent='この形式は再生できません（MP4・H.264で書き出してください）';$('#vwrap').hidden=true};
  vid.onloadedmetadata=()=>{scrub.max=Math.max(1,Math.floor(vid.duration*FPS));$('#dur').textContent=tc(vid.duration);vid.currentTime=vid.duration*.1;sheet(id)};
}
async function sheet(id){
  const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=url;await once(v,'loadeddata');
  const n=12,box=$('#sheet');box.innerHTML='<span class="wait"></span>'.repeat(n);
  for(let i=0;i<n;i++){if(id!==loadId)return;const t=v.duration*(i+.5)/n;v.currentTime=t;await once(v,'seeked',4000);
    const c=document.createElement('canvas');c.width=168;c.height=Math.round(168*(v.videoHeight||9)/(v.videoWidth||16));c.getContext('2d').drawImage(v,0,0,c.width,c.height);
    const b=document.createElement('button');b.dataset.t=t;b.title=tc(t);b.innerHTML=`<img src="${c.toDataURL('image/jpeg',.7)}" alt=""><em>${tc(t)}</em>`;box.children[i].replaceWith(b)}
}
$('#sheet').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b){vid.pause();vid.currentTime=+b.dataset.t}});
const upd=()=>{$('#tc').textContent=tc(vid.currentTime);scrub.value=Math.round(vid.currentTime*FPS)};
vid.addEventListener('timeupdate',upd);vid.addEventListener('seeked',upd);
vid.addEventListener('play',()=>$('#play').textContent='停止');vid.addEventListener('pause',()=>$('#play').textContent='再生');
scrub.addEventListener('input',()=>{vid.pause();vid.currentTime=scrub.value/FPS;$('#tc').textContent=tc(scrub.value/FPS)});
document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{vid.pause();vid.currentTime=clamp(vid.currentTime+(+b.dataset.f)/FPS,0,vid.duration||0)});
$('#play').onclick=()=>{vid.paused?vid.play().catch(()=>{}):vid.pause()};
/* 予告編は画面をタップ（クリック）で再生・一時停止。真ん中に再生マーク、再生中は触れたときだけ一時停止マークを出す */
vid.addEventListener('loadedmetadata',()=>{const pl=vid.closest('.player');if(pl&&vid.videoWidth&&vid.videoHeight)pl.style.setProperty('--par',(vid.videoWidth/(vid.videoHeight-2)).toFixed(4))});
{const pl=vid.closest('.player');if(pl&&!pl.querySelector('.vplay')){pl.insertAdjacentHTML('beforeend','<button class="vplay" type="button" aria-label="予告編を再生"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5.5v13l11-6.5z"/><path class="i-pause" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg></span></button>');
  const b=pl.querySelector('.vplay'),sync=()=>{b.classList.toggle('on',!vid.paused);b.setAttribute('aria-label',vid.paused?'予告編を再生':'予告編を一時停止')};
  b.addEventListener('click',()=>{vid.paused?vid.play().catch(()=>{}):vid.pause()});vid.addEventListener('play',sync);vid.addEventListener('pause',sync);sync();
  /* 再生ボタンは映像の外、シークバーの左に置く（映像の上だと止めた場面が見えない） */
  const sb=document.createElement('div');sb.className='vbar';scrub.before(sb);const pb=b.cloneNode(true);pb.className='vpbtn';sb.append(pb,scrub);
  const sync2=()=>{pb.classList.toggle('on',!vid.paused);pb.setAttribute('aria-label',vid.paused?'予告編を再生':'予告編を一時停止')};
  pb.addEventListener('click',()=>{vid.paused?vid.play().catch(()=>{}):vid.pause()});vid.addEventListener('play',sync2);vid.addEventListener('pause',sync2);sync2()}}
$('#grab').onclick=()=>{if(!vid.videoWidth)return;vid.pause();const c=document.createElement('canvas');c.width=vid.videoWidth;c.height=vid.videoHeight;c.getContext('2d').drawImage(vid,0,0);addScene(c,vid.currentTime,fileName||'シーン')};

/* ---------- export ---------- */
const load=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
const blob=c=>new Promise(r=>c.toBlob(r,'image/png'));
let out={},dls=null;
/* 入稿データ（オモテ）：プリントの実寸（幅cm）で 300dpi。元の写真の画素数のままだとロゴやコピーライトの文字まで粗くなる（2026-12-27）
   大きすぎて作れない・送れない（1ファイル20MBまで）ときだけ、解像度を順に下げる
   黒系ボディは半透明を残さない（makePrint の hard。濃さもその中で色に入れるので、ここでは透かさない） */
/* おすすめシーンは、入稿データを作るときだけ高画質版（hd/・横4800px前後）に差し替える。読めないときは元の写真のまま。ストレンジと、映像から選んだシーンは対象外 */
async function hdScene(sc){const m=/^(curfew|stilldark|sandwitch)-([0-5])$/.exec(sc.key||'');if(!m)return sc;
  try{const f=`hd/${m[1]}-${+m[2]+1}.jpg`,im=await Promise.race([load(typeof STTA==='function'?STTA(f):'../'+f),new Promise((_,n)=>setTimeout(()=>n(new Error('timeout')),15000))]);
    const k=im.naturalWidth/sc.cv.width,q=sc.rect;if(!(k>1))return sc;return {...sc,cv:im,rect:{x:q.x*k,y:q.y*k,w:q.w*k,h:q.h*k}}}catch(e){return sc}}
async function printFile(sc){const cm=slot().w*CM;let b=null;sc=await hdScene(sc);
  for(const dpi of [300,250,200,150]){const w=Math.round(clamp(cm/2.54*dpi,200,4000));if(dpi>150&&w*w/ratio().r*1.15>16.5e6)continue;
    try{const hard=dark(),p0=makePrint(sc,w,hard),pp=document.createElement('canvas');pp.width=p0.width;pp.height=p0.height;const q=pp.getContext('2d');q.drawImage(p0,0,0);p0.width=p0.height=0;
      b=await blob(pp);pp.width=pp.height=0;if(b&&b.size<16e6)return await pngDpi(b,w/cm*2.54)}catch(e){}}
  if(!b)throw new Error('print');return b}
/* PNGに解像度（pHYs）を書き込む。画像ソフトで開いたとき、そのままプリントの実寸になる */
async function pngDpi(b,dpi){try{const u=new Uint8Array(await b.arrayBuffer());if(u[12]!==73||u[13]!==72)return b;
  const c=new Uint8Array(21),v=new DataView(c.buffer),m=Math.round(dpi/.0254);v.setUint32(0,9);c.set([112,72,89,115],4);v.setUint32(8,m);v.setUint32(12,m);c[16]=1;
  let r=-1;for(let i=4;i<17;i++){r^=c[i];for(let k=0;k<8;k++)r=r>>>1^(r&1?0xEDB88320:0)}v.setUint32(17,(r^-1)>>>0);
  return new Blob([u.subarray(0,33),c,u.subarray(33)],{type:'image/png'})}catch(e){return b}}
if(window.claude&&claude.use)claude.use('downloads').then(n=>{dls=n}).catch(()=>{});
const mockBg=()=>window.__mbg||(dark()?'#d6d4d0':'#2b2927');
async function mockBack(k){
  const sc=scenes[sel],c=document.createElement('canvas');c.width=W*k;c.height=H*k;const g=c.getContext('2d');
  g.fillStyle=mockBg();g.fillRect(0,0,W*k,H*k);g.drawImage(await load(backSrc()),0,0,W*k,H*k);
  const t=bslot(),b=makeBack(sc,t.w*k);if(b){if(BODY[P.color].light)g.globalCompositeOperation='multiply';g.drawImage(b,(t.cx-t.w/2)*k,t.top*k);g.globalCompositeOperation='source-over';g.globalAlpha=1}
  return c}
async function guideCanvas(side,k){
  const back=side==='back',sc=scenes[sel],c=document.createElement('canvas');c.width=W*k;c.height=H*k;const g=c.getContext('2d');
  g.fillStyle='#ffffff';g.fillRect(0,0,W*k,H*k);
  if(back){g.drawImage(await load(backSrc()),0,0,W*k,H*k);const t=bslot(),b0=makeBack(sc,t.w*k);if(b0){if(BODY[P.color].light)g.globalCompositeOperation='multiply';g.drawImage(b0,(t.cx-t.w/2)*k,t.top*k);g.globalCompositeOperation='source-over';g.globalAlpha=1}}
  else{g.drawImage(await load(bodySrc()),TOX*k,TOY*k,W*TS*k,H*TS*k);if(sc){const s=slot(),p0=makePrint(sc,s.w*TS*k);if(BODY[P.color].light)g.globalCompositeOperation='multiply';g.drawImage(p0,(TOX+(s.cx-s.w/2)*TS)*k,(TOY+s.top*TS)*k);g.globalCompositeOperation='source-over';g.globalAlpha=1}}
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
async function mockCanvas(k){
  const sc=scenes[sel],s=slot(),c=document.createElement('canvas');c.width=W*k;c.height=H*k;const g=c.getContext('2d');
  g.fillStyle=mockBg();g.fillRect(0,0,W*k,H*k);
  g.drawImage(await load(bodySrc()),TOX*k,TOY*k,W*TS*k,H*TS*k);
  if(sc){const p=makePrint(sc,s.w*TS*k);if(BODY[P.color].light)g.globalCompositeOperation='multiply';
    g.drawImage(p,(TOX+(s.cx-s.w/2)*TS)*k,(TOY+s.top*TS)*k);g.globalCompositeOperation='source-over';g.globalAlpha=1}
  return c;
}
/* ---------- 拡大表示 ---------- */
const ZL=[1,1.5,2,3,4];let zi=0;
function setZoom(i,cx=.5,cy=.5){const w=$('#zwrap'),im=$('#zimg');
  const ox=(w.scrollLeft+w.clientWidth*cx)/w.scrollWidth,oy=(w.scrollTop+w.clientHeight*cy)/w.scrollHeight;
  zi=clamp(i,0,ZL.length-1);im.style.width=Math.floor(Math.min(w.clientWidth,w.clientHeight)*ZL[zi])+'px';$('#zlv').textContent=Math.round(ZL[zi]*100)+'%';
  $('#zout').disabled=zi===0;$('#zin').disabled=zi===ZL.length-1;
  w.scrollLeft=ox*w.scrollWidth-w.clientWidth*cx;w.scrollTop=oy*w.scrollHeight-w.clientHeight*cy}
/* 虫眼鏡：アップルの商品ページのように、白い全画面に大きく表示。オモテ・ウラ・着用イメージを左右で切り替え
   （矢印・下の点・スワイプ・キーボードの←→）。×・Escで閉じる */
let QL=null;
function closeQL(){if(!QL)return;const q=QL;QL=null;q.classList.remove('on');document.documentElement.style.overflow='';setTimeout(()=>q.remove(),260)}
async function openZoom(){if(QL)return;await document.fonts.ready;
  const BG='#f5f5f7';window.__mbg=BG;let front,back;try{front=await mockCanvas(4);back=await mockBack(4)}finally{window.__mbg=null}
  const slides=[{k:'オモテ',src:front.toDataURL('image/jpeg',.92)},{k:'ウラ',src:back.toDataURL('image/jpeg',.92)}];
  try{const m=await modelImage();slides.push({k:'着用イメージ',src:m.toDataURL('image/jpeg',.92),wear:true})}catch(e){}
  const q=document.createElement('div');q.className='ql';q.setAttribute('role','dialog');q.setAttribute('aria-label','拡大表示');
  q.innerHTML=`<button class="qlx" aria-label="閉じる"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg></button>
   <div class="qltrack">${slides.map(s=>`<figure class="qlslide${s.wear?' wear':''}"><img alt="${s.k}" src="${s.src}"></figure>`).join('')}</div>
   <button class="qlnav prev" aria-label="前へ"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
   <button class="qlnav next" aria-label="次へ"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
   <div class="qlfoot"><span class="qlcap"></span><span class="qldots">${slides.map((s,i)=>`<button aria-label="${s.k}" data-i="${i}"></button>`).join('')}</span></div>`;
  document.body.append(q);QL=q;document.documentElement.style.overflow='hidden';
  const tr=q.querySelector('.qltrack'),n=slides.length;let i=VIEW==='back'?1:VIEW==='wear'?Math.min(2,n-1):0;
  const show=(j,anim=true)=>{i=(j+n)%n;tr.style.transition=anim?'transform .45s cubic-bezier(.25,.8,.25,1)':'none';tr.style.transform=`translateX(${-i*100}%)`;
    q.querySelectorAll('.qldots button').forEach((b,k)=>b.setAttribute('aria-current',k===i));q.querySelector('.qlcap').textContent=slides[i].k};
  show(i,false);requestAnimationFrame(()=>q.classList.add('on'));
  q.querySelector('.prev').onclick=()=>show(i-1);q.querySelector('.next').onclick=()=>show(i+1);
  q.querySelectorAll('.qldots button').forEach(b=>b.onclick=()=>show(+b.dataset.i));
  q.querySelector('.qlx').onclick=closeQL;
  /* スワイプ（スマホ・トラックパッドの横スクロール） */
  let sx=null,dx=0;tr.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;sx=e.clientX;dx=0;tr.style.transition='none'});
  tr.addEventListener('pointermove',e=>{if(sx==null)return;dx=e.clientX-sx;tr.style.transform=`translateX(calc(${-i*100}% + ${dx}px))`});
  const end=()=>{if(sx==null)return;sx=null;if(Math.abs(dx)>50)show(i+(dx<0?1:-1));else show(i)};tr.addEventListener('pointerup',end);tr.addEventListener('pointercancel',end);
  let wl=0;q.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)<Math.abs(e.deltaY))return;e.preventDefault();const now=Date.now();if(now-wl<500)return;if(Math.abs(e.deltaX)>20){wl=now;show(i+(e.deltaX>0?1:-1))}},{passive:false});
  q.querySelector('.qlx').focus()}
addEventListener('keydown',e=>{if(!QL)return;if(e.key==='Escape')closeQL();else if(e.key==='ArrowRight')QL.querySelector('.next').click();else if(e.key==='ArrowLeft')QL.querySelector('.prev').click()});
/* 拡大表示は使わない（ボタンも隠す）。openZoom は残しておく */
/* phones: "pull to expand" — hold the T-shirt box and pull down: the box grows with your finger and the shirt gets bigger.
   Let go after pulling far enough and it STAYS big (the controls below get shorter and scroll). Pull up (or tap the little bar) to make it small again. (2026-12-26) */
(()=>{const v=document.querySelector('.view'),st=$('#stage');if(!v||!st)return;
 const mq=matchMedia('(max-width:900px)');let s=null,big=false,base=null;
 v.insertAdjacentHTML('beforeend','<button type="button" class="vgrip" id="vgrip" aria-label="プレビューを大きくする"><i></i></button>');const grip=$('#vgrip');
 const ease='cubic-bezier(.2,.7,.2,1)';
 const W=(el,val)=>val?el.style.setProperty('width',val,'important'):el.style.removeProperty('width');
 const measure=()=>{const was=[v.style.height,st.style.width];v.style.height='';W(st,'');const pn=document.querySelector('.shell .panes'),b={h:v.offsetHeight,w:st.offsetWidth,p:pn?pn.offsetHeight:300};v.style.height=was[0];W(st,was[1]);return b};
 const bigSize=()=>{const b=base||measure(),H=Math.round(b.h+Math.max(60,Math.min(innerHeight*.3,b.p-96)));return {h:H,w:Math.round(Math.min(b.w*1.4,H*1.18))}};   /* 大きくしたときは元の1.4倍 */   /* 下の操作パネルは最低96px残す */
 const setSize=(h,w,anim)=>{v.style.transition=st.style.transition=anim?`height .34s ${ease}`:'none';if(anim)st.style.transition=`width .34s ${ease},margin .34s ${ease}`;v.style.height=h+'px';W(st,w+'px');const m=Math.min(0,(v.clientWidth-w)/2)+'px',mv=Math.min(0,(h-w)/2)+'px';st.style.marginLeft=st.style.marginRight=m;st.style.marginTop=st.style.marginBottom=mv};   /* 枠より広いときは左右に同じだけはみ出させて中央に */
 const sync=()=>{v.classList.toggle('big',big);grip.setAttribute('aria-label',big?'プレビューを小さくする':'プレビューを大きくする')};
 const expand=()=>{base=base||measure();const z=bigSize();big=true;sync();setSize(z.h,z.w,true)};
 const collapse=()=>{const b=base||measure();big=false;sync();setSize(b.h,b.w,true);setTimeout(()=>{if(!big){v.style.height=v.style.transition=st.style.transition=st.style.marginLeft=st.style.marginRight=st.style.marginTop=st.style.marginBottom='';W(st,'');base=null}},360)};
 let dragAt=0;grip.onclick=()=>{if(!mq.matches||Date.now()-dragAt<450)return;big?collapse():expand()};   /* 引っぱった直後のクリックは無視 */
 v.addEventListener('touchstart',e=>{s=null;if(!mq.matches||e.touches.length!==1)return;const g=e.target.closest('#vgrip');if(!g&&e.target.closest('#print,button,.sidesw,.hbtns'))return;const t=e.touches[0];
   if(!base)base=measure();s={x:t.clientX,y:t.clientY,on:false,d:0,g:!!g,h0:v.offsetHeight,w0:st.offsetWidth}},{passive:true});   /* 下のバーをつかんでも引っぱれる */
 v.addEventListener('touchmove',e=>{if(!s)return;const t=e.touches[0],dx=t.clientX-s.x,dy=t.clientY-s.y;
  if(!s.on){if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)){s=null;return}
    const th=s.g?2:6;if((!big&&dy>th&&dy>=Math.abs(dx))||(big&&dy<-th&&-dy>=Math.abs(dx)))s.on=true;else return}
  e.preventDefault();s.d=dy;const z=bigSize(),b=base;
  if(!big){const g=Math.max(0,dy),k=g<z.h-b.h?g:(z.h-b.h)+(g-(z.h-b.h))*.25;setSize(b.h+k,Math.min(z.w+20,b.w+k*(z.w-b.w)/(z.h-b.h)),false)}
  else{const g=Math.max(0,-dy);setSize(Math.max(b.h,z.h-g),Math.max(b.w,z.w-g*(z.w-b.w)/(z.h-b.h)),false)}},{passive:false});
 const end=()=>{if(!s)return;const o=s;s=null;if(!o.on)return;dragAt=Date.now();
  if(!big){o.d>48?expand():collapse()}else{-o.d>40?collapse():expand()}};
 v.addEventListener('touchend',end);v.addEventListener('touchcancel',end);
 addEventListener('resize',()=>{base=null;if(big){base=measure();const z=bigSize();setSize(z.h,z.w,false)}});
 mq.addEventListener&&mq.addEventListener('change',()=>{if(!mq.matches&&(big||v.style.height)){big=false;sync();v.style.height=v.style.transition=st.style.transition=st.style.marginLeft=st.style.marginRight=st.style.marginTop=st.style.marginBottom='';W(st,'');base=null}});
})();
$('#zin').onclick=()=>setZoom(zi+1);$('#zout').onclick=()=>setZoom(zi-1);
$('#zimg').addEventListener('dblclick',e=>{const w=$('#zwrap').getBoundingClientRect();setZoom(zi===0?2:0,(e.clientX-w.left)/w.width,(e.clientY-w.top)/w.height)});
$('#zclose').onclick=()=>$('#zdlg').close();
/* drag to pan when zoomed (mouse); touch scrolls natively */
{let d=null;const w=$('#zwrap');w.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||zi===0)return;d={x:e.clientX,y:e.clientY,l:w.scrollLeft,t:w.scrollTop};w.setPointerCapture(e.pointerId);w.style.cursor='grabbing'});
 w.addEventListener('pointermove',e=>{if(!d)return;w.scrollLeft=d.l-(e.clientX-d.x);w.scrollTop=d.t-(e.clientY-d.y)});
 const up=()=>{d=null;w.style.cursor=''};w.addEventListener('pointerup',up);w.addEventListener('pointercancel',up)}

$('#export').onclick=async()=>{
  const sc=scenes[sel];if(!sc)return;await document.fonts.ready;if(P.cr&&!CRKM.lv)await crkLoad();
  const c=await mockCanvas(2);
  out={mock:await blob(c),print:await printFile(sc)};
  if(P.back!=='none'){const mb=await mockBack(2);out.mockBack=await blob(mb);const bp=makeBack(sc,Math.round(P.backW/2.54*300));if(bp)out.backPrint=await blob(bp)}
  out.guide=await blob(await guideCanvas('front',2));if(P.back!=='none')out.guideBack=await blob(await guideCanvas('back',2));
  $('#outimg').src=c.toDataURL('image/png');
  if(P.back!=='none'){$('#outback').src=(await mockBack(2)).toDataURL('image/png')}$('#othf').src=$('#outimg').src;$('#othb').src=$('#outback').src;$('#othumbs').hidden=P.back==='none';showFace('front');
  $('#saveMsg').textContent='';$('#dl').hidden=false;
  $('#osum').innerHTML=sttRows().map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');qty=1;$('#qv').textContent=qty;setTot();
  $('#ordform').hidden=false;$('#orddone').hidden=true;$('#dlg').showModal();
};
/* inside Claude the downloads capability saves the file; on the demo site a plain link download does it */
const saveAs=async(b,name)=>{if(!b)return;if(!dls){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);$('#saveMsg').textContent='保存しました';return}try{await dls.save({filename:name,data:b});$('#saveMsg').textContent='保存しました'}
  catch(err){$('#saveMsg').textContent=err&&err.code==='declined'?'保存をキャンセルしました':'ここでは保存できません。画像を右クリック（長押し）で保存してください'}};
const base=()=>(scenes[sel]?.name||'photo-t').replace(/[\\/:*?"<>|]/g,'_');
$('#dl').onclick=()=>saveAs(out.mock,base()+'_photot.png');
/* 入稿用データ（背景透明）はお客さんに渡さない：保存ボタンと見本は置かない。古いテーマの画面に残っていても消す */
document.querySelectorAll('#dlp,#prinfo,#outprint').forEach(e=>(e.id==='outprint'&&e.closest('.pr')||e).remove());
$('#close').onclick=()=>$('#dlg').close();
function showFace(f){$('#outimg').parentNode.hidden=f!=='front';$('#outbackf').hidden=f!=='back';document.querySelectorAll('#othumbs [data-of]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.of===f))}
$('#othumbs').addEventListener('click',e=>{const b=e.target.closest('[data-of]');if(b)showFace(b.dataset.of)});
$('#qm').onclick=()=>{qty=Math.max(1,qty-1);$('#qv').textContent=qty;setTot()};
$('#qp').onclick=()=>{qty=Math.min(10,qty+1);$('#qv').textContent=qty;setTot()};
const sttCount=()=>fetch(((window.STT&&STT.root)||'/')+'cart.js',{headers:{Accept:'application/json'}}).then(r=>r.json()).then(c=>{const e=$('#sttcc');if(e)e.textContent=c.item_count||''}).catch(()=>{});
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
})()}
$('#doneclose').onclick=()=>$('#dlg').close();

/* ---------- 着用イメージ（WEAR）: the print laid onto the model photo ----------
   model/look35-*.jpg: one AI-generated model shot (1280×1280) in each body colour, pixel-aligned with each other
   (black / fade are recolours of the white shot; fadew is the white shot tinted). look35-mask.png is the shirt
   (alpha), so hair, arms and hands stay in front of the print.
   One 半袖T shot serves every item (ロンT / スウェット show it with a note). */
/* the same model, pose and framing in a 半袖T and in a ロンT (the ロンT shots are the 半袖T shot with the sleeves redrawn, so the
   collar and chest sit in the same place and WQ below serves both). スウェット has its own shots too (same model and pose, its own
   collar position in q): white and black after United Athle 5399-01, faded black after 5267-01, each made with that product's
   flat photo as the reference. A colour with no shot would fall back to the ロンT with a note. */
const WEARS={short:{white:STTA('model/look35-white.jpg'),black:STTA('model/look35-black.jpg'),fade:STTA('model/look35-fade.jpg'),fadew:STTA('model/look35-fadew.jpg'),mask:STTA('model/look35-mask.png'),q:{cx:664}},
  long:{white:STTA('model/look35-long-white.jpg'),black:STTA('model/look35-long-black.jpg'),fade:STTA('model/look35-long-fade.jpg'),fadew:STTA('model/look35-long-fadew.jpg'),mask:STTA('model/look35-long-mask.png'),q:{sk:-.015}},
  sweat:{white:STTA('model/look35-sweat-white.jpg'),black:STTA('model/look35-sweat-black.jpg'),fade:STTA('model/look35-sweat-fade.jpg'),mask:STTA('model/look35-sweat-mask.png'),q:{cx:655,sk:-.015,neckY:531,s:11.9}}};
/* スウェットの s（px/cm）は 11.9：写真のスウェットは実寸（S 身丈65・肩幅48）に対して半袖Tより約5%大きく描かれている
   （身丈 764px/65cm、肩の縫い目 542px/48cm を半袖Tの 759px/66cm、約505px/47cm と比べた値）。11.3 のままだとプリントが小さく見えた */
/* q.cx = centre line the print sits on. The collar centres measure 半袖T 677, ロンT 670, スウェット 668 (fit of the bottom curve of the
   neck opening); the print sits 13px (about 1.2cm) to the viewer's left of that on every item (7px read as still right, 19px as too far): right under the collar it read as
   off to the right against her face and the frame (2026-12-26) */
const wearKey=()=>P.item==='short'?'short':P.item==='sweat'&&WEARS.sweat[P.color]?'sweat':'long',wearSet=()=>WEARS[wearKey()];
/* where the shirt is in the shot, so that cm mean the same as on the real garment. The model wears an S:
   cx = centre line of the chest (sk: it leans a little toward the hem, with her hips), neckY = bottom edge of the
   collar rib (the same point the flat view measures 首元 from),
   s = px per cm, from the S chart: 肩幅 47cm is 498px seam to seam but drops over the shoulders (11.0–11.3),
       身丈 66cm is 753px from the shoulder point to the hem but runs out over the chest first (11.4–11.9),
       the neck opening is 237px across (11.3) → 11.3, good to about ±5%,
   R = how round the chest is (cm): the print wraps on a cylinder of that radius, so its sides narrow as they do on a body,
   bow = how much a level line dips in the middle, seen from a camera a little above the chest (cm). Kept small:
         at 1.6 the top edge of the print read as sagging. */
const WQ0={cx:657,sk:-.025,neckY:536,s:11.3,R:26,bow:.8},WQ={...WQ0},MQ={w:30,h:35,neck:7};
const mPt=(u,v)=>{const a=(u-MQ.w/2)/WQ.R,y=WQ.neckY+(MQ.neck+v)*WQ.s-WQ.bow*(1-Math.cos(a))*WQ.s;return [WQ.cx+WQ.sk*(y-WQ.neckY)+WQ.R*Math.sin(a)*WQ.s,y]};
/* what is shown in the preview box: from the forehead (the top of the head is cut) to the jeans below the hem, the model a touch right of centre */
const WCROP={y:140,h:1140,cx:656};
/* the cloth, read once from the white shot, at three scales (skin, hair and jeans next to the shirt are kept out):
   sh  = the broad light and shade of the body and the big folds,
   det = the creases and wrinkles themselves: each point against its own neighbourhood. A is how hard to press them
         into the print: chosen per photo so the deepest creases darken the print by about an eighth (more reads as a filter, not as cloth),
   dx,dy = which way the cloth slopes at wrinkle scale: the print is pulled along it, a px or two across a deep crease. */
const FOLD={};
async function foldMap(){
  const key=wearKey(),S=WEARS[key];if(FOLD[key])return FOLD[key];
  const [im,mk]=await Promise.all([load(S.white),load(S.mask)]),X=320,Y=430,w=720,h=810,n=w*h;
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});
  g.drawImage(im,-X,-Y);const d=g.getImageData(0,0,w,h).data;
  g.clearRect(0,0,w,h);g.drawImage(mk,-X,-Y,im.naturalWidth,im.naturalHeight);const md=g.getImageData(0,0,w,h).data;
  const L=new Float32Array(n),M=new Float32Array(n),LM=new Float32Array(n);let sum=0,cnt=0;
  for(let i=0,q=0;i<n;i++,q+=4){L[i]=d[q]*.3+d[q+1]*.59+d[q+2]*.11;M[i]=md[q+3]/255;LM[i]=L[i]*M[i];if(M[i]>.99){sum+=L[i];cnt++}}
  const ref=sum/(cnt||1);
  const blur=(a,r)=>{const t=new Float32Array(n),o=new Float32Array(n),k=1/(2*r+1);
    for(let y=0;y<h;y++){const b=y*w;let v=0;for(let x=-r;x<=r;x++)v+=a[b+clamp(x,0,w-1)];for(let x=0;x<w;x++){t[b+x]=v*k;v+=a[b+Math.min(w-1,x+r+1)]-a[b+Math.max(0,x-r)]}}
    for(let x=0;x<w;x++){let v=0;for(let y=-r;y<=r;y++)v+=t[clamp(y,0,h-1)*w+x];for(let y=0;y<h;y++){o[y*w+x]=v*k;v+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x]}}
    return o};
  /* the shirt's own average at a given scale (r, twice), ignoring what is not shirt */
  const scale=r=>{const a=blur(blur(LM,r),r),m=blur(blur(M,r),r),o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=m[i]>.05?a[i]/m[i]:ref;return [o,m]};
  const [fine]=scale(1),[slope,inm]=scale(3),[broad]=scale(11);
  const pct=(a,c,q)=>c?a.subarray(0,c).slice().sort()[Math.floor((c-1)*q)]:0;
  const sh=new Float32Array(n).fill(1),det=new Float32Array(n).fill(1),dx=new Float32Array(n),dy=new Float32Array(n),tmp=new Float32Array(n),tm2=new Float32Array(n);let c=0;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(M[i]<=0)continue;
    const e=clamp((inm[i]-.9)/.1,0,1);
    sh[i]=clamp(broad[i]/ref,.5,1.15);det[i]=1+(clamp(fine[i]/broad[i],.5,1.3)-1)*e;
    dx[i]=(slope[i+1]-slope[i-1])*e;dy[i]=(slope[i+w]-slope[i-w])*e;
    if(e===1){tmp[c]=det[i];tm2[c]=Math.hypot(dx[i],dy[i]);c++}}
  const lo=pct(tmp,c,.02),A=lo>0&&lo<1?clamp(Math.log(.88)/Math.log(lo),1.2,4.5):1.2;
  const k=1.1/(pct(tm2,c,.97)||1); /* kept gentle: a strong slope moves the print about 1px, the deepest crease 2; flat cloth not at all */
  for(let i=0;i<n;i++){dx[i]=clamp(dx[i]*k,-2,2);dy[i]=clamp(dy[i]*k,-2,2)}
  return FOLD[key]={X,Y,w,h,sh,det,A,dx,dy};
}
async function modelImage(){
  const sc=scenes[sel],light=!!BODY[P.color].light;
  const S=wearSet();Object.assign(WQ,WQ0,S.q||{});
  const [base,mask,F]=await Promise.all([load(S[P.color]||S[light?'white':'black']),load(S.mask),foldMap()]);
  const c=document.createElement('canvas');c.width=base.naturalWidth;c.height=base.naturalHeight;const g=c.getContext('2d');
  g.drawImage(base,0,0);
  if(!sc)return c;
  const s=slot(),wc=s.w*CM,p2=makePrint(sc,clamp(wc*WQ.s*2,300,1400)),hc=wc*p2.height/p2.width,u0=MQ.w/2-wc/2,v0=P.neck-MQ.neck;
  /* the print at the size it has in the photo (drawn at twice that first, so it comes down smoothly) */
  const PW=Math.max(2,Math.round(wc*WQ.s)),PH=Math.max(2,Math.round(hc*WQ.s)),pc=document.createElement('canvas');pc.width=PW;pc.height=PH;
  const pg=pc.getContext('2d',{willReadFrequently:true});pg.imageSmoothingQuality='high';pg.drawImage(p2,0,0,PW,PH);const a=pg.getImageData(0,0,PW,PH).data;
  /* 1. wrap it round the chest and make it part of the cloth, point by point: where on the print each point of the
        shirt looks (round the cylinder, then a little along the folds), the cloth's own light and shade on top
        (folds, creases, weave), and no pure black, the way ink sits in cotton */
  const lay=document.createElement('canvas');lay.width=F.w;lay.height=F.h;const lg=lay.getContext('2d',{willReadFrequently:true});
  const cs=[mPt(u0,v0),mPt(u0+wc,v0),mPt(u0,v0+hc),mPt(u0+wc,v0+hc),mPt(MQ.w/2,v0),mPt(MQ.w/2,v0+hc)];
  const x0=clamp(Math.floor(Math.min(...cs.map(q=>q[0]))-F.X-6),1,F.w-2),x1=clamp(Math.ceil(Math.max(...cs.map(q=>q[0]))-F.X+6),1,F.w-2),
        y0=clamp(Math.floor(Math.min(...cs.map(q=>q[1]))-F.Y-6),1,F.h-2),y1=clamp(Math.ceil(Math.max(...cs.map(q=>q[1]))-F.Y+6),1,F.h-2);
  if(x1>x0&&y1>y0){
    const bw=x1-x0,bh=y1-y0,o=new Uint8ClampedArray(bw*bh*4),Rs=WQ.R*WQ.s,kx=PW/wc,ky=PH/hc;
    const LIFT=light?9:14,K=1-LIFT/255;
    const at=(x,y)=>x<0||y<0||x>=PW||y>=PH?-1:(y*PW+x)*4;
    for(let y=0;y<bh;y++){const Y=y+y0+F.Y-WQ.neckY,xc=WQ.cx+WQ.sk*Y;for(let x=0;x<bw;x++){
      const fi=(y+y0)*F.w+x+x0,t=(x+x0+F.X-xc)/Rs;if(t<=-.97||t>=.97)continue;
      const an=Math.asin(t),u=MQ.w/2+an*WQ.R,v=Y/WQ.s+WQ.bow*(1-Math.cos(an))-MQ.neck;
      const fx=(u-u0)*kx-.5+F.dx[fi],fy=(v-v0)*ky-.5+F.dy[fi],xi=Math.floor(fx),yi=Math.floor(fy);
      if(xi<-1||yi<-1||xi>=PW||yi>=PH)continue;
      const tx=fx-xi,ty=fy-yi,p0=at(xi,yi),p1=at(xi+1,yi),p4=at(xi,yi+1),p3=at(xi+1,yi+1);
      const w0=p0<0?0:(1-tx)*(1-ty)*a[p0+3],w1=p1<0?0:tx*(1-ty)*a[p1+3],w2=p4<0?0:(1-tx)*ty*a[p4+3],w3=p3<0?0:tx*ty*a[p3+3],ws=w0+w1+w2+w3;
      if(ws<1)continue;
      const q=(y*bw+x)*4;
      for(let k=0;k<3;k++)o[q+k]=LIFT+((p0<0?0:a[p0+k]*w0)+(p1<0?0:a[p1+k]*w1)+(p4<0?0:a[p4+k]*w2)+(p3<0?0:a[p3+k]*w3))*K/ws;
      o[q+3]=ws;
    }}
    lg.putImageData(new ImageData(o,bw,bh),x0,y0);
    /* 2. no sharper than the photo it sits in: mix in a softened copy (also takes the hard edge off the print) */
    const sf=document.createElement('canvas');sf.width=Math.ceil(F.w/2);sf.height=Math.ceil(F.h/2);const sg=sf.getContext('2d');
    sg.imageSmoothingQuality='high';sg.drawImage(lay,0,0,sf.width,sf.height);
    lg.globalAlpha=.25;lg.imageSmoothingQuality='high';lg.drawImage(sf,0,0,F.w,F.h);lg.globalAlpha=1;
    /* 2b. then the cloth's light on top, at full sharpness, so every crease reads in the ink: the broad shade, and the
           wrinkles pressed in harder than they show on the bare cloth (on light bodies the multiply further down
           already lays the photo's own shade over the print once, so less is added here) */
    const GS=light?.5:1.4,GD=light?Math.max(0,F.A-1):F.A,id=lg.getImageData(x0,y0,bw,bh),pd=id.data;
    for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const q=(y*bw+x)*4;if(!pd[q+3])continue;
      const fi=(y+y0)*F.w+x+x0,f=Math.min(1.22,Math.pow(F.sh[fi],GS)*Math.pow(F.det[fi],GD));
      pd[q]*=f;pd[q+1]*=f;pd[q+2]*=f}
    lg.putImageData(id,x0,y0);
  }
  /* 3. only on the shirt: hair, arms and hands stay in front */
  lg.globalCompositeOperation='destination-in';lg.drawImage(mask,-F.X,-F.Y,c.width,c.height);
  if(light)g.globalCompositeOperation='multiply';g.drawImage(lay,F.X,F.Y);
  g.globalCompositeOperation='source-over';g.globalAlpha=1;return c;
}
function wearNote(){return '※あくまでイメージです。実際の仕上がりとは異なる場合があります。'+(P.item==='sweat'&&wearKey()!=='sweat'?'着用イメージはロンTで表示しています。':'')}
/* redraw the wearing view a moment after the last change (sliders fire many times a second) */
function wearSoon(){clearTimeout(wearSoon.t);wearSoon.t=setTimeout(drawWear,60)}
async function drawWear(){
  const q=drawWear.q=(drawWear.q||0)+1;let c;try{c=await modelImage()}catch(e){return}
  if(q!==drawWear.q||VIEW!=='wear')return;
  /* the photo fills the whole preview box, whatever its shape, head to hem; where the box is wider than the photo,
     the plain backdrop is continued outward from the photo's edge columns */
  const cv=$('#wear'),vw=cv.parentElement,H=WCROP.h,W=Math.round(H*clamp((vw.clientWidth||1)/(vw.clientHeight||1),.6,2.4)),sx=Math.round(WCROP.cx-W/2);
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}const g=cv.getContext('2d');
  if(sx<0)g.drawImage(c,0,WCROP.y,1,H,0,0,1-sx,H);
  if(sx+W>c.width)g.drawImage(c,c.width-1,WCROP.y,1,H,c.width-sx-1,0,sx+W-c.width+1,H);
  g.drawImage(c,0,WCROP.y,c.width,H,-sx,0,c.width,H);
}
if(window.ResizeObserver)new ResizeObserver(()=>{if(VIEW==='wear')wearSoon()}).observe(document.querySelector('.view'));
async function openWear(){if($('#mdlg').open)return;const c=await modelImage();$('#mimg').src=c.toDataURL('image/jpeg',.92);$('#mnote').textContent=wearNote();$('#mdlg').showModal()}
$('#imgbtn').onclick=()=>{VIEW=VIEW==='wear'?'front':'wear';render()};
$('#mclose').onclick=()=>$('#mdlg').close();
$('#mdlg').addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close()});

/* ---------- step-by-step ---------- */
let stepI=0;const NSTEP=5;
function go(i){stepI=clamp(i,0,NSTEP-1);if(stepI<4&&VIEW==='back'){VIEW='front';render()}
  document.querySelectorAll('.pane').forEach(p=>p.classList.toggle('on',+p.dataset.p===stepI));
  document.querySelectorAll('#stepnav [data-go]').forEach(b=>{const k=+b.dataset.go;b.classList.toggle('done',k<stepI);if(k===stepI)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
  /* 操作ヒント（指で動かす・2本指で拡大）は不要とのことで出さない（2026-12-24） */
  if(window.sttIn)try{const R=JSON.parse(localStorage.getItem('stt-scene'));if(R&&R.step!==stepI){R.step=stepI;localStorage.setItem('stt-scene',JSON.stringify(R))}}catch(_){}
  $('#prev').textContent='戻る';$('#prev').disabled=stepI===0&&!window.fvBack;$('#next').textContent=stepI<NSTEP-1?'次へ':'確認する';$('.panes').scrollTop=0}
$('#stepnav').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(+b.dataset.go)});
$('#prev').onclick=()=>{if(stepI===0){if(window.fvBack)window.fvBack()}else go(stepI-1)};
$('#next').onclick=()=>{if(stepI<NSTEP-1)go(stepI+1);else $('#export').click()};
go(0);

/* ---------- background trailer ---------- */
const bgv=$('#pagebg');let bgOn=!matchMedia('(prefers-reduced-motion: reduce)').matches;
/* 背景は作品ごとに専用の動画（bg）があればそちらを使う。なければ予告編 */
function setBg(){const w=work();if(!w||!w.v)return;const k=w.bg||w.v,src=cache[k]||k;if(bgv.dataset.v!==k){bgv.dataset.v=k;bgv.style.objectPosition='';bgv.src=src}
  if(bgOn)bgv.play().catch(()=>{});else bgv.pause();}
addScene(sample(),null,'サンプル',true);setBg();
/* 画像・動画・Tシャツのプレビューは右クリック（保存メニュー）とドラッグで持ち出せないようにする。
   スクリーンショットまでは止められないので、あくまで「気軽に保存できない」ための対策 */
{const media=e=>e.target.closest&&e.target.closest('img,canvas,video,.view,.stage,.fv,.player,.wk,#picks');
 document.addEventListener('contextmenu',e=>{if(media(e))e.preventDefault()},{capture:true});
 document.addEventListener('dragstart',e=>{if(media(e))e.preventDefault()},{capture:true});
 document.querySelectorAll('video').forEach(v=>{v.setAttribute('controlslist','nodownload noremoteplayback');v.disablePictureInPicture=true})}
/* ---------- first view: an endless wall of player cards seen through a fisheye lens (WebGL) ---------- */
{const fv=$('#fv'),stage=$('#fvstage'),cv=$('#fvgl');
 /* every recommended still + extra frames pulled from each trailer */
 const FVT={"curfew": [2.65, 10.4, 14.4, 15.15, 18.9, 24.4], "sandwitch": [0.65, 3.65, 10.65, 14.4, 17.4, 18.15, 19.15, 20.65, 22.15], "dishpit": [0.9, 1.65, 5.4, 9.65, 10.4, 11.65, 13.4, 14.9, 29.4], "stilldark": [0.65, 2.65, 8.15, 9.65, 10.4, 12.65, 13.4, 14.4, 16.4, 17.15], "strange": [8.4, 11.9, 13.65, 16.15, 17.4, 18.4, 19.4, 20.4]};
 const pool=[...WORKS.flatMap(w=>w.picks.map((t,i)=>({w,t,pick:i,src:STTA(`picks/${w.id}-${i+1}.jpg`)}))),
   ...WORKS.flatMap(w=>(w.pickOnly?[]:(FVT[w.id]||[])).map((t,i)=>({w,t,pick:-1,src:STTA(`fvpics/${w.id}-${i}.jpg`)})))];
 let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 /* ---- card sprites in one atlas ---- */
 const SW=384,SH=516,AC=10,AR=Math.ceil(pool.length/AC);
 const atlas=document.createElement('canvas');atlas.width=SW*AC;atlas.height=SH*AR;const ag=atlas.getContext('2d');
 const rr=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
 const fmt=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
 function sprite(i,img){const it=pool[i],x=(i%AC)*SW,y=Math.floor(i/AC)*SH,g=ag;
   g.save();g.translate(x,y);g.clearRect(0,0,SW,SH);
   let tint=[40,36,46];
   if(img){const t=document.createElement('canvas');t.width=t.height=6;const tg=t.getContext('2d');tg.drawImage(img,0,0,6,6);const d=tg.getImageData(0,0,6,6).data;let r=0,gg=0,b=0;for(let k=0;k<d.length;k+=4){r+=d[k];gg+=d[k+1];b+=d[k+2]}const n=d.length/4;tint=[r/n*.42+16,gg/n*.42+14,b/n*.42+20]}
   const gr=g.createLinearGradient(0,0,0,SH);gr.addColorStop(0,`rgb(${tint.map(v=>Math.round(v*1.25)).join()})`);gr.addColorStop(1,`rgb(${tint.map(v=>Math.round(v*.8)).join()})`);
   rr(g,4,4,SW-8,SH-8,30);g.fillStyle=gr;g.fill();g.lineWidth=2;g.strokeStyle='rgba(255,255,255,.12)';g.stroke();
   const ix=24,iy=24,iw=SW-48,ih=Math.round(iw*.82);
   g.save();rr(g,ix,iy,iw,ih,16);g.clip();
   if(img){const r=img.width/img.height,R=iw/ih;let sw=img.width,sh=img.height;if(r>R)sw=sh*R;else sh=sw/R;g.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,ix,iy,iw,ih)}else{g.fillStyle='rgba(255,255,255,.06)';g.fillRect(ix,iy,iw,ih)}
   g.restore();
   g.textBaseline='alphabetic';g.fillStyle='rgba(255,255,255,.78)';g.font='600 18px Inter,"Noto Sans JP",sans-serif';
   const EN=document.documentElement.lang==='en',T0=EN?(it.w.o||it.w.t):it.w.t;let ttl=T0;while(g.measureText(ttl).width>iw&&ttl.length>2)ttl=ttl.slice(0,-1);if(ttl!==T0)ttl+='…';g.fillText(ttl,ix+2,iy+ih+40);
   g.fillStyle='rgba(255,255,255,.55)';g.font='500 16px Inter,"Noto Sans JP",sans-serif';
   {const full=EN?'SAMANSA':(it.w.o||'SAMANSA');let sub=full;while(g.measureText(sub+(sub===full?'':'…')).width>iw-4&&sub.length>3)sub=sub.slice(0,-1);g.fillText(sub===full?sub:sub.trimEnd()+'…',ix+2,iy+ih+64)}
   const by=iy+ih+96,pr=.15+((i*37)%70)/100;g.fillStyle='rgba(255,255,255,.22)';rr(g,ix+2,by,iw-4,6,3);g.fill();g.fillStyle='rgba(255,255,255,.9)';rr(g,ix+2,by,(iw-4)*pr,6,3);g.fill();
   const tt=it.t==null?40+i*7%120:it.t,tot=tt/pr;g.fillStyle='rgba(255,255,255,.5)';g.font='500 16px Inter,sans-serif';g.fillText(fmt(tt),ix+2,by+30);g.textAlign='right';g.fillText('-'+fmt(tot-tt),ix+iw-2,by+30);g.textAlign='left';
   const cy=SH-46,cx=SW/2;g.fillStyle='rgba(255,255,255,.6)';
   const tri=(x0,dir,sz)=>{g.beginPath();g.moveTo(x0,cy-sz);g.lineTo(x0+dir*sz*1.5,cy);g.lineTo(x0,cy+sz);g.closePath();g.fill()};
   tri(cx-14,1,17);tri(cx-78,-1,11);tri(cx-62,-1,11);tri(cx+62,1,11);tri(cx+78,1,11);
   g.restore();dirty=true}
 let dirty=true;pool.forEach((_,i)=>sprite(i,null));
 const imgs=pool.map((it,i)=>{const im=new Image();im.decoding='async';im.onload=()=>sprite(i,im);im.src=it.src;return im});
 window.fvRelabel=()=>{pool.forEach((_,i)=>sprite(i,imgs[i]&&imgs[i].complete&&imgs[i].naturalWidth?imgs[i]:null))};
 /* ---- endless masonry tile: columns of different widths, each wrapping exactly at TH ---- */
 /* the tile is larger than what the lens can show, so a card never meets its own copy on screen */
 const TH=2600,G=9,ASP=SH/SW,cols=[];let TW=0;
  /* 列ごとに1列の枚数を変えて、カードの大きさにばらつきを出す（枚数が少ない列ほど大きい） */
 {const ns=[];let tot=0,prev=0;while(tot<4200){let n;do{n=[8,8,9,10,10,11,12][Math.floor(rnd()*7)]}while(n===prev);prev=n;ns.push(n);tot+=(TH/n-G)/ASP+G}
  ns.forEach((n,i)=>{const bh=TH/n-G,w=bh/ASP;cols.push({n,bh,w,x:TW,off:rnd()*TH,sp:(i%2?1:-1)*(10+rnd()*22),y:0});TW+=w+G})
  /* 最初の画面のバランス：開いたときに中央へ来る列を軸に、左右の列の大きさを鏡写しにする（大きい列が片側に寄らない）。
     中央の列がいちばん大きく（1列8枚）、外へ行くほど小さめ。その外側は元のばらつきのまま。隣どうしが同じ大きさにならない並び */
  const m=Math.floor(cols.length/2),SYM=[8,10,9,11,10,12,11];
  SYM.forEach((n,d)=>{for(const ci of d?[m-d,m+d]:[m])if(cols[ci])cols[ci].n=n});
  for(const ci of [m-SYM.length,m+SYM.length]){const c=cols[ci],nb=cols[ci<m?ci-1:ci+1];if(c)while(c.n===SYM[SYM.length-1]||(nb&&c.n===nb.n))c.n=[8,9,10,11,12][Math.floor(rnd()*5)]}
  TW=0;for(const c of cols){c.bh=TH/c.n-G;c.w=c.bh/ASP;c.x=TW;TW+=c.w+G}}
 const cards=[];
 /* the column under the opening view shows リッチーとの1日 and もう一度ここで only, alternating */
 const mid=Math.floor(cols.length/2);
 const featA=pool.map((p,i)=>p.w.id==='curfew'?i:-1).filter(i=>i>=0).sort(()=>rnd()-.5),featB=pool.map((p,i)=>p.w.id==='sandwitch'?i:-1).filter(i=>i>=0).sort(()=>rnd()-.5);
 cols.forEach((c,ci)=>{for(let k=0;k<c.n;k++)cards.push({x:c.x,y:c.off+k*(c.bh+G),w:c.w,h:c.bh,sp:-1,col:ci})});
 /* spread the scenes out: columns slide past each other, so the same scene must not sit in a nearby column at all,
    and within one column its copies stay half a tile apart. Least-used scenes go first. */
 const used=new Array(pool.length).fill(0),placed=pool.map(()=>[]);
 const colDist=(a,b)=>{const d=Math.abs(cols[a].x-cols[b].x);return Math.min(d,TW-d)};
 const clash=(i,c)=>{let worst=0;for(const q of placed[i]){if(q.col===c.col){const d=Math.abs(q.y-c.y),dy=Math.min(d,TH-d);if(dy<TH/2)worst=Math.max(worst,3-dy/TH)}else{const dx=colDist(q.col,c.col);if(dx<900)worst=Math.max(worst,2-dx/900)}}return worst};
 const place=(c,i)=>{c.sp=i;used[i]++;placed[i].push(c)};
 const pick=(c,cands)=>{let best=-1,bs=1e9;for(const i of cands.slice().sort(()=>rnd()-.5)){const sc=clash(i,c)*100+used[i];if(sc<bs){bs=sc;best=i}}return best};
 cards.filter(c=>c.col===mid).forEach((c,k)=>place(c,pick(c,k%2?featB:featA)));
 const all=pool.map((_,i)=>i),order=cols.map((_,ci)=>ci).sort((a,b)=>colDist(a,mid)-colDist(b,mid));
 for(const ci of order){if(ci===mid)continue;for(const c of cards)if(c.col===ci)place(c,pick(c,all))}
 const cy_=c=>(((c.y+cols[c.col].y)%TH)+TH)%TH;
 /* ---- view / lens ---- */
 const S=.42;let W=0,H=0,Rn=1,z=.6,dpr=1;
 /* 球に貼った壁を正面から見る：中央は等倍、外へ行くほど縮み、画面の四隅は球の外（暗い背景）。Rs＝球の半径（px） */
 let Rs=700;
 const toScr=(dx,dy)=>{const d=Math.hypot(dx,dy);if(d<1e-6)return [dx,dy,0];const th=Math.min(d/Rs,Math.PI/2),r=Rs*Math.sin(th);return [dx*r/d,dy*r/d,r/Rs]};   /* wall offset (px) → screen (px) */
 const toWall=(sx,sy)=>{const r=Math.min(Math.hypot(sx,sy),Rs*.9999);if(r<1e-6)return [sx,sy];const d=Rs*Math.asin(r/Rs);return [sx*d/r,sy*d/r]};
 let cam={x:cols[mid].x+cols[mid].w/2,y:300},vel={x:0,y:0};const DRIFT={x:0,y:0};
 /* ---- WebGL ---- */
 const gl=cv.getContext('webgl2',{antialias:true,premultipliedAlpha:true})||cv.getContext('webgl',{antialias:true});
 let prog,buf,tex,aPos,aUv,aR,isGL2=false;
 if(gl){isGL2=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext;
   const sh=(t,src)=>{const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);return o};
   prog=gl.createProgram();
   gl.attachShader(prog,sh(gl.VERTEX_SHADER,'attribute vec2 p;attribute vec2 u;attribute float r;varying vec2 vu;varying float vr;void main(){vu=u;vr=r;gl_Position=vec4(p,0.,1.);}'));
   gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D t;varying vec2 vu;varying float vr;void main(){vec4 c=texture2D(t,vu);float d=1.-.78*smoothstep(.3,1.,vr);gl_FragColor=vec4(c.rgb*d,c.a);}'));
   gl.linkProgram(prog);gl.useProgram(prog);aPos=gl.getAttribLocation(prog,'p');aUv=gl.getAttribLocation(prog,'u');aR=gl.getAttribLocation(prog,'r');
   buf=gl.createBuffer();tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,isGL2?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)}
 const g2=gl?null:cv.getContext('2d');
 function size(){dpr=Math.min(devicePixelRatio||1,2);W=stage.clientWidth;H=stage.clientHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
   Rn=Math.hypot(W,H)/2;Rs=Rn*.9;z=clamp(W/1440*.88,.66,1.155);if(gl)gl.viewport(0,0,cv.width,cv.height)}
 size();addEventListener('resize',size);
 const G_=7;let verts=new Float32Array(0);
 function frame(){
   if(gl&&dirty){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);if(isGL2)gl.generateMipmap(gl.TEXTURE_2D);dirty=false}
   const ze=z*zf,turning=ang!==0||zf!==1,hw=turning?Math.hypot(W,H)/2/ze:W/2/ze,hh=turning?hw:H/2/ze,out=[],ca=Math.cos(ang),sa=Math.sin(ang);
   const vis=Rs*Math.PI/2/ze,x0=cam.x-vis,x1=cam.x+vis,y0=cam.y-vis,y1=cam.y+vis;
   for(let tx=Math.floor(x0/TW)*TW;tx<x1;tx+=TW)for(let ty=Math.floor((y0-TH)/TH)*TH;ty<y1;ty+=TH)
     for(const c of cards){const cx=c.x+tx,cy=cy_(c)+ty;if(cx+c.w<x0||cx>x1||cy+c.h<y0||cy>y1)continue;out.push([cx,cy,c])}
   if(gl){const need=out.length*G_*G_*6*5;if(verts.length<need)verts=new Float32Array(need*1.5);let n=0;
     const P=(wx,wy)=>{const dx=(wx-cam.x)*ze,dy=(wy-cam.y)*ze,[sx,sy,rr]=toScr(dx*ca-dy*sa,dx*sa+dy*ca);return [sx/(W/2),-sy/(H/2),rr]};
     for(const [cx,cy,c] of out){const u0=(c.sp%AC)*SW/atlas.width,v0=Math.floor(c.sp/AC)*SH/atlas.height,du=SW/atlas.width,dv=SH/atlas.height;
       const grid=[];for(let j=0;j<=G_;j++)for(let i=0;i<=G_;i++){const q=P(cx+c.w*i/G_,cy+c.h*j/G_);grid.push([q[0],q[1],u0+du*i/G_,v0+dv*j/G_,q[2]])}
       for(let j=0;j<G_;j++)for(let i=0;i<G_;i++){const a=grid[j*(G_+1)+i],b=grid[j*(G_+1)+i+1],d=grid[(j+1)*(G_+1)+i],e=grid[(j+1)*(G_+1)+i+1];
         for(const v of [a,b,d,b,e,d]){verts[n++]=v[0];verts[n++]=v[1];verts[n++]=v[2];verts[n++]=v[3];verts[n++]=v[4]}}}
     gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,verts.subarray(0,n),gl.DYNAMIC_DRAW);
     gl.enableVertexAttribArray(aPos);gl.vertexAttribPointer(aPos,2,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(aUv);gl.vertexAttribPointer(aUv,2,gl.FLOAT,false,20,8);gl.enableVertexAttribArray(aR);gl.vertexAttribPointer(aR,1,gl.FLOAT,false,20,16);
     gl.drawArrays(gl.TRIANGLES,0,n/5)}
   else{g2.setTransform(dpr,0,0,dpr,0,0);g2.clearRect(0,0,W,H);
     for(const [cx,cy,c] of out){g2.drawImage(atlas,(c.sp%AC)*SW,Math.floor(c.sp/AC)*SH,SW,SH,W/2+(cx-cam.x)*ze*1.4,H/2+(cy-cam.y)*ze*1.4,c.w*ze*1.4,c.h*ze*1.4)}}}
 /* ---- opening: cards start big and pull back to their resting size, while the columns race up and down and coast to their normal pace ---- */
 const INTRO=2800;let t0=null,ang=0,zf=1,boost=1,loaded=0;
 imgs.forEach(im=>{if(im.complete)loaded++;else im.addEventListener('load',()=>loaded++,{once:true})});
 const intro=now=>{if(still){zf=1;boost=1;cv.style.opacity=1;return}
   /* behind the password screen the wall waits, so the opening plays right after the password is entered */
   if(document.documentElement.classList.contains('locked')){t0=null;zf=2.6;boost=0;cv.style.opacity=0;return}
   if(t0===null){if(loaded<pool.length*.6&&now<1800){zf=2.6;boost=0;cv.style.opacity=0;return}t0=now}
   const p=Math.min(1,(now-t0)/INTRO),e=1-Math.pow(1-p,3);
   zf=2.6-1.6*e;boost=1+60*Math.pow(1-p,2.2);cv.style.opacity=Math.min(1,p*5);
   /* after the opening, every 10s the columns surge again like the opening (no zoom): a quick rise, then a long coast down */
   if(p>=1){const T=10000,D=2600,q=(now-t0-INTRO)%T;if(q<D&&!drag&&!document.hidden){const r=q/D,env=r<.12?Math.sin(r/.12*Math.PI/2):Math.pow(1-(r-.12)/.88,2.2);boost=1+45*env}else boost=1}};
 /* ---- motion: slow diagonal drift, drag with inertia, wheel ---- */
 let drag=null,moved=0,last=performance.now(),raf=0;const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const loop=now=>{const dt=Math.min(.05,(now-last)/1000);last=now;
   if(!drag){vel.x*=.94;vel.y*=.94;cam.x+=vel.x*dt;cam.y+=vel.y*dt}
   let surge=1,sp=-1;if(spin){const p=sp=Math.min(1,(now-spin.t0)/SPIN_MS);surge=1+60*Math.sin(Math.min(1,p/.3)*Math.PI/2);vel={x:0,y:0};
     if(!spin.went&&p>=SPIN_GO){spin.went=1;spin.fn()}if(p>=1)spin=null}
   if(!still)for(const c of cols)c.y+=c.sp*dt*Math.max(boost,surge);   /* every column scrolls on its own, alternating up and down */
   intro(now);if(sp>=0)zf=1+1.6*Math.pow(sp,1.8);   /* 起動時の逆：引いた壁がぐっと寄っていく */
   frame();raf=fv.hidden?0:requestAnimationFrame(loop)};
 /* 「はじめる」：オープニングのように列が一気に上下へ走ってから、そのままスタジオへ（走っている途中で薄れていく） */
 const SPIN_MS=1200,SPIN_GO=.42;let spin=null;
 const spinThen=fn=>{if(still||spin||fv.hidden){if(!spin)fn();return}drag=null;fv.classList.add('spin');spin={t0:performance.now(),fn,went:0};
   if(!raf){last=performance.now();raf=requestAnimationFrame(loop)}};
 const K=()=>z;
 stage.addEventListener('pointerdown',e=>{if(spin)return;drag={x:e.clientX,y:e.clientY,t:performance.now()};moved=0;stage.setPointerCapture(e.pointerId)});
 stage.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,t=performance.now(),dt=Math.max(1,t-drag.t)/1000;
   moved+=Math.abs(dx)+Math.abs(dy);cam.x-=dx/K();cam.y-=dy/K();vel={x:-dx/K()/dt,y:-dy/K()/dt};drag={x:e.clientX,y:e.clientY,t}});
 stage.addEventListener('pointerup',e=>{const was=drag;drag=null;if(!was||moved>6)return;
   const r=stage.getBoundingClientRect(),[qx,qy]=toWall(e.clientX-r.left-W/2,e.clientY-r.top-H/2);
   const ca=Math.cos(-ang),sa=Math.sin(-ang),ux=qx*ca-qy*sa,uy=qx*sa+qy*ca,wx=cam.x+ux/(z*zf),wy=cam.y+uy/(z*zf),mx=((wx%TW)+TW)%TW,my=((wy%TH)+TH)%TH;
   const hit=cards.find(c=>mx>=c.x&&mx<=c.x+c.w&&[my,my+TH,my-TH].some(y=>y>=cy_(c)&&y<=cy_(c)+c.h));
   if(hit)startItem(pool[hit.sp])});
 stage.addEventListener('pointercancel',()=>{drag=null});
 stage.addEventListener('wheel',e=>{e.preventDefault();cam.x+=e.deltaX/K();cam.y+=e.deltaY/K()},{passive:false});
 fv.style.setProperty('--ph','0px');
 document.body.classList.add('fvon');raf=requestAnimationFrame(loop);
 /* entering the studio adds one history entry, so the browser's back button returns to the top screen */
 const enter=()=>{window.sttIn=1;if(!(history.state&&history.state.studio))history.pushState({studio:1},'');hideLook();document.body.classList.remove('fvon');fv.classList.add('out');setTimeout(()=>{fv.hidden=true},800)};
 function startItem(it){const wid=it.w.id;if(it.pick>=0)return startWith(wid,it.pick);
   const w=it.w,t=it.t;if(P.work!==wid){P.work=wid;setBg()}P.mode='pick';
   grabAt(w,t).then(c=>{if(c)addScene(c,t,w.t,false,`fv-${wid}-${t}`);else loadPick(0);render()});enter();go(1)}
 async function grabAt(w,t){try{const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';
   if(!cache[w.v]){const b=await (await fetch(w.v)).blob();cache[w.v]=URL.createObjectURL(b)}v.src=cache[w.v];
   await once(v,'loadeddata');v.currentTime=t;await once(v,'seeked');const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);return c}catch(e){return null}}
 function startWith(wid,i){if(P.work!==wid){P.work=wid;setBg()}P.mode='pick';loadPick(i);render();enter();go(1)}
 /* ---- 作品をえらぶ画面（2026-12-26）：FVの「はじめる」のあと、スタジオの前。場面の映像を全面に流し、その作品のルックを着たモデルを影ごと重ねる。
    PCはポスターで、スマホは横スワイプで切り替え。「この作品でつくる」で、見えているデザインのままスタジオへ。FVのカードから入った人には出さない。
    モデルの切り抜きは look/作品.webp（tools は使わず Claude が作成。デザインは LKS の d と同じ設定） */
 const LKS=[
  {id:'curfew',m:STTA('look/curfew-3.webp'),p:STTA('look/poster-curfew.jpg'),l:STTA('brand/logos/curfew.png'),s:STTA('picks/curfew-5.jpg'),t:37.5,vx:'47%',x:'60%',i:2,d:{ratio:'45',neck:5.5,kb:25,fe:45,logo:'over'}},
  {id:'stilldark',m:STTA('look/stilldark-3.webp'),p:STTA('look/poster-stilldark.jpg'),l:STTA('brand/logos/stilldark.png'),s:STTA('picks/stilldark-6.jpg'),x:'20%',i:0,d:{ratio:'11',neck:6,kb:15,fe:45,logo:'below',logoPos:'below'}},
  {id:'sandwitch',m:STTA('look/sandwitch-3.webp'),p:STTA('look/poster-sandwitch.jpg'),l:STTA('brand/logos/sandwitch.png'),s:STTA('picks/sandwitch-1.jpg'),x:'57%',i:0,d:{ratio:'45',neck:5.5,kb:35,fe:45,logo:'over'}},
  {id:'strange',m:STTA('look/strange-3.webp'),p:STTA('look/poster-strange.jpg'),l:STTA('brand/logos/strange.png'),s:STTA('picks/strange-1.jpg'),x:'50%',i:0,whole:1,d:{neck:5.5,logo:'below',logoPos:'below',logoW:32}}];
 let lk=null,lki=0,lkt=0;const lkmq=matchMedia('(max-width:900px)');
 const lkw=i=>WORKS.find(w=>w.id===LKS[i].id);
 function buildLook(){if(lk)return;lk=document.createElement('section');lk.className='lkb';lk.id='lkb';lk.hidden=true;lk.setAttribute('aria-label','作品をえらぶ');
  lk.innerHTML=LKS.map((a,i)=>`<div class="lk-s${a.whole?' whole':''}" data-i="${i}">${a.whole?`<i style="background-image:url(${a.s})"></i>`:''}<img src="${a.s}" alt="" style="--x:${a.x}"><video muted loop playsinline preload="none" aria-hidden="true" style="--x:${a.vx||a.x}"></video></div>`).join('')
   +`<div class="lk-shade"></div>`+LKS.map(a=>`<img class="lk-m" src="${a.m}" alt="${esc(WORKS.find(w=>w.id===a.id).t)}のデザインを着たモデル">`).join('')
   +`<div class="lk-fade"></div><button class="lk-brand" type="button" aria-label="トップに戻る">Scene T Studio</button>
    <div class="lk-tx"><img class="lk-logo" alt=""><h2></h2><p class="lk-sub"><span></span><button type="button" class="lk-tr"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z" fill="currentColor"/></svg>予告編</button></p></div>
    <button type="button" class="lk-go">この作品でつくる</button><button type="button" class="lk-re" hidden>前のデザインの続きから</button>
    <div class="lk-ps" role="group" aria-label="作品">${LKS.map((a,i)=>`<button type="button" data-i="${i}" aria-label="${esc(WORKS.find(w=>w.id===a.id).t)}"><img src="${a.p}" alt=""></button>`).join('')}</div><div class="lk-dots" aria-hidden="true">${LKS.map(()=>'<i></i>').join('')}</div>`;
  fv.after(lk);const q=s=>lk.querySelector(s);
  lk.querySelectorAll('video').forEach((v,i)=>{v.muted=true;v.addEventListener('playing',()=>{clearTimeout(v._t);v._t=setTimeout(()=>v.classList.add('on'),v.classList.contains('on')?0:900)});v.setAttribute('controlslist','nodownload noremoteplayback');v.disablePictureInPicture=true});
  q('.lk-ps').onclick=e=>{const b=e.target.closest('[data-i]');if(b)pickLook(+b.dataset.i)};
  q('.lk-tr').onclick=()=>openWork(LKS[lki].id,true);
  q('.lk-brand').onclick=()=>window.fvBack();
  q('.lk-re').onclick=()=>{enterFromLook();const R=restoreToast();let S=null;try{S=JSON.parse(localStorage.getItem('stt-scene'))}catch(_){}const n=(R||S||{}).step;go(n>0?n:0)};
  q('.lk-go').onclick=()=>{const a=LKS[lki];hist.commit();RESTORED=null;P=Object.assign(JSON.parse(JSON.stringify(DEF)),{item:'sweat',color:'fade',work:a.id,mode:'pick'},a.d);enterFromLook();setBg();loadPick(a.i);render();hist.commit();go(0)};
  let g=null;const drag=x=>{lk.style.setProperty('--dx',x+'px')};
  lk.addEventListener('touchstart',e=>{g=e.touches.length===1&&!e.target.closest('.lk-ps')?{x:e.touches[0].clientX,y:e.touches[0].clientY,d:0}:null},{passive:true});
  lk.addEventListener('touchmove',e=>{if(!g)return;const dx=e.touches[0].clientX-g.x,dy=e.touches[0].clientY-g.y;if(!g.on){if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){g=null;return}if(Math.abs(dx)<8)return;g.on=1;lk.classList.add('drag')}e.preventDefault();g.d=dx;drag(dx*.22)},{passive:false});
  const up=()=>{if(!g)return;const d=g.d;g=null;lk.classList.remove('drag');drag(0);if(Math.abs(d)>44)pickLook((lki+(d<0?1:LKS.length-1))%LKS.length)};
  lk.addEventListener('touchend',up);lk.addEventListener('touchcancel',up);
  addEventListener('keydown',e=>{if(!document.body.classList.contains('lkon')||document.querySelector('dialog[open]'))return;if(e.key==='ArrowRight'||e.key==='ArrowLeft')pickLook((lki+(e.key==='ArrowRight'?1:LKS.length-1))%LKS.length)})}
 function pickLook(i){const ms=[...lk.querySelectorAll('.lk-m')],ss=[...lk.querySelectorAll('.lk-s')],a=LKS[i],w=lkw(i),I=WINFO[a.id]||{},q=s=>lk.querySelector(s);lki=i;clearTimeout(lkt);
  /* 前の人を残したまま新しい人を上に重ねて出す（人はそのまま、服だけ着替わって見える） */
  [ms,ss].forEach(L=>L.forEach((m,k)=>{m.classList.toggle('prev',k!==i&&m.classList.contains('on'));m.classList.toggle('on',k===i)}));
  lkt=setTimeout(()=>lk.querySelectorAll('.prev').forEach(m=>m.classList.remove('prev')),700);
  ss.forEach((s,k)=>{const v=s.querySelector('video');if(k===i&&!still){const src=lkw(k).bg||lkw(k).v;if(!v.getAttribute('src')){v.src=src;if(LKS[k].t)v.addEventListener('loadedmetadata',()=>{if(v.currentTime<.5)v.currentTime=LKS[k].t},{once:true})}
    if(bgv.dataset.v!==src){bgv.dataset.v=src;bgv.src=cache[src]||src;bgv.pause()}bgv.style.objectPosition=(LKS[k].vx||LKS[k].x)+' 50%';v.play().catch(()=>{})}else{v.pause();clearTimeout(v._t);if(k!==i)setTimeout(()=>{if(lki!==k)v.classList.remove('on')},700)}});
  q('h2').textContent=w.t;q('.lk-logo').src=a.l;q('.lk-logo').className='lk-logo '+a.id;{const o=w.o&&w.o!==w.t?w.o:'';q('.lk-sub span').innerHTML=(o?`<b>${esc(o)}</b>`:'')+`<em>${esc([I.c,I.y,I.m].filter(Boolean).join('・'))}</em>`}
  lk.querySelectorAll('.lk-ps button').forEach((b,k)=>b.setAttribute('aria-pressed',k===i));lk.querySelectorAll('.lk-dots i').forEach((b,k)=>b.classList.toggle('on',k===i));
  const tx=q('.lk-tx');tx.classList.remove('lkin');void tx.offsetWidth;tx.classList.add('lkin')}
 function showLook(){buildLook();let R=null;try{R=JSON.parse(localStorage.getItem('stt-scene'))}catch(_){}lk.querySelector('.lk-re').hidden=!(R&&R.step>0);
  lk.hidden=false;void lk.offsetWidth;lk.classList.add('show');document.body.classList.add('lkon');document.body.classList.remove('fvon');bgv.pause();pickLook(lki)}
 function hideLook(){if(!lk||lk.hidden)return;lk.classList.remove('show');document.body.classList.remove('lkon');lk.querySelectorAll('video').forEach(v=>v.pause());setTimeout(()=>{if(!lk.classList.contains('show'))lk.hidden=true},500)}
 const lkv=()=>lk&&lk.querySelectorAll('video')[lki];
 /* 映像がとぎれないように、スタジオ側の動画を同じ位置まで進めてから、この画面を消す */
 const enterFromLook=()=>{window.sttIn=1;history.pushState({studio:1,look:1},'');const v=lkv();document.body.classList.remove('lkon');lk.classList.add('leave');
  let done=0;const end=()=>{if(done)return;done=1;hideLook();setTimeout(()=>lk.classList.remove('leave'),600)};
  if(still||!v||!v.currentTime){setBg();end();return}
  setTimeout(()=>{setBg();const sync=()=>{const s=()=>{bgv.addEventListener('seeked',()=>requestAnimationFrame(end),{once:true});bgv.currentTime=v.currentTime+.06};s()};if(bgv.readyState>0)sync();else bgv.addEventListener('loadedmetadata',sync,{once:true});setTimeout(end,900)},0)};
 const backToLook=()=>{const w=bgv.dataset.v,t=bgv.currentTime,i=LKS.findIndex((a,k)=>(lkw(k).bg||lkw(k).v)===w);buildLook();if(i>=0)lki=i;const v=lkv();showLook();if(i>=0&&t&&v.readyState>0)v.currentTime=t};
 setTimeout(()=>{buildLook()},2500);
 const resume=()=>spinThen(()=>{history.pushState({look:1},'');showLook();fv.classList.add('out');setTimeout(()=>{if(fv.classList.contains('out'))fv.hidden=true},800)});$('#fvgo').onclick=resume;$('#fvdown').onclick=resume;
   const back=()=>{fv.hidden=false;fv.classList.remove('spin');scrollTo(0,0);document.body.classList.add('fvon');requestAnimationFrame(()=>fv.classList.remove('out'));if(!raf){last=performance.now();raf=requestAnimationFrame(loop)}};
 addEventListener('popstate',()=>{const s=history.state||{};if(s.studio){hideLook();window.sttIn=1;document.body.classList.remove('fvon');fv.classList.add('out');fv.hidden=true;setBg();return}
  if(s.look){backToLook();fv.classList.add('out');fv.hidden=true;return}
  hideLook();if(fv.hidden||fv.classList.contains('out'))back()});
 /* ページを更新しても、スタジオにいたならトップ画面に戻さずスタジオのまま（前回のステップから） */
 if(history.state&&history.state.studio){window.sttIn=1;document.body.classList.remove('fvon');fv.classList.add('out');fv.hidden=true;if(raf){cancelAnimationFrame(raf);raf=0}let R=null;try{R=JSON.parse(localStorage.getItem('stt-scene'))}catch(_){}go(R&&R.step>0?R.step:0)}
 if(history.state&&history.state.look&&!history.state.studio){fv.classList.add('out');fv.hidden=true;if(raf){cancelAnimationFrame(raf);raf=0}showLook()}
 window.fvBack=()=>{const s=history.state||{};if(s.studio&&s.look)history.go(-2);else if(s.studio||s.look)history.back();else back()};}
/* back to the opening sample: default work, body, size, crop and finish (undoable) */
const toSample=()=>{hist.commit();P=JSON.parse(JSON.stringify(DEF));setBg();loadPick(0);render();$('#msg').textContent='';hist.commit()};
$('#tosample').onclick=toSample;
$('#caphex').addEventListener('input',e=>{let v=e.target.value.trim();if(v&&v[0]!=='#')v='#'+v;if(/^#[0-9a-f]{6}$/i.test(v)){P.capColor=v.toLowerCase();render()}});
$('#undo').onclick=()=>hist.go(-1);$('#redo').onclick=()=>hist.go(1);
document.addEventListener('keydown',e=>{if(!(e.metaKey||e.ctrlKey)||e.target.closest('input[type=text],input:not([type]),textarea'))return;const k=e.key.toLowerCase();
  if(k==='z'&&!e.shiftKey){e.preventDefault();hist.go(-1)}else if((k==='z'&&e.shiftKey)||k==='y'){e.preventDefault();hist.go(1)}});
/* 作りかけのデザインを続きから：前回のシーンを読み直す（30日以内） */
var RESTORED=null;
{let R=null;try{R=JSON.parse(localStorage.getItem('stt-scene'))}catch(_){}const w=work();
  if(R&&w&&R.w===w.id&&Date.now()-(R.at||0)<30*864e5){RESTORED=R;P.mode='pick';const m=(R.key||'').match(new RegExp('^'+w.id+'-(\\d+)$'));
    if(m)loadPick(+m[1]);else if(R.t!=null&&w.v)grabScene(w,R.t).then(c=>{if(c)addScene(c,R.t,w.t,false,R.key||'');else loadPick(0);render()});else{RESTORED=null;loadPick(0)}}
  else if(w&&w.v){if(P.mode==='video'&&VIDOK())openTrailer(w);else{P.mode='pick';loadPick(0)}}}
async function grabScene(w,t){try{const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=w.v;
  await new Promise((ok,ng)=>{v.addEventListener('loadeddata',ok,{once:true});v.addEventListener('error',ng,{once:true})});v.currentTime=t;await new Promise(ok=>v.addEventListener('seeked',ok,{once:true}));
  const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);return c}catch(e){return null}}
/* 「前回のデザインを復元しました」の表示は不要とのことで出さない（2026-12-26）。続きから始める動きはそのまま */
function restoreToast(){if(!RESTORED)return;const R=RESTORED;RESTORED=null;return R;let el=document.getElementById('rtoast');
  if(!el){el=document.createElement('div');el.id='rtoast';el.className='rtoast';el.setAttribute('role','status');document.body.append(el)}
  el.innerHTML='<span>前回のデザインを復元しました</span><button type="button">最初から作る</button>';
  el.querySelector('button').onclick=()=>{toSample();try{localStorage.removeItem('stt-scene')}catch(_){}el.classList.remove('on');go(0)};
  requestAnimationFrame(()=>el.classList.add('on'));clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),7000);return R}
document.fonts.ready.then(()=>draw());
}

/* ---------- language switch (JA / EN) ---------- */
(function(){
 const D={"Tシャツを見る": "View the tee","本編を観る": "Watch the film","選択中": "Selected","確認する": "Review order","デザインを見る": "View the design","着用イメージはロンTで表示しています。": "The on-body image shows the long-sleeve tee. ","仕上がりのテイスト": "Look","押すだけで、まとめて調整されます": "One tap sets all the adjustments","いまは「もっと調整する」で細かく変えた状態です": "Custom settings (see More adjustments)","ナチュラル": "Natural","ビンテージ": "Vintage","くっきり": "Crisp","やわらか": "Soft","細かく調整（センター）": "Fine-tune (centred)","指で動かす・2本指で拡大": "Drag to move · pinch to zoom","ドラッグで動かす・スクロールで拡大": "Drag to move · scroll to zoom","前回のデザインを復元しました": "Restored your last design","最初から作る": "Start over","首元から ": "From collar ","拡大 ": "Zoom ", "ここでは保存できません。画像を右クリック（長押し）で保存してください": "Saving isn’t available here. Right-click (or long-press) the image to save it.", "この形式は再生できません（MP4・H.264で書き出してください）": "This format can’t be played (please export as MP4 / H.264).", "おすすめのシーンです。ほかの場面にしたいときは「映像から選ぶ」へ": "Recommended scenes. To use a different moment, go to “Pick from video”.", "ほかの場面にしたいときは「映像から選ぶ」へ": "To use a different moment, go to “Pick from video”.", "おすすめのシーンです。": "Recommended scenes. ", "好きな映画のシーンを切り取って、デザインやカラーをカスタマイズ。": "Capture a scene from a film you love, then customise the design and colours.", "デモのため、実際のカートや決済には反映されません。": "This is a demo — nothing is actually added to a cart or charged.", "作品のタイトルロゴを、オモテかウラにプリントできます": "Print the film’s title logo on the front or the back.", "背景透明・元映像の解像度のまま・不透明度": "transparent background · original resolution · opacity ", "作品・ボディ・大きさなどを最初の状態に戻します": "Reset the film, body, size and everything else", "標準は85%。下げるほどボディの色が透けます": "Default is 85%. Lower values let more of the body colour show through.", "背面ロゴの上下位置（首元からの距離 cm）": "Back logo vertical position (cm from collar)", "ダブルクリック（ダブルタップ）でも拡大": "Double-click (double-tap) to zoom", "プリント（ドラッグで画角を動かせます）": "Print (drag to reframe)", "着用イメージは半袖Tで表示しています。": "The on-body image shows the short-sleeve tee. ", "やり直す（⇧⌘Z / Ctrl+Y）": "Redo (⇧⌘Z / Ctrl+Y)", "ロゴのカラーコード（#RRGGBB）": "Logo colour code (#RRGGBB)", "プリントの大きさ・位置は目安です。": "Print size and position are approximate.","※あくまでイメージです。実際の仕上がりとは異なる場合があります。": "*For illustration only. The actual product may differ. ", "ロゴの大きさ（写真の幅に対する%）": "Logo size (% of photo width)", "元に戻す（⌘Z / Ctrl+Z）": "Undo (⌘Z / Ctrl+Z)", "入稿用のプリント部分（背景透明）": "Print file (transparent background)", "映画のワンシーンを、Tシャツに。": "Turn a film scene into a T-shirt.", "未登録（プリントには入りません）": "Not registered (won’t be printed)", "この画像は読み込めませんでした": "This image couldn’t be loaded", "カラーコード（#RRGGBB）": "Colour code (#RRGGBB)", "首元からプリント上端までの距離": "Distance from collar to top of print", "パスワードを入力してください": "Please enter the password", "予告編を読み込めませんでした": "The trailer couldn’t be loaded", "再生位置（←→で1コマずつ）": "Playback position (← → to step frames)", "カートに追加しました": "Added to cart", "仕上がりイメージ（オモテ）": "Preview (front)", "首元を標準（8cm）に戻す": "Reset collar distance (8cm)", "プリントの不透明度（%）": "Print opacity (%)", "仕上がりイメージ（ウラ）": "Preview (back)", "保存をキャンセルしました": "Save cancelled", "大きさと位置（センター）": "Size & position (centred)", "（予告編）を読み込み中…": " (trailer) loading…", "コピーライトの色を指定": "Set copyright colour", "このシーンを切り取る": "Use this scene", "コピーライトの文字色": "Copyright colour", "パスワードが違います": "Incorrect password", "プリントの幅（cm）": "Print width (cm)", "背面ロゴの幅（cm）": "Back logo width (cm)", "Tシャツの拡大表示": "T-shirt close-up", "※全て税抜表示です": "* All prices exclude tax", "ウォッシュブラック": "Washed black", "作品ロゴ（オモテ）": "Title logo (front)", "作品ロゴ（ウラ）": "Title logo (back)", "注文内容を確認する": "Review order", "透明度（不透明度）": "Opacity", "（縦に収まる最大）": " (max that fits)", "おすすめから選ぶ": "Recommended", "ご注文内容の確認": "Review your order", "コンタクトシート": "Contact sheet", "リッチーとの1日": "Curfew", "最初からやり直す": "Start over", "Tシャツを作る": "Make a T-shirt", "もう一度ここで": "The Second Time Around", "もっと調整する": "More adjustments", "イメージを保存": "Save image", "イメージを見る": "On-body view", "シーンの選び方": "Choose a scene", "ロゴの上下位置": "Logo vertical position", "ロゴの色を指定": "Set logo colour", "好きな色を指定": "Custom colour", "戻って修正する": "Back to edit", "カートに追加する": "Add to cart", "画像を保存する": "Save images", "監督お気に入り": "Director’s pick", "調整を元に戻す": "Reset adjustments", "（作品に連動）": " (set by film)", "コピーライト：": "Copyright: ", "トリミング：": "Crop: ", "カスタマイズ": "Customise", "コピーライト": "Copyright", "コントラスト": "Contrast", "シーンを選ぶ": "Pick a scene", "保存しました": "Saved", "入稿用を保存": "Save print file", "写真に重ねる": "Over the photo", "映像から選ぶ": "Pick from video", "拡大して見る": "Zoom in", "着用イメージ": "On-body view", "背面プリント": "Back print", "1つ増やす": "Add one", "1つ減らす": "Remove one", "ウォッシュ": "Washed", "オリジナル": "Original", "オフィシャル": "Official", "ストレンジ": "Strange", "パスワード": "Password", "プレビュー": "Preview", "ボディの色": "Body colour", "入稿用：": "Print file: ", "文字色：": "Text colour: ", "濃色Tは白": "white on dark tees", "白Tは黒": "black on white tees", "背中の中央": "Mid back", "首の後ろ": "Back of neck", "表示する面": "Side shown", "（予告編）": " (trailer)", "+1コマ": "+1 frame", "−1コマ": "−1 frame", "+1秒": "+1s", "−1秒": "−1s", "おすすめ": "Recommended", "はじめる": "Start", "やり直す": "Redo", "元に戻す": "Undo", "アイテム": "Item", "サンプル": "Sample", "シネスコ": "Scope", "シーンを<br>切り取る": "Pick a<br>scene", "シーンを": "Pick a ", "切り取る": "scene", "ステップ": "Steps", "センター": "Centre", "トップへ": "Home", "フォト": "Photo ", "ブラック": "Black", "ホワイト": "White", "プリント": "Print", "モノクロ": "Mono", "ロゴの色": "Logo colour", "作品ロゴ": "Title logo", "写真の上": "Above photo", "写真の下": "Below photo", "幅 約": "Width approx. ", "注文する": "Order", "首元から": "From collar ", "（税抜）": " (excl. tax)", "の数値": " value", "オモテ": "Front", "カラー": "Colour", "サイズ": "Size", "シーン": "Scene", "ボディ": "Body", "ロンT": "Long sleeve", "黒をなじませる": "Blend darks", "白をなじませる": "Blend lights", "ノイズ": "Grain", "フチをなじませる": "Soften edges", "ひび割れ": "Cracks","トーン": "Tone","質感": "Texture", "予告編を再生": "Play trailer", "予告編を一時停止": "Pause trailer", "オン": "On", "オフ": "Off", "スウェット": "Sweatshirt", "フェードブラック": "Faded black", "フェード": "Faded", "フェードブラックは製品洗い加工のボディです。1枚ずつ色の出方や風合いが違い、プリントに色ムラが出ることがあります。": "Faded black is garment-washed, so colour and texture vary piece by piece and the print may look slightly uneven.", "着用イメージは半袖T・ブラックで表示しています。": "The on-body image shows the black short-sleeve tee. ", "仕上げ": "Finish","ロゴ": "Logo", "半袖T": "Short sleeve", "大きさ": "Size", "明るさ": "Brightness", "標準（": "Standard (", "重ねる": "Over", "閉じる": "Close", "なし": "None", "ウラ": "Back", "上下": "Up/down", "中央": "Centre", "位置：": "Position: ", "位置": "Position", "作品": "Film", "停止": "Pause", "入る": "", "再生": "Play", "単価": "Unit price", "右下": "bottom right", "合計": "Total", "彩度": "Saturation", "戻る": "Back", "拡大": "Zoom", "揃え": "Align", "数量": "Qty", "次へ": "Next", "比率": "Ratio", "濃さ": "Strength ", "画角": "Framing", "税抜": "excl. tax", "税込": "incl. tax", "※価格はすべて税込です": "* All prices include tax", "ご注文ごとにプリントする受注生産のため、お客様都合による返品・交換・キャンセルはお受けできません（不良品を除く）。": "Each item is printed to order, so we can’t accept returns, exchanges or cancellations for change of mind (defective items excepted).", "（税込）": " (incl. tax)", "デザインはご注文と一緒に保存されます。": "Your design is saved with your order.", "カートを見る": "View cart", "続けてデザインする": "Keep designing", "ショップ": "Shop", "カート": "Cart", "カートに追加しています…": "Adding to cart…", "ただいま準備中です。もうしばらくお待ちください。": "Coming soon. Please check back shortly.", "カートに追加できませんでした（": "Couldn’t add to cart (", "）。時間をおいてもう一度お試しください。": "). Please try again in a moment.", "縮小": "Zoom out", "肩幅": "Shoulder", "色味：": "Tone: ", "色味": "Tone", "袖丈": "Sleeve", "身丈": "Length", "身幅": "Width", "間隔": "Gap", "シーン：": "Scene: ", "cm（標準": "cm (std ", "cm）。": "cm).", "右": "Right", "左": "Left", "幅": "Width ", "横": "Horizontal","横に動かす": "Move sideways","縦に動かす": "Move up / down", "縦": "Vertical", "色": "Colour", "白": "White", "黒": "Black", "・": " · ", "（": " (", "）": ")", "＋": "+", "、": ", ", "。": ". ", "サンプル": "Sample", "入る": "Enter", "確認しています…": "Checking…", "通信できませんでした。時間をおいてもう一度お試しください": "Connection failed. Please try again in a moment.", "名前": "Name", "必須": "Required", "フルネーム　例）高久保 正紘": "Full name", "名前（フルネーム）を入れてください": "Please enter your full name", "注文する（無料）": "Place order (free)", "送信しています…": "Sending…", "注文を受け付けました": "Order received", "注文番号 ": "Order no. ", "。受注管理シートの「サンプル」タブに入りました。": ". It has been added to the order sheet.", "送信できませんでした（": "Couldn’t send (", "通信エラー": "connection error", "受け付けられませんでした": "the order was not accepted", "パスワードが変わった可能性があります。ページを開き直してください": "the password may have changed. Please reload the page", "名前がありません": "name is missing", "監督：ショーン・クリステンセン　アメリカ・2012・19分": "Dir. Shawn Christensen · USA · 2012 · 19 min", "監督：髙橋雄祐　日本・2019・40分": "Dir. Yusuke Takahashi · Japan · 2019 · 40 min", "監督：ジャック・ハワード　イギリス・2025・12分": "Dir. Jack Howard · UK · 2025 · 12 min", "監督：落合賢　日本・15分": "Dir. Ken Ochiai · Japan · 15 min", "アメリカ・2012・19分": "USA · 2012 · 19 min", "日本・2019・40分": "Japan · 2019 · 40 min", "イギリス・2025・12分": "UK · 2025 · 12 min", "日本・15分": "Japan · 15 min", "第85回アカデミー賞 短編実写映画賞": "85th Academy Awards – Best Live Action Short Film", "原作：つゆきゆるこ": "Based on the manga by Yuruko Tsuyuki", "人生を終わらせようとしていたその夜、リッチーのもとに疎遠だった姉から「数時間だけ娘を見ていてほしい」と電話が入る。計画を中断して、姪のソフィアと過ごすことになったリッチー。彼を警戒する少女との一夜が、少しずつ二人を変えていく。": "On the night Richie has decided to end it all, his estranged sister calls and asks him to look after her daughter for a few hours. He puts his plan on hold to spend the evening with his niece, Sophia. The wary girl and her uncle slowly begin to change each other.", "東京郊外に暮らす内気な高校生は、ある晩、公園で泣いている女装姿の青年・クマと出会う。ぎこちなくもまっすぐな友情が育つなかで、自分らしく生きようともがくクマの姿が、臆病だった主人公の心も動かしていく。": "One night in the suburbs of Tokyo, a shy high-school student meets Kuma, a young man in women’s clothes crying in a park. As an awkward but honest friendship grows, Kuma’s struggle to live as himself begins to move the timid student too.", "雨の夜、カフェで店じまいをしていた若いウェイトレスのもとに、見知らぬ年配の女性が「入れてほしい」と訪ねてくる。謎めいた来客との会話は、思いがけない方向へ進んでいく。": "On a rainy night, a young waitress is closing up a café when an older woman she has never met asks to be let in. Their conversation takes an unexpected turn.", "目の見えない青年ユウキは、ふと入ったレストランのナポリタンに惚れ込み、料理人になると決めて見習いとして働きはじめる。同い年の先輩ケンタや料理長とぶつかり合いながら、自分の夢と一歩ずつ向き合っていく。": "Yuki, a young man who is blind, happens upon a restaurant, falls in love with its Napolitan spaghetti and starts work there as an apprentice cook. Clashing with the head chef and with Kenta, who is his age but has been cooking longer, he moves toward his dream one step at a time.", "あらすじは準備中です": "Synopsis coming soon", "ショート映画配信サービス SAMANSA で配信中": "Streaming on SAMANSA, the short film service", "©ショートフィルム『ストレンジ』製作委員会　©つゆきゆるこ／リイド社": "©ショートフィルム『ストレンジ』製作委員会　©つゆきゆるこ／リイド社", "この作品は、場面の全体をそのままプリントします（切り取り・拡大・位置のずらしはできません）。プリントの幅と位置は調整できます。": "This film’s scenes are printed whole, with no cropping, zooming or shifting. You can still set the print’s width and position.", "この作品は、フルカラーのみです（モノクロや色の調整はできません）。": "This film is full colour only. Black & white and colour adjustments aren’t available.", "フェードホワイトは製品洗い加工のボディです。1枚ずつ色の出方や風合いが違い、プリントに色ムラが出ることがあります。": "Faded white is garment-washed, so colour and texture vary piece by piece and the print may look slightly uneven.", "※あくまでイメージです。実際の仕上がりとは異なる場合があります。": "* For reference only. The finished item may look different.", "※あくまでイメージです。": "* For reference only.", "予告編": "Trailer", "の予告編を再生": ": play trailer", "この作品でつくる": "Create with this film", "前のデザインの続きから": "Continue my last design", "作品をえらぶ": "Choose a film", "のデザインを着たモデル": ": design shown on a model", "首元を標準（": "Reset collar distance (", "cm）に戻す": "cm)", "トップに戻る": "Back to top", "ショップトップ": "Shop home", "トップ": "Top", "メニュー": "Menu", "ウラを見る": "Show back", "オモテを見る": "Show front", "プレビューを大きくする": "Enlarge the preview", "プレビューを元の大きさに戻す": "Return the preview to normal size", "ひび割れの強さ": "Crack strength", "この作品のロゴ": "This film’s logo", "ロゴの左右位置": "Logo horizontal position", "フェードホワイト": "Faded white", "左右": "Left / right", "上下": "Up / down", "シネスコ": "2.39:1", "モノクロ": "Black & white", "半袖T": "T-shirt", "ボディ": "Garment", "ボディの色": "Garment colour", "色味": "Colour", "色味：": "Colour: ", "濃さ": "Opacity", "透明度（不透明度）": "Print opacity", "イメージを見る": "View on model", "着用イメージ": "On model", "作品ロゴ": "Film logo", "作品ロゴ（オモテ）": "Film logo (front)", "作品ロゴ（ウラ）": "Film logo (back)", "作品のタイトルロゴを、オモテかウラにプリントできます": "Print the film’s logo on the front or back.", "コピーライトの文字色": "Copyright text colour", "重ねる": "On photo", "幅 約": "Width: about ", "・首元から": " · Collar to print: ", "cm（標準": "cm (standard "},K=Object.keys(D).sort((a,b)=>b.length-a.length),JP=/[　-ヿ一-鿿！-｠]/;
 const tr=t=>{if(!JP.test(t))return t;const lead=t.match(/^\s*/)[0],tail=t.match(/\s*$/)[0],core=t.trim();if(D[core]!=null)return lead+D[core]+tail;let o=t;for(const k of K){if(o.indexOf(k)>=0)o=o.split(k).join(D[k]);if(!JP.test(o))break}return o.replace(/\s{2,}/g,' ')};
 const ATTR=['aria-label','title','alt','placeholder'];let LANG='ja';try{LANG=window.STT&&STT.internal&&STT.internal.endpoint&&(new URLSearchParams(location.search).get('lang')||(/^\/(scenetstudio-sample-en|scenetstudio\/en)\/?$/.test(location.pathname)?'en':''))==='en'?'en':'ja'}catch(e){}
 const skip=n=>{const p=n.parentNode;return !p||/^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)||(p.closest&&p.closest('.langsw'))};
 function walk(root){if(LANG!=='en')return;
  if(root.nodeType===3){if(!skip(root)&&JP.test(root.nodeValue)){const v=tr(root.nodeValue);if(v!==root.nodeValue){root.__ja=root.nodeValue;root.nodeValue=v}}return}
  if(root.nodeType!==1)return;
  const els=[root,...root.querySelectorAll('*')];for(const el of els){for(const a of ATTR){const v=el.getAttribute&&el.getAttribute(a);if(v&&JP.test(v)){(el.__jaA||(el.__jaA={}))[a]=v;el.setAttribute(a,tr(v))}}}
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;const list=[];while(n=w.nextNode())list.push(n);
  for(const t of list){if(!skip(t)&&JP.test(t.nodeValue)){const v=tr(t.nodeValue);if(v!==t.nodeValue){t.__ja=t.nodeValue;t.nodeValue=v}}}}
 function restore(){const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())if(n.__ja!=null){n.nodeValue=n.__ja;delete n.__ja}
  document.querySelectorAll('*').forEach(el=>{if(el.__jaA){for(const a in el.__jaA)el.setAttribute(a,el.__jaA[a]);delete el.__jaA}})}
 new MutationObserver(ms=>{if(LANG!=='en')return;for(const m of ms){if(m.type==='characterData')walk(m.target);else if(m.type==='attributes'){const v=m.target.getAttribute(m.attributeName);const nv=v&&JP.test(v)?tr(v):v;if(nv!==v){(m.target.__jaA||(m.target.__jaA={}))[m.attributeName]=v;m.target.setAttribute(m.attributeName,nv)}}else m.addedNodes.forEach(walk)}}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTR});
 {const br=document.createElement('button');br.className='sbrand';br.setAttribute('aria-label','Scene T Studio');br.innerHTML='<b>Scene T Studio</b><small>presented by <img src="'+STTA('brand/samansa.svg')+'" alt="SAMANSA"></small>';br.onclick=()=>{if(window.fvBack)window.fvBack()};document.body.appendChild(br)}
 const sw=document.createElement('div');sw.className='langsw';sw.setAttribute('role','group');sw.setAttribute('aria-label','Language');sw.innerHTML='<button data-lang="ja">JP</button><button data-lang="en">EN</button>';document.body.appendChild(sw);
 addEventListener('popstate',()=>{if(window.STT&&STT.internal&&STT.internal.endpoint)set(LANG)});
 function set(l){LANG=l;try{if(window.STT&&STT.internal&&STT.internal.endpoint){const u=new URL(location.href),p=/^\/(pages\/scenetstudio-sample|scenetstudio-sample(-en)?|scenetstudio\/(en|sample))\/?$/.test(u.pathname);if(p){u.pathname='/scenetstudio-sample'+(l==='en'?'-en':'');u.searchParams.delete('lang')}else u.searchParams.set('lang',l);history.replaceState(history.state,'',u.pathname+u.search+u.hash)}else localStorage.setItem('stlang',l)}catch(e){}document.documentElement.lang=l;sw.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===l));
  document.documentElement.lang=l;if(l==='en')walk(document.body);else restore();try{window.fvRelabel&&window.fvRelabel()}catch(e){}try{if(typeof render==='function')render()}catch(e){}}
 sw.addEventListener('click',e=>{const b=e.target.closest('[data-lang]');if(b&&b.dataset.lang!==LANG)set(b.dataset.lang)});
 set(LANG);
})();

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
