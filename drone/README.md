# Custom 3" FPV Quad

![preview](preview.png)

## Print these
| File | Qty | Settings |
|---|---|---|
| `frame_bottom.stl` | 1 | PETG or CF-nylon, 0.2mm layers, 5 walls, 50% gyroid infill, print flat |
| `frame_top.stl` | 1 | Same |

Print a spare bottom plate, because arms break in crashes.

## Specs
- 140mm wheelbase, for 3" props
- 20x20 flight-controller stack mount (M3)
- Motor holes fit both 9x9 (1404) and 12x12 (1505) M2 patterns
- 5mm arms, 3mm top plate, 20mm standoffs

## Hardware to buy
- 4x M3 x 20mm aluminum standoffs, and 8x M3 x 6mm screws
- M3 x 30mm screws, nylon nuts and rubber grommets for the stack
- 16x M2 x 6mm motor screws. **They must not touch the motor windings.**
- A battery strap (15–20mm wide)
- The electronics from the parts list: SpeedyBee F405 Mini stack, 4x 1404 motors (4S), an ELRS receiver, 3" props, and 4S 650–850mAh LiPo batteries

## Assembly
1. Screw the motors to the arm ends with the wires pointing toward the center.
2. Mount the ESC, then the flight controller, on the center holes with grommets. The arrow on the flight controller points forward.
3. Solder the motor wires, the battery lead, and the receiver.
4. Add the standoffs and the top plate, then strap the battery on top.
5. Use a smoke stopper for the first power-up. Set up in Betaflight Configurator. **Props go on last.**

## Customize
Open `frame.scad` in the free [OpenSCAD](https://openscad.org) app. Change the numbers at the top, such as `wheelbase` or `arm_width`. Press F6, then export to STL.
