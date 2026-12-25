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
  function choose(button) {
    const scene = Array.from(el('savedViews').querySelectorAll('button')).find(x=>x.textContent===button.dataset.scene);
    if (!scene) return;
    if (model.state.section) el('sectionToggle').click();
    el('resetVisibility').click();
    el('resetSun').click();
    const byTag = button.dataset.mode === 'byTag';
    el('displayMode').value = byTag ? 'original' : button.dataset.mode || 'original';
    el('displayMode').dispatchEvent(new Event('change'));
    if (el('xray').checked) el('xray').click();
    if (el('colorByTag').checked !== byTag) el('colorByTag').click();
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
    const {colorByTag, xray, mode} = model.state;
    for (const b of buttons) {
      const byTag = b.dataset.mode === 'byTag';
      const style = byTag ? 'original' : b.dataset.mode || 'original';
      const active = el('viewTitle').textContent === b.dataset.scene && !xray && colorByTag === byTag && mode === style;
      b.setAttribute('aria-pressed', String(active));
    }
  }
  function ready() {
    if (!model.state.loaded || !el('savedViews').querySelector('button')) return;
    observer.disconnect();
    for (const button of buttons) {
      button.disabled = false;
      button.onclick = () => choose(button);
    }
    for (const id of ['displayMode','colorByTag','xray']) el(id).addEventListener('change',sync);
    const activeView = new MutationObserver(sync);
    activeView.observe(el('viewTitle'),{childList:true});
    activeView.observe(el('viewport'),{attributes:true,attributeFilter:['data-mode']});
    choose(buttons[0]);
  }
  const observer = new MutationObserver(ready);
  observer.observe(el('savedViews'),{childList:true,subtree:true});
  ready();
}
frame.addEventListener('load',connect);
if (frame.contentDocument?.readyState==='complete' && frame.contentWindow.__sketchupViewer) connect();
