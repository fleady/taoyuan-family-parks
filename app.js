(() => {
  'use strict';

  const state = {
    meta: null,
    personas: [],
    parks: [],
    persona: 'all',
    district: 'all',
    search: '',
    sort: 'total',
    features: new Set(),
    primaryId: null,
    compareId: '',
    carouselIdx: {}
  };

  const $ = (id) => document.getElementById(id);

  function totalScore(park) {
    const s = park.scores;
    return s.energy + s.variety + s.shade + s.parking + s.restroom;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildCarouselHtml(park, keyPrefix) {
    const photos = park.photos && park.photos.length ? park.photos : [];
    const key = `${keyPrefix}:${park.id}`;
    const idx = Math.max(0, Math.min(state.carouselIdx[key] || 0, Math.max(0, photos.length - 1)));
    state.carouselIdx[key] = idx;
    const current = photos[idx] || { url: '', caption: park.name };

    const dots = photos.map((_, i) => `
      <button type="button" class="carousel-dot ${i === idx ? 'active' : ''}" data-carousel-key="${escapeHtml(key)}" data-dot-idx="${i}" aria-label="查看第 ${i + 1} 張照片"></button>
    `).join('');

    const thumbs = (keyPrefix === 'hero' && photos.length > 1) ? `
      <div class="carousel-thumbs">
        ${photos.map((p, i) => `
          <button type="button" class="carousel-thumb ${i === idx ? 'active' : ''}" data-carousel-key="${escapeHtml(key)}" data-dot-idx="${i}" aria-label="跳至第 ${i + 1} 張照片">
            <img src="${escapeHtml(p.url)}" alt="${escapeHtml(park.name)} 縮圖 ${i + 1}" loading="lazy" referrerpolicy="no-referrer">
          </button>
        `).join('')}
      </div>
    ` : '';

    return `
      <div class="carousel-stage">
        <img src="${escapeHtml(current.url)}" alt="${escapeHtml(park.name)}實景照片 ${idx + 1}" loading="lazy" referrerpolicy="no-referrer">
        ${photos.length > 1 ? `
          <button type="button" class="carousel-btn prev" data-carousel-key="${escapeHtml(key)}" data-dir="-1" aria-label="上一張照片">
            <svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button type="button" class="carousel-btn next" data-carousel-key="${escapeHtml(key)}" data-dir="1" aria-label="下一張照片">
            <svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        ` : ''}
      </div>
      <div class="carousel-dots">${dots}</div>
      ${thumbs}
      <div class="carousel-caption">${escapeHtml(current.caption)}（${idx + 1} / ${photos.length}）</div>
    `;
  }

  async function init() {
    try {
      const res = await fetch('./parks.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.meta = data.meta;
      state.personas = data.personas || [];
      state.parks = data.parks || [];
      state.primaryId = state.parks[0]?.id || null;
      state.compareId = state.parks[1]?.id || '';

      renderHeaderStats();
      renderPersonaTabs();
      renderDistrictOptions();
      renderFeatureChips();
      renderCompareSelects();
      bindEvents();
      renderAll();
    } catch (err) {
      $('cards-grid').innerHTML = `<div class="empty-state"><h3>資料載入失敗</h3><p>請透過本機伺服器開啟本頁，無法讀取 parks.json（${escapeHtml(err.message)}）。</p></div>`;
    }
  }

  function renderHeaderStats() {
    const districts = new Set(state.parks.map((p) => p.district));
    $('site-title').textContent = state.meta.title;
    $('stat-total').textContent = `${state.parks.length} 座`;
    $('stat-districts').textContent = `${districts.size} 區`;
    $('stat-updated').textContent = state.meta.updatedAt;
  }

  function renderPersonaTabs() {
    const wrap = $('persona-tabs');
    const buttons = [{ id: 'all', name: '全部族群' }, ...state.personas];
    wrap.innerHTML = buttons
      .map((p) => `<button type="button" class="pill-btn ${state.persona === p.id ? 'active' : ''}" data-persona="${escapeHtml(p.id)}">${escapeHtml(p.name)}</button>`)
      .join('');
  }

  function renderDistrictOptions() {
    const select = $('district-select');
    const counts = {};
    state.parks.forEach((p) => {
      counts[p.district] = (counts[p.district] || 0) + 1;
    });
    const districts = Object.keys(counts);
    districts.forEach((d) => {
      const opt = document.createElement('option');
      opt.value = d;
      opt.textContent = `${d} (${counts[d]})`;
      select.appendChild(opt);
    });
  }

  function renderFeatureChips() {
    const allFeatures = [...new Set(state.parks.flatMap((p) => p.playFeatures))];
    const wrap = $('feature-chips');
    wrap.innerHTML = `<span style="font-size:13px;color:var(--muted)">遊具快篩：</span>` + allFeatures
      .map((f) => `<button type="button" class="feature-chip ${state.features.has(f) ? 'active' : ''}" data-feature="${escapeHtml(f)}">${escapeHtml(f)}</button>`)
      .join('');
  }

  function renderCompareSelects() {
    const primarySel = $('primary-select');
    const compareSel = $('compare-select');

    primarySel.innerHTML = state.parks
      .map((p) => `<option value="${escapeHtml(p.id)}">[${escapeHtml(p.district)}] ${escapeHtml(p.name)}</option>`)
      .join('');
    primarySel.value = state.primaryId || '';

    compareSel.innerHTML = `<option value="">不對比（單看主公園）</option>` + state.parks
      .map((p) => `<option value="${escapeHtml(p.id)}">[${escapeHtml(p.district)}] ${escapeHtml(p.name)}</option>`)
      .join('');
    compareSel.value = state.compareId || '';
  }

  function getFilteredParks() {
    const q = state.search.trim().toLowerCase();
    const list = state.parks.filter((p) => {
      if (state.persona !== 'all' && !p.personaTags.includes(state.persona)) return false;
      if (state.district !== 'all' && p.district !== state.district) return false;
      for (const feat of state.features) {
        if (!p.playFeatures.includes(feat)) return false;
      }
      if (q) {
        const hay = `${p.name} ${p.district} ${p.address} ${p.highlights} ${p.playFeatures.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (state.sort === 'total') return totalScore(b) - totalScore(a);
      return (b.scores[state.sort] || 0) - (a.scores[state.sort] || 0);
    });

    return list;
  }

  function renderRadarAndBars() {
    const primary = state.parks.find((p) => p.id === state.primaryId) || state.parks[0];
    const compare = state.parks.find((p) => p.id === state.compareId) || null;
    if (!primary) return;

    $('hero-carousel').innerHTML = buildCarouselHtml(primary, 'hero');

    const dims = state.meta.scoreDimensions;
    const cx = 200;
    const cy = 160;
    const maxR = 96;
    const count = dims.length;

    const pointAt = (idx, val) => {
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
      const r = (val / 5) * maxR;
      return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
    };

    let gridSvg = '';
    for (let level = 1; level <= 5; level += 1) {
      const pts = dims.map((_, i) => pointAt(i, level).map((n) => n.toFixed(1)).join(',')).join(' ');
      gridSvg += `<polygon points="${pts}" fill="none" stroke="#E6DFD5" stroke-width="${level === 5 ? 1.5 : 1}"/>`;
    }

    let axesSvg = '';
    dims.forEach((d, i) => {
      const [x, y] = pointAt(i, 5);
      const [lx, ly] = pointAt(i, 6.25);
      const anchor = Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end';
      axesSvg += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#E6DFD5" stroke-width="1"/>`;
      axesSvg += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle" font-size="13" font-weight="600" fill="#2D2926">${escapeHtml(d.label)}</text>`;
    });

    const polyPoints = (park) => dims.map((d, i) => pointAt(i, park.scores[d.key]).map((n) => n.toFixed(1)).join(',')).join(' ');

    let dataSvg = `<polygon points="${polyPoints(primary)}" fill="rgba(79, 111, 82, 0.24)" stroke="#4F6F52" stroke-width="2.5"/>`;
    dims.forEach((d, i) => {
      const [px, py] = pointAt(i, primary.scores[d.key]);
      dataSvg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="#4F6F52"/>`;
    });

    if (compare) {
      dataSvg += `<polygon points="${polyPoints(compare)}" fill="rgba(200, 125, 94, 0.20)" stroke="#C87D5E" stroke-width="2.5" stroke-dasharray="5 3"/>`;
      dims.forEach((d, i) => {
        const [px, py] = pointAt(i, compare.scores[d.key]);
        dataSvg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="#C87D5E"/>`;
      });
    }

    $('radar-svg').innerHTML = gridSvg + axesSvg + dataSvg;

    $('radar-legend').innerHTML = `
      <span class="legend-item"><span class="dot dot-primary"></span>${escapeHtml(primary.name)}（總分 ${totalScore(primary)}/25）</span>
      ${compare ? `<span class="legend-item"><span class="dot dot-compare"></span>${escapeHtml(compare.name)}（總分 ${totalScore(compare)}/25）</span>` : ''}
    `;

    $('bars-list').innerHTML = dims.map((d) => {
      const v1 = primary.scores[d.key];
      const v2 = compare ? compare.scores[d.key] : null;
      const diffText = compare ? ` vs ${v2} 分` : '';
      return `
        <div class="bar-row">
          <div class="bar-head">
            <span>${escapeHtml(d.label)}</span>
            <span>${v1} / 5 分${diffText}</span>
          </div>
          <div class="bar-track"><div class="bar-fill-primary" style="width:${(v1 / 5) * 100}%"></div></div>
          ${compare ? `<div class="bar-track"><div class="bar-fill-compare" style="width:${(v2 / 5) * 100}%"></div></div>` : ''}
        </div>
      `;
    }).join('');

    $('primary-detail').innerHTML = `
      <p><strong>${escapeHtml(primary.district)}｜${escapeHtml(primary.name)}</strong>（適齡 ${escapeHtml(primary.ageRange)}）</p>
      <p><strong>遊具亮點：</strong>${escapeHtml(primary.highlights)}</p>
      <p><strong>地址：</strong>${escapeHtml(primary.address)} ・ <a href="${escapeHtml(primary.mapUrl)}" target="_blank" rel="noopener noreferrer">開啟 Google 地圖導航</a> ・ <a href="${escapeHtml(primary.mapUrl)}" target="_blank" rel="noopener noreferrer">看 Google 地圖最新遊客實拍</a></p>
      <div class="avoid-box"><strong>避坑提醒：</strong>${escapeHtml(primary.avoidTip)}</div>
    `;
  }

  function renderCards() {
    const filtered = getFilteredParks();
    $('stat-filtered').textContent = `${filtered.length} 座`;

    const grid = $('cards-grid');
    const empty = $('empty-state');

    if (filtered.length === 0) {
      grid.innerHTML = '';
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    grid.innerHTML = filtered.map((p) => `
      <article class="park-card">
        <div class="carousel-box" data-card-carousel="${escapeHtml(p.id)}">
          ${buildCarouselHtml(p, 'card')}
        </div>
        <div class="card-top">
          <span class="district-badge">${escapeHtml(p.district)}</span>
          <span class="score-pill">綜合 ${totalScore(p)} / 25</span>
        </div>
        <h3>${escapeHtml(p.name)}</h3>
        <p class="park-meta">${escapeHtml(p.address)}｜${escapeHtml(p.openStatus)}</p>
        <div class="tags-row">
          ${p.playFeatures.map((f) => `<span class="tag">${escapeHtml(f)}</span>`).join('')}
        </div>
        <p class="card-desc">${escapeHtml(p.highlights)}</p>
        <div class="card-actions">
          <button type="button" class="btn-card primary" data-action="primary" data-id="${escapeHtml(p.id)}">設為主看圖表</button>
          <button type="button" class="btn-card" data-action="compare" data-id="${escapeHtml(p.id)}">加入對比</button>
          <a class="btn-card" href="${escapeHtml(p.mapUrl)}" target="_blank" rel="noopener noreferrer">地圖導航</a>
        </div>
      </article>
    `).join('');
  }

  function renderAll() {
    renderRadarAndBars();
    renderCards();
  }

  function handleCarouselInteraction(target) {
    const btn = target.closest('[data-carousel-key]');
    if (!btn) return false;
    const key = btn.dataset.carouselKey;
    const [prefix, parkId] = key.split(':');
    const park = state.parks.find((p) => p.id === parkId);
    if (!park || !park.photos || !park.photos.length) return true;

    const len = park.photos.length;
    const cur = state.carouselIdx[key] || 0;
    if (btn.dataset.dotIdx !== undefined) {
      state.carouselIdx[key] = Number(btn.dataset.dotIdx);
    } else {
      const dir = Number(btn.dataset.dir || 1);
      state.carouselIdx[key] = (cur + dir + len) % len;
    }

    if (prefix === 'hero') {
      $('hero-carousel').innerHTML = buildCarouselHtml(park, 'hero');
    } else {
      const box = document.querySelector(`[data-card-carousel="${CSS.escape(parkId)}"]`);
      if (box) box.innerHTML = buildCarouselHtml(park, 'card');
    }
    return true;
  }

  function resetFilters() {
    state.persona = 'all';
    state.district = 'all';
    state.search = '';
    state.sort = 'total';
    state.features.clear();
    $('search-input').value = '';
    $('district-select').value = 'all';
    $('sort-select').value = 'total';
    renderPersonaTabs();
    renderFeatureChips();
    renderCards();
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      handleCarouselInteraction(e.target);
    });

    $('persona-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-persona]');
      if (!btn) return;
      state.persona = btn.dataset.persona;
      renderPersonaTabs();
      renderCards();
    });

    $('feature-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-feature]');
      if (!btn) return;
      const feat = btn.dataset.feature;
      if (state.features.has(feat)) state.features.delete(feat);
      else state.features.add(feat);
      renderFeatureChips();
      renderCards();
    });

    $('district-select').addEventListener('change', (e) => {
      state.district = e.target.value;
      renderCards();
    });

    $('sort-select').addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderCards();
    });

    $('search-input').addEventListener('input', (e) => {
      state.search = e.target.value;
      renderCards();
    });

    $('reset-btn').addEventListener('click', resetFilters);
    $('empty-reset-btn').addEventListener('click', resetFilters);

    $('primary-select').addEventListener('change', (e) => {
      state.primaryId = e.target.value;
      renderRadarAndBars();
    });

    $('compare-select').addEventListener('change', (e) => {
      state.compareId = e.target.value;
      renderRadarAndBars();
    });

    $('cards-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const { action, id } = btn.dataset;
      if (action === 'primary') {
        state.primaryId = id;
        $('primary-select').value = id;
      } else if (action === 'compare') {
        state.compareId = id;
        $('compare-select').value = id;
      }
      renderRadarAndBars();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
