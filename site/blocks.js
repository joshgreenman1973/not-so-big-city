// The color-block view from a distance: each city block as a few solid shapes, one for each kind of use. bake/blocks.py joins the buildings.
import * as THREE from './vendor/three.module.min.js';
import { blockVS, blockFS } from './shaders.js';
export function blockView({ U, scene: into, poke, work }) {
  const me = { ready: false, on: false, list: [] }, m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: blockVS(false), fragmentShader: blockFS }), w = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: blockVS(true), fragmentShader: blockFS, side: THREE.DoubleSide });
  const quad = new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2), qi = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1); let asked = false;
  async function load() {
    const [t, groups] = await Promise.all([
      new THREE.TextureLoader().loadAsync('uses.png'),
      work({ t: 'blocks', url: 'blocks.bin' })
    ]);
    t.colorSpace = THREE.NoColorSpace;
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    const list = [];
    for (const {pos,tag,edge,wall,idx,bounds} of groups) {
      const [x0,y0,x1,y1,top,bottom=-100] = bounds;
      const box = new THREE.Box3(new THREE.Vector3(x0-1,y0-1,bottom-1),new THREE.Vector3(x1+1,y1+1,top+1));
      const sphere = new THREE.Sphere(new THREE.Vector3((x0+x1)/2,(y0+y1)/2,top/2), Math.hypot(x1-x0,y1-y0,top)/2+10);
      const roof = new THREE.BufferGeometry(), sides = new THREE.InstancedBufferGeometry();
      roof.setAttribute('position', new THREE.BufferAttribute(pos,3));
      roof.setAttribute('aT', new THREE.BufferAttribute(tag,2));
      roof.setIndex(new THREE.BufferAttribute(idx,1));
      roof.boundingBox = sides.boundingBox = box;
      roof.boundingSphere = sphere;
      sides.setAttribute('position',quad);
      sides.setIndex(qi);
      sides.setAttribute('aE',new THREE.InstancedBufferAttribute(edge,4));
      sides.setAttribute('aF',new THREE.InstancedBufferAttribute(wall,4));
      sides.instanceCount = edge.length/4;
      sides.boundingSphere = sphere;
      list.push(new THREE.Mesh(roof,m),new THREE.Mesh(sides,w));
    }
    me.list = list;
    for (const x of me.list) { x.visible = false; into.add(x); } U.uUse.value = t; me.ready = true; poke();
  }
  // shown only in the color picture. Taps still reach the buildings underneath
  me.set = on => { me.on = on; if (on && !asked) { asked = true; load().catch(() => setTimeout(() => { asked = false; if (me.on) poke(); }, 20000)); } U.uBk.value = on && me.ready ? 1 : 0; };
  me.show = (on, view) => {
    const show = on && U.uBk.value > .5;
    // Roof and walls use the same bounds. Test both together, before submitting either.
    for(let i=0;i<me.list.length;i+=2) {
      const roof=me.list[i], sides=me.list[i+1];
      roof.visible=sides.visible=show && (!view || view.intersectsBox(roof.geometry.boundingBox));
    }
  };
  return me;
}
