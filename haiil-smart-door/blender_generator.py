import bpy
import os
import math

# ============================================================
# HAIIL Smart Door — Ultimate 3D Enclosure
# - Full Blueprint Implementation (Cutouts matching engineering drawing)
# - Non-Destructive Workflow (Cutters safely hidden in a collection)
# ============================================================

# --- COMPLETE CLEANUP ---
for obj in bpy.context.scene.objects:
    bpy.data.objects.remove(obj, do_unlink=True)
for c in bpy.data.collections:
    bpy.data.collections.remove(c)
for block in bpy.data.meshes:
    if block.users == 0: bpy.data.meshes.remove(block)
for block in bpy.data.materials:
    if block.users == 0: bpy.data.materials.remove(block)

# --- SETUP COLLECTIONS ---
main_coll = bpy.context.scene.collection
cutters_coll = bpy.data.collections.new("HAIIL_Cutters")
bpy.context.scene.collection.children.link(cutters_coll)
cutters_coll.hide_viewport = True
cutters_coll.hide_render = True

def add_cutter(name, size, loc, scale=(1,1,1)):
    bpy.ops.mesh.primitive_cube_add(size=size, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    obj.display_type = 'WIRE'
    main_coll.objects.unlink(obj)
    cutters_coll.objects.link(obj)
    return obj

def add_cyl_cutter(name, radius, depth, loc, rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(rotation=True)
    obj.display_type = 'WIRE'
    main_coll.objects.unlink(obj)
    cutters_coll.objects.link(obj)
    return obj

# --- MATERIAL ---
mat_black = bpy.data.materials.new(name="HAIIL_Black")
mat_black.use_nodes = True
bsdf = mat_black.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.02, 0.02, 0.02, 1)
bsdf.inputs["Roughness"].default_value = 0.3
mat_black.diffuse_color = (0.1, 0.1, 0.1, 1)

# --- 1. MAIN ENCLOSURE ---
W, H, D, T = 85.0, 120.0, 45.0, 2.0

bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, D/2))
box = bpy.context.active_object
box.name = "HAIIL_Enclosure"
box.scale = (W, H, D)
bpy.ops.object.transform_apply(scale=True)
box.data.materials.append(mat_black)

bevel = box.modifiers.new("Chamfer", 'BEVEL')
bevel.width = 2.0
bevel.segments = 2
bevel.limit_method = 'ANGLE'

# --- 2. HOLLOW CORE ---
hollow = add_cutter("C_Hollow", 1, (0, 0, (D-T)/2 - 1), (W-T*2, H-T*2, D-T+2))
mod = box.modifiers.new("Hollow", 'BOOLEAN')
mod.object = hollow

# --- 3. BLUEPRINT CUTOUTS ---
# User requested a solid box to drill manually. No cutouts added.

# --- 4. SCREW POSTS & HOLES ---
sx = W/2 - 2.0 - T
sy = H/2 - 2.0 - T
corners = [(sx, sy), (-sx, sy), (sx, -sy), (-sx, -sy)]

post_depth = D - (T * 2)
post_z = T + (post_depth / 2)

for i, (x, y) in enumerate(corners):
    # Post starts at Z=T (leaving 3mm room at the bottom for the inset lid to fit flush!)
    bpy.ops.mesh.primitive_cylinder_add(radius=4, depth=post_depth, location=(x, y, post_z))
    post = bpy.context.active_object
    post.name = f"ScrewPost_{i}"
    post.data.materials.append(mat_black)
    post.parent = box
    
    # Hole through everything
    c_hole = add_cyl_cutter(f"C_Hole_{i}", 1.5, D+10, (x, y, D/2))
    
    m_post = post.modifiers.new("Hole", 'BOOLEAN')
    m_post.object = c_hole

# --- 5. BACKPLATE (Inset Lid Design) ---
# Scaled to fit perfectly INSIDE the walls of the box (with a tiny 0.4mm clearance tolerance)
TOL = 0.4
lid_W = W - (T * 2) - TOL
lid_H = H - (T * 2) - TOL

bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -20))
backplate = bpy.context.active_object
backplate.name = "HAIIL_Backplate"
backplate.scale = (lid_W, lid_H, T)
bpy.ops.object.transform_apply(scale=True)
backplate.data.materials.append(mat_black)
# No outer chamfer needed: the flat edges sit perfectly flush against the inner walls.

for i, (x, y) in enumerate(corners):
    c_hole = cutters_coll.objects[f"C_Hole_{i}"]
    m_bp = backplate.modifiers.new(f"Hole_{i}", 'BOOLEAN')
    m_bp.object = c_hole

# --- 6. LOGO ---
logo_path = r"c:\Tahir\haiil-all\haiil-landing\logo.png"
if os.path.exists(logo_path):
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, H/2 - 15, D + 0.1))
    logo = bpy.context.active_object
    logo.name = "HAIIL_Logo"
    logo.parent = box
    
    mat_logo = bpy.data.materials.new(name="HAIIL_LogoMat")
    mat_logo.use_nodes = True
    mat_logo.blend_method = 'BLEND'
    
    nodes = mat_logo.node_tree.nodes
    links = mat_logo.node_tree.links
    bsdf = nodes["Principled BSDF"]
    
    tex_node = nodes.new('ShaderNodeTexImage')
    tex_node.image = bpy.data.images.load(logo_path)
    
    links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(tex_node.outputs["Alpha"], bsdf.inputs["Alpha"])
    
    logo.data.materials.append(mat_logo)

# --- 7. TEXT (Flat White Graphic) ---
mat_white = bpy.data.materials.new(name="HAIIL_White")
mat_white.use_nodes = True
mat_white.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (1, 1, 1, 1)

# Place it 0.1mm above the surface so it doesn't flicker with the black box
bpy.ops.object.text_add(location=(0, H/2 - 32, D + 0.1))
txt = bpy.context.active_object
txt.name = "HAIIL_Text"
txt.data.body = "HAIIL"
txt.data.align_x = 'CENTER'
txt.data.extrude = 0.0  # Flat, just like the logo graphic
txt.scale = (7, 7, 7)  # Increased scale slightly for a bolder, cooler look
bpy.ops.object.convert(target='MESH')
txt.data.materials.append(mat_white)
txt.parent = box

# --- FINAL SETUP ---
# Parent all cutters to the box so they move and rotate with it
for obj in cutters_coll.objects:
    obj.parent = box
    obj.matrix_parent_inverse = box.matrix_world.inverted()

Z_OFFSET = 100.0
box.location.z += Z_OFFSET
backplate.location.z += Z_OFFSET

for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        for space in area.spaces:
            if space.type == 'VIEW_3D':
                space.shading.type = 'MATERIAL'

bpy.ops.object.select_all(action='DESELECT')
box.select_set(True)
bpy.context.view_layer.objects.active = box

print("HAIIL Box (Lifted) Generated Successfully!")
