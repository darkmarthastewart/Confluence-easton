// "Copy this email" button: copies the whole email (header image included) so it can be pasted into Outlook or Gmail.
// Safari's own Select All on iPad skips the header image, so this selects exactly the email and copies it.
(function () {
  var mail = document.querySelector('body > table');
  if (!mail) return;
  var pre = mail.previousElementSibling && mail.previousElementSibling.tagName === 'DIV' ? mail.previousElementSibling : mail;
  var bar = document.createElement('div');
  bar.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:rgba(20,12,10,.94);text-align:center;z-index:9;font-family:Trebuchet MS,Arial,sans-serif;');
  bar.innerHTML = '<button type="button" style="font:900 17px Grandstander,Arial Rounded MT Bold,Arial,sans-serif;letter-spacing:2px;color:#F4E2CE;background:#941818;border:0;border-radius:30px;padding:14px 30px;box-shadow:0 3px 0 #4A200E;cursor:pointer">COPY THIS EMAIL</button><div style="color:#C9BBAA;font-size:14px;padding-top:8px">Then open a new email and paste.</div>';
  document.body.appendChild(bar);
  document.body.style.paddingBottom = '110px';
  var btn = bar.querySelector('button'), note = bar.querySelector('div');
  function done(ok) {
    btn.textContent = ok ? 'COPIED ✓' : 'COPY THIS EMAIL';
    note.textContent = ok ? 'Now open a new email, tap the message area and choose Paste.' : 'Copying didn’t work here. Tap and hold the email, then Select All and Copy.';
  }
  btn.addEventListener('click', function () {
    var sel = window.getSelection(), r = document.createRange();
    r.setStartBefore(pre); r.setEndAfter(mail);
    sel.removeAllRanges(); sel.addRange(r);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    if (ok) { setTimeout(function () { sel.removeAllRanges(); }, 400); return done(true); }
    if (navigator.clipboard && window.ClipboardItem) {
      var html = pre.outerHTML + mail.outerHTML;
      navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([mail.innerText], { type: 'text/plain' }) })])
        .then(function () { sel.removeAllRanges(); done(true); }, function () { done(false); });
    } else done(false);
  });
})();
