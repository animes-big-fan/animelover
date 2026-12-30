const SUPABASE_URL="https://covvwbmvedbnmzaibpdl.supabase.co";
const SUPABASE_KEY="sb_publishable_fJlq_lRyguI5XiAb-9q-2Q_V98sZ3P8";
const target=document.getElementById("leaderboardContent");
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function load(){
 target.textContent="Loading leaderboard…";
 try{
  const url=new URL(SUPABASE_URL+"/rest/v1/game_leaderboard");
  url.searchParams.set("select","rank,username,display_name,total_score,games_played,highest_score");
  url.searchParams.set("order","rank.asc");
  url.searchParams.set("limit","100");
  const response=await fetch(url,{cache:"no-store",headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY,Accept:"application/json"}});
  if(!response.ok)throw new Error("Leaderboard request failed (HTTP "+response.status+").");
  const data=await response.json();
  if(!Array.isArray(data))throw new Error("Unexpected leaderboard response.");
  if(!data.length){target.textContent="No ranked players yet. Sign up and submit a score to claim the first place.";return;}
  target.innerHTML='<div class="leaderboard-table-wrap"><table class="leaderboard"><thead><tr><th>Rank</th><th>Player</th><th>Total score</th><th>Games played</th><th>Best score</th></tr></thead><tbody>'+data.map(p=>'<tr><td>#'+Number(p.rank)+'</td><td>'+escapeHtml(p.display_name)+' <small>@'+escapeHtml(p.username)+'</small></td><td>'+Number(p.total_score)+'</td><td>'+Number(p.games_played)+'</td><td>'+Number(p.highest_score)+'</td></tr>').join("")+'</tbody></table></div>';
 }catch(e){
  console.error("RBX leaderboard failed:",e);
  target.innerHTML='<p class="notice">Leaderboard could not load. Check your connection and try again.</p><button class="btn" id="retryLeaderboard" type="button">Retry</button>';
  document.getElementById("retryLeaderboard")?.addEventListener("click",load);
 }
}
load();