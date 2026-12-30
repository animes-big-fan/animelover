let supabase=null;
const SUPABASE_URL="https://covvwbmvedbnmzaibpdl.supabase.co";
const SUPABASE_KEY="sb_publishable_fJlq_lRyguI5XiAb-9q-2Q_V98sZ3P8";
const $=id=>document.getElementById(id);
let config,questions,currentGame,currentDifficulty,round=[],answers=[],position=0,authMode="signup",pendingEmail="";
let session=null,profile=null,handledUserId=null,roundFinished=false,syncPromise=null,timerHandle=null,timeLeft=0,unlockedLevels=["easy"];
const clean=s=>String(s??"").trim();
async function fetchGameJson(path){
 const safePath=encodeURIComponent(path);
 const urls=[
  "https://animes-big-fan.github.io/animelover/secret/"+safePath+"?v=10",
  "https://raw.githubusercontent.com/animes-big-fan/animelover/main/secret/"+safePath+"?v=10",
  "https://cdn.jsdelivr.net/gh/animes-big-fan/animelover@main/secret/"+safePath+"?v=10"
 ];
 let errors=[];
 for(const url of urls){
  try{
   const response=await fetch(url,{cache:"no-store",mode:"cors"});
   if(!response.ok)throw new Error("HTTP "+response.status);
   const body=await response.text();
   let data;
   try{data=JSON.parse(body);}catch{throw new Error("Response was not valid JSON (possibly a Pages 404 page).");}
   if(!data||typeof data!=="object"||Array.isArray(data))throw new Error("Invalid JSON object.");
   return data;
  }catch(error){errors.push(url+" — "+(error.message||String(error)));console.warn("RBX SECRET JSON source failed:",url,error);}
 }
 throw new Error("Could not load "+path+". "+errors.join(" | "));
}
async function loadData(){
 $("gamesGrid").innerHTML='<section class="panel loading-panel"><span class="loading-spinner" aria-hidden="true"></span><p class="notice">Loading game library…</p></section>';
 try{
  const [c,q]=await Promise.all([fetchGameJson("data.json"),fetchGameJson("questions.json")]);
  if(!Array.isArray(c.games)||!Array.isArray(c.difficultyLevels)||!c.difficultyLevels.length||c.games.some(g=>!Array.isArray(q[g.id])||q[g.id].length<8))throw new Error("Game data format is incomplete.");
  config=c;questions=q;renderGames();
  if(session)refreshUnlocks();
 }catch(error){
  console.error("RBX SECRET game data failed:",error);
  $("gamesGrid").innerHTML='<section class="panel" style="grid-column:1/-1;padding:24px"><h2>Games could not load</h2><p class="notice">Game data failed to load: ' + clean(error.message) + '</p><button class="btn" id="retryGamesButton" type="button">Retry loading games</button></section>';
  $("retryGamesButton")?.addEventListener("click",loadData);
 }
}
let unlocksByGame={},unlockRequest=null;
async function refreshUnlocks(){
 if(!session||!supabase||!config)return;
 if(unlockRequest)return unlockRequest;
 unlockRequest=(async()=>{
  try{
   const {data:scores,error}=await supabase.from("game_scores").select("game_id,score").eq("user_id",session.user.id);
   if(error)throw error;
   const passed=new Set((scores||[]).filter(s=>Number(s.score)>=Math.round(60*(config.difficultyLevels.find(d=>s.game_id.endsWith(":"+d.id))?.multiplier||1))).map(s=>s.game_id));
   const next={};
   for(const game of config.games){
    const levels=["easy"];
    for(let i=1;i<config.difficultyLevels.length;i++){
     if(passed.has(game.id+":"+config.difficultyLevels[i-1].id))levels.push(config.difficultyLevels[i].id);
     else break;
    }
    next[game.id]=levels;
   }
   unlocksByGame=next;renderGames();
  }catch(error){console.warn("Could not load unlocked levels",error);}
  finally{unlockRequest=null;}
 })();
 return unlockRequest;
}
function renderGames(){
 if(!config?.games){$("gamesGrid").innerHTML='<section class="panel"><p class="notice">Loading games…</p></section>';return;}
 const cards=config.games.map((g,i)=>{
  const unlocked=session?(unlocksByGame[g.id]||["easy"]):["easy"];
  return `<article class="game-card"><div class="game-icon">${String(i+1).padStart(2,"0")}</div><h2>${escapeHtml(g.title)}</h2><p>${escapeHtml(g.description)}</p><label class="difficulty-label" for="difficulty-${g.id}">Difficulty level</label><select class="difficulty-select" id="difficulty-${g.id}">${config.difficultyLevels.map(d=>`<option value="${d.id}" ${unlocked.includes(d.id)?"":"disabled"}>${unlocked.includes(d.id)?"":"🔒 "}${d.label} · ${d.timePerQuestion}s · ×${d.multiplier}${unlocked.includes(d.id)?"":" (Locked)"}</option>`).join("")}</select><p class="unlock-hint">Pass each level with at least 6/8 correct answers to unlock the next.</p><button class="btn" data-game="${g.id}">Play now</button></article>`;
 }).join("");
 $("gamesGrid").innerHTML=cards;
 $("gamesGrid").querySelectorAll("[data-game]").forEach(b=>b.addEventListener("click",()=>startGame(b.dataset.game,$("difficulty-"+b.dataset.game).value)));
}
function shuffle(items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function startGame(id,difficulty="easy"){clearInterval(timerHandle);roundFinished=false;currentGame=config.games.find(g=>g.id===id);currentDifficulty=config.difficultyLevels.find(d=>d.id===difficulty)||config.difficultyLevels[0];round=shuffle(questions[id]).slice(0,8).map(item=>({...item,choices:item.choices?shuffle(item.choices):undefined,scramble:item.scramble?shuffle(item.scramble.replace(/\s/g,"").split("")).join(""):undefined}));answers=[];position=0;$("gameTitle").textContent=currentGame.title+" · "+currentDifficulty.label;$("gameView").classList.add("active");$("gameView").scrollIntoView({behavior:"smooth",block:"start"});renderQuestion();}
function renderQuestion(){clearInterval(timerHandle);const item=round[position];$("questionCount").textContent=`Question ${position+1} of ${round.length}`;$("progressFill").style.width=`${position/round.length*100}%`;$("questionText").textContent=item.question||item.clue;$("gameNotice").textContent="";$("nextButton").disabled=true;$("nextButton").textContent=position===round.length-1?"Finish":"Next";timeLeft=currentDifficulty.timePerQuestion;paintTimer();timerHandle=setInterval(()=>{timeLeft--;paintTimer();if(timeLeft<=0){clearInterval(timerHandle);answers[position]=answers[position]||{id:item.id,answer:""};if(position<round.length-1){position++;renderQuestion();}else finishGame();}},1000);if(currentGame.type==="word"){$("answerArea").innerHTML=`<p class="notice">Unscramble: <strong style="color:var(--accent2);font-size:22px;letter-spacing:3px">${escapeHtml(item.scramble)}</strong></p><input class="answer-input" id="wordAnswer" autocomplete="off" placeholder="Type the correct word">`;$("wordAnswer").addEventListener("input",()=>{answers[position]={id:item.id,answer:clean($("wordAnswer").value).toUpperCase()};$("nextButton").disabled=!clean($("wordAnswer").value);});}else{$("answerArea").innerHTML=`<div class="choices">${item.choices.map(choice=>`<button type="button" class="choice">${escapeHtml(choice)}</button>`).join("")}</div>`;$("answerArea").querySelectorAll(".choice").forEach(button=>button.addEventListener("click",()=>{$("answerArea").querySelectorAll(".choice").forEach(b=>b.classList.remove("selected"));button.classList.add("selected");answers[position]={id:item.id,answer:button.textContent};$("nextButton").disabled=false;}));}}
function paintTimer(){$("timerLabel").textContent=`${timeLeft}s left`;$("timerLabel").classList.toggle("timer-warning",timeLeft<=5);}
$("nextButton").addEventListener("click",()=>{if(roundFinished){startGame(currentGame.id,currentDifficulty.id);return;}clearInterval(timerHandle);const item=round[position];if(currentGame.type==="word")answers[position]={id:item.id,answer:clean($("wordAnswer").value).toUpperCase()};if(position<round.length-1){position++;renderQuestion();return;}finishGame();});
async function finishGame(){clearInterval(timerHandle);roundFinished=true;$("nextButton").disabled=true;$("progressFill").style.width="100%";let score=0;if(session){$("gameNotice").textContent="Checking answers securely…";try{const {data,error}=await supabase.functions.invoke("submit-game-score",{body:{game_id:currentGame.id,difficulty:currentDifficulty.id,answers}});if(error)throw error;score=data.score;$("questionText").textContent=`Round complete · ${score} / ${Math.round(80*currentDifficulty.multiplier)}`;$("answerArea").innerHTML=`<p class="notice">Your verified score has been saved to the leaderboard.</p>`;}catch(e){$("questionText").textContent="Score could not be saved";$("answerArea").innerHTML=`<p class="notice">${clean(e.message)||"Please sign in again and retry."}</p>`;}}else{score=answers.reduce((n,a)=>n+(a&&a.answer?1:0),0);$("questionText").textContent="Round complete";$("answerArea").innerHTML=`<p class="result">${score} / 8 answered</p><p class="notice">Guest rounds are practice-only. Sign in to submit verified scores to the leaderboard.</p>`;}$("gameNotice").textContent="";if(session){await refreshUnlocks();} $("timerLabel").textContent="Round finished";$("timerLabel").classList.remove("timer-warning");$("nextButton").textContent="Play again";$("nextButton").disabled=false;}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function showAccount(){
 $("authModal").classList.add("open");$("authNotice").textContent="";
 $("authModeTitle").textContent=authMode==="signup"?"Create player account":"Login to your account";
 $("signupFields").style.display=authMode==="signup"?"block":"none";
 $("playerEmailField").style.display=authMode==="signup"?"grid":"none";
 $("playerUsernameLabel").textContent=authMode==="signup"?"Username":"Username or email";
 $("playerUsername").placeholder=authMode==="signup"?"Choose a username":"Enter username or email";
 $("passwordField").style.display="grid";
 $("sendCodeButton").textContent=authMode==="signup"?"Create account":"Login";
 $("switchAuthButton").textContent=authMode==="signup"?"I already have an account":"Create a new account";
}
$("authButton").addEventListener("click",()=>{if(session){signOut();return;}authMode="signup";showAccount();});
$("accountButton").addEventListener("click",()=>{if(session){signOut();return;}authMode="login";showAccount();});
$("closeAuthButton").addEventListener("click",()=>$("authModal").classList.remove("open"));
$("switchAuthButton").addEventListener("click",()=>{authMode=authMode==="signup"?"login":"signup";showAccount();});
$("sendCodeButton").addEventListener("click",async()=>{
 const identifier=clean($("playerUsername").value),password=$("playerPassword").value;
 if(!supabase){$("authNotice").textContent="Account service could not connect. Games remain available; please retry later.";return;}
 if(authMode==="signup"){
  const email=clean($("playerEmail").value).toLowerCase(),name=clean($("playerName").value);
  if(!name){$("authNotice").textContent="Enter your display name.";return;}
  if(!/^[A-Za-z0-9_]{3,20}$/.test(identifier)){$("authNotice").textContent="Username must be 3–20 letters, numbers or underscores.";return;}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){$("authNotice").textContent="Enter a valid email address.";return;}
  if(password.length<8||password.length>72){$("authNotice").textContent="Password must be 8–72 characters.";return;}
  $("sendCodeButton").disabled=true;
  try{
   const {data,error}=await supabase.functions.invoke("create-game-account",{body:{email,password,username:identifier,display_name:name}});
   if(error)throw error;if(data?.error)throw new Error(data.error);
   const {error:loginError}=await supabase.auth.signInWithPassword({email,password});if(loginError)throw loginError;
   await syncSession();await refreshUnlocks();$("authNotice").textContent="Account created and signed in.";
  }catch(e){$("authNotice").textContent=e.message||"Account creation failed.";}finally{$("sendCodeButton").disabled=false;}
  return;
 }
 if(!identifier||!password){$("authNotice").textContent="Enter your username/email and password.";return;}
 $("sendCodeButton").disabled=true;
 try{
  if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)){
   const {error}=await supabase.auth.signInWithPassword({email:identifier.toLowerCase(),password});if(error)throw error;
  }else{
   const {data,error}=await supabase.functions.invoke("username-login",{body:{username:identifier,password}});
   if(error)throw error;if(!data?.access_token||!data?.refresh_token)throw new Error(data?.error||"Login failed.");
   const {error:setError}=await supabase.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});if(setError)throw setError;
  }
  await syncSession();await refreshUnlocks();$("authNotice").textContent="Login successful.";
 }catch(e){$("authNotice").textContent=e.message||"Login failed. Check your details.";}finally{$("sendCodeButton").disabled=false;}
});
async function syncSession(){if(!supabase)return;if(syncPromise)return syncPromise;syncPromise=(async()=>{let {data:{session:s}}=await supabase.auth.getSession();if(s&&s.expires_at&&s.expires_at*1000<Date.now()+60000){const refreshed=await supabase.auth.refreshSession();s=refreshed.data?.session||null;}session=s;if(!s){handledUserId=null;profile=null;paintAccount();renderGames();return;}if(handledUserId===s.user.id&&profile)return;let {data:p,error}=await supabase.from("game_profiles").select("username,display_name").eq("user_id",s.user.id).maybeSingle();if(!p&&!error){const metadata=s.user.user_metadata||{};const username=clean(metadata.username);const displayName=clean(metadata.display_name);if(username&&displayName){const created=await supabase.from("game_profiles").upsert({user_id:s.user.id,username,display_name:displayName},{onConflict:"user_id"});if(!created.error){const fetched=await supabase.from("game_profiles").select("username,display_name").eq("user_id",s.user.id).maybeSingle();p=fetched.data;error=fetched.error;}else error=created.error;}}if(error||!p){$("playerHint").textContent="Could not load your player profile: "+(error?.message||"profile not found");paintAccount();return;}profile=p;handledUserId=s.user.id;$("authModal").classList.remove("open");paintAccount();renderGames();if(s)refreshUnlocks();})();try{return await syncPromise;}finally{syncPromise=null;}}
function paintAccount(){if(profile){$("playerLabel").textContent=profile.display_name+" (@"+profile.username+")";$("playerHint").textContent="Signed in · verified scores are saved to your account.";$("authButton").textContent="Sign out";$("accountButton").textContent="Sign out";}else{$("playerLabel").textContent="Playing as Guest";$("playerHint").textContent="Guest scores are practice-only and are not saved.";$("authButton").textContent="Create account / Login";$("accountButton").textContent="Sign in";}}
async function signOut(){if(!supabase){$("playerHint").textContent="Account service is currently unavailable.";return;}await supabase.auth.signOut();session=null;profile=null;handledUserId=null;unlocksByGame={};paintAccount();renderGames();}
const leaderboardButton=$("leaderboardButton");if(leaderboardButton)leaderboardButton.addEventListener("click",()=>$("leaderboardPanel")?.scrollIntoView({behavior:"smooth"}));
async function initSupabase(){
 try{
  const {createClient}=await import("https://esm.sh/@supabase/supabase-js@2");
  supabase=createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.localStorage,storageKey:"rbx-secret-auth-v1"}});
  supabase.auth.onAuthStateChange((event,s)=>{session=s;setTimeout(()=>{syncSession();renderGames();},0);});
  await syncSession();
 }catch(error){
  console.error("RBX SECRET account service failed to initialize:",error);
  $("playerHint").textContent="Account service is unavailable. You can still play guest practice rounds.";
 }
}
loadData();
initSupabase();
