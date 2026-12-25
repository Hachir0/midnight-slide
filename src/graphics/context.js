"use strict";

// The renderer uses a WebGL 2 context and explicit framebuffers for each pass.
const $ = (s) => document.getElementById(s),
  cv = $("view"),
  gl = cv.getContext("webgl2", {
    alpha: false,
    // The canvas only receives the fullscreen composite. Scene targets own depth.
    depth: false,
    antialias: false,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  });
if (!gl) {
  $("failure").hidden = false;
  throw Error("WebGL 2");
}
function program(v, f) {
  let p = gl.createProgram();
  for (let [s, t] of [
    [v, gl.VERTEX_SHADER],
    [f, gl.FRAGMENT_SHADER],
  ]) {
    let a = gl.createShader(t);
    gl.shaderSource(a, "#version 300 es\nprecision highp float;\n" + s);
    gl.compileShader(a);
    if (!gl.getShaderParameter(a, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(a));
    gl.attachShader(p, a);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  let loc = {},
    l = (n) => loc[n] ?? (loc[n] = gl.getUniformLocation(p, n));
  return {
    use() {
      gl.useProgram(p);
    },
    m: (n, v) => gl.uniformMatrix4fv(l(n), false, v),
    v: (n, v) => gl.uniform3fv(l(n), v),
    f: (n, v) => gl.uniform1f(l(n), v),
    tex(n, i, t, k = gl.TEXTURE_2D) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(k, t);
      gl.uniform1i(l(n), i);
    },
    viewRays(c) {
      this.use();
      this.v("forward", c.f);
      this.v("right", c.r);
      this.v("top", c.u);
      this.v("lens", [c.sx, c.sy, c.shift]);
    },
  };
}
