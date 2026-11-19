import{n as e,r as t,t as n}from"./faction-catalog-tQzOHVv1.js";var r=`
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * .5 + .5;
  gl_Position = vec4(aPosition, 0., 1.);
}`,i=`
precision highp float;
varying vec2 vUv;
uniform sampler2D uPainting;
uniform sampler2D uClouds;
uniform sampler2D uArchitecture;
uniform vec2 uUvScale;
uniform float uTime;

float cloudMask(vec2 p) {
  return texture2D(uClouds, p).a;
}
float architectureMask(vec2 p) {
  return texture2D(uArchitecture, p).a;
}
vec2 breath(vec2 p, float t) {
  // Two standing fields: each bank billows about its own original position.
  return vec2(
    sin(p.y * 13. + p.x * 7. + t * .22) + .45 * sin(p.y * 24. - t * .17),
    cos(p.x * 16. - p.y * 5. + t * .19) + .4 * sin(p.x * 27. + t * .13)
  );
}
void main() {
  vec2 p = (vec2(vUv.x, 1. - vUv.y) - .5) * uUvScale + .5;
  // Below the skyline, nothing is drawn over the original CSS background.
  if (p.y > .46) discard;

  // Include an eight-pixel guard around statues and roof ornaments. UV sampling
  // and opacity changes stop before reaching any part of the architecture.
  vec2 guard = vec2(.005, .0085);
  float solid = architectureMask(p);
  solid = max(solid, architectureMask(p + vec2(guard.x, 0.)));
  solid = max(solid, architectureMask(p - vec2(guard.x, 0.)));
  solid = max(solid, architectureMask(p + vec2(0., guard.y)));
  solid = max(solid, architectureMask(p - vec2(0., guard.y)));
  solid = max(solid, architectureMask(p + guard));
  solid = max(solid, architectureMask(p - guard));
  solid = max(solid, architectureMask(p + vec2(guard.x, -guard.y)));
  solid = max(solid, architectureMask(p + vec2(-guard.x, guard.y)));
  float protection = smoothstep(.015, .25, solid);
  if (protection > .999) discard;

  // A soft margin lets the original wisps expand a few pixels, without translating
  // the sky or the two cloud banks as a single image.
  float region = cloudMask(p);
  region = max(region, cloudMask(p + vec2(.004, 0.)) * .8);
  region = max(region, cloudMask(p - vec2(.004, 0.)) * .8);
  region = max(region, cloudMask(p + vec2(0., .006)) * .8);
  region = max(region, cloudMask(p - vec2(0., .006)) * .8);
  region = smoothstep(.02, .65, region) * (1. - protection);
  if (region < .001) discard;

  float onset = smoothstep(0., 5., uTime);
  vec2 displacement = (breath(p, uTime) - breath(p, 0.))
    * vec2(.0038, .0042) * region * onset;
  vec2 source = clamp(p + displacement, vec2(.001), vec2(.999));
  vec3 original = texture2D(uPainting, p).rgb;
  vec3 cloud = texture2D(uPainting, source).rgb;

  // Colour comes exclusively from the original painting. The blue samples are
  // unobstructed sky in that same painting, used only for gentle local thinning.
  vec3 blueTop = texture2D(uPainting, vec2(.52, .025)).rgb;
  vec3 blueLow = texture2D(uPainting, vec2(.355, .18)).rgb;
  vec3 blue = mix(blueTop, blueLow, smoothstep(0., .35, p.y));
  float cloudTone = smoothstep(-.26, -.045, cloud.r - cloud.b);
  float phase = p.x * 19. + p.y * 11.;
  float density = (sin(phase + uTime * .18) - sin(phase)) * .075 * onset;
  vec3 breathingCloud = clamp(blue + (cloud - blue) * (1. + density * cloudTone), 0., 1.);
  gl_FragColor = vec4(mix(original, breathingCloud, region), region);
}`,a=`/unconventional-affairs/backgrounds/`,o=[`${a}white-palace-oil-v1.png`,`${a}palace-original-clouds-v1.png`,`${a}palace-silhouette-v1.png`];function s(e,{onReady:t,onUnavailable:n}){let a=e.getContext(`webgl`,{alpha:!0,premultipliedAlpha:!1,antialias:!1}),s=!1,c=!0,l=!1,u=0,d=0,f=0,p,m,h,g,_=[],v=[];function y(){!l||s||(a.uniform1f(g.time,d),a.drawArrays(a.TRIANGLES,0,6))}function b(e){if(c||!l||s)return;f||=e;let t=e-f;t>=1e3/30&&(d+=Math.min(t,100)/1e3,f=e,y()),u=requestAnimationFrame(b)}function x(){if(!l||s)return;let{width:t,height:n}=e.getBoundingClientRect();if(!t||!n)return;let r=Math.min(window.devicePixelRatio||1,1.5,Math.sqrt(18e5/(t*n)));e.width=Math.round(t*r),e.height=Math.round(n*r),a.viewport(0,0,e.width,e.height);let i=Math.max(t/1672,n/941);a.uniform2f(g.scale,t/(1672*i),n/(941*i)),a.clearColor(0,0,0,0),a.clear(a.COLOR_BUFFER_BIT),y()}function S(){cancelAnimationFrame(u),u=0,f=0}function C(){S(),h?.disconnect(),v.forEach(e=>a.deleteTexture(e)),_.forEach(e=>a.deleteShader(e)),m&&a.deleteBuffer(m),p&&a.deleteProgram(p)}function w(){l=!1,C(),s||n()}function T(e){e.preventDefault(),w()}function E(e,t){let n=a.createShader(e);if(_.push(n),a.shaderSource(n,t),a.compileShader(n),!a.getShaderParameter(n,a.COMPILE_STATUS))throw Error(a.getShaderInfoLog(n));return n}return a&&(e.addEventListener(`webglcontextlost`,T),Promise.all(o.map(async e=>{let t=new Image;return t.src=e,await t.decode(),t})).then(n=>{if(s)return;if(p=a.createProgram(),a.attachShader(p,E(a.VERTEX_SHADER,r)),a.attachShader(p,E(a.FRAGMENT_SHADER,i)),a.linkProgram(p),!a.getProgramParameter(p,a.LINK_STATUS))throw Error(a.getProgramInfoLog(p));a.useProgram(p),m=a.createBuffer(),a.bindBuffer(a.ARRAY_BUFFER,m),a.bufferData(a.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),a.STATIC_DRAW);let o=a.getAttribLocation(p,`aPosition`);a.enableVertexAttribArray(o),a.vertexAttribPointer(o,2,a.FLOAT,!1,0,0),n.forEach((e,t)=>{let n=a.createTexture();v.push(n),a.activeTexture(a.TEXTURE0+t),a.bindTexture(a.TEXTURE_2D,n),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,a.LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MAG_FILTER,a.LINEAR),a.texImage2D(a.TEXTURE_2D,0,a.RGBA,a.RGBA,a.UNSIGNED_BYTE,e),a.uniform1i(a.getUniformLocation(p,[`uPainting`,`uClouds`,`uArchitecture`][t]),t)}),g={time:a.getUniformLocation(p,`uTime`),scale:a.getUniformLocation(p,`uUvScale`)},l=!0,x(),h=new ResizeObserver(x),h.observe(e),t()}).catch(e=>{s||console.warn(`Cloud animation unavailable; keeping original oil painting.`,e),w()})),{setPaused(e){c=e,S(),!c&&l&&(u=requestAnimationFrame(b))},dispose(){s=!0,e.removeEventListener(`webglcontextlost`,T),C()}}}var c=document.querySelector(`.affairs-profile`),l=document.querySelector(`.affairs-profile__sky-toggle`),u=window.matchMedia(`(prefers-reduced-motion: reduce)`),d=u.matches,f=s(document.querySelector(`.affairs-profile__clouds`),{onReady(){p(),c.setAttribute(`data-sky-ready`,``),l.hidden=!1},onUnavailable(){c.removeAttribute(`data-sky-ready`),l.hidden=!0}});function p(){c.toggleAttribute(`data-sky-paused`,d||document.hidden),f.setPaused(d||document.hidden),l.setAttribute(`aria-pressed`,String(d)),l.textContent=d?`播放云息`:`暂停云息`}function m(){d=!d,p()}function h(){d=u.matches,p()}l.addEventListener(`click`,m),document.addEventListener(`visibilitychange`,p),u.addEventListener(`change`,h),t(document.querySelector(`#faction-navigation-host`),{theme:`unconventional-affairs`,selectedId:`unconventional-affairs`,items:n,onSelect:e});