// SPDX-License-Identifier: GPL-3.0-or-later
// Local vector artwork, shared by the QuickLook workspace and web viewer.
const red = '#fa2333', cyan = '#00a8e0', blue = '#005286', pale = '#d8f2ff';
const path = (d,fill='none',stroke='currentColor') => '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'"/>';
const disc = (x,y,r,fill='none') => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
const arrow = d => path(d,red,'none');
const lens = disc(10,10,7)+path('M15 15L23 23M5 10Q5 6 9 5');
const icons = {
  select:path('M6 2L6 19 10 15 13 22 17 20 13 13 20 13Z',blue,'white'),
  orbit:path('M12 2V22')+arrow('M10 6C-1 6-2 15 9 16V12C1 11 2 8 10 8ZM14 6C25 6 26 14 16 15V18L12 13 16 9V12C22 11 22 8 14 8Z'),
  pan:path('M8 15V7Q10 4 11 7V12Q13 9 15 12Q18 10 19 13Q23 12 22 17L21 21Q16 25 11 22L4 15Q3 12 8 15Z',pale)+arrow('M2 4L7 1V3H17V1L22 4 17 7V5H7V7Z'),
  zoom:lens, sceneSearch:lens,
  fit:disc(12,12,5)+path('M8 16L3 21')+arrow('M1 1L8 3 3 8ZM23 1L21 8 16 3ZM23 23L16 21 21 16Z'),
  measure:path('M3 13Q0 6 10 3L14 2Q17 2 18 5L22 13Q22 15 20 16L9 21ZM7 18L1 22M2 19L5 23',pale)+disc(12,11,4,red),
  shadowToggle:path('M5 20L15 13 24 16 14 23Z',blue,blue)+path('M2 9L11 4 17 14 8 19Z','#fff')+disc(20,4,2,red),
  sun:disc(12,12,5,'#ffcc45')+path('M12 1V5M12 19V23M1 12H5M19 12H23M4 4L7 7M17 17L20 20M4 20L7 17M17 7L20 4','none',red),
  axisToggle:path('M11 14V1','none',cyan)+path('M11 14L23 7','none','#008d3c')+path('M11 14L2 21','none',red)+disc(11,14,2,blue),
  grid:path('M2 5H22V20H2ZM9 5V20M15 5V20M2 10H22M2 15H22'),
  edgesToggle:path('M3 20L6 14 18 2 22 6 10 18Z',pale,red)+path('M3 20L6 14 10 18Z',blue),
  sectionToggle:path('M2 11L11 6 22 10V17L12 22 2 18Z',pale)+path('M7 7L16 2V17L7 22Z','#fb495877',red),
  showAll:path('M1 12Q12 -3 23 12Q12 27 1 12Z',pale)+disc(12,12,4,cyan),
  isolate:path('M2 9V3H8M16 3H22V9M22 15V21H16M8 21H2V15')+path('M6 12L12 6 18 12 12 18Z',cyan),
  materials:path('M3 11L13 2 22 11 12 21ZM7 7Q7 -3 14 8',pale)+path('M2 21Q0 17 5 11Q11 23 2 21Z',cyan,cyan),
  styles:path('M2 6L15 2 21 18 8 22Z',pale)+disc(10,10,4,cyan)+disc(15,14,3,red),
  layers:path('M3 13L14 2H22V10L11 21H3Z',pale)+disc(7,17,1.3,cyan),
  views:path('M3 7V3H21V7M1 7H23V21H1ZM3 18L9 12 13 16 17 13 22 18',pale)+disc(16,10,1,red),
  projection:path('M2 4L22 8V16L2 20ZM11 6V18',pale),
  openSnippet:path('M2 7H7L9 4H15L17 7H22V20H2Z',pale)+disc(12,13,4,red),
  enterImmersive:path('M2 9V3H9M15 3H22V9M22 15V21H15M9 21H2V15')+path('M6 7H18V17H6Z',pale),
  toggleSidebar:path('M2 3H22V21H2ZM15 3V21',pale)+path('M17 7H20M17 11H20M17 15H20','none',cyan),
  theme:disc(12,12,9)+path('M12 3A9 9 0 0 0 12 21Z',blue),
  scenePlay:path('M6 3L21 12 6 21Z',cyan), stop:path('M5 5H19V19H5Z',red),
  tapeClear:path('M6 6L18 18M18 6L6 18'),collapse:path('M6 10L12 5 18 10M6 14L12 19 18 14'),
  info:disc(12,12,9)+path('M10 11H12V17M10 17H14')+disc(12,7,1,blue)
};
const wall = path('M3 11L12 3 21 11V21H3Z','#fff')+path('M1 12L12 2 23 12','none',cyan);
icons.front = wall + path('M9 21V13H15V21',pale);
icons.back = wall + path('M6 12H10V16H6ZM14 12H18V16H14Z',pale);
icons.top = path('M2 5H22V19H2ZM2 12H22',pale);
icons.bottom = path('M2 5H22V19H2ZM5 8H19V16H5Z','#fff');
icons.right = path('M2 9L5 4H19L22 9V21H2ZM2 10H22M15 21V13H19V21',pale);
icons.left = '<g transform="translate(24 0)scale(-1 1)">'+icons.right+'</g>';
icons.iso = path('M2 11L8 4 17 2 23 9 22 17 13 22 2 17Z',pale)+path('M8 4L14 11 23 9M14 11L13 22M6 19V12L10 14V20');
const faces = {
  original:['#f2ce9c','#c68a50','#97583d'],flat:['#ffc580','#ffb361','#de9158'],
  shaded:['#fff','#87cdef','#42a4cd'],mono:['white','#dfdfdf','#a8aaac'],
  hiddenLine:['white','white','white'],wire:['none','none','none'],ghosted:['#aeeaff77','#93dafa77','#6dc1f277'],
  arctic:['white','#f6f7ff','#d9e2ef'],pen:['#fffbee','#fffbec','#f1eae1'],clay:['#f3f1eb','#c6d7dc','#94a8b8'],
  color:['#ffa1ab','#48cdaa','#4097eb'],byTag:['#fff391','#e87d59','#8278ca']
};
for (const [key,[top,left,right]] of Object.entries(faces)) {
  icons[key] = path('M2 7L12 2 22 7 12 12Z',top)+path('M2 7L12 12V23L2 18Z',left)+path('M12 12L22 7V18L12 23Z',right);
  if (['wire','ghosted'].includes(key)) icons[key]+='<path d="M12 2V13L2 18M12 13L22 18" stroke-dasharray="2 2"/>';
  if (['original','pen'].includes(key)) icons[key]+=path('M3 11L11 15M3 14L11 18M14 17L21 13');
}
export function paintIcon(button,key) {
  button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round">'+icons[key]+'</svg>';
  if (button.title) button.setAttribute('aria-label',button.title);
}
