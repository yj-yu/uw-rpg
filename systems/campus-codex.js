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
 // Existing mapped discovery targets and Gwanak tour.js stamp-rally interface; no new coordinates.
 {"id":"odegaard-recording","title":"The Quiet Recording Booth","category":"Libraries","place":"Odegaard Undergraduate Library","fact":"Odegaard's study facilities include a booth for recording sound, alongside spaces for group work.","question":"Which facility helps students record audio?","options":["A recording booth","A rowing dock","A bowling lane"],"answer":0,"source":"https://www.washington.edu/visit/campus-highlights-guide/"},
 {"id":"hub-bowling","title":"A Strike Between Lectures","category":"Campus life","place":"Husky Union Building","fact":"HUB Games operates a twelve-lane bowling alley inside the student union.","question":"How many bowling lanes does HUB Games have?","options":["Four","Twelve","Twenty-four"],"answer":1,"source":"https://hub.washington.edu/play/bowling/"},
 {"id":"allen-library-1990","title":"Room for Another Million Books","category":"Libraries","place":"Allen Library","fact":"Allen Library was completed in 1990 with space to shelve more than a million volumes.","question":"In which year was Allen Library completed?","options":["1926","1962","1990"],"answer":2,"source":"https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/"},
 // Reuse existing Gwanak tour.js-derived stamp and route interfaces; Seattle targets are unchanged.
 {"id":"odegaard-research-question","title":"A Question Worth Asking","category":"Research","place":"Odegaard Undergraduate Library","fact":"The Odegaard Writing and Research Center helps students refine research questions and locate relevant sources.","question":"What can the center help a student do?","options":["Reserve a stadium","Refine a research question","Register a robot"],"answer":1,"source":"https://lib.uw.edu/student-programs/student-guide/"},
 {"id":"allen-research-commons","title":"Find a Collaborator","category":"Research","place":"Allen Library","fact":"The Research Commons in the Suzzallo and Allen library complex offers technology-supported space for collaborative academic work.","question":"What is the Research Commons designed to support?","options":["Car maintenance","Swimming practice","Collaborative research work"],"answer":2,"source":"https://nstp.uw.edu/orientation/content-areas/husky-guide-web-version/campus-engagement/"},
 {"id":"gates-robotics","title":"Robots Need Teammates","category":"Research","place":"Bill & Melinda Gates Center","fact":"The Gates Center contains a shared robotics laboratory designed to support collaboration between robotics researchers.","question":"What research facility does the Gates Center house?","options":["A shared robotics laboratory","A rowing boathouse","An astronomical observatory"],"answer":0,"source":"https://www.cs.washington.edu/who-we-are/lab/facilities/"},
 // Original UW facts; existing Gwanak tour.js stamp pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"suzzallo-facade-scholars","title":"The Faculty's Stone Guest List","category":"Architecture","place":"Suzzallo Library","fact":"In 1923, UW faculty selected eighteen figures representing learning and culture for Suzzallo's facade. Sculptor Allan Clark made the figures in terra-cotta.","question":"Who chose the subjects for the eighteen facade figures?","options":["UW faculty","The rowing team","A fictional campus mayor"],"answer":0,"source":"https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/"},
 {"id":"allen-fossil-cast","title":"A Crocodile in the Library","category":"Research","place":"Allen Library","fact":"Allen South displays a cast of a prehistoric crocodile through an arrangement with the Burke Museum. The original animal measured about 28 feet in length.","question":"Which museum helped bring the fossil cast to the library?","options":["Henry Art Gallery","Burke Museum","A fictional dinosaur cafe"],"answer":1,"source":"https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/"},
 {"id":"mary-gates-physics-past","title":"The Hall That Changed Majors","category":"History","place":"Mary Gates Hall","fact":"Mary Gates Hall once housed physics. Following renovation, it reopened in 2000 as a center for undergraduate education.","question":"Which academic discipline formerly occupied Mary Gates Hall?","options":["Music","Law","Physics"],"answer":2,"source":"https://www.washington.edu/uaa/about/mary-gates-hall/"},
 // Gwanak tour.js stamp rally, using existing UW OSM-derived targets.
 {"id":"odegaard-wellness","title":"The Study Break","category":"Campus life","place":"Odegaard Undergraduate Library","fact":"Odegaard Library has a Wellness Room on its third floor where students can take a break from studying.","question":"What is the Wellness Room intended for?","options":["Taking a restorative break","Testing engines","Practicing rowing"],"answer":0,"source":"https://lib.uw.edu/locations-hours/spaces-technology/study-spaces/"},
 {"id":"hub-esports","title":"The Team Practice Room","category":"Student organizations","place":"Husky Union Building","fact":"The HUB Esports Lounge serves both casual players and the official UW competitive gaming teams as a practice space.","question":"Which teams practice at the lounge?","options":["Rowing teams","UW esports teams","Track relay teams"],"answer":1,"source":"https://hub.washington.edu/play/esports/"},
 {"id":"meany-studio","title":"The Small Stage","category":"Campus life","place":"Meany Hall","fact":"Meany's lower-level Studio Theatre is a black box performance space used by UW music, drama, dance and digital arts programs.","question":"What kind of theater is the Studio Theatre?","options":["Outdoor amphitheater","Cinema multiplex","Black box theater"],"answer":2,"source":"https://meanycenter.org/visit/venues/meany-hall-studio-theatre"},
 // Original UW resource facts; existing Gwanak tour.js stamp and rally UI.
 {"id":"odegaard-course-reserves","title":"The Textbook Budget Rescue","category":"Libraries","place":"Odegaard Undergraduate Library","fact":"Odegaard holds many physical textbooks for short-term borrowing through UW Libraries' course reserves.","question":"Where could a student look for an assigned textbook to borrow briefly?","options":["Course reserves","A football ticket booth","The campus motor pool"],"answer":0,"source":"https://lib.uw.edu/student-programs/student-guide/"},
 {"id":"hub-resource-maker","title":"A Button for the Big Day","category":"Student organizations","place":"Husky Union Building","fact":"The HUB's Student Organization Resource Center offers craft equipment, including button makers, to eligible registered student organizations.","question":"Which tool could an eligible student organization use to make wearable badges?","options":["A rowing ergometer","A button maker","A telescope"],"answer":1,"source":"https://hub.washington.edu/resources/"},
 {"id":"allen-commons-power","title":"The Battery at One Percent","category":"Research","place":"Allen Library","fact":"The Research Commons in Allen South has phone and laptop chargers available for use inside the library.","question":"Which item can help a researcher whose laptop battery is running low?","options":["A canoe paddle","A stage microphone","A laptop charger"],"answer":2,"source":"https://lib.uw.edu/locations-hours/spaces-technology/borrowing-technology-other-equipment/"},
 // Integrated UW content from #251 and #271; original sources retained.
 {"id":"suzzallo-carved-plants","title":"A Forest on the Bookshelves","category":"Architecture","place":"Suzzallo Library","fact":"The oak shelves in Suzzallo's Reading Room are crowned with carved designs of plants native to Washington, including trillium and salal.","question":"What inspired the carved decoration above the shelves?","options":["Railway timetables","Local plants","Computer circuits"],"answer":1,"source":"https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/"},
 {"id":"allen-special-collections","title":"The Memory Vault","category":"Research","place":"Allen Library","fact":"UW Libraries houses Special Collections in the basement of Allen South, preserving materials such as historical photographs, manuscripts and architectural drawings.","question":"Which material belongs in Special Collections?","options":["A live sports scoreboard","A bicycle rental fleet","Historical manuscripts"],"answer":2,"source":"https://lib.uw.edu/location/special-collections/"},
 {"id":"gates-campus-art","title":"An Art Gallery Among Algorithms","category":"Campus life","place":"Bill & Melinda Gates Center","fact":"The Allen School expanded its art collection into the Gates Center in 2019, featuring artists with ties to the University of Washington.","question":"What connects the artists in the Allen School collection?","options":["A connection to UW","A requirement to study robotics","A shared hometown"],"answer":0,"source":"https://www.cs.washington.edu/who-we-are/art-allen-school/"},
 {"id":"odegaard-tech-loan","title":"Borrow the Kit","category":"Campus life","place":"Odegaard Undergraduate Library","fact":"The Student Technology Loan Program has a pickup location in Odegaard and offers equipment such as laptops, cameras and audio gear.","question":"Which program lends equipment for student projects?","options":["Student Technology Loan Program","Campus parking services","University rowing team"],"answer":0,"source":"https://lib.uw.edu/locations-hours/spaces-technology/borrowing-technology-other-equipment/"},
 {"id":"hub-event-reservation","title":"Find a Room for the Club","category":"Student organizations","place":"Husky Union Building","fact":"Registered student organizations listed on HuskyLink can request HUB event space through the building's reservation system.","question":"What can a registered student organization request through the HUB reservation system?","options":["A course grade","An event space","A research grant"],"answer":1,"source":"https://hub.washington.edu/reserve/book-a-space/how-to-reserve/"},
 {"id":"mary-gates-career-coaching","title":"Practice the Pitch","category":"Academics","place":"Mary Gates Hall","fact":"UW's Career & Internship Center in Mary Gates Hall offers career coaching, including help with applications and interview preparation.","question":"Which activity can career coaching help with?","options":["Repairing a bicycle","Booking an athletics venue","Preparing for an interview"],"answer":2,"source":"https://iss.washington.edu/Campus%20Resources/"},
 // UW official student services; existing Gwanak-derived stamp UI, no new map targets.
 {"id":"odegaard-husky-id","title":"The Missing Husky Card","category":"Campus life","place":"Odegaard Undergraduate Library","fact":"Seattle's Husky Card Account and ID Center occupies the ground level of the Odegaard building, with an exterior entrance separate from the library.","question":"Where is the Seattle Husky Card office?","options":["Ground level of the Odegaard building","The stadium scoreboard","The Quad lawn"],"answer":0,"source":"https://hfs.uw.edu/about-hfs/services-operations/husky-card-services/"},
 {"id":"hub-student-legal","title":"Read Before You Sign","category":"Campus life","place":"Husky Union Building","fact":"Student Legal Services has an office in the HUB and offers legal consultations to eligible UW students.","question":"Which office helps eligible students with legal questions?","options":["The campus motor pool","Student Legal Services","The university rowing team"],"answer":1,"source":"https://hub.washington.edu/sls/"},
 {"id":"mary-gates-research-award","title":"A Little Help for Big Ideas","category":"Research","place":"Mary Gates Hall","fact":"The Mary Gates Endowment offers research and leadership scholarships for UW undergraduates.","question":"Which students are the research and leadership scholarships intended for?","options":["Only visiting professors","Only former university presidents","UW undergraduates"],"answer":2,"source":"https://expd.uw.edu/about-expd/faqs/"},
 // UW official campus services; original English facts on existing mapped stops.
 {"id":"hub-bike-repair","title":"A Flat Tire Before Class","category":"Campus life","place":"Husky Union Building","fact":"The ASUW Bike Shop is a student-operated bicycle repair service on the HUB's first floor, with an entrance on the north side.","question":"Which service is run by students at the HUB?","options":["A bicycle repair shop","A ferry terminal","A telescope observatory"],"answer":0,"source":"https://hub.washington.edu/about/in-the-hub/asuw-bike-shop/"},
 {"id":"odegaard-access-tools","title":"Make the Page Bigger","category":"Libraries","place":"Odegaard Undergraduate Library","fact":"Odegaard has assistive reading equipment including an electronic magnifier and a scanner at a height-adjustable table.","question":"Which tool can help enlarge printed text?","options":["A bicycle pump","An electronic magnifier","A rowing oar"],"answer":1,"source":"https://lib.uw.edu/location/odegaard-undergraduate-library/"},
 {"id":"allen-guest-research","title":"A Research Stop for Visitors","category":"Libraries","place":"Allen Library","fact":"The UW Libraries list visitor research computers on the ground floor of Allen North.","question":"Where are the visitor research computers listed?","options":["The HUB bike shop","The Quad lawn","Allen North ground floor"],"answer":2,"source":"https://lib.uw.edu/location/suzzallo-and-allen-libraries/"},
 // Gwanak tour.js fact/quiz/stamp pattern; UW official sources, exterior stops only.
 {"id":"mary-gates-honors-learning","title":"Learning Beyond the Major","category":"Academics","place":"Mary Gates Hall","fact":"UW Interdisciplinary Honors combines courses across fields with learning experiences outside class and reflection on those experiences.","question":"Which activity can count toward Honors experiential learning?","options":["Research outside the classroom","Buying a team jersey","Winning an arcade game"],"answer":0,"source":"https://honors.uw.edu/interdisciplinary-honors/"},
 {"id":"hub-tabletop-loan","title":"The Tabletop Lending Counter","category":"Campus life","place":"Husky Union Building","fact":"HUB Games lends board games for use inside the HUB. UW students and staff can check them out without a fee by showing a Husky Card.","question":"What can eligible borrowers show to check out a board game?","options":["A library map","A Husky Card","A concert poster"],"answer":1,"source":"https://hub.washington.edu/play/gaming/"},
 {"id":"allen-auditorium-talk","title":"A Stage for Ideas","category":"Libraries","place":"Allen Library","fact":"Allen North houses an auditorium that UW groups can reserve for university-related presentations.","question":"What is the Allen Auditorium used for?","options":["Boat storage","Vehicle repairs","University presentations"],"answer":2,"source":"https://lib.uw.edu/locations-hours/spaces-technology/meeting-conference-and-event-facilities/allen-auditorium/"},
 // Original UW campus-service facts; existing Gwanak tour.js fact/quiz/stamp pattern.
 {"id":"hub-lost-notebook","title":"The Lost Notebook","category":"Campus life","place":"Husky Union Building","fact":"The HUB serves as UW Seattle's central lost-property collection point. Its Information Desk handles the return of items after a claim is verified.","question":"Where can a verified lost-property claim be collected?","options":["The HUB Information Desk","A rowing dock","The cherry grove"],"answer":0,"source":"https://hub.washington.edu/campus-services/hub-lost-found/"},
 {"id":"odegaard-zoom-pods","title":"A Quiet Call Between Classes","category":"Libraries","place":"Odegaard Undergraduate Library","fact":"Odegaard offers sound-insulated Zoom pods for brief drop-in use. Unlike reservable study rooms, these booths are not booked in advance.","question":"How are the Zoom pods normally used?","options":["By reserving a semester-long desk","By dropping in for a short session","By joining the rowing team"],"answer":1,"source":"https://lib.uw.edu/locations-hours/spaces-technology/study-spaces/"},
 {"id":"allen-scholar-room","title":"A Shelf for the Dissertation","category":"Research","place":"Allen Library","fact":"The Scholar Study Room in Allen Library provides assigned shelving and lockers for eligible researchers, including doctoral candidates who have passed their general exams.","question":"What resources are available in the Scholar Study Room?","options":["A bicycle repair stand","A concert stage","Assigned bookshelves and lockers"],"answer":2,"source":"https://lib.uw.edu/locations-hours/spaces-technology/study-spaces/assigned-carrels-and-study-rooms/"},
 // Original English UW research and arts facts; reuse Gwanak tour.js exterior stamp pattern.
 {"id":"allen-guided-research","title":"Research Starts with a Question","category":"Research","place":"Paul G. Allen Center","fact":"The Allen School offers a guided research sequence: CSE 394 introduces research methods and CSE 494 lets students try a mentored project.","question":"Which course introduces computing research before the guided project?","options":["CSE 394","A rowing practice","A concert rehearsal"],"answer":0,"source":"https://www.cs.washington.edu/academics/undergraduate/research-opportunities/"},
 {"id":"gates-study-center","title":"The Whiteboard Rescue","category":"Academics","place":"Bill & Melinda Gates Center","fact":"The Allen School Study Center is in Gates Center room 128 and provides whiteboards, textbooks and space for individual and group study.","question":"Where is the Allen School Study Center?","options":["Husky Stadium","Gates Center room 128","The Quad lawn"],"answer":1,"source":"https://www.cs.washington.edu/academics/undergraduate/student-resources/study-center/"},
 {"id":"meany-arts-of-course","title":"An Audience for an Experiment","category":"Campus events","place":"Meany Hall","fact":"Through Arts of Course, Meany Center helps UW instructors connect live performances to their classes, including access to free tickets through participating courses.","question":"Which program connects performances with UW coursework?","options":["Purple Friday","MyPlan","Arts of Course"],"answer":2,"source":"https://meanycenter.org/engage/campus"},
 // Original UW facts and fictional rally; existing Gwanak tour.js pattern.
 {"id":"mary-gates-study-coaching","title":"A Calendar With No White Space","category":"Academics","place":"Mary Gates Hall","fact":"UW Academic Support Programs offers peer coaching to help students build study habits and plan their time.","question":"What can an academic success coach help you improve?","options":["Study strategies and time management","An engine's fuel injection","A rowing shell's hull"],"answer":0,"source":"https://www.polisci.washington.edu/news/2024/10/08/academic-support-programs-fall-quarter-updates-and-programs"},
 {"id":"allen-family-study","title":"A Study Space for Two Generations","category":"Campus life","place":"Allen Library","fact":"Allen South has a Family Study Room for student parents and caregivers, where children remain supervised by their accompanying adult.","question":"Who is the Family Study Room intended to support?","options":["Unaccompanied children","Student parents and caregivers","A fictional campus racing team"],"answer":1,"source":"https://lib.uw.edu/locations-hours/spaces-technology/study-spaces/"},
 {"id":"hub-table-tennis","title":"The Rally After the Rally","category":"Campus life","place":"Husky Union Building","fact":"HUB Games has two table tennis tables decorated with UW football and basketball court designs.","question":"Which game at the HUB uses paddles and a small ball across a table?","options":["Bowling","Billiards","Table tennis"],"answer":2,"source":"https://hub.washington.edu/play/table-tennis/"},
 // Original UW facts; Gwanak tour.js stamp rally pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"hub-rainy-dawg","title":"A Voice for Rainy Seattle","category":"Student organizations","place":"Husky Union Building","fact":"Rainy Dawg Radio began in 2001 as a campus station where UW students could develop broadcasting and music industry experience.","question":"Which student station began in 2001?","options":["Rainy Dawg Radio","Montlake Weather Service","Purple Library FM"],"answer":0,"source":"https://hub.washington.edu/spotlight-rainy-dawg-radio/"},
 {"id":"allen-centennial-exhibit","title":"A Century in the Archives","category":"Campus events","place":"Allen Library","fact":"In December 2026, UW Libraries described a Suzzallo centennial exhibit in the Special Collections lobby, drawing on architectural records, photographs and other historical materials.","question":"Which library anniversary inspired the exhibit?","options":["Odegaard's opening","Suzzallo's centennial","The Burke Museum's relocation"],"answer":1,"source":"https://lib.uw.edu/2026/12/04/uw-libraries-december-update/"},
 {"id":"meany-student-tickets","title":"A Seat for the Student Producer","category":"Campus life","place":"Meany Hall","fact":"Meany Center offers discounted tickets to UW students for its visiting artist performances; eligibility requires a valid Husky ID.","question":"What identifies an eligible UW student for this discount?","options":["A parking receipt","A library book","A valid Husky ID"],"answer":2,"source":"https://meanycenter.org/tickets/ways-save"},
 // Original UW facts; Gwanak tour.js stamp rally pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"hub-student-senate","title":"A Seat at the Student Senate","category":"Student organizations","place":"Husky Union Building","fact":"The Associated Students of the University of Washington lists its Student Senate and Board of Directors among the offices in HUB Suite 121.","question":"Which student leadership body has an office listed in HUB Suite 121?","options":["Student Senate","A city ferry authority","A fictional racing league"],"answer":0,"source":"https://hub.washington.edu/about/in-the-hub/asuw/"},
 {"id":"odegaard-computer-lab","title":"The Last Working Laptop","category":"Academics","place":"Odegaard Undergraduate Library","fact":"The UW Libraries student guide identifies Odegaard as the location of the largest computer lab on campus.","question":"Which library has the campus's largest computer lab according to the student guide?","options":["Allen Library","Odegaard Undergraduate Library","Suzzallo Library"],"answer":1,"source":"https://lib.uw.edu/student-programs/student-guide/"},
 {"id":"mary-gates-mentor-plan","title":"Plan Before the Prototype","category":"Research","place":"Mary Gates Hall","fact":"UW's Office of Undergraduate Research provides an online Individual Development Plan with prompts about research goals, skills and mentorship. Mary Gates Hall is this game's information stop.","question":"What does the Individual Development Plan ask a student to reflect on?","options":["The fastest driving route","The price of game equipment","Research goals and mentorship"],"answer":2,"source":"https://www.washington.edu/undergradresearch/student-resources/idp/"},
 // Original UW facts; Gwanak tour.js stamp pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"allen-yearbook-archive","title":"The Yearbook Time Machine","category":"History","place":"Allen Library","fact":"UW Libraries preserves historical university yearbooks, including volumes dating to 1900, through its University Archives. Allen Library is the in-game exterior information stop.","question":"What could a researcher consult to learn about earlier generations of UW students?","options":["Historical university yearbooks","A fictional racing leaderboard","A weather forecast"],"answer":0,"source":"https://guides.lib.uw.edu/c.php?g=341413&p=2298702"},
 {"id":"allen-nocturnal-flow","title":"A Wall That Watches the Weather","category":"Campus life","place":"Paul G. Allen Center","fact":"Erwin Redl's Nocturnal Flow is an LED installation in the Allen Center atrium. An outdoor light sensor influences the artwork's brightness.","question":"What influences the brightness of Nocturnal Flow?","options":["Student grades","Outdoor light levels","The library checkout count"],"answer":1,"source":"https://www.cs.washington.edu/who-we-are/art-allen-school/art-installations/erwin-redl/"},
 {"id":"gates-slow-trapeze","title":"The Slowest Swing on Campus","category":"Campus life","place":"Bill & Melinda Gates Center","fact":"Glenn Kaino's Not Afraid of Falling features a figure on a trapeze above the Gates Center's Anita Borg Grand Stairway. Its movement becomes apparent over long periods.","question":"What does the figure in Not Afraid of Falling move on?","options":["A skateboard","A rotating bookshelf","A trapeze"],"answer":2,"source":"https://www.cs.washington.edu/who-we-are/art-allen-school/art-installations/glenn-kaino/"},
 // Original UW content; existing Gwanak tour.js rally pattern.
 {"id":"hub-commuter-kiosk","title":"The Bus That Got Away","category":"Campus life","place":"Husky Union Building","fact":"The HUB has a first-floor commuter kiosk with regional travel information, including bus, rail and Washington State Ferries services.","question":"Which travel service is included in the kiosk information?","options":["Washington State Ferries","International spaceflight","Airport runway maintenance"],"answer":0,"source":"https://hub.washington.edu/about/in-the-hub/hub-amenities/"},
 {"id":"odegaard-visitor-center","title":"A Map for a New Husky","category":"Campus life","place":"Odegaard Undergraduate Library","fact":"UW's campus highlights guide places its Visitor Center on the ground floor of Odegaard. Library entry has separate access requirements.","question":"Where does the campus guide locate the Visitor Center?","options":["The stadium roof","Odegaard's ground floor","A floating laboratory"],"answer":1,"source":"https://www.washington.edu/visit/campus-highlights-guide/"},
 {"id":"mary-gates-global-scholarship","title":"The Suitcase with a Budget","category":"Academics","place":"Mary Gates Hall","fact":"The UW Student Guide lists its study abroad scholarship service in Mary Gates Hall, separate from the main Study Abroad office.","question":"What kind of support is listed at Mary Gates Hall?","options":["Ferry engine repair","Stadium seating reservations","Study abroad scholarships"],"answer":2,"source":"https://www.washington.edu/students/servicesforstudents/"},
 {"id":"quad-gould-plan","title":"The Campus on a Drawing Board","category":"History","place":"The Quad","fact":"Architect Carl Gould's 1915 campus plan reduced the size of the proposed Liberal Arts Quadrangle and connected it to a central plaza.","question":"Who designed the 1915 campus plan?","options":["Carl Gould","Henry Moore","Frank Gehry"],"answer":0,"source":"https://magazine.washington.edu/feature/100-years-on-montlake-how-the-uw-campus-has-evolved/"},
 {"id":"suzzallo-map-collection","title":"A Map Under the Library","category":"Libraries","place":"Suzzallo Library","fact":"Suzzallo's ground floor houses the Government Publications, Maps, Microforms and Newspapers collection.","question":"Which materials are part of the ground-floor collection?","options":["Musical instruments","Maps and government publications","Sports equipment"],"answer":1,"source":"https://lib.uw.edu/location/suzzallo-and-allen-libraries/"},
 {"id":"hub-name-history","title":"A Nickname That Became a Building","category":"History","place":"Husky Union Building","fact":"The student union opened in 1949. In the early 1950s the student newspaper popularized the name HUB, which later became the abbreviation for Husky Union Building.","question":"Who originated the HUB nickname?","options":["A ferry company","A football coach","The student newspaper"],"answer":2,"source":"https://hub.washington.edu/about/about-the-hub/"},
 // Original UW facts; existing Gwanak tour.js-derived rally, no new save keys.
 {"id":"suzzallo-window-watermarks","title":"The Window That Borrowed a Book","category":"Architecture","place":"Suzzallo Library","fact":"Suzzallo's Reading Room windows feature designs based on Renaissance paper watermarks, drawn from a reference work the library acquired in 1923.","question":"What inspired the designs in the Reading Room windows?","options":["Paper watermarks","Railroad signals","Weather maps"],"answer":0,"source":"https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/"},
 {"id":"allen-center-lab-expansion","title":"Room for More Research","category":"Research","place":"Paul G. Allen Center","fact":"When computing moved into the Allen Center in 2003, the school gained three times its previous laboratory space.","question":"By what factor did the new center increase laboratory space?","options":["Two","Three","Ten"],"answer":1,"source":"https://www.cs.washington.edu/who-we-are/"},
 {"id":"meany-gerlich-balcony","title":"The Balcony Perspective","category":"Campus life","place":"Meany Hall","fact":"Meany Hall's main Gerlich Theater includes a balcony above the main audience seating area.","question":"Where can some spectators sit above the main floor?","options":["In a laboratory","On a library shelf","In the balcony"],"answer":2,"source":"https://meanycenter.org/visit/venues/meany-hall-katharyn-alvord-gerlich-theater"},
 // Original English UW event facts; existing Gwanak tour.js rally pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"symposium-2026-mary-gates","title":"A Thousand Research Stories","category":"Campus events","place":"Mary Gates Hall","fact":"At the 2026 Undergraduate Research Symposium, more than 1,700 presenters represented over 220 majors; the Mary Gates Hall commons hosted student presentations.","question":"How many presenters took part across the 2026 symposium?","options":["Fewer than 100","More than 1,700","Exactly 220"],"answer":1,"source":"https://www.washington.edu/uaa/2026/06/08/2026-symposium/"},
 {"id":"symposium-2026-allen-gallery","title":"Research Beyond a Poster","category":"Research","place":"Allen Library","fact":"The Undergraduate Research Symposium offers a visual arts and design presentation format in the Allen Library Research Commons, where creative research outputs can be exhibited gallery-style.","question":"Which presentation format uses the Research Commons as a gallery?","options":["Visual arts and design","A swimming competition","A bus-driving exam"],"answer":0,"source":"https://www.washington.edu/urs/presenters/apply/"},
 {"id":"symposium-2026-meany-stage","title":"Research Takes the Stage","category":"Campus events","place":"Meany Hall","fact":"The 29th Undergraduate Research Symposium on May 15, 2026 included the Meany Hall Studio Theatre among its venues and featured music and dance performances alongside academic presentations.","question":"Which performance disciplines were part of that symposium?","options":["Motor racing and rowing","Only computer programming","Music and dance"],"answer":2,"source":"https://www.washington.edu/uaa/2026/05/11/2026-symposium-announcement/"},
 // Original English facts; mapped exterior stops use the existing UW codex-targets adapter.
 {"id":"hub-u-pass","title":"A Ticket in Your Husky Card","category":"Campus life","place":"Husky Union Building","fact":"UW Transportation Services explains that eligible U-PASS members use their Husky Card for regional public transit, including Link light rail.","question":"Which rail service is included in U-PASS?","options":["Link light rail","An intercity sleeper train","A private amusement ride"],"answer":0,"source":"https://transportation.uw.edu/getting-here/transit/u-pass"},
 {"id":"ave-bookstore-cloakroom","title":"A Bookshop in a Cloakroom","category":"History","place":"The Ave","fact":"University Book Store began in 1900 in a small cloakroom in Denny Hall, established by UW students. Its later University Way location became its permanent home.","question":"Where did the student-founded bookstore first open?","options":["A ferry terminal","A cloakroom in Denny Hall","A football stadium"],"answer":1,"source":"https://ubookstore.com/pages/about-us"},
 {"id":"burke-trail-shared-path","title":"A Trail for More Than Wheels","category":"Neighborhoods","place":"Burke-Gilman Trail","fact":"UW's walking and biking guide describes the Burke-Gilman Trail as a shared-use path through campus. The university's visitor guide highlights walking, running and cycling along it.","question":"Who shares the Burke-Gilman Trail?","options":["Only cars","Only trains","People walking and cycling"],"answer":2,"source":"https://transportation.uw.edu/getting-around/walk-bike"},
 // Original English UW facts; reuse Gwanak tour.js stamp/rally pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"quad-bloom-fieldwork","title":"A Forecast Written in Petals","category":"Research","place":"The Quad","fact":"In 2020 UW reported that undergraduate observers recorded cherry flowering stages and photographed campus trees to help researchers improve predictions of peak bloom.","question":"What did the student observers record?","options":["Stages of flowering","Library checkout dates","Bus engine temperatures"],"answer":0,"source":"https://www.washington.edu/news/2020/03/05/uw-quad-cherry-blossoms-expected-to-peak-last-week-of-march/"},
 {"id":"mary-gates-cherry-varieties","title":"Two Sides of a Blossom Path","category":"Nature","place":"Mary Gates Hall","fact":"UW's cherry tree map identifies Kwanzan cherries on the Mary Gates Hall side of the path toward Drumheller Fountain and Shirofugen cherries on the Johnson Hall side. Mary Gates Hall is the game's exterior information stop.","question":"Which cherry variety does the map place on the Mary Gates Hall side?","options":["Yoshino","Kwanzan","Apple"],"answer":1,"source":"https://www.washington.edu/cherryblossoms/campus-map-of-cherry-trees/"},
 {"id":"ave-blossom-festival-2026","title":"Spring Beyond the Quad","category":"Campus events","place":"The Ave","fact":"The U District Partnership's fifth cherry blossom festival ran March 13–29, 2026. The published event guide listed participating businesses along University Way NE and elsewhere in the neighborhood.","question":"Which month hosted the 2026 neighborhood blossom festival?","options":["January","August","March"],"answer":2,"source":"https://udistrictseattle.com/cherryblossomfestival"},
 // Original UW facts; Gwanak tour.js rally pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"hub-three-bin-system","title":"The Three-Bin Challenge","category":"Sustainability","place":"Husky Union Building","fact":"The HUB provides separate receptacles for compost, recycling and trash throughout its building, including event spaces.","question":"Which three waste streams does the HUB provide?","options":["Paper, glass and water","Compost, recycling and trash","Food, bicycles and batteries"],"answer":1,"source":"https://hub.washington.edu/about/in-the-hub/hub-amenities/"},
 {"id":"burke-trail-safety-upgrade","title":"A Smoother Ride","category":"Sustainability","place":"Burke-Gilman Trail","fact":"UW Facilities reported in July 2026 that improvements to the eastern campus segment of the Burke-Gilman Trail were underway, including widening and repaving to improve safety.","question":"What was a planned improvement to the trail?","options":["Widening and repaving","A new car lane","Replacing it with a railway"],"answer":0,"source":"https://facilities.uw.edu/blog/posts/2026/07/30/burke-gilman-improvements-rolling-along-again"},
 {"id":"mary-gates-green-events","title":"An Event Without a Mountain of Trash","category":"Sustainability","place":"Mary Gates Hall","fact":"UW Sustainability's event guide recommends clearly marked waste bins grouped together for easy access. For events at Mary Gates Hall, the guide directs organizers to Classroom Technology & Events about waste-bin arrangements.","question":"How should event waste bins be arranged?","options":["Hidden behind locked doors","Scattered without labels","Clearly labeled and grouped together"],"answer":2,"source":"https://sustainability.uw.edu/action/green-events"},
 // Existing Gwanak tour.js stamp route pattern; original English UW facts with official sources.
 {"id":"hub-sorc-origins","title":"A Club That Helped Other Clubs","category":"Student organizations","place":"Husky Union Building","fact":"The Student Organization Resource Center began in 1998 when students organized a group to help other campus organizations obtain resources.","question":"Who originally organized the Resource Center?","options":["A group of UW students","A professional sports league","A city transit agency"],"answer":0,"source":"https://hub.washington.edu/the-sorc/"},
 {"id":"odegaard-room-220","title":"The Room With Many Jobs","category":"Libraries","place":"Odegaard Undergraduate Library","fact":"Room 220 is a multipurpose space that can be reserved for UW meetings, workshops and receptions.","question":"What is Room 220 used for?","options":["Vehicle storage","Meetings and workshops","An indoor swimming pool"],"answer":1,"source":"https://lib.uw.edu/location/odegaard-undergraduate-library/"},
 {"id":"allen-raven-installation","title":"Birds Above the Books","category":"Campus life","place":"Allen Library","fact":"An art installation completed in 1994 includes suspended ravens and crows in Allen Library; its title, Raven Brings Light to This House of Stories, appears in English and Lushootseed.","question":"Which birds are part of the installation?","options":["Penguins and puffins","Eagles and hawks","Ravens and crows"],"answer":2,"source":"https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/"},
 // Original UW research and accessibility facts; Gwanak tour.js stamp/rally pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"suzzallo-gis-lab","title":"A Map Made of Data","category":"Research","place":"Suzzallo Library","fact":"The GIS lab on Suzzallo's ground floor has computers running ArcGIS Pro for working with geographic data.","question":"What kind of work is the GIS lab designed for?","options":["Editing geographic datasets","Repairing bicycles","Recording a radio show"],"answer":0,"source":"https://lib.uw.edu/locations-hours/spaces-technology/"},
 {"id":"mary-gates-tactile-maps","title":"A Map You Can Feel","category":"Research","place":"Mary Gates Hall","fact":"At the August 19, 2026 summer research poster session, a Makeability Lab project showed how maps produced by robot vacuums could be transformed into tactile maps for blind and low-vision readers.","question":"What supplied the original floor-map data in this project?","options":["Satellite weather images","Robot vacuums","Library checkout receipts"],"answer":1,"source":"https://makeabilitylab.cs.washington.edu/news/makeability-lab-undergrads-present-at-the-surp-summer-symposium/"},
 {"id":"hub-assistive-listening","title":"A Talk Everyone Can Hear","category":"Campus life","place":"Husky Union Building","fact":"The HUB makes assistive listening devices available for events, with earpiece and neck-loop options.","question":"Which resource can make a campus talk easier to hear?","options":["A paper map","A bicycle pump","An assistive listening device"],"answer":2,"source":"https://hub.washington.edu/accessibility-in-the-hub/"},
 // Original English facts from UW research guidance; exterior information checkpoints only.
 {"id":"suzzallo-data-plan","title":"The File Named Final Final","category":"Research","place":"Suzzallo Library","fact":"UW Libraries offers DMPTool to help researchers prepare data management plans for funding proposals. Suzzallo is the game's outdoor information checkpoint.","question":"Which resource helps prepare a data management plan?","options":["HuskyLink","DMPTool","MyPlan"],"answer":1,"source":"https://guides.lib.uw.edu/research/tools/rdm"},
 {"id":"mary-gates-research-ethics","title":"Ask Before You Collect","category":"Research","place":"Mary Gates Hall","fact":"UW's Office of Undergraduate Research directs students working with human participants to the Human Subjects Division for guidance on research requirements. Mary Gates Hall is the in-game information checkpoint.","question":"Which UW office guides research involving human participants?","options":["HUB Games","University Book Store","Human Subjects Division"],"answer":2,"source":"https://www.washington.edu/undergradresearch/student-resources/ethics/"},
 {"id":"allen-researchworks","title":"Evidence That Can Be Found Again","category":"Research","place":"Allen Library","fact":"ResearchWorks is UW's institutional repository for sharing open-access scholarship and research data, with support for digital object identifiers (DOIs). Allen Library is the game's exterior information checkpoint.","question":"Which UW repository can help make research outputs discoverable?","options":["ResearchWorks","DawgPath","HuskyLink"],"answer":0,"source":"https://lib.uw.edu/research-services/data-services/research-data-management/"},
 // Original UW facts; Gwanak tour.js stamp pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"allen-reality-lab","title":"A Campus Inside a Headset","category":"Research","place":"Paul G. Allen Center","fact":"In January 2018 the Allen School announced the UW Reality Lab to investigate augmented and virtual reality. The Allen Center is this game's outdoor information checkpoint.","question":"What was the new lab established to investigate?","options":["Augmented and virtual reality","Marine sediment sampling","Ancient pottery restoration"],"answer":0,"source":"https://news.cs.washington.edu/2018/01/08/allen-school-launches-uw-reality-lab-to-advance-augmented-and-virtual-reality-research/"},
 {"id":"gates-tech-policy","title":"A Prototype Needs a Policy","category":"Research","place":"Bill & Melinda Gates Center","fact":"UW's Tech Policy Lab began in 2013 as a collaboration among computing, information and law faculty to improve technology policy. The Gates Center is the game's information checkpoint, not a claim about the lab's office.","question":"Which three fields came together to establish the lab?","options":["Music, chemistry and geology","Computing, information and law","Astronomy, dentistry and rowing"],"answer":1,"source":"https://techpolicylab.uw.edu/"},
 {"id":"suzzallo-open-license","title":"Can We Share This Model?","category":"Libraries","place":"Suzzallo Library","fact":"The Open Scholarship Commons on Suzzallo Library's first floor offers guidance on copyright and open licensing, among other research services.","question":"Which topic could a project team get help with at the Commons?","options":["Changing a tire","Booking a ferry","Copyright and open licensing"],"answer":2,"source":"https://lib.uw.edu/location/open-scholarship-commons/"},
 // Original UW facts; Gwanak tour.js stamp pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"suzzallo-research-recording","title":"A Podcast for the Lab","category":"Research","place":"Suzzallo Library","fact":"The Open Scholarship Commons recording studio in Suzzallo supports research communication through audio and video projects, including podcasts.","question":"Which project fits the recording studio's purpose?","options":["A research podcast","A rowing race","A bicycle tune-up"],"answer":0,"source":"https://lib.uw.edu/locations-hours/spaces-technology/recording-audio-studios/"},
 {"id":"meany-world-dance","title":"A Stage Without Borders","category":"Campus events","place":"Meany Hall","fact":"Meany Center's visiting artist programming includes a World Dance series, presenting performers from different cultural traditions.","question":"Which series brings international dance performances to Meany?","options":["Purple Friday","World Dance","Course Reserves"],"answer":1,"source":"https://artsci.washington.edu/academics/arts/centers/meany-center/fact-sheet"},
 {"id":"hub-event-av","title":"The Missing Sound Check","category":"Student organizations","place":"Husky Union Building","fact":"The HUB offers audiovisual equipment and staffing for events in its own building; some equipment must be operated by HUB personnel.","question":"Where is the HUB's event equipment intended to be used?","options":["Any Seattle street","Any campus building","Inside the HUB"],"answer":2,"source":"https://hub.washington.edu/reserve/book-a-space/event-planning/hub-equipment/"},
 // Original UW facts; Gwanak tour.js stamp pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"suzzallo-microfilm","title":"Yesterday on a Reel","category":"Libraries","place":"Suzzallo Library","fact":"The microforms and newspapers collection at Suzzallo preserves primary sources on microfilm, including historical newspapers, government records and journals.","question":"Which medium preserves many of these historical records?","options":["Microfilm","Vinyl records","Video game cartridges"],"answer":0,"source":"https://lib.uw.edu/location/government-publications-maps-microforms-newspapers/"},
 {"id":"mary-gates-summer-posters","title":"The Summer Scholars' Poster","category":"Campus events","place":"Mary Gates Hall","fact":"The 2026 UW Undergraduate Research Summer Poster Session was scheduled for August 19 in the Mary Gates Hall Commons, highlighting work by summer research students from UW and elsewhere.","question":"Where was the August 2026 summer poster session scheduled?","options":["University Village","The Quad","Mary Gates Hall Commons"],"answer":2,"source":"https://www.washington.edu/undergradresearch/summer/poster-session/"},
 // Original UW facts; Gwanak tour.js stamp pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"gates-transport-data","title":"The Sidewalk Data Problem","category":"Research","place":"Bill & Melinda Gates Center","fact":"The Transportation Data Exchange Initiative, co-led by UW's Taskar Center for Accessible Technology, develops open-source tools and shared data infrastructure to improve travel information. Its contact office is in the Gates Center.","question":"What does this initiative help improve?","options":["Shared transportation data","The library's book return system","The stadium scoreboard"],"answer":0,"source":"https://tdei.cs.washington.edu/contact/"},
 {"id":"mary-gates-community-learning","title":"A Project With the Community","category":"Campus life","place":"Mary Gates Hall","fact":"UW's Community Engagement and Leadership Education Center is based in Mary Gates Hall and connects students with community partners through programs such as community-engaged courses and undergraduate community-based internships.","question":"Which activity is part of the center's work?","options":["Selling game console accessories","Community-based internships","Operating a fictional city bus"],"answer":1,"source":"https://cele.uw.edu/programs/program-contacts/"},
 // Original UW student-life facts using the Gwanak tour.js stamp pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1) and jobquests.js's place-based quest sequence (blob 9f708ba30e67301fde3ff20a86aa3d414b0eaf4e).
 {"id":"hub-student-work","title":"A Shift Between Classes","category":"Campus life","place":"Husky Union Building","fact":"The HUB employs students in several service areas, including event setup, esports and communications. Student job postings are listed on Handshake.","question":"Where does the HUB list student job openings?","options":["The campus weather map","Handshake","The library catalog"],"answer":1,"source":"https://hub.washington.edu/get-involved/hub-jobs/"},
 {"id":"odegaard-life-skills","title":"A Shelf for Life After Class","category":"Libraries","place":"Odegaard Undergraduate Library","fact":"The Life Skills Collection is on Odegaard's second floor behind the information desk. Its guide includes career resources alongside everyday college and life skills.","question":"Which topic is included in the Life Skills Collection?","options":["Career resources","Aircraft maintenance logs","Parking citations"],"answer":0,"source":"https://guides.lib.uw.edu/research/UWlifeskills/welcome"},
];
// Directly adapted from Gwanak tour.js routeProg (blob 1a934fa0902e5bef400b2d58c1711ec6aa6a7a91).
export function routeProg(R,stamps){return R.stops.filter(s=>stamps[s]).length;}
export const RALLIES=[
 {id:'welcome',name:'Welcome Week Walk',story:'Fictional activity: prepare a welcome-week field notebook by collecting three campus stamps.',stops:['quad','odegaard','hub-rso']},
 {id:'research',name:'Postdoc Poster Trail',story:'Fictional activity: collect two computing-site stamps and complete the research symposium quiz to prepare a mock poster. No real lab access or event registration is implied.',stops:['allen-center','gates-center','symposium']},
 {id:'campus-connections',name:'Campus Connections',story:'Fictional activity: build a campus resource notebook by learning about student groups and research mentors. This is not an official event or application.',stops:['rso-fair','hub-rso','research-opportunities']},
 {"id":"neighborhood-notebook","name":"The Neighborhood Notebook","story":"Fictional activity: a student zine editor wants a three-stop field report. Find the art-fair history on The Ave, follow the old railway corridor, and finish at University Village. The editor has promised to pay in exposure. Again. No real event or business affiliation is implied.","stops":["ave-streetfair","burke-rail-trail","uvillage-open-air"]},
 {"id":"campus-resource-rally","name":"The Three-Stop Field Guide","story":"Fictional activity: a new Husky is assembling a pocket guide to research, libraries and the arts. Collect the three stamps before the guide goes to imaginary print. No official advising, theater booking or library access is implied.","stops":["allen-library-legacy","mary-gates-advising","meany-stages"]},
 {"id":"after-class-detour","name":"The After-Class Detour","story":"Fictional activity: a student has one free afternoon and a wildly overambitious itinerary. Collect three exterior discovery stamps for a study break, a bowling fact and a library history quiz. No real bookings, building access or event participation are implied.","stops":["odegaard-recording","hub-bowling","allen-library-1990"]},
 {"id":"research-toolkit","name":"The Research Toolkit Trail","story":"Fictional activity: prepare a mock research proposal by collecting a question, a collaboration tip and a robotics fact. All stops are exterior discoveries; no real lab access, advising or research participation is implied.","stops":["odegaard-research-question","allen-research-commons","gates-robotics"]},
 {"id":"hidden-campus-history","name":"The Campus Time Capsule","story":"Fictional activity: an imaginary campus archivist needs three field notes about unusual objects and buildings. Gather exterior discovery stamps; no building entry or actual archive appointment is required.","stops":["suzzallo-facade-scholars","allen-fossil-cast","mary-gates-physics-past"]},
 {"id":"creative-campus","name":"The Creative Campus Circuit","story":"Fictional activity: a student radio producer needs a field guide to taking breaks, playing together and making art. Collect three exterior stamps for an imaginary campus broadcast. No actual booking, event entry or team membership is implied.","stops":["odegaard-wellness","hub-esports","meany-studio"]},
 {"id":"poster-panic","name":"The Great Poster Panic","story":"Fictional activity: the imaginary research club has a poster deadline, an empty budget and a dying laptop. Find a textbook resource, a badge-making tool and a charging option before its fictional showcase. All stamps are exterior discoveries, not real reservations, borrowing permissions or event registration.","stops":["odegaard-course-reserves","hub-resource-maker","allen-commons-power"]},
 // Integrated UW content from #251 and #271; original sources retained.
 {"id":"art-archive-trail","name":"The Art and Archive Trail","story":"Fictional activity: a student curator has lost the outline for an imaginary exhibition about Seattle's creative research culture. Assemble three exterior discovery stamps about carvings, archives and computing-center art. No real collection access, exhibit booking or permission to reproduce artworks is implied.","stops":["suzzallo-carved-plants","allen-special-collections","gates-campus-art"]},
 {"id":"campus-project-pitch","name":"The Campus Project Pitch","story":"Fictional activity: your student club wants to screen a five-minute research film, but the camera, venue and pitch are still imaginary. Collect three exterior knowledge stamps to assemble a mock production plan. No actual equipment loan, booking, coaching session or event registration is implied.","stops":["odegaard-tech-loan","hub-event-reservation","mary-gates-career-coaching"]},
 {"id":"new-husky-toolkit","name":"The New Husky Toolkit","story":"Fictional activity: your imaginary orientation buddy has misplaced their ID, found a confusing lease and dreamed up a research project. Collect three exterior knowledge stamps to build a campus survival guide. No actual ID issuance, legal consultation, funding or application is implied.","stops":["odegaard-husky-id","hub-student-legal","mary-gates-research-award"]},
 {"id":"field-notes-on-wheels","name":"Field Notes on Wheels","story":"Fictional activity: an imaginary campus guide has a flat tire and a half-finished field notebook. Collect three exterior knowledge stamps about bike repair, accessible reading tools and visitor research resources. No actual repair, library access or accessibility assessment is implied.","stops":["hub-bike-repair","odegaard-access-tools","allen-guest-research"]},
 {"id":"husky-ideas-exchange","name":"The Husky Ideas Exchange","story":"Fictional activity: a student wants to pitch a cooperative board game about campus research. Collect three exterior stamps on experiential learning, tabletop games and presentation space. No actual room reservation, program enrollment or game loan is implied.","stops":["mary-gates-honors-learning","hub-tabletop-loan","allen-auditorium-talk"]},
 {"id":"missing-field-notebook","name":"The Missing Field Notebook","story":"Fictional activity: an absent-minded researcher misplaced a notebook before an online meeting and a dissertation work session. Reconstruct a sensible plan by collecting three exterior knowledge stamps. No real lost-property claim, room booking, researcher eligibility or building access is implied.","stops":["hub-lost-notebook","odegaard-zoom-pods","allen-scholar-room"]},
 {"id":"prototype-to-performance","name":"From Prototype to Performance","story":"Fictional activity: a student team has built a prototype that works perfectly except when anyone watches it. Collect three exterior knowledge stamps to plan a guided research project, a whiteboard rehearsal and an arts-inspired presentation. No actual course enrollment, lab entry, ticket or event participation is implied.","stops":["allen-guided-research","gates-study-center","meany-arts-of-course"]},
 // Original UW facts and fictional rally; existing Gwanak tour.js pattern.
 {"id":"impossible-schedule","name":"The Impossible Schedule","story":"Fictional activity: a student has scheduled studying, family time and a table tennis match for the very same minute. Collect three exterior knowledge stamps to help them design a more realistic day. No actual coaching, room access, childcare, equipment rental or reservation is implied.","stops":["mary-gates-study-coaching","allen-family-study","hub-table-tennis"]},
 {"id":"centennial-broadcast","name":"The Centennial Broadcast","story":"Fictional activity: a campus radio producer is making an imaginary anniversary episode but has only a ten-second recording of rain. Collect three exterior knowledge stamps about campus broadcasting, a library exhibit and live performance. No actual radio airtime, exhibit entry or ticket purchase is implied.","stops":["hub-rainy-dawg","allen-centennial-exhibit","meany-student-tickets"]},
 // Original UW facts; Gwanak tour.js stamp rally pattern (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 {"id":"committee-of-one","name":"The Committee of One","story":"Fictional activity: a student inventor has formed a committee consisting of one person and a laptop with one percent battery. Collect three exterior knowledge stamps to prepare an imaginary campus project proposal with student input, computing resources and mentorship goals. No real election, lab access, appointment or research application is implied.","stops":["hub-student-senate","odegaard-computer-lab","mary-gates-mentor-plan"]},
 // Original fictional UW rally; existing Gwanak tour.js pattern.
 {"id":"machine-for-remembering","name":"A Machine for Remembering","story":"Fictional activity: an imaginary student artist has invented a memory machine that remembers only the weather. Gather three exterior knowledge stamps about yearbooks, light and motion to help write its exhibition proposal. No real artwork operation, building entry or archive appointment is implied.","stops":["allen-yearbook-archive","allen-nocturnal-flow","gates-slow-trapeze"]},
 // Original UW content; existing Gwanak tour.js rally pattern.
 {"id":"commuter-to-world","name":"From the Bus Stop to the World","story":"Fictional activity: a student missed the bus and decided to plan a trip across the world instead. Gather three exterior knowledge stamps to build a mock travel notebook. No actual transit booking, library entry, scholarship eligibility or award is implied.","stops":["hub-commuter-kiosk","odegaard-visitor-center","mary-gates-global-scholarship"]},
 {"id":"campus-map-history","name":"The Map That Wouldn't Fold","story":"Fictional activity: an aspiring campus cartographer has drawn an excellent map that only fits on a dining table. Collect three historical notes at existing outdoor checkpoints to make a pocket-sized edition. No real collection access or building entry is required.","stops":["quad-gould-plan","suzzallo-map-collection","hub-name-history"]},
 // Original UW facts; existing Gwanak tour.js-derived rally, no new save keys.
 {"id":"campus-design-notebook","name":"The Design Notebook","story":"Fictional activity: a student designer has confused a reading room, a research laboratory and a stage in a single sketch. Collect three exterior discovery stamps to separate the ideas. No building entry, research access or performance booking is implied.","stops":["suzzallo-window-watermarks","allen-center-lab-expansion","meany-gerlich-balcony"]},
 // Original fictional UW research rally; no new save keys.
 {"id":"research-showcase-circuit","name":"The Research Showcase Circuit","story":"Fictional activity: a student has prepared an imaginary research showcase with 42 slides and only three minutes to spare. Collect three exterior knowledge stamps to plan a poster, a gallery exhibit and a stage presentation. The game is not a real symposium registration, venue booking or building access.","stops":["symposium-2026-mary-gates","symposium-2026-allen-gallery","symposium-2026-meany-stage"]},
 // Original fictional rally using the existing Gwanak tour.js stamp pattern.
 {"id":"car-free-errand","name":"The Car-Free Errand","story":"Fictional activity: a student has three imaginary errands, one backpack and a bus schedule written on a napkin. Collect exterior knowledge stamps about transit, the student-founded bookstore and a shared trail. Walk to the mapped checkpoints in any order; no real fare, purchase, rental or transit ride is required.","stops":["hub-u-pass","ave-bookstore-cloakroom","burke-trail-shared-path"]},
 {"id":"blossom-field-notebook","name":"The Blossom Field Notebook","story":"Fictional activity: a student has predicted peak bloom using nothing but a pink highlighter. Visit three existing exterior checkpoints, learn how bloom observations work, distinguish two cherry varieties and discover the neighborhood festival. Observe trees from the path; no touching, purchase, real research participation or event attendance is required.","stops":["quad-bloom-fieldwork","mary-gates-cherry-varieties","ave-blossom-festival-2026"]},
 {"id":"low-waste-field-day","name":"The Low-Waste Field Day","story":"Fictional activity: a student has planned an imaginary campus event with one reusable mug and a wildly optimistic waste budget. Gather three outdoor knowledge stamps to plan waste sorting, a safer bike journey and an event setup. No real event booking, inspection, construction access or participation is implied.","stops":["hub-three-bin-system","burke-trail-safety-upgrade","mary-gates-green-events"]},
 // Existing Gwanak tour.js stamp route pattern; original English UW facts with official sources.
 {"id":"community-makers","name":"The Community Makers Notebook","story":"Fictional activity: a student planning an imaginary campus gathering needs three ideas for sharing space, supporting clubs and displaying art. Collect the exterior discovery stamps before the notebook goes to the fictional committee. No real booking, registration or building access is implied.","stops":["hub-sorc-origins","odegaard-room-220","allen-raven-installation"]},
 // Existing outdoor checkpoints; no new map or save namespace.
 {"id":"maps-for-everyone","name":"Maps for Everyone","story":"Fictional activity: a student has drawn a campus map that only makes sense to its creator. Gather three exterior knowledge stamps about geographic data, tactile mapping and inclusive presentations to plan a fictional public demonstration. No real lab access or event booking is implied.","stops":["suzzallo-gis-lab","mary-gates-tactile-maps","hub-assistive-listening"]},
 // Original fictional research activity; existing Gwanak tour.js stamp route, no new save keys.
 {"id":"reproducible-research-notebook","name":"The Reproducible Research Notebook","story":"Fictional activity: a postdoc has six folders named FINAL and no idea which one belongs to the imaginary experiment. Collect three exterior knowledge stamps to plan data organization, learn about research ethics and find a repository. No real research participation, approval, account access or data deposit is implied.","stops":["suzzallo-data-plan","mary-gates-research-ethics","allen-researchworks"]},
 // Fictional UW prototype activity, existing outdoor checkpoints and save namespace.
 {"id":"virtual-campus-prototype","name":"The Virtual Campus Prototype","story":"Fictional activity: a student team has built a virtual campus where every door leads to a broom closet. Collect three outdoor knowledge stamps to plan a better immersive prototype, consider technology policy and learn about sharing digital assets. No actual lab access, legal advice, copyright permission or research participation is implied.","stops":["allen-reality-lab","gates-tech-policy","suzzallo-open-license"]},
 // Fictional UW media activity at existing exterior landmarks; no new save keys.
 {"id":"campus-soundcheck","name":"The Campus Soundcheck","story":"Fictional activity: a student producer accidentally recorded a lecture with the microphone turned off. Collect three exterior knowledge stamps to plan a research podcast, learn about international performance and arrange an imaginary showcase sound check. No actual studio reservation, ticket, performance or equipment booking is implied.","stops":["suzzallo-research-recording","meany-world-dance","hub-event-av"]},
 // Fictional research activity using existing mapped exterior stops and one shared stamp.
 {"id":"campus-evidence-detective","name":"The Evidence Detective","story":"Fictional activity: a student investigator has cited a campus rumor as a primary source. Collect three outdoor knowledge stamps to locate historical records, find visitor research tools and prepare an imaginary summer research poster. No actual library access, event registration or research participation is implied.","stops":["suzzallo-microfilm","allen-guest-research","mary-gates-summer-posters"]},
 // Fictional campus activity; retain existing mapped targets and share one existing stamp.
 {"id":"community-route-audit","name":"The Route App That Forgot the Sidewalk","story":"Fictional activity: a student team has built a route app that knows every coffee shop but forgets the sidewalk. Gather three outdoor knowledge stamps on transportation data, community partnerships and accessible event audio before the imaginary demo. No actual route audit, building access, internship or event booking is implied.","stops":["gates-transport-data","mary-gates-community-learning","hub-assistive-listening"]},
 // Fictional campus job-preparation rally using existing map targets and a shared stamp.
 {"id":"campus-first-shift","name":"The First Shift","story":"Fictional activity: a student submitted a resume consisting entirely of coffee orders. Collect outdoor knowledge stamps about campus jobs, practical learning and interview preparation to help them assemble a mock application. No actual job application, employment, library entry or coaching appointment is implied.","stops":["hub-student-work","odegaard-life-skills","mary-gates-career-coaching"]},
];
// Gwanak tour.js nextStop: first unfinished mapped stop; UW also supports knowledge-only cards.
export function nextRallyCard(route,stamps,landmarks,eligible=()=>true){
 if(!route)return null;
 const id=route.stops.find(s=>!stamps[s]&&LORE.some(c=>c.id===s&&(!c.place||landmarks.some(p=>p.name===c.place))&&eligible(c)));
 return LORE.find(c=>c.id===id)||null;
}
// Adapted from Gwanak codex-plus.js applyFilter (blob 81ea2d7d01596e0182a604029bf9101e17a6d680):
// normalized substring matching and collection-state filters, without upstream Wild/PlayKit globals.
export function matchesCodexCard(card,stamps,ready,searchQ='',statusFilter='all',categoryFilter='all'){
 // Use the same term matching as the Gwanak-derived campus quest list below.
 const terms=searchQ.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const reg=!!stamps[card.id];let ok=true;
 if(statusFilter==='collected')ok=reg;
 else if(statusFilter==='missing')ok=!reg;
 else if(statusFilter==='ready')ok=!reg&&ready;
 if(ok&&categoryFilter!=='all')ok=card.category===categoryFilter;
 if(ok&&terms.length){const hay=[card.title,card.category,card.place||'',card.fact].join(' ').toLowerCase();ok=terms.every(term=>hay.includes(term));}
 return ok;
}
// Adapted from Gwanak tour.js achList/tabAch (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
// UW stamps already require a correct quiz; derive milestones from existing saves,
// not a second achievement store or upstream points/award state.
export function codexMilestones(stamps){
 const st=LORE.filter(c=>stamps[c.id]===true).length;
 const rt=RALLIES.filter(r=>routeProg(r,stamps)===r.stops.length).length;
 return [
  ['First stamp',st,1],
  ['Ten campus stamps',st,10],
  ['Complete campus codex',st,LORE.length],
  ['First completed quest',rt,1],
  ['Stamp rally master',rt,RALLIES.length]
 ].map(([name,value,goal])=>({name,value,goal,complete:value>=goal}));
}
// Gwanak tour.js dailyDef/tabToday and hashS/rng (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
// Reuse its deterministic daily landmark selection, with UW mapped cards only.
// Seattle civil date, independent of the browser's timezone; no new save state.
const seattleDayFormat=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
const hashS=s=>{let h=2166136261;for(const ch of s){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const rng=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};};
export function dailyCampusSpotlight(landmarks,now=new Date()){
 const parts=Object.fromEntries(seattleDayFormat.formatToParts(now).map(p=>[p.type,p.value]));
 const date=parts.year+'-'+parts.month+'-'+parts.day;
 const names=new Set(landmarks.map(p=>p.name));
 // Choose a place first (Gwanak dailyDef), then rotate its sourced facts.
 // This keeps busy libraries from dominating without permanently hiding later cards.
 const byPlace=new Map();
 for(const card of LORE)if(!card.fiction&&card.source&&card.place&&names.has(card.place)){
  if(!byPlace.has(card.place))byPlace.set(card.place,[]);
  byPlace.get(card.place).push(card);
 }
 const pool=[...byPlace.values()];
 const random=rng(hashS('daily'+date));
 const cards=pool[Math.floor(random()*pool.length)];
 if(!cards)return {date,card:null};
 // Civil-day ordinal, not elapsed local hours: rotation survives DST changes.
 const day=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);
 const index=((day%cards.length)+cards.length)%cards.length;
 return {date,card:cards[index]};
}
const KEY='uw-campus-codex-v1',ACTIVE='uw-campus-codex-active-v1';
export function mountCodex({progress,landmarks=[],dailyNow=()=>new Date()}){
 const create=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 // Preserve valid unknown IDs from other feature builds, as in UW PR #82.
 const readStamps=()=>{const raw=JSON.parse(localStorage.getItem(KEY)??'{}');const out=Object.create(null);
  // Do not silently replace malformed or non-object saves; a later retry can recover.
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Invalid stamp save');
  for(const [id,value] of Object.entries(raw))if(value===true&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(id))out[id]=true;
  return out;};
 let saved=Object.create(null),durableSnapshot=null;const stamps=Object.create(null);
 // Keep the accumulated union (including future-build IDs), but distinguish it
 // from the last actual storage read. A stale tab can overwrite a saved ID.
 const missingFrom=latest=>[...new Set([...Object.keys(saved),...Object.keys(stamps)])].filter(id=>latest?.[id]!==true);
 const syncKnown=()=>{for(const card of LORE)if(saved[card.id]===true)stamps[card.id]=true;};
 const refreshStamps=()=>{try{const latest=readStamps();durableSnapshot=latest;saved=Object.assign(Object.create(null),saved,latest);syncKnown();return latest;}catch{durableSnapshot=null;return null;}};
 refreshStamps();
 let active=null;try{active=RALLIES.find(r=>r.id===localStorage.getItem(ACTIVE))||null;}catch{}
 const setActive=route=>{active=route;try{localStorage.setItem(ACTIVE,route?.id||'')}catch{}};
 const next=()=>nextRallyCard(active,stamps,landmarks);
 const save=()=>{try{
  // Another tab may have persisted the quiz between the answer and repair reads.
  // Reconcile that durable snapshot even if the subsequent write fails.
  const latest=refreshStamps();if(!latest)return false;
  if(missingFrom(latest).length===0)return true;
  const merged=Object.assign(Object.create(null),saved,latest,stamps);localStorage.setItem(KEY,JSON.stringify(merged));saved=merged;durableSnapshot=merged;syncKnown();return true;
 }catch{return false}};
 const dialog=create('dialog');dialog.id='campus-codex';dialog.setAttribute('aria-label','Husky History Codex');dialog.style.width='min(620px,94vw)';
 const filters=create('div'),search=create('input'),filter=create('select'),category=create('select'),results=create('p');
 search.type='search';search.placeholder='Search campus facts';search.setAttribute('aria-label','Search campus facts');filter.setAttribute('aria-label','Filter history stamps');
 for(const [value,label] of [['all','All stamps'],['collected','Collected'],['missing','Not collected'],['ready','Ready to collect']]){const opt=create('option',label);opt.value=value;filter.append(opt)}
 category.setAttribute('aria-label','Filter campus fact categories');
 for(const [value,label] of [['all','All categories'],...[...new Set(LORE.map(c=>c.category))].sort().map(c=>[c,c])]){const opt=create('option',label);opt.value=value;category.append(opt)}
 category.value='all';filter.value='all';search.value='';results.setAttribute('role','status');filters.append(search,filter,category,results);
 let activeQuestRowVisible=false;
 let questFilter='all',questSearch='',questSearchField=null,questExactMatch=null,questRouteMatch=null,questFirstMatch=null,questFallbackMatch=null;
 let cardRows=[],renderedView='home',detailFeedback=null,detailCardId=null,detailState=null,refreshDetailNext=null,refreshSpotlight=null,refreshRoutes=null,spotlightTimer=null,clockRunning=false;
 const clockWindow=document.defaultView;
 function refreshDaily(){if(dialog.open&&document.visibilityState!=='hidden'){
  if(renderedView==='home')refreshHome();
  else {refreshStamps();refreshGuidance();refreshRoutes?.();}
  refreshSpotlight?.();
 }}
 // The bridge reads nextTarget for the world HUD even with this dialog closed.
 // Keep one storage listener for the lifetime of the mounted codex; closing
 // the dialog still stops UI polling. Closed-dialog sync does not mutate DOM
 // or write saves. The active quest remains local to this game instance.
 function onStampStorage(event){if(event.key!==KEY&&event.key!==null)return;
  if(dialog.open&&document.visibilityState!=='hidden')refreshDaily();else refreshStamps();
 }
 clockWindow?.addEventListener?.('storage',onStampStorage);
 function stopClock(){if(!clockRunning)return;clockRunning=false;if(spotlightTimer!==null){clockWindow?.clearInterval?.(spotlightTimer);spotlightTimer=null;}
  clockWindow?.removeEventListener?.('focus',refreshDaily);document.removeEventListener?.('visibilitychange',refreshDaily);}
 function startClock(){if(clockRunning)return;clockRunning=true;clockWindow?.addEventListener?.('focus',refreshDaily);document.addEventListener?.('visibilitychange',refreshDaily);
  if(clockWindow?.setInterval)spotlightTimer=clockWindow.setInterval(refreshDaily,30000);}
 function applyFilter(){let n=0;for(const [card,row] of cardRows){const ok=matchesCodexCard(card,stamps,canEarn(card),search.value,filter.value,category.value);const restoreFocus=!ok&&document.activeElement===row.children[0];const display=ok?'':'none';if(row.style.display!==display)row.style.display=display;if(ok)n++;if(restoreFocus)search.focus?.({preventScroll:true});}setText(results,n+' matching cards');}
 // Gwanak codex-plus.js mounted filter pattern; reconcile UW durable stamps
 // before filtering, even when a cross-tab storage event is still queued.
 const refreshCardFilters=()=>{refreshHome(true);refreshSpotlight?.();};
 search.oninput=filter.onchange=category.onchange=refreshCardFilters;
 // Gwanak ui.js map search (blob 454c580d51516a60fe04de6281f43a90b00bae74):
 // keep gameplay shortcuts out of search fields. Escape clears a query first;
 // when empty, leave the native dialog's Escape-to-close behavior intact.
 // SNU ui.js map search: Enter opens the first visible result (same pinned blob above).
 // UW quest results open a readable stamp, not the follow button or a quiz answer.
 const wireSearchKeys=(input,refresh,firstMatch)=>{
  input.onkeydown=e=>{
   e.stopPropagation();
   if(e.isComposing||e.keyCode===229)return;
   if(e.key==='Escape'&&input.value){e.preventDefault();input.value='';refresh();}
   else if(e.key==='Enter'&&input.value.trim()&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey){e.preventDefault();refresh();firstMatch?.()?.click();}
  };
  input.onkeyup=e=>e.stopPropagation();
 };
 // Preserve SNU ui.js's first-visible-result behavior for broad queries,
 // but prefer an exact UW card title over an earlier fact containing the same terms.
 const normalizedTitle=value=>value.trim().toLowerCase().replace(/\s+/g,' ');
 wireSearchKeys(search,refreshCardFilters,()=>{
  const visible=cardRows.filter(([,row])=>row.style.display!=='none');
  return (visible.find(([card])=>normalizedTitle(card.title)===normalizedTitle(search.value))||visible[0])?.[2];
 });
 // Directly adapt Gwanak codex-plus.js's F / search shortcut (blob d83f7c6f2dc76a08893538949ec006448d662ffc).
 // Scope it to the open UW dialog and the currently visible list.
 search.setAttribute('aria-keyshortcuts','F /');
 dialog.addEventListener?.('keydown',e=>{
  if(!dialog.open||e.defaultPrevented||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey)return;
  const target=e.target,tg=target?.tagName;
  if(/^(INPUT|TEXTAREA|SELECT)$/i.test(tg||'')||target?.isContentEditable)return;
  if(e.key!=='/'&&e.key!=='f'&&e.key!=='F')return;
  const q=renderedView==='home'?search:renderedView==='routes'?questSearchField:null;
  if(!q)return;
  e.preventDefault();e.stopPropagation();q.focus?.();q.select?.();
 });
 const title=create('h2','Husky History Codex'),status=create('p'),body=create('section'),back=create('button','All cards'),close=create('button','Close');close.type=back.type='button';close.onclick=()=>{dialog.close();stopClock()};const routes=create('button','Campus quests');routes.type='button';routes.onclick=()=>routeList();const guidance=create('p');guidance.setAttribute('role','status');guidance.tabIndex=-1;const resume=create('button','Next quest step');resume.type='button';// Recheck durable stamps at interaction time (storage events can be delayed).
 resume.onclick=()=>{refreshStamps();refreshGuidance();const card=next();if(card)detail(card,active.id)};// Gwanak tour.js's active-route toggle, adapted to the UW persistent HUD.
 const clearGuidance=create('button','Clear quest guidance');clearGuidance.type='button';clearGuidance.hidden=true;
 // SNU tour.js tabRoutes stop-route control (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
 // UW's filtered quest list can hide that row; retain a reachable stop action.
 function updateClearGuidance(){
  const hide=!active||(renderedView==='routes'&&activeQuestRowVisible);
  const restore=hide&&document.activeElement===clearGuidance;
  clearGuidance.hidden=hide;
  if(restore)(renderedView==='routes'?questSearchField:routes)?.focus?.({preventScroll:true});
 }
 clearGuidance.onclick=()=>{if(!active)return;setActive(null);refreshGuidance();refreshRoutes?.();(renderedView==='routes'?questSearchField:routes)?.focus?.({preventScroll:true});};
 // Show a retry in every codex view; no new save namespace or repeat quiz required.
 const saveStatus=create('p'),retry=create('button','Retry stamp save');
 saveStatus.setAttribute('role','status');saveStatus.tabIndex=-1;retry.type='button';retry.hidden=true;
 // Avoid re-announcing unchanged live regions on every foreground poll.
 const setText=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
 const updateSaveControl=()=>{const n=missingFrom(durableSnapshot).length;
  const restoreRetryFocus=!n&&document.activeElement===retry;
  retry.hidden=!n;setText(saveStatus,n?n+' stamp(s) not saved yet. Retry before leaving the game.':restoreRetryFocus||saveStatus.textContent==='History stamps saved.'?'History stamps saved.':'');
  if(restoreRetryFocus)saveStatus.focus?.({preventScroll:true});};
 // Reconcile the visible route/card view after merging other-tab stamps.
 retry.onclick=()=>{
  const latest=refreshStamps();
  // A different tab may already have committed every known and pending ID.
  // Check the durable record, not just the in-memory union; never skip repairs.
  const durable=latest&&missingFrom(latest).length===0;
  const ok=durable||save();
  // Keep the Gwanak-derived filters and quest rows mounted, including scroll
  // and focus on failure. Refresh even when only the pending-save count changes.
  if(renderedView==='home'){refreshHome();refreshSpotlight?.();}
  else if(renderedView==='routes')refreshRoutes?.();
  refreshGuidance();
  if(ok){if(detailFeedback?.textContent.includes('Save unavailable'))detailFeedback.textContent='History stamp progress saved.';
   setText(saveStatus,'History stamps saved.');saveStatus.focus?.({preventScroll:true});}
 };
 // Return from an individual quest stop to the same filtered route list.
 const backToQuest=create('button','Back to quest list');backToQuest.type='button';backToQuest.hidden=true;
 let questReturn=null;
 backToQuest.onclick=()=>{if(questReturn)routeList(questReturn);};
 dialog.append(title,status,saveStatus,retry,routes,guidance,resume,clearGuidance,filters,body,backToQuest,back,close);document.body.append(dialog);dialog.addEventListener?.('close',()=>{if(!dialog.open)stopClock()});
 const available=card=>!card.place||landmarks.some(p=>p.name===card.place);
 const visited=card=>!card.place||progress.state.visited.includes(card.place);
 const canEarn=card=>available(card)&&visited(card);
 const instruction=card=>!available(card)?'Map stop unavailable in this build':!visited(card)?'Visit '+card.place+' to earn its stamp':'Ready to answer';
 function refreshGuidance(){
  updateSaveControl();
  // A second tab can persist this exact pending stamp without a retry here.
  // Keep the existing quiz and focus; do not clear another stamp's warning.
  if(detailFeedback&&durableSnapshot?.[detailCardId]===true&&detailFeedback.textContent.includes('Save unavailable')){
   setText(detailFeedback,missingFrom(durableSnapshot).length===0?'History stamp progress saved.':'Correct! Stamp already collected. Save unavailable for other progress — answer again to retry.');
  }
  if(detailState){const current=LORE.find(c=>c.id===detailCardId);if(current){const label=stamps[current.id]?'Stamp collected':instruction(current);if(detailState.textContent!==label)detailState.textContent=label;}}
  refreshDetailNext?.();
  setText(status,Object.keys(stamps).length+' / '+LORE.length+' history stamps');
  const card=next(),restoreResumeFocus=!card&&document.activeElement===resume;resume.hidden=!card;
  updateClearGuidance();
  setText(guidance,!active?'':active.name+' · '+(card?(card.place&&!visited(card)?'Visit '+card.place:'Answer '+card.title):routeProg(active,stamps)===active.stops.length?'Quest complete!':'Remaining map stop unavailable in this build'));
  // A foreground refresh may hide the focused next-step control.
  if(restoreResumeFocus)(active?guidance:routes).focus?.({preventScroll:true});
 }
 // Keep existing Gwanak-derived collection filters and route guidance in sync
 // when another tab earns a stamp. Update the existing rows, not the dialog,
 // so the user's search, scroll and keyboard focus survive a foreground refresh.
 function refreshHome(forceFilter=false){
  const before=Object.keys(stamps).length,pending=Object.keys(stamps).filter(id=>!saved[id]).length;
  refreshStamps();
  let changed=before!==Object.keys(stamps).length||pending!==Object.keys(stamps).filter(id=>!saved[id]).length;
  // Gwanak codex-plus.js applyFilter also depends on current availability.
  // A visit or mapped-stop change can unlock a quiz without changing any stamps.
  for(const [card,,button,note] of cardRows){
   const label=(stamps[card.id]?'✓ ':'')+card.title;
   const detail=card.category+' · '+(stamps[card.id]?'Collected':instruction(card));
   if(button.textContent!==label){button.textContent=label;changed=true;}
   if(note.textContent!==detail){note.textContent=detail;changed=true;}
  }
  // A hidden-tab storage event may already have reconciled pending saves.
  // Refresh the idempotent guidance on return even if card rows did not change.
  refreshGuidance();if(changed||forceFilter)applyFilter();
 }
 function routeList(returnTarget=null){questReturn=null;backToQuest.hidden=true;let returnFocus=null;refreshSpotlight=null;renderedView='routes';detailFeedback=null;detailState=null;refreshDetailNext=null;refreshStamps();filters.hidden=true;cardRows=[];refreshGuidance();body.replaceChildren();back.hidden=false;
  // Gwanak tour.js tabRoutes (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1):
  // completion meter, collected-stop marks and optional route guidance.
  // Update the existing UW nodes when another tab earns stamps; preserve focus.
  const routeIntro=create('p','Collect stamps in any order. Follow a quest to guide you to the next available stop.');routeIntro.tabIndex=-1;body.append(routeIntro);
  // Gwanak codex-plus.js applyFilter (blob d83f7c6f2dc76a08893538949ec006448d662ffc):
  // filter mounted rows by collection state, without rebuilding the quest list.
  const questSelect=create('select'),questInput=create('input'),questResults=create('p'),readySummary=create('p');
  // SNU codex-plus.js enhanceDex live action (blob d83f7c6f2dc76a08893538949ec006448d662ffc)
  // and tour.js tabRoutes (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1):
  // offer one action for currently available entries, using the existing UW quiz UI.
  const openReady=create('button','Open first ready quiz');openReady.type='button';openReady.disabled=true;
  let firstReady=null;
  // SNU tour.js tabRoutes progress and codex-plus.js live availability, adapted to UW's shared stamps.
  // Count a quiz only once across visible quests, even when several rallies reuse the same stamp.
  readySummary.setAttribute('aria-label','Ready quizzes across shown quests');
  questSearchField=questInput;
  questInput.type='search';questInput.placeholder='Search quests, places or facts';questInput.setAttribute('aria-label','Search campus quests');questInput.setAttribute('aria-keyshortcuts','F /');
  const refreshQuestFilters=()=>{refreshStamps();refreshGuidance();refreshRoutes?.();};
  questInput.value=questSearch;questInput.oninput=()=>{questSearch=questInput.value;refreshQuestFilters();};
  wireSearchKeys(questInput,questInput.oninput,()=>questExactMatch||questRouteMatch||questFirstMatch||questFallbackMatch);
  questSelect.setAttribute('aria-label','Filter campus quests');questResults.setAttribute('role','status');
  for(const [value,label] of [['all','All quests'],['unfinished','Unfinished quests'],['ready','Quests with ready quizzes'],['completed','Completed quests'],['following','Followed quest']]){const opt=create('option',label);opt.value=value;questSelect.append(opt);}
  questSelect.value=questFilter;questSelect.onchange=()=>{questFilter=questSelect.value;refreshQuestFilters();};
  openReady.onclick=()=>{refreshQuestFilters();if(firstReady)detail(firstReady.card,firstReady.route.id,true);};
  body.append(questInput,questSelect,questResults,readySummary,openReady);
  const summary=create('section');summary.setAttribute('aria-label','Quest milestones');
  const milestoneCount=create('p'),milestoneRows=codexMilestones(stamps).map(()=>create('p'));
  summary.append(create('h3','Quest milestones'),milestoneCount,...milestoneRows);body.append(summary);
  const updates=RALLIES.map(route=>{
   const row=create('div');row.className='gm-sec';const count=create('p');
   row.append(create('h3',route.name),create('p',route.story),count);
   const meter=create('progress');meter.max=route.stops.length;meter.style.width='100%';meter.setAttribute('aria-label',route.name+' stamp progress');row.append(meter);
   // SNU tour.js tabRoutes exposes individual stops as buttons (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1).
   // Make the existing UW suggested-stop label actionable without starting guidance.
   const suggestedNote=create('button'),missingNote=create('p'),readyNote=create('p');suggestedNote.type='button';readyNote.setAttribute('aria-label','Ready quizzes in '+route.name);row.append(readyNote,suggestedNote,missingNote);
   suggestedNote.onclick=()=>{refreshStamps();refreshGuidance();refreshRoutes?.();const card=suggestedCard();if(card)detail(card,route.id,questFilter==='ready');};
   const follow=create('button');follow.type='button';
   follow.onclick=()=>{refreshStamps();if(active===route)setActive(null);else if(nextRallyCard(route,stamps,landmarks))setActive(route);refreshGuidance();refreshRoutes?.()};row.append(follow);
   const stops=route.stops.map(id=>{const card=LORE.find(c=>c.id===id),b=create('button'),note=create('p');b.type='button';b.onclick=()=>detail(card,route.id,questFilter==='ready');if(returnTarget?.routeId===route.id&&returnTarget.cardId===card.id)returnFocus={row,button:b};row.append(b,note);return [card,b,note]});
   body.append(row);
   // Adapt codex-plus.js applyFilter's live "here" status (Gwanak blob
   // d83f7c6f2dc76a08893538949ec006448d662ffc) to visited, uncollected UW quizzes.
   // Browsing a ready quiz must not change the independently followed route.
   const readyCard=()=>nextRallyCard(route,stamps,landmarks,canEarn);
   const suggestedCard=()=>questFilter==='ready'?readyCard():nextRallyCard(route,stamps,landmarks);
   // Gwanak codex-plus.js applyFilter (blob d83f7c6f2dc76a08893538949ec006448d662ffc):
   // trim/lowercase query and match the mounted entry text, using UW route data.
   // Gwanak codex-plus.js applyFilter includes descriptive clues alongside names.
   // UW searches the existing sourced facts too; no answer options or new save state.
   const hay=[route.name,route.story,...stops.flatMap(([card])=>[card.title,card.place,card.category,card.fact])].join(' ').toLowerCase();
   return (query,visibleReady)=>{
    const n=routeProg(route,stamps),suggested=suggestedCard();
    const readyCards=stops.filter(([card])=>!stamps[card.id]&&canEarn(card));
    const matchesStatus=questFilter==='all'||(questFilter==='unfinished'&&n<route.stops.length)||(questFilter==='ready'&&!!suggested)||(questFilter==='completed'&&n===route.stops.length)||(questFilter==='following'&&active===route);
    const visible=matchesStatus&&query.every(term=>hay.includes(term));
    // Keep SNU ui.js's Enter-to-open behavior, but distinguish a direct
    // card hit from a route-level hit (story or terms spanning multiple stops).
    // A visible route fallback must not shadow a later direct card match.
    if(visible){
     for(const [card] of readyCards){visibleReady.add(card.id);if(!firstReady)firstReady={card,route};}
     if(active===route)activeQuestRowVisible=true;
     // Gwanak tour.js nextStop: a story/partial-route search should resume an unfinished mapped stop.
     // Exact card hits still win; completed routes remain readable via their first card.
     if(!questFallbackMatch)questFallbackMatch=stops.find(([card])=>card===suggested)?.[1]||stops[0]?.[1]||null;
     if(!questExactMatch)questExactMatch=stops.find(([card])=>normalizedTitle(card.title)===query.join(' '))?.[1]||null;
     // Gwanak tour.js nextStop (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1):
     // an exact rally title opens its next unfinished mapped stop, without auto-following.
     if(!questRouteMatch&&normalizedTitle(route.name)===query.join(' ')){
      questRouteMatch=stops.find(([card])=>card===suggested)?.[1]||stops[0]?.[1]||null;
     }
     if(!questFirstMatch){
      // Gwanak codex-plus.js applyFilter: keep broad search aligned with the live ready state.
      // Exact card titles remain readable; partial matches in Ready mode must not open a locked or collected quiz.
      const matched=stops.find(([card])=>(questFilter!=='ready'||(!stamps[card.id]&&canEarn(card)))&&query.every(term=>[card.title,card.place,card.category,card.fact].join(' ').toLowerCase().includes(term)));
      questFirstMatch=matched?.[1]||null;
     }
    }
    if(!visible&&row.contains?.(document.activeElement))questSelect.focus?.({preventScroll:true});
    const display=visible?'':'none';if(row.style.display!==display)row.style.display=display;
    const missing=stops.filter(([card])=>!stamps[card.id]&&!available(card)).length;
    setText(count,n+' / '+route.stops.length+' stamps'+(n===route.stops.length?' · Quest complete!':''));if(meter.value!==n)meter.value=n;
    setText(readyNote,readyCards.length+' ready '+(readyCards.length===1?'quiz':'quizzes'));
    const restoreSuggestedFocus=!suggested&&document.activeElement===suggestedNote;
    suggestedNote.hidden=suggestedNote.disabled=!suggested;setText(suggestedNote,suggested?(questFilter==='ready'?'Ready quiz: '+suggested.title:'Next suggested stop: '+(suggested.place&&!visited(suggested)?suggested.place:suggested.title)):'');
    if(restoreSuggestedFocus)stops[0]?.[1].focus?.({preventScroll:true});
    missingNote.hidden=!missing;setText(missingNote,missing?missing+' remaining map '+(missing===1?'stop is':'stops are')+' unavailable in this build.':'');
    const isActive=active===route;setText(follow,isActive?'Stop following':n===route.stops.length?'Completed: '+route.name:!suggested?'Unavailable: '+route.name:'Follow '+route.name);
    const disabled=!isActive&&!suggested,restoreFollowFocus=disabled&&document.activeElement===follow;
    follow.disabled=disabled;
    // A completed/unavailable quest still has readable fact buttons.
    if(restoreFollowFocus)stops[0]?.[1].focus?.({preventScroll:true});
    for(const [card,b,note] of stops){setText(b,(stamps[card.id]?'✓ ':'')+card.title);setText(note,(card.place?card.place+' · ':'Knowledge quiz · ')+(stamps[card.id]?'Collected':instruction(card)));}
    return visible;
   };
  });
  refreshRoutes=()=>{
   const milestones=codexMilestones(stamps);setText(milestoneCount,milestones.filter(m=>m.complete).length+' / '+milestones.length+' milestones earned');
   milestones.forEach((m,i)=>{setText(milestoneRows[i],(m.complete?'✓ ':'')+m.name+' · '+Math.min(m.value,m.goal)+' / '+m.goal)});
   const query=questSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
   questExactMatch=questRouteMatch=questFirstMatch=questFallbackMatch=null;
   activeQuestRowVisible=false;
   const visibleReady=new Set();firstReady=null;
   const visibleCount=updates.reduce((n,update)=>n+Number(update(query,visibleReady)),0);
   setText(readySummary,visibleReady.size+' unique ready '+(visibleReady.size===1?'quiz':'quizzes')+' across shown quests');
   const restoreReadyFocus=!firstReady&&document.activeElement===openReady;
   openReady.disabled=!firstReady;
   if(restoreReadyFocus)questInput.focus?.({preventScroll:true});
   updateClearGuidance();
   setText(questResults,visibleCount+' / '+RALLIES.length+' quests shown');
  };
  refreshRoutes();(returnTarget?(returnFocus&&returnFocus.row.style.display!=='none'?returnFocus.button:questInput):routeIntro).focus?.({preventScroll:true});
 }
 function home(){questReturn=null;backToQuest.hidden=true;refreshRoutes=null;refreshSpotlight=null;renderedView='home';detailFeedback=null;detailState=null;refreshDetailNext=null;refreshStamps();filters.hidden=false;cardRows=[];refreshGuidance();body.replaceChildren();status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';back.hidden=true;
  // Keep a single spotlight node even if map targets load late or disappear.
  // Gwanak tour.js dailyDef: offer only currently mapped, sourced destinations.
  let featured=null;
  const section=create('section');section.setAttribute('aria-label','Daily campus spotlight');
  const view=create('button','Open daily spotlight');view.type='button';
  const label=create('p'),note=create('p');
  refreshSpotlight=()=>{
   const current=dailyCampusSpotlight(landmarks,dailyNow());featured=current.card;
   if(!featured&&document.activeElement===view)search.focus?.({preventScroll:true});
   section.hidden=view.disabled=!featured;
   setText(label,featured?current.date+' · '+featured.place+' · '+featured.title:'');
   setText(note,featured?(stamps[featured.id]?'Stamp collected — revisit the fact.':instruction(featured)):'');
  };
  // Revalidate on click too: a map update may precede the foreground timer.
  view.onclick=()=>{refreshSpotlight?.();if(featured)detail(featured)};
  section.append(create('h3','Daily campus spotlight'),label,note,view);body.append(section);refreshSpotlight();
  for(const card of LORE){const row=create('div');row.className='gm-sec';const button=create('button',(stamps[card.id]?'✓ ':'')+card.title);button.type='button';button.onclick=()=>detail(card);const note=create('p',card.category+' · '+(stamps[card.id]?'Collected':instruction(card)));row.append(button,note);body.append(row);cardRows.push([card,row,button,note]);}applyFilter();
 }
 function detail(card,routeId=null,readyOnly=false){questReturn=routeId?{routeId,cardId:card.id}:null;backToQuest.hidden=!questReturn;refreshRoutes=null;refreshSpotlight=null;renderedView='detail';detailState=null;detailFeedback=null;refreshDetailNext=null;filters.hidden=true;cardRows=[];refreshStamps();refreshGuidance();body.replaceChildren();back.hidden=false;const heading=create('h3',card.title);heading.tabIndex=-1;body.append(heading,create('p','Real campus fact: '+card.fact));const a=create('a','Source: '+new URL(card.source).hostname);a.href=card.source;a.target='_blank';a.rel='noopener noreferrer';body.append(a,create('h4',card.question));const feedback=create('p');detailFeedback=feedback;detailCardId=card.id;feedback.setAttribute('role','status');
  // Mirror collection-list availability in the mounted quiz, independently
  // of answer feedback, so foreground refreshes do not erase attempts.
  detailState=create('p',stamps[card.id]?'Stamp collected':instruction(card));detailState.setAttribute('role','status');body.append(detailState);
  for(const [i,opt] of card.options.entries()){const b=create('button',opt);b.type='button';b.style.display='block';b.style.margin='6px 0';b.onclick=()=>{const latest=refreshStamps();refreshGuidance();if(i!==card.answer){feedback.textContent='Not quite. Read the story and try again.';return;}if(!stamps[card.id]&&!canEarn(card)){feedback.textContent='Correct! '+instruction(card)+'.';return;}const earned=!stamps[card.id];stamps[card.id]=true;const persisted=(latest&&missingFrom(latest).length===0)||save();refreshGuidance();feedback.textContent=!persisted?(durableSnapshot?.[card.id]===true?'Correct! Stamp already collected. Save unavailable for other progress — answer again to retry.':earned?'Correct! History stamp collected for this session. Save unavailable — answer again to retry.':'Correct! Stamp already collected for this session. Save unavailable — answer again to retry.'):earned?'Correct! History stamp collected.':'Correct! Stamp already collected; progress saved.';status.textContent=Object.keys(stamps).length+' / '+LORE.length+' history stamps';};body.append(b);}body.append(feedback);
  // Gwanak tour.js nextStop (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1):
  // continue the browsed rally without replacing the separately followed quest.
  const context=RALLIES.find(r=>r.id===routeId);
  if(context){const nextStop=create('button');nextStop.type='button';body.append(nextStop);
   // Keep SNU codex-plus.js live-state filtering across the quiz continuation.
   // Only route-list browsing inherits Ready mode; the HUD's followed quest does not.
   const target=()=>stamps[card.id]?nextRallyCard(context,stamps,landmarks,readyOnly?canEarn:undefined):null;
   refreshDetailNext=()=>{const upcoming=target(),restore=!upcoming&&document.activeElement===nextStop;
    nextStop.hidden=nextStop.disabled=!upcoming;setText(nextStop,upcoming?(readyOnly?'Next ready quiz: ':'Next rally stop: ')+upcoming.title:'');
    if(restore)heading.focus?.({preventScroll:true});};
   nextStop.onclick=()=>{refreshStamps();refreshGuidance();const upcoming=target();if(upcoming)detail(upcoming,context.id,readyOnly);};
   refreshDetailNext();
  }
  heading.focus?.({preventScroll:true});}
 back.onclick=()=>{home();search.focus?.({preventScroll:true});};
 return {open(){if(dialog.open){startClock();refreshDaily();return;}home();dialog.showModal();startClock();search.focus?.({preventScroll:true})},get count(){return Object.keys(stamps).length},get nextTarget(){const card=next();return card?.place&&!visited(card)?landmarks.find(p=>p.name===card.place)||null:null}};
}
