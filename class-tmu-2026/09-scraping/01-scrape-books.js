function scrapeBooks() {

  // スクレイピング対象のURLを指定
  const url = 'https://books.toscrape.com/';

  // 2秒間待機
  Utilities.sleep(2000);

  // ウェブサイトにHTTPリクエストを送信、HTMlを文字列として取得
  const html = UrlFetchApp.fetch(url).getContentText('UTF-8');

  // デバッグ用にログ出力
  Logger.log("html:");
  Logger.log(html);

  // HTMLから書籍1冊分の情報をまとめた部分を抽出。articleタグで囲まれた部分をすべて取得
  const books = html.match(
    /<article class="product_pod">[\s\S]*?<\/article>/g
  ) || [];

  // デバッグ用にログ出力
  Logger.log("books:");
  Logger.log(books);

  // スプレッドシートに保存するための配列を作成、最初の行には列名を格納
  const rows = [
    ['書籍名', '価格（ポンド）', '在庫状況']
  ];

  // 書籍1冊ずつに対して繰り返し処理
  for (const book of books) {

    // title属性から書籍名を抽出
    const titleMatch = book.match(
      /<h3>\s*<a[^>]*title="([^"]*)"/
    );

    // price_colorクラスから価格を抽出
    const priceMatch = book.match(
      /<p class="price_color">[^<\d]*([\d.]+)<\/p>/
    );

    // availabilityクラスから在庫状況を抽出
    const stockMatch = book.match(
      /<p class="instock availability">([\s\S]*?)<\/p>/
    );

    // デバッグ用にログ出力
    Logger.log("titleMatch: " + titleMatch);
    Logger.log("priceMatch: " + priceMatch);
    Logger.log("stockMatch: " + stockMatch);

    // 書籍名からHTMLの特殊文字を変換
    const title = titleMatch[1]
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&');

    // 価格を文字列から数値に変換
    const price = Number(priceMatch[1]);

    // 在庫状況からHTMLタグや余分な空白を除去
    const stock = stockMatch[1]
      .replace(/<[^>]+>/g, '')
      .trim();

    // 取得した3項目を配列に追加
    rows.push([title, price, stock]);
  }

  // ここからスプレッドシートへの書き込み処理。まず現在のスプレッドシートを取得
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();

  // 現在のシートを取得
  const sheet = SpreadsheetApp.getActiveSheet();

  // 前回取得したデータを削除
  sheet.clearContents();

  // 配列の内容をスプレッドシートに一括書き込み
  // getRangeの引数は開始行、開始列、行数、列数の順。なお行と列番号は0からではなく1から
  sheet.getRange(1, 1, rows.length, 3).setValues(rows);
}