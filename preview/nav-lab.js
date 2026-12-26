/* ステップのバーの見せ方を見比べるための仮の仕組み（プレビューの ?nav=0〜4 のときだけ読み込む。本番には入らない） */
(()=>{const nav=document.getElementById('stepnav'),panes=document.querySelector('.shell .panes'),html=document.documentElement;if(!nav)return;
const E='cubic-bezier(.3,1.25,.4,1)',S='cubic-bezier(.22,.8,.2,1)';
document.head.insertAdjacentHTML('beforeend',`<style>
.nvsw{position:fixed;z-index:9999;left:50%;top:10px;transform:translateX(-50%);display:flex;gap:2px;padding:3px;border-radius:12px;background:#2b2a28;box-shadow:0 4px 16px rgba(0,0,0,.4)}
.nvsw button{width:38px;height:34px;border:0;border-radius:9px;background:none;color:#bbb;font:600 13px Inter,"Noto Sans JP",sans-serif;padding:0}.nvsw button.on{background:#fff;color:#111}
body.fvon .nvsw{display:none}
html.nv .shell .stepnav{position:relative;gap:0!important;margin-bottom:4px!important}
html.nv .shell .stepnav button{border:0!important;position:relative;z-index:1;overflow:visible!important;text-align:center!important;min-height:38px!important;padding:0!important;color:rgba(240,237,232,.5)!important;transition:color .3s,font-size .38s ${E},transform .38s ${E};-webkit-tap-highlight-color:transparent}
html.nv .shell .stepnav button b{display:none!important}
html.nv .shell .stepnav button.done{color:rgba(240,237,232,.78)!important}
html.nv .shell .stepnav button[aria-current=step]{color:#fff!important}
html.nv .shell .stepnav button:active{transform:scale(.94)}
.nvi,.nvt,.nvd{display:none;position:absolute;pointer-events:none}
/* 1 細い線1本の上を、明るい線がすべる */
html.nv1 .nvt{display:block;left:0;right:0;bottom:0;height:1px;background:rgba(255,255,255,.16)}
html.nv1 .nvi{display:block;bottom:0;left:0;height:2px;border-radius:2px;background:#fff;transition:left .42s ${S},width .42s ${S}}
/* 2 点と点をつなぐ線が進む */
html.nv2 .shell .stepnav{padding-top:12px}
html.nv2 .shell .stepnav button{min-height:32px!important}
html.nv2 .nvt{display:block;top:6px;left:10%;right:10%;height:2px;border-radius:2px;background:rgba(255,255,255,.16)}
html.nv2 .nvi{display:block;top:6px;left:10%;height:2px;border-radius:2px;background:#fff;transition:width .5s ${S}}
html.nv2 .nvd{display:block;top:7px;width:7px;height:7px;margin:-3.5px 0 0 -3.5px;border-radius:50%;background:#5a5853;transition:background .3s .12s,transform .45s ${E} .08s,box-shadow .4s .1s}
html.nv2 .nvd.p{background:#fff}html.nv2 .nvd.c{background:#fff;transform:scale(1.6);box-shadow:0 0 0 3px rgba(255,255,255,.2)}
/* 3 線なし。いまの項目だけ大きくなる */
html.nv3 .shell .stepnav{display:flex!important;justify-content:space-between;align-items:baseline}
html.nv3 .shell .stepnav button{flex:none;font-size:12.5px!important;min-height:42px!important;line-height:42px!important}
html.nv3 .shell .stepnav button[aria-current=step]{font-size:21px!important;font-weight:600!important;letter-spacing:.02em}
/* 4 すりガラスのつまみがすべる */
html.nv4 .shell .stepnav{padding:3px;border-radius:13px;background:rgba(255,255,255,.08)}
html.nv4 .shell .stepnav button{min-height:34px!important}
html.nv4 .nvi{display:block;top:3px;bottom:3px;left:0;border-radius:10px;background:rgba(255,255,255,.2);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.28),0 2px 8px rgba(0,0,0,.18);transition:left .42s ${E},width .42s ${E}}
@keyframes nvr{from{opacity:0;transform:translateX(22px)}}@keyframes nvl{from{opacity:0;transform:translateX(-22px)}}
html.nv .panes.nvr>.pane.on{animation:nvr .34s ${S}}html.nv .panes.nvl>.pane.on{animation:nvl .34s ${S}}
@media (prefers-reduced-motion:reduce){.nvi,.nvd,html.nv .shell .stepnav button{transition:none!important}html.nv .panes>.pane.on{animation:none!important}}
</style>`);
const bs=[...nav.querySelectorAll('[data-go]')];
nav.insertAdjacentHTML('beforeend','<i class="nvt"></i><i class="nvi"></i>'+bs.map((_,i)=>`<i class="nvd" style="left:${10+i*20}%"></i>`).join(''));
const ind=nav.querySelector('.nvi'),ds=[...nav.querySelectorAll('.nvd')];let mode=+(new URLSearchParams(location.search).get('nav')||1),last=-1;
const cur=()=>Math.max(0,bs.findIndex(b=>b.getAttribute('aria-current')==='step'));
const place=()=>{const i=cur(),b=bs[i];if(mode===2){ind.style.left='';ind.style.width=i*20+'%'}else{ind.style.left=b.offsetLeft+'px';ind.style.width=b.offsetWidth+'px'}
  ds.forEach((d,k)=>{d.classList.toggle('p',k<i);d.classList.toggle('c',k===i)});
  if(last>=0&&i!==last&&panes){panes.classList.remove('nvr','nvl');void panes.offsetWidth;panes.classList.add(i>last?'nvr':'nvl')}last=i};
new MutationObserver(place).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});addEventListener('resize',place);
const sw=document.createElement('div');sw.className='nvsw';sw.innerHTML=['今','1','2','3','4'].map((t,i)=>`<button data-n="${i}">${t}</button>`).join('');document.body.append(sw);
const set=n=>{mode=n;html.classList.remove('nv','nv1','nv2','nv3','nv4');if(n)html.classList.add('nv','nv'+n);[...sw.children].forEach((b,i)=>b.classList.toggle('on',i===n));last=-1;place();history.replaceState(history.state,'','?nav='+n)};
sw.onclick=e=>{const b=e.target.closest('[data-n]');if(b)set(+b.dataset.n)};set(mode);
})();
