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
 // Seattle neighborhood history; reuse existing mapped culture targets, not new coordinates.
 {"id":"ave-streetfair","title":"Art on The Ave","category":"Neighborhoods","place":"The Ave","fact":"The U District Street Fair began in 1970, bringing artists, craftspeople and live music to University Way NE.","question":"When did the first U District Street Fair take place?","options":["1956","1970","2021"],"answer":1,"source":"https://udistrictseattle.com/streetfair/about/history"},
 {"id":"burke-rail-trail","title":"From Rails to Trails","category":"Neighborhoods","place":"Burke-Gilman Trail","fact":"The Burke-Gilman follows a former railroad corridor. It was dedicated as a shared-use trail in 1978.","question":"What originally occupied this corridor?","options":["A railroad","An airport runway","A canal lock"],"answer":0,"source":"https://www.seattle.gov/parks/parks/burke-gilman-trail"},
 {"id":"uvillage-open-air","title":"Shopping Under the Sky","category":"Neighborhoods","place":"University Village Promenade","fact":"University Village is an outdoor shopping and dining center near UW, with both locally owned businesses and national retailers.","question":"What kind of shopping center is University Village?","options":["An underground market","A campus dining hall","An outdoor shopping center"],"answer":2,"source":"https://uvillage.com/about/"},
 {"id":"allen-library-legacy","title":"Two Generations of Library Support","category":"Libraries","place":"Allen Library","fact":"Allen Library honors Kenneth S. Allen, a former associate director of UW Libraries. His son Paul G. Allen supported the project with a gift.","question":"Whom does the library's name honor?","options":["Kenneth S. Allen","Edmond Meany","Henry Suzzallo"],"answer":0,"source":"https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/"},
 {"id":"mary-gates-advising","title":"The Research and Advising Stop","category":"Research","place":"Mary Gates Hall","fact":"UW's Student Guide lists undergraduate advising and the Undergraduate Research Program in Mary Gates Hall.","question":"Which service is listed in Mary Gates Hall?","options":["Rowing equipment rental","Undergraduate research support","Museum collections storage"],"answer":1,"source":"https://www.washington.edu/students/servicesforstudents/"},
 {"id":"meany-stages","title":"Two Stages, Many Voices","category":"Campus life","place":"Meany Hall","fact":"Meany Hall houses the Katharyn Alvord Gerlich Theater and a smaller Studio Theatre, with performances by visiting artists and UW arts programs.","question":"What is Meany Hall best known for?","options":["Meteorological measurements","Athletic equipment repair","Performing arts"],"answer":2,"source":"https://meanycenter.org/visit/venues/meany-hall-performing-arts"},
 {"id":"uw-math-circle-patterns","title":"Patterns Beyond the Classroom","category":"Academics","place":"Paul G. Allen Center","fact":"UW Math Circle is an enrichment class for grades seven through nine, exploring topics such as games, codes and geometric patterns. This stamp is an outdoor game information stop, not permission to join a class.","question":"What is a focus of UW Math Circle?","options":["Vehicle maintenance","Exploring mathematical patterns and puzzles","Competitive rowing"],"answer":1,"source":"https://sites.math.washington.edu/~mathcircle/circle/"},
 {"id":"uw-math-study-peer","title":"Learn Mathematics Together","category":"Academics","place":"Odegaard Undergraduate Library","fact":"UW's Math Study Center supports learners in Math 120, 124, 125 and 126 through peer study and undergraduate tutors. The center is in Communications; Odegaard is only a game information stop.","question":"Which activity is supported by the Math Study Center?","options":["Working with other students and getting help from tutors","Applying for a driver's license","Borrowing camping tents"],"answer":0,"source":"https://sites.math.washington.edu/~msc/"},
 {"id":"uw-math-puzzle-review","title":"Run a Fictional Pattern Lab","category":"Academics","place":"The Quad","fiction":true,"fact":"A fictional campus puzzle club wants to prepare a short number-pattern demonstration. Solve three original puzzles and check the reasoning before sharing it. No real class enrollment, tutoring service, or event registration occurs.","exercise":[{"question":"The pattern starts 2, 3, 5, 8, 13. Each new term is the sum of the two previous terms. What comes next?","options":["18","21","26"],"answer":1,"explain":"8 + 13 = 21."},{"question":"A rectangular grid has four rows of six tiles. Three tiles are removed. How many remain?","options":["24","18","21"],"answer":2,"explain":"4 × 6 − 3 = 21."},{"question":"Someone claims every even number is divisible by four. Which example disproves the claim?","options":["6","8","12"],"answer":0,"explain":"6 is even but is not divisible by four. One counterexample disproves a universal claim."}]},
 {"id":"uw-research-commons-collaboration","title":"A Place to Share Research","category":"Libraries","place":"Odegaard Undergraduate Library","fact":"The Research Commons on Allen Library's ground floor provides space for collaborative study, consultations, workshops and presentations. Odegaard is an in-game information stop, not the location of the Research Commons.","question":"Where is the actual Research Commons?","options":["Husky Stadium","Allen Library","The Quad"],"answer":1,"source":"https://lib.uw.edu/location/research-commons/"},
 {"id":"uw-symposium-formats","title":"More Than a Research Poster","category":"Campus events","place":"Husky Union Building","fact":"UW's annual Undergraduate Research Symposium includes poster and oral presentations as well as performing arts and visual arts and design sessions. The HUB is a game information stop, not a promise of a particular session venue.","question":"Which other format is part of the symposium?","options":["Performing arts","Vehicle racing","Parking inspections"],"answer":0,"source":"https://www.washington.edu/urs/about/"},
 {"id":"uw-commons-poster-review","title":"Review an Imaginary Poster","category":"Research","place":"The Quad","fiction":true,"fact":"A fictional student team has counted visitors to a pretend exhibit. Help them present invented results without confusing a count with a conclusion. This is not a real study, consultation, symposium entry or academic credit.","exercise":[{"question":"On three fictional days the team counts 12, 18 and 15 visits. What is the total?","options":["35","45","55"],"answer":1,"explain":"The synthetic counts sum to 45."},{"question":"A chart starts its vertical axis at 11 and makes a change from 12 to 18 look huge. What is a clearer choice for this bar chart?","options":["Hide the scale","Remove the lower count","Show the scale starting at zero"],"answer":2,"explain":"A zero baseline makes bar lengths comparable."},{"question":"What should the caption say about these numbers?","options":["They are invented practice data, not observations of real people","They prove every student attended","They are an official UW report"],"answer":0,"explain":"Explicitly label simulated data so it cannot be mistaken for real findings."}]},
 {"id":"uw-nme-degree-option","title":"Engineering at the Nanoscale","category":"Research","place":"Paul G. Allen Center","fact":"UW electrical and computer engineering students can pursue a nanoscience and molecular engineering option within their degree, with topics including electronic and photonic devices. The Allen Center is a game information stop only.","question":"What is the focus of this degree option?","options":["Campus athletics","Nanoscience and molecular engineering","Library cataloging"],"answer":1,"source":"https://www.ece.uw.edu/nanoscience-and-molecular-engineering-option/"},
 {"id":"uw-maf-instruments","title":"A Closer Look at Materials","category":"Research","place":"Odegaard Undergraduate Library","fact":"UW's Molecular Analysis Facility provides researchers with tools for examining materials, including microscopy and spectroscopy. The library is a game information stop, not the facility or an invitation to use its equipment.","question":"Which tools help researchers characterize materials at MAF?","options":["Microscopy and spectroscopy instruments","Rowing shells","Library book scanners"],"answer":0,"source":"https://nni.nano.uw.edu/measure/"},
 {"id":"uw-nano-scale-review","title":"Review a Fictional Microscopy Notebook","category":"Research","place":"The Quad","fiction":true,"fact":"A fictional student team is checking simulated measurements before presenting a materials poster. No real sample handling, laboratory access, equipment operation or academic credit is involved.","exercise":[{"question":"A fictional image shows a feature 200 nanometers long. How many micrometers is that?","options":["2","0.2","20"],"answer":1,"explain":"One micrometer equals 1,000 nanometers, so 200 / 1,000 = 0.2."},{"question":"Three synthetic readings are 90, 100 and 110 nanometers. What is their mean?","options":["90 nm","300 nm","100 nm"],"answer":2,"explain":"(90 + 100 + 110) / 3 = 100 nanometers."},{"question":"Two simulated samples look similar. What is the defensible conclusion?","options":["Report the observations and uncertainty; more evidence is needed to identify composition","They must have exactly the same composition","The images are official UW research results"],"answer":0,"explain":"Appearance alone does not identify composition. Label all data as synthetic."}]}
];
// Directly adapted from Gwanak tour.js routeProg (blob 1a934fa0902e5bef400b2d58c1711ec6aa6a7a91).
export function routeProg(R,stamps){return R.stops.filter(s=>stamps[s]).length;}
export const RALLIES=[
 {id:'welcome',name:'Welcome Week Walk',story:'Fictional activity: prepare a welcome-week field notebook by collecting three campus stamps.',stops:['quad','odegaard','hub-rso']},
 {id:'research',name:'Postdoc Poster Trail',story:'Fictional activity: collect two computing-site stamps and complete the research symposium quiz to prepare a mock poster. No real lab access or event registration is implied.',stops:['allen-center','gates-center','symposium']},
 {id:'campus-connections',name:'Campus Connections',story:'Fictional activity: build a campus resource notebook by learning about student groups and research mentors. This is not an official event or application.',stops:['rso-fair','hub-rso','research-opportunities']},
 {"id":"neighborhood-notebook","name":"The Neighborhood Notebook","story":"Fictional activity: a student zine editor wants a three-stop field report. Find the art-fair history on The Ave, follow the old railway corridor, and finish at University Village. The editor has promised to pay in exposure. Again. No real event or business affiliation is implied.","stops":["ave-streetfair","burke-rail-trail","uvillage-open-air"]},
 {"id":"campus-resource-rally","name":"The Three-Stop Field Guide","story":"Fictional activity: a new Husky is assembling a pocket guide to research, libraries and the arts. Collect the three stamps before the guide goes to imaginary print. No official advising, theater booking or library access is implied.","stops":["allen-library-legacy","mary-gates-advising","meany-stages"]},
 {"id":"uw-math-pattern-trail","name":"Husky Pattern Lab","story":"Fictional activity: explore UW mathematics enrichment and peer-learning resources at existing map stops, then solve a short pattern and proof challenge on the Quad. No enrollment or academic credit.","stops":["uw-math-circle-patterns","uw-math-study-peer","uw-math-puzzle-review"]},
 {"id":"uw-commons-poster-trail","name":"Husky Research Commons","story":"Fictional activity: learn about collaborative study and presentation formats at existing campus information stops, then review a synthetic exhibit chart on the Quad. No real research participation or registration is offered.","stops":["uw-research-commons-collaboration","uw-symposium-formats","uw-commons-poster-review"]},
 {"id":"uw-nanoscale-notebook-trail","name":"Husky Nanoscale Notebook","story":"Fictional activity: discover nanoscale engineering and materials characterization at existing information stops, then review invented measurements on the Quad. No real laboratory entry or enrollment is implied.","stops":["uw-nme-degree-option","uw-maf-instruments","uw-nano-scale-review"]}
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
 const title=create('h2','Husky History Codex'),status=create('p'),body=create('section'),back=create('button','All cards'),close=create('button','Close');close.type=back.type='button';close.onclick=()=>dialog.close();const questBack=create('button','Back to campus quests');questBack.type='button';questBack.hidden=true;questBack.onclick=()=>{routeList();routes.focus?.({preventScroll:true})};const routes=create('button','Campus quests');routes.type='button';routes.onclick=routeList;const guidance=create('p');guidance.setAttribute('role','status');const resume=create('button','Next quest step');resume.type='button';resume.onclick=()=>{const card=next();if(card)detail(card,true)};title.tabIndex=-1;title.setAttribute('autofocus','');dialog.append(title,status,routes,guidance,resume,filters,body,questBack,back,close);document.body.append(dialog);
 const available=card=>!card.place||landmarks.some(p=>p.name===card.place);
 const visited=card=>!card.place||progress.state.visited.includes(card.place);
 const canEarn=card=>available(card)&&visited(card);
 const instruction=card=>stamps[card.id]?'Collected':!available(card)?'Map stop unavailable in this build':!visited(card)?'Visit '+card.place+' to earn its stamp':'Ready to answer';
 function refreshGuidance(){
  const card=next();resume.hidden=!card;
  guidance.textContent=!active?'':active.name+' · '+(card?(card.place&&!visited(card)?'Visit '+card.place:'Answer '+card.title):routeProg(active,stamps)===active.stops.length?'Quest complete!':'Remaining map stop unavailable in this build');
 }
 function routeList(focusRouteId){questBack.hidden=true;refreshStamps();filters.hidden=true;cardRows=[];refreshGuidance();body.replaceChildren();back.hidden=false;status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';
  for(const route of RALLIES){const row=create('div');row.className='gm-sec';const n=routeProg(route,stamps);row.append(create('h3',route.name),create('p',route.story),create('p',n+' / '+route.stops.length+' stamps'+(n===route.stops.length?' · Quest complete!':'')));
   const follow=create('button',active===route?'Stop following':'Follow '+route.name);follow.type='button';follow.setAttribute('aria-pressed',String(active===route));follow.onclick=()=>{setActive(active===route?null:route);routeList(route.id)};row.append(follow);
   for(const id of route.stops){const card=LORE.find(c=>c.id===id);const b=create('button',(stamps[id]?'✓ ':'')+card.title);b.type='button';b.onclick=()=>detail(card,true);row.append(b,create('p',card.place?card.place+' · '+(stamps[id]?'Collected':instruction(card)):'Knowledge quiz'));}body.append(row);if(focusRouteId===route.id)follow.focus?.({preventScroll:true});}
 }
 function home(){questBack.hidden=true;refreshStamps();filters.hidden=false;cardRows=[];refreshGuidance();body.replaceChildren();status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';back.hidden=true;
  for(const card of LORE){const row=create('div');row.className='gm-sec';const button=create('button',(stamps[card.id]?'✓ ':'')+card.title);button.type='button';button.onclick=()=>detail(card);row.append(button,create('p',card.category+(card.fiction?' · Fictional game activity':'')+(card.place?' · '+instruction(card):'') ));body.append(row);cardRows.push([card,row]);}applyFilter();
 }
 // Staged review adapted from UW PR #82 (6d357e3), inspired by SNU researchgames.js.
 function grant(card,feedback,continuation){
  refreshStamps();
  if(!stamps[card.id]&&!canEarn(card)){feedback.textContent='Correct! '+instruction(card)+'.';return false;}
  const earned=!stamps[card.id];stamps[card.id]=true;save();refreshGuidance();
  feedback.textContent=earned?'Correct! History stamp collected.':'Correct! Stamp already collected.';
  status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';
  continuation.hidden=!(active?.stops.includes(card.id)&&next());return true;
 }
 function exercise(card,feedback,continuation){
  const panel=create('section');body.append(panel,feedback,continuation);let step=0;
  function draw(moveFocus=false){
   panel.replaceChildren();const q=card.exercise[step];let answered=false;
   const prompt=create('h4',q.question);prompt.tabIndex=-1;
   panel.append(create('p','Review '+(step+1)+' / '+card.exercise.length),prompt);
   const choices=[];
   for(const [i,opt] of q.options.entries()){
    const b=create('button',opt);b.type='button';b.style.display='block';b.style.margin='6px 0';choices.push(b);panel.append(b);
    b.onclick=()=>{
     if(answered)return;
     if(i!==q.answer){feedback.textContent='Not quite. Check the reasoning and try again.';return;}
     refreshStamps();
     if(!stamps[card.id]&&!canEarn(card)){feedback.textContent=instruction(card)+'.';return;}
     const final=step===card.exercise.length-1;
     if(final&&!grant(card,feedback,continuation))return;
     answered=true;choices.forEach(x=>x.disabled=true);
     feedback.textContent=final?q.explain+' '+feedback.textContent:q.explain;
     if(final){if(!continuation.hidden)continuation.focus?.({preventScroll:true});else{feedback.tabIndex=-1;feedback.focus?.({preventScroll:true});}return;}
     const more=create('button','Next review');more.type='button';more.onclick=()=>{if(more.disabled)return;more.disabled=true;step++;feedback.textContent='';draw(true)};panel.append(more);more.focus?.({preventScroll:true});
    };
   }
   if(moveFocus)prompt.focus?.({preventScroll:true});
  }draw();
 }
 function detail(card,fromQuest=false){questBack.hidden=!fromQuest;refreshStamps();filters.hidden=true;cardRows=[];refreshGuidance();body.replaceChildren();back.hidden=false;
  const heading=create('h3',card.title);heading.tabIndex=-1;body.append(heading,create('p',card.fiction?'Fictional game activity: '+card.fact:'Real campus fact: '+card.fact));
  if(card.source){const a=create('a','Source: '+new URL(card.source).hostname);a.href=card.source;a.target='_blank';a.rel='noopener noreferrer';body.append(a);}
  const feedback=create('p');feedback.setAttribute('role','status');
  const continuation=create('button','Continue followed quest');continuation.type='button';continuation.hidden=true;
  continuation.onclick=()=>{refreshStamps();const target=next();if(target)detail(target,true);else continuation.hidden=true;};
  if(card.exercise){exercise(card,feedback,continuation);heading.focus?.({preventScroll:true});return;}
  body.append(create('h4',card.question));
  for(const [i,opt] of card.options.entries()){const b=create('button',opt);b.type='button';b.style.display='block';b.style.margin='6px 0';b.onclick=()=>{if(i!==card.answer){feedback.textContent='Not quite. Read the story and try again.';return;}if(grant(card,feedback,continuation)){if(!continuation.hidden)continuation.focus?.({preventScroll:true});else{feedback.tabIndex=-1;feedback.focus?.({preventScroll:true});}}};body.append(b);}body.append(feedback,continuation);heading.focus?.({preventScroll:true});}

 const focusHome=()=>{const touch=globalThis.matchMedia?.('(pointer: coarse), (any-pointer: coarse)')?.matches;(touch?title:search).focus?.({preventScroll:true})};
 back.onclick=()=>{home();focusHome()};
 return {open(){home();if(!dialog.open)dialog.showModal();focusHome()},get count(){return Object.keys(stamps).length},get nextTarget(){const card=next();return card?.place&&!visited(card)?landmarks.find(p=>p.name===card.place)||null:null}};
}
