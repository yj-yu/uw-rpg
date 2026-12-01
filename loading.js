// Original UW campus humor. Progress reflects completed initialization stages.
const jokes=[
"Synchronizing cherry blossom season with midterms…",
"Downloading sunlight… Seattle server says: try again in July.",
"Teaching the rain to fall sideways…",
"Checking if the Quad has room for one more photographer…",
"Negotiating with a Husky for the last slice of pizza…",
"Searching for a free parking spot near University Village…",
"Calculating the coffee-to-research-paper conversion rate…",
"Rendering Mount Rainier… clouds have requested a review.",
"Finding a seat in Suzzallo… the backpack has tenure.",
"Compiling dissertation_final_really_final_v17.pdf…",
"Waiting for Reviewer 2 to finish loading…",
"Optimizing the route to class… uphill in both directions.",
"Training an AI to predict Seattle weather… output: probably rain.",
"Checking the cherry trees for unauthorized autumn updates…",
"Recalculating the research budget after buying one latte…",
"Trying to explain to a visiting parent what The Ave is…",
"Reserving a table for the group project… attendance pending.",
"Convincing the code to work outside the lab…",
"Checking whether the postdoc has become a permanent feature…",
"Installing a tiny umbrella on every pedestrian…",
"Debugging a coffee machine with a doctoral degree…",
"Waiting for the paper to compile… unlike this loading screen, it has no progress bar.",
"Preparing a scenic walk that definitely won't become a campus tour.",
"Locating the end of the cherry blossom photo queue…",
"Loading the U District… bubble tea physics enabled.",
"Calibrating the Husky's enthusiasm… maximum reached.",
"Checking whether the rain jacket needs a rain jacket…",
"Scheduling a meeting to discuss the next meeting…",
"Finding the shortest path between a postdoc and a tenure-track job…",
"Consulting the library's ancient wisdom: please return your books."
];
const tips=[
"WASD or arrow keys move you around the world.",
"Press E near a parked vehicle to enter it. Stop before exiting.",
"Drag the world to rotate the camera.",
"Use the suggestion link to share a campus idea or joke.",
"The hand-built preview is an approximation, not a surveyed map."
];
const screen=document.querySelector('#loading');
const line=document.querySelector('#load-joke'),tip=document.querySelector('#load-tip'),bar=document.querySelector('#load-progress'),stage=document.querySelector('#load-stage'),pct=document.querySelector('#load-percent');
let done=false, value=0, index=Math.floor(Math.random()*jokes.length),tipIndex=Math.floor(Math.random()*tips.length);
function next(){line.textContent=jokes[index];index=(index+1+Math.floor(Math.random()*(jokes.length-1)))%jokes.length;tip.textContent=tips[tipIndex++%tips.length]}
next();
const timer=setInterval(next,2700);
function progress(n,label){if(done)return;value=Math.max(value,Math.min(100,n));bar.value=value;pct.textContent=value+'%';stage.textContent=label;}
function fail(){if(done)return;done=true;clearInterval(timer);line.textContent='Even the rain could not load this campus.';stage.textContent='Startup failed. Reload to try again.';document.querySelector('#load-retry').hidden=false;}
function finish(){if(done)return;progress(100,'Welcome to Seattle');done=true;clearInterval(timer);screen.hidden=true;}
document.querySelector('#load-retry').onclick=()=>location.reload();
window.UWLoading={progress,finish,fail};
window.addEventListener('uw-ready',finish,{once:true});
window.addEventListener('error',e=>{if(!done&&(e.target instanceof HTMLScriptElement||e instanceof ErrorEvent))fail()},true);
window.addEventListener('unhandledrejection',fail);
progress(5,'Preparing campus');
import('./game.js').catch(fail);
