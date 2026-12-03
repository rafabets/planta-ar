// Leitor mínimo de DXF ASCII (formato aberto de troca do AutoCAD).
// Suporta: LINE, LWPOLYLINE (com bulge), POLYLINE/VERTEX, ARC, CIRCLE, SOLID/TRACE/3DFACE, TEXT, MTEXT e INSERT (blocos, recursivo).
// Ignora: cotas, hachuras, 3D, entidades do espaço de papel.
// Saída em unidades do desenho: { insunits, segs, polys, texts, layers }

const get = (g, code, def = undefined) => { for (const [c, v] of g) if (c === code) return v; return def; };
const num = (g, code, def = 0) => { const v = get(g, code); return v === undefined ? def : parseFloat(v); };

export function parseDxf(text) {
  if (text.startsWith('AutoCAD Binary DXF')) throw new Error('DXF binário não suportado. Exporte como DXF ASCII (texto).');
  if (/^AC10\d\d/.test(text)) throw new Error('Isto é um arquivo DWG (formato fechado). Exporte como DXF no seu programa de CAD.');

  const lines = text.split(/\r?\n/);
  const pairs = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = parseInt(lines[i].trim(), 10);
    if (Number.isNaN(code)) continue;
    pairs.push([code, lines[i + 1].trim()]);
  }

  let insunits = 0;
  const blocks = {};
  let entities = [];
  let i = 0;
  const isEnd = () => pairs[i][0] === 0 && pairs[i][1] === 'ENDSEC';

  function readEntities(stop) {
    const out = [];
    let cur = null;
    while (i < pairs.length) {
      const [c, v] = pairs[i];
      if (c === 0) {
        if (v === stop || v === 'ENDSEC') break;
        cur = { type: v, g: [] };
        out.push(cur);
      } else if (cur) cur.g.push([c, v]);
      i++;
    }
    return mergePolylines(out);
  }

  while (i < pairs.length) {
    if (pairs[i][0] === 0 && pairs[i][1] === 'SECTION' && pairs[i + 1]) {
      const name = pairs[i + 1][1];
      i += 2;
      if (name === 'HEADER') {
        while (i < pairs.length && !isEnd()) {
          if (pairs[i][0] === 9 && pairs[i][1] === '$INSUNITS' && pairs[i + 1]) insunits = parseInt(pairs[i + 1][1], 10) || 0;
          i++;
        }
      } else if (name === 'BLOCKS') {
        while (i < pairs.length && !isEnd()) {
          if (pairs[i][0] === 0 && pairs[i][1] === 'BLOCK') {
            i++;
            const head = [];
            while (i < pairs.length && pairs[i][0] !== 0) { head.push(pairs[i]); i++; }
            const ents = readEntities('ENDBLK');
            blocks[get(head, 2, '')] = { bx: num(head, 10), by: num(head, 20), bz: num(head, 30), ents };
          } else i++;
        }
      } else if (name === 'ENTITIES') {
        entities = readEntities('ENDSEC');
      } else {
        while (i < pairs.length && !isEnd()) i++;
      }
    }
    i++;
  }

  const out = { insunits, segs: [], polys: [], texts: [], faces: [], layers: {} };
  emit(entities, [1, 0, 0, 1, 0, 0], null, blocks, out, 0);
  return out;
}

// Junta POLYLINE + VERTEX... + SEQEND numa entidade só
function mergePolylines(ents) {
  const res = [];
  for (let k = 0; k < ents.length; k++) {
    const e = ents[k];
    if (e.type === 'POLYLINE') {
      e.verts = [];
      while (k + 1 < ents.length && ents[k + 1].type === 'VERTEX') e.verts.push(ents[++k]);
      if (k + 1 < ents.length && ents[k + 1].type === 'SEQEND') k++;
    }
    res.push(e);
  }
  return res;
}

// Matriz afim 2D [a,b,c,d,e,f]: x' = a x + c y + e ; y' = b x + d y + f
const apply = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
const mul = (A, B) => [
  A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1],
  A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3],
  A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5],
];

function arcPoints(cx, cy, r, a0, a1) {
  let sweep = a1 - a0;
  while (sweep <= 0) sweep += Math.PI * 2;
  const n = Math.max(2, Math.ceil(sweep / (Math.PI / 18)));
  const pts = [];
  for (let k = 0; k <= n; k++) { const a = a0 + sweep * k / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
}

// Trecho curvo de polilinha (bulge = tan(ângulo/4))
function bulgePoints(p1, p2, b) {
  if (!b || Math.abs(b) < 1e-9) return [p2];
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
  const d = Math.hypot(dx, dy);
  if (d < 1e-12) return [p2];
  const theta = 4 * Math.atan(b);
  const off = d * (1 - b * b) / (4 * b);
  const cx = (p1[0] + p2[0]) / 2 - dy / d * off;
  const cy = (p1[1] + p2[1]) / 2 + dx / d * off;
  const r = Math.hypot(p1[0] - cx, p1[1] - cy);
  const a0 = Math.atan2(p1[1] - cy, p1[0] - cx);
  const n = Math.max(2, Math.ceil(Math.abs(theta) / (Math.PI / 18)));
  const pts = [];
  for (let k = 1; k <= n; k++) { const a = a0 + theta * k / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
}

// Acentos codificados pelo AutoCAD: \U+00C1 -> Á
const decodeU = s => s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCodePoint(parseInt(h, 16)));

// Lê os bytes do arquivo: DXF 2007+ é UTF-8; versões antigas usam a página de código do Windows
export function decodeDxfBytes(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('windows-1252').decode(buf); }
}

function cleanMText(s) {
  return decodeU(s).replace(/\\P/g, ' ').replace(/\\[A-Za-z][^;\\]*;/g, '').replace(/\\[~ ]/g, ' ')
          .replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
}

// Z: deslocamento e escala de altura acumulados pelos blocos (INSERT com Z e escala Z)
// objId: cada entidade do desenho é um objeto (um bloco inserido conta como um só, com tudo que tem dentro)
function emit(ents, M, parentLayer, blocks, out, depth, Z = { off: 0, s: 1 }, objId = null) {
  let oid = 0;
  if (depth > 10) return;
  const zOf = v => Z.off + Z.s * v;
  const reg = layer => { out.layers[layer] = (out.layers[layer] || 0) + 1; };
  const face = (pts3, layer) => {                 // pts3 em coords do bloco: [[x,y,z],...]
    const P = pts3.map(([x, y, z]) => { const [a, b] = apply(M, x, y); return [a, b, zOf(z)]; });
    const clean = P.filter((p, k) => k === 0 || p.some((v, j) => Math.abs(v - P[k - 1][j]) > 1e-9));
    if (clean.length > 2 && clean[0].every((v, j) => Math.abs(v - clean[clean.length - 1][j]) < 1e-9)) clean.pop();
    if (clean.length >= 3) out.faces.push({ pts: clean, layer, obj: oid });
  };

  // Caminho 2D na altura "elev"; com espessura "thick" vira volume (laterais + tampa se fechado)
  const addPath = (pts, layer, closed, elev = 0, thick = 0, elev2 = elev) => {
    const P = pts.map(([x, y]) => apply(M, x, y));
    const z1 = zOf(elev), z2 = zOf(elev2);
    const th = Math.abs(thick) > 1e-9;
    for (let k = 0; k + 1 < P.length; k++)
      out.segs.push({ x1: P[k][0], y1: P[k][1], x2: P[k + 1][0], y2: P[k + 1][1], z1, z2: P.length === 2 ? z2 : z1, layer, th, cl: closed && P.length > 2 });
    if (closed && P.length > 2) {
      const a = P[P.length - 1], b = P[0];
      if (a[0] !== b[0] || a[1] !== b[1]) out.segs.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], z1, z2: z1, layer, th, cl: true });
      out.polys.push({ pts: P, layer, th, z: z1 });
    }
    if (th) {
      const ring = closed ? [...pts, pts[0]] : pts;
      for (let k = 0; k + 1 < ring.length; k++) {
        const [x1, y1] = ring[k], [x2, y2] = ring[k + 1];
        face([[x1, y1, elev], [x2, y2, elev], [x2, y2, elev + thick], [x1, y1, elev + thick]], layer);
      }
      if (closed && pts.length > 2) face(pts.map(([x, y]) => [x, y, elev + thick]), layer);   // tampa
    }
    reg(layer);
  };

  for (const e of ents) {
    const g = e.g;
    if (get(g, 67) === '1') continue; // espaço de papel
    let layer = get(g, 8, '0');
    if (layer === '0' && parentLayer) layer = parentLayer;
    const thick = num(g, 39);
    oid = objId ?? (out.nextObj = (out.nextObj || 0) + 1);

    switch (e.type) {
      case 'LINE':
        addPath([[num(g, 10), num(g, 20)], [num(g, 11), num(g, 21)]], layer, false, num(g, 30), thick, num(g, 31));
        break;
      case 'LWPOLYLINE': {
        const vs = [];
        for (const [c, v] of g) {
          if (c === 10) vs.push({ x: parseFloat(v), y: 0, b: 0 });
          else if (c === 20 && vs.length) vs[vs.length - 1].y = parseFloat(v);
          else if (c === 42 && vs.length) vs[vs.length - 1].b = parseFloat(v);
        }
        polyPath(vs, (parseInt(get(g, 70, '0'), 10) & 1) === 1, layer, num(g, 38), thick);
        break;
      }
      case 'POLYLINE': {
        const flags = parseInt(get(g, 70, '0'), 10);
        const verts = e.verts || [];
        if (flags & 64) {                                   // malha poliface: vértices + faces por índice
          const vx = [], fc = [];
          for (const v of verts) {
            const vf = parseInt(get(v.g, 70, '0'), 10);
            if (vf & 64) vx.push([num(v.g, 10), num(v.g, 20), num(v.g, 30)]);
            else if (vf & 128) fc.push([71, 72, 73, 74].map(c => Math.abs(parseInt(get(v.g, c, '0'), 10))).filter(n => n > 0));
          }
          for (const f of fc) if (f.length >= 3 && f.every(n => vx[n - 1])) face(f.map(n => vx[n - 1]), layer);
          reg(layer);
          break;
        }
        if (flags & 16) break;                              // malha M×N: não suportada
        if (flags & 8) {                                    // polilinha 3D: só linhas, com Z de cada vértice
          const P = verts.map(v => [num(v.g, 10), num(v.g, 20), num(v.g, 30)]);
          if (flags & 1 && P.length > 2) P.push(P[0]);
          for (let k = 0; k + 1 < P.length; k++) {
            const [a, b] = [apply(M, P[k][0], P[k][1]), apply(M, P[k + 1][0], P[k + 1][1])];
            out.segs.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], z1: zOf(P[k][2]), z2: zOf(P[k + 1][2]), layer, th: false });
          }
          reg(layer);
          break;
        }
        const vs = verts.map(v => ({ x: num(v.g, 10), y: num(v.g, 20), b: num(v.g, 42) }));
        polyPath(vs, (flags & 1) === 1, layer, num(g, 30), thick);
        break;
      }
      case 'ARC': {
        const d2r = Math.PI / 180;
        addPath(arcPoints(num(g, 10), num(g, 20), num(g, 40), num(g, 50) * d2r, num(g, 51) * d2r), layer, false, num(g, 30), thick);
        break;
      }
      case 'CIRCLE':
        addPath(arcPoints(num(g, 10), num(g, 20), num(g, 40), 0, Math.PI * 2).slice(0, -1), layer, true, num(g, 30), thick);
        break;
      case 'SOLID':
      case 'TRACE': {
        // quadrilátero preenchido (muito usado para paredes). Ordem do SOLID: 1, 2, 4, 3
        const p1 = [num(g, 10), num(g, 20)], p2 = [num(g, 11), num(g, 21)], p3 = [num(g, 12), num(g, 22)];
        const p4 = get(g, 13) !== undefined ? [num(g, 13), num(g, 23)] : p3;
        const ring = [p1, p2, p4, p3];
        addPath(ring.filter((p, k) => k === 0 || p[0] !== ring[k - 1][0] || p[1] !== ring[k - 1][1]), layer, true, num(g, 30), thick);
        break;
      }
      case '3DFACE': {
        const P = [[10, 20, 30], [11, 21, 31], [12, 22, 32], [13, 23, 33]].map(([a, b, c]) => [num(g, a), num(g, b), num(g, c)]);
        face(P, layer);
        reg(layer);
        break;
      }
      case 'MESH': {                                         // malha (AutoCAD 2010+): vértices + lista de faces
        const vx = [], fl = [];
        let k = 0;
        while (k < g.length && g[k][0] !== 92) k++;
        const nv = k < g.length ? parseInt(g[k][1], 10) : 0;
        k++;
        while (k < g.length && (vx.length < nv || g[k][0] === 20 || g[k][0] === 30)) {
          if (g[k][0] === 10) vx.push([parseFloat(g[k][1]), 0, 0]);
          else if (g[k][0] === 20 && vx.length) vx[vx.length - 1][1] = parseFloat(g[k][1]);
          else if (g[k][0] === 30 && vx.length) vx[vx.length - 1][2] = parseFloat(g[k][1]);
          k++;
        }
        while (k < g.length && g[k][0] !== 93) k++;
        const nl = k < g.length ? parseInt(g[k][1], 10) : 0;
        k++;
        while (k < g.length && fl.length < nl) { if (g[k][0] === 90) fl.push(parseInt(g[k][1], 10)); k++; }
        for (let p = 0; p < fl.length;) {
          const n = fl[p], idx = fl.slice(p + 1, p + 1 + n);
          p += n + 1;
          if (n >= 3 && idx.every(i => vx[i])) face(idx.map(i => vx[i]), layer);
        }
        reg(layer);
        break;
      }
      case 'TEXT':
      case 'MTEXT': {
        let t = e.type === 'MTEXT' ? cleanMText(g.filter(([c]) => c === 3).map(([, v]) => v).join('') + get(g, 1, '')) : get(g, 1, '');
        t = decodeU(t).replace(/%%[uUoO]/g, '').replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').trim();
        if (!t) break;
        const aligned = e.type === 'TEXT' && (get(g, 72, '0') !== '0' || get(g, 73, '0') !== '0');
        const [x, y] = apply(M, aligned ? num(g, 11) : num(g, 10), aligned ? num(g, 21) : num(g, 20));
        out.texts.push({ x, y, text: t, layer, h: num(g, 40) });
        reg(layer);
        break;
      }
      case 'INSERT': {
        const b = blocks[get(g, 2, '')];
        if (!b) break;
        const sx = num(g, 41, 1), sy = num(g, 42, 1), sz = num(g, 43, 1), rot = num(g, 50) * Math.PI / 180;
        const cs = Math.cos(rot), sn = Math.sin(rot);
        // T(ins) · R(rot) · S(sx,sy) · T(-base)
        let L = [sx, 0, 0, sy, -sx * b.bx, -sy * b.by];
        L = mul([cs, sn, -sn, cs, num(g, 10), num(g, 20)], L);
        const Zb = { off: Z.off + Z.s * (num(g, 30) - sz * (b.bz || 0)), s: Z.s * sz };
        emit(b.ents, mul(M, L), layer, blocks, out, depth + 1, Zb, oid);
        break;
      }
    }
  }

  function polyPath(vs, closed, layer, elev = 0, thick = 0) {
    if (vs.length < 2) return;
    const pts = [[vs[0].x, vs[0].y]];
    for (let k = 0; k + 1 < vs.length; k++) pts.push(...bulgePoints([vs[k].x, vs[k].y], [vs[k + 1].x, vs[k + 1].y], vs[k].b));
    if (closed) {
      const last = vs[vs.length - 1];
      if (last.b) pts.push(...bulgePoints([last.x, last.y], [vs[0].x, vs[0].y], last.b).slice(0, -1));
    }
    addPath(pts, layer, closed, elev, thick);
  }
}
