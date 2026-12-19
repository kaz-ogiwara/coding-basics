function scrapeToyokeizai() {

  const baseUrl = 'https://toyokeizai.net';
  const url = baseUrl + '/list/genre/business';

  // 2秒間待機
  Utilities.sleep(2000);

  // URLの情報を取得
  const response = UrlFetchApp.fetch(url, {muteHttpExceptions: true, followRedirects: false});
  html = response.getContentText('UTF-8');

  const rows = [];

  // 一覧の1ページ目から、<article> と </article> で囲まれた部分をすべて取得
  const articles = html.match(/<article\b[\s\S]*?<\/article>/g) || [];

  for (const article of articles) {

    // [0] は一致したリンク全体、[1] は正規表現の丸括弧で囲んだ部分
    const link = article.match(/<a\b[^>]*m-article__ttl[^>]*>[\s\S]*?<\/a>/)?.[0];
    const path = link?.match(/href="(\/articles\/-\/\d+[^"]*)"/)?.[1];

    // 画面では年が省略される場合があるため、公開日時は datetime 属性から取得
    const time = article.match(/<time\b[^>]*datetime="([^"]+)"/)?.[1];

    // 広告など、記事の情報がないものは飛ばす
    if (!path || !time) continue;

    // 日時を「2026-12-18 06:45」の形に整える
    const date = time.slice(0, 16).replace('T', ' ');

    // HTML特殊記号などをエスケープ
    const linktext = link.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

    // rowに情報を入れる
    rows.push([baseUrl + path, linktext, date]);
  }

  // rowsにヘッダーを追加
  rows.unshift(['URL', 'タイトル', '公開日時']);

  // 現在のシートを取得
  const sheet = SpreadsheetApp.getActiveSheet();

  // 現在のシートにrowsのデータを上書き
  sheet.getRange('A:C').clearContent();
  sheet.getRange(1, 1, rows.length, 3).setValues(rows);
}

