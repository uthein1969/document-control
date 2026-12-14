window.addEventListener('error', function(e) {
  const el = document.createElement('div');
  el.style.position = 'fixed'; el.style.top = '0'; el.style.left = '0'; el.style.zIndex = '999999';
  el.style.background = 'red'; el.style.color = 'white'; el.style.padding = '20px';
  el.innerText = 'ERROR: ' + e.message + '\n' + (e.error ? e.error.stack : '');
  document.body.appendChild(el);
});
window.addEventListener('unhandledrejection', function(e) {
  const el = document.createElement('div');
  el.style.position = 'fixed'; el.style.top = '50px'; el.style.left = '0'; el.style.zIndex = '999999';
  el.style.background = 'orange'; el.style.color = 'white'; el.style.padding = '20px';
  el.innerText = 'PROMISE REJECTION: ' + e.reason;
  document.body.appendChild(el);
});
