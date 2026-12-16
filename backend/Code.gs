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
    .addSeparator()
    .addItem('シートを初期設定する（新しいシートで1回だけ）', 'setupSheets')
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
     ['_完成イメージ（オモテ）', 'オモテ_完成イメージ'], ['_完成イメージ（ウラ）', 'ウラ_完成イメージ']].forEach(([k, label]) => {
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
  const summary = stt.map(l => l.variant + ' ×' + l.qty + '（' + (l.props['作品'] || '') + '）').join('\n');
  const memo = [order.note, stt.length < order.lines.length ? 'ほかの商品と同時注文' : ''].filter(Boolean).join(' / ');
  const m = book.getSheetByName(TAB.manage);
  m.appendRow([no, order.date, order.name, qty, summary, order.shipBy, '未着手',
    link_(sheetPdf.getUrl()), link_(folder.getUrl()), link_(invoicePdf.getUrl()), '', memo]);
  const r = m.getLastRow();
  m.getRange(r, 2).setNumberFormat('yyyy/mm/dd hh:mm');
  m.getRange(r, 6).setNumberFormat('yyyy/mm/dd(ddd)');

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

function workSheetHtml_(order, stt, cfg) {
  const showPrice = String(cfg['価格を作業指示書に載せる'] || '') === 'はい';
  const pages = stt.map((l, i) => {
    const rows = SHOW_KEYS.filter(k => l.props[k]).map(k => tr_(k, l.props[k])).join('');
    const extra = Object.keys(l.props)
      .filter(k => k.charAt(0) !== '_' && SHOW_KEYS.indexOf(k) < 0)
      .map(k => tr_(k, l.props[k])).join('');
    const img = k => l.files && l.files[k]
      ? '<figure><img src="data:' + l.files[k].blob.getContentType() + ';base64,' + Utilities.base64Encode(l.files[k].blob.getBytes()) + '"><figcaption>' + (k.indexOf('オモテ') >= 0 ? 'オモテ' : 'ウラ') + '</figcaption></figure>'
      : '';
    const files = ['_入稿データ（オモテ）', '_入稿データ（ウラ）']
      .filter(k => l.files && l.files[k]).map(k => esc_(l.files[k].blob.getName())).join('<br>');
    return '<section class="page">' +
      '<header><div><p class="shop">' + esc_(cfg['店名'] || '') + '</p><h1>作業指示書</h1></div>' +
      '<div class="no">' + esc_(order.no) + (stt.length > 1 ? '<span>' + (i + 1) + ' / ' + stt.length + '</span>' : '') + '</div></header>' +
      '<table class="meta">' +
        tr_('受注日時', fmt_(order.date, 'yyyy/MM/dd HH:mm')) +
        tr_('出荷予定', fmt_(order.shipBy, 'yyyy/MM/dd（E）')) +
        tr_('お客様名', order.name + ' 様') +
      '</table>' +
      '<div class="body"><div class="imgs">' + img('_完成イメージ（オモテ）') + img('_完成イメージ（ウラ）') + '</div>' +
      '<div class="spec"><table>' +
        tr_('ボディ・サイズ・ロゴ', l.variant) +
        tr_('数量', l.qty + ' 枚') +
        (showPrice ? tr_('単価', yen_(l.price) + '（税込）') : '') +
        rows + extra +
        tr_('デザインID', l.props['_デザインID'] || '') +
        tr_('SKU', l.sku) +
        tr_('入稿データ', files || '（なし）') +
      '</table>' +
      (order.note ? '<p class="note">注文メモ：' + esc_(order.note) + '</p>' : '') +
      '<div class="checks"><span>□ プリント</span><span>□ 検品</span><span>□ 梱包</span><span>□ 発送</span></div>' +
      '</div></div></section>';
  }).join('');
  return '<html><head><meta charset="utf-8"><style>' +
    'body{font-family:"Noto Sans JP",sans-serif;color:#111;margin:0}' +
    '.page{padding:28px 34px;page-break-after:always}.page:last-child{page-break-after:auto}' +
    'header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #111;padding-bottom:8px}' +
    'h1{font-size:22px;margin:0}.shop{font-size:10px;color:#666;margin:0 0 4px}' +
    '.no{font-size:26px;font-weight:700}.no span{font-size:12px;font-weight:400;margin-left:10px;color:#666}' +
    'table{border-collapse:collapse;width:100%;font-size:11px}th,td{border-bottom:1px solid #ddd;padding:5px 6px;text-align:left;vertical-align:top}' +
    'th{width:120px;color:#555;font-weight:500;white-space:nowrap}' +
    '.meta{margin:10px 0 14px}.meta th{width:70px}' +
    '.body{display:flex;gap:18px}.imgs{width:52%}.spec{width:48%}' +
    'figure{margin:0 0 10px;text-align:center}figure img{width:100%;max-height:300px;object-fit:contain;border:1px solid #eee}' +
    'figcaption{font-size:10px;color:#666}.note{font-size:11px;margin:10px 0 0;padding:6px 8px;background:#f5f3ef}' +
    '.checks{margin-top:14px;display:flex;gap:16px;font-size:12px}' +
    '</style></head><body>' + pages + '</body></html>';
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

function notify_(cfg, order, stt, qty, sheetPdf, folder, invoicePdf) {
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
      [80, 115, 110, 45, 180, 95, 85, 75, 75, 75, 85, 145]);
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
      ['発行者住所', '〒150-0002 東京都渋谷区渋谷2-14-13 岡崎ビル503', 'Shopify のストア住所から入れています'],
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
  const custom = ['作品: リッチーとの1日', 'シーン: おすすめ', 'プリント: センター・幅 約28cm・首元から8cm・4:3',
    '色味: カラー・濃さ85%', '作品ロゴ: なし', 'コピーライト: ©2012 FUZZY LOGIC PICTURES',
    '_入稿データ（オモテ）: ' + sample, '_完成イメージ（オモテ）: ' + sample, '_デザインID: STT-TEST'].join(' || ');
  sh.appendRow([no, old, 'test', 'テスト 太郎', 'test@example.com', '', '150-0002', '東京都渋谷区（テスト）', '通常配送',
    'テスト注文（あとで消す）', 'Scene T Studio オーダーTシャツ', '半袖T・ホワイト / M / なし', 'STT-SS-WH-M-N', 1, 4400, 600, 5000,
    STT_TAG + ', 受注生産', custom]);
  toast_('テスト用の注文 ' + no + ' を入れました。「いま処理する」で処理できます');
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

function link_(url) { return '=HYPERLINK("' + url + '","開く")'; }
function fmt_(d, p) { return Utilities.formatDate(d, 'Asia/Tokyo', p).replace(/（(Sun|Mon|Tue|Wed|Thu|Fri|Sat)）/, (m, e) => '（' + { Sun: '日', Mon: '月', Tue: '火', Wed: '水', Thu: '木', Fri: '金', Sat: '土' }[e] + '）'); }
function yen_(n) { return '¥' + Math.round(n).toLocaleString('ja-JP'); }
function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function tr_(k, v) { return '<tr><th>' + esc_(k) + '</th><td>' + (String(v).indexOf('<br>') >= 0 ? v : esc_(v)) + '</td></tr>'; }
function toast_(msg) { try { SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'Scene T Studio', 6); } catch (e) { console.log(msg); } }
