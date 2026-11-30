# 桃園市 5–10 歲親子公園評比網站

- **專案狀態**：已完成（Swarm 五人團隊接力實作與瀏覽器驗收）
- **目標受眾**：桃園市 5–10 歲（大班至國小中年級）親子家庭
- **核心特色**：
  - 涵蓋桃園市全部 13 個行政區，共 24 座真實親子／共融公園
  - 柔和低彩度繪本編輯風（奶油底色＋森林苔綠／陶土暖橘）
  - 純向量 inline SVG 五維度評分雷達圖與長條對比圖
  - 四大族群切換、13 區篩選、遊具快篩、排序與空篩選一鍵重置

## 檔案清單
- [research-plan.md](research-plan.md)：`@worker-1` 族群痛點與 13 區選點規劃
- [parks.json](parks.json)：`@worker-2` 聯網查核後之結構化公園資料（24 座、13 區）
- [design-system.md](design-system.md) / [styles.css](styles.css)：`@worker-3` 繪本編輯風設計規範與樣式
- [index.html](index.html) / [app.js](app.js)：`@worker-4` 全端互動網站

## 本機預覽方式
```powershell
cd "f:\【楊小強-AI助理】\400_Project\taoyuan-family-parks"
python -m http.server 8765
```
開啟 `http://localhost:8765/` 即可預覽。
