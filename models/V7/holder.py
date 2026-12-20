import cadquery as c
from pathlib import Path
out=Path(__file__).resolve().parent
gap=11.55
half=24.15
def block(x,X,y,Y,z,Z,r=0):
 a=c.Workplane('XY').box(X-x,Y-y,Z-z).translate(((X+x)/2,(Y+y)/2,(Z+z)/2))
 return a.edges('|Z').fillet(r) if r else a
tray=block(-27,27,-14,14,0,3,8)
hole=block(-19,19,-8,8,-5,5,4)
tray=tray.cut(hole).union(block(-11,11,-14,-11.8,3,3+gap+2))
# Bottom stop with chamfered return
tray=tray.union(c.Workplane('YZ').polyline([(-11.8,3+gap-1.3),(-10.5,3+gap),(-10.5,5+gap),(-11.8,5+gap)]).close().extrude(11,both=True))
tray=tray.union(tray.intersect(block(-24,24,-15,-9,3,20)).mirror("XZ").translate((-3.1,0,0)))
tray=tray.cut(block(8,32,-9,25,-1,3.01)).cut(block(8,32,9,25,2.99,25))
# Sensor track: 2 deep, 1 mm floor.
tray=tray.cut(block(-29,0,-7.5,7.5,1,4))
tray=tray.union(block(20,26,-12.3,-9.05,0,3,1.1)).union(block(half,27,-11,4,0,14,1.35).edges(">Z").fillet(1.15))
# Two 6 mm local tabs engage the curved glass perimeter.
tab=c.Workplane("YZ").polyline([(-11.8,3+gap-1.8),(-10,3+gap),(-10,5+gap),(-11.8,5+gap)]).close().extrude(3,both=True)
tray=tray.union(tab).union(tab.mirror("XZ"))
# Soft front lip and rounded ends
tray=tray.edges(">Z").fillet(.75)
for side in [-1,1]:
 # Round ears with shallow inset on the face
 x=side*7.1
 ear=c.Workplane("XY",origin=(x,15.65,0)).circle(3.65).extrude(16.55).edges(">Z").fillet(1.15)
 ear=ear.cut(c.Workplane("XY",origin=(x,15.8,15.95)).circle(1.95).extrude(2))
 ear=ear.edges(">Z").fillet(.24)
 tray=tray.union(ear)
 foot=block(side*7-3.5,side*7+3.5,-15.8,-11.81,0,16.55,1.96).edges(">Z").fillet(1.2)
 tray=tray.union(foot)

# Right entry. One-piece underside mount. Print with rear at Z=0.
tray=tray.mirror("YZ")
# distance from the glass plane to the front edge of the pad (mm)
setback=1.0
shift=3+10.95-8-setback
stem=block(-9,9,13,21,0,8+shift,1.4)
# Sloped rear support for printing the offset pad without a floating ledge.
pad=c.Workplane("YZ").polyline([(23-shift,0),(23,shift),(23,8+shift),(19.8,8+shift),(19.8,shift),(19.8-shift,0)]).close().extrude(26,both=True)
pad=pad.edges("|Z").edges("<Y").fillet(2.0)
body=tray.union(stem).union(pad)
body=body.cut(c.Solid.makeCylinder(3.5,18,c.Vector(-14,-5,-1.62),c.Vector(0,-1,0)))
assert body.val().isValid() and len(body.solids().vals())==1
print(body.faces(">Y").size(),body.faces(">Y").val().Area(),body.val().Volume())
for ext in ['stl','step','3mf']:
 c.exporters.export(body,str(out/('V7.'+ext)),tolerance=.015,angularTolerance=.12)
