// ホームページのお知らせ表示
// 最新3件を表示し、4件目以降は「もっと見る」を押すと表示する。
(function () {
  'use strict';

  var LIMIT = 3;
  var box = document.getElementById('newsFeed');
  if (!box) return;

  function formatDate(s) {
    return String(s).replace(/-/g, '.');
  }

  function render(items) {
    box.innerHTML = '';

    var list = document.createElement('div');
    list.className = 'nf-list';

    items.forEach(function (item, i) {
      var article = document.createElement('article');
      article.className = 'nf-item';
      article.dataset.article = 'news_' + String(item.id || item.date).replace(/[^a-zA-Z0-9-]/g, '').slice(0, 40);
      if (i >= LIMIT) article.hidden = true;

      var meta = document.createElement('p');
      meta.className = 'nf-meta';
      meta.textContent = formatDate(item.date) + '　' + item.department;
      article.appendChild(meta);

      var title = document.createElement('h3');
      title.className = 'nf-title';
      title.textContent = item.title;
      article.appendChild(title);

      var body = document.createElement('p');
      body.className = 'nf-body';
      body.textContent = item.body;
      article.appendChild(body);

      if (item.link) {
        var p = document.createElement('p');
        p.className = 'nf-link';
        var a = document.createElement('a');
        a.href = item.link;
        a.target = '_blank';
        a.rel = 'noopener';
        // 表示名があればそれを、なければURLをそのまま表示する
        a.textContent = item.linkLabel || item.link;
        p.appendChild(a);
        article.appendChild(p);
      }

      list.appendChild(article);
    });

    box.appendChild(list);

    if (items.length > LIMIT) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nf-more';
      btn.textContent = 'もっと見る';
      btn.setAttribute('aria-expanded', 'false');
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') === 'true';
        var articles = list.querySelectorAll('.nf-item');
        for (var i = LIMIT; i < articles.length; i++) articles[i].hidden = open;
        btn.setAttribute('aria-expanded', open ? 'false' : 'true');
        btn.textContent = open ? 'もっと見る' : '閉じる';
      });
      box.appendChild(btn);
    }
  }

  function showError() {
    var message = document.createElement('p');
    message.className = 'nf-empty';
    message.textContent = 'お知らせを読み込めませんでした。';
    box.replaceChildren(message);
  }

  async function loadNews() {
    if (typeof NSCC_API !== 'string' || !NSCC_API.startsWith('http')) {
      showError();
      return;
    }

    // 一時的な通信障害や空の応答の場合は一度だけ再取得する。
    for (var attempt = 0; attempt < 2; attempt++) {
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 10000);
      try {
        var response = await fetch(NSCC_API + '?action=list', { signal: controller.signal });
        if (!response.ok) continue;
        var data = await response.json();
        if (data && data.ok && Array.isArray(data.items) && data.items.length) {
          render(data.items);
          return;
        }
      } catch (error) {
        // タイムアウトや不正な応答も取得失敗として扱う。
      } finally {
        clearTimeout(timer);
      }
    }
    showError();
  }

  loadNews();
})();
