/* The notice a page shows when it is opened straight from disk (a file:// address): browsers do
   not load ES modules from there, so the pages need a web server: it points to the starters
   (startServer.cmd, startServer.command) and the command they run. A classic script, the first a
   page runs, with nothing of the modules. Its look: host/fromDiskNotice.css. */
// @ts-check
if (location.protocol === 'file:') {
  const notice = document.createElement('div');
  notice.className = 'fromDiskNotice';
  notice.setAttribute('role', 'alert');
  notice.innerHTML =
    '<div class="fromDiskNoticeBox"><h1>The Module Factory needs a web server</h1>' +
    '<p>Browsers do not run its scripts from a file opened straight from disk. In its folder, ' +
    'double-click <code>startServer.cmd</code> (Windows) or <code>startServer.command</code> ' +
    '(macOS and Linux): it serves the folder with Python and opens the page.</p>' +
    '<p>Or run this in its folder</p>' +
    '<pre>py -m http.server 8001</pre>' +
    '<p>(<code>python3 -m http.server 8001</code> on macOS and Linux), then open ' +
    '<a href="http://localhost:8001/">http://localhost:8001/</a>.</p></div>';
  document.body.append(notice);
}
