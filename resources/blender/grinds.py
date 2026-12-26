"""Render the four grind samples with blender -b -P resources/blender/grinds.py."""
import math
import random
from pathlib import Path

import bpy
from mathutils import Euler, Vector

assert bpy.app.background
bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 840, 300
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.quality = 96
output = Path(__file__).resolve().parents[2] / 'public/images/grinds'
output.mkdir(parents=True, exist_ok=True)


def aim(obj):
    obj.rotation_euler = (-obj.location).to_track_quat('-Z', 'Y').to_euler()


bpy.ops.object.camera_add(location=(0, -8, 2.3))
camera = scene.camera = bpy.context.object
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 4.95
aim(camera)
camera.location.z += 0.09
for loc, size, power in [((-3, -2, 4), 3, 560), ((4, 1, 2), 2, 310)]:
    bpy.ops.object.light_add(type='AREA', location=loc)
    light = bpy.context.object
    light.data.size = size
    light.data.energy = power
    aim(light)

palette = []
for i, value in enumerate([0.019, 0.031, 0.047, 0.061, 0.105, 0.17, 0.3]):
    mat = bpy.data.materials.new('Coffee ' + str(i))
    mat.use_nodes = True
    inputs = mat.node_tree.nodes.get('Principled BSDF').inputs
    inputs['Base Color'].default_value = (value, value * 0.34, value * 0.11, 1)
    inputs['Roughness'].default_value = 0.71
    inputs['Specular IOR Level'].default_value = 0.17
    palette.append(mat)

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1)
base = bpy.context.object
shape = [v.co.copy() for v in base.data.vertices]
faces = [tuple(face.vertices) for face in base.data.polygons]
bpy.data.objects.remove(base, do_unlink=True)

random.seed(30)
rand = random.random
for name, size in [('fine', 0.023), ('medium', 0.036), ('coarse', 0.054), ('extra-coarse', 0.079)]:
    vertices, polygons, colors = [], [], []
    for _ in range(round(23 / size**2)):
        angle = rand() * math.tau
        radius = 2 * math.sqrt(rand())
        if rand() < 0.017:
            radius += rand() * 0.34
        s = size * (0.54 + rand() * 0.82)
        x, y = radius * math.cos(angle), radius * math.sin(angle)
        height = max(0.0, (2 - radius) * (0.29 + 0.03 * math.sin(x * 5 + y)))
        center = Vector((x, y, s + height - min(height, rand() * s * 1.9)))
        rotation = Euler((rand() * 6, rand() * 6, rand() * 6)).to_matrix()
        start = len(vertices)
        for v in shape:
            vertices.append(center + rotation @ v * (s * (0.72 + rand() * 0.63)))
        polygons.extend(tuple(start + i for i in face) for face in faces)
        colors.extend([int(rand() ** 1.68 * 7)] * len(faces))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], polygons)
    for mat in palette:
        mesh.materials.append(mat)
    mesh.polygons.foreach_set('material_index', colors)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    scene.render.filepath = str(output / (name + '.webp'))
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
