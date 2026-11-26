"""Abrir el GLB v0.6 y guardarlo como archivo Blender con textos editables.
Ejecutar en Blender 5.x: Scripting > Open > Run Script.
No modifica el archivo editado.blend original.
"""
import bpy
from pathlib import Path
import math
import re
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
GLB = ROOT / 'public' / 'models' / 'fachada_prototipo.glb'
if not GLB.exists():
    # Permite ejecutar desde la raíz o desde la carpeta de modelado
    GLB = ROOT / 'fachada_prototipo.glb'
if not GLB.exists():
    raise FileNotFoundError(f'No se encontró el archivo GLB: {GLB}')

# Abrir una escena nueva: no se superpone con la versión anterior.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(GLB))
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.context.scene.unit_settings.scale_length = 1

label_col = bpy.data.collections.new('ROTULOS_EDITABLES (Tab para cambiar)')
bpy.context.scene.collection.children.link(label_col)

def make_text(name, body, pos, size=0.35, rot=(math.pi/2,0,0)):
    crv = bpy.data.curves.new(name=name, type='FONT')
    crv.body = body
    crv.align_x='CENTER'
    crv.size=size
    crv.extrude=0.003
    obj = bpy.data.objects.new(name, crv)
    label_col.objects.link(obj)
    obj.location = pos
    obj.rotation_euler=rot
    return obj

# Sustituir las etiquetas de malla del GLB por textos nativos de Blender.
# Al editarlas después NO es necesario usar scripts: selecciona el texto y pulsa Tab.
labels = 0
for o in list(bpy.data.objects):
    match = re.match(r'^TXT_MESH_AULA_(\d+)_',o.name)
    if match:
        pos = o.matrix_world.translation.copy()
        pos.y -= .04
        make_text(f'ROTULO_AULA_{match.group(1)}_EDITABLE', f'AULA {match.group(1)}', pos, .37)
        o.hide_set(True);o.hide_render=True
        labels += 1
    elif o.name.startswith('TXT_MESH_BIBLIOTECA_'):
        pos = o.matrix_world.translation.copy()
        pos.y -= .05
        make_text('ROTULO_BIBLIOTECA_EDITABLE','BIBLIOTECA',pos,.53)
        o.hide_set(True);o.hide_render=True
        labels += 1

# Dos baños del último nivel, en el extremo que conecta con las gradas.
make_text('ROTULO_BANO_1_EDITABLE','BAÑO 1',(16.6,6.34,14.57),.32)
make_text('ROTULO_BANO_2_EDITABLE','BAÑO 2',(23.9,6.34,14.57),.32)

# Textos de orientación sobre el modelo, fáciles de reemplazar o borrar.
make_text('ROTULO_CAFETIN_EDITABLE','CAFETÍN',(-47.0,-59.5,4.25),.78)

# Configurar vista inicial desde arriba en modo Material Preview, cuando esté disponible.
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.clip_end=3000
            try:
                space.shading.type='MATERIAL'
                space.region_3d.view_location=(0,-36,5)
                space.region_3d.view_distance=230
            except Exception: pass

output = ROOT / 'UNIVO_ZONA_A_v06_EDITABLE.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(output))
print(f'Blender guardado: {output} | Rótulos convertidos a FONT: {labels}')
