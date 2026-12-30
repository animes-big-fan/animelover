import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const answerKey: Record<string, Record<string, string>> = {
  "anime-quiz": { a1:"One Punch Man",a2:"Death Note",a3:"Fullmetal Alchemist",a4:"Rasengan",a5:"Attack on Titan",a6:"Kyojuro Rengoku",a7:"None of these",a8:"Straw Hat Pirates" },
  "general-quiz": { g1:"Mars",g2:"Six",g3:"Pacific",g4:"Carbon dioxide",g5:"Tokyo",g6:"29",g7:"120",g8:"Thermometer" },
  "word-scramble": { w1:"ANIME",w2:"LIBRARY",w3:"PLANET",w4:"COMPUTER",w5:"MOUNTAIN",w6:"CHESS",w7:"CRICKET",w8:"KOREA" }
};
const cors = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers:cors });
  if (req.method !== "POST") return new Response(JSON.stringify({error:"Method not allowed"}),{status:405,headers:{...cors,"Content-Type":"application/json"}});
  try {
    const authHeader=req.headers.get("Authorization") ?? "";
    const token=authHeader.replace(/^Bearer\s+/i,"");
    if (!token) return new Response(JSON.stringify({error:"Sign in required"}),{status:401,headers:{...cors,"Content-Type":"application/json"}});
    const url=Deno.env.get("SUPABASE_URL")!;
    const anon=Deno.env.get("SUPABASE_ANON_KEY")!;
    const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient=createClient(url,anon,{global:{headers:{Authorization:`Bearer ${token}`}}});
    const {data:{user},error:authError}=await userClient.auth.getUser(token);
    if (authError || !user) return new Response(JSON.stringify({error:"Invalid session"}),{status:401,headers:{...cors,"Content-Type":"application/json"}});
    const body=await req.json();
    const gameId=String(body.game_id ?? "");
    const answers=body.answers;
    const key=answerKey[gameId];
    if (!key || !Array.isArray(answers) || answers.length!==8) return new Response(JSON.stringify({error:"Invalid game submission"}),{status:400,headers:{...cors,"Content-Type":"application/json"}});
    const seen=new Set<string>();
    let score=0;
    for (const item of answers) {
      if (!item || typeof item.id!=="string" || typeof item.answer!=="string" || !(item.id in key) || seen.has(item.id)) return new Response(JSON.stringify({error:"Invalid answers"}),{status:400,headers:{...cors,"Content-Type":"application/json"}});
      seen.add(item.id);
      if (item.answer.trim().toLocaleLowerCase()===key[item.id].toLocaleLowerCase()) score+=10;
    }
    if (seen.size!==8) return new Response(JSON.stringify({error:"Incomplete round"}),{status:400,headers:{...cors,"Content-Type":"application/json"}});
    const admin=createClient(url,service);
    const {data:profile}=await admin.from("game_profiles").select("user_id").eq("user_id",user.id).maybeSingle();
    if (!profile) return new Response(JSON.stringify({error:"Player profile is missing"}),{status:403,headers:{...cors,"Content-Type":"application/json"}});
    const {data:lastScore}=await admin.from("game_scores").select("played_at").eq("user_id",user.id).order("played_at",{ascending:false}).limit(1).maybeSingle();
    if (lastScore && Date.now()-new Date(lastScore.played_at).getTime()<15000) return new Response(JSON.stringify({error:"Please wait a few seconds before submitting another round."}),{status:429,headers:{...cors,"Content-Type":"application/json"}});
    const {error:insertError}=await admin.from("game_scores").insert({user_id:user.id,game_id:gameId,score});
    if (insertError) throw insertError;
    return new Response(JSON.stringify({score,max_score:80,correct:score/10}),{status:200,headers:{...cors,"Content-Type":"application/json"}});
  } catch (error) {
    return new Response(JSON.stringify({error:error instanceof Error?error.message:"Unexpected error"}),{status:500,headers:{...cors,"Content-Type":"application/json"}});
  }
});
