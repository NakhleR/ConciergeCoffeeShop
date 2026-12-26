import * as T from 'three';
import { around, lip, rows, Cloth } from './cloth';

const columns = around + 1;
const anchor = new T.Vector3(-3.84, 0, -1.29);
const yaw = 0.681;
const offset = (r: number, c: number) => 3 * (r * around + (c % around));
const position = (out: T.Vector3, p: Float32Array, r: number, c: number) => out.fromArray(p, offset(r, c));

export function createSack(material: T.MeshStandardMaterial, lining: T.InstancedMesh) {
    const cloth = new Cloth();
    const geometry = new T.BufferGeometry();
    const uv: number[] = [],
        faces: number[] = [];
    const total = rows * columns;
    const vertices = new T.BufferAttribute(new Float32Array((total + 1) * 3), 3);
    vertices.setUsage(T.DynamicDrawUsage);
    for (let r = 0; r < rows; r++)
        for (let c = 0; c <= around; c++) {
            const i = r * columns + c;
            uv.push((c / around) * 3.7, 1 - (r / lip) * 2.04);
            if (c < around && r < rows - 1) faces.push(i, i + 1, i + columns, i + columns, i + 1, i + columns + 1);
            if (r === 0 && c < around) faces.push(total, i + 1, i);
        }
    uv.push(0, 1);
    geometry.setIndex(faces);
    geometry.setAttribute('position', vertices);
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const mesh = new T.Mesh(geometry, material);
    mesh.receiveShadow = mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.position.copy(anchor);
    mesh.rotation.y = yaw;
    mesh.add(lining);
    const v = new T.Vector3();
    const right = new T.Vector3(),
        up = new T.Vector3(),
        front = new T.Vector3();
    const mouth = new T.Vector3(),
        base = new T.Vector3(),
        orientation = new T.Matrix4();
    function update(seconds: number) {
        const p = cloth.advance(seconds);
        for (let r = 0; r < rows; r++)
            for (let c = 0; c <= around; c++) {
                const j = offset(r, c);
                vertices.setXYZ(r * columns + c, p[j], p[j + 1], p[j + 2]);
            }
        const center = (row: number, out: T.Vector3) => {
            out.set(0, 0, 0);
            for (let c = 0; c < around; c++) out.add(position(v, p, row, c));
            return out.multiplyScalar(1 / around);
        };
        center(0, base);
        vertices.setXYZ(total, base.x, base.y, base.z);
        vertices.needsUpdate = true;
        geometry.computeVertexNormals();
        center(lip, mouth);
        center(lip - 4, lining.position);
        up.subVectors(mouth, lining.position).normalize();
        position(right, p, lip, 0).sub(mouth).normalize();
        front.crossVectors(right, up).normalize();
        right.crossVectors(up, front).normalize();
        orientation.makeBasis(right, up, front);
        lining.quaternion.setFromRotationMatrix(orientation);
        const empty = T.MathUtils.smoothstep(seconds, 1.32, 1.85);
        lining.scale.z = 1 - empty * 0.29;
        lining.position.addScaledVector(front, empty * 0.063);
        mouth.applyQuaternion(mesh.quaternion).add(anchor);
        base.applyQuaternion(mesh.quaternion).add(anchor);
        return { mouth, base };
    }
    return { mesh, update };
}
