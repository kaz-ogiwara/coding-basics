function scrapeToyokeizai() {
  const baseUrl = 'https://toyokeizai.net';
  const html = getHtmlResponse(baseUrl + '/list/genre/business');
  const rows = [];

  // 一覧の1ページ目から、<article> と </article> で囲まれた部分をすべて取得。
  const articles = html.match(/<article\b[\s\S]*?<\/article>/g) || [];

  for (const article of articles) {

    // [0] は一致したリンク全体、[1] は正規表現の丸括弧で囲んだ部分。
    const link = article.match(/<a\b[^>]*m-article__ttl[^>]*>[\s\S]*?<\/a>/)?.[0];
    const path = link?.match(/href="(\/articles\/-\/\d+[^"]*)"/)?.[1];

    // 画面では年が省略される場合があるため、公開日時は datetime 属性から取得。
    const time = article.match(/<time\b[^>]*datetime="([^"]+)"/)?.[1];

    // 広告など、記事の情報がないものは飛ばす
    if (!path || !time) continue;

    // 日時を「2026-12-18 06:45」の形に整える
    const date = time.slice(0, 16).replace('T', ' ');

    // rowに情報を入れる。4番目の空欄は本文
    rows.push([baseUrl + path, plainText(link), date, '']);
  }

  // 先頭の3件を順番に開く
  for (const row of rows.slice(0, 3)) {

    // URLから余計なパラメーターを消す
    const url = row[0].split('?')[0] + '?display=b';

    const htmlSingle = getHtmlResponse(url);

    // 本文の開始位置から50文字を取り出す
    const body = htmlSingle.split(/<div\b[^>]*class="article-body\b[^"]*"[^>]*>/)[1] || '';
    const visible = body.split(/<\/article>|<div\b[^>]*class="member-login/)[0];
    const paragraphs = visible.match(/<p>[\s\S]*?<\/p>/g) || [];
    const articleText = plainText(paragraphs.join(''));
    row[3] = articleText.slice(0, 50);
  }

  // rowsにヘッダーを追加
  rows.unshift(['URL', 'タイトル', '公開日時', '本文冒頭50文字']);

  // 現在のシートを取得
  const sheet = SpreadsheetApp.getActiveSheet();

  // 現在のシートにrowsのデータを上書き
  sheet.getRange('A:D').clearContent();
  sheet.getRange(1, 1, rows.length, 4).setValues(rows);




  // 一覧と記事に共通の処理
  function getHtmlResponse(url) {

    // 2秒間待機
    Utilities.sleep(2000);

    // URLの情報を取得
    const response = UrlFetchApp.fetch(url, {muteHttpExceptions: true, followRedirects: false});

    // 情報を返す
    return response.getContentText('UTF-8');
  }

  // HTMLタグを外し、&amp; などを元の記号に戻す
  function plainText(html) {
    const text = html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

    return text;
  }
}

