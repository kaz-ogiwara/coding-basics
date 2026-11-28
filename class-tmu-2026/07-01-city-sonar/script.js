// データ取得時に指定した中心の駅名・緯度・経度
const station = { name: "新宿駅", lat: 35.6896, lon: 139.7006 };

// 方角の区切りは15°
const sectorWidth = 15;

// 度をラジアンへ変換する係数。三角関数やD3の角度指定に使用
const radians = Math.PI / 180;

// 業種の識別名・表示名・色。配列の順に内側から積み上げ
const categories = [
  { key: "restaurant", label: "レストラン・軽食", color: "#4566a5" },
  { key: "cafe", label: "カフェ", color: "#d09b44" },
  { key: "bar", label: "バー・パブ", color: "#b5557c" },
  { key: "shop", label: "物販・サービス", color: "#479c91" }
];

const keys = categories.map(d => d.key);

// 360°を15°ずつに分割し、24方向の件数を0で用意
const rows = d3.range(360 / sectorWidth).map(d => ({
  sector_deg: d * sectorWidth,
  restaurant: 0,
  cafe: 0,
  bar: 0,
  shop: 0
}));

  // Overpass Turboから取得したJSONを読み込む
d3.json("export.json").then(data => {

  // クエリで抽出したelementsの全要素を集計
  data.elements.forEach(element => {

    // way・relationはout centerで要素の中心を使用
    // nodeにはcenterがないため、要素自身のlat・lonを使用
    const point = element.center || element;

    // 飲食店の5タグを3業種にまとめ、それ以外は物販・サービスへ分類
    const amenity = element.tags.amenity;
    let category = "shop";

    if (["bar", "pub"].includes(amenity)) {
      category = "bar";
    } else if (amenity === "cafe") {
      category = "cafe";
    } else if (["restaurant", "fast_food"].includes(amenity)) {
      category = "restaurant";
    }

    // 緯度と経度差をラジアンへ変換
    const start = station.lat * radians;
    const end = point.lat * radians;
    const difference = (point.lon - station.lon) * radians;

    // 球面上の方位角を計算。北0°、東90°、南180°、西270°
    const x = Math.sin(difference) * Math.cos(end);
    const y = Math.cos(start) * Math.sin(end) - Math.sin(start) * Math.cos(end) * Math.cos(difference);
    const angle = (Math.atan2(x, y) / radians + 360) % 360;

    // 最も近い15°の方向へ加算。360°付近は%で北の区間へ戻す
    const index = Math.floor((angle + sectorWidth / 2) / sectorWidth);
    rows[index % rows.length][category] += 1;
  });

  // 各方向の合計を追加
  rows.forEach(d => {
    d.total = d3.sum(keys, key => d[key]);
  });

  // グラフの親要素とツールチップを取得
  const chartWrap = d3.select("#chart-wrap");
  const tooltip = d3.select("#tooltip");

  // 表の凡例にも、グラフと同じ色を設定
  d3.selectAll(".legend .swatch")
    .data(categories)
    .style("background", d => d.color);

  // hidden属性を付けてツールチップを非表示
  const hideTooltip = () => {
    tooltip.attr("hidden", true);
  };

  // ツールチップの位置を更新
  const moveTooltip = event => {

    // マウスはポインター位置、キーボード操作は対象の中央を基準に配置
    const target = event.currentTarget.getBoundingClientRect();
    const x = event.clientX ?? target.x + target.width / 2;
    const y = event.clientY ?? target.y + target.height / 2;

    // カードの大きさを調べ、画面の端からはみ出さない位置へ調整
    const box = tooltip.node().getBoundingClientRect();
    tooltip
      .style("left", `${Math.max(8, Math.min(x + 14, window.innerWidth - box.width - 8))}px`)
      .style("top", `${Math.max(8, Math.min(y + 14, window.innerHeight - box.height - 8))}px`);
  };

  // 選択した方角の業種別件数と合計を表示
  const showTooltip = (event, row) => {

    // 業種ごとの行を作成し、joinで1つのHTML文字列へ結合
    const details = categories.map(d => `
      <div class="tooltip-row">
        <span class="tooltip-swatch" style="background:${d.color}"></span>
        <span>${d.label}</span>
        <strong class="tooltip-value">${row[d.key]}軒</strong>
      </div>
    `).join("");

    // 方角・内訳・合計を入れ、hidden属性を外して表示
    tooltip
      .html(`
        <div class="tooltip-heading"></div>
        <div class="tooltip-direction">北から時計回り ${row.sector_deg}°</div>
        ${details}
        <div class="tooltip-total">
          <span>この方角の合計</span>
          <strong>${row.total}軒</strong>
        </div>
      `)
      .attr("hidden", null);

    // 駅名を文字として設定し、表示位置を更新
    tooltip.select(".tooltip-heading").text(station.name);
    moveTooltip(event);
  };

  // 画面の幅に合わせてグラフを描画
  const drawChart = () => {

    // 描き直し前にツールチップを閉じる
    hideTooltip();

    // グラフは正方形。方角ラベルのために外側へ30pxの余白を確保
    const width = chartWrap.node().clientWidth;
    const outerRadius = width / 2 - 30;

    // 地図の直径は最大323px。狭い画面ではグラフに合わせて縮小
    const mapSize = Math.min(323, Math.floor(outerRadius * 2 * 0.62 - 4));

    // 地図の外側に2pxの余白を置き、その位置から棒を開始
    const innerRadius = mapSize / 2 + 2;

    // 軒数を半径に変換。scaleRadialで扇形の面積を軒数に比例させる
    const radius = d3.scaleRadial()
      .domain([0, d3.max(rows, d => d.total)])
      .nice(3)
      .range([innerRadius, outerRadius]);

    // SVGの描画範囲を設定し、描画済みの図形を削除
    const svg = d3.select("#chart").attr("viewBox", `0 0 ${width} ${width}`);
    svg.selectAll("*").remove();

    // 図形をまとめるg要素を作り、座標の原点を中央へ移動
    const g = svg.append("g")
      .attr("transform", `translate(${width / 2},${width / 2})`);

    // 軒数の目盛りを円で表示。数値のラベルは省略
    g.selectAll("circle")
      .data(radius.ticks(3))
      .join("circle")
      .attr("class", "grid-ring")
      .attr("r", radius);

    // 北・東・南・西の方向に補助線を表示
    g.selectAll("line")
      .data([0, 90, 180, 270])
      .join("line")
      .attr("class", "spoke")
      .attr("x1", d => Math.sin(d * radians) * innerRadius)
      .attr("y1", d => -Math.cos(d * radians) * innerRadius)
      .attr("x2", d => Math.sin(d * radians) * outerRadius)
      .attr("y2", d => -Math.cos(d * radians) * outerRadius);

    // stackで業種ごとの累積値を計算
    const stacked = d3.stack().keys(keys)(rows);

    // d[0]は積み上げの下端、d[1]は上端、d.dataは元の行
    // 各方向の中央から左右へ広げ、隣の棒との間に1°の隙間を確保
    const arc = d3.arc()
      .startAngle(d => (d.data.sector_deg - (sectorWidth - 1) / 2) * radians)
      .endAngle(d => (d.data.sector_deg + (sectorWidth - 1) / 2) * radians)
      .innerRadius(d => radius(d[0]))
      .outerRadius(d => radius(d[1]));

    // 業種ごとのグループを作成し、色を設定
    const groups = g.selectAll(".category")
      .data(stacked)
      .join("g")
      .attr("class", "category")
      .attr("fill", (d, i) => categories[i].color);

    // 各グループに24方向の扇形を追加
    groups.selectAll("path")
      .data(d => d)
      .join("path")
      .attr("d", arc);

    // 方角ごとに、棒の外側まで広がる操作用の扇形を用意
    const hitArc = d3.arc()
      .startAngle(d => (d.sector_deg - sectorWidth / 2) * radians)
      .endAngle(d => (d.sector_deg + sectorWidth / 2) * radians)
      .innerRadius(innerRadius)
      .outerRadius(outerRadius);

    // 透明な扇形にデータを結び付け、Tabキーでも選べるように設定
    const sectors = g.selectAll(".sector-hit")
      .data(rows)
      .join("path")
      .attr("class", "sector-hit")
      .attr("d", hitArc)
      .attr("tabindex", 0);

    // 読み上げ用に、方角・業種別件数・合計を設定
    sectors.attr("aria-label", d => {
      const counts = categories.map(c => `${c.label}${d[c.key]}軒`).join("、");
      return `${station.name}、北から時計回り${d.sector_deg}度、${counts}、合計${d.total}軒`;
    });

    // ホバー・クリック・タップ・キーボード操作でツールチップを表示
    sectors
      .on("pointerenter", showTooltip)
      .on("pointermove", moveTooltip)
      .on("pointerleave", event => {
        if (event.pointerType !== "touch") hideTooltip();
      })
      .on("click", showTooltip)
      .on("focus", showTooltip)
      .on("blur", hideTooltip);

    // 北から時計回りに、90°ずつ方角ラベルを配置
    g.selectAll("text")
      .data(["北", "東", "南", "西"])
      .join("text")
      .attr("class", "compass-label")
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "middle")
      .attr("x", (d, i) => Math.sin(i * Math.PI / 2) * (outerRadius + 18))
      .attr("y", (d, i) => -Math.cos(i * Math.PI / 2) * (outerRadius + 18))
      .text(d => d);

    // 地図の幅と高さを同じ値に設定。円形の切り抜きはCSSで指定
    d3.select("#center-map")
      .style("width", `${mapSize}px`)
      .style("height", `${mapSize}px`);
  };

  // グラフを描画し、地図を入れる要素の寸法を確定
  drawChart();

  // Leafletの座標順は「緯度、経度」
  const center = [station.lat, station.lon];

  // 地図を作成。ホイールによる意図しないズームを無効化
  const map = L.map("center-map", {
    scrollWheelZoom: false,
    zoomControl: false,
    attributionControl: false
  }).setView(center, 14);

  // 拡大・縮小ボタンを追加
  L.control.zoom({ zoomInTitle: "拡大", zoomOutTitle: "縮小" }).addTo(map);

  // OSMの地図画像を取得。出典はHTMLの注記に表示
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19
  }).addTo(map);

  // 集計の中心位置を小さな円で表示
  L.circleMarker(center, {
    radius: 4,
    color: "#fff",
    weight: 2,
    fillColor: "#26354a",
    fillOpacity: 1
  }).addTo(map);

  // 読み込み中のメッセージを非表示
  d3.select("#status").attr("hidden", true);

  // 図の外へのクリック・タップでツールチップを閉じる
  window.addEventListener("pointerdown", event => {
    if (!event.target.closest(".sector-hit")) hideTooltip();
  });
});
