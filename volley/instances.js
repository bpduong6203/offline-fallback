// One atlas, one quad and one draw call for all background instances.
// Each record holds screen bounds, texture bounds and horizontal tip sway.
export function createInstances(canvas, atlas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  const ctx = gl ? null : canvas.getContext('2d');
  const data = new Float32Array(256 * 9);
  let count = 0;
  let texture, buffer, resolution, program;

  function shader(type, source) {
    const handle = gl.createShader(type);
    gl.shaderSource(handle, source);
    gl.compileShader(handle);
    if (!gl.getShaderParameter(handle, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(handle));
    return handle;
  }

  function init() {
    program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, `#version 300 es
      layout(location=0) in vec4 bounds;
      layout(location=1) in vec4 region;
      layout(location=2) in float sway;
      uniform vec2 resolution;
      out vec2 uv;
      void main() {
        vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
        vec2 pos = bounds.xy + corner * bounds.zw;
        pos.x += sway * (1.0 - corner.y);
        gl_Position = vec4((pos / resolution * 2.0 - 1.0) * vec2(1,-1), 0, 1);
        uv = region.xy + corner * region.zw;
      }`));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      in vec2 uv;
      uniform sampler2D atlas;
      out vec4 color;
      void main() { color = texture(atlas, uv); }`));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    resolution = gl.getUniformLocation(program, 'resolution');
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 2 ? 1 : 4, gl.FLOAT, false, 36, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
  }
  if (gl) {
    init();
    canvas.addEventListener('webglcontextlost', event => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', init);
  }

  return {
    begin(width, height, scale) {
      const w = Math.round(width * scale), h = Math.round(height * scale);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      count = 0;
      if (gl) {
        gl.viewport(0, 0, w, h);
        gl.uniform2f(resolution, width, height);
      } else ctx.setTransform(scale, 0, 0, scale, 0, 0);
    },
    draw(sprite, x, y, w, h, sway = 0, mirror = false) {
      const [left, top, sw, sh] = sprite;
      if (!gl) {
        ctx.save();
        ctx.transform(mirror ? -1 : 1, 0, -sway / h, 1, x + sway + (mirror ? w : 0), y);
        ctx.drawImage(atlas, left, top, sw, sh, 0, 0, w, h);
        ctx.restore();
        return;
      }
      data.set([x, y, w, h, (left + 0.5 + (mirror ? sw - 1 : 0)) / atlas.width,
        (top + 0.5) / atlas.height, (sw - 1) * (mirror ? -1 : 1) / atlas.width,
        (sh - 1) / atlas.height, sway], count * 9);
      count++;
    },
    end() {
      if (!gl) return;
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 9);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    }
  };
}
