/**
 * Scene T Studio 受注管理（SAMANSA Shop）
 *
 * Shopify Flow が「受注明細」に注文の明細を1行ずつ追加する。
 * このスクリプトは5分ごとに動き、まだ処理していない注文について
 *   1. 注文ごとのフォルダを作り、入稿データ（背景透明PNG）と完成イメージを保存
 *   2. 作業指示書PDF（Scene T Studio の明細1点ごとに1ページ）を作る
 *   3. 納品書PDF（発行元：設定タブの発行者）を作る
 *   4. 「受注管理」に1注文1行を追加し、通知メールを送る
 * キャンセルは Flow が「キャンセル記録」に書き、ここで受注管理の工程を「キャンセル」にする。
 *
 * 設定はシートの「設定」タブ（黄色のセル）で変える。
 */

const TAB = { manage: '受注管理', lines: '受注明細', settings: '設定', cancel: 'キャンセル記録' };
const STT_TAG = 'scene-t-studio';
// 受注明細の列（1始まり）
const L = { no: 1, date: 2, id: 3, name: 4, mail: 5, tel: 6, zip: 7, addr: 8, ship: 9, note: 10,
  title: 11, variant: 12, sku: 13, qty: 14, price: 15, shipFee: 16, total: 17, tags: 18, custom: 19,
  status: 20, done: 21 };
// 作業指示書に載せる項目（お客様に見える明細のプロパティ）の並び
const SHOW_KEYS = ['作品', 'シーン', 'プリント', '色味', '作品ロゴ', 'コピーライト'];

/* ------------------------------------------------------------------ メニュー */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Scene T Studio')
    .addItem('いま処理する', 'processPendingOrders')
    .addItem('自動処理をオンにする（5分ごと）', 'installTrigger')
    .addSeparator()
    .addItem('テスト用の注文を1件入れる', 'addTestOrder')
    .addItem('テスト注文で作業指示書を確認する（メールなし）', 'previewWorkSheet')
    .addSeparator()
    .addItem('シートを初期設定する（新しいシートで1回だけ）', 'setupSheets')
    .addItem('見た目を整える', 'applyDesign')
    .addSeparator()
    .addItem('サンプル受注を準備する（タブとパスワード欄）', 'setupInternal')
    .addToUi();
}

function installTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'processPendingOrders')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('processPendingOrders').timeBased().everyMinutes(5).create();
  toast_('自動処理をオンにしました（5分ごと）');
}

/* ------------------------------------------------------------------ 本体 */

function processPendingOrders() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const book = book_();
    const cfg = settings_(book);
    const sh = book.getSheetByName(TAB.lines);
    const last = sh.getLastRow();
    if (last >= 2) {
      const rows = sh.getRange(2, 1, last - 1, L.done).getValues();
      const groups = {};
      rows.forEach((r0, i) => {
        // Flow は空の値を「-」で送る（カンマは全角「，」に置き換えて送る）
        const r = r0.map((c, j) => j >= L.status - 1 ? c : (String(c).trim() === '-' || String(c).trim() === '(blank)' ? '' : c));
        const no = String(r[L.no - 1] || '').trim();
        if (!no || String(r[L.status - 1] || '').trim()) return;
        (groups[no] = groups[no] || []).push({ row: i + 2, v: r });
      });
      const waitMs = (Number(cfg['処理待ち時間（分）']) || 0) * 60000;
      Object.keys(groups).forEach(no => {
        const g = groups[no];
        const ordered = toDate_(g[0].v[L.date - 1]);
        if (ordered && Date.now() - ordered.getTime() < waitMs) return;
        try {
          const res = processOrder_(book, cfg, no, g);
          mark_(sh, g, res ? '処理済' : '対象外');
        } catch (e) {
          mark_(sh, g, '要確認：' + (e && e.message ? e.message : e));
          console.error(no, e && e.stack);
        }
      });
    }
    processCancellations_(book);
  } finally {
    lock.releaseLock();
  }
}

function processOrder_(book, cfg, no, g) {
  const head = g[0].v;
  const order = {
    no: no,
    date: toDate_(head[L.date - 1]) || new Date(),
    name: String(head[L.name - 1] || ''),
    mail: String(head[L.mail - 1] || ''),
    zip: String(head[L.zip - 1] || ''),
    addr: String(head[L.addr - 1] || ''),
    tel: String(head[L.tel - 1] || ''),
    shipMethod: String(head[L.ship - 1] || ''),
    note: String(head[L.note - 1] || ''),
    shipFee: num_(head[L.shipFee - 1]),
    total: num_(head[L.total - 1]),
    lines: g.map(x => ({
      title: String(x.v[L.title - 1] || ''),
      variant: String(x.v[L.variant - 1] || ''),
      sku: String(x.v[L.sku - 1] || ''),
      qty: num_(x.v[L.qty - 1]) || 1,
      price: num_(x.v[L.price - 1]),
      tags: String(x.v[L.tags - 1] || ''),
      props: parseProps_(x.v[L.custom - 1])
    }))
  };
  const stt = order.lines.filter(l => l.tags.indexOf(STT_TAG) >= 0 || l.props['_デザインID']);
  if (!stt.length) return false;

  order.shipBy = shipDate_(order.date, cfg);
  const folder = rootFolder_(book, cfg).createFolder(no + ' ' + order.name);

  // 入稿データと完成イメージを保存
  stt.forEach((l, i) => {
    const n = no.replace(/^#/, '') + '-' + (i + 1);
    l.files = {};
    [['_入稿データ（オモテ）', 'オモテ_入稿データ'], ['_入稿データ（ウラ）', 'ウラ_入稿データ'],
     ['_完成イメージ（オモテ）', 'オモテ_完成イメージ'], ['_完成イメージ（ウラ）', 'ウラ_完成イメージ'],
     ['_指示図（オモテ）', 'オモテ_指示図'], ['_指示図（ウラ）', 'ウラ_指示図']].forEach(([k, label]) => {
      const url = l.props[k];
      if (!url) return;
      const blob = UrlFetchApp.fetch(url, { muteHttpExceptions: false }).getBlob();
      const ext = (blob.getContentType() || '').indexOf('jpeg') >= 0 ? 'jpg' : 'png';
      blob.setName(n + '_' + label + '.' + ext);
      l.files[k] = { blob: blob, file: folder.createFile(blob) };
    });
  });

  const sheetPdf = folder.createFile(
    htmlPdf_(workSheetHtml_(order, stt, cfg), no + '_作業指示書.pdf'));
  const invoicePdf = folder.createFile(
    htmlPdf_(invoiceHtml_(order, cfg), no + '_納品書.pdf'));

  const qty = stt.reduce((s, l) => s + l.qty, 0);
  // 「半袖T・ホワイト / M / なし」→「半袖T・ホワイト / M」、ロゴありは「ロゴ：オモテ」のように何のことか分かる形に
  const shortVariant = v => v.split(/\s*\/\s*/).map((x, j) => j === 2 ? (x === 'なし' ? '' : 'ロゴ：' + x) : x).filter(Boolean).join(' / ');
  const summary = stt.map(l => shortVariant(l.variant) + ' ×' + l.qty + '（' + (l.props['作品'] || '') + '）').join('\n');
  const warns = [];
  stt.forEach((l, i) => checks_(l).forEach(w => warns.push((stt.length > 1 ? (i + 1) + '枚目：' : '') + w)));
  const memo = [warns.length ? '要確認：' + warns.join('／') : '', order.note, stt.length < order.lines.length ? 'ほかの商品と同時注文' : ''].filter(Boolean).join(' / ');
  const m = book.getSheetByName(TAB.manage);
  m.appendRow([no, order.date, order.name, qty, summary, order.shipBy, '未着手',
    link_(sheetPdf.getUrl(), 'PDF'), link_(folder.getUrl(), 'フォルダ'), link_(invoicePdf.getUrl(), 'PDF'), '', memo]);
  const r = m.getLastRow();
  m.getRange(r, 2).setNumberFormat('m/d H:mm');
  m.getRange(r, 6).setNumberFormat('m/d(ddd)');
  m.getRange(r, 7).setDataValidation(statusRule_());
  if (warns.length) m.getRange(r, 12).setFontColor('#c62828').setFontWeight('bold');

  notify_(cfg, order, stt, qty, sheetPdf, folder, invoicePdf);
  return true;
}

/* ------------------------------------------------------------------ キャンセル */

function processCancellations_(book) {
  const c = book.getSheetByName(TAB.cancel);
  const last = c.getLastRow();
  if (last < 2) return;
  const m = book.getSheetByName(TAB.manage);
  const rows = c.getRange(2, 1, last - 1, 5).getValues();
  rows.forEach((r, i) => {
    const no = String(r[0] || '').trim();
    if (!no || String(r[4] || '').trim()) return;
    const ml = m.getLastRow();
    const nos = ml >= 2 ? m.getRange(2, 1, ml - 1, 1).getValues().map(x => String(x[0]).trim()) : [];
    const idx = nos.indexOf(no);
    if (idx < 0) {
      // 受注管理にまだ載っていない（処理前にキャンセル）なら、明細を処理しないようにする
      const sh = book.getSheetByName(TAB.lines);
      const ll = sh.getLastRow();
      if (ll >= 2) {
        sh.getRange(2, 1, ll - 1, L.status).getValues().forEach((x, j) => {
          if (String(x[0]).trim() === no && !String(x[L.status - 1]).trim()) {
            sh.getRange(j + 2, L.status, 1, 2).setValues([['キャンセル', new Date()]]);
          }
        });
      }
      c.getRange(i + 2, 5).setValue('処理前にキャンセル');
      return;
    }
    const row = idx + 2;
    m.getRange(row, 7).setValue('キャンセル');
    const memo = String(m.getRange(row, 12).getValue() || '');
    const why = String(r[2] || '').trim();
    m.getRange(row, 12).setValue([memo, 'キャンセル ' + fmt_(toDate_(r[1]) || new Date(), 'M/d H:mm') + (why ? '（' + why + '）' : '')].filter(Boolean).join(' / '));
    c.getRange(i + 2, 5).setValue('反映済');
  });
}

/* ------------------------------------------------------------------ PDF */

/** 作業指示書（1枚＝1ページ）。注文の基本情報 → 完成イメージ（オモテ・ウラの寸法入り）→ 注意書き */
function workSheetHtml_(order, stt, cfg) {
  const showPrice = String(cfg['価格を作業指示書に載せる'] || '') === 'はい';
  const file = (l, k) => l.files && l.files[k] ? l.files[k].blob : null;
  const src = b => b ? 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) : '';
  const noPrice = s => String(s || '').replace(/（\+?¥[\d,]+）/g, '').trim();
  const pages = stt.map((l, i) => {
    const v = l.variant.split(/\s*\/\s*/), bc = (v[0] || '').split('・');
    const pr = String(l.props['プリント'] || '');
    const fw = (pr.match(/幅\s*約?\s*([\d.]+)\s*cm/) || [])[1] || '';
    const fn = (pr.match(/首元から\s*([\d.]+)\s*cm/) || [])[1] || '';
    const pos = pr.split('・')[0] || 'センター';
    const logoF = noPrice(l.props['作品ロゴ（オモテ）'] || (l.props['作品ロゴ'] && l.props['作品ロゴ'] !== 'なし' ? l.props['作品ロゴ'] : ''));
    const logoB = noPrice(l.props['作品ロゴ（ウラ）']);
    const bw = (logoB.match(/幅\s*([\d.]+)\s*cm/) || [])[1] || '';
    const bn = (logoB.match(/首元から\s*([\d.]+)\s*cm/) || [])[1] || '';
    const fp = file(l, '_入稿データ（オモテ）'), bp = file(l, '_入稿データ（ウラ）');
    const imgF = src(file(l, '_指示図（オモテ）') || file(l, '_完成イメージ（オモテ）'));
    const imgB = src(file(l, '_指示図（ウラ）') || file(l, '_完成イメージ（ウラ）'));
    const row = (k, val) => '<tr><th>' + k + '</th><td colspan="3">' + val + '</td></tr>';
    const warns = checks_(l);
    const rule = String(l.props['作品'] || '') === 'ストレンジ'
      ? '<p class="rule">ストレンジ：写真は切らずに場面の全体を、フルカラー（モノクロ・色の調整なし）で使う決まりです。入稿データが場面の全体・元の色のままか確認してからプリントしてください。</p>' : '';
    // フェードブラックは製品洗い加工のボディ（United Athle 4230 半袖／4231 ロンT／5267 スウェット）。メーカーはインクジェットを推奨していない
    const FADE = { '半袖T': '4230-01', 'ロンT': '4231-01', 'スウェット': '5267-01' };
    // フェードホワイト（United Athle 4230 半袖／4231 ロンT・カラー0958）も同じ扱い
    const isFW = /フェードホワイト/.test(l.variant || '');
    const fadeRule = /フェード/.test(l.variant || '')
      ? '<p class="rule">' + (isFW ? 'フェードホワイト' : 'フェードブラック') + '（製品洗い・United Athle ' + (FADE[bc[0]] || '4230／4231／5267') + '・カラー' + (isFW ? '0958' : '0959') + '）：インクジェットは色ムラや洗濯でのはがれが出やすいボディです。前処理をしっかり行い、仕上がりを確認してから出荷してください。</p>' : '';
    const alert = warns.length ? '<div class="alert"><b>要確認</b>　' + warns.map(esc_).join('<br>') + '<br>プリントする前に、注文内容と入稿データを確認してください。</div>' : '';
    const info =
      '<tr><th>注文番号</th><td><b>' + esc_(order.no) + '</b>' + (stt.length > 1 ? '（' + (i + 1) + ' / ' + stt.length + ' 枚目）' : '') + '</td>' +
      '<th>出荷予定</th><td><b class="r">' + fmt_(order.shipBy, 'yyyy/MM/dd（E）') + '</b></td></tr>' +
      row('ボディ', '<b>' + esc_(bc[0] || '') + '・' + esc_(bc[1] || '') + '・' + esc_(v[1] || '') + 'サイズ　×' + l.qty + '枚</b>') +
      row('作品', '<b>' + esc_(l.props['作品'] || '') + '</b>' + (l.props['コピーライト'] ? '　<span class="g">' + esc_(l.props['コピーライト']) + '</span>' : '')) +
      row('色味', esc_(l.props['色味'] || '')) +
      row('入稿データ', [fp && 'オモテ：' + esc_(fp.getName()), bp && 'ウラ：' + esc_(bp.getName())].filter(Boolean).join('<br>') || '—') +
      row('お客様', esc_(order.name) + ' 様　<span class="g">受注 ' + fmt_(order.date, 'yyyy/MM/dd HH:mm') + '　' + esc_(l.props['_デザインID'] || '') + '</span>') +
      (showPrice ? row('単価', yen_(l.price) + '（税込）') : '') +
      (order.note ? row('注文メモ', esc_(order.note)) : '');
    const front = '<td><p class="side">オモテ</p>' + (imgF ? '<img src="' + imgF + '">' : '<div class="none"></div>') +
      '<p class="red">①オモテ<br>サイズ：W' + esc_(fw) + 'cm・' + esc_(pos) + '<br>首元から：↓' + esc_(fn) + 'cm' +
      '</p></td>';
    const back = '<td><p class="side">ウラ</p>' + (logoB
      ? (imgB ? '<img src="' + imgB + '">' : '<div class="none"></div>') +
        '<p class="red">②ウラ<br>サイズ：W' + esc_(bw) + 'cm・' + (Number(bn) <= 5 ? '首の後ろ' : '背中の中央') + '<br>首元から：↓' + esc_(bn) + 'cm</p>'
      : '<div class="none">プリントなし</div>') + '</td>';
    return '<section class="page">' +
      '<table class="top"><tr><td><h1>作業指示書</h1></td><td class="shop">' + esc_(cfg['店名'] || '') + '</td></tr></table>' +
      alert + '<table class="info">' + info + '</table>' + rule + fadeRule +
      '<p class="bar">完成イメージ（お客様がサイトで見た画面）</p>' +
      '<div class="box"><table class="faces"><tr>' + front + back + '</tr></table>' +
      '<p class="foot">※位置は首元（襟付け根の中央）からデザインの上端まで。左右の指定がなければ中央合わせ。イメージと数値が違う場合は数値を優先。全サイズ同位置・同寸。</p></div>' +
      '<p class="checks">□ プリント　　□ 検品　　□ 梱包　　□ 発送　　担当：＿＿＿＿＿＿</p>' +
      '</section>';
  }).join('');
  return '<html><head><meta charset="utf-8"><style>' +
    'body{font-family:"Noto Sans JP","Hiragino Sans",sans-serif;color:#222;margin:0;font-size:11px;line-height:1.55}' +
    '.page{padding:28px 34px;page-break-after:always}.page:last-child{page-break-after:auto}' +
    'table{border-collapse:collapse;width:100%}td,th{vertical-align:top;text-align:left}' +
    '.top h1{font-size:18px;margin:0}.top .shop{text-align:right;font-size:9px;color:#888;vertical-align:bottom}' +
    '.info{margin-top:10px;border-top:1px solid #ccc}.info th,.info td{vertical-align:middle}.info th{width:90px;white-space:nowrap;background:#f2f2f2;font-weight:700;padding:5px 8px;border-bottom:1px solid #ccc}.info td{padding:5px 10px;border-bottom:1px solid #ccc}' +
    '.g{color:#888;font-size:10px}.r{color:#c62828}' +
    '.bar{margin:16px 0 0;background:#eee;padding:7px 10px;font-weight:700;font-size:11.5px}' +
    '.box{border:1px solid #555;padding:10px 14px 8px}' +
    '.faces td{width:50%;text-align:center;padding:0 6px}.side{margin:0 0 4px;font-weight:700;font-size:13px}' +
    '.faces img{width:100%;max-height:300px;object-fit:contain}.none{height:200px;line-height:200px;color:#bbb;font-weight:700}' +
    '.red{text-align:left;color:#c62828;font-weight:700;margin:8px 0 0 18px;line-height:1.7;font-size:11.5px}' +
    '.foot{margin:14px 0 0;font-size:8.5px;color:#555}' +
    '.checks{margin:12px 0 0;font-size:11.5px}' +
    '.alert{margin:10px 0 0;border:2px solid #c62828;color:#c62828;padding:8px 12px;font-size:11.5px;line-height:1.6}' +
    '.rule{margin:8px 0 0;border-left:4px solid #c62828;padding:4px 10px;color:#c62828;font-weight:700;font-size:10.5px;line-height:1.6}' +
    '</style></head><body>' + pages + '</body></html>';
}

/**
 * スタジオを通らない注文や、料金とデザインが合わない注文を見つける（細工された注文の保険）。
 * 返すのは「要確認」の理由の一覧。問題がなければ空。
 */
function checks_(l) {
  const w = [];
  const p = l.props || {};
  if (!p['_デザインID'] || !p['_入稿データ（オモテ）']) w.push('入稿データがありません（スタジオを通っていない注文の可能性）');
  const vl = (String(l.variant || '').split(/\s*\/\s*/)[2] || '').trim();
  const hasBack = !!p['_入稿データ（ウラ）'];
  const lf = String(p['作品ロゴ（オモテ）'] || p['作品ロゴ'] || '').trim();
  const hasFrontLogo = !!lf && lf !== 'なし' && !/^ウラ/.test(lf);
  if (hasBack && vl !== 'ウラ') w.push('ウラのプリントがあるのに、商品は「' + (vl || 'なし') + '」（料金が合いません）');
  if (!hasBack && vl === 'ウラ') w.push('商品はウラありなのに、ウラの入稿データがありません');
  if (hasFrontLogo && !hasBack && vl !== 'オモテ') w.push('オモテに作品ロゴがあるのに、商品は「' + (vl || 'なし') + '」（料金が合いません）');
  return w;
}

/** 入稿データ（PNG）の縦横比から高さ(cm)を出す。PNG 以外は空 */
function heightCm_(blob, widthCm) {
  try {
    if (!blob || !widthCm) return '';
    const b = blob.getBytes();
    if (b.length < 24 || (b[1] & 255) !== 0x50) return '';
    const u32 = o => ((b[o] & 255) * 16777216) + ((b[o + 1] & 255) << 16) + ((b[o + 2] & 255) << 8) + (b[o + 3] & 255);
    const w = u32(16), h = u32(20);
    return w ? String(Math.round(Number(widthCm) * h / w * 2) / 2) : '';
  } catch (e) { return ''; }
}

function invoiceHtml_(order, cfg) {
  const items = order.lines.map(l => ({ name: l.title + (l.variant ? '（' + l.variant + '）' : ''), qty: l.qty, price: l.price, amount: l.qty * l.price }));
  const sub = items.reduce((s, x) => s + x.amount, 0);
  const total = order.total || (sub + order.shipFee);
  const discount = total - sub - order.shipFee; // 割引があればマイナスになる
  const tax = Math.floor(total * 10 / 110);
  const issuer = [cfg['発行者名'], cfg['発行者住所'], cfg['発行者電話'] ? 'TEL ' + cfg['発行者電話'] : '', cfg['登録番号'] ? '登録番号 ' + cfg['登録番号'] : '']
    .filter(Boolean).map(esc_).join('<br>');
  const rows = items.map(x => '<tr><td>' + esc_(x.name) + '</td><td class="r">' + x.qty + '</td><td class="r">' + yen_(x.price) + '</td><td class="r">' + yen_(x.amount) + '</td></tr>').join('');
  return '<html><head><meta charset="utf-8"><style>' +
    'body{font-family:"Noto Sans JP",sans-serif;color:#111;margin:0;padding:40px 46px;font-size:11px}' +
    'h1{font-size:22px;letter-spacing:.3em;text-align:center;margin:0 0 26px}' +
    '.top{display:flex;justify-content:space-between;margin-bottom:20px}.to{font-size:15px;border-bottom:1px solid #111;padding-bottom:4px;min-width:260px}' +
    '.from{text-align:right;line-height:1.7}.meta{line-height:1.8}' +
    'table{border-collapse:collapse;width:100%;margin-top:14px}th{background:#f0eee9;font-weight:500}th,td{border:1px solid #ccc;padding:6px 8px}' +
    '.r{text-align:right;white-space:nowrap}.sum{width:46%;margin-left:auto}.sum th{text-align:left;width:50%}' +
    '.total td,.total th{font-size:13px;font-weight:700}.foot{margin-top:26px;color:#555;line-height:1.7}' +
    '</style></head><body>' +
    '<h1>納品書</h1>' +
    '<div class="top"><div><p class="to">' + esc_(order.name) + ' 様</p>' +
      '<p class="meta">注文番号：' + esc_(order.no) + '<br>注文日：' + fmt_(order.date, 'yyyy年M月d日') + '<br>発行日：' + fmt_(new Date(), 'yyyy年M月d日') + '</p></div>' +
      '<div class="from">' + issuer + '</div></div>' +
    '<p>下記のとおり納品いたします。</p>' +
    '<table><tr><th>品名</th><th class="r">数量</th><th class="r">単価（税込）</th><th class="r">金額（税込）</th></tr>' + rows + '</table>' +
    '<table class="sum">' +
      '<tr><th>小計</th><td class="r">' + yen_(sub) + '</td></tr>' +
      '<tr><th>送料</th><td class="r">' + yen_(order.shipFee) + '</td></tr>' +
      (discount < 0 ? '<tr><th>割引</th><td class="r">−' + yen_(-discount) + '</td></tr>' : '') +
      '<tr class="total"><th>合計（税込）</th><td class="r">' + yen_(total) + '</td></tr>' +
      '<tr><th>（うち消費税10%対象 ' + yen_(total) + '）</th><td class="r">消費税 ' + yen_(tax) + '</td></tr>' +
    '</table>' +
    '<p class="foot">ご注文ごとにプリントする受注生産の商品のため、お客様都合による返品・交換・キャンセルはお受けできません（不良品を除く）。<br>' +
      'お問い合わせ：' + esc_(cfg['問い合わせメール'] || '') + '</p>' +
    '</body></html>';
}

function htmlPdf_(html, name) {
  return Utilities.newBlob(html, 'text/html', name.replace(/\.pdf$/, '.html')).getAs('application/pdf').setName(name);
}

/* ------------------------------------------------------------------ 通知 */

// テスト確認用：true の間は通知メールを送らない
let SKIP_NOTIFY_ = false;

function notify_(cfg, order, stt, qty, sheetPdf, folder, invoicePdf) {
  if (SKIP_NOTIFY_) return;
  const to = String(cfg['通知メール'] || '').trim();
  if (!to) return;
  const body = [
    'Scene T Studio に新しい注文が入りました。', '',
    '注文番号：' + order.no,
    'お客様名：' + order.name + ' 様',
    '受注日時：' + fmt_(order.date, 'yyyy/MM/dd HH:mm'),
    '出荷予定：' + fmt_(order.shipBy, 'yyyy/MM/dd（E）'),
    '枚数：' + qty + ' 枚', '',
    stt.map(l => '・' + l.variant + ' ×' + l.qty + '　' + (l.props['作品'] || '') + '　' + (l.props['プリント'] || '')).join('\n'), '',
    '作業指示書：' + sheetPdf.getUrl(),
    '入稿データ：' + folder.getUrl(),
    '納品書：' + invoicePdf.getUrl(), '',
    '受注管理：' + SpreadsheetApp.getActiveSpreadsheet().getUrl()
  ].join('\n');
  MailApp.sendEmail({
    to: to,
    subject: '【Scene T Studio】新しい注文 ' + order.no + '（' + qty + '枚）',
    body: body,
    attachments: [sheetPdf.getBlob()]
  });
}

/* ------------------------------------------------------------------ 見た目 */

const STATUS = [
  ['未着手', '#eeeeee', '#555555'],
  ['プリント中', '#fff1c2', '#7a5b00'],
  ['プリント済', '#dce8fd', '#1a4fb3'],
  ['発送済', '#dcf1e3', '#1e7a3c'],
  ['キャンセル', '#fbe0de', '#b3261e']
];
function statusRule_() {
  return SpreadsheetApp.newDataValidation().requireValueInList(STATUS.map(s => s[0]), true).setAllowInvalid(false).build();
}

/** 4つのタブの見た目を整える（何度実行してもよい） */
function applyDesign() {
  const book = book_();
  const FONT = 'Noto Sans JP', INK = '#1f1f1f', LINE = '#e6e3dd', SUB = '#7a7a7a';
  const solid = SpreadsheetApp.BorderStyle.SOLID;
  const base = (sh, cols) => {
    if (sh.getMaxColumns() > cols) sh.deleteColumns(cols + 1, sh.getMaxColumns() - cols);
    const rows = sh.getMaxRows();
    sh.getRange(1, 1, rows, cols).setFontFamily(FONT).setFontSize(10).setFontColor(INK).setVerticalAlignment('middle');
    sh.getRange(1, 1, 1, cols).setBackground(INK).setFontColor('#ffffff').setFontWeight('bold').setBorder(false, false, false, false, false, false);
    sh.setRowHeight(1, 36);
    sh.setFrozenRows(1);
    return rows;
  };

  // 受注管理
  const m = book.getSheetByName(TAB.manage);
  const mr = base(m, 12);
  m.setHiddenGridlines(true);
  m.setRowHeights(2, mr - 1, 44);
  [106, 106, 138, 53, 266, 106, 120, 80, 88, 80, 97, 190].forEach((w, i) => m.setColumnWidth(i + 1, w));
  const al = ['left', 'center', 'left', 'center', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'left'];
  al.forEach((a, i) => m.getRange(1, i + 1, mr, 1).setHorizontalAlignment(a));
  m.getRange(2, 1, mr - 1, 1).setFontWeight('bold');
  m.getRange(2, 5, mr - 1, 1).setWrap(true).setFontSize(9);
  m.getRange(2, 12, mr - 1, 1).setWrap(true).setFontSize(9).setFontColor(SUB);
  m.getRange(2, 8, mr - 1, 3).setFontColor('#1a73e8').setFontLine('none');
  m.getRange(2, 2, mr - 1, 1).setNumberFormat('m/d H:mm');
  m.getRange(2, 6, mr - 1, 1).setNumberFormat('m/d(ddd)');
  m.getRange(2, 11, mr - 1, 1).setNumberFormat('m/d');
  m.getRange(2, 1, mr - 1, 12).setBorder(false, false, true, false, false, true, LINE, solid);
  // 工程のプルダウンは注文がある行だけ
  m.getRange(2, 7, mr - 1, 1).clearDataValidations();
  const last = m.getLastRow();
  if (last >= 2) m.getRange(2, 7, last - 1, 1).setDataValidation(statusRule_());
  m.getRange(2, 11, mr - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(true).build());
  const g = m.getRange(2, 7, mr - 1, 1);
  const rowsAF = m.getRange(2, 1, mr - 1, 6), rowsHL = m.getRange(2, 8, mr - 1, 5);
  const rules = STATUS.map(s => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(s[0])
    .setBackground(s[1]).setFontColor(s[2]).setBold(true).setRanges([g]).build());
  rules.push(
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$G2="キャンセル"').setFontColor('#aaaaaa').setStrikethrough(true).setRanges([rowsAF, rowsHL]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$G2="発送済"').setFontColor('#9a9a9a').setRanges([rowsAF, rowsHL]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND($F2<>"",$F2<=TODAY()+1,$G2<>"発送済",$G2<>"キャンセル")').setFontColor('#c2410c').setBold(true).setRanges([m.getRange(2, 6, mr - 1, 1)]).build()
  );
  m.setConditionalFormatRules(rules);
  m.setTabColor(INK);

  // 受注明細（Flow が書き込む元データ）
  const l = book.getSheetByName(TAB.lines);
  const lr = base(l, 21);
  l.setRowHeights(2, lr - 1, 28);
  l.getRange(2, 1, lr - 1, 21).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
  [80, 130, 110, 110, 170, 110, 80, 220, 90, 140, 200, 170, 130, 46, 70, 60, 70, 160, 360, 110, 120].forEach((w, i) => l.setColumnWidth(i + 1, w));
  l.getRange(1, 20, lr, 2).setBackground(null);
  l.getRange(1, 20, 1, 2).setBackground('#4a4a4a');
  l.setTabColor('#9a9a9a');

  // 設定
  const st = book.getSheetByName(TAB.settings);
  const sr = base(st, 3);
  st.setHiddenGridlines(true);
  st.setRowHeights(2, sr - 1, 34);
  [200, 360, 500].forEach((w, i) => st.setColumnWidth(i + 1, w));
  const used = Math.max(st.getLastRow(), 2);
  st.getRange(2, 1, used - 1, 1).setFontWeight('bold');
  st.getRange(2, 3, used - 1, 1).setWrap(true).setFontSize(9).setFontColor(SUB);
  st.getRange(2, 1, used - 1, 3).setBorder(false, false, true, false, false, true, LINE, solid);
  st.setTabColor('#c9a227');

  // キャンセル記録
  const c = book.getSheetByName(TAB.cancel);
  const cr = base(c, 5);
  c.setHiddenGridlines(true);
  c.setRowHeights(2, cr - 1, 34);
  [100, 140, 160, 150, 140].forEach((w, i) => c.setColumnWidth(i + 1, w));
  c.getRange(2, 1, cr - 1, 5).setBorder(false, false, true, false, false, true, LINE, solid);
  c.setTabColor('#b3261e');

  toast_('見た目を整えました');
}

/* ------------------------------------------------------------------ 初期設定 */

/** 空のスプレッドシートに、受注管理・受注明細・設定・キャンセル記録の4タブを作る（既にあるタブは触らない） */
function setupSheets() {
  const book = book_();
  book.setSpreadsheetTimeZone('Asia/Tokyo');
  const dark = '#1f1f1f';
  const head = (sh, cols, widths) => {
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setFontColor('#ffffff').setBackground(dark).setVerticalAlignment('middle');
    sh.setFrozenRows(1);
    (widths || []).forEach((w, i) => w && sh.setColumnWidth(i + 1, w));
  };
  const tab = (name, i) => {
    let sh = book.getSheetByName(name);
    if (sh) return { sh: sh, fresh: false };
    const blank = book.getSheets().length === 1 && book.getSheets()[0].getLastRow() === 0 && !Object.values(TAB).includes(book.getSheets()[0].getName());
    sh = blank ? book.getSheets()[0].setName(name) : book.insertSheet(name, i);
    return { sh: sh, fresh: true };
  };

  const m = tab(TAB.manage, 0);
  if (m.fresh) {
    head(m.sh, ['注文番号', '受注日時', 'お客様名', '枚数', '内容', '出荷予定', '工程', '作業指示書', '入稿データ', '納品書', '発送日', 'メモ'],
      [80, 115, 110, 45, 180, 95, 85, 75, 75, 75, 85, 125]);
    const sh = m.sh;
    sh.setRowHeight(1, 32);
    sh.getRange('B2:B').setNumberFormat('yyyy/mm/dd hh:mm');
    sh.getRange('F2:F').setNumberFormat('yyyy/mm/dd(ddd)');
    sh.getRange('K2:K').setNumberFormat('yyyy/mm/dd');
    sh.getRange('E2:E').setWrap(true);
    sh.getRange('L2:L').setWrap(true);
    sh.getRange('D1:D').setHorizontalAlignment('center');
    sh.getRange('H2:J').setHorizontalAlignment('center');
    sh.getRange('A2:L').setVerticalAlignment('middle');
    sh.getRange('G2:G').setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(['未着手', 'プリント中', 'プリント済', '発送済', 'キャンセル'], true).setAllowInvalid(false).build());
    sh.getRange('K2:K').setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(true).build());
    const all = sh.getRange('A2:L'), f = sh.getRange('F2:F');
    sh.setConditionalFormatRules([
      SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$G2="キャンセル"').setBackground('#fadede').setStrikethrough(true).setRanges([all]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$G2="発送済"').setFontColor('#999999').setRanges([all]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND($F2<>"",$F2<=TODAY()+1,$G2<>"発送済",$G2<>"キャンセル")').setBackground('#ffeebf').setBold(true).setRanges([f]).build()
    ]);
    sh.setTabColor(dark);
  }

  const l = tab(TAB.lines, 1);
  if (l.fresh) {
    head(l.sh, ['注文番号', '注文日時', '注文ID', 'お客様名', 'メール', '電話番号', '郵便番号', '配送先住所', '配送方法', '注文メモ',
      '商品名', 'バリエーション', 'SKU', '数量', '単価', '送料', '注文合計', '商品タグ', 'カスタム内容', '処理状況', '処理日時']);
    l.sh.setColumnWidth(19, 360);
  }

  const st = tab(TAB.settings, 2);
  if (st.fresh) {
    const rows = [
      ['項目', '設定値', '説明'],
      ['店名', 'SAMANSA Shop｜Scene T Studio', '作業指示書の右上に入ります'],
      ['保存フォルダID', '', '空欄なら初回の処理でマイドライブに「Scene T Studio 受注データ」フォルダを作り、ここにIDを書き込みます'],
      ['通知メール', 'goods_samansa@samansa.com', '新しい注文が入ると、作業指示書PDFを付けてこのアドレスへ送ります（複数はカンマ区切り）。空欄なら送りません'],
      ['出荷までの営業日数', 7, '受注日の翌営業日から数えます。土日と下の休業日を除きます'],
      ['当日扱いの締め時刻（時）', 12, 'この時刻より前の注文は、受注日を1日目として数えます'],
      ['休業日', '2026/12/29, 2026/12/30, 2026/12/31, 2027/01/01, 2027/01/02, 2027/01/03', '出荷予定から除く日。年/月/日をカンマ区切りで'],
      ['処理待ち時間（分）', 3, '注文の明細がすべて届くまで待つ時間'],
      ['価格を作業指示書に載せる', 'いいえ', '「はい」で単価を載せます'],
      ['', '', ''],
      ['発行者名', '株式会社SAMANSA', '納品書の発行元'],
      ['発行者住所', '〒105-0001 東京都港区虎ノ門4-1-40 江戸見坂森ビル5階', '2026年11月2日からの本社住所（移転のお知らせより）'],
      ['発行者電話', '', '空欄なら納品書に載せません'],
      ['登録番号', '', '適格請求書発行事業者の登録番号（T＋13桁）。空欄なら納品書に載せません'],
      ['問い合わせメール', 'customer@samansa.com', '納品書の下に入ります'],
      ['入力欄の見かた', '黄色のセル', '黄色のセルが変更できる設定値です']
    ];
    const sh = st.sh;
    sh.getRange(1, 1, rows.length, 3).setValues(rows);
    head(sh, rows[0], [220, 380, 520]);
    sh.getRange('B7').setNumberFormat('@').setValue(rows[6][1]);
    sh.getRange('B2:B9').setBackground('#fff8bf');
    sh.getRange('B11:B16').setBackground('#fff8bf');
    sh.getRange('B2:B16').setHorizontalAlignment('left');
    sh.getRange('C2:C16').setWrap(true).setFontColor('#666666');
    sh.getRange('B9').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['はい', 'いいえ'], true).build());
  }

  const c = tab(TAB.cancel, 3);
  if (c.fresh) head(c.sh, ['注文番号', 'キャンセル日時', '理由', '注文ID', '反映'], [140, 140, 140, 140, 140]);

  applyDesign();
  book.setActiveSheet(book.getSheetByName(TAB.manage));
  toast_('シートを用意しました。次に「自動処理をオンにする」を選んでください');
}

/* ------------------------------------------------------------------ テスト */

function addTestOrder() {
  const book = book_();
  const sh = book.getSheetByName(TAB.lines);
  const no = '#TEST-' + fmt_(new Date(), 'MMddHHmm');
  const old = new Date(Date.now() - 60 * 60000);
  const sample = 'https://cdn.shopify.com/s/files/1/0987/6868/3372/files/stt-picks-curfew-6.jpg';
  const mock = 'https://cdn.shopify.com/s/files/1/0987/6868/3372/files/stt-tees-short-black.png';
  const guide = 'https://cdn.shopify.com/s/files/1/0987/6868/3372/files/stt-sample-guide-front.png';
  const custom = ['作品: リッチーとの1日', 'シーン: おすすめ', 'プリント: センター・幅 約28cm・首元から8cm・16:9',
    '色味: カラー・濃さ85%', '作品ロゴ: なし', 'コピーライト: ©2012 FUZZY LOGIC PICTURES',
    '_入稿データ（オモテ）: ' + sample, '_完成イメージ（オモテ）: ' + mock, '_指示図（オモテ）: ' + guide, '_デザインID: STT-TEST'].join(' || ');
  sh.appendRow([no, old, 'test', 'テスト 太郎', 'test@example.com', '', '150-0002', '東京都渋谷区（テスト）', '通常配送',
    'テスト注文（あとで消す）', 'Scene T Studio オーダーTシャツ', '半袖T・ブラック / L / なし', 'STT-SS-BK-L-N', 1, 4400, 600, 5000,
    STT_TAG + ', 受注生産', custom]);
  toast_('テスト用の注文 ' + no + ' を入れました。「いま処理する」で処理できます');
}

/** テスト注文を1件入れて、すぐ処理する（受注管理に1行・フォルダ・作業指示書・納品書ができる）。通知メールは送らない */
function previewWorkSheet() {
  SKIP_NOTIFY_ = true;
  addTestOrder();
  SpreadsheetApp.flush();
  processPendingOrders();
  toast_('テスト注文で作業指示書を作りました（メールは送っていません）。受注管理のいちばん下の行です');
}

/* ------------------------------------------------------------------ 共通 */

// このスクリプトはシートに付いている（拡張機能 > Apps Script）。シートをコピーすればスクリプトも一緒に移る
function book_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function settings_(book) {
  const sh = book.getSheetByName(TAB.settings);
  const out = {};
  sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 2).getValues().forEach(r => {
    if (r[0]) out[String(r[0]).trim()] = r[1];
  });
  return out;
}

function rootFolder_(book, cfg) {
  const id = String(cfg['保存フォルダID'] || '').trim();
  if (id) return DriveApp.getFolderById(id);
  const f = DriveApp.createFolder('Scene T Studio 受注データ');
  const sh = book.getSheetByName(TAB.settings);
  const keys = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => String(r[0]).trim());
  sh.getRange(keys.indexOf('保存フォルダID') + 2, 2).setValue(f.getId());
  cfg['保存フォルダID'] = f.getId();
  return f;
}

/** 受注日（締め時刻以降は翌日）から、土日と休業日を除いて N 営業日後 */
function shipDate_(ordered, cfg) {
  const n = Number(cfg['出荷までの営業日数']) || 0;
  const cutoff = Number(cfg['当日扱いの締め時刻（時）']);
  const holidays = String(cfg['休業日'] || '').split(/[,、\s]+/).filter(Boolean).map(s => {
    const d = new Date(s.replace(/-/g, '/'));
    return isNaN(d) ? '' : fmt_(d, 'yyyy/MM/dd');
  });
  const d = new Date(fmt_(ordered, 'yyyy/MM/dd'));
  if (Number(fmt_(ordered, 'H')) >= (isNaN(cutoff) ? 24 : cutoff)) d.setDate(d.getDate() + 1);
  const off = x => x.getDay() === 0 || x.getDay() === 6 || holidays.indexOf(fmt_(x, 'yyyy/MM/dd')) >= 0;
  let k = 0;
  while (k < n) {
    d.setDate(d.getDate() + 1);
    if (!off(d)) k++;
  }
  while (off(d)) d.setDate(d.getDate() + 1);
  return d;
}

/** "キー: 値 || キー: 値" を { キー: 値 } に */
function parseProps_(s) {
  const out = {};
  String(s || '').split(/\s*\|\|\s*/).forEach(p => {
    const i = p.indexOf(':');
    if (i <= 0) return;
    const k = p.slice(0, i).trim();
    const v = p.slice(i + 1).trim();
    if (k && v) out[k] = v;
  });
  return out;
}

function mark_(sh, g, status) {
  g.forEach(x => sh.getRange(x.row, L.status, 1, 2).setValues([[status, new Date()]]));
}

function toDate_(v) {
  if (v instanceof Date) return v;
  if (!v) return null;
  const d = new Date(String(v));
  return isNaN(d) ? null : d;
}

function num_(v) {
  const n = Number(String(v == null ? '' : v).replace(/[^\d.\-]/g, ''));
  return isNaN(n) ? 0 : n;
}

function link_(url, label) { return '=HYPERLINK("' + url + '","' + (label || '開く') + '")'; }
function fmt_(d, p) { return Utilities.formatDate(d, 'Asia/Tokyo', p).replace(/（(Sun|Mon|Tue|Wed|Thu|Fri|Sat)）/, (m, e) => '（' + { Sun: '日', Mon: '月', Tue: '火', Wed: '水', Thu: '木', Fri: '金', Sat: '土' }[e] + '）'); }
function yen_(n) { return '¥' + Math.round(n).toLocaleString('ja-JP'); }
function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function tr_(k, v) { return '<tr><th>' + esc_(k) + '</th><td>' + (String(v).indexOf('<br>') >= 0 ? v : esc_(v)) + '</td></tr>'; }
function toast_(msg) { try { SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'Scene T Studio', 6); } catch (e) { console.log(msg); } }

/* ------------------------------------------------------------------ サンプル受注（無料・カートなし）
   Shopify のサンプル用ページ（/pages/scene-t-studio-sample、短いURL /scenetstudio/sample）から、パスワードつきで直接ここへ送られてくる。
   ・パスワードは「設定」タブの「サンプル用パスワード」（旧名「社内受注パスワード」も読む）。空なら受け付けない
   ・注文は「サンプル」タブに1件1行（番号は SMP-0001 から）。普通の注文（受注管理）とは混ぜない
   ・入稿データ・完成イメージ・指示図は保存フォルダの「サンプル」フォルダへ。作業指示書PDFも作り、通知メールを送る
   ・このスクリプトを「ウェブアプリ」としてデプロイして使う（実行するユーザー：自分／アクセス：全員）。
     デプロイのURLを Shopify のテーマ（サンプル用ページのセクション設定「社内受注の送信先」）に入れる */
const INT_TAB = 'サンプル';
const INT_PW_KEYS = ['サンプル用パスワード', '社内受注パスワード'];
const INT_HEAD = ['注文番号', '受付日時', '名前', '枚数', '内容', '出荷予定', '工程', '作業指示書', 'フォルダ', 'メモ'];

function doGet() {
  return ContentService.createTextOutput('Scene T Studio サンプル受注：受付中');
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad request' }); }
  const book = book_(), cfg = settings_(book), pw = String(INT_PW_KEYS.map(k => cfg[k]).find(v => String(v || '').trim()) || '').trim();
  if (!pw || String(d.pw || '') !== pw) { Utilities.sleep(800); return json_({ ok: false, error: 'password' }); }
  if (d.action === 'auth') return json_({ ok: true });
  if (d.action !== 'order') return json_({ ok: false, error: 'bad action' });
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return json_({ ok: true, no: internalOrder_(book, cfg, d) });
  } catch (err) {
    console.error(err && err.stack);
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function intSheet_(book) {
  let sh = book.getSheetByName(INT_TAB);
  if (!sh) {
    sh = book.insertSheet(INT_TAB);
    sh.getRange(1, 1, 1, INT_HEAD.length).setValues([INT_HEAD]).setFontWeight('bold').setBackground('#f3f1ec');
    sh.setFrozenRows(1);
    [110, 110, 120, 50, 320, 100, 90, 90, 90, 260].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  }
  return sh;
}

function internalOrder_(book, cfg, d) {
  const name = String(d.name || '').trim().slice(0, 60);
  if (!name) throw new Error('名前がありません');
  const sh = intSheet_(book);
  const no = 'SMP-' + ('000' + sh.getLastRow()).slice(-4);
  const props = d.props || {};
  const files = d.files || {};
  props['_デザインID'] = props['_デザインID'] || no;
  const line = {
    title: 'Scene T Studio（サンプル）', variant: String(d.variant || ''), sku: '', qty: Math.max(1, Math.min(50, Number(d.qty) || 1)),
    price: 0, tags: STT_TAG, props: props, files: {}
  };
  const order = { no: no, date: new Date(), name: name, note: String(d.note || '').slice(0, 300), lines: [line] };
  order.shipBy = shipDate_(order.date, cfg);

  const root = rootFolder_(book, cfg);
  const it = root.getFoldersByName('サンプル');
  const parent = it.hasNext() ? it.next() : root.createFolder('サンプル');
  const folder = parent.createFolder(no + ' ' + name);
  [['_入稿データ（オモテ）', 'オモテ_入稿データ'], ['_入稿データ（ウラ）', 'ウラ_入稿データ'],
   ['_完成イメージ（オモテ）', 'オモテ_完成イメージ'], ['_完成イメージ（ウラ）', 'ウラ_完成イメージ'],
   ['_指示図（オモテ）', 'オモテ_指示図'], ['_指示図（ウラ）', 'ウラ_指示図']].forEach(([k, label]) => {
    const b64 = files[k];
    if (!b64) return;
    const blob = Utilities.newBlob(Utilities.base64Decode(String(b64).replace(/^data:[^,]*,/, '')), 'image/png', no + '_' + label + '.png');
    const file = folder.createFile(blob);
    line.files[k] = { blob: blob, file: file };
    props[k] = file.getUrl();
  });
  if (props._design) folder.createFile(no + '_design.json', String(props._design), 'application/json');

  const sheetPdf = folder.createFile(htmlPdf_(workSheetHtml_(order, [line], cfg), no + '_作業指示書.pdf'));
  const shortVariant = v => v.split(/\s*\/\s*/).map((x, j) => j === 2 ? (x === 'なし' ? '' : 'ロゴ：' + x) : x).filter(Boolean).join(' / ');
  const summary = shortVariant(line.variant) + ' ×' + line.qty + '（' + (props['作品'] || '') + '）';
  const warns = checks_(line);
  const memo = [warns.length ? '要確認：' + warns.join('／') : '', order.note].filter(Boolean).join(' / ');
  sh.appendRow([no, order.date, name, line.qty, summary, order.shipBy, '未着手',
    link_(sheetPdf.getUrl(), 'PDF'), link_(folder.getUrl(), 'フォルダ'), memo]);
  const r = sh.getLastRow();
  sh.getRange(r, 2).setNumberFormat('m/d H:mm');
  sh.getRange(r, 6).setNumberFormat('m/d(ddd)');
  sh.getRange(r, 7).setDataValidation(statusRule_());
  if (warns.length) sh.getRange(r, 10).setFontColor('#c62828').setFontWeight('bold');

  const to = String(cfg['通知メール'] || '').trim();
  if (to && !SKIP_NOTIFY_) {
    MailApp.sendEmail({
      to: to,
      subject: '【Scene T Studio】サンプル ' + no + '（' + name + '・' + line.qty + '枚）',
      body: ['Scene T Studio のサンプル注文が入りました（無料・決済なし）。', '',
        '注文番号：' + no, '名前：' + name, '受付日時：' + fmt_(order.date, 'yyyy/MM/dd HH:mm'),
        '出荷予定：' + fmt_(order.shipBy, 'yyyy/MM/dd（E）'), '',
        '・' + line.variant + ' ×' + line.qty + '　' + (props['作品'] || '') + '　' + (props['プリント'] || ''), '',
        '作業指示書：' + sheetPdf.getUrl(), '入稿データ：' + folder.getUrl(), '',
        'サンプル（シート）：' + book.getUrl() + '#gid=' + sh.getSheetId()].join('\n'),
      attachments: [sheetPdf.getBlob()]
    });
  }
  return no;
}

/** メニューから：サンプルタブと、設定の「サンプル用パスワード」の行を用意する */
function setupInternal() {
  const book = book_();
  intSheet_(book);
  const s = book.getSheetByName(TAB.settings);
  const keys = s.getRange(2, 1, Math.max(s.getLastRow() - 1, 1), 1).getValues().map(r => String(r[0]).trim());
  if (INT_PW_KEYS.every(k => keys.indexOf(k) < 0)) s.appendRow(['サンプル用パスワード', '']);
  toast_('サンプル受注の準備ができました。設定タブの「サンプル用パスワード」にパスワードを入れてください');
}
