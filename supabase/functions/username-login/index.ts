import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response(JSON.stringify({error:"Method not allowed"}),{status:405,headers:{...cors,"Content-Type":"application/json"}});
 try{
  const {username,password}=await req.json();
  if(typeof username!=="string"||typeof password!=="string"||! /^[A-Za-z0-9_]{3,20}$/.test(username)||password.length<1) return new Response(JSON.stringify({error:"Invalid login details"}),{status:400,headers:{...cors,"Content-Type":"application/json"}});
  const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin=createClient(url,service);
  const {data:profile,error:profileError}=await admin.from("game_profiles").select("user_id").eq("username",username).maybeSingle();
  if(profileError||!profile)return new Response(JSON.stringify({error:"Invalid username or password"}),{status:401,headers:{...cors,"Content-Type":"application/json"}});
  const {data:userData,error:userError}=await admin.auth.admin.getUserById(profile.user_id);
  const email=userData?.user?.email;
  if(userError||!email)return new Response(JSON.stringify({error:"Invalid username or password"}),{status:401,headers:{...cors,"Content-Type":"application/json"}});
  const client=createClient(url,anon);
  const {data,error}=await client.auth.signInWithPassword({email,password});
  if(error||!data.session)return new Response(JSON.stringify({error:"Invalid username or password"}),{status:401,headers:{...cors,"Content-Type":"application/json"}});
  return new Response(JSON.stringify({access_token:data.session.access_token,refresh_token:data.session.refresh_token,expires_in:data.session.expires_in,token_type:data.session.token_type}),{status:200,headers:{...cors,"Content-Type":"application/json"}});
 }catch{return new Response(JSON.stringify({error:"Unable to sign in"}),{status:400,headers:{...cors,"Content-Type":"application/json"}});}
});
