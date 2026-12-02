const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('v2/js/app.js','utf8');
function helpers(){const ctx=vm.createContext({});vm.runInContext(source.slice(source.indexOf('function plannerHasTimelineTime('),source.indexOf('function renderCalendar(')),ctx);return ctx}
const event=(startTime,endTime,kind='class')=>({startTime,endTime,kind});
test('week opens just before the first class and includes the final end time',()=>{const c=helpers(),r=c.plannerTimeWindow([event('09:00','10:15'),event('14:00','15:00')]);assert.equal(r.first,8);assert.equal(r.last,16)});
test('11:59 PM homework stays on its due-night timeline',()=>{const c=helpers(),r=c.plannerTimeWindow([event('09:00','10:15'),event('23:59','','homework')]);assert.equal(r.first,8);assert.equal(r.last,24);assert.equal(c.plannerHasTimelineTime(event('23:59','','homework')),true)});
test('empty weeks and deadlines without times have a useful default time range',()=>{const c=helpers();for(const items of [[],[{kind:'homework',startTime:''}]]){const r=c.plannerTimeWindow(items);assert.equal(r.first,8);assert.equal(r.last,18)}});
test('early morning and late evening events stay within the full day',()=>{const c=helpers(),r=c.plannerTimeWindow([event('00:15','01:00'),event('23:00','23:59')]);assert.equal(r.first,0);assert.equal(r.last,24)});
test('overlapping events get separate lanes and a subsequent event uses full width',()=>{const c=helpers(),a=event('09:00','11:00'),b=event('10:00','11:15'),d=event('13:00','14:00'),p=c.plannerTimelinePositions([a,b,d],{first:8,last:16},60);assert.equal(p.get(a).lanes,2);assert.equal(p.get(b).lanes,2);assert.notEqual(p.get(a).lane,p.get(b).lane);assert.equal(p.get(d).lanes,1);assert.equal(p.get(d).top,c.plannerTimelineAxis([a,b,d],{first:8,last:16},60).at(13*60))});
test('late events fit within the last hour without clipping their completion controls',()=>{const c=helpers(),x=event('23:59',''),axis=c.plannerTimelineAxis([x],{first:18,last:24},34),p=c.plannerTimelinePositions([x],{first:18,last:24},34,axis).get(x);assert(p.top>=0);assert(p.height>=48);assert(p.top+p.height<=axis.height)});
test('original class end times are shown and absent deadline times are not invented',()=>{const c=vm.createContext({state:{data:{homework:[{id:'hw',date:'2026-11-30',title:'Read',time:''}],exams:[],reminders:[],schedule:[{id:'c',type:'class',date:'2026-11-30',start:'09:00',end:'10:15',title:'Calculus'}]}},formatTime:x=>x,getStoredItemColor:()=> '#81a9c7'});vm.runInContext(source.slice(source.indexOf('function getItemsForDate('),source.indexOf('function upsertItem(')),c);const items=c.getItemsForDate('2026-11-30'),cl=items.find(x=>x.kind==='class'),hw=items.find(x=>x.kind==='homework');assert.equal(cl.displayTime,'09:00 – 10:15');assert.equal(hw.startTime,'');assert.equal(hw.displayTime,'Any time')});
test('the slider is wired up and arrow keys change the actual calendar view',()=>{
 const events={},views=['month','week','day'],focused=[];
 const buttons=views.map((view,index)=>({focus(){focused.push(index)},classList:{toggle(){}}}));
 const control={dataset:{},classList:{add(){},remove(){}},addEventListener(name,handler){events[name]=handler},getBoundingClientRect(){return {left:0,width:300}}};
 const state={calendarView:'week'};
 const c=vm.createContext({state,elements:{calendarViewSwitch:control,calendarViewButtons:buttons},window:{innerWidth:1280,addEventListener(){},setTimeout(fn){fn()}},setCalendarView(view){state.calendarView=view}});
 vm.runInContext(source.slice(source.indexOf('function setupCalendarViewDrag('),source.indexOf('function renderSelectedDayViews(')),c);c.setupCalendarViewDrag();
 events.keydown({key:'ArrowRight',preventDefault(){}});assert.equal(state.calendarView,'day');assert.deepEqual(focused,[2]);
 events.pointerdown({pointerId:1,button:0,clientX:10});events.pointermove({pointerId:1,clientX:160,preventDefault(){}});events.pointerup({pointerId:1,clientX:160});assert.equal(state.calendarView,'week');
 assert.match(source.slice(source.indexOf('function bindEvents('),source.indexOf('function setupMobileAddForms(')),/setupCalendarViewDrag\(\);/);
});

test('CIV E 302 ending at 11:50 and a noon class each use the full day width',()=>{
 const c=helpers(),a=event('11:00','11:50'),b=event('12:00','13:40'),range={first:10,last:15};
 const axis=c.plannerTimelineAxis([a,b],range,34),p=c.plannerTimelinePositions([a,b],range,34,axis);
 assert.equal(p.get(a).lanes,1);assert.equal(p.get(b).lanes,1);
 assert(p.get(a).top+p.get(a).height<p.get(b).top);
 assert.equal(p.get(b).top,axis.at(12*60));
});
test('exactly back-to-back short events remain full width with readable heights',()=>{
 const c=helpers(),items=[event('09:00','09:20'),event('09:20','09:40'),event('09:40','10:00')],range={first:8,last:12};
 const axis=c.plannerTimelineAxis(items,range,34),positions=c.plannerTimelinePositions(items,range,34,axis);
 items.forEach((item,i)=>{const p=positions.get(item);assert.equal(p.lanes,1);assert(p.height>=76-0.000001);if(i)assert(positions.get(items[i-1]).top+positions.get(items[i-1]).height<p.top)});
});
test('a point reminder on the timeline does not reserve an invented hour of overlap',()=>{
 const c=helpers(),items=[event('17:00','18:40'),event('17:00',''),event('18:00','20:00')];
 const p=c.plannerTimelinePositions(items,{first:16,last:21},34);
 assert.equal(p.get(items[0]).lanes,2);assert.equal(p.get(items[1]).lanes,2);assert.equal(p.get(items[2]).lanes,2);
 assert.equal(p.get(items[1]).lane,p.get(items[2]).lane);
});
test('expanded clock ticks are shared across days and follow actual event times',()=>{
 const c=helpers(),short=event('09:00','09:15'),later=event('10:00','11:00'),range={first:8,last:12};
 const axis=c.plannerTimelineAxis([short,later],range,34,new Map([[short,140]]));
 const a=c.plannerTimelinePositions([short],range,34,axis).get(short),b=c.plannerTimelinePositions([later],range,34,axis).get(later);
 assert(a.height>=140-0.000001);assert.equal(a.top,axis.at(9*60));assert.equal(b.top,axis.at(10*60));
 assert(axis.at(10*60)>axis.at(9*60));assert(b.top>=a.top+a.height);assert(axis.height>=b.top+b.height);
});

test('11:59 PM deadlines fit on their due night with full card heights',()=>{const c=helpers();for(const kind of ['exam','homework','reminder']){const item=event('23:59','',kind),range=c.plannerTimeWindow([item]),axis=c.plannerTimelineAxis([item],range,34,new Map([[item,240]])),p=c.plannerTimelinePositions([item],range,34,axis).get(item);assert.equal(c.plannerHasTimelineTime(item),true);assert.equal(range.last,24);assert(p.height>=240);assert(p.top+p.height<=axis.height);}});
