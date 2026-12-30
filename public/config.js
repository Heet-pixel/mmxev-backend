/* ============================================================
   MMxEV frontend config  -  EDIT API_BASE BEFORE DEPLOYING
   ------------------------------------------------------------
   API_BASE = public HTTPS URL of your backend (mmxev-backend),
   no trailing slash. e.g. https://api.mmxev.com
   ============================================================ */
(function () {
  var API = ''; // server.js serves the website and the API together
  window.MM_CONFIG = { API_BASE: API };

  /* Send every relative "/api/..." request to the backend, with cookies. */
  var f = window.fetch;
  window.fetch = function (input, init) {
    if (typeof input === 'string' && input.charAt(0) === '/' && input.indexOf('/api/') === 0) {
      input = API + input;
      init = Object.assign({}, init, { credentials: 'include' });
    }
    return f.call(this, input, init);
  };

  /* "Sign out" links: call the API, then go home. */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="/logout"]');
    if (!a) return;
    e.preventDefault();
    fetch('/api/logout', { method: 'POST' }).catch(function () {}).then(function () { location.href = '/'; });
  });
})();
/* Count one page view for the admin traffic screen (admin page excluded) */
(function () {
  if (/admin/.test(location.pathname)) return;
  var fresh = false;
  try { var d = new Date().toDateString(); fresh = localStorage.getItem('mm-seen') !== d; localStorage.setItem('mm-seen', d); } catch (e) {}
  fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page: location.pathname, fresh: fresh }) }).catch(function () {});
})();
