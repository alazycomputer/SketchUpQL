// SPDX-License-Identifier: GPL-3.0-or-later
const messages = {
  immersive: ["Immersive view","沉浸视图"],
  exitImmersive: ["Exit immersive view","退出沉浸视图"],
  decoderDetails: ["Decoder details","解码详情"],
  noVisible: ["No visible geometry","没有可见几何体"],
  nameHeading: ["Name","名称"],
  onHeading: ["On","开"],
  colorHeading: ["Color","颜色"],
  countHeading: ["Count","数量"],
  typeHeading: ["Type","类型"],
  views: ["Viewport views","视图"],
  projectionLabel: ["Projection","投影方式"],
  subtitle: ["Local model preview","本地模型预览"],
  displayModes: ["Display modes","显示模式"],
  displayMode: ["Display mode","显示模式"],
  rendered: ["Rendered","渲染"],
  materialColors: ["Material colors","材质颜色"],
  shaded: ["Shaded","着色"],
  ghosted: ["Ghosted","半透明"],
  saveImage: ["Save image","保存图像"],
  snippetTip: ["Save current view as an image · Ctrl+Shift+S","保存当前视图为图像 · Ctrl+Shift+S"],
  snippetDestination: ["Saves beside {0}","保存至 {0} 所在文件夹"],
  snippetFormat: ["Format","格式"],
  snippetResolution: ["Resolution","分辨率"],
  jpegQuality: ["JPEG quality","JPEG 质量"],
  snippetSave: ["Save","保存"],
  snippetClose: ["Close","关闭"],
  snippetBusy: ["Saving image…","正在保存图像…"],
  snippetSuccess: ["Saved {0}","已保存 {0}"],
  snippetFailed: ["Couldn’t save the image. {0}","无法保存图像。{0}"],
  snippetTooLarge: ["Choose a smaller resolution or reduce the preview window size.","请选择较低分辨率或缩小预览窗口。"],
  lineWeight: ["Line weight","线宽"],
  sun: ["Sun","太阳"],
  azimuthTip: ["Clockwise from +Y toward +X","从 +Y 轴朝 +X 轴顺时针旋转"],
  azimuth: ["Azimuth","方位角"],
  altitude: ["Altitude","高度角"],
  resetSun: ["Reset direction","重置方向"],
  unlitSun: ["Choose a shaded display mode to see the sun.","切换到着色显示模式以查看光照。"],
  modelView: ["Saved camera","保存的相机"],
  noViews: ["No saved views in this model","模型中没有已保存的视图"],
  setView: ["Set view","设置视图"],
  pen: ["Pen","钢笔"],
  viewports: ["Model camera","模型相机"],
  namedViews: ["Scenes","场景"],
  savedViews: ["Saved views","已保存视图"],
  arctic: ["Arctic","北极"],
  original: ["Original","原始"],
  originalTip: ["File materials and object colors","文件材质 / 物体色"],
  clay: ["Clay","灰模"],
  clayTip: ["Uniform clay shading","统一灰模"],
  wire: ["Wireframe","线框"],
  wireTip: ["Wireframe · W","线框 · W"],
  objectColors: ["Object colors","彩色"],
  objectColorsTip: ["Color by object · C","自动为不同对象分配颜色 · C"],
  projectionTip: ["Switch between Parallel and Perspective · O","切换正交 / 透视 · O"],
  perspective: ["Perspective","透视"],
  parallel: ["Parallel","正交"],
  themeTip: ["Switch background","切换背景"],
  light: ["Light","浅色"],
  dark: ["Dark","深色"],
  structure: ["Model structure","模型结构"],
  restore: ["Restore","恢复"],
  restoreTip: ["Restore visibility saved in the file","恢复文件原始显隐"],
  layers: ["Tags","标签"],
  objects: ["Objects","对象"],
  search: ["Find tags or objects…","查找标签或对象…"],
  searchLabel: ["Find tags or objects","查找标签或对象"],
  modelInfo: ["Model info","模型信息"],
  waiting: ["Waiting for model","等待载入"],
  viewport: ["3D model preview","三维模型预览"],
  panel: ["Panels","面板"],
  panelTip: ["Model structure · T","模型结构 · T"],
  iso: ["Iso","等轴"],
  isoTip: ["Perspective view · 1","透视视图 · 1"],
  front: ["Front","前"],
  frontTip: ["Front view · 2","前视 · 2"],
  right: ["Right","右"],
  rightTip: ["Right view · 3","右视 · 3"],
  top: ["Top","顶"],
  topTip: ["Top view · 4","顶视 · 4"],
  fit: ["Zoom extents","适应"],
  fitTip: ["Fit visible geometry · F","适应可见模型 · F"],
  grid: ["Grid","网格"],
  gridTip: ["Ground grid","地面网格"],
  section: ["Clip","剖切"],
  sectionTip: ["Clipping plane · S","剖切 · S"],
  isolate: ["Isolate","独显"],
  isolateTip: ["Show selected object only · I","仅显示选中对象 · I"],
  showAll: ["Show all","全显"],
  showAllTip: ["Show all objects, including those hidden in the file","显示所有对象，包括原始隐藏对象"],
  axis: ["Clipping axis","剖切轴"],
  position: ["Clipping position","剖切位置"],
  uncapped: ["Uncapped","无封口"],
  loading: ["Loading","加载中"],
  init: ["Starting the local renderer…","正在初始化本地渲染组件…"],
  unavailable: ["Unable to preview this model","无法预览此模型"],
  retry: ["Reload","重新载入"],
  dismiss: ["Dismiss warning","收起提示"],
  initialStatus: ["SketchUpQL v0.1.0 · Preview","SketchUpQL v0.1.0 · 测试版"],
  navigation: ["Left drag to orbit · Right drag to pan · Scroll to zoom · Double-click to focus · Space to close","左键旋转 · 右键平移 · 滚轮缩放 · 双击聚焦 · 空格关闭"],
  language: ["Language (changing reloads the preview)","语言（切换后重新载入预览）"],
  system: ["System default","跟随系统"],
  parseError: ["The file could not be read or contains unsupported geometry.","文件解析失败或此文件包含尚不支持的几何类型。"],
  previewFailed: ["Preview failed · Close and reopen to try again","SKP v0.1.0 · 预览失败 · 可关闭后重试"],
  contextLost: ["The graphics device lost its rendering context. Close and reopen the preview.","显卡渲染上下文已丢失。请关闭预览后重试。"],
  modelUnits: [" model units"," 模型单位"],
  showObject: ["Show ","显示 "],
  noMatches: ["No matches","没有匹配的条目"],
  treeWaiting: ["Tags and objects appear when the model loads","载入模型后显示标签和对象"],
  fallbackName: ["SketchUp model.skp","SketchUp 模型.skp"],
  reading: ["Reading model…","读取模型…"],
  readFile: ["Reading SKP file","读取 SKP 文件"],
  localOnly: ["The file is processed on this device.","文件仅在本机解析，不上传到网络。"],
  stillLoading: ["Still reading the model","模型仍在解析"],
  largeModels: ["Large models and nested components can take longer. Close the preview to cancel.","大文件和嵌套组件需要更多时间。可关闭预览取消。"],
  readHost: ["Reading model from QuickLook","从 QuickLook 读取模型"],
  badHeader: ["This file has an invalid SketchUp SKP header.","此文件没有有效的 SketchUp SKP 文件头。"],
  parseMeshes: ["Reading geometry and display meshes","解析模型与显示网格"],
  meshWarning: ["Some model data could not be displayed. See the reader details below.","部分模型数据无法显示，请查看下方详情。"],
  noGeometry: ["No displayable faces or edges were found. The model may be empty or unsupported.","未找到可显示的面或边。模型可能为空或不受支持。"],
  allHidden: ["All objects are hidden in the file. Choose Show all to see them.","模型中的对象初始均不可见。可点击“全显”查看。"],
  denseMesh: ["This model has a dense mesh. Navigation speed depends on your graphics hardware.","模型网格较密，交互速度取决于显卡性能。"],
  decoderFailed: ["Could not start the local OpenSKP reader. Reinstall the full plugin.","无法启动本地 OpenSKP 读取器。请重新安装完整插件。"],
  transferFailed: ["Model transfer failed. Reinstall the full plugin and restart QuickLook.","模型文件传输失败。请安装完整的 v0.1.0 插件并重启 QuickLook。"],
  waitForHost: ["Waiting for QuickLook","等待 QuickLook 载入模型"],
  openInExplorer: ["Select a .skp file in File Explorer and press Space.","请安装插件后，在资源管理器中选中 .skp 文件并按空格。"],
  timeout: ["QuickLook timed out while reading the file. Reload and check that the file is available locally.","宿主传输模型超时。请重新载入；若仍失败，请确认文件已下载到本机。"],
  badTransfer: ["Invalid transfer parameters or file larger than 512 MiB. Check the file and plugin installation.","模型传输参数无效，或文件超过 512 MB。请安装完整的 v0.1.0 插件后再试。"],
  hostFailed: ["QuickLook could not read the selected file.","宿主无法读取所选模型文件。"],
  transferOrder: ["The file size or chunk order changed. Reload the preview.","模型文件大小或传输顺序发生变化，请重新载入。"],
  badChunk: ["Invalid model chunk. Reload the preview.","模型分块内容无效，请重新载入。"],
  badLength: ["The model data length is inconsistent. Reload the preview.","模型数据长度不一致，请重新载入。"],
  incomplete: ["Model transfer was incomplete. Reload the preview.","模型传输尚未完整结束，请重新载入。"],
  selection: ["{0} · {1} · Bounds {2}","{0} · {1} · 包围盒 {2}"],
  layerCount: ["Tags: {0}","{0} 个标签"],
  objectCount: ["Previewable objects: {0}","{0} 个可预览对象"],
  transferProgress: ["{0} / {1} MiB · Local transfer","{0} / {1} MiB · 本机分块传输"],
  readFailed: ["Unable to read the file (HTTP {0}). Check that it is still available locally.","无法读取模型文件（{0}）。请确认文件仍在原位置且已下载到本机。"],
  parseProgress: ["{0} MiB · Reading tags, objects, and materials…","{0} MiB · 正在读取标签、对象和材质…"],
  layerName: ["Tag {0}","标签 {0}"],
  summary: ["Objects: {0} · Tags: {1}","{0} 个可预览对象 · {1} 个标签"],
  triangles: ["Mesh triangles: {0}","网格三角面 {0}"],
  bounds: ["Visible bounds: {0}","可见包围盒 {0}"],
  status: ["Objects: {0} · Triangles: {1} · Read-only preview","{0} 对象 · {1} 三角面 · 只读预览"],
  graphicsError: ["Unable to start 3D rendering. {0}\nCheck your WebView2 runtime and graphics driver.","三维渲染初始化失败：{0}\n请更新 WebView2 Runtime 和显卡驱动。"],
  brand: ["SketchUpQL v0.1.0 · Offline preview","SketchUpQL v0.1.0 · 离线预览"],
};

const query = new URLSearchParams(location.search);
const host = window.chrome?.webview;
const storageKey = 'SketchUpQL.language';

function readPreference() {
  if (host) return query.get('language') || 'auto';
  try { return localStorage.getItem(storageKey) || 'auto'; }
  catch { return 'auto'; }
}

const preference = readPreference();
const systemLanguage = (host && query.get('system')) || navigator.language;
export const locale = preference === 'auto'
  ? (/^zh(?:-|$)/i.test(systemLanguage) ? 'zh-CN' : 'en')
  : (preference === 'zh-CN' ? 'zh-CN' : 'en');

export function t(key, ...values) {
  return messages[key][locale === 'zh-CN' ? 1 : 0].replace(/\{(\d+)\}/g, (_, index) => values[index]);
}

export function initializeLanguagePicker() {
  document.documentElement.lang = locale;
  for (const attribute of ['textContent', 'title', 'aria-label', 'placeholder']) {
    const key = attribute === 'textContent' ? 'data-i18n' : 'data-i18n-' + attribute;
    for (const element of document.querySelectorAll('[' + key + ']')) {
      const value = t(element.getAttribute(key));
      if (attribute === 'textContent') element.textContent = value;
      else element.setAttribute(attribute, value);
    }
  }
  const picker = document.getElementById('language');
  picker.value = preference;
  picker.onchange = () => {
    if (host) {
      host.postMessage({ type: 'setLanguage', language: picker.value });
    } else {
      try { localStorage.setItem(storageKey, picker.value); }
      catch { picker.value = preference; return; }
      location.reload();
    }
  };
}
