import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import fs from "node:fs";
dotenv.config();
const app=express();
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"2mb"}));
app.use(express.static("public"));
app.use("/api/",rateLimit({windowMs:60_000,limit:15,standardHeaders:true,legacyHeaders:false}));
const PORT=process.env.PORT||3000;
const providers={
 gemini:{base:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",model:"gemini-3.8-flash"},
 deepseek:{base:"https://api.deepseek.com/chat/completions",model:"deepseek-chat"}
};
function config(){return {provider:process.env.AI_PROVIDER||"gemini",model:process.env.AI_MODEL||providers[process.env.AI_PROVIDER||"gemini"].model,configured:!!(process.env.AI_API_KEY&&process.env.AI_MODEL)}}
app.get("/api/settings",(_q,r)=>r.json(config()));
app.post("/api/settings",async(req,res)=>{
 try{
  const {provider,apiKey,model}=req.body||{};
  if(!providers[provider])return res.status(400).json({error:"Provider নির্বাচন সঠিক নয়।"});
  if(typeof apiKey!=="string"||apiKey.trim().length<12)return res.status(400).json({error:"সঠিক API Key দিন।"});
  if(typeof model!=="string"||!/^[a-zA-Z0-9._:-]{2,100}$/.test(model))return res.status(400).json({error:"সঠিক Model ID দিন।"});
  const env={...process.env,AI_PROVIDER:provider,AI_API_KEY:apiKey.trim(),AI_BASE_URL:providers[provider].base,AI_MODEL:model.trim()};
  const lines=Object.entries(env).filter(([k])=>["AI_PROVIDER","AI_API_KEY","AI_BASE_URL","AI_MODEL","PORT","MAX_TEXT_CHARS"].includes(k)).map(([k,v])=>`${k}=${JSON.stringify(String(v))}`);
  fs.writeFileSync(".env",lines.join("\n")+"\n",{mode:0o600});
  process.env.AI_PROVIDER=provider;process.env.AI_API_KEY=apiKey.trim();process.env.AI_BASE_URL=providers[provider].base;process.env.AI_MODEL=model.trim();
  res.json({ok:true,provider,model:model.trim(),configured:true});
 }catch(e){console.error(e);res.status(500).json({error:"সেটিংস সংরক্ষণ করা যায়নি। সার্ভারের ফোল্ডারে write permission আছে কি না দেখুন।"});}
});
async function askAI(text){
 const provider=process.env.AI_PROVIDER||"gemini",base=process.env.AI_BASE_URL||providers[provider]?.base,key=process.env.AI_API_KEY,model=process.env.AI_MODEL||providers[provider]?.model;
 if(!providers[provider]||!key||!base||!model)throw new Error("আগে Settings থেকে AI API Key সেটআপ করুন।");
 const prompt=`তুমি বাংলাদেশের চাকরির বিজ্ঞপ্তি বিশ্লেষক। PDF থেকে শুধু স্পষ্টভাবে পাওয়া তথ্য বের করবে, অনুমান করবে না। একাধিক পদ থাকলে প্রতিটি পদের জন্য আলাদা object দেবে। সব উত্তর সংক্ষিপ্ত বাংলায় হবে। অনুপস্থিত/অস্পষ্ট তথ্য হলে "পাওয়া যায়নি"। আঞ্চলিক/জেলাভিত্তিক সীমাবদ্ধতা বিজ্ঞপ্তিতে না থাকলে "নেই"। তারিখ বিজ্ঞপ্তিতে যেভাবে আছে সেভাবে লিখবে। শুধু JSON দেবে, Markdown নয়। কাঠামো: {"positions":[{"designation":"","office":"","start_date":"","end_date":"","application_fee":"","education":"","regional_restriction":""}]}\n\nPDF TEXT:\n${text.slice(0,Number(process.env.MAX_TEXT_CHARS||90000))}`;
 const response=await fetch(base,{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${key}`},body:JSON.stringify({model,temperature:0.1,response_format:{type:"json_object"},messages:[{role:"system",content:"Return only valid JSON. Do not invent facts."},{role:"user",content:prompt}]})});
 const body=await response.text();
 if(!response.ok)throw new Error(`AI API error ${response.status}: ${body.slice(0,280)}`);
 let payload=JSON.parse(body),content=payload.choices?.[0]?.message?.content;
 if(Array.isArray(content))content=content.map(x=>x.text||"").join("");
 const parsed=JSON.parse(String(content||"").replace(/```json|```/g,"").trim());
 if(!Array.isArray(parsed.positions))throw new Error("AI response-এর JSON কাঠামো সঠিক নয়।");
 const fields=["designation","office","start_date","end_date","application_fee","education","regional_restriction"];
 return parsed.positions.map(p=>Object.fromEntries(fields.map(k=>[k,String(p?.[k]||"পাওয়া যায়নি")])));
}
app.post("/api/test",async(_q,r)=>{try{await askAI("এটি একটি সংযোগ পরীক্ষা। কোনো চাকরির তথ্য নেই।");r.json({ok:true,message:"AI সংযোগ সফল।"});}catch(e){r.status(400).json({error:e.message});}});
app.post("/api/extract",async(req,res)=>{try{const text=req.body?.text;if(typeof text!=="string"||!text.trim())return res.status(400).json({error:"PDF থেকে লেখা পাওয়া যায়নি।"});const positions=await askAI(text);res.json({positions});}catch(e){console.error(e.message);res.status(502).json({error:e.message});}});
app.listen(PORT,()=>console.log(`Scanner ready: http://localhost:${PORT}`));
