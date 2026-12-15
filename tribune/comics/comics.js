// A strip whose image fails to load drops to its link form: name, credit and page link.
(function () {
  function broke(img) {
    var a = img.closest && img.closest('article.strip');
    if (a) a.classList.add('broken');
  }
  document.addEventListener('error', function (ev) {
    if (ev.target && ev.target.tagName === 'IMG') broke(ev.target);
  }, true);
  document.addEventListener('DOMContentLoaded', function () {
    var imgs = document.querySelectorAll('article.strip img');
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].complete && imgs[i].naturalWidth === 0 && imgs[i].currentSrc) broke(imgs[i]);
    }
  });
})();
