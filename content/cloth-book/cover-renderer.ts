import { BOOK, FOIL_WEBS, SEAL, paintCover } from "./cover-art";
import type { CoverCopy, CoverInks } from "./cover-art";
import { DIE_SHADER, FRAGMENT_SHADER, LINEN_SHADER, VERTEX_SHADER } from "./cover-shader";
import { webOffset } from "./foil-press";
import type { PressState } from "./foil-press";

const ART_SCALE = 2.6;
const DIE_SCALE = 2;
const MAX_DENSITY = 2;
const MIN_DENSITY = 0.75;
const MASK: CoverInks = { foil: "#f00", frame: "#0f0", pigment: "#f00", title: "#f00" };
const INK_INDEX = { foil: 0, pigment: 2, title: 1 };

export interface CoverLook {
  cloth: string;
  deboss: number;
  foil: string;
  glint: number;
  pigment: string;
  pitch: number;
  rings: number;
  size: number;
  titleFoil: string;
  weave: number;
}

export interface CoverFrame {
  depth: number;
  light: { x: number; y: number };
  look: CoverLook;
  press: PressState;
  quality: number;
  tilt: { x: number; y: number };
}

const toLinear = (hex: string) => {
  const value = hex.replace("#", "");

  const full =
    value.length === 3 ? Array.from(value, (digit) => digit + digit).join("") : value.slice(0, 6);

  const channel = (offset: number) =>
    (Number.parseInt(full.slice(offset, offset + 2), 16) / 255) ** 2.2;

  return [channel(0), channel(2), channel(4)] as const;
};

const compile = (gl: WebGL2RenderingContext, type: GLenum, source: string) => {
  const shader = gl.createShader(type);

  if (shader) {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
  }

  return shader;
};

const link = (gl: WebGL2RenderingContext, source: string) => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, source);
  const program = gl.createProgram();

  if (!vertex || !fragment) {
    return null;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  return gl.getProgramParameter(program, gl.LINK_STATUS) === true ? program : null;
};

export const bookScale = (width: number, height: number, size: number) =>
  Math.min((height * 0.84) / BOOK.height, (width * 0.84) / BOOK.width) * size;

export const createCoverRenderer = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  });

  const program = gl && link(gl, FRAGMENT_SHADER);
  const loom = gl && link(gl, LINEN_SHADER);
  const cutter = gl && link(gl, DIE_SHADER);

  if (!gl || !program || !loom || !cutter) {
    return null;
  }

  const art = document.createElement("canvas");
  const artContext = art.getContext("2d");
  const texture = gl.createTexture();
  const linen = gl.createTexture();
  const die = gl.createTexture();
  const frame = gl.createFramebuffer();
  let woven = "";
  const locations = new Map<string, WebGLUniformLocation | null>();

  const at = (name: string) => {
    if (!locations.has(name)) {
      locations.set(name, gl.getUniformLocation(program, name));
    }

    return locations.get(name) ?? null;
  };

  art.width = Math.round(BOOK.width * ART_SCALE);
  art.height = Math.round(BOOK.height * ART_SCALE);
  gl.bindVertexArray(gl.createVertexArray());

  const smooth = (wrap: GLenum) => {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  };

  const bake = (
    baker: WebGLProgram,
    target: WebGLTexture,
    width: number,
    height: number,
    wrap: GLenum,
  ) => {
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.viewport(0, 0, width, height);
    gl.uniform2f(gl.getUniformLocation(baker, "uResolution"), width, height);
    gl.uniform2f(gl.getUniformLocation(baker, "uCover"), BOOK.width, BOOK.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    smooth(wrap);
  };

  const cutDie = () => {
    gl.useProgram(cutter);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(gl.getUniformLocation(cutter, "uArt"), 3);
    gl.activeTexture(gl.TEXTURE0);
    bake(cutter, die, BOOK.width * DIE_SCALE, BOOK.height * DIE_SCALE, gl.CLAMP_TO_EDGE);
  };

  const setCopy = (copy: CoverCopy) => {
    if (!artContext) {
      return;
    }

    artContext.setTransform(1, 0, 0, 1, 0, 0);
    artContext.fillStyle = "#000";
    artContext.fillRect(0, 0, art.width, art.height);
    paintCover(artContext, copy, MASK, ART_SCALE);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
    smooth(gl.CLAMP_TO_EDGE);
    cutDie();
  };

  const weaveLinen = (pitch: number, scale: number) => {
    const width = Math.min(1600, Math.ceil((BOOK.width * scale * 1.3) / 64) * 64);
    const height = Math.round((width * BOOK.height) / BOOK.width);
    const key = `${String(width)}/${String(pitch)}`;

    if (key === woven) {
      return;
    }

    woven = key;
    gl.useProgram(loom);
    gl.uniform1f(gl.getUniformLocation(loom, "uPitch"), pitch);
    bake(loom, linen, width, height, gl.REPEAT);
  };

  const resize = (quality: number) => {
    const sharp = Math.min(MAX_DENSITY, window.devicePixelRatio || 1);
    const density = Math.min(sharp, Math.max(MIN_DENSITY, sharp * quality));
    const width = Math.max(1, Math.round(canvas.clientWidth * density));
    const height = Math.max(1, Math.round(canvas.clientHeight * density));

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    return { height, sharpness: sharp / density, width };
  };

  const draw = ({ depth, light, look, press, quality, tilt }: CoverFrame) => {
    const { height, sharpness, width } = resize(quality);
    const scale = bookScale(width, height, look.size);
    const reach = width / scale / 2 + BOOK.width * 0.2;

    weaveLinen(look.pitch, scale * sharpness);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, die);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, linen);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.viewport(0, 0, width, height);
    gl.useProgram(program);
    gl.uniform1i(at("uLinen"), 1);
    gl.uniform1i(at("uDie"), 2);
    gl.uniform2f(at("uResolution"), width, height);
    gl.uniform1f(at("uScale"), scale);
    gl.uniform3f(at("uBook"), BOOK.width, BOOK.height, BOOK.thickness);
    gl.uniform3f(at("uSeal"), SEAL.x, SEAL.y, SEAL.radius);
    gl.uniform2f(at("uTilt"), tilt.x, tilt.y);
    gl.uniform2f(at("uLight"), light.x, light.y);
    gl.uniform1f(at("uDepth"), depth);
    gl.uniform1f(at("uPressure"), press.pressure ** 1.6);
    gl.uniform1f(at("uCoverage"), press.coverage ** 0.92);
    gl.uniform1f(at("uPunched"), press.hasPunched ? 1 : 0);
    gl.uniform1f(at("uPitch"), look.pitch);
    gl.uniform1f(at("uWeave"), look.weave);
    gl.uniform1f(at("uDeboss"), look.deboss);
    gl.uniform1f(at("uGlint"), look.glint);
    gl.uniform1f(at("uRings"), look.rings);
    gl.uniform1f(at("uReach"), reach);
    gl.uniform3f(at("uCloth"), ...toLinear(look.cloth));
    gl.uniform3fv(at("uInk"), [
      ...toLinear(look.foil),
      ...toLinear(look.titleFoil),
      ...toLinear(look.pigment),
    ]);
    gl.uniform4fv(
      at("uWebs"),
      FOIL_WEBS.flatMap(({ bottom, ink, top }, web) => [
        top,
        bottom,
        webOffset(press.film, web, reach * 2.1),
        INK_INDEX[ink],
      ]),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const dispose = () => {
    gl.deleteTexture(texture);
    gl.deleteTexture(linen);
    gl.deleteTexture(die);
    gl.deleteFramebuffer(frame);
    gl.deleteProgram(program);
    gl.deleteProgram(loom);
    gl.deleteProgram(cutter);
  };

  return { dispose, draw, setCopy };
};

export type CoverRenderer = NonNullable<ReturnType<typeof createCoverRenderer>>;
