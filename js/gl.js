// Small WebGL2 helper layer: programs with reflected uniforms, textures, targets.
'use strict';
const GLX = (() => {
  let gl, vaoEmpty, parallel, caps = {};

  function init(canvas) {
    gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false,
      powerPreference: 'high-performance', preserveDrawingBuffer: false,
    });
    if (!gl) return null;
    caps.float = !!gl.getExtension('EXT_color_buffer_float');
    caps.linear32 = !!gl.getExtension('OES_texture_float_linear');
    caps.blend32 = !!gl.getExtension('EXT_float_blend');
    parallel = gl.getExtension('KHR_parallel_shader_compile');
    if (!caps.float && !gl.getExtension('EXT_color_buffer_half_float')) return null;
    vaoEmpty = gl.createVertexArray();
    gl.bindVertexArray(vaoEmpty);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.disable(gl.DITHER);
    return gl;
  }

  // ---- programs ------------------------------------------------------------
  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  function program(name, vs, fs) {
    const p = gl.createProgram();
    const v = shader(gl.VERTEX_SHADER, vs), f = shader(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v); gl.attachShader(p, f);
    gl.linkProgram(p);
    return { name, p, v, f, u: null };
  }
  const ready = pr => !parallel || gl.getProgramParameter(pr.p, parallel.COMPLETION_STATUS_KHR);
  function finish(pr) {
    if (!gl.getProgramParameter(pr.p, gl.LINK_STATUS)) {
      const log = [gl.getShaderInfoLog(pr.v), gl.getShaderInfoLog(pr.f), gl.getProgramInfoLog(pr.p)].filter(Boolean).join('\n');
      throw new Error('Shader "' + pr.name + '" failed:\n' + log);
    }
    pr.u = {};
    const n = gl.getProgramParameter(pr.p, gl.ACTIVE_UNIFORMS);
    let unit = 0;
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(pr.p, i);
      const key = a.name.replace(/\[0\]$/, '');
      const e = { loc: gl.getUniformLocation(pr.p, a.name), type: a.type, size: a.size };
      if (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_3D || a.type === gl.SAMPLER_CUBE || a.type === gl.SAMPLER_2D_SHADOW) e.unit = unit++;
      pr.u[key] = e;
    }
    gl.deleteShader(pr.v); gl.deleteShader(pr.f);
    return pr;
  }

  let cur = null;
  function use(pr, ...sets) {
    if (cur !== pr) { gl.useProgram(pr.p); cur = pr; }
    for (const s of sets) for (const k in s) {
      const e = pr.u[k];
      if (!e) continue;
      const v = s[k];
      switch (e.type) {
        case gl.FLOAT: e.size > 1 ? gl.uniform1fv(e.loc, v) : gl.uniform1f(e.loc, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(e.loc, v); break;
        case gl.UNSIGNED_INT: gl.uniform1ui(e.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(e.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(e.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(e.loc, v); break;
        case gl.INT_VEC2: gl.uniform2iv(e.loc, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(e.loc, false, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(e.loc, false, v); break;
        default:
          gl.activeTexture(gl.TEXTURE0 + e.unit);
          gl.bindTexture(v.target, v.t);
          gl.uniform1i(e.loc, e.unit);
      }
    }
  }

  // ---- textures and targets ------------------------------------------------
  const F = () => ({
    rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT],
    r11: caps.float ? [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT] : [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
    r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT], rg16f: [gl.RG16F, gl.RG, gl.HALF_FLOAT],
  });
  function params(target, linear, wrap, mips) {
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : linear ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
    const w = wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, w); gl.texParameteri(target, gl.TEXTURE_WRAP_T, w);
    if (target === gl.TEXTURE_3D) gl.texParameteri(target, gl.TEXTURE_WRAP_R, w);
  }
  function tex(w, h, fmt, linear = true, wrap = false) {
    const f = F()[fmt], t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, f[0], w, h);
    params(gl.TEXTURE_2D, linear, wrap);
    return { t, target: gl.TEXTURE_2D, w, h };
  }
  function target(w, h, fmts, linear = true) {
    if (!Array.isArray(fmts)) fmts = [fmts];
    const fb = gl.createFramebuffer(), t = fmts.map(f => tex(w, h, f, linear));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x.t, 0));
    gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (ok !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer incomplete: ' + fmts + ' ' + ok);
    return { fb, t, w, h };
  }
  function bind(tg, w, h) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, tg ? tg.fb : null);
    gl.viewport(0, 0, w || tg.w, h || tg.h);
  }
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  function dispose(tg) {
    if (!tg) return;
    gl.deleteFramebuffer(tg.fb); tg.t.forEach(x => gl.deleteTexture(x.t));
  }
  return { init, program, ready, finish, use, tex, target, bind, tri, dispose, caps, forget: () => { cur = null; }, get gl() { return gl; } };
})();
