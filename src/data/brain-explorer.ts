import {copy} from '../lib/site-copy.mjs';
// These are anatomical orientation aids. The linked studies contain the measured results.
const words = (id:string) => ({
 name:copy(`explorer.${id}.name`), short:copy(`explorer.${id}.short`),
 question:copy(`explorer.${id}.question`), text:copy(`explorer.${id}.text`),
 anatomy:copy(`explorer.${id}.anatomy`), location:copy(`explorer.${id}.location`),
 legend:copy(`explorer.${id}.legend`),
});
export const favoriteRegions=[
 {id:'mpfc',parent:'',...words('mpfc'),color:'#b0a2db',yaw:0,pitch:.06,inflation:.2,deep:false,studies:[
  {title:copy('subjective-value.title'),href:'/publications/subjective-value'},
  {title:copy('maps-at-rest.title'),href:'/publications/maps-at-rest'},
 ]},
 {id:'vmpfc',parent:'mpfc',...words('vmpfc'),color:'#ff6b6b',yaw:0,pitch:.06,inflation:.2,deep:false,studies:[
  {title:copy('safer-peers.title'),href:'/publications/safer-peers'},
  {title:copy('subjective-value.title'),href:'/publications/subjective-value'},
 ]},
 {id:'hc',parent:'',...words('hc'),color:'#e5b96b',yaw:0,pitch:.06,inflation:0,deep:true,studies:[
  {title:copy('maps-at-rest.title'),href:'/publications/maps-at-rest'},
  {title:copy('smell-and-space.title'),href:'/publications/smell-and-space'},
 ]},
 {id:'ec',parent:'',...words('ec'),color:'#77c9b0',yaw:-.15,pitch:-.25,inflation:0,deep:true,studies:[
  {title:copy('subjective-value.title'),href:'/publications/subjective-value'},
  {title:copy('smell-and-space.title'),href:'/publications/smell-and-space'},
 ]},
 {id:'dacc',parent:'',...words('dacc'),color:'#d6c481',yaw:0,pitch:.06,inflation:.2,deep:false,studies:[
  {title:copy('social-conformity.page.title'),href:'/publications/social-conformity'},
 ]},
 {id:'insula',parent:'',...words('insula'),color:'#6ea8fe',yaw:Math.PI,pitch:.06,inflation:.9,deep:false,studies:[
  {title:copy('social-conformity.page.title'),href:'/publications/social-conformity'},
 ]},
];
