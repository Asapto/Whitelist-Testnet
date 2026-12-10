/* Loaded in the head so script failures remain visible under a strict CSP. */
(function () {
  'use strict';
  document.addEventListener('error', function (event) {
    var target = event.target;
    if (target && target.tagName === 'SCRIPT' && target.getAttribute('data-script-fallback') === 'order-failed') {
      document.documentElement.classList.add('order-failed');
    }
  }, true);
})();
