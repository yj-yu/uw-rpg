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

];
// Directly adapted from Gwanak tour.js routeProg (blob 1a934fa0902e5bef400b2d58c1711ec6aa6a7a91).
export function routeProg(R,stamps){return R.stops.filter(s=>stamps[s]).length;}
export const RALLIES=[
 {id:'welcome',name:'Welcome Week Walk',story:'Fictional activity: prepare a welcome-week field notebook by collecting three campus stamps.',stops:['quad','odegaard','hub-rso']},
 {id:'research',name:'Postdoc Poster Trail',story:'Fictional activity: collect two computing-site stamps and complete the research symposium quiz to prepare a mock poster. No real lab access or event registration is implied.',stops:['allen-center','gates-center','symposium']}
];
// Gwanak tour.js nextStop: first unfinished mapped stop; UW also supports knowledge-only cards.
export function nextRallyCard(route,stamps,landmarks){
 if(!route)return null;
 const id=route.stops.find(s=>!stamps[s]&&LORE.some(c=>c.id===s&&(!c.place||landmarks.some(p=>p.name===c.place))));
 return LORE.find(c=>c.id===id)||null;
}
const KEY='uw-campus-codex-v1',ACTIVE='uw-campus-codex-active-v1';
export function mountCodex({progress,landmarks=[]}){
 const create=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 let stamps={};try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');if(s&&typeof s==='object')for(const card of LORE)if(s[card.id]===true)stamps[card.id]=true;}catch{}
 let active=null;try{active=RALLIES.find(r=>r.id===localStorage.getItem(ACTIVE))||null;}catch{}
 const setActive=route=>{active=route;try{localStorage.setItem(ACTIVE,route?.id||'')}catch{}};
 const next=()=>nextRallyCard(active,stamps,landmarks);
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(stamps))}catch{}};
 const dialog=create('dialog');dialog.id='campus-codex';dialog.setAttribute('aria-label','Husky History Codex');dialog.style.width='min(620px,94vw)';
 const title=create('h2','Husky History Codex'),status=create('p'),body=create('section'),back=create('button','All cards'),close=create('button','Close');close.type=back.type='button';close.onclick=()=>dialog.close();const routes=create('button','Campus quests');routes.type='button';routes.onclick=routeList;const guidance=create('p');guidance.setAttribute('role','status');const resume=create('button','Next quest step');resume.type='button';resume.onclick=()=>{const card=next();if(card)detail(card)};dialog.append(title,status,routes,guidance,resume,body,back,close);document.body.append(dialog);
 const available=card=>!card.place||landmarks.some(p=>p.name===card.place);
 const visited=card=>!card.place||progress.state.visited.includes(card.place);
 const canEarn=card=>available(card)&&visited(card);
 const instruction=card=>!available(card)?'Map stop unavailable in this build':!visited(card)?'Visit '+card.place+' to earn its stamp':'Ready to answer';
 function refreshGuidance(){
  const card=next();resume.hidden=!card;
  guidance.textContent=!active?'':active.name+' · '+(card?(card.place&&!visited(card)?'Visit '+card.place:'Answer '+card.title):routeProg(active,stamps)===active.stops.length?'Quest complete!':'Remaining map stop unavailable in this build');
 }
 function routeList(){refreshGuidance();body.replaceChildren();back.hidden=false;status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';
  for(const route of RALLIES){const row=create('div');row.className='gm-sec';const n=routeProg(route,stamps);row.append(create('h3',route.name),create('p',route.story),create('p',n+' / '+route.stops.length+' stamps'+(n===route.stops.length?' · Quest complete!':'')));
   const follow=create('button',active===route?'Stop following':'Follow '+route.name);follow.type='button';follow.onclick=()=>{setActive(active===route?null:route);routeList()};row.append(follow);
   for(const id of route.stops){const card=LORE.find(c=>c.id===id);const b=create('button',(stamps[id]?'✓ ':'')+card.title);b.type='button';b.onclick=()=>detail(card);row.append(b,create('p',card.place?card.place+' · '+(stamps[id]?'Collected':instruction(card)):'Knowledge quiz'));}body.append(row);}
 }
 function home(){refreshGuidance();body.replaceChildren();status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';back.hidden=true;
  for(const card of LORE){const row=create('div');row.className='gm-sec';const button=create('button',(stamps[card.id]?'✓ ':'')+card.title);button.type='button';button.onclick=()=>detail(card);row.append(button,create('p',card.category+(card.place?' · '+instruction(card):'') ));body.append(row);}
 }
 function detail(card){refreshGuidance();body.replaceChildren();back.hidden=false;body.append(create('h3',card.title),create('p','Real campus fact: '+card.fact));const a=create('a','Source: '+new URL(card.source).hostname);a.href=card.source;a.target='_blank';a.rel='noopener noreferrer';body.append(a,create('h4',card.question));const feedback=create('p');feedback.setAttribute('role','status');
  for(const [i,opt] of card.options.entries()){const b=create('button',opt);b.type='button';b.style.display='block';b.style.margin='6px 0';b.onclick=()=>{if(i!==card.answer){feedback.textContent='Not quite. Read the story and try again.';return;}if(!stamps[card.id]&&!canEarn(card)){feedback.textContent='Correct! '+instruction(card)+'.';return;}const earned=!stamps[card.id];stamps[card.id]=true;save();refreshGuidance();feedback.textContent=earned?'Correct! History stamp collected.':'Correct! Stamp already collected.';status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';};body.append(b);}body.append(feedback);}
 back.onclick=home;
 return {open(){home();if(!dialog.open)dialog.showModal()},get count(){return Object.keys(stamps).length},get nextTarget(){const card=next();return card?.place&&!visited(card)?landmarks.find(p=>p.name===card.place)||null:null}};
}
