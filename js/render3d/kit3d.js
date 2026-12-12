/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Turns the shape lists from animals3d.js and stage3d.js into Three.js objects, in the
// cartoon style: soft 4-step toon shading, an ink outline (an inside-out copy pushed out a little)
// and coat textures. Parts that share a bone and a colour are merged into one mesh, and every
// colour has one shared material, so phones draw only a few objects per animal.
// Three.js is passed in (it's only downloaded when someone picks 3D).
import { coatPixels } from './coats3d.js';

const INK = '#2a1a14';
const SEE_THROUGH = { ghost: 0.45, fade: 0.4, shimmer: 0.8 }; // hidden animals, treetops you stand under, secret walls

export function createKit(THREE, { textures = true } = {}) {
  const { Vector3, Quaternion, Matrix4, Group, Mesh, BufferGeometry, BufferAttribute } = THREE;
  const AXIS_Y = new Vector3(0, 1, 0), AXIS_Z = new Vector3(0, 0, 1);

  // ---- materials: one per colour (and coat), shared by everything ----
  const gradient = new THREE.DataTexture(new Uint8Array([150, 192, 232, 255]), 4, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;

  const coatTextures = {};
  function coatTexture(kind) {
    if (!textures) return null;
    if (coatTextures[kind]) return coatTextures[kind];
    const size = 64, heights = coatPixels(kind, size), rgba = new Uint8Array(size * size * 4);
    heights.forEach((h, i) => {
      const v = Math.round(255 * (0.88 + (0.12 * h) / 255));
      rgba.set([v, v, v, 255], i * 4);
    });
    const t = new THREE.DataTexture(rgba, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return (coatTextures[kind] = t);
  }

  const materials = new Map();
  const cached = (key, make) => {
    if (!materials.has(key)) {
      const m = make();
      m.userData.key = key;
      materials.set(key, m);
    }
    return materials.get(key);
  };

  /** A soft glow along the edges facing away from you (rim light), so shapes look round and polished. */
  function withRim(m) {
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
        'float rimK = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\noutgoingLight += mix(diffuseColor.rgb, vec3(1.0), 0.5) * 0.28 * pow(rimK, 2.6);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'toon-rim';
    return m;
  }

  function toon(color, coat = null) {
    const tex = coat ? coatTexture(coat) : null;
    return cached(`toon|${color}|${tex ? coat : ''}`, () => withRim(new THREE.MeshToonMaterial({
      color, gradientMap: gradient, ...(tex ? { map: tex, bumpMap: tex, bumpScale: 0.22 } : {}),
    })));
  }

  const basic = (color, { opacity = 1, side = THREE.FrontSide, depthWrite = opacity >= 1 } = {}) =>
    cached(`basic|${color}|${opacity}|${side}|${depthWrite}`, () => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side, depthWrite }));

  /** The ink outline: the back faces of a copy, pushed out along its normals. */
  function outline(width) {
    return cached(`outline|${width}`, () => {
      const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
      m.onBeforeCompile = (shader) => {
        shader.uniforms.outlineWidth = { value: width };
        shader.vertexShader = shader.vertexShader
          .replace('void main() {', 'uniform float outlineWidth;\nvoid main() {')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * outlineWidth;');
      };
      m.customProgramCacheKey = () => `outline${width}`;
      m.userData.outline = width;
      return m;
    });
  }

  /** A see-through or flashing copy of a material: ghost, fade, shimmer (see SEE_THROUGH) or flash (hits). */
  function variant(material, kind) {
    if (kind === 'normal') return material;
    return cached(`${material.userData.key}|${kind}`, () => {
      const m = material.userData.outline ? outline(material.userData.outline).clone() : material.clone();
      if (material.userData.outline) {
        m.onBeforeCompile = material.onBeforeCompile;
        m.customProgramCacheKey = material.customProgramCacheKey;
      }
      if (SEE_THROUGH[kind]) {
        m.transparent = true;
        m.opacity = SEE_THROUGH[kind];
        m.depthWrite = false;
      }
      if (kind === 'flash' && m.emissive) {
        m.emissive.set('#ffffff');
        m.emissiveIntensity = 0.85;
      }
      m.userData.base = material.userData.key;
      return m;
    });
  }

  // ---- shapes ----
  const unit = {
    ball: new THREE.SphereGeometry(1, 18, 12),
    ballSmall: new THREE.SphereGeometry(1, 10, 8),
    cone: new THREE.ConeGeometry(1, 1, 10, 1).translate(0, 0.5, 0),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 10, 1).translate(0, 0.5, 0),
    box: new THREE.BoxGeometry(1, 1, 1),
    pyramid: new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0),
    disc: new THREE.CircleGeometry(1, 16),
  };

  /** A tube along a curve, thick at the start and thin at the tip (horns, the hornbill's bill). */
  function hornGeometry([a, b, c], [r0, r1]) {
    const curve = new THREE.QuadraticBezierCurve3(new Vector3(...a), new Vector3(...b), new Vector3(...c));
    const segs = 10, ring = 8, g = new THREE.TubeGeometry(curve, segs, 1, ring, false), pos = g.attributes.position, p = new Vector3();
    for (let i = 0; i <= segs; i++) {
      const centre = curve.getPointAt(i / segs), r = r0 + (r1 - r0) * (i / segs);
      for (let j = 0; j <= ring; j++) {
        const k = i * (ring + 1) + j;
        p.fromBufferAttribute(pos, k).sub(centre).multiplyScalar(r).add(centre);
        pos.setXYZ(k, p.x, p.y, p.z);
      }
    }
    return g;
  }

  const orientation = (part) => {
    const q = new Quaternion();
    const dir = part.dir && new Vector3(...part.dir).normalize(), normal = part.normal && new Vector3(...part.normal).normalize();
    if (dir && normal) { // face the normal, with the length running as close to dir as it can
      const y = dir.clone().addScaledVector(normal, -dir.dot(normal));
      if (y.lengthSq() < 1e-6) q.setFromUnitVectors(AXIS_Z, normal);
      else {
        y.normalize();
        const x = new Vector3().crossVectors(y, normal);
        q.setFromRotationMatrix(new Matrix4().makeBasis(x, y, normal));
      }
    } else if (dir) q.setFromUnitVectors(AXIS_Y, dir);
    else if (normal) q.setFromUnitVectors(AXIS_Z, normal);
    if (part.spin) q.multiply(new Quaternion().setFromAxisAngle(AXIS_Z, part.spin));
    return q;
  };

  /** One part as geometry, already moved, turned and sized (relative to its container). */
  function partGeometry(part, offset = [0, 0, 0]) {
    const s = part.size;
    if (part.shape === 'horn') return hornGeometry(part.path.map((p) => p.map((v, i) => v - offset[i])), s);
    let g, scale;
    if (part.shape === 'ball') [g, scale] = [Math.max(...s) < 0.12 ? unit.ballSmall : unit.ball, s];
    else if (part.shape === 'cone' || part.shape === 'cyl') [g, scale] = [unit[part.shape], [s[0], s[1], s[0]]];
    else if (part.shape === 'box' || part.shape === 'pyramid') [g, scale] = [unit[part.shape], s];
    else if (part.shape === 'disc') [g, scale] = [unit.disc, [s[0], s[1], 1]];
    else if (part.shape === 'arc') [g, scale] = [new THREE.TorusGeometry(s[0], s[1], 6, 14, s[2]), [1, 1, 1]];
    else throw new Error(`unknown shape ${part.shape}`);
    const m = new Matrix4().compose(new Vector3(...part.at).sub(new Vector3(...offset)), orientation(part), new Vector3(...scale));
    const out = (part.shape === 'arc' ? g : g.clone()).applyMatrix4(m);
    if (part.uvScale) { // repeat a pattern texture to suit the part's size
      const uv = out.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * part.uvScale[0], uv.getY(i) * part.uvScale[1]);
    }
    return out;
  }

  /** Joins many geometries into one (they must all have positions, normals and uvs). */
  function merge(geometries) {
    let verts = 0, idx = 0;
    for (const g of geometries) {
      verts += g.attributes.position.count;
      idx += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), uv = new Float32Array(verts * 2);
    const index = new (verts > 65535 ? Uint32Array : Uint16Array)(idx);
    let v = 0, i = 0;
    for (const g of geometries) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, v * 3);
      nor.set(g.attributes.normal.array, v * 3);
      uv.set(g.attributes.uv.array, v * 2);
      if (g.index) for (let k = 0; k < g.index.count; k++) index[i++] = g.index.array[k] + v;
      else for (let k = 0; k < n; k++) index[i++] = v + k;
      v += n;
    }
    const out = new BufferGeometry();
    out.setAttribute('position', new BufferAttribute(pos, 3));
    out.setAttribute('normal', new BufferAttribute(nor, 3));
    out.setAttribute('uv', new BufferAttribute(uv, 2));
    out.setIndex(new BufferAttribute(index, 1));
    out.computeBoundingSphere();
    return out;
  }

  /** Adds the parts to a container: one mesh per material, plus one outline mesh for all outlined parts. */
  function fill(container, parts, { coat = null, outlineWidth, offset = [0, 0, 0] }) {
    const byMaterial = new Map(), outlined = [];
    for (const part of parts) {
      const material = part.material || toon(part.color, part.coat ? coat : null), g = partGeometry(part, offset);
      if (!byMaterial.has(material)) byMaterial.set(material, []);
      byMaterial.get(material).push(g);
      if (part.line !== false) outlined.push(g);
    }
    for (const [material, list] of byMaterial) container.add(new Mesh(merge(list), material));
    if (outlined.length && outlineWidth) {
      const hull = new Mesh(merge(outlined), outline(outlineWidth));
      hull.userData.hull = true;
      container.add(hull);
    }
  }

  /**
   * Builds an animal (or anything with bones) from a { bones, parts } list.
   * Returns { root, bones: name -> object, sway: [{ node, amp }] }.
   */
  function buildModel(spec, { coat = null, outlineWidth = 0.05 } = {}) {
    const root = new Group();
    root.name = 'root';
    const bones = { root };
    const make = (name) => {
      if (bones[name]) return bones[name];
      const def = spec.bones[name];
      if (!def) throw new Error(`unknown bone ${name}`);
      const b = new Group();
      b.name = name;
      b.position.set(...def.at);
      make(def.parent).add(b);
      return (bones[name] = b);
    };
    Object.keys(spec.bones).forEach(make);
    const groups = new Map();
    for (const part of spec.parts) {
      const key = part.pivot ? `${part.bone}|${part.pivot.join(',')}` : part.bone;
      if (!groups.has(key)) groups.set(key, { bone: part.bone, pivot: part.pivot, sway: part.sway, parts: [] });
      groups.get(key).parts.push(part);
    }
    const sway = [];
    for (const g of groups.values()) {
      let container = make(g.bone);
      if (g.pivot) {
        const pivot = new Group();
        pivot.position.set(...g.pivot);
        pivot.userData.sway = g.sway || 0;
        container.add(pivot);
        sway.push({ node: pivot, amp: g.sway || 0 });
        container = pivot;
      }
      fill(container, g.parts, { coat, outlineWidth, offset: g.pivot || [0, 0, 0] });
    }
    return { root, bones, sway };
  }

  /** Finds the bones and swaying parts again in a copy made with root.clone(). */
  function rebind(root) {
    const bones = {}, sway = [];
    root.traverse((o) => {
      if (o.name) bones[o.name] = o;
      if (o.userData.sway !== undefined) sway.push({ node: o, amp: o.userData.sway });
    });
    return { root, bones, sway };
  }

  /** Scenery that never moves: parts in world units, merged into one mesh per material and one outline. */
  function buildStatic(parts, { outlineWidth = 1.6 } = {}) {
    const group = new Group();
    if (parts.length) fill(group, parts, { outlineWidth });
    return group;
  }

  /** Swaps every mesh under a node to a variant of its own material (normal, ghost, flash, fade). */
  function setLook(node, kind) {
    if (node.userData.look === kind) return;
    node.userData.look = kind;
    node.traverse((o) => {
      if (!o.isMesh) return;
      o.userData.baseMaterial ??= o.material;
      o.material = variant(o.userData.baseMaterial, kind);
    });
  }

  return { toon, basic, outline, variant, buildModel, rebind, buildStatic, setLook, partGeometry, merge, materialCount: () => materials.size };
}
