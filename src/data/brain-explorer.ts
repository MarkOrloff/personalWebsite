import {copy} from '../lib/site-copy.mjs';
// Anatomical neighborhoods for orientation, not study-specific ROI masks.
export const favoriteRegions=[
 {id:'vmpfc',name:copy('explorer.vmpfc.name'),question:copy('explorer.vmpfc.question'),text:copy('explorer.vmpfc.text'),anatomy:copy('explorer.vmpfc.anatomy'),parcels:[31,64,71],color:'#ff6b6b',yaw:0,inflation:.35,studies:[
  {title:copy('safer-peers.title'),href:'/publications/safer-peers'},
  {title:copy('subjective-value.title'),href:'/publications/subjective-value'},
 ]},
 {id:'dacc',name:copy('explorer.dacc.name'),question:copy('explorer.dacc.question'),text:copy('explorer.dacc.text'),anatomy:copy('explorer.dacc.anatomy'),parcels:[7],color:'#d6c481',yaw:0,inflation:.3,studies:[
  {title:copy('social-conformity.page.title'),href:'/publications/social-conformity'},
 ]},
 {id:'insula',name:copy('explorer.insula.name'),question:copy('explorer.insula.question'),text:copy('explorer.insula.text'),anatomy:copy('explorer.insula.anatomy'),parcels:[17,18,48,49,50],color:'#6ea8fe',yaw:3.14159,inflation:.9,studies:[
  {title:copy('social-conformity.page.title'),href:'/publications/social-conformity'},
 ]},
];
