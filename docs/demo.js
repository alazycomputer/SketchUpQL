// SPDX-License-Identifier: GPL-3.0-or-later
// The embedded viewer is the plugin's own offline bundle and worker.
const frame = document.querySelector('iframe');
const buttons = Array.from(document.querySelectorAll('[data-scene]'));
function connect() {
  const doc = frame.contentDocument;
  const el = id => doc.getElementById(id);
  if (!el('savedViews')) return;
  const model = frame.contentWindow.__sketchupViewer;
  if (!model) return;
  el('openSnippet').hidden = true; // Saving beside a local model requires the native host.
  if (!navigator.userAgent.includes('Windows')) {
    for (const glyph of doc.querySelectorAll('.glyph')) glyph.hidden = true;
  }
  function choose(button) {
    const scene = Array.from(el('savedViews').querySelectorAll('button')).find(x=>x.textContent===button.dataset.scene);
    if (!scene) return;
    if (model.state.section) el('sectionToggle').click();
    el('resetVisibility').click();
    el('resetSun').click();
    el('displayMode').value = button.dataset.mode || 'original';
    el('displayMode').dispatchEvent(new Event('change'));
    scene.click();
    if (frame.clientWidth > 960 && el('viewsPanel').hidden) {
      if (!el('layersPanel').hidden) el('layersTab').click();
      el('viewsTab').click();
      doc.querySelector('.panels').scrollTop=0;
    }
    if (frame.clientWidth < 960 && !doc.body.classList.contains('sidebar-hidden')) el('toggleSidebar').click();
    sync();
  }
  function sync() {
    for (const b of buttons) b.setAttribute('aria-pressed', String(el('viewTitle').textContent===b.dataset.scene && model.state.mode===(b.dataset.mode || 'original')));
  }
  function ready() {
    if (!model.state.loaded || !el('savedViews').querySelector('button')) return;
    observer.disconnect();
    for (const button of buttons) {
      button.disabled = false;
      button.onclick = () => choose(button);
    }
    el('displayMode').addEventListener('change',sync);
    new MutationObserver(sync).observe(el('viewTitle'),{childList:true});
    choose(buttons[0]);
  }
  const observer = new MutationObserver(ready);
  observer.observe(el('savedViews'),{childList:true,subtree:true});
  ready();
}
frame.addEventListener('load',connect);
if (frame.contentDocument?.readyState==='complete' && frame.contentWindow.__sketchupViewer) connect();
