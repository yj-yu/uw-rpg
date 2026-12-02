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
 {"id":"rso-fair","title":"Find Your People","category":"Campus life","place":"The Quad","fact":"The 2026 Student Activities Fair took place on September 30 and October 1 in Red Square and the Quad. Registered student organizations use the fair to meet prospective members during Dawg Daze.","question":"What is the fair mainly for?","options":["Course registration","Meeting student organizations","Graduation rehearsals"],"answer":1,"source":"https://hub.washington.edu/whats-happening/hub-events/student-activities-fair/"},
 {"id":"huskylink","title":"Beyond the Club Tables","category":"Campus life","place":"The Quad","fact":"HuskyLink is a UW platform where registered student groups share activities and connect with the campus community.","question":"Which platform helps you find student organizations?","options":["MyPlan","Canvas","HuskyLink"],"answer":2,"source":"https://hub.washington.edu/get-involved/sao/rso-registration/"},
 {"id":"reading-room","title":"A Quiet Place to Think","category":"Academics","place":"Suzzallo Library","fact":"The Suzzallo Reading Room is on the third floor. UW Libraries also offers research assistance at the Allen North information desk.","question":"Where is the Suzzallo Reading Room?","options":["Third floor","Basement","First floor"],"answer":0,"source":"https://lib.uw.edu/location/suzzallo-and-allen-libraries/"},
 {"id":"research-symposium","title":"From Notebook to Poster","category":"Research","place":"Suzzallo Library","fact":"The May 15, 2026 Undergraduate Research Symposium included presentations across campus, including the Allen Library Research Commons.","question":"Which nearby space was a symposium venue?","options":["University Village","Allen Library Research Commons","Husky Stadium"],"answer":1,"source":"https://www.washington.edu/urs/visitors/"},
 {"id":"field-note","title":"The Missing Research Note","category":"Research","place":"Suzzallo Library","fiction":true,"fact":"Fictional game activity: a student has misplaced notes for a simulated poster. You find conflicting observations in the notebook. Prepare a trustworthy field note before the imaginary presentation.","question":"How should you handle the conflicting observations?","options":["Erase the inconvenient result","Invent a replacement result","Keep both observations and describe the uncertainty"],"answer":2},
 {"id":"research-opportunities","title":"Find a Research Mentor","category":"Research","place":"The Quad","fact":"UW's Office of Undergraduate Research maintains a database of projects recruiting undergraduates in Seattle. It is a starting point, not a complete list of available projects.","question":"What is a useful first step in finding a project?","options":["Browse research opportunities and learn about potential mentors","Send the same message to every professor","Assume the database contains every project"],"answer":0,"source":"https://www.washington.edu/undergradresearch/find/"},
 {"id":"research-cafe","title":"Research Over Coffee","category":"Campus life","place":"The Quad","fact":"Research Café brings UW undergraduates together to exchange research experiences and questions. The autumn 2026 sessions were scheduled at Mary Gates Hall, suite 171. The Quad is only this game's information stop.","question":"What is the purpose of Research Café?","options":["A compulsory final exam","Meeting peers and discussing research","Applying for a parking permit"],"answer":1,"source":"https://www.washington.edu/undergradresearch/student-resources/research-cafe/"},
 {"id":"research-commons","title":"A Place to Collaborate","category":"Research","place":"Suzzallo Library","fact":"The Research Commons in Allen Library South provides collaborative study space and hosts research support, workshops and presentations. The game's library stamp represents the nearby library complex.","question":"Where is the actual Research Commons?","options":["The Quad","Husky Stadium","Allen Library South, ground floor"],"answer":2,"source":"https://lib.uw.edu/location/research-commons/"},
 {"id":"poster-review","title":"Reviewer Two Returns","category":"Research","place":"Suzzallo Library","fiction":true,"fact":"A fictional lab group asks you to review a simulated poster. Choose a concrete revision for each of three reviewer comments. No real study, data or academic credit is involved.","exercise":[{"question":"The chart has no units. What revision helps readers?","options":["Label the axes and give the measurement units","Make the chart brighter","Remove the chart caption"],"answer":0,"explain":"Clear labels allow readers to interpret the result."},{"question":"Only one trial is reported. What can you honestly say?","options":["Claim ten trials were run","Report the single trial and propose further replication","Hide the sample size"],"answer":1,"explain":"Distinguish observed results from planned work."},{"question":"The poster does not mention a limitation. How do you respond?","options":["Say the method has no limitations","Promise a perfect result next time","Describe the limitation and narrow the claim"],"answer":2,"explain":"A bounded claim is more informative than an unsupported one."}]},
 {"id":"special-collections","title":"Inside the Archives","category":"History","place":"Suzzallo Library","fact":"UW Libraries preserves historical photographs, manuscripts and rare books in Special Collections, located below ground in Allen Library South. The game stamp is earned at the library approach; it does not represent entry to the reading room.","question":"Where is the actual Special Collections department?","options":["The Quad","Allen Library South basement","Husky Stadium"],"answer":1,"source":"https://lib.uw.edu/location/special-collections/"},
 {"id":"data-stewardship","title":"Keep the Research Traceable","category":"Research","place":"Suzzallo Library","fact":"UW Libraries offers research data consultations covering topics such as planning data management, citing datasets and sharing research outputs. This is a library information stop in the game, not a booked consultation.","question":"Which topic can the Libraries data services team help with?","options":["Assigning final grades","Approving parking permits","Planning how research data will be managed"],"answer":2,"source":"https://lib.uw.edu/research-services/data-services/research-data-management/"},
 {"id":"archive-exhibit-review","title":"The Mystery of the Unlabeled Photograph","category":"Research","place":"Suzzallo Library","fiction":true,"fact":"Fictional archive challenge: an imaginary campus exhibit has a photograph with an uncertain date and a simulated dataset with missing documentation. Review the exhibit notes before they are published. No real collection item, access permission or academic credit is implied.","exercise":[{"question":"The photograph has no date. What should the caption say?","options":["Date unknown; record the evidence used to estimate it","Choose a plausible date and present it as certain","Delete the source information"],"answer":0,"explain":"Record uncertainty rather than converting an estimate into a fact."},{"question":"A dataset uses unexplained column names. What should accompany it?","options":["Only a colorful chart","A data dictionary describing each field and unit","A made-up summary"],"answer":1,"explain":"Documentation allows another researcher to understand the fields."},{"question":"A historical photo has unclear reuse permission. What is the next step?","options":["Publish it without checking","Remove the creator credit","Check the rights statement and request permission if necessary"],"answer":2,"explain":"Attribution and permission are separate questions."}]},
 {"id":"suzzallo-centennial","title":"A Century of Suzzallo","category":"Campus events","place":"Suzzallo Library","fact":"UW Libraries marks Suzzallo's centennial during the 2026–2027 academic year with activities such as exhibitions, tours and concerts. This card is a commemorative game stop, not a reservation or event schedule.","question":"Which anniversary is UW Libraries celebrating?","options":["50th","100th","150th"],"answer":1,"source":"https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/"},
 {"id":"uw-open-access","title":"Research Beyond the Paywall","category":"Research","place":"Suzzallo Library","fact":"UW Libraries helps eligible authors share publications in ResearchWorks under the university's open access policy and find suitable repositories. The policy does not make every copyrighted work free to reuse.","question":"What can UW Libraries help eligible authors do?","options":["Remove all copyright restrictions","Guarantee journal acceptance","Deposit eligible publications in ResearchWorks"],"answer":2,"source":"https://lib.uw.edu/research-services/publishing/open-access/"},
 {"id":"uw-research-ethics","title":"Before the First Interview","category":"Research","place":"The Quad","fact":"UW's undergraduate research ethics guidance directs researchers working with people to the Human Subjects Division and researchers working with animals to the Office of Animal Welfare. The Quad is a game information stop, not the location of those offices.","question":"Where does UW direct researchers working with human participants?","options":["Human Subjects Division","Campus parking office","University Book Store"],"answer":0,"source":"https://www.washington.edu/undergradresearch/student-resources/ethics/"},
 {"id":"uw-responsible-study","title":"The Study That Has to Wait","category":"Research","place":"Suzzallo Library","fiction":true,"fact":"Fictional research exercise: a simulated student team wants to interview campus volunteers and publish a report. Help the team prepare responsibly. No actual participant data, research approval or academic credit is involved.","exercise":[{"question":"A teammate wants to recruit interviewees before checking research requirements. What should you do?","options":["Recruit immediately","Pause and consult the appropriate research ethics office","Assume a classroom project is always exempt"],"answer":1,"explain":"The team should establish the applicable requirements before recruitment."},{"question":"The mock dataset contains names and email addresses that are unnecessary for the report. What is the better plan?","options":["Publish the entire file","Copy it to a public chat","Minimize identifiable data and follow the approved handling plan"],"answer":2,"explain":"Only collect and share what is necessary and permitted."},{"question":"A teammate found a published figure online. What should happen before reuse?","options":["Check its license or permission and give proper credit","Assume all online figures are public domain","Remove the original caption and claim authorship"],"answer":0,"explain":"Access, reuse rights and attribution are different issues."}]}
];
const KEY='uw-campus-codex-v1';

// SNU tour.js ROUTES stop-ID pattern, reviewed blob 1a934fa0902e5bef400b2d58c1711ec6aa6a7a91.
// Original UW routes and content; SNU jobquests/rpg-story and KAIST lore inform the adaptation.
// Keep the existing flat stamp save; no parallel progression or rewards.
export const ROUTES=[
 {id:'welcome',name:'Welcome to the Quad',sub:'Fictional orientation stamp rally',stops:['quad','rso-fair','huskylink'],badge:'Campus Connector'},
 {id:'research',name:'Research Notebook',sub:'Fictional research stamp rally',stops:['reading-room','research-symposium','field-note'],badge:'Research Notebook Complete'},
 {id:'research-community',name:'From Mentor to Poster',sub:'Fictional research community stamp rally',stops:['research-opportunities','research-cafe','research-commons','poster-review'],badge:'Research Community Builder'},
 {id:'archives',name:'Archive Detective',sub:'Fictional library research stamp rally',stops:['special-collections','data-stewardship','archive-exhibit-review'],badge:'Evidence Keeper'},
 {id:'responsible-scholarship',name:'Responsible Scholarship',sub:'Fictional research ethics stamp rally',stops:['uw-research-ethics','uw-open-access','uw-responsible-study'],badge:'Responsible Researcher'}
];
export function mountCodex({progress,landmarks}){
 const create=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 // Preserve stamps from other UW feature builds and concurrent tabs without counting unknown cards.
 // The flat v1 save format is unchanged. Only true stamp values with safe stable IDs are retained.
 const readStamps=()=>{const s=JSON.parse(localStorage.getItem(KEY)||'{}');const out=Object.create(null);
  if(s&&typeof s==='object'&&!Array.isArray(s))for(const [id,value] of Object.entries(s))if(value===true&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(id))out[id]=true;
  return out;};
 let saved=Object.create(null);try{saved=readStamps()}catch{}
 const stamps=Object.create(null);
 const syncKnown=()=>{for(const card of LORE)if(saved[card.id]===true)stamps[card.id]=true;};
 syncKnown();
 // Refresh on reopening and returning to a rally; reading does not rewrite the v1 save.
 const refreshStamps=()=>{try{saved=Object.assign(Object.create(null),saved,readStamps());syncKnown();}catch{}};
 const save=()=>{try{let latest;try{latest=readStamps()}catch(e){if(!(e instanceof SyntaxError))throw e;latest=Object.create(null);}
  saved=Object.assign(Object.create(null),saved,latest,stamps);localStorage.setItem(KEY,JSON.stringify(saved));syncKnown();
 }catch{}};
 const names=Array.isArray(landmarks)?new Set(landmarks.map(l=>l.name)):null;
 // Preview fallback: Red Square is the mapped approach to the library.
 const target=c=>!c.place?null:(!names||names.has(c.place))?c.place:c.place==='Suzzallo Library'&&names.has('Red Square')?'Red Square':null;
 const visited=c=>!c.place||!!target(c)&&progress.state.visited.includes(target(c));
 const available=c=>!c.place||!!target(c)||stamps[c.id]===true;
 const visitLabel=c=>target(c)==='Red Square'?'Red Square (library approach)':target(c)||c.place;
 const hint=c=>!c.place||stamps[c.id]?'':!available(c)?' · Not a discovery target on this map':!visited(c)?' · Visit '+visitLabel(c)+' to earn its stamp':'';
 const dialog=create('dialog');dialog.id='campus-codex';dialog.setAttribute('aria-label','Husky History Codex');dialog.style.width='min(620px,94vw)';
 const title=create('h2','Husky History Codex'),status=create('p'),body=create('section'),back=create('button','All cards'),close=create('button','Close');
 close.type=back.type='button';close.onclick=()=>dialog.close();dialog.append(title,status,body,back,close);document.body.append(dialog);
 const byId=id=>LORE.find(c=>c.id===id),count=()=>LORE.filter(c=>stamps[c.id]).length;
 const updateStatus=()=>{status.textContent=count()+' / '+LORE.length+' history stamps';};
 let filter='All';
 function home(){refreshStamps();body.replaceChildren();updateStatus();back.hidden=true;
  const filters=create('div');filters.className='gm-sec';
  const label=create('label','Filter cards '),select=create('select');select.setAttribute('aria-label','Filter codex cards');
  for(const category of ['All',...new Set(LORE.map(c=>c.category))]){const o=create('option',category);o.value=category;select.append(o);}
  select.value=filter;select.onchange=()=>{filter=select.value;home();};label.append(select);filters.append(label);body.append(filters);
  const routes=create('div');routes.className='gm-sec';routes.append(create('h3','Campus stamp rallies'));
  for(const route of ROUTES){const n=route.stops.filter(id=>stamps[id]).length;const b=create('button',route.name+' · '+n+'/'+route.stops.length);b.type='button';b.onclick=()=>routeView(route);routes.append(b);}
  body.append(routes);
  for(const c of LORE){if(filter!=='All'&&c.category!==filter)continue;
   const row=create('div');row.className='gm-sec';const b=create('button',(stamps[c.id]?'✓ ':'')+c.title);b.type='button';b.onclick=()=>detail(c);
   row.append(b,create('p',c.category+(c.fiction?' · Fictional game activity':' · Real UW fact')+hint(c)));body.append(row);}
 }
 function routeView(route){refreshStamps();body.replaceChildren();back.hidden=false;updateStatus();body.append(create('h3',route.name),create('p',route.sub+' — not an official UW activity.'));
  const n=route.stops.filter(id=>stamps[id]).length;body.append(create('p',n===route.stops.length?'✓ Rally complete: '+route.badge:n+' / '+route.stops.length+' stamps collected'));
  for(const id of route.stops){const c=byId(id);const b=create('button',(stamps[id]?'✓ ':'')+c.title);b.type='button';b.onclick=()=>detail(c,route);body.append(b,create('p',hint(c)||'Stamp ready or collected'));}
 }
 // Adapt the staged feedback pattern from SNU researchgames.js reviewerGame (blob d545e9dd4a67b08538caca1818bb4eb208b56593).
 // The original canvas MiniGames, global RPG and timers are not available here. Use the existing codex dialog and stamp key.
 function exercise(c,route){
  const panel=create('section'),feedback=create('p');feedback.setAttribute('role','status');
  body.append(panel,feedback);let step=0;
  function draw(){panel.replaceChildren();const q=c.exercise[step];if(!q)return;
   panel.append(create('p','Review '+(step+1)+' / '+c.exercise.length),create('h4',q.question));
   const choices=[];let answered=false;
   for(const [i,opt] of q.options.entries()){const b=create('button',opt);b.type='button';b.style.display='block';b.style.margin='6px 0';choices.push(b);panel.append(b);
    b.onclick=()=>{if(answered)return;if(i!==q.answer){feedback.textContent='Try a more specific, honest revision.';return;}
     if(!stamps[c.id]&&!visited(c)){feedback.textContent=available(c)?'Visit '+visitLabel(c)+' before completing this exercise.':'This exercise is not available on the current map.';return;}
     answered=true;choices.forEach(x=>x.disabled=true);feedback.textContent=q.explain;
     const final=step===c.exercise.length-1;
     if(final){if(stamps[c.id])feedback.textContent+=' Stamp already collected.';else{stamps[c.id]=true;save();updateStatus();feedback.textContent+=' Research stamp collected.';}return;}
     const next=create('button','Next review');next.type='button';next.onclick=()=>{if(next.disabled)return;next.disabled=true;step++;feedback.textContent='';draw();};panel.append(next);
    };}
  }draw();
 }
 function detail(c,route){refreshStamps();updateStatus();body.replaceChildren();back.hidden=false;body.append(create('h3',c.title),create('p',c.fiction?'Fictional game activity':'Real UW fact'),create('p',c.fact));
  if(c.source){const a=create('a','Source: '+new URL(c.source).hostname);a.href=c.source;a.target='_blank';a.rel='noopener noreferrer';body.append(a);}
  if(route){const r=create('button','Back to '+route.name);r.type='button';r.onclick=()=>routeView(route);body.append(r);}
  if(c.exercise){exercise(c,route);return;}
  body.append(create('h4',c.question));const feedback=create('p');feedback.setAttribute('role','status');
  for(const [i,opt] of c.options.entries()){const b=create('button',opt);b.type='button';b.style.display='block';b.style.margin='6px 0';b.onclick=()=>{
   if(i!==c.answer){feedback.textContent='Not quite. Read the story and try again.';return;}
   if(stamps[c.id]){feedback.textContent='Correct! Stamp already collected.';return;}
   if(!available(c)){feedback.textContent='Correct! This stamp is not available on the current map.';return;}
   if(!visited(c)){feedback.textContent='Correct! Visit '+visitLabel(c)+' before collecting this stamp.';return;}
   stamps[c.id]=true;save();feedback.textContent='Correct! History stamp collected.';updateStatus();
  };body.append(b);}body.append(feedback);}
 back.onclick=home;
 return {open(){home();if(!dialog.open)dialog.showModal()},get count(){return count()}};
}
