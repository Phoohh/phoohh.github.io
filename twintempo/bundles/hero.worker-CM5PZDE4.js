(function(){"use strict";const b=`
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * .5 + .5;
  gl_Position = vec4(a_position, 0., 1.);
}`,A=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform float u_time;
uniform float u_aspect;

float hash21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(.1031, .11369, .13787));
  q += dot(q, q.yzx + 19.19);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 a = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.,0.)), a.x),
             mix(hash21(i + vec2(0.,1.)), hash21(i + 1.), a.x), a.y);
}
float wash(vec2 point, vec2 center, vec2 radius) {
  vec2 d = (point - center) / radius;
  return exp(-dot(d,d));
}
void main() {
  vec2 uv = vec2(v_uv.x, 1. - v_uv.y);
  float t = u_time * .055;
  vec2 p = uv;
  p.x += .023 * sin(uv.y * 3.8 + t * .79);
  p.y += .017 * sin(uv.x * 4.2 - t * .68);
  float fiber = noise(p * vec2(3.7, 4.3) + vec2(8.1 + .13*t, 2.7 - .07*t));
  float drift = sin(t * .61);

  vec3 paper = vec3(.981, .963, .919);
  vec3 celadon = vec3(.61, .78, .67);
  vec3 water = vec3(.49, .72, .75);
  vec3 amber = vec3(.94, .72, .53);
  vec3 coral = vec3(.91, .67, .61);
  vec3 lilac = vec3(.76, .73, .83);
  vec3 color = paper;
  color = mix(color, vec3(.87,.93,.87), .63 * wash(p, vec2(.03,.21), vec2(.43,.48)));
  color = mix(color, celadon, .65 * wash(p, vec2(-.05,.64 + .06*drift), vec2(.42,.36)));
  color = mix(color, lilac, .52 * wash(p, vec2(.84,.15), vec2(.30,.24)));
  color = mix(color, coral, .54 * wash(p, vec2(1.06,.57 - .04*drift), vec2(.33,.39)));

  // Each wash runs out at a different shoreline, like overlapping wet pigment.
  float hill = .72 + .13 * sin((p.x - .12)*5.2 + .21*sin(t*.51))
                    - .069 * cos((p.x + .13)*8.3 - .12*sin(t*.6))
                    + .054*(fiber-.5);
  float d = p.y - hill;
  float mist = smoothstep(-.15, .105, d);
  vec3 tidal = mix(water, celadon, smoothstep(.08,.66,p.x));
  tidal = mix(tidal, amber, smoothstep(.48,1.,p.x));
  color = mix(color, tidal, .66 * mist);
  float edgeDistance = (d + .034) * 13.;
  float edge = exp(-(edgeDistance * edgeDistance));
  color = mix(color, mix(paper, vec3(.75,.89,.84), .35), .30*edge);
  float backwater = .86 + .068*sin(5.9*p.x+.94+.21*drift)
                         + .043*cos(p.x*10.3+.45) + .028*(fiber-.5);
  float deep = smoothstep(-.07,.09,p.y - backwater);
  color = mix(color, mix(vec3(.52,.70,.73), coral, smoothstep(.21,.94,p.x)), .46*deep);
  color = mix(color, lilac, .32 * wash(p, vec2(.04,.99), vec2(.19,.16)));
  color = mix(color, vec3(.98,.86,.69), .32 * wash(p, vec2(.91,.84), vec2(.17,.13)));

  // The quiet middle keeps the headline legible at both aspect ratios.
  float clear = wash(uv, vec2(.49,.42), vec2(mix(.34,.40,clamp(u_aspect-.6,0.,1.)), .26));
  color = mix(color, paper, .70 * clear);
  float tooth = hash21(floor(gl_FragCoord.xy)) - .5;
  color += .010*(fiber-.5) + .0065*tooth;
  gl_FragColor = vec4(color, 1.);
}`;function y(e){function c(E,P){const s=e.createShader(E);if(s){if(e.shaderSource(s,P),e.compileShader(s),e.getShaderParameter(s,e.COMPILE_STATUS))return s;e.deleteShader(s)}}const p=c(e.VERTEX_SHADER,b),d=c(e.FRAGMENT_SHADER,A),a=e.createProgram();if(p&&d&&a&&(e.attachShader(a,p),e.attachShader(a,d),e.linkProgram(a)),p&&e.deleteShader(p),d&&e.deleteShader(d),!a)return;if(!e.getProgramParameter(a,e.LINK_STATUS)){e.deleteProgram(a);return}const m=e.createBuffer();if(!m){e.deleteProgram(a);return}return e.bindBuffer(e.ARRAY_BUFFER,m),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW),{program:a,triangle:m,position:e.getAttribLocation(a,"a_position"),time:e.getUniformLocation(a,"u_time"),aspect:e.getUniformLocation(a,"u_aspect")}}let o,t=null,r,i,l=!1,u=!1,n,f=0,x=0,v=-1;function h(){clearTimeout(n),n=void 0,f=0}function w(){u=!0,h(),self.postMessage({type:"unavailable"})}function _(){if(n=void 0,!o||!i?.active||l||u)return;if(!t)try{t=o.getContext("webgl",{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:"low-power",failIfMajorPerformanceCaveat:!0,preserveDrawingBuffer:!1})}catch{t=null}if(!t){w();return}if(t.isContextLost())return;if(r??=y(t),!r){w();return}(o.width!==i.width||o.height!==i.height)&&(o.width=i.width,o.height=i.height),t.viewport(0,0,o.width,o.height);const e=performance.now();f&&(x+=Math.min((e-f)/1e3,.12)),f=e,t.useProgram(r.program),t.bindBuffer(t.ARRAY_BUFFER,r.triangle),t.enableVertexAttribArray(r.position),t.vertexAttribPointer(r.position,2,t.FLOAT,!1,0,0),t.uniform1f(r.time,x),t.uniform1f(r.aspect,o.width/o.height),t.drawArrays(t.TRIANGLES,0,3),v!==i.generation&&(v=i.generation,self.postMessage({type:"painted",generation:v})),n=setTimeout(_,50)}function g(){if(!i?.active||l||u){h();return}n===void 0&&(n=setTimeout(_,0))}function S(e){e.preventDefault(),l=!0,r=void 0,v=-1,h(),self.postMessage({type:"lost"})}function R(){l=!1,g()}self.addEventListener("message",e=>{const c=e.data;if(c.type==="setup")o=c.canvas,o.addEventListener("webglcontextlost",S),o.addEventListener("webglcontextrestored",R);else if(c.type!=="state")return;i=c.state,g()})})();
