import bpy
import math

# ============================================================
# HAIIL Smart Door — Phone Cradle Plate (Clean Design)
# - Attachable to existing camera box
# - Clear inner component visualization
# - 30-degree incline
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

inner_coll = bpy.data.collections.new("HAIIL_InnerParts")
bpy.context.scene.collection.children.link(inner_coll)

# =====================
# MATERIALS
# =====================
# Matte Black (Enclosure)
mat_body = bpy.data.materials.new(name="Body_MatteBlack")
mat_body.use_nodes = True
n = mat_body.node_tree.nodes["Principled BSDF"]
n.inputs["Base Color"].default_value = (0.03, 0.03, 0.03, 1)
n.inputs["Roughness"].default_value = 0.35
mat_body.diffuse_color = (0.03, 0.03, 0.03, 1)

# Copper (Switch Plates)
mat_copper = bpy.data.materials.new(name="Copper")
mat_copper.use_nodes = True
n = mat_copper.node_tree.nodes["Principled BSDF"]
n.inputs["Base Color"].default_value = (0.85, 0.45, 0.12, 1)
n.inputs["Metallic"].default_value = 1.0
n.inputs["Roughness"].default_value = 0.15
mat_copper.diffuse_color = (0.85, 0.45, 0.12, 1)

# Wire (Red and Black)
mat_wire_red = bpy.data.materials.new(name="Wire_Red")
mat_wire_red.use_nodes = True
mat_wire_red.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.8, 0.05, 0.05, 1)
mat_wire_red.diffuse_color = (0.8, 0.05, 0.05, 1)

mat_wire_black = bpy.data.materials.new(name="Wire_Black")
mat_wire_black.use_nodes = True
mat_wire_black.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.02, 0.02, 0.02, 1)
mat_wire_black.diffuse_color = (0.02, 0.02, 0.02, 1)

# Clear Glass (Window)
mat_glass = bpy.data.materials.new(name="Glass_Clear")
mat_glass.use_nodes = True
n = mat_glass.node_tree.nodes["Principled BSDF"]
n.inputs["Base Color"].default_value = (0.85, 0.9, 0.95, 1)
n.inputs["Alpha"].default_value = 0.15
n.inputs["Roughness"].default_value = 0.05
mat_glass.diffuse_color = (0.85, 0.9, 0.95, 0.15)

# ESP32 Board (Green PCB)
mat_pcb = bpy.data.materials.new(name="PCB_Green")
mat_pcb.use_nodes = True
n = mat_pcb.node_tree.nodes["Principled BSDF"]
n.inputs["Base Color"].default_value = (0.05, 0.35, 0.08, 1)
n.inputs["Roughness"].default_value = 0.6
mat_pcb.diffuse_color = (0.05, 0.35, 0.08, 1)

# Camera Lens (Dark)
mat_lens = bpy.data.materials.new(name="Camera_Lens")
mat_lens.use_nodes = True
n = mat_lens.node_tree.nodes["Principled BSDF"]
n.inputs["Base Color"].default_value = (0.01, 0.01, 0.02, 1)
n.inputs["Roughness"].default_value = 0.05
n.inputs["Metallic"].default_value = 0.5
mat_lens.diffuse_color = (0.01, 0.01, 0.02, 1)

# Phone (Ghost outline)
mat_phone = bpy.data.materials.new(name="Phone_Ghost")
mat_phone.use_nodes = True
n = mat_phone.node_tree.nodes["Principled BSDF"]
n.inputs["Base Color"].default_value = (0.3, 0.5, 0.9, 1)
n.inputs["Alpha"].default_value = 0.25
n.inputs["Roughness"].default_value = 0.1
mat_phone.diffuse_color = (0.3, 0.5, 0.9, 0.25)

# =====================
# DIMENSIONS
# =====================
W = 90.0     # Width (mm)
H = 140.0    # Height (mm)
T = 6.0      # Thickness (mm)
LIP_D = 18.0 # Lip depth (sticks out)
LIP_H = 12.0 # Lip height
WIN_W = 62.0 # Window width
WIN_H = 90.0 # Window height

# =====================
# 1. MAIN PLATE
# =====================
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, T/2))
plate = bpy.context.active_object
plate.name = "Cradle_Plate"
plate.scale = (W, H, T)
bpy.ops.object.transform_apply(scale=True)
plate.data.materials.append(mat_body)

# Smooth beveled edges
bev = plate.modifiers.new("Chamfer", 'BEVEL')
bev.width = 1.5
bev.segments = 3
bev.limit_method = 'ANGLE'

# =====================
# 2. CAMERA WINDOW (CUT)
# =====================
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 8, T/2))
win_cut = bpy.context.active_object
win_cut.name = "C_Window"
win_cut.scale = (WIN_W, WIN_H, T + 10)
bpy.ops.object.transform_apply(scale=True)
win_cut.display_type = 'WIRE'
main_coll.objects.unlink(win_cut)
cutters_coll.objects.link(win_cut)

mod = plate.modifiers.new("CutWindow", 'BOOLEAN')
mod.operation = 'DIFFERENCE'
mod.object = win_cut

# =====================
# 3. GLASS PANE (Visual only, sits in the window)
# =====================
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 8, T/2))
glass = bpy.context.active_object
glass.name = "Glass_Pane"
glass.scale = (WIN_W - 1, WIN_H - 1, 1.5)
bpy.ops.object.transform_apply(scale=True)
glass.data.materials.append(mat_glass)
glass.parent = plate

# =====================
# 4. MICROSWITCH POCKET (CUT INTO BOTTOM EDGE)
# =====================
# Pocket dimensions: 14x7x7mm
# Placed at the very bottom edge of the plate, centered on X.
p_w = 14.0
p_h = 7.0
p_d = 7.0

# Location is bottom edge (Y = -H/2)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -H/2 + p_h/2, T/2))
pocket = bpy.context.active_object
pocket.name = "C_SwitchPocket"
pocket.scale = (p_w, p_h, p_d + 2) # Slightly deeper to ensure clean cut
bpy.ops.object.transform_apply(scale=True)
pocket.display_type = 'WIRE'
main_coll.objects.unlink(pocket)
cutters_coll.objects.link(pocket)

mod_p = plate.modifiers.new("PocketHole", 'BOOLEAN')
mod_p.operation = 'DIFFERENCE'
mod_p.object = pocket

# =====================
# 5. MICROSWITCH LEVER SLOT
# =====================
# A thin slot extending up from the pocket for the lever arm to protrude
s_w = 3.0
s_h = 10.0
s_d = T + 2

bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -H/2 + p_h + s_h/2 - 2, T/2))
slot = bpy.context.active_object
slot.name = "C_LeverSlot"
slot.scale = (p_w, s_h, s_d)
bpy.ops.object.transform_apply(scale=True)
slot.display_type = 'WIRE'
main_coll.objects.unlink(slot)
cutters_coll.objects.link(slot)

mod_slot = plate.modifiers.new("SlotHole", 'BOOLEAN')
mod_slot.operation = 'DIFFERENCE'
mod_slot.object = slot
# =====================
# 6. SCREW HOLES
# =====================
sx = W/2 - 6
sy = H/2 - 6
corners = [(sx, sy), (-sx, sy), (sx, -sy), (-sx, -sy)]
for i, (x, y) in enumerate(corners):
    bpy.ops.mesh.primitive_cylinder_add(radius=1.5, depth=T+10, location=(x, y, T/2))
    h = bpy.context.active_object
    h.name = f"C_Screw_{i}"
    h.display_type = 'WIRE'
    main_coll.objects.unlink(h)
    cutters_coll.objects.link(h)
    mod_s = plate.modifiers.new(f"Screw{i}", 'BOOLEAN')
    mod_s.operation = 'DIFFERENCE'
    mod_s.object = h

# =====================
# 7. INNER COMPONENTS (Microswitch Visualization)
# =====================

# --- Microswitch Body ---
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -H/2 + p_h/2, T/2))
switch = bpy.context.active_object
switch.name = "Microswitch"
switch.scale = (12.8, 6.5, 5.8)
bpy.ops.object.transform_apply(scale=True)
switch.data.materials.append(mat_body)
main_coll.objects.unlink(switch)
inner_coll.objects.link(switch)
switch.parent = plate

# --- Microswitch Lever (Silver arm) ---
mat_silver = bpy.data.materials.new(name="Lever_Silver")
mat_silver.use_nodes = True
mat_silver.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 1.0
mat_silver.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.2

bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -H/2 + p_h + 1, T/2))
lever = bpy.context.active_object
lever.name = "Switch_Lever"
lever.scale = (12.8, 4, 0.5)
bpy.ops.object.transform_apply(scale=True)
lever.data.materials.append(mat_silver)
main_coll.objects.unlink(lever)
inner_coll.objects.link(lever)
lever.parent = plate

# --- Switch Wires (To IO14 and GND) ---
bpy.ops.mesh.primitive_cylinder_add(radius=0.4, depth=30, location=(3, -H/2 - 10, T/2), rotation=(math.radians(90), 0, 0))
w1 = bpy.context.active_object
w1.name = "Wire_IO14"
w1.data.materials.append(mat_wire_red)
main_coll.objects.unlink(w1)
inner_coll.objects.link(w1)
w1.parent = plate

bpy.ops.mesh.primitive_cylinder_add(radius=0.4, depth=30, location=(-3, -H/2 - 10, T/2), rotation=(math.radians(90), 0, 0))
w2 = bpy.context.active_object
w2.name = "Wire_GND"
w2.data.materials.append(mat_wire_black)
main_coll.objects.unlink(w2)
inner_coll.objects.link(w2)
w2.parent = plate

# --- ESP32-CAM Board (Behind the glass) ---
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 20, -8))
esp = bpy.context.active_object
esp.name = "ESP32_CAM"
esp.scale = (27, 40, 1.5)
bpy.ops.object.transform_apply(scale=True)
esp.data.materials.append(mat_pcb)
main_coll.objects.unlink(esp)
inner_coll.objects.link(esp)
esp.parent = plate

# --- Camera Lens (On the ESP32) ---
bpy.ops.mesh.primitive_cylinder_add(radius=4, depth=5, location=(0, 30, -5), rotation=(math.radians(90), 0, 0))
lens = bpy.context.active_object
lens.name = "Camera_Lens"
lens.data.materials.append(mat_lens)
main_coll.objects.unlink(lens)
inner_coll.objects.link(lens)
lens.parent = plate

# =====================
# 8. GHOST PHONE (Shows placement)
# =====================
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 5, T + 5))
phone = bpy.context.active_object
phone.name = "Phone_Ghost"
phone.scale = (38, 80, 4)
bpy.ops.object.transform_apply(scale=True)
phone.data.materials.append(mat_phone)
phone.parent = plate

# =====================
# 9. LABELS (Text annotations)
# =====================
mat_label = bpy.data.materials.new(name="Label_White")
mat_label.use_nodes = True
mat_label.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (1, 1, 1, 1)

labels = [
    ("ESP32-CAM", (0, -5, -12), 3.5),
    ("CAMERA", (0, 30, -10), 2.5),
    ("MICROSWITCH", (0, -H/2 - 5, T/2 + 5), 2.0),
]
for text, loc, size in labels:
    bpy.ops.object.text_add(location=loc)
    t = bpy.context.active_object
    t.name = f"Label_{text}"
    t.data.body = text
    t.data.align_x = 'CENTER'
    t.data.size = size
    t.data.extrude = 0.3
    bpy.ops.object.convert(target='MESH')
    t.data.materials.append(mat_label)
    main_coll.objects.unlink(t)
    inner_coll.objects.link(t)
    t.parent = plate

# =====================
# 10. APPLY 30-DEGREE INCLINE
# =====================
plate.location = (0, 0, 60)
plate.rotation_euler = (math.radians(-30), 0, 0)

# Parent cutters
for obj in cutters_coll.objects:
    obj.parent = plate
    obj.matrix_parent_inverse = plate.matrix_world.inverted()

# =====================
# VIEWPORT SETUP
# =====================
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        for space in area.spaces:
            if space.type == 'VIEW_3D':
                space.shading.type = 'MATERIAL'

bpy.ops.object.select_all(action='DESELECT')
plate.select_set(True)
bpy.context.view_layer.objects.active = plate

print("HAIIL Phone Cradle Plate (Clean Design) generated successfully!")
