function scrapeM1() {

  // スクレイピング対象のURLを指定
  const url = 'https://www.m-1gp.com/history/';

  // 2秒間待機
  Utilities.sleep(2000);

  // ウェブサイトにHTTPリクエストを送信、HTMlを文字列として取得
  const html = UrlFetchApp.fetch(url).getContentText('UTF-8');

  // HTMLタグを除去してテキストに変換
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');

  // 大会期間の表記を利用して年ごとに分割
  const sections = text.split(/大会期間\s*：\s*(\d{4})/);

  // 保存用の配列を作成
  const rows = [['年', '順位', 'コンビ名', '点数']];

  // 大会ごとに繰り返し処理
  for (let i = 1; i < sections.length; i += 2) {

    // 開催年を取得
    const year = Number(sections[i]);

    // 決勝戦結果の部分を抽出
    const result = sections[i + 1].split('決勝戦結果')[1];

    // 正規表現で順位、コンビ名、点数を抽出
    const matches = result.split('※')[0].matchAll(
      /(優勝|[0-9０-９]+位)\s+(.+?)\s+([0-9０-９]+)\s*点/g
    );

    // コンビごとに繰り返し処理
    for (const match of matches) {

      // 優勝を1に変換、全角数字を半角に変換
      const rank = match[1] === '優勝'
        ? 1
        : parseInt(match[1].normalize('NFKC'));

      // コンビ名と点数を取得
      const name = match[2].trim();
      const score = Number(match[3].normalize('NFKC'));

      // 配列にデータを追加
      rows.push([year, rank, name, score]);
    }
  }

  // 現在のシートを取得
  const sheet = SpreadsheetApp.getActiveSheet();

  // 既存のデータを削除
  sheet.clearContents();

  // スプレッドシートに一括書き込み
  sheet.getRange(1, 1, rows.length, 4).setValues(rows);
}