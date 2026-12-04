"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.join(__dirname,".."), F={};
const T={Vector3: class {constructor(...values){this.values=values;}},Matrix4:class{makeBasis(...basis){this.basis=basis;return this;}},
  Quaternion:class{setFromRotationMatrix(m){this.basis=m.basis;return this;}}};
for(const file of ["cif-structure","structure-cell","cif-model"])
  vm.runInNewContext(fs.readFileSync(path.join(root,`js/${file}.js`),"utf8"),{window:{FKCVR:F},AFRAME:{THREE:T,registerComponent(){}},console:{info(){}}});
const {cellMatrix,readADPs,parse,adpProjector}=F.CIFStructure;
const matrix=cellMatrix([5,5,7],[90,90,90]);
const uv=[.02,.05,.09,.006,-.007,.009];
const project=adpProjector(new Map([["C1",uv],["bad",[.03,.03,-.01,0,0,0]]]),matrix);
const reconstruct=e=>[0,1,2].map(i=>[0,1,2].map(j=>e.radii.reduce((s,r,k)=>s+r*r*e.basis[k][i]*e.basis[k][j]/2.365973884,0)));
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,`${actual} != ${expected}`);
const compare=(a,b)=>a.forEach((row,i)=>row.forEach((v,j)=>near(v,b[i][j])));
compare(reconstruct(project("C1")),[[.02,.009,-.007],[.009,.05,.006],[-.007,.006,.09]]);
compare(reconstruct(project("C1","-y,x,z+1/2")),[[.05,-.009,-.006],[-.009,.02,-.007],[-.006,-.007,.09]]);
compare(reconstruct(project("C1","-x,-y,-z")),reconstruct(project("C1")));
assert.equal(project("bad"),null);
const triclinic=cellMatrix([5,6,7],[77,93,68]);
// An isotropic Cartesian tensor in a nonorthogonal CIF needs metric-dependent off-diagonals.
const cross=(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const reciprocal=triclinic.map((_,i)=>cross(triclinic[(i+1)%3],triclinic[(i+2)%3]));
const normed=reciprocal.map(v=>v.map(n=>n/Math.hypot(...v)));
const isotropic=[.04,.04,.04,.04*dot(normed[1],normed[2]),.04*dot(normed[0],normed[2]),.04*dot(normed[0],normed[1])];
compare(reconstruct(adpProjector(new Map([["X",isotropic]]),triclinic)("X")),[[.04,0,0],[0,.04,0],[0,0,.04]]);
const cif=`data_test
_cell_length_a 5
_cell_length_b 5
_cell_length_c 7
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
_space_group_name_H-M_alt 'P 1'
loop_
_atom_site_label
_atom_site_type_symbol
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
C1 C .2 .3 .4
C2 C .4 .1 .3
loop_
_atom_site_aniso_label
_atom_site_aniso_B_11
_atom_site_aniso_B_22
_atom_site_aniso_B_33
_atom_site_aniso_B_23
_atom_site_aniso_B_13
_atom_site_aniso_B_12
C1 ${uv.map(v=>v*8*Math.PI**2).join(" ")}
C2 ? .03 .04 0 0 0
`;
readADPs(parse(cif)).get("C1").forEach((v,i)=>near(v,uv[i]));
const structure=F.CIF.createStructure(cif,"cell");
assert.equal(structure.atoms.length,2);
assert.ok(F.CIF.availableStyles(structure).some(s=>s.id==="ellipsoid"));
const mesh=atom=>({userData:{fkcAtom:atom},scale:{set(...v){this.values=v;},setScalar(v){this.set(v,v,v);}},
  quaternion:{copy(q){this.basis=q.basis;},identity(){this.basis=null;}}});
const [a,b]=structure.atoms.map(mesh);
a.userData.fkcEllipsoidGuide={visible:false};
const group={userData:{fkcStructure:structure},traverse(fn){[a,b].forEach(fn);}};
F.CIF.applyStyle(group,"ellipsoid");
assert.ok(a.quaternion.basis);assert.equal(new Set(a.scale.values).size,3);
assert.equal(a.userData.fkcEllipsoidGuide.visible,true);
assert.deepEqual(b.scale.values,[.1,.1,.1]);
group.userData.fkcHiddenSites=new Set([a.userData.fkcAtom.id]);
F.CIF.applyStyle(group,"ellipsoid");assert.equal(a.userData.fkcEllipsoidGuide.visible,false);
group.userData.fkcHiddenSites.clear();
F.CIF.applyStyle(group,"ball-stick");assert.equal(a.quaternion.basis,null);assert.deepEqual(a.scale.values,[.32,.32,.32]);
assert.equal(a.userData.fkcEllipsoidGuide.visible,false);
const {ellipsoidGuidePositions,ellipsoidGuideColor}=F.CIF;
const rings=ellipsoidGuidePositions();
assert.equal(rings.length,3*48*2*3);
for(let i=0;i<rings.length;i+=3){
  const point=rings.slice(i,i+3);
  near(Math.hypot(...point),1.012);
  assert.equal(point[Math.floor(i/(48*2*3))],0);
}
assert.equal(ellipsoidGuideColor("#515151"),"#ffffff");
assert.equal(ellipsoidGuideColor("#ee3333"),"#ffffff");
assert.equal(ellipsoidGuideColor("#eeeeee"),"#151515");
for(const file of ["assets/structures/Co-Produkt1.cif","assets/praktikum/Eu-Komplex2017.cif","assets/praktikum/YBa2Cu3O6_tetragonal_HT.cif"]){
  const source=fs.readFileSync(path.join(root,file),"utf8");
  const model=F.CIF.createStructure(source,"cell");
  assert.ok(model.atoms.some(atom=>atom.ellipsoid),file);
}