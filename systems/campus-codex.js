// Original English lore cards, modeled on Gwanak RPG tour.js's fact/quiz/stamp pattern.
const S={wiki:'https://en.wikipedia.org/wiki/University_of_Washington',traditions:'https://nstp.uw.edu/connect-through-academics/shared-content-programs/traditions/',cherry:'https://www.washington.edu/cherryblossoms/',library:'https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/',columns:'https://nstp.uw.edu/single/husky-history-exploration/sylvan-grove/',visit:'https://admit.washington.edu/visit/plan-your-visit/',guide:'https://www.washington.edu/students/',wday:'https://www.washington.edu/wday/'};
export const LORE=[
 {id:'founding',title:'A University Before Seattle Grew',category:'History',fact:'UW was established in 1861 and relocated to the present Seattle campus in 1895.',question:'When was UW founded?',options:['1861','1895','1926'],answer:0,source:S.library},
 {id:'suzzallo',title:'The Library at the Heart of Campus',category:'Architecture',place:'Suzzallo Library',fact:'Suzzallo Library opened in 1926. Its Collegiate Gothic design uses leaded glass, stone, brick and terra-cotta.',question:'Which year did the library open?',options:['1915','1926','1962'],answer:1,source:S.library},
 {id:'quad',title:'A Grove in Bloom',category:'Nature',place:'The Quad',fact:'The Quad’s Yoshino cherries were transplanted from the Washington Park Arboretum in 1962.',question:'Where did the trees come from?',options:['Mount Rainier','Discovery Park','Washington Park Arboretum'],answer:2,source:S.cherry},
 {id:'life',title:'Four Columns, Four Values',category:'Traditions',fact:'Cedar columns from the original university building survive in Sylvan Grove. Their names form LIFE: Loyalty, Industry, Faith and Efficiency.',question:'What does E stand for in LIFE?',options:['Education','Efficiency','Exploration'],answer:1,source:S.columns},
 {id:'rainier',title:'Rainier Vista',category:'Nature',fact:'The campus vista is designed to preserve the view toward Mount Rainier. Drumheller Fountain sits along this axis.',question:'Which mountain is framed by Rainier Vista?',options:['Mount Rainier','Mount Baker','Mount St. Helens'],answer:0,source:S.traditions},
 {id:'mascot',title:'Two Huskies',category:'Traditions',fact:'UW has a live canine mascot tradition and a costumed mascot named Harry the Husky.',question:'What is the costumed mascot called?',options:['Husky Harry','Harry the Husky','Captain Dawg'],answer:1,source:S.traditions},
 {id:'dawgdaze',title:'Welcome Week',category:'Campus life',fact:'Dawg Daze welcomes new and returning Huskies near the beginning of autumn quarter.',question:'When does Dawg Daze take place?',options:['At autumn quarter opening','During spring finals','During summer commencement'],answer:0,source:S.traditions},
 {id:'purple',title:'Purple Pride',category:'Traditions',fact:'Purple Friday is a simple tradition: wear purple to show school spirit.',question:'Which weekday is associated with wearing purple?',options:['Tuesday','Thursday','Friday'],answer:2,source:S.traditions},
 {id:'wday',title:'W Day',category:'Traditions',fact:'W Day began as UW’s 150th anniversary celebration in 2011 and became an annual celebration.',question:'What did the original W Day celebrate?',options:['A new stadium','The 150th anniversary','A library opening'],answer:1,source:S.wday},
 {id:'ave',title:'Life on The Ave',category:'Campus life',fact:'University Way NE is known as The Ave. The University Book Store is located on this street.',question:'Which street is called The Ave?',options:['15th Avenue NE','Montlake Boulevard','University Way NE'],answer:2,source:S.visit},
 {id:'daily',title:'The Student Newsroom',category:'Campus life',fact:'The Daily of the University of Washington is a student newspaper.',question:'What is the UW student newspaper called?',options:['The Daily','The Husky Times','The Quad Review'],answer:0,source:S.wiki},
 {id:'myplan',title:'Planning the Quarter',category:'Academics',fact:'MyPlan is an academic planning resource, while Canvas is UW’s learning management system.',question:'Which tool helps plan academic courses?',options:['Dawg Daze','MyPlan','Rainier Vista'],answer:1,source:S.guide},
 {id:'rowing',title:'Opening Day on Montlake Cut',category:'Traditions',fact:'The Windermere Cup rowing tradition started in 1987 on Montlake Cut.',question:'Which sport is central to the Windermere Cup?',options:['Rowing','Basketball','Track'],answer:0,source:S.traditions},
 {id:'applecup',title:'The Apple Cup',category:'Traditions',fact:'The Apple Cup is the football rivalry between UW and Washington State University.',question:'Which university is UW’s Apple Cup rival?',options:['University of Oregon','Washington State University','Stanford University'],answer:1,source:S.traditions},
 {id:'odegaard',title:'Tools for the Quarter',category:'Libraries',place:'Odegaard Undergraduate Library',fact:'Odegaard offers study space, technology resources and writing support for UW learners.',question:'Which resource is offered at Odegaard?',options:['Writing and research help','A boat repair shop','A stadium ticket office'],answer:0,source:'https://lib.uw.edu/location/odegaard-undergraduate-library/'},
 {id:'hub-rso',title:'Find Your People',category:'Student organizations',place:'Husky Union Building',fact:'The HUB Student Activities Office maintains Huskylink, the directory for registered student organizations and their events.',question:'Where can students look up registered organizations?',options:['MyPlan','Huskylink','The DEM grid'],answer:1,source:'https://hub.washington.edu/get-involved/sao/rso-directory/'},
 {id:'allen-center',title:'A Home for Computing',category:'Research',place:'Paul G. Allen Center',fact:'UW computer science and engineering moved to the Paul G. Allen Center in 2003.',question:'When did the Allen Center open?',options:['1987','2019','2003'],answer:2,source:'https://www.cs.washington.edu/who-we-are/'},
 {id:'gates-center',title:'Computing Across the Street',category:'Research',place:'Bill & Melinda Gates Center',fact:'The Gates Center was dedicated in 2019, expanding the Allen School on the opposite side of Stevens Way.',question:'When was the Gates Center dedicated?',options:['2019','2003','1995'],answer:0,source:'https://www.cs.washington.edu/who-we-are/'},
 {id:'symposium',title:'Sharing Research',category:'Campus events',fact:'The Undergraduate Research Symposium gives student researchers an opportunity to present their work to a wider audience.',question:'Who presents research at this symposium?',options:['Only visiting professors','Undergraduate researchers','Only professional athletes'],answer:1,source:'https://www.washington.edu/urs/about/'},
 {id:'ai2-open',title:'Open AI in Seattle',category:'Research',fact:'Ai2 is a Seattle nonprofit research institute founded in 2014 that develops open AI research.',question:'In which year was Ai2 founded?',options:['1861','2003','2014'],answer:2,source:'https://allenai.org/about'}
 ,{id:'denny-hall-history',title:'The First Building on the Hill',category:'History',fact:'Denny Hall was the first building of the present Seattle campus, opening in 1895 when UW moved from downtown.',question:'Which building came first on the present campus?',options:['Denny Hall','Odegaard Library','Gates Center'],answer:0,source:'https://www.washington.edu/visit/campus-highlights-guide/'}
 ,{id:'burke-collections',title:'A Museum of Living Research',category:'Research',fact:'The Burke Museum on the northwest corner of campus focuses on natural history and cultural collections.',question:'Which museum on campus focuses on natural history and culture?',options:['Henry Art Gallery','Burke Museum','Husky Stadium'],answer:1,source:'https://www.burkemuseum.org/visit/directions-and-parking'},
 {"id":"rso-fair","title":"Meet the Campus Clubs","category":"Campus events","place":"The Quad","fact":"The HUB advertised its 2026 Student Activities Fair for September 30 and October 1 at Red Square and the Quad. During Dawg Daze, student organizations use the fair to introduce themselves to prospective members.","question":"What is the fair mainly for?","options":["Course registration","Meeting student organizations","Graduation rehearsals"],"answer":1,"source":"https://hub.washington.edu/whats-happening/hub-events/student-activities-fair/"},
 {"id":"research-opportunities","title":"Find a Research Mentor","category":"Research","place":"The Quad","fact":"UW's Office of Undergraduate Research lists Seattle-area projects that seek undergraduate researchers. The database is a starting point rather than a complete list; access requires a UW NetID. The Quad is this game's information stop.","question":"What is a useful first step in finding a project?","options":["Browse research opportunities and learn about potential mentors","Send the same message to every professor","Assume the database contains every project"],"answer":0,"source":"https://www.washington.edu/undergradresearch/find/"},
 {"id":"owrc-research-help","title":"Start with a Research Question","category":"Libraries","place":"Odegaard Undergraduate Library","fact":"The Odegaard Writing and Research Center helps beginning researchers formulate questions and identify useful sources. This stamp does not book an appointment.","question":"What can a research consultant help you do?","options":["Develop a focused research question","Guarantee publication","Assign final course grades"],"answer":0,"source":"https://guides.lib.uw.edu/research/owrc-research"},
 {"id":"special-collections","title":"Inside the Archives","category":"History","place":"Odegaard Undergraduate Library","fact":"UW Libraries preserves rare books, photographs and manuscripts in Special Collections, in the basement of Allen Library South. Odegaard is an in-game information stop, not the actual archive or an interior visit.","question":"Where is the actual Special Collections department?","options":["The Quad","Allen Library South basement","Husky Stadium"],"answer":1,"source":"https://lib.uw.edu/location/special-collections/"},
 {"id":"archive-exhibit-review","title":"The Mystery of the Unlabeled Photograph","category":"Research","place":"Odegaard Undergraduate Library","fiction":true,"fact":"Fictional archive challenge: an imaginary campus exhibit has a photograph with an uncertain date and a simulated dataset with missing documentation. Review the exhibit notes before they are published. No real collection item, access permission or academic credit is implied.","exercise":[{"question":"The photograph has no date. What should the caption say?","options":["Date unknown; record the evidence used to estimate it","Choose a plausible date and present it as certain","Delete the source information"],"answer":0,"explain":"Record uncertainty rather than converting an estimate into a fact."},{"question":"A dataset uses unexplained column names. What should accompany it?","options":["Only a colorful chart","A data dictionary describing each field and unit","A made-up summary"],"answer":1,"explain":"Documentation allows another researcher to understand the fields."},{"question":"A historical photo has unclear reuse permission. What is the next step?","options":["Publish it without checking","Remove the creator credit","Check the rights statement and request permission if necessary"],"answer":2,"explain":"Attribution and permission are separate questions."}]},
 {"id":"hub-games-bowling","title":"A Break Between Classes","category":"Campus life","place":"Husky Union Building","fact":"HUB Games includes a twelve-lane bowling alley where students can play individually or join leagues. This exterior game stamp does not reserve a lane.","question":"How many bowling lanes does HUB Games have?","options":["Six","Twelve","Twenty-four"],"answer":1,"source":"https://hub.washington.edu/play/bowling/"},
 {"id":"hub-asuw-voice","title":"A Voice for Students","category":"Student organizations","place":"Husky Union Building","fact":"The Associated Students of the University of Washington (ASUW) is UW student government, with offices in the HUB. Its work includes student advocacy, services and programming.","question":"What is ASUW?","options":["The university library catalog","A research laboratory","Student government"],"answer":2,"source":"https://www.asuw.org/"},
 {"id":"hub-welcome-planner","title":"Plan a Club Game Night","category":"Campus events","place":"Husky Union Building","fiction":true,"fact":"An imaginary student club asks you to prepare a welcoming game night. Review a proposed event plan at the HUB information stop. No real booking, membership or university approval is implied.","exercise":[{"question":"A new member has never bowled before. How should the club introduce the game?","options":["Require everyone to compete","Offer a beginner-friendly practice round","Ask newcomers to watch only"],"answer":1,"explain":"A practice round gives new participants a way to join in."},{"question":"Two people want to join but cannot afford the proposed activity. What should the organizers do?","options":["Discuss a lower-cost option with the group","Ignore their concern","Assume everyone has the same budget"],"answer":0,"explain":"Planning around different budgets makes participation easier."},{"question":"The group has chosen a venue. What should happen before announcing the date?","options":["Promise that the venue is available","Publish the event without checking","Confirm availability and accessibility with the venue"],"answer":2,"explain":"Checking the venue first avoids making commitments the club cannot keep."}]},
 {"id":"odegaard-course-reserves","title":"The Shared Textbook","category":"Academics","place":"Odegaard Undergraduate Library","fact":"UW Libraries sets aside selected course materials for students to use. Course reserves normally have shorter borrowing periods so classmates can share high-demand materials.","question":"Why do course reserves have shorter loans?","options":["To give classmates timely access","To sell the books","To prevent students from reading"],"answer":0,"source":"https://lib.uw.edu/find-borrow/find-materials/find-textbooks-course-reserves/"},
 {"id":"odegaard-sound-studio","title":"Behind the Microphone","category":"Libraries","place":"Odegaard Undergraduate Library","fact":"Odegaard has a sound studio in room 246 equipped for recording and audio editing. The real studio requires a reservation and is restricted to current UW students, staff and faculty.","question":"What is the Sound Studio designed for?","options":["Cooking demonstrations","Audio recording and editing","Vehicle maintenance"],"answer":1,"source":"https://lib.uw.edu/locations-hours/spaces-technology/recording-audio-studios/"},
 {"id":"campus-audio-brief","title":"Make a Campus Audio Brief","category":"Campus life","place":"Odegaard Undergraduate Library","fiction":true,"fact":"An imaginary student media team wants a short audio introduction to campus resources. Review its production plan at the library's exterior information stop. The game does not record audio, reserve a studio or submit work to UW.","exercise":[{"question":"A classmate offers an interview. What should the team do before recording?","options":["Record secretly","Assume a greeting counts as consent","Explain the project and ask permission"],"answer":2,"explain":"The interviewee should understand and agree to the proposed use."},{"question":"The draft describes a campus service. How can the team verify it?","options":["Check the official service page and cite it","Copy an anonymous rumor","Invent opening hours"],"answer":0,"explain":"A current primary source makes the description checkable."},{"question":"A listener cannot hear the recording. What can the team provide?","options":["A louder recording only","An accurate transcript with useful sound descriptions","A blank page"],"answer":1,"explain":"A transcript makes spoken information available in text."}]},
 {"id":"uw-upass-transit","title":"A Husky Card Goes Places","category":"Campus life","place":"Odegaard Undergraduate Library","fact":"Eligible U-PASS members use their Husky Card for regional public transportation, including Link light rail and buses. The library is an in-game information stop, not a fare office.","question":"Which service is covered by U-PASS?","options":["A private rental car","Link light rail","A personal taxi ride"],"answer":1,"source":"https://transportation.uw.edu/getting-here/transit/u-pass"},
 {"id":"hub-bike-walk","title":"Share the HUB Yard","category":"Campus life","place":"Husky Union Building","fact":"UW identifies the HUB Yard as a Bike Walk Zone. When people are walking there, cyclists must dismount and walk. Pedestrians have priority on campus.","question":"What should a cyclist do in the crowded HUB Yard?","options":["Walk the bicycle","Ride faster","Use a landscaped shortcut"],"answer":0,"source":"https://transportation.uw.edu/getting-here/bike/rules-safety"},
 {"id":"campus-commute-check","title":"Plan a Car-Free Campus Day","category":"Campus life","place":"The Quad","fiction":true,"fact":"An imaginary new student wants to travel between classes without a car. Finish the commute checklist at the Quad information stop. This exercise does not activate a transit pass or simulate a real bus ride.","exercise":[{"question":"Your classmate has an active personal transit pass. What should you do?","options":["Borrow their Husky Card","Share their account","Check your own transit eligibility"],"answer":2,"explain":"A personal pass is not transferable."},{"question":"The path ahead is full of pedestrians. What is the sensible choice?","options":["Dismount and walk","Weave between people","Ring the bell and keep your speed"],"answer":0,"explain":"Walking the bike leaves room for other campus users."},{"question":"Where should a bike be parked before class?","options":["Against an accessibility ramp","At a designated rack","Across a doorway"],"answer":1,"explain":"A designated rack keeps entrances and walkways accessible."}]}
];
// Directly adapted from Gwanak tour.js routeProg (blob 1a934fa0902e5bef400b2d58c1711ec6aa6a7a91).
export function routeProg(R,stamps){return R.stops.filter(s=>stamps[s]).length;}
export const RALLIES=[
 {id:'welcome',name:'Welcome Week Walk',story:'Fictional activity: prepare a welcome-week field notebook by collecting three campus stamps.',stops:['quad','odegaard','hub-rso']},
 {id:'research',name:'Postdoc Poster Trail',story:'Fictional activity: collect two computing-site stamps and complete the research symposium quiz to prepare a mock poster. No real lab access or event registration is implied.',stops:['allen-center','gates-center','symposium']},
 {id:'campus-connections',name:'Campus Connections',story:'Fictional activity: build a campus resource notebook by learning about student groups and research mentors. This is not an official event or application.',stops:['rso-fair','hub-rso','research-opportunities']},
 {id:'archives',name:'Archive Detective',story:'Fictional activity: start with a research question and practice checking archival evidence at the mapped Odegaard information stop. No actual archive access or academic credit is implied.',stops:['owrc-research-help','special-collections','archive-exhibit-review']},
 {"id":"hub-community","name":"HUB Community Night","story":"Fictional activity: learn about student organizations, campus recreation and student representation, then review an imaginary club event plan. No actual reservation or enrollment is made.","stops":["hub-rso","hub-games-bowling","hub-asuw-voice","hub-welcome-planner"]},
 {"id":"campus-audio-trail","name":"Campus Audio Notebook","story":"Fictional activity: collect library resource stamps and review a short campus audio brief. No real recording, booking or course credit is implied.","stops":["odegaard","odegaard-course-reserves","odegaard-sound-studio","campus-audio-brief"]},
 {"id":"campus-commute","name":"Husky Commute Trail","story":"Fictional activity: learn about transit at Odegaard, shared paths at the HUB, and finish a commute plan at the Quad. No actual travel service is activated.","stops":["uw-upass-transit","hub-bike-walk","campus-commute-check"]}
];
// Gwanak tour.js nextStop: first unfinished mapped stop; UW also supports knowledge-only cards.
export function nextRallyCard(route,stamps,landmarks){
 if(!route)return null;
 const id=route.stops.find(s=>!stamps[s]&&LORE.some(c=>c.id===s&&(!c.place||landmarks.some(p=>p.name===c.place))));
 return LORE.find(c=>c.id===id)||null;
}
// Adapted from Gwanak codex-plus.js applyFilter (blob 81ea2d7d01596e0182a604029bf9101e17a6d680):
// normalized substring matching and collection-state filters, without upstream Wild/PlayKit globals.
export function matchesCodexCard(card,stamps,ready,searchQ='',statusFilter='all',categoryFilter='all'){
 const q=searchQ.trim().toLowerCase();
 const reg=!!stamps[card.id];let ok=true;
 if(statusFilter==='collected')ok=reg;
 else if(statusFilter==='missing')ok=!reg;
 else if(statusFilter==='ready')ok=!reg&&ready;
 if(ok&&categoryFilter!=='all')ok=card.category===categoryFilter;
 if(ok&&q){const hay=card.title+' '+card.category+' '+(card.place||'')+' '+card.fact;ok=hay.toLowerCase().includes(q);}
 return ok;
}
const KEY='uw-campus-codex-v1',ACTIVE='uw-campus-codex-active-v1';
export function mountCodex({progress,landmarks=[]}){
 const create=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 // Preserve valid unknown IDs from other feature builds, as in UW PR #82.
 const readStamps=()=>{const raw=JSON.parse(localStorage.getItem(KEY)||'{}');const out=Object.create(null);
  if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const [id,value] of Object.entries(raw))if(value===true&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(id))out[id]=true;
  return out;};
 let saved=Object.create(null);const stamps=Object.create(null);
 const syncKnown=()=>{for(const card of LORE)if(saved[card.id]===true)stamps[card.id]=true;};
 const refreshStamps=()=>{try{saved=Object.assign(Object.create(null),saved,readStamps());syncKnown()}catch{}};
 refreshStamps();
 let active=null;try{active=RALLIES.find(r=>r.id===localStorage.getItem(ACTIVE))||null;}catch{}
 const setActive=route=>{active=route;try{localStorage.setItem(ACTIVE,route?.id||'')}catch{}};
 const next=()=>nextRallyCard(active,stamps,landmarks);
 const save=()=>{try{let latest;try{latest=readStamps()}catch(e){if(!(e instanceof SyntaxError))throw e;latest=Object.create(null)}
  saved=Object.assign(Object.create(null),saved,latest,stamps);localStorage.setItem(KEY,JSON.stringify(saved));syncKnown();
 }catch{}};
 const dialog=create('dialog');dialog.id='campus-codex';dialog.setAttribute('aria-label','Husky History Codex');dialog.style.width='min(620px,94vw)';
 const filters=create('div'),search=create('input'),filter=create('select'),category=create('select'),results=create('p');
 search.type='search';search.placeholder='Search campus facts';search.setAttribute('aria-label','Search campus facts');filter.setAttribute('aria-label','Filter history stamps');
 for(const [value,label] of [['all','All stamps'],['collected','Collected'],['missing','Not collected'],['ready','Ready to collect']]){const opt=create('option',label);opt.value=value;filter.append(opt)}
 category.setAttribute('aria-label','Filter campus fact categories');
 for(const [value,label] of [['all','All categories'],...[...new Set(LORE.map(c=>c.category))].sort().map(c=>[c,c])]){const opt=create('option',label);opt.value=value;category.append(opt)}
 category.value='all';filter.value='all';search.value='';results.setAttribute('role','status');filters.append(search,filter,category,results);
 let cardRows=[];
 function applyFilter(){let n=0;for(const [card,row] of cardRows){const ok=matchesCodexCard(card,stamps,canEarn(card),search.value,filter.value,category.value);row.style.display=ok?'':'none';if(ok)n++}results.textContent=n+' matching cards';}
 search.oninput=filter.onchange=category.onchange=applyFilter;
 const title=create('h2','Husky History Codex'),status=create('p'),body=create('section'),back=create('button','All cards'),close=create('button','Close');close.type=back.type='button';close.onclick=()=>dialog.close();const routes=create('button','Campus quests');routes.type='button';routes.onclick=routeList;const guidance=create('p');guidance.setAttribute('role','status');const resume=create('button','Next quest step');resume.type='button';resume.onclick=()=>{const card=next();if(card)detail(card)};dialog.append(title,status,routes,guidance,resume,filters,body,back,close);document.body.append(dialog);
 const available=card=>!card.place||landmarks.some(p=>p.name===card.place);
 const visited=card=>!card.place||progress.state.visited.includes(card.place);
 const canEarn=card=>available(card)&&visited(card);
 const instruction=card=>!available(card)?'Map stop unavailable in this build':!visited(card)?'Visit '+card.place+' to earn its stamp':'Ready to answer';
 function refreshGuidance(){
  const card=next();resume.hidden=!card;
  guidance.textContent=!active?'':active.name+' · '+(card?(card.place&&!visited(card)?'Visit '+card.place:'Answer '+card.title):routeProg(active,stamps)===active.stops.length?'Quest complete!':'Remaining map stop unavailable in this build');
 }
 function routeList(){refreshStamps();filters.hidden=true;cardRows=[];refreshGuidance();body.replaceChildren();back.hidden=false;status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';
  for(const route of RALLIES){const row=create('div');row.className='gm-sec';const n=routeProg(route,stamps);row.append(create('h3',route.name),create('p',route.story),create('p',n+' / '+route.stops.length+' stamps'+(n===route.stops.length?' · Quest complete!':'')));
   const follow=create('button',active===route?'Stop following':'Follow '+route.name);follow.type='button';follow.onclick=()=>{setActive(active===route?null:route);routeList()};row.append(follow);
   for(const id of route.stops){const card=LORE.find(c=>c.id===id);const b=create('button',(stamps[id]?'✓ ':'')+card.title);b.type='button';b.onclick=()=>detail(card);row.append(b,create('p',card.place?card.place+' · '+(stamps[id]?'Collected':instruction(card)):'Knowledge quiz'));}body.append(row);}
 }
 function home(){refreshStamps();filters.hidden=false;cardRows=[];refreshGuidance();body.replaceChildren();status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';back.hidden=true;
  for(const card of LORE){const row=create('div');row.className='gm-sec';const button=create('button',(stamps[card.id]?'✓ ':'')+card.title);button.type='button';button.onclick=()=>detail(card);row.append(button,create('p',card.category+(card.fiction?' · Fictional game activity':'')+(card.place?' · '+instruction(card):'') ));body.append(row);cardRows.push([card,row]);}applyFilter();
 }
 // Staged review adapted from UW PR #82 (6d357e3), inspired by SNU researchgames.js.
 function grant(card,feedback){
  refreshStamps();
  if(!stamps[card.id]&&!canEarn(card)){feedback.textContent='Correct! '+instruction(card)+'.';return false;}
  const earned=!stamps[card.id];stamps[card.id]=true;save();refreshGuidance();
  feedback.textContent=earned?'Correct! History stamp collected.':'Correct! Stamp already collected.';
  status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';return true;
 }
 function exercise(card,feedback){
  const panel=create('section');body.append(panel,feedback);let step=0;
  function draw(){
   panel.replaceChildren();const q=card.exercise[step];let answered=false;
   panel.append(create('p','Review '+(step+1)+' / '+card.exercise.length),create('h4',q.question));
   const choices=[];
   for(const [i,opt] of q.options.entries()){
    const b=create('button',opt);b.type='button';b.style.display='block';b.style.margin='6px 0';choices.push(b);panel.append(b);
    b.onclick=()=>{
     if(answered)return;
     if(i!==q.answer){feedback.textContent='Try a more specific, honest revision.';return;}
     refreshStamps();
     if(!stamps[card.id]&&!canEarn(card)){feedback.textContent=instruction(card)+'.';return;}
     const final=step===card.exercise.length-1;
     if(final&&!grant(card,feedback))return;
     answered=true;choices.forEach(x=>x.disabled=true);
     feedback.textContent=final?q.explain+' '+feedback.textContent:q.explain;
     if(final)return;
     const more=create('button','Next review');more.type='button';more.onclick=()=>{if(more.disabled)return;more.disabled=true;step++;feedback.textContent='';draw()};panel.append(more);
    };
   }
  }draw();
 }
 function detail(card){refreshStamps();filters.hidden=true;cardRows=[];refreshGuidance();body.replaceChildren();back.hidden=false;
  body.append(create('h3',card.title),create('p',card.fiction?'Fictional game activity: '+card.fact:'Real campus fact: '+card.fact));
  if(card.source){const a=create('a','Source: '+new URL(card.source).hostname);a.href=card.source;a.target='_blank';a.rel='noopener noreferrer';body.append(a);}
  const feedback=create('p');feedback.setAttribute('role','status');
  if(card.exercise){exercise(card,feedback);return;}
  body.append(create('h4',card.question));
  for(const [i,opt] of card.options.entries()){const b=create('button',opt);b.type='button';b.style.display='block';b.style.margin='6px 0';b.onclick=()=>{if(i!==card.answer){feedback.textContent='Not quite. Read the story and try again.';return;}grant(card,feedback);};body.append(b);}body.append(feedback);}

 back.onclick=home;
 return {open(){home();if(!dialog.open)dialog.showModal();search.focus?.({preventScroll:true})},get count(){return Object.keys(stamps).length},get nextTarget(){const card=next();return card?.place&&!visited(card)?landmarks.find(p=>p.name===card.place)||null:null}};
}
