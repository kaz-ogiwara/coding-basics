function scrapeFantasyBooks() {

  // サイトの基本URL
  const baseUrl = 'https://books.toscrape.com/';

  // Fantasyの一覧ページのURL
  const categoryUrl = baseUrl + 'catalogue/category/books/fantasy_19/';

  // 最初にアクセスするページのURL
  let pageUrl = categoryUrl + 'index.html';

  // 保存用の配列を作成
  const rows = [
    ['書籍名', '価格（ポンド）', '在庫状況', 'Availability', 'ストック数', '書影URL']
  ];

  // 次のページが存在する限り繰り返し処理
  while (pageUrl) {

    // 1秒間待機して一覧ページのHTMLを取得
    Utilities.sleep(1000);
    const html = UrlFetchApp.fetch(pageUrl).getContentText('UTF-8');

    // articleタグで囲まれた書籍情報をすべて抽出
    const books = html.match(
      /<article class="product_pod">[\s\S]*?<\/article>/g
    ) || [];

    // 書籍情報を取得できなかった場合は処理を中止
    if (books.length === 0) {
      throw new Error('書籍情報を取得できませんでした');
    }

    // 一覧ページ内の書籍ごとに繰り返し処理
    for (const book of books) {

      // 書籍名を取得
      const title = book.match(/<h3>\s*<a[^>]*title="([^"]*)"/)[1]
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');

      // 価格を取得して数値に変換
      const price = Number(book.match(
        /<p class="price_color">[^<\d]*([\d.]+)<\/p>/
      )[1]);

      // 在庫状況を取得し、HTMLタグと余分な空白を除去
      const stock = book.match(
        /<p class="instock availability">([\s\S]*?)<\/p>/
      )[1].replace(/<[^>]+>/g, '').trim();

      // 詳細ページのURLを取得
      const relativeUrl = book.match(/<h3>\s*<a href="([^"]+)"/)[1];

      // 相対URLを絶対URLに変換
      const detailUrl = baseUrl + 'catalogue/'
        + relativeUrl.replace(/^(\.\.\/)+/, '');

      // 1秒間待機して詳細ページのHTMLを取得
      Utilities.sleep(1000);
      const detail = UrlFetchApp.fetch(detailUrl).getContentText('UTF-8');

      // 詳細ページからAvailabilityを取得
      const availability = detail.match(
        /<th>Availability<\/th>\s*<td>([^<]*)<\/td>/
      )[1].trim();

      // Availabilityからストック数を抽出
      // 数字が取得できない場合は空欄
      const countMatch = availability.match(/(\d+)\s+available/);
      const count = countMatch ? Number(countMatch[1]) : '';

      // 書影の相対URLを取得
      const image = detail.match(
        /<div class="item active">\s*<img[^>]*src="([^"]+)"/
      )[1];

      // 書影の相対URLを絶対URLに変換
      const imageUrl = baseUrl + image.replace(/^(\.\.\/)+/, '');

      // 取得した情報を配列に追加
      rows.push([title, price, stock, availability, count, imageUrl]);

      // 実行ログに書籍名を表示
      Logger.log(title);
    }

    // 次のページへのリンクを取得
    const next = html.match(
      /<li class="next">\s*<a href="([^"]+)"/
    );

    // 次のページがあればURLを更新
    // なければnullを代入してwhileループを終了
    pageUrl = next ? categoryUrl + next[1] : null;
  }

  // 現在のシートを取得
  const sheet = SpreadsheetApp.getActiveSheet();

  // 既存のデータを削除
  sheet.clearContents();

  // 取得したデータを一括書き込み
  sheet.getRange(1, 1, rows.length, 6).setValues(rows);

  // 取得件数を表示
  Logger.log((rows.length - 1) + '冊のデータを取得しました');
}