import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { orangePeel, pearlMap, scuffRoughness, tortoiseMap, windingNormal } from "./guitar-textures.js";
import { applyMaps, toTexture } from "./guitar-maps.js";
import { TRACED } from "./traced.js";

/*
 * Procedural guitars. Every instrument is built face-up in its own frame:
 * the top faces +Z, the neck runs up +Y, the bottom of the body sits at y = 0
 * and the bass side is -X (as you see a right-handed guitar hung on a wall).
 * Units are metres.
 *
 * Realism comes from three places: real dimensions (body roundovers, carved
 * tops, radiused fretboards, crowned frets, string gauges and action), real
 * hardware anatomy (saddles, pole pieces, tuners, screws), and per-pixel
 * materials (wood species with pores and figure, bursts sprayed to the body's
 * edge, clear coat with orange peel, wound strings, scuffed plating).
 */

// ---------------------------------------------------------------------------
// Body outlines. Each side is a list of [x, y] from the bottom centre up to
// where the neck leaves the body; x is the distance from the centre line.
// Electric outlines are traced from front-on product photos (Guitar Center),
// scaled so the nut-to-saddle distance equals the model's scale length.

const STRAT = {
  treble: [[0, 0], [0.0486, 0.003], [0.0774, 0.0055], [0.0938, 0.0095], [0.1161, 0.0199], [0.129, 0.0294], [0.138, 0.0383], [0.1459, 0.0492], [0.1504, 0.0577], [0.1553, 0.0716], [0.1588, 0.0934], [0.1588, 0.1113], [0.1553, 0.1327], [0.1503, 0.15], [0.1354, 0.1878], [0.117, 0.2255], [0.1135, 0.2364], [0.112, 0.2454], [0.112, 0.2593], [0.114, 0.2697], [0.117, 0.2786], [0.1304, 0.3084], [0.1348, 0.3228], [0.1368, 0.3342], [0.1368, 0.3591], [0.1333, 0.3725], [0.1293, 0.3809], [0.1239, 0.3879], [0.1179, 0.3923], [0.1115, 0.3928], [0.1045, 0.3903], [0.101, 0.3869], [0.0996, 0.3839], [0.0946, 0.362], [0.0901, 0.3506], [0.0857, 0.3447], [0.0802, 0.3397], [0.0713, 0.3347], [0.0613, 0.3322], [0.0484, 0.3322], [0.0395, 0.3342], [0.0281, 0.3406]],
  bass: [[0, 0], [0.0527, 0.0044], [0.079, 0.0089], [0.0944, 0.0139], [0.1148, 0.0243], [0.1317, 0.0367], [0.1391, 0.0441], [0.1476, 0.0555], [0.153, 0.066], [0.1565, 0.0759], [0.1595, 0.0918], [0.159, 0.1176], [0.1531, 0.1439], [0.1377, 0.1856], [0.1154, 0.2368], [0.1114, 0.2507], [0.1099, 0.2601], [0.1094, 0.2731], [0.1114, 0.2899], [0.1144, 0.3014], [0.1234, 0.3247], [0.1318, 0.352], [0.1378, 0.3823], [0.1378, 0.4126], [0.1348, 0.426], [0.1309, 0.4359], [0.1249, 0.4448], [0.1185, 0.4508], [0.115, 0.4528], [0.1105, 0.4538], [0.1071, 0.4568], [0.1041, 0.4573], [0.1011, 0.4563], [0.0996, 0.4548], [0.0941, 0.4429], [0.0926, 0.4181], [0.0911, 0.4101], [0.0862, 0.3982], [0.0817, 0.3917], [0.0723, 0.3838], [0.0574, 0.3778], [0.0449, 0.3769], [0.039, 0.3784], [0.0325, 0.3813], [0.0281, 0.3789], [0.0274, 0.3779], [0.0274, 0.3411]],
};

const TELE = {
  treble: [[0, 0], [0.0429, 0.0034], [0.0616, 0.0048], [0.0809, 0.0078], [0.0996, 0.0127], [0.1154, 0.02], [0.1253, 0.0269], [0.1337, 0.0348], [0.1455, 0.0511], [0.1559, 0.0727], [0.1604, 0.0969], [0.1594, 0.1191], [0.157, 0.1324], [0.1511, 0.1551], [0.1423, 0.1788], [0.1216, 0.2202], [0.1148, 0.24], [0.1118, 0.2543], [0.1118, 0.2656], [0.1148, 0.2794], [0.1317, 0.3218], [0.1366, 0.3425], [0.1371, 0.3583], [0.1362, 0.3711], [0.1337, 0.382], [0.1303, 0.3899], [0.1229, 0.3988], [0.119, 0.4012], [0.1086, 0.4032], [0.0997, 0.4008], [0.0958, 0.3973], [0.0913, 0.3889], [0.0849, 0.3673], [0.0799, 0.3574], [0.072, 0.348], [0.0651, 0.3426], [0.0587, 0.3392], [0.0503, 0.3377], [0.0459, 0.3377], [0.0405, 0.3392], [0.0355, 0.3422], [0.0282, 0.3506]],
  bass: [[0, 0], [0.0429, 0.0035], [0.0641, 0.005], [0.0843, 0.008], [0.1026, 0.0135], [0.1169, 0.0204], [0.1317, 0.0308], [0.1405, 0.0397], [0.1469, 0.0486], [0.1567, 0.0688], [0.1602, 0.0821], [0.1616, 0.092], [0.1596, 0.1201], [0.1571, 0.1339], [0.1561, 0.1354], [0.1556, 0.1423], [0.1522, 0.1546], [0.1423, 0.1812], [0.1205, 0.227], [0.1136, 0.2458], [0.1135, 0.2492], [0.1126, 0.2512], [0.1125, 0.265], [0.1155, 0.2773], [0.1258, 0.3069], [0.1317, 0.3198], [0.1371, 0.339], [0.138, 0.3597], [0.137, 0.3612], [0.137, 0.3706], [0.135, 0.3785], [0.1311, 0.3873], [0.1271, 0.3932], [0.1212, 0.3992], [0.1103, 0.4055], [0.096, 0.409], [0.0911, 0.409], [0.0886, 0.408], [0.0857, 0.4085], [0.0753, 0.4065], [0.062, 0.401], [0.0423, 0.3906], [0.0359, 0.3901], [0.0329, 0.3911], [0.03, 0.3901], [0.0276, 0.3877], [0.0276, 0.3516]],
};

const ES335 = {
  treble: [[0, 0], [0.0425, 0.0038], [0.0666, 0.0064], [0.0799, 0.0089], [0.0938, 0.0124], [0.1087, 0.0176], [0.1347, 0.031], [0.1484, 0.0415], [0.1626, 0.0541], [0.1784, 0.0711], [0.1919, 0.0897], [0.2032, 0.1119], [0.2093, 0.1281], [0.2147, 0.1497], [0.217, 0.168], [0.2164, 0.1943], [0.2145, 0.2098], [0.2134, 0.2114], [0.2133, 0.2146], [0.2122, 0.2162], [0.2081, 0.2327], [0.203, 0.2439], [0.1941, 0.2598], [0.1819, 0.2761], [0.1698, 0.2898], [0.137, 0.3208], [0.1336, 0.3255], [0.1291, 0.3362], [0.1293, 0.3533], [0.1426, 0.3837], [0.1466, 0.395], [0.1525, 0.4204], [0.1538, 0.4359], [0.1523, 0.4547], [0.1455, 0.4706], [0.1383, 0.4796], [0.1279, 0.488], [0.1182, 0.491], [0.1102, 0.4908], [0.0984, 0.4873], [0.0889, 0.4807], [0.0837, 0.473], [0.0745, 0.4557], [0.0671, 0.4485], [0.0607, 0.4484], [0.0509, 0.4519], [0.0471, 0.4551], [0.0416, 0.4619], [0.0376, 0.471], [0.0338, 0.4725], [0.0307, 0.4714], [0.0285, 0.4686], [0.0285, 0.4565]],
  bass: [[0, 0], [0.0316, 0.0075], [0.0484, 0.0109], [0.0727, 0.0179], [0.0965, 0.0292], [0.1172, 0.0427], [0.1435, 0.0673], [0.1551, 0.0832], [0.1657, 0.1001], [0.1775, 0.1256], [0.1839, 0.1485], [0.187, 0.1688], [0.1875, 0.193], [0.1862, 0.2064], [0.1803, 0.2318], [0.1717, 0.2523], [0.1566, 0.2768], [0.1168, 0.3184], [0.1106, 0.3304], [0.1096, 0.3363], [0.1099, 0.3481], [0.1117, 0.355], [0.124, 0.3784], [0.1331, 0.4023], [0.1372, 0.4199], [0.1385, 0.4301], [0.1384, 0.4473], [0.1364, 0.4575], [0.1324, 0.4678], [0.1256, 0.4781], [0.1172, 0.4853], [0.1092, 0.4892], [0.1034, 0.491], [0.0894, 0.4923], [0.0819, 0.4898], [0.0737, 0.482], [0.0603, 0.4581], [0.0504, 0.4503], [0.0429, 0.4483], [0.037, 0.4484], [0.0291, 0.455]],
};

const PRS = {
  treble: [[0, 0], [0.0641, 0.0069], [0.0838, 0.0124], [0.0923, 0.0159], [0.112, 0.0265], [0.1291, 0.04], [0.1442, 0.0561], [0.1467, 0.0606], [0.1498, 0.0632], [0.1508, 0.0677], [0.1579, 0.0813], [0.1634, 0.1155], [0.163, 0.1286], [0.161, 0.1437], [0.1585, 0.1557], [0.1515, 0.1764], [0.1384, 0.2021], [0.1194, 0.2313], [0.1063, 0.2535], [0.0993, 0.2721], [0.0983, 0.2782], [0.0983, 0.2877], [0.0998, 0.2963], [0.1049, 0.3098], [0.118, 0.337], [0.1211, 0.3476], [0.1226, 0.3501], [0.1236, 0.3561], [0.1236, 0.3677], [0.1196, 0.3783], [0.1136, 0.3848], [0.107, 0.3873], [0.1015, 0.3869], [0.0965, 0.3828], [0.0879, 0.3713], [0.0813, 0.3647], [0.0738, 0.3597], [0.0607, 0.3557], [0.029, 0.3553]],
  bass: [[0, 0], [0.0627, 0.0092], [0.0833, 0.0162], [0.1105, 0.0319], [0.1256, 0.044], [0.1341, 0.0531], [0.1411, 0.0626], [0.1457, 0.0702], [0.1537, 0.0873], [0.1567, 0.0969], [0.1592, 0.11], [0.1596, 0.1311], [0.1581, 0.1497], [0.1551, 0.1633], [0.1525, 0.1689], [0.1525, 0.1714], [0.15, 0.1759], [0.149, 0.1809], [0.1394, 0.2], [0.1116, 0.2448], [0.1066, 0.2559], [0.1046, 0.2584], [0.103, 0.2649], [0.0995, 0.2719], [0.0949, 0.2911], [0.0949, 0.3067], [0.0969, 0.3167], [0.1049, 0.3394], [0.116, 0.3641], [0.1195, 0.3757], [0.1215, 0.3862], [0.1224, 0.3973], [0.1214, 0.4164], [0.1153, 0.432], [0.1083, 0.4391], [0.1027, 0.4426], [0.0927, 0.4466], [0.0891, 0.4456], [0.0831, 0.437], [0.0821, 0.4315], [0.0821, 0.4214], [0.0796, 0.4093], [0.0761, 0.4002], [0.0706, 0.3912], [0.0651, 0.3841], [0.0555, 0.3755], [0.047, 0.37], [0.0309, 0.3629], [0.0282, 0.3599], [0.0282, 0.3553]],
};

const SR_BASS = {
  treble: [[0, 0], [0.0484, 0.0083], [0.0632, 0.0122], [0.0847, 0.0193], [0.1084, 0.0315], [0.1188, 0.0397], [0.1298, 0.0469], [0.143, 0.0623], [0.1496, 0.0728], [0.1557, 0.086], [0.1595, 0.0981], [0.1617, 0.1103], [0.1617, 0.1301], [0.1601, 0.1394], [0.1556, 0.1532], [0.1457, 0.1736], [0.1187, 0.2154], [0.1099, 0.2341], [0.1066, 0.249], [0.1077, 0.2622], [0.1115, 0.276], [0.1335, 0.32], [0.1395, 0.3366], [0.1401, 0.3509], [0.1373, 0.3575], [0.134, 0.3608], [0.1285, 0.363], [0.1219, 0.363], [0.1186, 0.3619], [0.112, 0.3564], [0.0988, 0.3393], [0.0856, 0.3255], [0.079, 0.3205], [0.0669, 0.315], [0.0575, 0.3145], [0.0487, 0.3183], [0.0393, 0.3282], [0.0344, 0.3376]],
  bass: [[0, 0], [0.0348, 0.0066], [0.0491, 0.0088], [0.0717, 0.0143], [0.0904, 0.0209], [0.1091, 0.0313], [0.1257, 0.0445], [0.135, 0.0539], [0.1444, 0.066], [0.1543, 0.0858], [0.1582, 0.099], [0.1604, 0.1111], [0.1604, 0.1293], [0.1577, 0.1447], [0.1544, 0.1552], [0.1412, 0.1838], [0.1241, 0.2136], [0.1148, 0.2328], [0.1076, 0.251], [0.1055, 0.2587], [0.1038, 0.2697], [0.1038, 0.2901], [0.1082, 0.3132], [0.1143, 0.3353], [0.1325, 0.392], [0.1392, 0.4223], [0.1403, 0.4333], [0.1397, 0.4592], [0.1376, 0.4713], [0.1326, 0.4834], [0.1277, 0.49], [0.1244, 0.4928], [0.1172, 0.4955], [0.115, 0.4988], [0.1111, 0.4999], [0.1073, 0.4983], [0.1062, 0.4961], [0.1062, 0.4922], [0.1018, 0.4834], [0.0979, 0.4603], [0.0913, 0.435], [0.0852, 0.4179], [0.0725, 0.3931], [0.0653, 0.3854], [0.0593, 0.3821], [0.0549, 0.381], [0.0477, 0.381], [0.0384, 0.3843], [0.0351, 0.3832], [0.034, 0.3816], [0.0335, 0.3387]],
};

// Grand auditorium; the treble side carries a Venetian cutaway.
const GA_FULL = [[0, 0], [0.1, 0.01], [0.17, 0.05], [0.203, 0.12], [0.2, 0.2], [0.17, 0.26], [0.128, 0.3], [0.135, 0.36], [0.145, 0.42], [0.13, 0.47], [0.09, 0.5], [0.03, 0.51]];
const GA_CUT = [[0, 0], [0.1, 0.01], [0.17, 0.05], [0.203, 0.12], [0.2, 0.2], [0.17, 0.26], [0.128, 0.3], [0.133, 0.345], [0.125, 0.385], [0.098, 0.392], [0.072, 0.42], [0.055, 0.47], [0.03, 0.51]];
const CLASSICAL_HALF = [[0, 0], [0.09, 0.01], [0.155, 0.05], [0.182, 0.12], [0.175, 0.19], [0.145, 0.25], [0.118, 0.29], [0.125, 0.34], [0.14, 0.4], [0.128, 0.45], [0.09, 0.48], [0.03, 0.49]];

function scaled(points, s) {
  return points.map(([x, y]) => [x * s, y * s]);
}

function outlineCurve({ treble, bass }) {
  const pts = treble.map(([x, y]) => new THREE.Vector3(x, y, 0));
  for (let i = bass.length - 1; i >= 1; i--) pts.push(new THREE.Vector3(-bass[i][0], bass[i][1], 0));
  return new THREE.CatmullRomCurve3(pts, true, "centripetal");
}

/**
 * Evenly spaced, counter-clockwise outline points. `smooth` (metres) runs a
 * Gaussian along the loop first, to iron out the pixel steps of a photo trace.
 */
function sampleOutline(outline, n = 320, smooth = 0) {
  const curve = outlineCurve(outline);
  let pts;
  if (smooth > 0) {
    const m = n * 4;
    const raw = curve.getSpacedPoints(m).slice(0, m);
    const step = curve.getLength() / m;
    const sig = smooth / step;
    const r = Math.ceil(sig * 3);
    const wts = Array.from({ length: 2 * r + 1 }, (_, j) => Math.exp(-((j - r) ** 2) / (2 * sig * sig)));
    const tot = wts.reduce((a, b) => a + b, 0);
    const sm = raw.map((_, i) => {
      let x = 0;
      let y = 0;
      for (let j = -r; j <= r; j++) {
        const q = raw[(i + j + m) % m];
        x += q.x * wts[j + r];
        y += q.y * wts[j + r];
      }
      return new THREE.Vector3(x / tot, y / tot, 0);
    });
    pts = new THREE.CatmullRomCurve3(sm, true, "centripetal").getSpacedPoints(n).slice(0, n).map((p) => new THREE.Vector2(p.x, p.y));
  } else {
    pts = curve.getSpacedPoints(n).slice(0, n).map((p) => new THREE.Vector2(p.x, p.y));
  }
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  if (area < 0) pts.reverse();
  return pts;
}

function outwardNormals(pts) {
  const n = pts.length;
  return pts.map((_, i) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const t = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    return new THREE.Vector2(t.y, -t.x);
  });
}

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Carve height (0..1) as a function of distance in from the rim, in metres.
const CARVES = {
  // gentle arch, like a pressed laminated top
  dome: (d) => smoothstep(0, 0.14, d),
  // flat plateau that falls away toward a recurve at the rim
  carved: (d) => smoothstep(0.004, 0.075, d),
};

/** Distance from (x, y) to a closed polyline. */
function distToLoop(pts, x, y) {
  let best = Infinity;
  for (let i = 0, n = pts.length; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
    const ex = a.x + t * dx - x;
    const ey = a.y + t * dy - y;
    best = Math.min(best, ex * ex + ey * ey);
  }
  return Math.sqrt(best);
}

/**
 * Solid body as one smooth sheet: (carved) top, rounded-over edges, straight
 * sides and a flat back, with material groups
 * 0 top · 1 top roundover (and binding) · 2 side · 3 back roundover (and binding) · 4 back.
 */
function bodyGeometry(pts, { thickness, rTop, rBot, carve = 0, carveStyle = "dome", center, bindW = 0, bindH = 0 }) {
  const N = pts.length;
  const nrm = outwardNormals(pts);
  const zEdge = thickness / 2;
  const zBot = -thickness / 2;
  const profile = CARVES[carveStyle];
  const K = 22;
  const A = 8;
  // each row carries the material band of the strip from it to the next row,
  // and whether it lies on the flat top or back (for exact cap normals)
  const rows = [];
  const bands = [];
  const caps = [];
  const push = (row, band, cap = 0) => {
    rows.push(row);
    bands.push(band);
    caps.push(cap);
  };
  const ring = (d, z) => pts.map((p, i) => [p.x - nrm[i].x * d, p.y - nrm[i].y * d, z]);
  const insetT = pts.map((p, i) => p.clone().addScaledVector(nrm[i], -rTop));
  const insetB = pts.map((p, i) => p.clone().addScaledVector(nrm[i], -rBot));
  const innerT = pts.map((p, i) => p.clone().addScaledVector(nrm[i], -rTop - bindW));
  const innerB = pts.map((p, i) => p.clone().addScaledVector(nrm[i], -rBot - bindW));
  // carved height follows the distance in from the rim, so it is the same
  // surface wherever the radial rings happen to land
  const topAt = (x, y) => (carve ? zEdge + carve * profile(distToLoop(insetT, x, y)) : zEdge);
  for (let k = 0; k <= K; k++) {
    const s = k / K;
    push(innerT.map((q) => {
      const x = center.x + s * (q.x - center.x);
      const y = center.y + s * (q.y - center.y);
      return [x, y, k === K && !bindW ? zEdge : topAt(x, y)];
    }), k === K ? 1 : 0, k < K || bindW ? 1 : 0);
  }
  if (bindW) push(ring(rTop, zEdge), 1);
  for (let j = 1; j <= A; j++) {
    const a = (j / A) * (Math.PI / 2);
    const o = -rTop + rTop * Math.sin(a);
    const z = zEdge - rTop + rTop * Math.cos(a);
    push(pts.map((p, i) => [p.x + nrm[i].x * o, p.y + nrm[i].y * o, z]), j === A && !bindW ? 2 : 1);
  }
  if (bindH) {
    push(ring(0, zEdge - rTop - bindH), 2);
    push(ring(0, zBot + rBot + bindH), 3);
  }
  for (let j = 0; j <= A; j++) {
    const b = (j / A) * (Math.PI / 2);
    const o = -rBot + rBot * Math.cos(b);
    const z = zBot + rBot - rBot * Math.sin(b);
    push(pts.map((p, i) => [p.x + nrm[i].x * o, p.y + nrm[i].y * o, z]), j === A && !bindW ? 4 : 3, j === A ? -1 : 0);
  }
  for (let k = bindW ? K : K - 1; k >= 0; k--) {
    const s = k / K;
    push(innerB.map((q) => [center.x + s * (q.x - center.x), center.y + s * (q.y - center.y), zBot]), 4, -1);
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const R = rows.length;
  const pos = new Float32Array(R * N * 3);
  const uv = new Float32Array(R * N * 2);
  rows.forEach((row, r) => row.forEach(([x, y, z], i) => {
    const k = r * N + i;
    pos.set([x, y, z], k * 3);
    uv.set([(x - minX) / (maxX - minX), (y - minY) / (maxY - minY)], k * 2);
  }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  const index = [];
  let start = 0;
  let cur = 0;
  for (let r = 0; r < R - 1; r++) {
    const b = bands[r];
    if (b !== cur) {
      geo.addGroup(start, index.length - start, cur);
      start = index.length;
      cur = b;
    }
    for (let i = 0; i < N; i++) {
      const a = r * N + i;
      const bb = r * N + ((i + 1) % N);
      const c = (r + 1) * N + i;
      const d = (r + 1) * N + ((i + 1) % N);
      index.push(a, c, bb, bb, c, d);
    }
  }
  geo.addGroup(start, index.length - start, cur);
  geo.setIndex(index);
  geo.computeVertexNormals();
  // caps get exact normals: flat ones point straight out, carved ones come from
  // the height field's gradient (the rings' triangles can be sliver-thin)
  const nAttr = geo.attributes.normal;
  const e = 0.0015;
  for (let r = 0; r < R; r++) {
    const top = caps[r] === 1;
    const bottom = caps[r] === -1;
    if (!top && !bottom) continue;
    for (let i = 0; i < N; i++) {
      const k = r * N + i;
      if (bottom || !carve) {
        nAttr.setXYZ(k, 0, 0, bottom ? -1 : 1);
        continue;
      }
      const x = pos[k * 3];
      const y = pos[k * 3 + 1];
      const gx = (topAt(x + e, y) - topAt(x - e, y)) / (2 * e);
      const gy = (topAt(x, y + e) - topAt(x, y - e)) / (2 * e);
      const l = Math.hypot(gx, gy, 1);
      nAttr.setXYZ(k, -gx / l, -gy / l, 1 / l);
    }
  }
  return { geo, topAt, bbox: { min: { x: minX, y: minY }, max: { x: maxX, y: maxY } }, nrm };
}

/** Planar UVs in metres, matched to a wood texture that covers `size` metres. */
function metricUVs(geo, size = [0.06, 0.6]) {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / size[0] + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / size[1];
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Remap UVs of a flat-ish geometry so the XY bounding box spans 0..1. */
function planarUVs(geo) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - min.x) / (max.x - min.x);
    uv[i * 2 + 1] = (pos.getY(i) - min.y) / (max.y - min.y);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** UVs that map the rectangle [x0, x1] × [y0, y1] onto 0..1. */
function boundsUVs(geo, [x0, x1, y0, y1]) {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - x0) / (x1 - x0);
    uv[i * 2 + 1] = (pos.getY(i) - y0) / (y1 - y0);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

function boundsOf(points, pad = 0.004) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...ys) - pad, Math.max(...ys) + pad];
}

/**
 * Paint traced artwork (flat colour layers of even-odd polygons, in 10 µm
 * units) into a texture covering `bounds`. Transparent unless `bg` is given.
 */
function decalTexture(layers, bounds, { ppm = 6000, bg = null } = {}) {
  const [x0, x1, y0, y1] = bounds;
  const c = document.createElement("canvas");
  c.width = Math.min(4096, Math.ceil((x1 - x0) * ppm));
  c.height = Math.min(4096, Math.ceil((y1 - y0) * ppm));
  const g = c.getContext("2d");
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
  }
  const sx = c.width / (x1 - x0);
  const sy = c.height / (y1 - y0);
  for (const [color, polys] of layers) {
    g.beginPath();
    for (const p of polys) {
      for (let i = 0; i < p.length; i += 2) {
        const X = (p[i] * 1e-5 - x0) * sx;
        const Y = (y1 - p[i + 1] * 1e-5) * sy;
        if (i === 0) g.moveTo(X, Y);
        else g.lineTo(X, Y);
      }
      g.closePath();
    }
    g.fillStyle = color;
    g.fill("evenodd");
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Move a closed outline inward by `d` (to make room for a bevel that grows it back). */
function inset(points, d) {
  const n = points.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % n];
    area += ax * by - bx * ay;
  }
  const s = area > 0 ? 1 : -1; // counter-clockwise: inward is to the left
  return points.map((p, i) => {
    const [px, py] = points[(i + n - 1) % n];
    const [nx, ny] = points[(i + 1) % n];
    let tx = nx - px;
    let ty = ny - py;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    return [p[0] - s * ty * d, p[1] + s * tx * d];
  });
}

/** Drop vertices onto a cylinder of radius R running along Y (fretboard radius). */
function bend(geo, R, onlyAbove = -Infinity) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getZ(i) < onlyAbove) continue;
    const x = p.getX(i);
    p.setZ(i, p.getZ(i) - (x * x) / (2 * R));
  }
  geo.computeVertexNormals();
  return geo;
}

/** A box whose X width tapers from `w0` at y0 to `w1` at y1. */
function taperedBox(w0, w1, y0, y1, thickness, z, segX = 1, segY = 1) {
  const geo = new THREE.BoxGeometry(1, 1, thickness, segX, segY, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    p.setX(i, p.getX(i) * THREE.MathUtils.lerp(w0, w1, t));
    p.setY(i, THREE.MathUtils.lerp(y0, y1, t));
  }
  geo.translate(0, 0, z);
  geo.computeVertexNormals();
  return geo;
}

function smoothShape(points, closed = true, n = 120) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), closed, "centripetal");
  return new THREE.Shape(curve.getPoints(n).map((p) => new THREE.Vector2(p.x, p.y)));
}

function mirrorHalf(half) {
  const pts = half.map(([x, y]) => [x, y]);
  for (let i = half.length - 1; i >= 0; i--) if (half[i][0] !== 0) pts.push([-half[i][0], half[i][1]]);
  return pts;
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Lathe around +Y with optional knurling (radial ripples) between two heights. */
function lathe(profile, { segments = 48, knurl = 0, ribs = 0, from = 0, to = 0 } = {}) {
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  if (knurl) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < from || y > to) continue;
      const x = p.getX(i);
      const z = p.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + knurl * Math.cos(a * ribs) * smoothstep(from, from + 0.0008, y) * (1 - smoothstep(to - 0.0008, to, y));
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
    geo.computeVertexNormals();
  }
  return geo;
}

// ---------------------------------------------------------------------------
// Materials

const scuff = toTexture(scuffRoughness(), { srgb: false, repeat: [4, 4] });
const peel = toTexture(orangePeel(), { srgb: false, repeat: [7, 9] });
const winding = toTexture(windingNormal(), { srgb: false });

function metal(color, roughness) {
  // the scuff map sits around 0.5, so the effective roughness is about half
  return new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: roughness * 2, roughnessMap: scuff });
}

/** Opaque polyurethane paint under a high-gloss coat. */
function paint(color, { metallic = 0 } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: metallic ? 0.35 : 0.4,
    metalness: metallic,
    clearcoat: 1,
    clearcoatRoughness: 0.035,
    clearcoatNormalMap: peel,
    clearcoatNormalScale: new THREE.Vector2(0.025, 0.025),
  });
}

function plastic(color, roughness = 0.35, clearcoat = 0.3) {
  return new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat, clearcoatRoughness: 0.15 });
}

const pearlTex = toTexture(pearlMap(), { repeat: [3, 3] });

const M = {
  chrome: metal(0xf6f6f8, 0.07),
  nickel: metal(0xe4dccc, 0.14),
  gold: metal(0xf3c879, 0.13),
  cosmo: new THREE.MeshPhysicalMaterial({ color: 0x141414, metalness: 0.7, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
  black: plastic(0x0b0b0b, 0.45, 0.1),
  blackGloss: paint(0x050505),
  white: plastic(0xf1eee4, 0.3, 0.4),
  agedWhite: plastic(0xeee9d8, 0.32, 0.4),
  cream: plastic(0xeadcb4, 0.35, 0.4),
  hole: new THREE.MeshStandardMaterial({ color: 0x030202, roughness: 1 }),
  steelString: metal(0xe2e2e2, 0.12),
  woundSteel: new THREE.MeshPhysicalMaterial({ color: 0xc9c7c2, metalness: 1, roughness: 0.32, normalMap: winding, normalScale: new THREE.Vector2(1.2, 1.2) }),
  woundNickel: new THREE.MeshPhysicalMaterial({ color: 0xbdb5a5, metalness: 1, roughness: 0.35, normalMap: winding, normalScale: new THREE.Vector2(1.2, 1.2) }),
  woundBronze: new THREE.MeshPhysicalMaterial({ color: 0xd6a362, metalness: 1, roughness: 0.3, normalMap: winding, normalScale: new THREE.Vector2(1.2, 1.2) }),
  woundSilver: new THREE.MeshPhysicalMaterial({ color: 0xd8d8d8, metalness: 1, roughness: 0.3, normalMap: winding, normalScale: new THREE.Vector2(1.2, 1.2) }),
  nylonString: new THREE.MeshPhysicalMaterial({ color: 0xf4efe0, roughness: 0.22, clearcoat: 0.6 }),
  fret: metal(0xe8e2d6, 0.12),
  pole: new THREE.MeshPhysicalMaterial({ color: 0xa8a8a8, metalness: 1, roughness: 0.45, roughnessMap: scuff }),
  pearl: new THREE.MeshPhysicalMaterial({ map: pearlTex, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 1, iridescenceIOR: 1.45, iridescenceThicknessRange: [250, 650] }),
  blackDot: plastic(0x0c0b0a, 0.3, 0.6),
  bone: plastic(0xf0e8d2, 0.42, 0.1),
  tortoise: new THREE.MeshPhysicalMaterial({ map: toTexture(tortoiseMap()), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04 }),
};

// rough average colour of each species, shown until its texture arrives
const WOOD_TONE = { maple: 0xe8cfa2, rosewood: 0x3a1d10, ebony: 0x120e0b, mahogany: 0x7a3a1c, nato: 0x8a4c26, koa: 0xa86a32 };

function woodMat(kind, { seed = 1, tint = 0xffffff, roughness = 1, clearcoat = 0, clearcoatRoughness = 0.08, w = 256, h = 2048, normal = 0.6 } = {}) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tint).multiply(new THREE.Color(WOOD_TONE[kind] ?? 0x996644)),
    normalScale: new THREE.Vector2(normal, normal),
    roughness: roughness * 0.7,
    clearcoat,
    clearcoatRoughness,
    clearcoatNormalMap: clearcoat > 0.5 ? peel : null,
    clearcoatNormalScale: new THREE.Vector2(0.04, 0.04),
  });
  applyMaps(mat, "woodMaps", [kind, { seed, w, h }], { map: {}, normalMap: { srgb: false }, roughnessMap: { srgb: false } }, (m) => {
    m.color.set(tint);
    m.roughness = roughness;
  });
  return mat;
}

const WOOD = {
  // vintage-tint gloss maple neck
  maple: woodMat("maple", { seed: 11, tint: 0xffe2b0, roughness: 0.6, clearcoat: 1, clearcoatRoughness: 0.06 }),
  mapleSatin: woodMat("maple", { seed: 12, tint: 0xffe6bc, roughness: 0.75, clearcoat: 0.5, clearcoatRoughness: 0.35 }),
  mahogany: woodMat("mahogany", { seed: 21, roughness: 0.6, clearcoat: 1, clearcoatRoughness: 0.06 }),
  rosewood: woodMat("rosewood", { seed: 31, roughness: 0.85, w: 512, normal: 0.9 }),
  ebony: woodMat("ebony", { seed: 41, roughness: 0.7, w: 512, normal: 0.6 }),
  nato: woodMat("nato", { seed: 51, roughness: 0.6, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
};

function finishMaterial(finish, pts, bbox, seed) {
  if (finish.type === "paint") return paint(finish.color, finish);
  const mat = new THREE.MeshPhysicalMaterial({
    color: finish.colors?.[0] ?? 0xd8b080,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.45,
    clearcoat: 1,
    clearcoatRoughness: finish.satin ? 0.3 : 0.035,
    clearcoatNormalMap: peel,
    clearcoatNormalScale: new THREE.Vector2(0.025, 0.025),
  });
  const outline = pts.map((p) => [p.x, p.y]);
  applyMaps(mat, "bodyFinish", [finish, outline, bbox, { seed }], { map: {}, normalMap: { srgb: false } }, (m) => m.color.set(0xffffff));
  return mat;
}

// ---------------------------------------------------------------------------
// Small parts

function add(group, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

const _up = new THREE.Vector3(0, 1, 0);
function cylinderBetween(a, b, radius, mat, { segments = 8, pitch = 0 } = {}) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, segments, 1, true);
  if (pitch) {
    // stretch v so the winding normal map repeats once per wrap
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (len / pitch));
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(_up, dir.normalize());
  m.castShadow = true;
  return m;
}

/** Domed, slotted screw head facing +Z. */
function screw(group, mat, x, y, z, r = 0.0021, angle = 0) {
  const head = new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
  head.scale(1, 1, 0.45);
  add(group, head, mat, x, y, z);
  const slot = add(group, new THREE.BoxGeometry(r * 1.7, r * 0.22, r * 0.35), M.hole, x, y, z + r * 0.4);
  slot.rotation.z = angle;
}

// ---------------------------------------------------------------------------
// Headstocks: outline relative to the nut (y = 0), tuner posts, and button side.

// The electric heads are traced from front-on product photos: outline, tuner
// posts and printed or inlaid artwork (src/traced.js). The outline is inset by
// the extrusion bevel, which grows it back to the traced edge.
const TH = TRACED.heads;
const traced = (k, more) => ({ outline: inset(TH[k].outline, 0.0013), posts: () => TH[k].posts, decal: TH[k].decal, ...more });
const TA = TRACED.acoustic;
/** Half-width of a traced head half at height y (first crossing from the nut up). */
function halfWidthAt(half, y) {
  for (let i = 1; i < half.length; i++) {
    const [x0, y0] = half[i - 1];
    const [x1, y1] = half[i];
    if ((y - y0) * (y - y1) <= 0 && y1 !== y0) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
  }
  return half[half.length - 1][0];
}
/**
 * Tuner posts squared up to the head: every post sits the same distance in
 * from the edge, mirrored exactly across the centre line, so the rows follow
 * the headstock's taper instead of the jitter of hand-placed photo points.
 */
function evenPosts(half, posts) {
  const gap = posts.reduce((a, [x, y]) => a + halfWidthAt(half, y) - Math.abs(x), 0) / posts.length;
  return posts.map(([x, y]) => [Math.sign(x) * (halfWidthAt(half, y) - gap), y]);
}
const acHead = (k, more) => {
  const { half, posts, decal } = TA[k].head;
  const even = evenPosts(half, posts);
  return { outline: inset(mirrorHalf(half), 0.0013), posts: () => even, decal, ...more };
};

const HEADSTOCKS = {
  hk: traced("hk", { buttons: "bass", tuner: "kluson", trees: [[4, 5, 0.0062, 0.066]], fenderTruss: true }),
  fender: traced("strat", { buttons: "bass", tuner: "kluson", trees: [[4, 5, 0.0062, 0.066]], fenderTruss: true }),
  tele: traced("tele", { buttons: "bass", tuner: "kluson", trees: [[4, 5, 0.0092, 0.05]], fenderTruss: true }),
  // open-book head; bell truss cover traced from the same photo
  gibson: traced("es", { buttons: "both", tuner: "rotomatic", bell: [[0, 0.0], [0.0118, 0.0], [0.0122, 0.006], [0.0108, 0.017], [0.0095, 0.03], [0.0072, 0.047], [0.0048, 0.0535], [0, 0.0565]] }),
  prs: traced("prs", { buttons: "both", tuner: "prs" }),
  bass: traced("bass", { buttons: "both", tuner: "bass", big: true }),
  // acoustic heads: treble halves traced from the photos, logos as decals
  taylor: acHead("taylor", { buttons: "both", tuner: "rotomatic", truss: true }),
  fsc: acHead("fsc", { buttons: "both", tuner: "rotomatic" }),
  classical: acHead("cg", { slots: { x: 0.0165, w: 0.011, y: 0.071, len: 0.108, rollers: [0.045, 0.078, 0.111], edge: 0.0385 }, buttons: "both" }),
  uke: acHead("uke", { buttons: "both", tuner: "uke" }),
};

const HEAD_T = 0.0145; // headstock thickness

/** One machine head in the headstock frame: face at z = 0, back at -HEAD_T. */
function addTuner(hs, x, y, side, style, hw, buttonMat, edgeX = null) {
  const back = -HEAD_T - 0.0012;
  const big = style === "bass";
  const uke = style === "uke";
  const dieCast = style === "rotomatic" || uke;
  const postR = big ? 0.0042 : uke ? 0.0026 : 0.003;
  const postH = big ? 0.016 : uke ? 0.011 : 0.0125;
  // bushing / hex nut (over a washer on sealed tuners), post and slot
  if (dieCast) {
    add(hs, new THREE.CylinderGeometry(uke ? 0.0054 : 0.0064, uke ? 0.0054 : 0.0064, 0.0005, 28).rotateX(Math.PI / 2), hw, x, y, 0.00025);
    add(hs, new THREE.CylinderGeometry(uke ? 0.0044 : 0.0052, uke ? 0.0044 : 0.0052, 0.0022, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6), hw, x, y, 0.0016);
  } else {
    const bush = style === "kluson" || style === "prs" ? new THREE.CylinderGeometry(0.0038, 0.0042, 0.0014, 20) : new THREE.CylinderGeometry(0.0055, 0.0055, 0.0022, 6);
    add(hs, bush.rotateX(Math.PI / 2), hw, x, y, 0.0008);
  }
  add(hs, new THREE.CylinderGeometry(postR, postR, postH, 18).rotateX(Math.PI / 2), hw, x, y, postH / 2);
  add(hs, new THREE.SphereGeometry(postR, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.35), hw, x, y, postH);
  const slot = add(hs, new THREE.BoxGeometry(postR * 2.05, 0.0007, 0.0024), M.hole, x, y, postH - 0.0008);
  slot.rotation.z = 0.4;
  // gear housing on the back, shaft, button
  const hw2 = big ? 0.019 : style === "kluson" ? 0.0125 : uke ? 0.0115 : 0.0155;
  if (dieCast) {
    // sealed die-cast case: a pillowy block with a round gear cover on its back
    // and one small mounting screw on the inboard side
    const hd = uke ? 0.0075 : 0.009;
    add(hs, new RoundedBoxGeometry(hw2 * 1.12, hw2, hd, 4, uke ? 0.0028 : 0.0034), hw, x + side * 0.0025, y, back - hd / 2 + 0.0012);
    add(hs, new THREE.CylinderGeometry(hw2 * 0.36, hw2 * 0.4, 0.0012, 32).rotateX(Math.PI / 2), hw, x, y, back - hd + 0.0006);
    const sx = x - side * (hw2 * 0.56 + 0.0028);
    const sc = new THREE.SphereGeometry(0.0013, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 0.5);
    add(hs, sc, hw, sx, y - hw2 * 0.3, -HEAD_T);
  } else {
    const housing = new RoundedBoxGeometry(hw2, hw2 * 1.05, big ? 0.012 : 0.009, 2, 0.0016);
    add(hs, housing, hw, x + side * 0.002, y, back - 0.0045);
  }
  const reach = big ? 0.04 : style === "kluson" ? 0.024 : uke ? 0.019 : 0.025;
  // every button clears the headstock edge (outline plus its 1.5 mm bevel);
  // sealed acoustic tuners leave a finger's gap, vintage ones sit tight
  const btnHalf = style === "kluson" ? 0.0068 : style === "rotomatic" ? 0.0078 : uke ? 0.0062 : 0.0085;
  const gap = dieCast ? 0.0038 : 0.0017;
  const bx = edgeX == null || big ? x + side * reach : side * Math.max(side * x + reach, side * edgeX + btnHalf + gap);
  const shaftStart = new THREE.Vector3(x + side * (hw2 / 2), y, back - 0.0045);
  const shaftEnd = new THREE.Vector3(bx - side * 0.004, y, back - 0.0045);
  hs.add(cylinderBetween(shaftStart, shaftEnd, big ? 0.0022 : 0.0014, hw, { segments: 10 }));
  if (dieCast) {
    // ferrule where the shaft meets the button, and the button screw
    const fr = uke ? 0.0022 : 0.0026;
    hs.add(cylinderBetween(new THREE.Vector3(bx - side * (btnHalf + 0.0028), y, back - 0.0045), new THREE.Vector3(bx - side * (btnHalf - 0.0006), y, back - 0.0045), fr, hw, { segments: 16 }));
  }
  // buttons, sized from the product photos
  if (big) {
    // Ibanez wing key: a narrow stem flaring to a broad, dished paddle
    const w = new THREE.Shape();
    w.moveTo(0, -0.003);
    w.lineTo(0.009, -0.0028);
    w.quadraticCurveTo(0.017, -0.004, 0.0215, -0.0105);
    w.quadraticCurveTo(0.0245, -0.0105, 0.0255, -0.008);
    w.quadraticCurveTo(0.0225, 0, 0.0255, 0.008);
    w.quadraticCurveTo(0.0245, 0.0105, 0.0215, 0.0105);
    w.quadraticCurveTo(0.017, 0.004, 0.009, 0.0028);
    w.lineTo(0, 0.003);
    const geo = new THREE.ExtrudeGeometry(w, { depth: 0.0024, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 3, curveSegments: 16 });
    geo.translate(0, 0, -0.0012);
    if (side < 0) geo.scale(-1, 1, 1);
    add(hs, geo, buttonMat ?? hw, bx - side * 0.012, y, back - 0.0045);
  } else if (style === "prs") {
    add(hs, new RoundedBoxGeometry(0.0118, 0.0128, 0.0058, 3, 0.0022), buttonMat ?? hw, bx, y, back - 0.0045);
  } else {
    const btn = new THREE.SphereGeometry(1, 28, 16);
    if (style === "kluson") btn.scale(0.0068, 0.0058, 0.0028);
    else if (style === "rotomatic") btn.scale(0.0078, 0.0084, 0.0032);
    else if (uke) btn.scale(0.0062, 0.0068, 0.0027);
    else btn.scale(0.0085, 0.0088, 0.003);
    add(hs, btn, buttonMat ?? hw, bx, y, back - 0.0045);
  }
  return new THREE.Vector3(x, y, postH * 0.42);
}

// ---------------------------------------------------------------------------
// Pickups

function addPickup(g, p, surfaceAt, guarded) {
  const { type, y, x = 0, angle = 0, mat } = p;
  const grp = new THREE.Group();
  grp.position.set(x, y, surfaceAt(x, y) + (guarded ? 0.0026 : 0));
  grp.rotation.z = angle;
  g.add(grp);
  const spacing = 0.0104;
  if (type === "single") {
    const s = new THREE.Shape();
    s.absarc(-0.0322, 0, 0.0092, Math.PI / 2, (3 * Math.PI) / 2, false);
    s.absarc(0.0322, 0, 0.0092, -Math.PI / 2, Math.PI / 2, false);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0068, bevelEnabled: true, bevelSize: 0.0016, bevelThickness: 0.002, bevelSegments: 5, curveSegments: 24 });
    geo.translate(0, 0, -0.0045);
    add(grp, geo, mat ?? M.agedWhite);
    // staggered Alnico poles
    const stagger = [0.5, 0.5, 1.0, 1.1, 0.7, 0.3];
    for (let i = 0; i < 6; i++) add(grp, new THREE.CylinderGeometry(0.00245, 0.00245, 0.008, 14).rotateX(Math.PI / 2), M.pole, (i - 2.5) * spacing, 0, 0.0024 + stagger[i] * 0.0004);
    for (const sx of [-1, 1]) screw(grp, M.chrome, sx * 0.0455, 0, 0.0001, 0.0019);
  } else if (type === "tele-bridge") {
    add(grp, new RoundedBoxGeometry(0.069, 0.027, 0.006, 3, 0.0028), M.black, 0, 0, 0.003);
    for (let i = 0; i < 6; i++) add(grp, new THREE.CylinderGeometry(0.0026, 0.0026, 0.0062, 14).rotateX(Math.PI / 2), M.pole, (i - 2.5) * spacing, 0, 0.0033);
  } else if (type === "tele-neck") {
    add(grp, new RoundedBoxGeometry(0.068, 0.0195, 0.0075, 4, 0.003), M.chrome, 0, 0, 0.0025);
  } else if (type === "humbucker") {
    if (p.ring) {
      const ring = roundedRect(0.092, 0.0455, 0.004);
      ring.holes.push(roundedRect(0.0705, 0.0392, 0.0015));
      const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.0035, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: 0.0005, bevelSegments: 2 });
      add(grp, rg, p.ring, 0, 0, 0.0002);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(grp, hwFor(mat), sx * 0.0405, sy * 0.0185, 0.0047, 0.0012);
    }
    const coverMat = mat ?? M.chrome;
    add(grp, new RoundedBoxGeometry(0.0695, 0.0385, 0.012, 4, 0.0022), coverMat, 0, 0, 0.0018);
    const top = 0.0078;
    // covered pickups show one row of screw poles; open coils show screws and slugs
    const rows = p.open ? [0.0095, -0.0095] : [0.0095];
    const poleMat = p.poles ?? coverMat;
    for (const [r, py] of rows.entries()) {
      for (let i = 0; i < 6; i++) {
        add(grp, new THREE.CylinderGeometry(0.0027, 0.0027, 0.0006, 16).rotateX(Math.PI / 2), M.hole, (i - 2.5) * 0.0098, py, top);
        add(grp, new THREE.CylinderGeometry(0.0022, 0.0022, 0.0014, 16).rotateX(Math.PI / 2), poleMat, (i - 2.5) * 0.0098, py, top + 0.0002);
        if (r === 0) add(grp, new THREE.BoxGeometry(0.0034, 0.0005, 0.0006), M.hole, (i - 2.5) * 0.0098, py, top + 0.0009);
      }
    }
  } else if (type === "bass") {
    add(grp, new RoundedBoxGeometry(0.1, 0.036, 0.016, 4, 0.004), mat ?? M.black, 0, 0, 0.0035);
  }
}

function hwFor(mat) {
  return mat === M.gold ? M.gold : mat === M.nickel ? M.nickel : M.chrome;
}

// ---------------------------------------------------------------------------
// Knobs and switches

const KNOBS = {
  // skirted Strat knob: ribbed sides, domed top
  strat: { profile: [[0, 0], [0.0118, 0], [0.0119, 0.0022], [0.0106, 0.0034], [0.0103, 0.006], [0.0094, 0.0158], [0.0085, 0.0172], [0.006, 0.0181], [0, 0.0184]], knurl: 0.012, ribs: 36, from: 0.0036, to: 0.0156 },
  // Tele dome: knurled chrome
  dome: { profile: [[0, 0], [0.0094, 0], [0.0095, 0.0115], [0.0088, 0.0142], [0.0068, 0.016], [0.0035, 0.0168], [0, 0.017]], knurl: 0.03, ribs: 40, from: 0.001, to: 0.0112 },
  // Gibson top hat
  tophat: { profile: [[0, 0], [0.0126, 0], [0.0127, 0.0028], [0.0118, 0.0036], [0.0096, 0.0038], [0.0094, 0.0164], [0.0086, 0.0172], [0, 0.0174]], knurl: 0.022, ribs: 32, from: 0.0045, to: 0.0158 },
  // PRS lampshade
  lamp: { profile: [[0, 0], [0.0102, 0], [0.0102, 0.0034], [0.0088, 0.0118], [0.0084, 0.0136], [0.0076, 0.014], [0, 0.0141]], knurl: 0.03, ribs: 48, from: 0.0003, to: 0.0032 },
  // rubberised dome (bass)
  bassDome: { profile: [[0, 0], [0.0096, 0], [0.0097, 0.0112], [0.0086, 0.0146], [0.006, 0.0165], [0, 0.0171]], knurl: 0.02, ribs: 30, from: 0.001, to: 0.011 },
};

function addKnob(g, style, mat, x, y, z, r = 0.009) {
  const k = KNOBS[style];
  const s = r / 0.0095;
  const geo = lathe(k.profile.map(([a, b]) => [a * s, b]), { knurl: k.knurl, ribs: k.ribs, from: k.from, to: k.to }).rotateX(Math.PI / 2);
  add(g, geo, mat, x, y, z);
  if (style === "tophat") {
    // metal reflector cap
    add(g, new THREE.CylinderGeometry(0.0074 * s, 0.0074 * s, 0.0004, 32).rotateX(Math.PI / 2), M.gold, x, y, z + 0.0175);
  }
  if (style === "strat") {
    // printed numbers ring hint: a faint darker band near the skirt
    add(g, new THREE.CylinderGeometry(0.0107 * s, 0.0107 * s, 0.0003, 40, 1, true).rotateX(Math.PI / 2), M.black, x, y, z + 0.0034);
  }
}

function addToggle(g, x, y, z, hw, tipMat, ringMat = M.cream) {
  if (ringMat) add(g, new THREE.CylinderGeometry(0.0095, 0.0095, 0.0016, 28).rotateX(Math.PI / 2), ringMat, x, y, z + 0.0008);
  add(g, new THREE.CylinderGeometry(0.0055, 0.0055, 0.0028, 6).rotateX(Math.PI / 2), hw, x, y, z + 0.003);
  const top = new THREE.Vector3(x + 0.0035, y + 0.0045, z + 0.022);
  g.add(cylinderBetween(new THREE.Vector3(x, y, z + 0.003), top, 0.0013, hw, { segments: 10 }));
  const tip = add(g, new THREE.SphereGeometry(0.0042, 18, 12).scale(1, 1, 1.6), tipMat, top.x, top.y, top.z + 0.003);
  tip.castShadow = true;
}

// ---------------------------------------------------------------------------
// Bridges. Each returns the y of the string's break point plus, per string,
// where it goes after the bridge (through the body, into a tailpiece, a pin).

function stratTrem(g, ctx) {
  const { bridgeY, top, xb, saddleTop, hw } = ctx;
  add(g, new RoundedBoxGeometry(0.074, 0.045, 0.0022, 2, 0.0008), hw, 0, bridgeY - 0.0085, top + 0.0011);
  add(g, new RoundedBoxGeometry(0.074, 0.0018, 0.0085, 2, 0.0006), hw, 0, bridgeY - 0.0305, top + 0.0042);
  for (let k = 0; k < 6; k++) screw(g, hw, (k - 2.5) * 0.0112, bridgeY + 0.0095, top + 0.0022, 0.0024, 0.6 * k);
  const anchors = [];
  xb.forEach((x, i) => {
    const h = saddleTop[i] - (top + 0.0022);
    const sg = new RoundedBoxGeometry(0.0096, 0.0175, h, 2, Math.min(0.001, h / 2.2));
    add(g, sg, hw, x, bridgeY - 0.0065, top + 0.0022 + h / 2);
    for (const sx of [-1, 1]) add(g, new THREE.CylinderGeometry(0.0011, 0.0011, 0.0004, 10).rotateX(Math.PI / 2), M.hole, x + sx * 0.0026, bridgeY - 0.008, saddleTop[i] + 0.0001);
    g.add(cylinderBetween(new THREE.Vector3(x, bridgeY - 0.015, top + 0.0045), new THREE.Vector3(x, bridgeY - 0.031, top + 0.0045), 0.0011, hw));
    g.add(cylinderBetween(new THREE.Vector3(x, bridgeY - 0.0155, top + 0.0045), new THREE.Vector3(x, bridgeY - 0.0285, top + 0.0045), 0.0018, M.woundSteel, { pitch: 0.0008 }));
    anchors.push([new THREE.Vector3(x, bridgeY - 0.011, top + 0.0022 + h * 0.55)]);
  });
  return anchors;
}

function teleBridge(g, ctx) {
  const { bridgeY, top, xb, saddleTop, hw } = ctx;
  add(g, new RoundedBoxGeometry(0.086, 0.093, 0.0016, 2, 0.0006), hw, 0, bridgeY + 0.0225, top + 0.0008);
  add(g, new THREE.BoxGeometry(0.086, 0.0015, 0.0095), hw, 0, bridgeY - 0.0235, top + 0.0048);
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.0015, 0.022, 0.0075), hw, sx * 0.0423, bridgeY - 0.013, top + 0.0038);
  for (const [sx, sy] of [[-0.036, 0.062], [0.036, 0.062], [-0.036, -0.017], [0.036, -0.017]]) screw(g, hw, sx, bridgeY + sy, top + 0.0016, 0.0018);
  const anchors = [];
  xb.forEach((x, i) => {
    const h = saddleTop[i] - (top + 0.0016);
    add(g, new RoundedBoxGeometry(0.0094, 0.016, h, 2, Math.min(0.0009, h / 2.2)), hw, x, bridgeY - 0.006, top + 0.0016 + h / 2);
    g.add(cylinderBetween(new THREE.Vector3(x, bridgeY - 0.014, top + 0.004), new THREE.Vector3(x, bridgeY - 0.023, top + 0.004), 0.0011, hw));
    g.add(cylinderBetween(new THREE.Vector3(x, bridgeY - 0.0145, top + 0.004), new THREE.Vector3(x, bridgeY - 0.021, top + 0.004), 0.0017, M.woundSteel, { pitch: 0.0008 }));
    anchors.push([new THREE.Vector3(x, bridgeY - 0.0105, top + 0.0016 + h * 0.5)]);
  });
  return anchors;
}

function tuneOMatic(g, ctx) {
  const { bridgeY, topAt, xb, saddleTop, hw, R } = ctx;
  const baseTop = Math.max(...saddleTop) - 0.0026;
  // bridge body bent to the fretboard radius
  const body = new RoundedBoxGeometry(0.081, 0.0088, 0.0055, 2, 0.0012);
  bend(body, R);
  add(g, body, hw, 0, bridgeY, baseTop - 0.00275);
  for (const sx of [-1, 1]) {
    const x = sx * 0.0372;
    const t = topAt(x, bridgeY);
    add(g, new THREE.CylinderGeometry(0.0019, 0.0019, baseTop - t, 12).rotateX(Math.PI / 2), hw, x, bridgeY, t + (baseTop - t) / 2);
    add(g, lathe([[0, 0], [0.0049, 0], [0.005, 0.0028], [0, 0.0028]], { knurl: 0.05, ribs: 40, from: 0.0002, to: 0.0026 }).rotateX(Math.PI / 2), hw, x, bridgeY, baseTop - 0.0055 - (x * x) / (2 * R) - 0.0031);
  }
  xb.forEach((x, i) => {
    const bottom = baseTop - 0.0006 - (x * x) / (2 * R);
    const h = saddleTop[i] - bottom;
    add(g, new RoundedBoxGeometry(0.0042, 0.0062, h, 2, Math.min(0.0008, h / 2.2)), hw, x, bridgeY + 0.0005, bottom + h / 2);
  });
  // stop-bar tailpiece on two studs
  const ty = bridgeY - ctx.tailGap;
  const tt = topAt(0, ty);
  const barZ = tt + 0.0105;
  add(g, new THREE.CylinderGeometry(0.0057, 0.0057, 0.082, 24).rotateZ(Math.PI / 2), hw, 0, ty, barZ);
  for (const sx of [-1, 1]) {
    add(g, new THREE.SphereGeometry(0.0057, 20, 12).scale(0.55, 1, 1), hw, sx * 0.041, ty, barZ);
    const x = sx * 0.041;
    const t = topAt(x, ty);
    add(g, new THREE.CylinderGeometry(0.0046, 0.0046, barZ - t, 18).rotateX(Math.PI / 2), hw, x, ty, t + (barZ - t) / 2);
  }
  return xb.map((x, i) => [new THREE.Vector3(((i - 2.5) / 5) * 0.051, ty + 0.0045, barZ + 0.003)]);
}

/** PRS SE plate-style hardtail: a plate with tall side walls, strings through the body. */
function plateHardtail(g, ctx) {
  const { bridgeY, top, xb, saddleTop, hw } = ctx;
  const L = 0.046;
  const W = 0.078;
  const cy = bridgeY + 0.009 - L / 2;
  add(g, new RoundedBoxGeometry(W, L, 0.0025, 2, 0.0008), hw, 0, cy, top + 0.00125);
  for (const sx of [-1, 1]) add(g, new RoundedBoxGeometry(0.0034, L, 0.0125, 2, 0.0014), hw, sx * (W / 2 - 0.0017), cy, top + 0.00625);
  add(g, new RoundedBoxGeometry(W - 0.006, 0.003, 0.006, 2, 0.001), hw, 0, bridgeY - 0.035, top + 0.003);
  return xb.map((x, i) => {
    const h = saddleTop[i] - (top + 0.0025);
    add(g, new RoundedBoxGeometry(0.0088, 0.012, h, 2, Math.min(0.001, h / 2.2)), hw, x, bridgeY - 0.004, top + 0.0025 + h / 2);
    g.add(cylinderBetween(new THREE.Vector3(x, bridgeY - 0.01, top + 0.004), new THREE.Vector3(x, bridgeY - 0.034, top + 0.004), 0.0011, hw));
    add(g, new THREE.CircleGeometry(0.0022, 16), M.hole, x, bridgeY - 0.024, top + 0.0026);
    return [new THREE.Vector3(x, bridgeY - 0.009, top + 0.0025 + h * 0.6), new THREE.Vector3(x, bridgeY - 0.024, top + 0.0026)];
  });
}

function bassBridge(g, ctx) {
  const { bridgeY, top, xb, saddleTop, hw } = ctx;
  add(g, new RoundedBoxGeometry(0.088, 0.052, 0.003, 2, 0.001), hw, 0, bridgeY - 0.014, top + 0.0015);
  add(g, new RoundedBoxGeometry(0.088, 0.004, 0.013, 2, 0.0012), hw, 0, bridgeY - 0.038, top + 0.0065);
  for (const [sx, sy] of [[-0.038, 0.007], [0.038, 0.007], [-0.038, -0.033], [0.038, -0.033], [0, -0.033]]) screw(g, M.chrome, sx, bridgeY + sy, top + 0.003, 0.002);
  return xb.map((x, i) => {
    const h = saddleTop[i] - (top + 0.003);
    add(g, new RoundedBoxGeometry(0.0118, 0.024, h, 2, Math.min(0.0015, h / 2.2)), hw, x, bridgeY - 0.009, top + 0.003 + h / 2);
    g.add(cylinderBetween(new THREE.Vector3(x, bridgeY - 0.021, top + 0.006), new THREE.Vector3(x, bridgeY - 0.037, top + 0.006), 0.0013, M.chrome));
    return [new THREE.Vector3(x, bridgeY - 0.012, saddleTop[i] - 0.002), new THREE.Vector3(x, bridgeY - 0.033, top + 0.0075)];
  });
}

function tracedBridge(g, ctx, spec) {
  const { bridgeY, top, xb, saddleTop, T } = ctx;
  const classical = spec.body === "classical" || spec.body === "uke";
  const [sy, slope, shw] = T.saddle;
  const dy = bridgeY - sy; // traced saddle onto the model's scale length
  const pts = T.bridge.map(([x, y]) => [x, y + dy]);
  const maxX = Math.max(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1]));
  const bt = classical ? 0.0075 : 0.0085;
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: bt - 0.0016, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 3 });
  geo.translate(0, 0, 0.0008);
  if (!classical || spec.body === "uke") {
    // wings thin out toward the ends
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - (classical ? 0.25 : 0.55) * smoothstep(0.45, 1, Math.abs(p.getX(i)) / maxX)));
    geo.computeVertexNormals();
  }
  metricUVs(geo, [0.06, 0.6]);
  add(g, geo, spec.bridgeMaterial ?? WOOD.ebony, 0, 0, top);
  const bridgeTop = top + bt;
  // compensated saddle along the traced line
  const sh = Math.max(...saddleTop) - bridgeTop + 0.004;
  const saddle = add(g, new RoundedBoxGeometry(shw * 2, 0.0031, sh, 2, 0.0012), M.bone, 0, bridgeY, bridgeTop + sh / 2 - 0.004);
  saddle.rotation.z = classical ? 0 : 0.05;
  if (classical) {
    // tie block across the back of the bridge, strings looped through its holes
    const ty = minY + 0.0055;
    const tw = Math.min(maxX * 2 - 0.012, xb[xb.length - 1] - xb[0] + 0.026);
    add(g, new RoundedBoxGeometry(tw, 0.0105, 0.0035, 2, 0.001), spec.bridgeMaterial ?? WOOD.ebony, 0, ty, bridgeTop + 0.0008);
    add(g, new THREE.BoxGeometry(tw, 0.0022, 0.0004), spec.tieInlay ?? M.pearl, 0, ty + 0.0002, bridgeTop + 0.0027);
    return xb.map((x) => {
      add(g, new THREE.CircleGeometry(0.0009, 10), M.hole, x, ty - 0.0054, top + bt * 0.6).rotation.x = Math.PI / 2;
      return [new THREE.Vector3(x, ty + 0.0045, bridgeTop + 0.0028), new THREE.Vector3(x, ty - 0.0052, bridgeTop - 0.002)];
    });
  }
  const pinMat = spec.pinMaterial ?? M.black;
  return (T.pins ?? []).map(([x, y]) => {
    const py = y + dy + 0.03 * x;
    add(g, lathe([[0, 0], [0.0029, 0], [0.003, 0.0014], [0.0022, 0.0026], [0, 0.0029]], { segments: 24 }).rotateX(Math.PI / 2), pinMat, x, py, bridgeTop - 0.0004);
    add(g, new THREE.CircleGeometry(0.0009, 14), M.pearl, x, py, bridgeTop + 0.0026);
    return [new THREE.Vector3(x, py + 0.002, bridgeTop + 0.0018)];
  });
}

function acousticBridge(g, ctx, spec) {
  if (ctx.T) return tracedBridge(g, ctx, spec);
  const { bridgeY, top, xb, saddleTop } = ctx;
  const classical = spec.body === "classical" || spec.body === "uke";
  const bw = spec.body === "uke" ? 0.065 : spec.body === "classical" ? 0.18 : 0.152;
  const bh = classical ? 0.027 : 0.03;
  const bt = 0.0085;
  const shape = roundedRect(bw, bh, classical ? 0.002 : 0.008);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: bt - 0.002, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.001, bevelSegments: 3, curveSegments: 12 });
  // wings thin out toward the ends
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.abs(p.getX(i)) / (bw / 2);
    p.setZ(i, p.getZ(i) * (1 - 0.55 * smoothstep(0.45, 1, t)));
  }
  geo.computeVertexNormals();
  metricUVs(geo, [0.06, 0.6]);
  const cy = bridgeY - 0.009;
  add(g, geo, spec.bridgeMaterial ?? WOOD.ebony, 0, cy, top + 0.001);
  const bridgeTop = top + bt;
  // saddle, slightly slanted for compensation
  const sh = Math.max(...saddleTop) - bridgeTop + 0.004;
  const saddle = add(g, new RoundedBoxGeometry(xb[xb.length - 1] - xb[0] + 0.012, 0.0032, sh, 2, 0.0012), M.bone, 0, bridgeY, bridgeTop + sh / 2 - 0.004);
  saddle.rotation.z = classical ? 0 : 0.03;
  if (classical) {
    // tie block with a decorative strip
    const ty = bridgeY - 0.017;
    add(g, new RoundedBoxGeometry(xb[xb.length - 1] - xb[0] + 0.024, 0.009, 0.0035, 2, 0.001), spec.bridgeMaterial ?? WOOD.ebony, 0, ty, bridgeTop + 0.001);
    add(g, new THREE.BoxGeometry(xb[xb.length - 1] - xb[0] + 0.024, 0.0025, 0.0004), M.pearl, 0, ty, bridgeTop + 0.0029);
    return xb.map((x) => [new THREE.Vector3(x, ty + 0.004, bridgeTop + 0.0025), new THREE.Vector3(x, ty - 0.003, bridgeTop + 0.0025)]);
  }
  const pinY = bridgeY - 0.0145;
  const pinMat = spec.pinMaterial ?? M.black;
  return xb.map((x0) => {
    const x = x0 * 0.94;
    add(g, lathe([[0, 0], [0.0029, 0], [0.003, 0.0014], [0.0022, 0.0026], [0, 0.0029]], { segments: 24 }).rotateX(Math.PI / 2), pinMat, x, pinY, bridgeTop - 0.0004);
    add(g, new THREE.CircleGeometry(0.0009, 14), M.pearl, x, pinY, bridgeTop + 0.0026);
    return [new THREE.Vector3(x, pinY + 0.002, bridgeTop + 0.0018)];
  });
}

// ---------------------------------------------------------------------------
// Pickguards (in the guitar frame).

function guardGeo(points, depth = 0.0024, bevel = 0.0008, bevelSize = bevel) {
  const geo = new THREE.ExtrudeGeometry(smoothShape(points, true, 160), { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24 });
  geo.translate(0, 0, bevel);
  return planarUVs(geo);
}

function guard(points, mat, { ply = M.black, screws = 0, hw = M.chrome, decal = null } = {}) {
  if (decal) {
    // printed guard: the artwork is the top layer's colour map
    const bounds = boundsOf(points, 0.002);
    mat = new THREE.MeshPhysicalMaterial({ map: decalTexture(decal, bounds, { ppm: 5000, bg: "#" + mat.color.getHexString() }), roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.12 });
    mat.userData.bounds = bounds;
  }
  return { points, mat, ply, screws, hw };
}

function addGuard(g, gd, surfaceAt) {
  const z = surfaceAt(0, 0.2) + 0.0001;
  // the guard's main layer is chamfered, so the mid ply shows as a line round the edge
  const top = guardGeo(gd.points, 0.0024, 0.0009);
  if (gd.mat.userData.bounds) boundsUVs(top, gd.mat.userData.bounds);
  add(g, top, gd.mat, 0, 0, z);
  // a slightly wider mid ply peeks out round the rounded edge of the top layer
  if (gd.ply) add(g, guardGeo(gd.points, 0.0008, 0.0001, 0.0013), gd.ply, 0, 0, z + 0.0008);
  if (gd.screws) {
    const curve = new THREE.CatmullRomCurve3(gd.points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, "centripetal");
    const pts = curve.getSpacedPoints(gd.screws).slice(0, gd.screws);
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    pts.forEach((p, i) => {
      const q = p.clone().lerp(c, 0.045);
      screw(g, gd.hw, q.x, q.y, z + 0.0024, 0.0022, i * 1.3);
    });
  }
}

const STRAT_GUARD = [[0.1164, 0.3749], [0.112, 0.3734], [0.1055, 0.3466], [0.0971, 0.3327], [0.0832, 0.3213], [0.0668, 0.3158], [0.0504, 0.3163], [0.032, 0.3233], [0.0286, 0.3228], [0.0241, 0.3188], [0.0127, 0.3163], [-0.0196, 0.3173], [-0.0226, 0.3183], [-0.0265, 0.3233], [-0.0275, 0.3481], [-0.0424, 0.3535], [-0.0474, 0.3535], [-0.0519, 0.3501], [-0.0529, 0.3441], [-0.0459, 0.3069], [-0.0469, 0.2771], [-0.0548, 0.2478], [-0.0692, 0.2105], [-0.0732, 0.1922], [-0.0731, 0.1758], [-0.0712, 0.1644], [-0.0677, 0.1554], [-0.0592, 0.1445], [-0.0523, 0.1415], [-0.0498, 0.1505], [-0.0458, 0.1529], [0.0455, 0.1529], [0.0495, 0.1505], [0.052, 0.1405], [0.0694, 0.138], [0.0813, 0.1341], [0.0962, 0.1246], [0.1265, 0.1003], [0.1345, 0.0988], [0.1404, 0.1008], [0.1434, 0.1038], [0.1454, 0.1152], [0.1389, 0.1425], [0.1081, 0.214], [0.1001, 0.2438], [0.1026, 0.2691], [0.119, 0.3118], [0.1249, 0.3382], [0.1239, 0.3585], [0.1209, 0.3679]];
const TELE_GUARD = [[0.1254, 0.3916], [0.1209, 0.3945], [0.1101, 0.3935], [0.0973, 0.3896], [0.0938, 0.3832], [0.0883, 0.3644], [0.0838, 0.3555], [0.0778, 0.3405], [0.0691, 0.3319], [0.0552, 0.3275], [0.0454, 0.3275], [0.037, 0.3304], [0.034, 0.3339], [0.0336, 0.3393], [0.0291, 0.3418], [0.0276, 0.3408], [0.0256, 0.3265], [0.0222, 0.323], [-0.0222, 0.323], [-0.0247, 0.325], [-0.0251, 0.3304], [-0.0286, 0.3353], [-0.0251, 0.3418], [-0.0251, 0.3649], [-0.03, 0.3728], [-0.0359, 0.3718], [-0.0453, 0.3654], [-0.0572, 0.3496], [-0.0641, 0.3368], [-0.0705, 0.3205], [-0.0785, 0.2919], [-0.0825, 0.2663], [-0.0835, 0.2421], [-0.082, 0.2254], [-0.0776, 0.2111], [-0.0732, 0.2086], [-0.0539, 0.2086], [-0.0515, 0.2101], [-0.0485, 0.217], [-0.0391, 0.2199], [0.0378, 0.2204], [0.0482, 0.217], [0.0526, 0.2096], [0.0605, 0.2091], [0.0629, 0.2106], [0.0644, 0.2204], [0.0684, 0.2229], [0.1108, 0.2239], [0.1113, 0.2308], [0.1088, 0.2347], [0.1098, 0.2407], [0.1059, 0.2456], [0.1044, 0.254], [0.1054, 0.2722], [0.1099, 0.288], [0.1173, 0.2959], [0.1198, 0.3043], [0.1252, 0.3136], [0.1307, 0.3294], [0.1347, 0.3487], [0.1332, 0.3718], [0.1298, 0.3837]];

// ---------------------------------------------------------------------------

const GAUGES = {
  electric: [0.000584, 0.000457, 0.000330, 0.000216, 0.000165, 0.000127],
  baritone: [0.00076, 0.00061, 0.00046, 0.00033, 0.00022, 0.00017],
  bass: [0.00165, 0.00132, 0.00108, 0.00083, 0.00057],
  acoustic: [0.00067, 0.00053, 0.00041, 0.00031, 0.0002, 0.00015],
  classical: [0.00055, 0.00045, 0.00037, 0.00052, 0.00041, 0.00036],
  uke: [0.00036, 0.00046, 0.0004, 0.00031],
};

const BODIES = {
  strat: { outline: STRAT, thickness: 0.045, rTop: 0.0068, rBot: 0.0068, boardAbove: 0.0095, R: 0.241 },
  tele: { outline: TELE, thickness: 0.045, rTop: 0.0026, rBot: 0.0026, boardAbove: 0.0095, R: 0.241 },
  es: { outline: ES335, thickness: 0.044, rTop: 0.0022, rBot: 0.0022, carve: 0.007, carveStyle: "dome", boardAbove: 0.0125, R: 0.305 },
  prs: { outline: PRS, thickness: 0.044, rTop: 0.0032, rBot: 0.006, carve: 0.0095, carveStyle: "carved", boardAbove: 0.0125, R: 0.254 },
  bass: { outline: SR_BASS, thickness: 0.039, rTop: 0.0095, rBot: 0.0095, boardAbove: 0.011, R: 0.3 },
  ga: { outline: { treble: GA_FULL, bass: GA_FULL }, thickness: 0.105, rTop: 0.0025, rBot: 0.0025, boardAbove: 0.006, R: 0.381 },
  "ga-cut": { outline: { treble: GA_CUT, bass: GA_FULL }, thickness: 0.105, rTop: 0.0025, rBot: 0.0025, boardAbove: 0.006, R: 0.381 },
  classical: { outline: { treble: CLASSICAL_HALF, bass: CLASSICAL_HALF }, thickness: 0.095, rTop: 0.0022, rBot: 0.0022, boardAbove: 0.006, R: 50 },
  uke: { outline: { treble: scaled(CLASSICAL_HALF, 0.62), bass: scaled(CLASSICAL_HALF, 0.62) }, thickness: 0.068, rTop: 0.002, rBot: 0.002, boardAbove: 0.005, R: 50 },
};

let seedCounter = 1;

/** Build a guitar group from a spec. Returns the group with `userData.size`. */
export function buildGuitar(spec) {
  const g = new THREE.Group();
  g.name = spec.name ?? "guitar";
  const acoustic = ["ga", "ga-cut", "classical", "uke"].includes(spec.body);
  const B = BODIES[spec.body];
  const seed = spec.seed ?? seedCounter++;

  // ---- body
  const T = spec.trace ? TA[spec.trace] : null;
  let outline = T ? { treble: T.treble, bass: T.bass } : B.outline;
  if (spec.bodyScale) outline = { treble: scaled(outline.treble, spec.bodyScale), bass: scaled(outline.bass, spec.bodyScale) };
  const bodyTop = outline.bass[outline.bass.length - 1][1];
  const pts = sampleOutline(outline, 320, T ? 0.0045 : 0);
  // binding: a strip wrapping the top edge (and the back edge), showing a ledge
  // on the top and a band down the side, like the real plastic or wood strip
  const bound = spec.binding ? { bindW: spec.bindingWidth ?? (acoustic ? 0.0022 : 0.0016), bindH: spec.bindingHeight ?? (acoustic ? 0.0055 : 0.004) } : {};
  const body = bodyGeometry(pts, { ...B, ...bound, center: new THREE.Vector2(0, bodyTop * 0.46) });
  const topAt = body.topAt;
  const zTop = B.thickness / 2;
  const topMat = spec.topMaterial ?? finishMaterial(spec.finish, pts, body.bbox, seed);
  const sideMat = spec.sideMaterial ?? topMat;
  add(g, body.geo, [topMat, spec.binding ?? topMat, sideMat, spec.backBinding ?? spec.binding ?? sideMat, spec.backMaterial ?? sideMat]);

  // ---- neck geometry
  const scale = spec.scale;
  // traced acoustics: the nut sits where the photo puts it, the saddle a scale length below
  const bridgeY = T ? T.nutY - scale : spec.bridgeY;
  const nutY = bridgeY + scale;
  const frets = spec.frets ?? 22;
  const fretY = (n) => nutY - scale * (1 - Math.pow(2, -n / 12));
  const boardEnd = fretY(frets) - 0.006;
  const nutW = spec.nutWidth ?? 0.043;
  const endW = spec.heelWidth ?? nutW + 0.013;
  const widthAt = (y) => THREE.MathUtils.lerp(endW, nutW, (y - boardEnd) / (nutY - boardEnd));
  const R = spec.radius ?? B.R;
  const boardTop = topAt(0, Math.min(boardEnd, bodyTop - 0.01)) + B.boardAbove;
  const boardT = 0.0062;
  const boardBottom = boardTop - boardT;
  const boardTopAt = (x) => boardTop - (x * x) / (2 * R);

  // neck shaft: C-profile lofted from the heel past the nut into the headstock
  const neckMat = spec.neckMaterial ?? WOOD.maple;
  const neckStart = Math.min(bodyTop - 0.07, boardEnd);
  add(g, neckGeometry({ y0: neckStart, y1: nutY + 0.03, nutY, widthAt: (y) => (y > nutY ? nutW + (y - nutY) * 0.12 : widthAt(Math.max(y, boardEnd))), zFlat: boardBottom + 0.0002, depthAt: (y) => (y > nutY ? THREE.MathUtils.lerp(0.0205, HEAD_T, smoothstep(nutY, nutY + 0.03, y)) : THREE.MathUtils.lerp(0.0235, 0.0205, (y - neckStart) / (nutY - neckStart))) }), neckMat);

  // fretboard, radiused on top
  const boardGeo = taperedBox(endW, nutW, boardEnd, nutY, boardT, boardBottom + boardT / 2, 14, 1);
  bend(boardGeo, R, boardBottom + boardT * 0.9);
  metricUVs(boardGeo);
  const boardMat = spec.boardMaterial ?? WOOD.rosewood;
  add(g, boardGeo, boardMat);
  if (spec.boardBinding) {
    for (const s of [-1, 1]) {
      const bgeo = taperedBox(0.0016, 0.0016, boardEnd, nutY, boardT + 0.0002, boardBottom + boardT / 2, 1, 1);
      const p = bgeo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + s * (widthAt(p.getY(i)) / 2 + 0.0008));
      bend(bgeo, R, boardBottom + boardT * 0.9);
      add(g, bgeo, spec.boardBinding);
    }
  }

  // frets: crowned wire following the radius
  for (let n = 1; n <= frets; n++) {
    const y = fretY(n);
    const w = widthAt(y) - 0.0004;
    const fg = new THREE.CylinderGeometry(0.00102, 0.00102, w, 10, 14).rotateZ(Math.PI / 2);
    fg.scale(1, 1.15, 1.05);
    bend(fg, R);
    add(g, fg, M.fret, 0, y, boardTop - 0.0001);
  }
  // position markers
  const markers = spec.inlays === false ? [] : [3, 5, 7, 9, 12, 15, 17, 19, 21, 24].filter((n) => n <= frets);
  const dotMat = spec.dotMaterial ?? M.pearl;
  for (const n of markers) {
    const y = (fretY(n) + fretY(n - 1)) / 2;
    if (spec.inlays === "bird") {
      const s = new THREE.Shape();
      s.moveTo(-0.0068, 0.0012);
      s.quadraticCurveTo(-0.0032, 0.0022, -0.0008, 0.0004);
      s.quadraticCurveTo(0.0002, 0.0034, 0.0016, 0.0026);
      s.quadraticCurveTo(0.001, 0.0012, 0.0014, 0.0004);
      s.quadraticCurveTo(0.0042, 0.0018, 0.0072, 0.0008);
      s.quadraticCurveTo(0.0038, -0.0006, 0.0012, -0.0018);
      s.lineTo(0.0018, -0.0042);
      s.lineTo(-0.0004, -0.0026);
      s.quadraticCurveTo(-0.0034, -0.0008, -0.0068, 0.0012);
      const geo = new THREE.ShapeGeometry(s, 8);
      geo.rotateZ(((n * 37) % 11) * 0.04 - 0.2);
      bend(geo, R);
      add(g, geo, dotMat, 0, y, boardTop + 0.00006);
    } else if (spec.inlays === "block") {
      const w = widthAt(y) - 0.011;
      const h = (fretY(n - 1) - fretY(n)) * 0.58;
      const geo = new THREE.PlaneGeometry(w, h, 12, 1);
      bend(geo, R);
      add(g, geo, M.pearl, 0, y, boardTop + 0.00006);
    } else {
      const xs = n === 12 || n === 24 ? [-0.0095, 0.0095] : [0];
      for (const x of xs) add(g, bend(new THREE.CircleGeometry(0.003, 28).translate(x, 0, 0), R), dotMat, 0, y, boardTop + 0.00006);
    }
  }
  // nut, slotted to the radius
  {
    const nh = boardT + 0.0019;
    const ng = new THREE.BoxGeometry(nutW, 0.0048, nh, 12, 1, 1);
    bend(ng, R, 0);
    metricUVs(ng, [0.02, 0.02]);
    add(g, ng, spec.nutMaterial ?? M.bone, 0, nutY + 0.0024, boardBottom + nh / 2);
  }

  // ---- headstock
  const hs = HEADSTOCKS[spec.headstock];
  const hsGroup = new THREE.Group();
  hsGroup.position.set(0, nutY + 0.0048, boardBottom - 0.0004);
  if (spec.headAngle) hsGroup.rotation.x = -spec.headAngle;
  g.add(hsGroup);
  const hsMat = spec.headMaterial ?? neckMat;
  const hsShape = smoothShape(hs.outline, true, 160);
  if (hs.slots) {
    // slotted head: the slots go right through
    const sl = hs.slots;
    for (const x of [-sl.x, sl.x]) {
      const h = new THREE.Path();
      h.absarc(x, sl.y + sl.len / 2 - sl.w / 2, sl.w / 2, 0, Math.PI, false);
      h.absarc(x, sl.y - sl.len / 2 + sl.w / 2, sl.w / 2, Math.PI, Math.PI * 2, false);
      hsShape.holes.push(h);
    }
  }
  const hsGeo = new THREE.ExtrudeGeometry(hsShape, { depth: HEAD_T - 0.003, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 4, curveSegments: 24 });
  hsGeo.translate(0, 0, -HEAD_T + 0.0015);
  metricUVs(hsGeo);
  add(hsGroup, hsGeo, hsMat);
  if (spec.headFace) add(hsGroup, metricUVs(new THREE.ShapeGeometry(hsShape)), spec.headFace, 0, 0, 0.0002);
  const hwMat = spec.hardware ?? M.chrome;
  if (hs.decal && spec.headDecal !== false) {
    // printed logos and inlays, traced from the photo, on a film over the face
    const bounds = boundsOf(hs.outline, 0.003);
    const mat = new THREE.MeshPhysicalMaterial({ map: decalTexture(hs.decal, bounds), transparent: true, depthWrite: false, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, polygonOffset: true, polygonOffsetFactor: -2 });
    add(hsGroup, boundsUVs(new THREE.ShapeGeometry(smoothShape(inset(hs.outline, -0.0012), true, 160)), bounds), mat, 0, 0, 0.0003);
  }
  if (hs.fenderTruss) {
    // truss-rod access hole just above the nut
    const hole = new THREE.CircleGeometry(1, 24).scale(0.0026, 0.0048, 1);
    add(hsGroup, hole, M.hole, 0.0002, 0.0075, 0.0002);
  }
  if (hs.bell) {
    const bell = smoothShape(mirrorHalf(hs.bell), true, 80);
    add(hsGroup, new THREE.ExtrudeGeometry(bell, { depth: 0.0006, bevelEnabled: true, bevelSize: 0.0004, bevelThickness: 0.0003, bevelSegments: 2 }), spec.trussCover ?? M.blackGloss, 0, 0, 0.0003);
    // white edge bevel line
    add(hsGroup, new THREE.ShapeGeometry(smoothShape(mirrorHalf(hs.bell), true, 80)).scale(1.08, 1.03, 1), M.white, 0, -0.0004, 0.00028);
    for (const y of [0.006, 0.049]) screw(hsGroup, hwMat, 0, y, 0.0013, 0.0011);
  }
  const posts = hs.posts(spec.strings);
  const hsPts = hsShape.getPoints(160);
  const postTops = posts.map(([x, y]) => {
    const side = hs.buttons === "bass" ? -1 : Math.sign(x) || -1;
    const near = hsPts.filter((p) => Math.abs(p.y - y) < 0.006).map((p) => p.x);
    const edgeX = near.length ? (side < 0 ? Math.min(...near) : Math.max(...near)) : null;
    return addTuner(hsGroup, x, y, side, hs.tuner, hwMat, spec.buttonMaterial, edgeX);
  });
  if (hs.truss) {
    const bell = smoothShape([[0, 0.011], [0.0075, 0.014], [0.0105, 0.035], [0.0065, 0.044], [0, 0.046], [-0.0065, 0.044], [-0.0105, 0.035], [-0.0075, 0.014]], true, 60);
    add(hsGroup, new THREE.ExtrudeGeometry(bell, { depth: 0.0006, bevelEnabled: true, bevelSize: 0.0004, bevelThickness: 0.0003, bevelSegments: 2 }), spec.trussCover ?? M.blackGloss, 0, 0, 0.0003);
    for (const y of [0.016, 0.04]) screw(hsGroup, hwMat, 0, y, 0.0013, 0.0011);
  }
  if (hs.slots) {
    // nylon rollers across both slots, gold side plates, pearl buttons
    const sl = hs.slots;
    // one engraved plate per side carries all three gears, screwed to the cheek
    const y0 = sl.rollers[0] - 0.016;
    const y1 = sl.rollers[sl.rollers.length - 1] + 0.016;
    for (const s of [-1, 1]) {
      add(hsGroup, new RoundedBoxGeometry(0.0016, y1 - y0, 0.0105, 2, 0.0006), M.gold, s * (sl.edge + 0.0008), (y0 + y1) / 2, -0.0072);
      for (let i = 0; i <= sl.rollers.length; i++) {
        const sy = i === 0 ? y0 + 0.0045 : i === sl.rollers.length ? y1 - 0.0045 : (sl.rollers[i - 1] + sl.rollers[i]) / 2;
        const sc = new THREE.SphereGeometry(0.0011, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-s * Math.PI / 2).scale(0.5, 1, 1);
        add(hsGroup, sc, M.gold, s * (sl.edge + 0.0016), sy, -0.0072);
      }
    }
    for (const y of sl.rollers) {
      add(hsGroup, new THREE.CylinderGeometry(0.0045, 0.0045, sl.edge * 2 - 0.004, 16).rotateZ(Math.PI / 2), M.cream, 0, y, -0.0072);
      for (const s of [-1, 1]) {
        // worm-gear housing on the plate's outer face
        add(hsGroup, new RoundedBoxGeometry(0.0045, 0.012, 0.0085, 2, 0.0012), M.gold, s * (sl.edge + 0.0038), y, -0.0072);
        add(hsGroup, new THREE.CylinderGeometry(0.0014, 0.0014, 0.008, 8).rotateZ(Math.PI / 2), M.gold, s * (sl.edge + 0.006), y, -0.0072);
        add(hsGroup, lathe([[0, 0], [0.0062, 0], [0.0068, 0.004], [0.0062, 0.012], [0, 0.0125]], { segments: 24 }).rotateZ(-s * Math.PI / 2), M.pearl, s * (sl.edge + 0.0095), y, -0.0072);
      }
    }
  }
  hsGroup.updateMatrix();

  // ---- strings
  const n = spec.strings;
  const gauges = GAUGES[spec.gauges ?? (spec.body === "bass" ? "bass" : spec.body === "classical" ? "classical" : spec.body === "uke" ? "uke" : acoustic ? "acoustic" : "electric")];
  const spreadBridge = spec.bridgeSpread ?? (n >= 5 ? (spec.body === "bass" ? 0.072 : 0.0524) : n === 4 ? 0.04 : 0.053);
  const spreadNut = nutW - (n === 4 ? 0.012 : n === 5 ? 0.009 : 0.0072);
  const xb = Array.from({ length: n }, (_, i) => -spreadBridge / 2 + (n === 1 ? 0.5 : i / (n - 1)) * spreadBridge);
  const xn = Array.from({ length: n }, (_, i) => -spreadNut / 2 + (n === 1 ? 0.5 : i / (n - 1)) * spreadNut);
  const action = acoustic ? 0.0058 : spec.body === "bass" ? 0.0058 : 0.0044;
  const saddleTop = xb.map((x) => boardTopAt(x) + action);
  const saddleSlant = acoustic && spec.body !== "classical" && spec.body !== "uke" ? (T ? 0.05 : 0.03) : 0;
  const guarded = !!spec.pickguard;
  const surfaceAt = (x, y) => topAt(x, y);
  const ctx = { bridgeY, top: topAt(0, bridgeY), topAt, xb, saddleTop, hw: hwMat, R, tailGap: spec.tailGap ?? 0.062, T };
  let anchors;
  if (acoustic) anchors = acousticBridge(g, ctx, spec);
  else if (spec.bridge === "tom") anchors = tuneOMatic(g, ctx);
  else if (spec.bridge === "tele") anchors = teleBridge(g, ctx);
  else if (spec.bridge === "plate") anchors = plateHardtail(g, ctx);
  else if (spec.body === "bass") anchors = bassBridge(g, ctx);
  else anchors = stratTrem(g, ctx);

  // headstock string targets: inline heads run low E nearest the nut; 3+3 heads
  // send the outer strings to the posts nearest the nut on each side
  const target = new Array(n).fill(null);
  if (posts.length) {
    if (hs.buttons === "bass") {
      for (let i = 0; i < n; i++) target[i] = i;
    } else {
      const bassPosts = posts.map((p, k) => [p, k]).filter(([p]) => p[0] < 0).sort((a, b) => a[0][1] - b[0][1]);
      const treblePosts = posts.map((p, k) => [p, k]).filter(([p]) => p[0] >= 0).sort((a, b) => a[0][1] - b[0][1]);
      bassPosts.forEach(([, k], j) => (target[j] = k));
      treblePosts.forEach(([, k], j) => (target[n - 1 - j] = k));
    }
  }
  const stringMat = (i) => {
    if (spec.body === "uke") return M.nylonString;
    if (spec.body === "classical") return i < 3 ? M.woundSilver : M.nylonString;
    if (spec.body === "bass") return M.woundNickel;
    if (acoustic) return i < 4 ? M.woundBronze : M.steelString;
    return i < 3 ? M.woundSteel : M.steelString;
  };
  const wound = (i) => spec.body === "bass" || (spec.body === "classical" ? i < 3 : spec.body === "uke" ? false : acoustic ? i < 4 : i < 3);
  const toGuitar = (v) => v.clone().applyMatrix4(hsGroup.matrix);
  for (let i = 0; i < n; i++) {
    const r = gauges[i] ?? gauges[gauges.length - 1];
    const mat = stringMat(i);
    const pitch = wound(i) ? Math.max(0.0002, r * 0.55) : 0;
    const path = [];
    // headstock end
    if (target[i] != null) {
      const post = postTops[target[i]];
      const towardNut = new THREE.Vector3(xn[i], -0.01, 0).sub(new THREE.Vector3(post.x, post.y, 0)).normalize();
      const side = new THREE.Vector3(-towardNut.y, towardNut.x, 0).multiplyScalar(Math.sign(post.x - xn[i] || -1) * 0.0032);
      const end = toGuitar(new THREE.Vector3(post.x, post.y, post.z).add(side));
      path.push(end);
      // a couple of wraps round the post
      for (let w = 0; w < 2; w++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.0031 + r, r, 6, 20), mat);
        t.position.copy(toGuitar(new THREE.Vector3(post.x, post.y, post.z - 0.0012 - w * r * 2.2)));
        t.quaternion.copy(hsGroup.quaternion);
        g.add(t);
      }
      for (const [a, b, tx, ty] of hs.trees ?? []) {
        if (i === a || i === b) path.push(toGuitar(new THREE.Vector3(tx + (i === a ? -0.0022 : 0.0022), ty, 0.0042)));
      }
    } else if (hs.slots) {
      // bass strings wind on the left rollers, trebles on the right; both E strings on the rollers nearest the nut
      const sl = hs.slots;
      path.push(toGuitar(new THREE.Vector3(Math.sign(xn[i]) * sl.x, sl.rollers[i < 3 ? i : 5 - i], -0.0028)));
    }
    path.push(new THREE.Vector3(xn[i], nutY, boardTopAt(xn[i]) + 0.0012 + r));
    path.push(new THREE.Vector3(xb[i], bridgeY + saddleSlant * xb[i], saddleTop[i] + r));
    for (const a of anchors[i]) path.push(a);
    for (let k = 0; k < path.length - 1; k++) g.add(cylinderBetween(path[k], path[k + 1], r, mat, { pitch }));
  }
  // string trees
  for (const [, , tx, ty] of hs.trees ?? []) {
    add(hsGroup, new THREE.CylinderGeometry(0.0016, 0.0016, 0.0045, 10).rotateX(Math.PI / 2), hwMat, tx, ty, 0.0022);
    add(hsGroup, new RoundedBoxGeometry(0.0095, 0.0034, 0.0016, 2, 0.0006), hwMat, tx, ty, 0.005);
  }

  // ---- body furniture
  if (spec.pickguard) addGuard(g, spec.pickguard, surfaceAt);
  for (const p of spec.pickups ?? []) addPickup(g, p, surfaceAt, guarded && p.onGuard !== false);
  for (const [x, y, r = 0.009] of spec.knobs ?? []) {
    const onGuard = guarded && spec.knobsOnGuard !== false;
    addKnob(g, spec.knobStyle ?? "strat", spec.knobMaterial ?? M.white, x, y, surfaceAt(x, y) + (onGuard ? 0.0024 : 0) + (spec.knobLift ?? 0), r);
  }
  if (spec.switch) {
    const { type, at, angle = 0 } = spec.switch;
    const z = surfaceAt(at[0], at[1]) + (guarded ? 0.0024 : 0);
    if (type === "toggle") addToggle(g, at[0], at[1], z, hwMat, spec.switch.tip ?? M.cream, spec.switch.ring);
    else {
      const slot = add(g, new THREE.BoxGeometry(0.0032, 0.03, 0.0003), M.hole, at[0], at[1], z + 0.0002);
      slot.rotation.z = angle;
      const tip = add(g, new RoundedBoxGeometry(0.0062, 0.0105, 0.0105, 3, 0.0025), spec.switch.tip ?? M.white, at[0], at[1], z + 0.0075);
      tip.rotation.z = angle;
      g.add(cylinderBetween(new THREE.Vector3(at[0], at[1], z), new THREE.Vector3(at[0], at[1], z + 0.004), 0.0012, M.chrome));
    }
  }
  if (spec.jack) {
    const [x, y, ang = 0, kind = "football"] = spec.jack;
    const z = surfaceAt(x, y);
    if (kind === "round") {
      add(g, new THREE.CylinderGeometry(0.0085, 0.0085, 0.0008, 32).rotateX(Math.PI / 2), hwMat, x, y, z + 0.0004);
    }
    const fb = new THREE.Shape();
    fb.absarc(0, -0.0175, 0.03, Math.PI * 0.5 - 0.65, Math.PI * 0.5 + 0.65, false);
    fb.absarc(0, 0.0175, 0.03, Math.PI * 1.5 - 0.65, Math.PI * 1.5 + 0.65, false);
    const plate = kind === "round" ? new THREE.Object3D() : add(g, new THREE.ExtrudeGeometry(fb, { depth: 0.0006, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: 0.0004, bevelSegments: 2, curveSegments: 24 }), hwMat, x, y, z + 0.0004);
    plate.rotation.z = ang;
    add(g, new THREE.CylinderGeometry(0.0062, 0.0062, 0.0026, 6).rotateX(Math.PI / 2), hwMat, x, y, z + 0.0028);
    add(g, new THREE.CylinderGeometry(0.0038, 0.0038, 0.0008, 20).rotateX(Math.PI / 2), M.hole, x, y, z + 0.0039);
    if (kind !== "round") for (const s of [-1, 1]) screw(g, hwMat, x + Math.cos(ang) * s * 0.0145, y + Math.sin(ang) * s * 0.0145, z + 0.0013, 0.0014);
  }

  if (acoustic && T) {
    const [hx, hy, hr] = T.hole;
    add(g, new THREE.CircleGeometry(hr, 64), M.hole, hx, hy, zTop + 0.0004);
    // rosette: the traced rings, drawn into one texture
    const outer = Math.max(...T.rosette.map((b) => b[1]));
    const N = 2048;
    const c = document.createElement("canvas");
    c.width = c.height = N;
    const x2 = c.getContext("2d");
    const px = (r) => (r / outer) * (N / 2);
    for (const [r0, r1, col] of T.rosette) {
      x2.beginPath();
      x2.arc(N / 2, N / 2, px(r1), 0, Math.PI * 2);
      x2.arc(N / 2, N / 2, px(r0), 0, Math.PI * 2, true);
      x2.fillStyle = col;
      x2.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const rosMat = new THREE.MeshPhysicalMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, polygonOffset: true, polygonOffsetFactor: -2 });
    add(g, new THREE.RingGeometry(hr - 0.0005, outer, 160, 1), rosMat, hx, hy, zTop + 0.0005);
    if (T.guard) add(g, guardGeo(T.guard, 0.0006, 0), M.tortoise, 0, 0, zTop + 0.0001);
  }

  if (spec.fHoles) {
    const [fx, fy, tilt, len] = spec.fHoles === true ? [0.128, 0.245, 0.084, 0.118] : spec.fHoles;
    for (const s of [-1, 1]) addFHole(g, s * fx, fy, s * tilt, topAt, len);
  }

  const edgeAt = (y, side = -1) => {
    const half = side < 0 ? outline.bass : outline.treble;
    for (let i = 1; i < half.length; i++) {
      const [x0, y0] = half[i - 1];
      const [x1, y1] = half[i];
      if ((y - y0) * (y - y1) <= 0 && y1 !== y0) return side * (x0 + ((x1 - x0) * (y - y0)) / (y1 - y0));
    }
    return 0;
  };
  for (const extra of spec.extras ?? []) extra(g, { zTop, bridgeY, nutY, topAt, head: hsGroup, hw: hwMat, edgeAt, thickness: B.thickness });

  // strap buttons: bottom centre and the tip of the bass horn
  const strapGeo = lathe([[0, 0], [0.0052, 0], [0.0052, 0.0016], [0.0028, 0.0034], [0.0026, 0.0068], [0.0058, 0.0084], [0.0058, 0.0098], [0.0042, 0.0112], [0, 0.0116]], { segments: 28 });
  {
    const b = add(g, strapGeo, hwMat, 0, 0.0005, 0);
    b.rotation.z = Math.PI;
    if (!acoustic) {
      let k = -1;
      pts.forEach((p, i) => {
        if (p.x < 0 && (k < 0 || p.y > pts[k].y)) k = i;
      });
      const nn = body.nrm[k];
      const h = add(g, strapGeo, hwMat, pts[k].x - nn.x * 0.0005, pts[k].y - nn.y * 0.0005, 0);
      h.quaternion.setFromUnitVectors(_up, new THREE.Vector3(nn.x, nn.y, 0));
    }
  }

  consolidate(g);

  const box = new THREE.Box3().setFromObject(g);
  g.userData.size = box.getSize(new THREE.Vector3());
  g.userData.bounds = box;
  g.userData.depth = B.thickness;
  g.userData.nutY = nutY;
  g.userData.zTop = zTop;
  return g;
}

/** Neck back: half-ellipse cross-sections (a full "C") lofted along Y. */
function neckGeometry({ y0, y1, widthAt, depthAt, zFlat, rows = 60, seg = 24 }) {
  const pos = [];
  const index = [];
  for (let r = 0; r <= rows; r++) {
    const y = THREE.MathUtils.lerp(y0, y1, r / rows);
    const w = widthAt(y) / 2;
    const d = depthAt(y);
    for (let j = 0; j <= seg; j++) {
      const phi = (j / seg) * Math.PI;
      pos.push(w * Math.cos(phi), y, zFlat - d * Math.pow(Math.sin(phi), 0.8));
    }
  }
  const W = seg + 1;
  for (let r = 0; r < rows; r++) {
    for (let j = 0; j < seg; j++) {
      const a = r * W + j;
      const b = a + 1;
      const c = a + W;
      const d = c + 1;
      index.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return metricUVs(geo);
}

/** An f-hole conformed to the (arched) top. */
function addFHole(g, x0, y0, tilt, topAt, L = 0.118) {
  const left = [];
  const right = [];
  const steps = 48;
  const cx = (t) => 0.0045 * Math.sin((t - 0.5) * Math.PI * 1.7) * Math.sign(x0);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const w = 0.0008 + 0.0019 * Math.pow(Math.sin(Math.PI * t), 0.6);
    left.push(new THREE.Vector2(cx(t) - w, (t - 0.5) * L));
    right.push(new THREE.Vector2(cx(t) + w, (t - 0.5) * L));
  }
  const parts = [new THREE.ShapeGeometry(new THREE.Shape([...left, ...right.reverse()]))];
  for (const [t, dx] of [[0, 0.0035], [1, -0.0035]]) {
    const c = new THREE.CircleGeometry(0.0042, 24);
    c.translate(cx(t) + dx * Math.sign(x0), (t - 0.5) * L, 0);
    parts.push(c);
  }
  const rot = new THREE.Matrix4().makeRotationZ(tilt);
  for (const geo of parts) {
    geo.applyMatrix4(rot);
    geo.translate(x0, y0, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, topAt(p.getX(i), p.getY(i)) + 0.00025);
    add(g, geo, M.hole);
  }
}

/** Merge every single-material mesh into one mesh per material (fewer draw calls). */
function consolidate(g) {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const buckets = new Map();
  const meshes = [];
  g.traverse((o) => {
    if (o.isMesh && !Array.isArray(o.material)) meshes.push(o);
  });
  for (const o of meshes) {
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(name)) geo.deleteAttribute(name);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.clearGroups();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(geo);
    o.parent.remove(o);
  }
  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
}

// ---------------------------------------------------------------------------
// The collection.

export function buildCollection() {
  const out = {};

  out.helloKittyStrat = buildGuitar({
    name: "Hello Kitty Stratocaster",
    body: "strat",
    seed: 1,
    topMaterial: paint(0xf5a0c4),
    scale: 0.648,
    bridgeY: 0.136,
    frets: 21,
    headstock: "hk",
    neckMaterial: WOOD.maple,
    boardMaterial: WOOD.maple,
    dotMaterial: paint(0xd80f27),
    headMaterial: paint(0xf5a0c4),
    nutWidth: 0.042,
    strings: 6,
    // Hello Kitty's face: guard outline and printed artwork traced from the photo
    pickguard: guard(TRACED.hkGuard.outline, M.white, { ply: null, screws: 9, decal: TRACED.hkGuard.decal }),
    buttonMaterial: M.white,
    pickups: [{ type: "humbucker", y: 0.182, angle: -0.08, mat: M.agedWhite, open: true, poles: M.chrome }],
    knobs: [[0.1016, 0.1395]],
    knobMaterial: M.white,
  });

  out.telecaster = buildGuitar({
    name: "Fender American Deluxe Telecaster",
    body: "tele",
    seed: 21,
    // cherry sunburst: amber centre through cherry red to a near-black edge
    finish: { type: "stain", wood: "ash", colors: ["#c27a22", "#b85418", "#9c1416", "#52060a", "#140102"], burstWidth: 0.17, burstPower: 0.85, grain: 0.5 },
    sideMaterial: paint(0x2a0405),
    scale: 0.648,
    bridgeY: 0.148,
    frets: 22,
    nutWidth: 0.0428,
    headstock: "tele",
    neckMaterial: WOOD.mapleSatin,
    boardMaterial: WOOD.maple,
    dotMaterial: M.blackDot,
    strings: 6,
    bridge: "tele",
    pickguard: guard(TELE_GUARD, M.tortoise, { ply: M.cream, screws: 8 }),
    pickups: [{ type: "tele-bridge", y: 0.188, x: -0.003, angle: -0.26, onGuard: false }, { type: "tele-neck", y: 0.307 }],
    knobs: [[0.0885, 0.144, 0.0085], [0.0885, 0.084, 0.0085]],
    knobStyle: "dome",
    knobMaterial: M.chrome,
    knobsOnGuard: false,
    knobLift: 0.0015,
    switch: { type: "blade", at: [0.0885, 0.19], angle: 0, tip: M.black },
    extras: [teleControlPlate],
  });

  out.es355 = buildGuitar({
    name: "Epiphone ES-355",
    body: "es",
    seed: 3,
    finish: { type: "stain", wood: "flameMaple", flame: 0.2, colors: ["#b5121c", "#930c14", "#560509"], burstWidth: 0.06, grain: 0.25 },
    sideMaterial: paint(0x6e0a10),
    binding: M.cream,
    scale: 0.628,
    bridgeY: 0.257,
    nutWidth: 0.043,
    frets: 22,
    headstock: "gibson",
    headAngle: 0.24,
    headMaterial: M.blackGloss,
    neckMaterial: WOOD.mahogany,
    boardMaterial: WOOD.ebony,
    boardBinding: M.cream,
    inlays: "block",
    hardware: M.gold,
    strings: 6,
    bridge: "tom",
    tailGap: 0.04,
    fHoles: [0.108, 0.235, 0.5, 0.14],
    pickups: [{ type: "humbucker", y: 0.298, mat: M.gold, ring: M.blackGloss }, { type: "humbucker", y: 0.402, mat: M.gold, ring: M.blackGloss }],
    knobs: [[0.103, 0.161], [0.153, 0.199], [0.125, 0.099], [0.172, 0.139]],
    knobStyle: "tophat",
    knobMaterial: plastic(0x120d0b, 0.25, 0.8),
    switch: { type: "toggle", at: [0.085, 0.204], tip: plastic(0xe08a1a, 0.3, 0.6) },
    jack: [0.077, 0.067, 0, "round"],
    extras: [esGuard, varitone],
  });

  out.prs277 = buildGuitar({
    name: "PRS 277 Baritone",
    body: "prs",
    seed: 77,
    finish: { type: "stain", wood: "flameMaple", flame: 1, colors: ["#55798a", "#33495a", "#121a20"], burstWidth: 0.07, grain: 0.3 },
    sideMaterial: woodMat("mahogany", { seed: 78, roughness: 0.55, clearcoat: 1, clearcoatRoughness: 0.04, w: 512, h: 512 }),
    backMaterial: paint(0x2c180c),
    scale: 0.7036,
    bridgeY: 0.141,
    frets: 22,
    nutWidth: 0.0429,
    inlays: "bird",
    gauges: "baritone",
    headstock: "prs",
    headMaterial: WOOD.mahogany,
    headFace: paint(0x070707),
    neckMaterial: WOOD.mahogany,
    boardMaterial: WOOD.rosewood,
    strings: 6,
    bridge: "plate",
    hardware: M.nickel,
    pickups: [{ type: "humbucker", y: 0.187, mat: M.black, ring: M.black, open: true, poles: M.nickel }, { type: "humbucker", y: 0.307, mat: M.black, ring: M.black, open: true, poles: M.nickel }],
    knobs: [[0.0795, 0.1716], [0.109, 0.0858]],
    knobStyle: "lamp",
    knobMaterial: plastic(0x121212, 0.3, 0.6),
    switch: { type: "toggle", at: [0.05, 0.07], tip: M.black, ring: null },
  });

  out.stratKnockoff = buildGuitar({
    name: "Strat knockoff",
    body: "strat",
    seed: 5,
    topMaterial: paint(0x0a0a0c),
    scale: 0.648,
    bridgeY: 0.138,
    frets: 22,
    headstock: "fender",
    nutWidth: 0.042,
    strings: 6,
    boardMaterial: WOOD.rosewood,
    pickguard: guard(STRAT_GUARD, M.white, { screws: 11 }),
    pickups: [{ type: "single", y: 0.179, angle: -0.17 }, { type: "single", y: 0.234 }, { type: "single", y: 0.293 }],
    knobs: [[0.055, 0.166], [0.088, 0.143], [0.12, 0.117]],
    switch: { type: "blade", at: [0.0905, 0.193], angle: 0.75 },
    jack: [0.0905, 0.08, -0.87],
  });

  out.bass = buildGuitar({
    name: "Ibanez GSR205SM",
    body: "bass",
    seed: 205,
    finish: { type: "stain", wood: "spalted", colors: ["#c08a4e", "#7a4520", "#2a1207"], burstWidth: 0.1, grain: 0.8 },
    sideMaterial: paint(0x24100a),
    scale: 0.864,
    bridgeY: 0.053,
    bridgeSpread: 0.066,
    frets: 22,
    headstock: "bass",
    headAngle: 0.1,
    headMaterial: M.blackGloss,
    neckMaterial: WOOD.mapleSatin,
    boardMaterial: WOOD.rosewood,
    nutWidth: 0.045,
    heelWidth: 0.072,
    strings: 5,
    hardware: M.cosmo,
    buttonMaterial: M.cosmo,
    pickups: [{ type: "bass", y: 0.128 }, { type: "bass", y: 0.215 }],
    knobs: [[0.111, 0.124, 0.0085], [0.076, 0.094, 0.0095], [0.1085, 0.0805, 0.0095], [0.076, 0.0515, 0.0095]],
    knobStyle: "bassDome",
    knobMaterial: M.black,
  });

  out.taylor = buildGuitar({
    name: "Taylor 214ce",
    body: "ga-cut",
    seed: 214,
    finish: { type: "natural", wood: "spruce", colors: ["#ffac72"] },
    sideMaterial: woodMat("rosewood", { seed: 215, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.05, w: 512, h: 512 }),
    scale: 0.645,
    trace: "taylor",
    frets: 20,
    headstock: "taylor",
    headMaterial: WOOD.ebony,
    neckMaterial: WOOD.mahogany,
    boardMaterial: WOOD.ebony,
    strings: 6,
    hardware: M.chrome,
    binding: M.black,
  });

  out.yamahaFSC = buildGuitar({
    name: "Yamaha FSC-TA TransAcoustic",
    body: "ga-cut",
    seed: 18,
    finish: { type: "stain", wood: "spruce", colors: ["#d8680a", "#c24c08", "#7a0c06", "#1c0303"], burstWidth: 0.13 },
    sideMaterial: woodMat("mahogany", { seed: 19, tint: 0xffc094, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.05, w: 512, h: 512 }),
    scale: 0.634,
    trace: "fsc",
    frets: 20,
    headstock: "fsc",
    headMaterial: paint(0x4a1a12),
    neckMaterial: WOOD.nato,
    boardMaterial: WOOD.rosewood,
    bridgeMaterial: WOOD.rosewood,
    pinMaterial: M.white,
    strings: 6,
    hardware: M.chrome,
    binding: M.cream,
    extras: [transAcousticKnobs],
  });

  out.yamahaCG = buildGuitar({
    name: "Yamaha CG-TA TransAcoustic Classical",
    body: "classical",
    seed: 46,
    finish: { type: "natural", wood: "spruce", colors: ["#e8a21a"] },
    sideMaterial: woodMat("nato", { seed: 47, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.05, w: 512, h: 512 }),
    scale: 0.65,
    trace: "cg",
    frets: 19,
    inlays: false,
    headstock: "classical",
    headMaterial: WOOD.rosewood,
    neckMaterial: WOOD.nato,
    boardMaterial: WOOD.rosewood,
    bridgeMaterial: WOOD.rosewood,
    nutWidth: 0.052,
    heelWidth: 0.062,
    strings: 6,
    binding: WOOD.mahogany,
    extras: [transAcousticKnobs],
  });

  out.uke = buildGuitar({
    name: "Mitchell MU100CE Concert Ukulele",
    body: "uke",
    seed: 100,
    finish: { type: "natural", wood: "koa", colors: ["#ffe2a6"], flame: 0.22 },
    sideMaterial: woodMat("koa", { seed: 101, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.05, w: 512, h: 512 }),
    scale: 0.38,
    trace: "uke",
    frets: 18,
    inlays: false,
    headstock: "uke",
    buttonMaterial: M.black,
    headMaterial: woodMat("koa", { seed: 102, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05, w: 512, h: 512 }),
    neckMaterial: WOOD.mahogany,
    boardMaterial: WOOD.rosewood,
    bridgeMaterial: WOOD.rosewood,
    nutWidth: 0.035,
    heelWidth: 0.042,
    strings: 4,
    bridgeSpread: 0.04,
    binding: M.cream,
  });

  return out;
}

// --- per-model details -------------------------------------------------------

function teleControlPlate(g, { zTop }) {
  const plate = add(g, new RoundedBoxGeometry(0.032, 0.156, 0.0016, 3, 0.0007), M.chrome, 0.0885, 0.139, zTop + 0.0008);
  plate.rotation.z = 0;
  for (const y of [0.068, 0.21]) screw(g, M.chrome, 0.0885, y, zTop + 0.0016, 0.0016);
}

function esGuard(g, { topAt }) {
  // bat-wing guard floating on a bracket over the treble side
  const pts = [[0.036, 0.438], [0.047, 0.437], [0.067, 0.429], [0.075, 0.414], [0.082, 0.377], [0.09, 0.35], [0.107, 0.323], [0.115, 0.3], [0.122, 0.27], [0.122, 0.243], [0.115, 0.23], [0.1, 0.226], [0.077, 0.235], [0.055, 0.243], [0.047, 0.252], [0.042, 0.27], [0.039, 0.35], [0.037, 0.42]];
  const z = topAt(0.07, 0.3) + 0.0085;
  add(g, guardGeo(pts, 0.0022, 0.0007), M.tortoise, 0, 0, z);
  add(g, guardGeo(pts, 0.0008, 0.0001, 0.0012), M.white, 0, 0, z + 0.0007);
  // bracket from the guard's edge to the rim
  const t = topAt(0.133, 0.305);
  g.add(cylinderBetween(new THREE.Vector3(0.117, 0.301, z), new THREE.Vector3(0.133, 0.305, t + 0.004), 0.0012, M.gold));
  add(g, new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 12).rotateX(Math.PI / 2), M.gold, 0.133, 0.305, t + 0.002);
}

function varitone(g, { topAt }) {
  const x = 0.158;
  const y = 0.072;
  const z = topAt(x, y);
  add(g, new THREE.CylinderGeometry(0.0125, 0.0125, 0.0008, 40).rotateX(Math.PI / 2), M.gold, x, y, z + 0.0004);
  addKnob(g, "tophat", M.black, x, y, z + 0.0008, 0.0085);
}

function transAcousticKnobs(g, { zTop, edgeAt }) {
  // TransAcoustic knobs poke out of the bass-side rim of the upper bout, in a triangle (from the photos)
  for (const [y, dz] of [[0.372, -0.016], [0.384, -0.024], [0.384, -0.009]]) {
    const x = edgeAt(y, -1);
    add(g, new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 24).rotateZ(Math.PI / 2), M.black, x - 0.003, y, zTop + dz);
  }
}
