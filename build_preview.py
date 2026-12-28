"""プレビューサイト（GitHub Pages の /preview/）を、本番の Shopify と同じ組み立てで作る。
正本は preview/source.html。build_shopify.py のあとに実行する:
  python3 build_shopify.py && python3 build_preview.py
- 画面の中身：shopify-build/scene-t-studio.liquid と stt-app.js / stt-app.css（本番と同じもの）
- 画像・予告編：preview/assets/ に本番の「ファイル」と同じ名前（stt-*）で置く
- バリエーションと価格：本番の Shopify と同じ（税込）。カートだけはデモ（preview/cart/）
"""
import os,re,json,shutil
R=os.path.dirname(os.path.abspath(__file__))
liq=open(f'{R}/shopify-build/scene-t-studio.liquid',encoding='utf-8').read()
body=liq[liq.index('<div class="stt-root"'):liq.index('{% schema %}')]
body=re.sub(r"\{\{\s*'([^']+)'\s*\|\s*file_url\s*\}\}",r"assets/\1",body)
body=body.replace('{{ routes.cart_url }}','cart/').replace('{{ routes.root_url }}','./').replace('{{ section.shopify_attributes }}','')
body=re.sub(r'\{%-?.*?-?%\}','',body,flags=re.S)
body=re.sub(r'\{\{.*?\}\}','',body,flags=re.S)
# variants (same rules and prices as the live store)
B=[('半袖T・ホワイト',4400,0),('半袖T・ブラック',4950,1),('半袖T・フェードブラック',5500,1),('ロンT・ホワイト',5500,0),('ロンT・ブラック',6050,1),('ロンT・フェードブラック',6600,1),('半袖T・フェードホワイト',5500,0),('ロンT・フェードホワイト',6600,0),
   ('スウェット・ホワイト',6600,0),('スウェット・ブラック',7150,1),('スウェット・フェードブラック',7700,1)]
V={};n=1
for name,base,dark in B:
  for z in ['S','M','L','XL']:
    if name=='スウェット・フェードブラック' and z=='S':continue
    for logo,add in [('なし',0),('オモテ',1100),('ウラ',2200 if dark else 1650)]:
      V[f'{name}|{z}|{logo}']={'id':n,'price':base+add,'ok':True};n+=1
head=f'''<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Scene T Studio | プレビュー</title>
  <meta name="robots" content="noindex">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Inter:wght@300;400;500;600;700;800&family=Noto+Sans+JP:wght@400;500;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/stt-app.css">
</head>
<body>
<script>
window.STT={{base:"assets/",root:"./",ship:{{days:7,cutoff:12}},variants:{json.dumps(V,ensure_ascii=False)}}};
/* プレビューだけ：?sample でサンプル用ページの表示を試せる（パスワードは何でも通り、注文はどこにも送られない） */
if(/[?&]sample/.test(location.search))STT.internal={{endpoint:'data:application/json,{{"ok":true,"no":"SMP-TEST"}}'}};
/* プレビューではShopifyのカートが無いので、カートの通信だけデモにする */
(function(){{const f=window.fetch.bind(window);window.fetch=function(u,o){{const s=String(u);
  if(/cart\\/add\\.js/.test(s))return Promise.resolve(new Response(JSON.stringify({{items:[]}}),{{status:200,headers:{{'Content-Type':'application/json'}}}}));
  if(/cart\\.js/.test(s))return Promise.resolve(new Response(JSON.stringify({{item_count:0,items:[]}}),{{status:200,headers:{{'Content-Type':'application/json'}}}}));
  return f(u,o)}}}})();
</script>
'''
os.makedirs(f'{R}/preview/assets',exist_ok=True)
# 中身が変わるたびにURLも変わるよう、JS/CSSに中身のハッシュを付ける（ブラウザに古いものが残らないように）
import hashlib
hv=lambda f:hashlib.md5(open(f'{R}/shopify-build/{f}','rb').read()).hexdigest()[:10]
page=(head+body).replace('assets/stt-app.css"','assets/stt-app.css?v='+hv('stt-app.css')+'"').replace('assets/stt-app.js"','assets/stt-app.js?v='+hv('stt-app.js')+'"')
open(f'{R}/preview/index.html','w',encoding='utf-8').write(page+'\n</body>\n</html>\n')
# assets: stt-<path with / as -> from the repo
js=open(f'{R}/shopify-build/stt-app.js',encoding='utf-8').read()
need=set(re.findall(r"STTA\('([^']+)'",js))
works=re.findall(r"\{id:'([a-z]+)'",open(f'{R}/preview/source.html',encoding='utf-8').read())
for w in set(works):
  need.add(f'brand/logos/{w}.png')
  for i in range(0,12): need.add(f'fvpics/{w}-{i}.jpg')
  for i in range(1,7): need.add(f'picks/{w}-{i}.jpg')
  if w!='strange':
    for i in range(1,7): need.add(f'hd/{w}-{i}.jpg')
copied=0
for p in sorted(need):
  for src in (f'{R}/preview/{p}',f'{R}/{p}'):
    if os.path.exists(src):
      dst=f'{R}/preview/assets/stt-'+p.replace('/','-')
      if not os.path.exists(dst) or open(src,'rb').read()!=open(dst,'rb').read(): shutil.copyfile(src,dst)
      copied+=1;break
for f in ('stt-app.js','stt-app.css'): shutil.copyfile(f'{R}/shopify-build/{f}',f'{R}/preview/assets/{f}')
os.makedirs(f'{R}/preview/cart',exist_ok=True)
open(f'{R}/preview/cart/index.html','w',encoding='utf-8').write('''<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>カート（デモ）| Scene T Studio</title><meta name="robots" content="noindex">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111;color:#eee;font:15px/1.8 "Noto Sans JP",sans-serif;text-align:center}a{color:#fff;display:inline-block;margin-top:18px;padding:10px 22px;border:1px solid #666;border-radius:999px;text-decoration:none}</style></head>
<body><div><p>ここはプレビューです。<br>本番（shop.samansa.com）では、このあとカートに移動して決済できます。</p><a href="../">スタジオに戻る</a></div></body></html>''')
print('assets',copied,'variants',len(V))
# 本番に出す候補だけのプレビュー（preview/next.html）。中身は release/stt-app.en.js / .en.css＝本番の版＋これから反映する分。作りかけの画面は入らない
import os as _o,hashlib as _h
_r='/home/claude/scene-t-studio/release/'
if _o.path.exists(_r+'stt-app.en.js'):
    t=open('/home/claude/scene-t-studio/preview/index.html',encoding='utf-8').read()
    import re as _re
    v=_h.md5(open(_r+'stt-app.en.js','rb').read()+open(_r+'stt-app.en.css','rb').read()).hexdigest()[:8]
    t,a=_re.subn(r'assets/stt-app\.js(\?v=\w+)?','../release/stt-app.en.js?v='+v,t);t,b=_re.subn(r'assets/stt-app\.css(\?v=\w+)?','../release/stt-app.en.css?v='+v,t)
    assert a>=1 and b>=1,(a,b)
    open('/home/claude/scene-t-studio/preview/next.html','w',encoding='utf-8').write(t);print('next.html',a,b)
