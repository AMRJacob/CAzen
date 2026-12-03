import { blockEnd, slotLevels, makeRoom, moveBlock, parentAt, issueOrder } from '../src/lib/scheduleMove.ts'
const eq=(a:unknown,b:unknown,n:string)=>{const ok=JSON.stringify(a)===JSON.stringify(b);console.log(ok?'ok  ':'FAIL',n,ok?'':JSON.stringify(a)+' != '+JSON.stringify(b))}
const R=(id:string,sort:number,level=0,h=false)=>({id,sort,level,is_heading:h})
const show=(rows:{id:string;sort:number;level?:number}[])=>rows.map(r=>`${r.id}:${r.sort}:${r.level}`).join(' ')

// An outline: Job > Site (a, b), Structure (c, Roof > d), e
const tree=[R('job',10,0,true),R('site',20,1,true),R('a',30,2),R('b',40,2),R('str',50,1,true),R('c',60,2),R('roof',70,2,true),R('d',80,3),R('e',90,1)]
eq([blockEnd(tree,1),blockEnd(tree,4),blockEnd(tree,6),blockEnd(tree,2),blockEnd(tree,0)],[4,8,8,3,9],'what is under a heading; nothing under an activity')
const flat=[R('x',10),R('H1',20,0,true),R('y',30),R('z',40),R('H2',50,0,true),R('w',60)]
eq([blockEnd(flat,1),blockEnd(flat,4),blockEnd(flat,0)],[4,6,1],'flat: a heading runs to the next heading')

eq(slotLevels(tree[1],tree[2],true),{min:2,max:2},'straight under an open heading: its child')
eq(slotLevels(tree[3],tree[4],true),{min:1,max:2},'after a category\'s last line: in it, or beside it')
eq(slotLevels({...tree[1],folded:true},tree[4],true),{min:1,max:1},'after a heading shown shut: beside it')
eq(slotLevels(null,tree[0],true),{min:0,max:0},'the top')
eq(slotLevels(tree[8],null,true),{min:0,max:1},'the bottom')
eq(slotLevels(flat[1],flat[2],false),{min:0,max:0},'flat schedules have one level')

eq(makeRoom(tree,3,1),{sorts:[35],renumbered:new Map()},'one between two tens')
eq(makeRoom(tree,9,2).sorts,[100,110],'at the end')
eq(makeRoom(tree,0,1).sorts,[0],'at the top')
{ const tight=[R('p',1),R('q',2),R('r',3)]; const m=makeRoom(tight,1,1)
  eq([m.sorts,[...m.renumbered]],[[20],[['p',10],['q',30],['r',40]]],'no room: numbered again in tens') }
{ const same=[R('p',5),R('q',5)]; const m=makeRoom(same,2,1); eq([m.sorts,[...m.renumbered]],[[30],[['p',10],['q',20]]],'equal sorts are put right') }

{ // b from Site to the end of Structure's Roof, as Roof's child
  const m=moveBlock(tree,3,8,3)
  eq(show(m.rows),'job:10:0 site:20:1 a:30:2 str:50:1 c:60:2 roof:70:2 d:80:3 b:85:3 e:90:1','an activity into another category')
  eq([...m.patches],[['b',{level:3,sort:85}]],'only the moved line is saved') }
{ // Roof (with d) out to Site, one level up-stays 2
  const m=moveBlock(tree,6,3,2)
  eq(show(m.rows),'job:10:0 site:20:1 a:30:2 roof:33:2 d:36:3 b:40:2 str:50:1 c:60:2 e:90:1','a heading goes with what is under it')
  eq([...m.patches].map(p=>p[0]),['roof','d'],'both saved') }
{ // Site (a, b) to the bottom, at the top level: everything under it comes up with it
  const m=moveBlock(tree,1,9,0)
  eq(show(m.rows.slice(-3)),'site:100:0 a:110:1 b:120:1','levels shift together') }
{ const m=moveBlock(tree,4,6,1); eq([show(m.rows)===show(tree),m.patches.size],[true,0],'dropped inside itself: nothing') }
{ const m=moveBlock(tree,8,9,2); eq([...m.patches],[['e',{level:2}]],'same place, one level in: only the level') }
{ const m=moveBlock(flat,2,6,0); eq(show(m.rows),'x:10:0 H1:20:0 z:40:0 H2:50:0 w:60:0 y:70:0','flat: from under one heading to under another') }
{ const m=moveBlock(flat,4,1,0); eq(m.rows.map(r=>r.id),['x','H2','w','H1','y','z'],'flat: a heading and its lines above another') }

eq(parentAt(tree,8,3)?.id,'roof','the category a line lands in')
eq(parentAt(tree,8,2)?.id,'str','one level out, the one above that')
eq(parentAt(tree,0,0),null,'none at the top')
eq(parentAt(flat,3,0)?.id,'H1','flat: the heading above')
eq(parentAt(flat,1,0),null,'flat: none above the first heading')

// A new issue: its order, with what it lacks kept behind the line it followed.
eq(issueOrder(['h','a','mine','b','gone','c'],[{id:'h'},{id:'b'},{add:0},{id:'a'},{id:'c'}]),[{id:'h'},{id:'b'},{id:'gone'},{add:0},{id:'a'},{id:'mine'},{id:'c'}],'hand-added lines keep their place after a new issue')
eq(issueOrder(['m1','m2','a'],[{id:'a'}]),[{id:'m1'},{id:'m2'},{id:'a'}],'ones at the top stay at the top, in order')
eq(issueOrder([],[{add:0},{add:1}]),[{add:0},{add:1}],'a first issue is itself')
