"""Run in a fresh background Blender session. See README for the command."""
import json
from pathlib import Path

import bpy
from mathutils import Matrix

assert bpy.app.background
source = Path(bpy.data.filepath).resolve()
output = source.parents[2] / 'public' / 'images' / 'hero'
scene = bpy.context.scene
basis = Matrix.Rotation(-1.57079632679, 4, 'X')


def collection(prefix):
    return next(c for c in bpy.data.collections if c.name.startswith(prefix))


def vector(v):
    return [round(x, 5) for x in v]


def pose(matrix):
    position, rotation, scale = matrix.decompose()
    return [*vector(position), *vector(rotation), *vector(scale)]


def track():
    cameras = []
    for frame in range(43, 153):
        scene.frame_set(frame)
        camera = scene.camera
        cameras.append([*pose(basis @ camera.matrix_world)[:7], round(camera.data.lens, 4)])
    return dict(camera=cameras)


tracks = {}
for name in ['Portrait', 'Concierge']:
    bpy.ops.wm.open_mainfile(filepath=str(source.with_name(name + '.blend')))
    scene = bpy.context.scene
    tracks[name] = track()

scene.frame_set(43)
(output / 'motion.json').write_text(json.dumps(tracks, separators=(',', ':')))

# Keep a smooth cup and conforming stamp in the macro shot even on a low-detail working mesh.
cup = scene.objects['Demitasse']
if not any(mod.type == 'SUBSURF' for mod in cup.modifiers):
    cup.modifiers.new('Glazed rim', 'SUBSURF').levels = 1

# Bake the modifiers, keep the moving parts separate and batch the rest by finish.
bpy.ops.object.select_all(action='DESELECT')
groups = {}
for prefix in ['01', '02', '03', '09']:
    for obj in collection(prefix).objects:
        if obj.type not in {'MESH', 'CURVE', 'FONT'} or obj.name.startswith('Bar front'):
            continue
        material = obj.active_material.name
        group = material
        if material in ['Espresso', 'Crema'] or obj.name in ['Reflector', 'Demitasse', 'Saucer', 'Porcelain handle', 'Porcelain stamp']:
            group = obj.name
        if obj.name.startswith('Concierge /'):
            group = 'Wordmark'
        if obj.type in {'CURVE', 'FONT'}:
            obj.data.resolution_u = 6
            obj.data.bevel_resolution = 3
        groups.setdefault(group, []).append(obj)

export = []
for label, items in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in items:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = items[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    if len(items) > 1:
        bpy.ops.object.join()
    combined = bpy.context.object
    if label not in ['Ristretto', 'Ristretto.001', 'Last drop', 'Last drop.001', 'Rising crema']:
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    else:
        combined.animation_data_clear()
        combined.scale = (1, 1, 1)
    combined.data.materials.clear()
    combined.name = 'bar_' + label.replace(' ', '_').replace('.', '_')
    if not combined.data.uv_layers:
        uv = combined.data.uv_layers.new()
        for i, loop in enumerate(combined.data.loops):
            p = combined.data.vertices[loop.vertex_index].co
            uv.data[i].uv = ((p.x + p.y) * 2.5, (p.z + p.y * .35) * 2.5)
    export.append(combined)
    print(combined.name, len(combined.data.polygons))

bpy.ops.object.select_all(action='DESELECT')
for obj in export:
    obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=str(output / 'concierge.glb'), export_format='GLB', use_selection=True,
    export_meshopt_compression_enable=True, export_animations=False, export_cameras=False, export_lights=False, export_materials='NONE'
)
