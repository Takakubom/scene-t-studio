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
    .addItem('選んだ行の納品書を作り直す', 'remakeInvoices')
    .addItem('選んだ行のクリックポスト用CSVを作る', 'clickpostCsv')
    .addItem('選んだ行のボディ発注用CSVを作る（CAB）', 'cabCsv')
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

/** 受注明細の行（同じ注文番号）から注文の中身を組み立てる */
function readOrder_(no, g) {
  const head = g[0].v;
  return {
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
}

function processOrder_(book, cfg, no, g) {
  const order = readOrder_(no, g);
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

/** 受注管理で選んでいる行の納品書を、今の設定（住所・問い合わせ先・ロゴ）で作り直す。前のPDFはゴミ箱へ。メールは送らない */
function remakeInvoices() {
  const book = book_(), cfg = settings_(book), m = book.getSheetByName(TAB.manage), sh = book.getSheetByName(TAB.lines);
  if (book.getActiveSheet().getName() !== TAB.manage) { toast_('受注管理のタブで、作り直す注文の行を選んでください'); return; }
  const r = m.getActiveRange(), from = Math.max(2, r.getRow()), to = Math.min(m.getLastRow(), r.getLastRow());
  const last = sh.getLastRow();
  const all = last >= 2 ? sh.getRange(2, 1, last - 1, L.done).getValues() : [];
  const done = [], bad = [];
  for (let i = from; i <= to; i++) {
    const no = String(m.getRange(i, 1).getValue()).trim();
    if (!no) continue;
    const g = all.map((r0, j) => ({ row: j + 2, v: r0.map((c, x) => x >= L.status - 1 ? c : (String(c).trim() === '-' || String(c).trim() === '(blank)' ? '' : c)) }))
      .filter(x => String(x.v[L.no - 1]).trim() === no);
    const cell = m.getRange(i, 10), id = (cell.getFormula().match(/\/d\/([\w-]+)/) || [])[1];
    if (!g.length || !id) { bad.push(no); continue; }
    const old = DriveApp.getFileById(id), folder = old.getParents().next();
    const pdf = folder.createFile(htmlPdf_(invoiceHtml_(readOrder_(no, g), cfg), no + '_納品書.pdf'));
    cell.setValue(link_(pdf.getUrl(), 'PDF'));
    old.setTrashed(true);
    done.push(no);
  }
  toast_('納品書を作り直しました：' + (done.join('、') || 'なし') + (bad.length ? '／できなかったもの：' + bad.join('、') : ''));
}

/* ------------------------------------------------------------------ クリックポスト
   受注管理で選んだ行のお届け先を、クリックポストの「まとめ申込」用CSVにする。
   決まり（https://clickpost.jp/create_csv_manual_yahoo.pdf）：8列・Shift-JIS・1回40件まで、
   氏名と住所の各行は全角20文字（半角40）まで、内容品は全角15文字まで。 */

const CP_HEAD = ['お届け先郵便番号', 'お届け先氏名', 'お届け先敬称', 'お届け先住所1行目', 'お届け先住所2行目', 'お届け先住所3行目', 'お届け先住所4行目', '内容品'];
const CP_COL = 13; // 受注管理の「クリックポスト」列
// Shopify は都道府県をローマ字で送ってくるので漢字に直す
const PREF_ = { 'Hokkaidō': '北海道', 'Aomori': '青森県', 'Iwate': '岩手県', 'Miyagi': '宮城県', 'Akita': '秋田県', 'Yamagata': '山形県', 'Fukushima': '福島県', 'Ibaraki': '茨城県', 'Tochigi': '栃木県', 'Gunma': '群馬県', 'Saitama': '埼玉県', 'Chiba': '千葉県', 'Tōkyō': '東京都', 'Kanagawa': '神奈川県', 'Niigata': '新潟県', 'Toyama': '富山県', 'Ishikawa': '石川県', 'Fukui': '福井県', 'Yamanashi': '山梨県', 'Nagano': '長野県', 'Gifu': '岐阜県', 'Shizuoka': '静岡県', 'Aichi': '愛知県', 'Mie': '三重県', 'Shiga': '滋賀県', 'Kyōto': '京都府', 'Ōsaka': '大阪府', 'Hyōgo': '兵庫県', 'Nara': '奈良県', 'Wakayama': '和歌山県', 'Tottori': '鳥取県', 'Shimane': '島根県', 'Okayama': '岡山県', 'Hiroshima': '広島県', 'Yamaguchi': '山口県', 'Tokushima': '徳島県', 'Kagawa': '香川県', 'Ehime': '愛媛県', 'Kōchi': '高知県', 'Fukuoka': '福岡県', 'Saga': '佐賀県', 'Nagasaki': '長崎県', 'Kumamoto': '熊本県', 'Ōita': '大分県', 'Miyazaki': '宮崎県', 'Kagoshima': '鹿児島県', 'Okinawa': '沖縄県' };

/** 半角を1、全角を2として数えた長さ */
function width_(s) { return Array.from(String(s)).reduce((n, c) => n + (/[\x20-\x7e\uff61-\uff9f]/.test(c) ? 1 : 2), 0); }

/** 長さ max（半角換算）ごとに区切る。数字の途中では切らない */
function chunk_(s, max) {
  const out = []; let cur = '';
  (String(s).match(/[0-9０-９A-Za-z\-－−ー]+|[\s\S]/gu) || []).forEach(t => {
    if (width_(cur + t) > max && cur) { out.push(cur.trim()); cur = ''; }
    if (width_(t) > max) Array.from(t).forEach(c => { if (width_(cur + c) > max) { out.push(cur); cur = ''; } cur += c; });
    else cur += t;
  });
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** 「Tōkyō架空区見本町1-2-3 建物名」→ クリックポストの住所1〜4行目 */
function cpAddress_(addr) {
  let a = String(addr || '').normalize('NFC').replace(/[\s\u3000]+/g, ' ').trim();
  const k = Object.keys(PREF_).find(x => a.toLowerCase().indexOf(x.toLowerCase()) === 0);
  if (k) a = PREF_[k] + a.slice(k.length).replace(new RegExp('^\\s*' + PREF_[k]), '').trim();
  a = a.replace(/^(東京都|北海道|京都府|大阪府|.{2,3}県)\1/, '$1'); // 都道府県が二重に入っていることがある
  const i = a.indexOf(' '), main = i < 0 ? a : a.slice(0, i), bldg = i < 0 ? '' : a.slice(i + 1);
  let head = [main];
  if (width_(main) > 40) {
    const m = main.match(/^(東京都|北海道|(?:京都|大阪)府|.{2,3}県)?(.+?郡.+?[町村]|.+?市.+?区|.+?[市区町村])(.+)$/);
    head = m && width_((m[1] || '') + m[2]) <= 40 ? [(m[1] || '') + m[2], ...chunk_(m[3], 40)] : chunk_(main, 40);
  }
  return head.concat(bldg ? chunk_(bldg, 40) : []);
}

function cpContents_(order) {
  const kinds = order.lines.map(l => /^スウェット/.test(l.variant) ? 'スウェット' : /^ロンT/.test(l.variant) ? '長袖Tシャツ' : /^半袖T/.test(l.variant) ? 'Tシャツ' : '')
    .filter((x, i, a) => x && a.indexOf(x) === i);
  const t = '衣類（' + (kinds.length === 1 ? kinds[0] : 'Tシャツなど') + '）';
  return width_(t) <= 30 ? t : '衣類';
}

/** 1注文 → CSVの1行と、直してほしい点 */
function cpRow_(order) {
  const zip = order.zip.normalize('NFKC').replace(/[^0-9]/g, ''), name = order.name.normalize('NFC').replace(/[\s\u3000]+/g, ' ').trim(), ad = cpAddress_(order.addr);
  const bad = [];
  if (zip.length !== 7) bad.push('郵便番号');
  if (!name || width_(name) > 40) bad.push('氏名');
  if (!ad.length || ad.length > 4 || !/^(東京都|北海道|(京都|大阪)府|.{2,3}県)/.test(ad[0] || '')) bad.push('住所');
  return { row: [zip, name, '様', ad[0] || '', ad[1] || '', ad[2] || '', ad[3] || '', cpContents_(order)], bad: bad };
}

function clickpostCsv() {
  const book = book_(), cfg = settings_(book), m = book.getSheetByName(TAB.manage), sh = book.getSheetByName(TAB.lines);
  if (book.getActiveSheet().getName() !== TAB.manage) { toast_('受注管理のタブで、発送する注文の行を選んでください'); return; }
  const r = m.getActiveRange(), from = Math.max(2, r.getRow()), to = Math.min(m.getLastRow(), r.getLastRow());
  const last = sh.getLastRow(), all = last >= 2 ? sh.getRange(2, 1, last - 1, L.done).getValues() : [];
  const rows = [], at = [], bad = [];
  for (let i = from; i <= to; i++) {
    const no = String(m.getRange(i, 1).getValue()).trim();
    if (!no || String(m.getRange(i, 7).getValue()) === 'キャンセル') continue;
    const g = all.filter(x => String(x[L.no - 1]).trim() === no).map(r0 => ({ v: r0.map(c => String(c).trim() === '-' || String(c).trim() === '(blank)' ? '' : c) }));
    if (!g.length) { bad.push(no + '（明細がない）'); continue; }
    const c = cpRow_(readOrder_(no, g));
    if (c.bad.length) { bad.push(no + '（' + c.bad.join('・') + '）'); continue; }
    rows.push(c.row); at.push(i);
  }
  if (!rows.length || rows.length > 40) { toast_(rows.length ? '一度に作れるのは40件までです' : 'CSVにできる注文がありません' + (bad.length ? '：' + bad.join('、') : '')); return; }
  const csv = [CP_HEAD].concat(rows).map(x => x.map(v => /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join(',')).join('\r\n') + '\r\n';
  const stamp = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'MMdd_HHmm');
  const blob = Utilities.newBlob('', 'text/csv', 'クリックポスト_' + stamp + '.csv').setDataFromString(csv, 'windows-31j');
  if (m.getMaxColumns() < CP_COL) { m.insertColumnsAfter(m.getMaxColumns(), CP_COL - m.getMaxColumns()); m.setColumnWidth(CP_COL, 110); }
  m.getRange(1, 10).copyTo(m.getRange(1, CP_COL), { formatOnly: true });
  at.forEach(i => m.getRange(i, 10).copyTo(m.getRange(i, CP_COL), { formatOnly: true }));
  const file = rootFolder_(book, cfg).createFile(blob);
  m.getRange(1, CP_COL).setValue('クリックポスト');
  const url = file.getUrl(); // 直接ダウンロードのリンクは、複数アカウントでログインしていると403になる
  at.forEach(i => m.getRange(i, CP_COL).setValue(link_(url, 'CSV ' + stamp.slice(0, 2) + '/' + stamp.slice(2, 4))));
  toast_(rows.length + '件のCSVを作りました。「クリックポスト」の列から開けます' + (bad.length ? '／入れなかったもの：' + bad.join('、') : ''));
}

/* ------------------------------------------------------------------ CAB（ボディの発注）
   受注管理かサンプルで選んだ行のボディを、C.A.B. Web の「CSVアップロード注文」用CSVにする。
   決まり（C.A.B. Web のCSVアップロード注文のページ）：品番,カラー番号,サイズ番号,数量。品番はハイフンなしの6桁、99行まで。
   番号は 2026-12-28 に C.A.B. Web の読み込み画面で、下の全部の組み合わせを確認した。 */

const CAB_HEAD = ['品番', 'カラーコード', 'サイズコード', '数量'];
const CAB_COL = 14; // 受注管理の「CAB用CSV」列（サンプルのタブでは11列目）
const CAB_BODY = {
  '半袖T・ホワイト': ['530001', '0001'], '半袖T・ブラック': ['530001', '0002'],
  '半袖T・フェードホワイト': ['423001', '0958'], '半袖T・フェードブラック': ['423001', '0959'],
  'ロンT・ホワイト': ['451101', '0001'], 'ロンT・ブラック': ['451101', '0002'],
  'ロンT・フェードホワイト': ['423101', '0958'], 'ロンT・フェードブラック': ['423101', '0959'],
  'スウェット・ホワイト': ['539901', '0001'], 'スウェット・ブラック': ['539901', '0002'],
  'スウェット・フェードブラック': ['526701', '0959']
};
const CAB_SIZE = { S: '2', M: '3', L: '4', XL: '5' };

/** 「内容」の列（半袖T・ホワイト / M / ロゴ：オモテ ×1（作品名））→ [[品番, カラー, サイズ, 数量], …]。読めない行があれば null */
function cabLines_(text) {
  const out = [];
  const ls = String(text || '').split('\n').map(x => x.trim()).filter(Boolean);
  for (const x of ls) {
    const a = x.match(/^(\S+?・\S+)\s*\/\s*([A-Z]+)(?=[\s/×])[^×]*×\s*(\d+)/);
    const b = a && CAB_BODY[a[1]], z = a && CAB_SIZE[a[2]];
    if (!b || !z || !Number(a[3]) || (b[0] === '526701' && a[2] === 'S')) return null;
    out.push([b[0], b[1], z, Number(a[3])]);
  }
  return out.length ? out : null;
}

function cabCsv() {
  const book = book_(), cfg = settings_(book), m = book.getActiveSheet(), tab = m.getName();
  if (tab !== TAB.manage && tab !== INT_TAB) { toast_('受注管理かサンプルのタブで、ボディを発注する注文の行を選んでください'); return; }
  const col = tab === TAB.manage ? CAB_COL : INT_HEAD.length + 1, from = tab === TAB.manage ? 10 : 8;
  const list = m.getActiveRangeList(), at = [], bad = [], again = [], sum = {};
  const picked = {};
  (list ? list.getRanges() : [m.getActiveRange()]).forEach(r => { for (let i = Math.max(2, r.getRow()); i <= Math.min(m.getLastRow(), r.getLastRow()); i++) picked[i] = 1; });
  Object.keys(picked).map(Number).sort((a, b) => a - b).forEach(i => {
    const no = String(m.getRange(i, 1).getValue()).trim();
    if (!no || String(m.getRange(i, 7).getValue()) === 'キャンセル') return;
    const ls = cabLines_(m.getRange(i, 5).getValue());
    if (!ls) { bad.push(no); return; }
    if (m.getMaxColumns() >= col && String(m.getRange(i, col).getDisplayValue()).trim()) again.push(no);
    ls.forEach(x => { const k = x.slice(0, 3).join(','); sum[k] = (sum[k] || 0) + x[3]; });
    at.push(i);
  });
  const rows = Object.keys(sum).sort().map(k => k.split(',').concat(String(sum[k])));
  if (!rows.length) { toast_('CSVにできる注文がありません' + (bad.length ? '：' + bad.join('、') : '')); return; }
  const csv = [CAB_HEAD].concat(rows).map(x => x.join(',')).join('\r\n') + '\r\n';
  const stamp = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'MMdd_HHmm');
  const blob = Utilities.newBlob('', 'text/csv', 'CAB発注_' + stamp + '.csv').setDataFromString(csv, 'windows-31j');
  if (m.getMaxColumns() < col) m.insertColumnsAfter(m.getMaxColumns(), col - m.getMaxColumns());
  m.setColumnWidth(col, 110);
  m.getRange(1, from).copyTo(m.getRange(1, col), { formatOnly: true });
  m.getRange(1, col).setValue('CAB用CSV');
  const url = rootFolder_(book, cfg).createFile(blob).getUrl();
  at.forEach(i => {
    m.getRange(i, from).copyTo(m.getRange(i, col), { formatOnly: true });
    m.getRange(i, col).setValue(link_(url, 'CSV ' + stamp.slice(0, 2) + '/' + stamp.slice(2, 4)));
  });
  const qty = rows.reduce((t, x) => t + Number(x[3]), 0);
  toast_(at.length + '件・ボディ' + qty + '枚のCSVを作りました。「CAB用CSV」の列から開けます' +
    (again.length ? '／前にも作った注文（二重発注に注意）：' + again.join('、') : '') + (bad.length ? '／入れなかったもの：' + bad.join('、') : ''));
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

// 納品書のロゴ（brand/samansa-black.png。白地に黒）
const LOGO_PNG = 'data:image/png;base64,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';

/** 納品書の明細。「半袖T・ホワイト / S / ウラ」の「ウラ」は作品ロゴの位置なので、プリントのある面に直して書く */
function itemDetail_(l) {
  if (!l.props || !l.props['_デザインID']) return l.variant;
  const v = String(l.variant || '').split(/\s*\/\s*/);
  return ['作品：' + (l.props['作品'] || ''), 'ボディ：' + (v[0] || '') + ' / ' + (v[1] || ''),
    'プリント：オモテ' + (v[2] === 'ウラ' ? '・ウラ' : '')].join('\n');
}

function invoiceHtml_(order, cfg) {
  const items = order.lines.map(l => ({ name: l.title, variant: itemDetail_(l), qty: l.qty, price: l.price, amount: l.qty * l.price }));
  const sub = items.reduce((s, x) => s + x.amount, 0);
  const total = order.total || (sub + order.shipFee);
  const discount = total - sub - order.shipFee; // 割引があればマイナスになる
  const tax = Math.floor(total * 10 / 110);
  const issuer = [cfg['発行者名'], ...String(cfg['発行者住所'] || '').replace(/^(〒[\d-]+)\s+/, '$1\n').split('\n'), cfg['発行者電話'] ? 'TEL ' + cfg['発行者電話'] : '', cfg['登録番号'] ? '登録番号 ' + cfg['登録番号'] : '']
    .filter(Boolean).map(esc_).join('<br>');
  const rows = items.map(x => '<tr><td>' + esc_(x.name) + (x.variant ? '<br>' + esc_(x.variant).replace(/\n/g, '<br>') : '') + '</td><td class="r">' + x.qty + '</td><td class="r">' + yen_(x.price) + '</td><td class="r">' + yen_(x.amount) + '</td></tr>').join('');
  // A4（余白を除いて幅 約650px・高さ 約1000px）に合わせた大きさ。表は大きさを引き継がないので td/th にも指定する
  return '<html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&family=Noto+Sans+JP:wght@400;500;700&display=block"><style>' +
    '@page{size:A4;margin:0.5in}' +
    'body,h1,p,th,td{font-family:Inter,"Noto Sans JP",sans-serif}' + // 英数字は Inter、日本語は Noto Sans JP
    'body{color:#000;margin:0;padding:0 24px;font-size:13px}' +
    '.page{position:relative;min-height:985px;padding:20px 0 80px;box-sizing:border-box}' +
    'h1{font-size:26px;font-weight:500;letter-spacing:.3em;text-indent:.3em;text-align:center;margin:0 0 48px}' +
    '.top{display:flex;justify-content:space-between;margin-bottom:36px}.to{font-size:18px;border-bottom:1px solid #000;padding-bottom:6px;margin:0 0 16px;min-width:280px}' +
    '.from{text-align:right;line-height:1.8}.meta{line-height:1.9;margin:0}' +
    'table{border-collapse:collapse;width:100%;margin-top:16px}th,td{border:1px solid #000;padding:11px 12px;font-size:13px;line-height:1.6}th{font-weight:400}' +
    '.r{text-align:right;white-space:nowrap}.sum{width:56%;margin-left:auto;margin-top:20px}.sum th{text-align:left;white-space:nowrap}' +
    '.total td,.total th{font-size:18px;font-weight:700}.foot{margin-top:34px;font-size:10.6px;line-height:1.8;margin-bottom:0}.one{white-space:nowrap;text-align:justify;text-align-last:justify}.mail{margin-top:2px}' +
    '.logo{position:absolute;left:0;right:0;bottom:0;text-align:center}' +
    '</style></head><body><div class="page">' +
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
    '<p class="foot one">ご注文ごとにプリントする受注生産の商品のため、お客様都合による返品・交換・キャンセルはお受けできません（不良品を除く）。</p>' +
    '<p class="foot mail">お問い合わせ：' + esc_(cfg['問い合わせメール'] || '') + '</p>' +
    '<div class="logo"><img src="' + LOGO_PNG + '" width="170"></div>' +
    '</div></body></html>';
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
  const mc = Math.min(m.getMaxColumns(), CAB_COL); // 13列目「クリックポスト」と14列目「CAB用CSV」（あるときだけ残す）
  const mr = base(m, mc);
  m.setHiddenGridlines(true);
  m.setRowHeights(2, mr - 1, 44);
  [106, 106, 138, 53, 266, 106, 120, 80, 88, 80, 97, 190, 110, 110].slice(0, mc).forEach((w, i) => m.setColumnWidth(i + 1, w));
  const al = ['left', 'center', 'left', 'center', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'left', 'center', 'center'].slice(0, mc);
  al.forEach((a, i) => m.getRange(1, i + 1, mr, 1).setHorizontalAlignment(a));
  m.getRange(2, 1, mr - 1, 1).setFontWeight('bold');
  m.getRange(2, 5, mr - 1, 1).setWrap(true).setFontSize(9);
  m.getRange(2, 12, mr - 1, 1).setWrap(true).setFontSize(9).setFontColor(SUB);
  m.getRange(2, 8, mr - 1, 3).setFontColor('#1a73e8').setFontLine('none');
  if (mc >= CP_COL) m.getRange(2, CP_COL, mr - 1, mc - CP_COL + 1).setFontColor('#1a73e8').setFontLine('none');
  m.getRange(2, 2, mr - 1, 1).setNumberFormat('m/d H:mm');
  m.getRange(2, 6, mr - 1, 1).setNumberFormat('m/d(ddd)');
  m.getRange(2, 11, mr - 1, 1).setNumberFormat('m/d');
  m.getRange(2, 1, mr - 1, mc).setBorder(false, false, true, false, false, true, LINE, solid);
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
      ['問い合わせメール', 'goods_samansa@samansa.com', '納品書の下に入ります'],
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
