/**
 * Illustrative ancillary hardware. Proportions follow the catalogue figures,
 * with no implicit nominal bore, working load or fabrication dimensions.
 * X is transverse, Y vertical, Z along the pipe.
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

type Pair = [number, number]
type Point = [number, number, number]
type Axis = 'x' | 'y' | 'z'

const PI = Math.PI
const sides = [-1, 1]

function polygon(points: Pair[]) {
  const outline = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  outline.closePath()
  return outline
}

function hole(outline: THREE.Shape, x: number, y: number, radius: number) {
  const cut = new THREE.Path()
  cut.absarc(x, y, radius, 0, 2 * PI, true)
  outline.holes.push(cut)
}

function alloy(color: number, metalness: number, roughness: number) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness })
}

export function secondary(id: string): THREE.Group | null {
  const group = new THREE.Group()
  group.name = id
  const steel = alloy(0xc0c9d1, .76, .33)
  const bright = alloy(0xe1e6ea, .85, .22)
  const iron = alloy(0x596875, .66, .42)
  const zinc = alloy(0x8e9da9, .72, .37)
  const paint = alloy(0xe86b20, .31, .31)

  function put(geometry: THREE.BufferGeometry, finish: THREE.Material, x: number, y: number, z: number) {
    const part = new THREE.Mesh(geometry, finish)
    part.position.set(x, y, z)
    group.add(part)
    return part
  }

  function box(x: number, y: number, z: number, w: number, h: number, d: number, finish = steel, edge = .018) {
    return put(new RoundedBoxGeometry(w, h, d, 2, edge), finish, x, y, z)
  }

  // Extruded plate profiles are drawn in the XY plane and centered in depth.
  function plate(shape: THREE.Shape, depth: number, z: number, finish = steel, edge = .012) {
    const b = Math.min(edge, depth / 4)
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth - b * 2, bevelThickness: b, bevelSize: b,
      bevelSegments: 3, curveSegments: 20,
    })
    geo.translate(0, 0, b - depth / 2)
    return put(geo, finish, 0, 0, z)
  }

  function base(width: number, depth: number, height: number, y: number, holes: Point[] = [], finish = zinc) {
    const w = width / 2, d = depth / 2
    const outline = polygon([[-w, -d], [w, -d], [w, d], [-w, d]])
    for (const [x, z, r] of holes) hole(outline, x, -z, r)
    const foot = plate(outline, height, 0, finish)
    foot.rotation.x = -PI / 2
    foot.position.y = y
    return foot
  }

  // Turned profiles use radius and axial coordinates, with a through bore
  // where the return path stays clear of the centre line.
  function turned(points: Pair[], x: number, y: number, z: number, finish = steel, axis: Axis = 'y') {
    const mesh = put(new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), 64), finish, x, y, z)
    if (axis === 'x') mesh.rotation.z = -PI / 2
    if (axis === 'z') mesh.rotation.x = PI / 2
    return mesh
  }

  function barrel(x: number, y: number, z: number, r: number, length: number, finish = steel, axis: Axis = 'y', bore = 0) {
    const h = length / 2, b = Math.min(r * .12, h * .28, (r - bore) / 3)
    return turned([
      [bore, -h], [r - b, -h], [r, b - h], [r, h - b], [r - b, h],
      [bore, h], [bore, -h],
    ], x, y, z, finish, axis)
  }

  function hex(x: number, y: number, z: number, r: number, h: number, axis: Axis = 'y', finish = steel) {
    const face = polygon(Array.from({ length: 6 }, (_, i) => [r * Math.cos(PI * i / 3), r * Math.sin(PI * i / 3)]))
    const nut = plate(face, h, z, finish, Math.min(.015, r * .067))
    nut.position.set(x, y, z)
    if (axis === 'y') nut.rotation.x = PI / 2
    if (axis === 'x') nut.rotation.y = PI / 2
    return nut
  }

  function wire(points: Point[], radius: number, finish = bright, segments = 60) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
    return put(new THREE.TubeGeometry(path, segments, radius, 12), finish, 0, 0, 0)
  }

  function thread(x: number, y: number, z: number, r: number, h: number, axis: Axis = 'y') {
    barrel(x, y, z, .92 * r, h, zinc, axis)
    const turns = Math.ceil(2.75 * h / r)
    const count = turns * 14
    const points: Point[] = []
    for (let i = 0; i <= count; i++) {
      const a = 2 * PI * turns * i / count, t = (h - .17 * r) * (i / count - .5)
      const u = Math.cos(a) * r * .939, v = Math.sin(a) * r * .939
      points.push(axis === 'x' ? [x + t, y + u, z + v] : [x + u, y + t, z + v])
    }
    wire(points, .084 * r, steel, count)
  }

  function clamp(z: number, r: number, width: number) {
    // Two separate pressed halves with flat lips and a gap for tightening.
    const t = r * .092, lip = r * 1.67
    const a = .322, c = Math.cos(a), s = Math.sin(a)
    const half = new THREE.Shape()
    half.moveTo(-lip, .15 * r)
    half.lineTo(-1.22 * r, .15 * r)
    half.quadraticCurveTo(-1.06 * r, .15 * r, -c * r, s * r)
    half.absarc(0, 0, r, PI - a, a, true)
    half.quadraticCurveTo(1.06 * r, .15 * r, 1.22 * r, .15 * r)
    half.lineTo(lip, .15 * r)
    half.lineTo(lip, .15 * r + t)
    half.lineTo(1.22 * r, .15 * r + t)
    half.quadraticCurveTo(1.12 * r, .15 * r + t, (r + t) * c, (r + t) * s)
    half.absarc(0, 0, r + t, a, PI - a, false)
    half.quadraticCurveTo(-1.12 * r, .15 * r + t, -1.22 * r, .15 * r + t)
    half.lineTo(-lip, .15 * r + t)
    half.closePath()
    plate(half, width, z, steel, .009 * r)
    plate(half, width, z, steel, .009 * r).rotation.z = PI
    for (const side of sides) {
      const x = side * r * 1.392
      thread(x, -.052 * r, z, .084 * r, .98 * r)
      for (const sign of sides) {
        barrel(x, .275 * sign * r, z, .189 * r, .048 * r, iron)
        hex(x, .365 * sign * r, z, .147 * r, .144 * r, 'y', bright)
      }
    }
  }

  function saddleWeb(z: number, w: number, bottom: number, r: number, thickness: number) {
    const shape = new THREE.Shape()
    const a = Math.acos(w / r)
    shape.moveTo(-w, bottom)
    shape.lineTo(w, bottom)
    shape.absarc(0, 0, r, -a, a - PI, true)
    shape.closePath()
    return plate(shape, thickness, z, zinc, .012)
  }

  function eye(y: number, sign: number) {
    const pts: Point[] = [[0, y + sign * .91, 0], [0, y + sign * .66, 0]]
    for (let i = 0; i <= 38; i++) {
      const a = PI * (.70 + i * 1.68 / 38)
      pts.push([.366 * Math.cos(a), y + sign * .366 * Math.sin(a), 0])
    }
    wire(pts, .154, steel, 100)
    const end = pts.at(-1)!
    const cap = put(new THREE.SphereGeometry(.154, 20, 14), zinc, ...end)
    cap.scale.y = .42
  }

  function overstrap(span: number, rise: number, thickness: number, depth: number) {
    const r = thickness * 1.6, w = span / 2, t = thickness
    const profile = new THREE.Shape()
    profile.moveTo(-w, 0)
    profile.lineTo(-w, rise - r)
    profile.absarc(r - w, rise - r, r, PI, PI / 2, true)
    profile.lineTo(w - r, rise)
    profile.absarc(w - r, rise - r, r, PI / 2, 0, true)
    profile.lineTo(w, 0)
    profile.lineTo(w + t * .5, 0)
    profile.lineTo(w + t, t * .5)
    profile.lineTo(w + t, rise - r)
    profile.absarc(w - r, rise - r, r + t, 0, PI / 2, false)
    profile.lineTo(r - w, rise + t)
    profile.absarc(r - w, rise - r, r + t, PI / 2, PI, false)
    profile.lineTo(-w - t, t * .5)
    profile.lineTo(-w - t * .5, 0)
    profile.closePath()
    plate(profile, depth, 0, steel, .009)
  }

  function roller(style: number) {
    const short = style < 4
    const outside: Pair[] = short
      ? [[.138, -1.18], [.531, -1.18], [.564, -1.15], [.557, -1.12],
        [.286, -.41], [.268, -.397], [.231, -.177], [.22, 0]]
      : [[.138, -1.18], [.326, -1.18], [.35, -1.155], [.5, -.756],
        [.503, -.735], [.437, -.584], [.366, -.315], [.348, 0]]
    const inside: Pair[] = outside.slice(0, -1).reverse().map(([r, x]) => [r, -x])
    turned([...outside, ...inside, [.138, -1.18]], 0, 0, 0, iron, 'x')
    for (const s of sides) {
      barrel(1.178 * s, 0, 0, .214, .057, zinc, 'x', .132)
      barrel(1.207 * s, 0, 0, .172, .013, bright, 'x', .132)
    }
    if (style === 1 || style === 4) return
    barrel(0, 0, 0, .125, 3.25, bright, 'x')
    for (const s of sides) {
      hex(s * 1.503, 0, 0, .195, .142, 'x')
      barrel(s * 1.414, 0, 0, .212, .044, zinc, 'x')
      barrel(s * 1.24, 0, 0, .205, .047, paint, 'x')
    }
    if (style === 2 || style === 3) {
      base(3.91, 1.2, .206, -1.38, [[-1.74, 0, .084], [1.74, 0, .084]])
      for (const s of sides) {
        const x = 1.333 * s
        if (style === 2) {
          thread(x, -.87, 0, .128, 1.17)
          box(x, -.133, 0, .132, .532, .40)
          hex(x, -.517, 0, .218, .187)
          hex(x, -.889, 0, .218, .187)
          barrel(x, -1.012, 0, .243, .058, iron)
        } else {
          box(x, -.53, 0, .146, 1.49, .866, steel)
          for (const side of sides) {
            const web = polygon([[0, 0], [.239 * side, 0], [0, .321]])
            plate(web, .715, 0, zinc).position.set(x, -1.268, 0)
          }
        }
      }
      if (style === 2) box(0, -1.153, 0, 3.155, .236, .894, steel)
    } else {
      overstrap(2.53, 1.026, .134, .655)
      const bracket = group.children.at(-1)!
      bracket.rotation.z = PI
      bracket.position.y = .203
      if (style === 5) {
        thread(0, -2.15, 0, .245, 2.494)
        barrel(0, -1.005, 0, .361, .105, zinc)
        hex(0, -1.471, 0, .449, .208)
      } else {
        for (const side of sides) {
          thread(.571 * side, -1.584, 0, .092, 1.842)
          hex(.571 * side, -.73, 0, .186, .163)
          hex(.571 * side, -2.25, 0, .186, .163)
        }
      }
    }
  }

  switch (id) {
    case 'PS4':
    case 'STRUT-DOUBLE': {
      for (const s of sides) clamp(s * .918, 1, .34)
      if(id==='PS4'){
        for(const s of sides){
          box(0,s*1.81,0,2.13,.135,2.335,zinc)
          box(s*1.898,0,0,.135,2.13,2.335,zinc)
          for(const end of sides){
            saddleWeb(end*.918,.867,-1.811,1.066,.135).rotation.z=s<0?0:PI
            for(const t of sides)box(s*1.376,t*.645,end*.918,1.181,.108,.154,steel).rotation.z=-s*t*.47
          }
        }
        group.rotation.z=PI/4
      }else{
        box(0,1.157,0,.78,.165,2.346,iron)
        for(const s of sides)box(0,1.549,s*.233,.67,.728,.112,steel)
        barrel(0,1.731,0,.145,.819,bright,'z')
      }
      break
    }
    case 'RA17A':
    case 'RA18A':
      eye(-1.253,1)
      barrel(0,.312,0,.154,1.41)
      if(id==='RA18A')barrel(0,-.751,0,.189,.17,iron)
      thread(0,1.421,0,.158,.883)
      group.scale.x=-1
      break
    case 'HVA':
    case 'HSL-TZ':
    case 'HUC': {
      const resin=id==='HVA'
      thread(0,resin?0:1.02,0,.136,resin?3.484:1.546)
      hex(0,1.337,0,.264,.216)
      barrel(0,1.188,0,.33,.065,bright)
      if(resin){
        barrel(.687,-.495,0,.157,2.325,alloy(0x237299,.31,.19))
        for(const s of sides)barrel(.687,-.495+1.153*s,0,.159,.065,steel)
      }else{
        barrel(0,-.176,0,.208,2.676,steel,'y',.133)
        for(const y of [-1.16,-.996,.53])barrel(0,y,0,.221,.055,iron)
        const r=id==='HUC'?.356:.254
        turned([[0,-1.78],[r,-1.78],[r,-1.71],[.21,-1.37],[0,-1.37]],0,0,0,zinc)
      }
      break
    }
    case 'RA8-PIPE': {
      const body=barrel(0,0,0,.496,3.016,steel,'y',.25)
      body.rotation.z=PI/2
      for(const s of sides){
        barrel(1.376*s,0,0,.527,.282,zinc,'x',.25)
        barrel(.874*s,0,.484,.093,.025,iron,'z')
        barrel(.874*s,0,.486,.102,.022,bright,'z',.093)
      }
      break
    }
    case 'RA8-PROFILE':
      for(const s of sides){
        barrel(s*1.282,0,0,.457,.614,zinc,'x',.208)
        box(0,.348*s,0,2.389,.201,.46,steel)
        for(const t of sides)box(t*.985,s*.217,0,.134,.43,.457,steel).rotation.z=s*t*.55
      }
      break
    case 'TB8':
      base(1.8,2.43,.26,0,[[0,0,.253]],steel)
      break
    case 'PA18':overstrap(1.81,1.086,.128,.817);break
    case 'PA16-STRAP':overstrap(2.812,2.361,.142,.676);break
    case 'RA11':
      // Rocking washer, radiused contact face and bored supporting plate.
      turned([[.41, .041], [.57, .083], [.758, .16], [.946, .267], [1.041, .343],
        [1.041, .652], [1.012, .684], [.834, .684], [.71, .629], [.518, .575],
        [.31, .548], [.41, .041]], 0, 0, 0)
      base(2.48, 2.48, .183, -.046, [[0, 0, .603]], zinc)
      barrel(0, .031, 0, .61, .168, iron, 'y', .429)
      break
    case 'RA14':
      turned([[0, -2], [.472, -2], [.605, -1.867], [.605, 1.867], [.472, 2], [0, 2]], 0, 0, 0, steel, 'x')
      for (const side of sides) {
        const x = 1.632 * side
        wire([[x, -.78, .173], [x, -.585, .044], [x, .625, .044], [x, .778, .127],
          [x, .883, .07], [x, .883, -.07], [x, .778, -.127], [x, .625, -.044],
          [x, -.585, -.044], [x, -.791, -.147]], .044, zinc)
      }
      break
    case 'RA15': {
      // A continuous round-section eye with a tapped boss.
      const arc: Point[] = [[-.398, 1.03, 0]]
      for (let i = 0; i <= 48; i++) {
        const a = PI * (.895 + i * 1.21 / 48)
        arc.push([.842 * Math.cos(a), .842 * Math.sin(a), 0])
      }
      arc.push([.398, 1.03, 0])
      wire(arc, .181, steel, 100)
      barrel(0, 1.058, 0, .679, .59, steel, 'y', .278)
      for (let i = 0; i < 10; i++) {
        barrel(0, .795 + i * .055, 0, .287, .025, zinc, 'y', .253)
      }
      break
    }
    case 'RA16':
      put(new THREE.TorusGeometry(.43, .204, 20, 64), steel, 0, 0, 0)
      turned([[.168, .384], [.371, .465], [.322, .561], [.243, .619], [.197, .772],
        [.196, .923], [0, .923]], 0, 0, 0)
      thread(0, 2.281, 0, .206, 2.79)
      break
    case 'RA17':
      eye(-1.253, 1)
      barrel(0, .312, 0, .154, 1.41)
      thread(0, 1.421, 0, .158, .883)
      break
    case 'RA19':
      for (const s of sides) eye(1.44 * s, -s)
      barrel(0, 0, 0, .154, 1.13)
      break
    case 'UA6': {
      const jaw = new THREE.Shape()
      jaw.moveTo(.351, -.753)
      jaw.lineTo(.351, .837)
      jaw.bezierCurveTo(.351, 1.394, 1.355, .929, 1.355, 1.517)
      jaw.quadraticCurveTo(1.355, 1.764, 1.192, 1.764)
      jaw.lineTo(.569, 1.764)
      jaw.lineTo(.569, 1.994)
      jaw.lineTo(1.209, 1.994)
      jaw.bezierCurveTo(1.731, 1.994, 1.792, 1.079, 1.265, 1.009)
      jaw.lineTo(.707, .941)
      jaw.quadraticCurveTo(.56, .935, .56, .804)
      jaw.lineTo(.56, -.753)
      jaw.closePath()
      plate(jaw, .681, 0)
      plate(jaw, .681, 0).rotation.y = PI
      thread(.19, 0, 0, .178, 2.242, 'x')
      for (const side of sides) {
        barrel(.599 * side, 0, 0, .343, .063, iron, 'x')
        hex(.784 * side, 0, 0, .326, .314, 'x')
      }
      hex(1.048, 0, 0, .307, .165, 'x', zinc)
      break
    }
    case 'TB6':
      box(0, 0, 0, 5.8, 1.063, .12, zinc)
      for (const s of sides) {
        box(0, s * .56, 0, 5.8, .104, .966, zinc)
        box(s * 2.332, .648, 0, .738, .08, .766, steel)
        for (const t of sides) {
          box(s * 2.332, 1.037, t * .234, .559, .747, .098, steel)
          barrel(s * 2.332, 1.046, t * .304, .158, .054, iron, 'z')
          hex(s * 2.332, 1.046, t * .382, .141, .102, 'z', bright)
        }
        barrel(s * 2.332, 1.046, 0, .101, .934, bright, 'z')
      }
      break
    case 'TB7':
      for (const s of sides) {
        box(0, 0, s * .20, 5.92, 1.04, .115, zinc)
        for (const t of sides) box(0, .526 * t, s * .506, 5.92, .106, .718, zinc)
        const x = s * 2.3
        for (const side of sides) {
          const batten = base(.955, 1.277, side > 0 ? .088 : .139, side > 0 ? .622 : -.645,
            [[0, 0, .114]], steel)
          batten.position.x = x
        }
      }
      break
    case 'ANCHOR':
      thread(0, 1.015, 0, .145, 1.64)
      hex(0, 1.407, 0, .276, .273)
      barrel(0, 1.23, 0, .339, .073, bright)
      barrel(0, -.688, 0, .143, 1.813)
      for (const y of [.172, -.316, -.665]) barrel(0, y, 0, .167, .062, zinc)
      turned([[0, -1.737], [.15, -1.737], [.193, -1.643], [.132, -1.113], [0, -1.113]], 0, 0, 0, zinc)
      for (let i = 0; i < 4; i++) {
        const a = i * PI / 2 + .086, b = (i + 1) * PI / 2 - .086
        const leaf = new THREE.Shape()
        leaf.absarc(0, 0, .238, a, b, false)
        leaf.absarc(0, 0, .271, b, a, true)
        leaf.closePath()
        const wedge = plate(leaf, .755, 0, steel, .003)
        const vertices = wedge.geometry.getAttribute('position')
        for (let j = 0; j < vertices.count; j++) {
          const taper = .8 - .53 * vertices.getZ(j)
          vertices.setXY(j, vertices.getX(j) * taper, vertices.getY(j) * taper)
        }
        wedge.geometry.computeVertexNormals()
        wedge.rotation.x = -PI / 2
        wedge.position.y = -1.053
      }
      barrel(0, -.682, 0, .187, .087, iron)
      break
    case 'PA11': overstrap(2.7, 1.617, .244, .889); break
    case 'PA13': overstrap(2.185, 2.714, .236, 1.034); break
    case 'PA15': overstrap(3.371, 3.202, .125, .62); break
    case 'PA17': overstrap(3.225, 3.479, .154, .807); break
    case 'PA20':
      base(3.512, 1.506, .16, -2.171, [[-1.461, 0, .097], [1.461, 0, .097]])
      saddleWeb(0, .863, -2.094, 1.082, .639)
      clamp(0, 1, 1.061)
      break
    case 'PA21': {
      const holes: Point[] = []
      for (const s of sides) for (const t of sides) holes.push([s * .571, t * .571, .098])
      base(1.541, 1.541, .108, -2.972, holes)
      barrel(0, -1.581, 0, .471, 2.712, zinc)
      barrel(0, -2.878, 0, .517, .077, iron)
      base(1.084, 1.084, .115, -.227)
      thread(0, .079, 0, .14, .67)
      hex(0, -.074, 0, .263, .153)
      hex(0, .283, 0, .234, .167)
      const cradle = new THREE.Shape()
      cradle.absarc(0, 1.113, .761, -PI + .195, -.195, false)
      cradle.absarc(0, 1.113, .843, -.195, -PI + .195, true)
      cradle.closePath()
      plate(cradle, 1.271, 0)
      break
    }
    case 'PA22': {
      const bend = new THREE.Shape()
      bend.moveTo(-1.391, -.996)
      bend.quadraticCurveTo(-1.003, -.996, -1.003, -.765)
      bend.lineTo(-1.003, 0)
      bend.absarc(0, 0, 1.003, PI, 0, true)
      bend.lineTo(1.003, -.765)
      bend.quadraticCurveTo(1.003, -.996, 1.391, -.996)
      bend.lineTo(1.391, -.806)
      bend.quadraticCurveTo(1.194, -.806, 1.194, -.68)
      bend.lineTo(1.194, 0)
      bend.absarc(0, 0, 1.194, 0, PI, false)
      bend.lineTo(-1.194, -.68)
      bend.quadraticCurveTo(-1.194, -.806, -1.391, -.806)
      bend.closePath()
      plate(bend, .718, 0, steel, .009)
      for (const s of sides) base(.596, .712, .205, -.901, [[0, 0, .117]], steel).position.x = s * 1.678
      break
    }
    case 'PBL':
    case 'PCL': {
      base(1.25, 3.107, .171, -2.158)
      box(0, -1.57, 0, .144, 1.011, 3.111, steel)
      for (const s of sides) box(s * .08, -2.06, 0, .079, .079, 3.079, zinc).rotation.z = PI / 4
      if (id === 'PCL') for (const s of sides) clamp(s * 1.376, 1, .372)
      break
    }
    case 'PTB': {
      // Fish-mouth cut at the top of the pipe post.
      base(2.401, 2.401, .197, -2.298)
      const pipe = barrel(0, -1.11, 0, .701, 2.22, steel, 'y', .613)
      const verts = pipe.geometry.getAttribute('position')
      for (let i = 0; i < verts.count; i++) {
        if (verts.getY(i) > 0) {
          const x = verts.getX(i)
          verts.setY(i, verts.getY(i) + 1.304 - Math.sqrt(1.304 ** 2 - x ** 2))
        }
      }
      pipe.geometry.computeVertexNormals()
      barrel(0, -2.16, 0, .749, .113, zinc)
      barrel(0, -2.073, .688, .089, .059, iron, 'z')
      barrel(0, -2.073, .717, .098, .036, zinc, 'z', .071)
      break
    }
    case 'LUG': {
      const tab = new THREE.Shape()
      tab.moveTo(-.447, -1.8)
      tab.lineTo(-.447, 1.86)
      tab.lineTo(.447, 1.86)
      tab.lineTo(.447, -.359)
      tab.quadraticCurveTo(-.048, -.928, -.365, -1.8)
      tab.closePath()
      for (const y of [1.357, .112]) hole(tab, 0, y, .115)
      plate(tab, .264, 0, steel, .018)
      break
    }
    case 'PCS': {
      const band = (r: number, angle: number, depth: number) => {
        const shape = new THREE.Shape()
        shape.absarc(0, 0, r, -PI / 2 - angle, -PI / 2 + angle, false)
        shape.absarc(0, 0, r + .092, -PI / 2 + angle, -PI / 2 - angle, true)
        shape.closePath()
        plate(shape, depth, 0, steel)
      }
      band(1.124, PI / 2, 2.813)
      band(1.664, .438, 2.813)
      for (const a of [-.374, 0, .374]) {
        box(1.441 * Math.sin(a), -1.441 * Math.cos(a), 0, .088, .496, 2.813, zinc).rotation.z = a
      }
      break
    }
    case 'PR1': case 'PR2': case 'PR3':
    case 'PR4': case 'PR5': case 'PR6':
      roller(Number(id.slice(-1)))
      break
    case 'PAL': {
      for (const s of sides) {
        const arc = new THREE.Shape()
        arc.absarc(0, 0, 1.483, .031, PI - .031, false)
        arc.absarc(0, 0, 1.564, PI - .031, .031, true)
        arc.closePath()
        plate(arc, 2.755, 0, zinc, .008).rotation.z = s > 0 ? 0 : PI
        box(s * .60, -1.889, 0, .105, 1.006, 2.755, zinc)
        box(s * .964, -2.409, 0, .835, .097, 2.755, zinc)
        for (const t of sides) {
          box(s * 1.914, t * .079, 0, .752, .104, 2.719, steel)
          thread(s * 1.982, 0, t * .796, .117, .82)
          for (const u of sides) hex(s * 1.982, u * .243, t * .796, .202, .206)
          box(s * .782, t * .782, .576, .092, .743, 3.205, steel).rotation.z = -s * t * PI / 4
        }
      }
      for (const s of sides) clamp(.576 + s * 1.312, .694, .309)
      break
    }
    case 'PS':
      for (const s of sides) {
        clamp(s * 1.489, 1, .452)
        saddleWeb(s * 1.489, .938, -2.08, 1.079, .116)
      }
      base(1.88, 3.049, .125, -2.08)
      box(0, -1.628, 0, .106, .826, 2.933, zinc)
      break
    default:
      return null
  }

  const centre = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3())
  for (const item of group.children) item.position.sub(centre)
  group.updateMatrixWorld(true)
  return group
}
