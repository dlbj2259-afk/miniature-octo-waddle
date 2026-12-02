// ===== Custom 3" FPV Quad Frame =====
// Edit the numbers below, then in OpenSCAD press F6 and "Export as STL".
// Print with PART = "bottom" and again with PART = "top".

PART = "bottom";          // "bottom", "top", or "preview"

// --- Size ---
wheelbase      = 140;     // motor-to-motor diagonal in mm (3" props = 130-145)
arm_width      = 12;      // wider = stronger, heavier
arm_thick      = 5;       // bottom plate / arm thickness
top_thick      = 3;       // top plate thickness

// --- Electronics ---
stack_spacing  = 20;      // flight controller hole spacing (20 = 20x20 stack)
stack_hole     = 3.4;     // M3 clearance (use M2 grommets if your FC needs it)
motor_holes    = [9, 12]; // motor bolt patterns supported (1404 = 9mm, 1505 = 12mm)
motor_hole_d   = 2.2;     // M2 screws
motor_shaft_d  = 5.5;     // clearance for motor shaft/C-clip

// --- Body ---
body_len       = 56;      // center body length
body_wid       = 36;      // center body width
standoff_sp    = [42, 28];// standoff hole spacing (length, width), M3
strap_slot     = [20, 3]; // battery strap slot size

$fn = 48;
arm_len = wheelbase / 2;

module rounded_rect(l, w, r) {
    offset(r) square([l - 2*r, w - 2*r], center = true);
}

module arm2d(angle) {
    rotate(angle) hull() {
        circle(d = arm_width);
        translate([arm_len, 0]) circle(d = max(arm_width, 24));  // motor pad
    }
}

module motor_holes2d(angle) {
    rotate(angle) translate([arm_len, 0]) {
        circle(d = motor_shaft_d);
        for (p = motor_holes, a = [45:90:315])
            rotate(a) translate([p / sqrt(2), 0])  // square pattern p x p
                circle(d = motor_hole_d);
    }
}

module standoffs2d() {
    for (x = [-1, 1], y = [-1, 1])
        translate([x * standoff_sp[0]/2, y * standoff_sp[1]/2]) circle(d = 3.4);
}

module stack2d() {
    for (x = [-1, 1], y = [-1, 1])
        translate([x * stack_spacing/2, y * stack_spacing/2]) circle(d = stack_hole);
}

module bottom() {
    linear_extrude(arm_thick) difference() {
        union() {
            rounded_rect(body_len, body_wid, 5);
            for (a = [45, 135, 225, 315]) arm2d(a);
        }
        for (a = [45, 135, 225, 315]) motor_holes2d(a);
        stack2d();
        standoffs2d();
        // weight-saving + wire pass-through
        for (y = [-1, 1]) translate([0, y * 12]) rounded_rect(14, 5, 2);
    }
}

module top() {
    linear_extrude(top_thick) difference() {
        rounded_rect(body_len, body_wid, 5);
        standoffs2d();
        stack2d();
        for (x = [-1, 1]) translate([x * 12, 0]) square([strap_slot[1], strap_slot[0]], center = true);
    }
}

if (PART == "bottom") bottom();
else if (PART == "top") top();
else {
    color("orange") bottom();
    color("gray") translate([0, 0, arm_thick + 20]) top();   // 20mm standoffs
    for (a = [45, 135, 225, 315]) rotate(a) translate([arm_len, 0, arm_thick])
        color("silver") cylinder(d = 18, h = 16);              // motor stand-ins
}
