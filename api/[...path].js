const providers={
  gemini:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  deepseek:"https://api.deepseek.com/chat/completions"
};
function send(res,status,data){res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.end(JSON.stringify(data));}
function getConfig(){
  const provider=process.env.AI_PROVIDER||"gemini";
  const base=providers[provider];
  const key=process.env.AI_API_KEY;
  const model=process.env.AI_MODEL;
  if(!base||!key||!model)throw new Error("Vercel Project Settings → Environment Variables-এ AI_PROVIDER, AI_API_KEY এবং AI_MODEL যোগ করে Redeploy করুন।");
  return {provider,base,key,model};
}
async function askAI(text){
  const {base,key,model}=getConfig();
  const prompt=`বাংলাদেশের চাকরির বিজ্ঞপ্তির PDF বিশ্লেষণ করো। শুধু PDF-এ থাকা তথ্য দাও, অনুমান নয়। একাধিক পদ থাকলে আলাদা object দাও। অনুপস্থিত তথ্য "পাওয়া যায়নি" লিখবে। শুধু JSON দাও: {"positions":[{"designation":"","office":"","start_date":"","end_date":"","application_fee":"","education":"","regional_restriction":""}]}\n\nPDF TEXT:\n${text.slice(0,90000)}`;
  const response=await fetch(base,{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${key}`},body:JSON.stringify({model,temperature:0.1,response_format:{type:"json_object"},messages:[{role:"system",content:"Return valid JSON only. Never invent facts."},{role:"user",content:prompt}]})});
  const raw=await response.text();
  if(!response.ok)throw new Error("AI provider error "+response.status+": "+raw.slice(0,250));
  const payload=JSON.parse(raw);
  let content=payload.choices?.[0]?.message?.content;
  if(Array.isArray(content))content=content.map(x=>x.text||"").join("");
  const data=JSON.parse(String(content||"").replace(/```json|```/g,"").trim());
  if(!Array.isArray(data.positions))throw new Error("AI response JSON format is invalid.");
  const keys=["designation","office","start_date","end_date","application_fee","education","regional_restriction"];
  return data.positions.map(p=>Object.fromEntries(keys.map(k=>[k,String(p?.[k]||"পাওয়া যায়নি")])));
}
export default async function handler(req,res){
  try{
    const path=new URL(req.url,"https://vercel.local").pathname;
    if(req.method==="GET"&&path==="/api/settings"){
      const provider=process.env.AI_PROVIDER||"gemini";
      return send(res,200,{provider,model:process.env.AI_MODEL||"",configured:!!(process.env.AI_API_KEY&&process.env.AI_MODEL)});
    }
    if(req.method==="POST"&&path==="/api/test"){
      await askAI("Return JSON {\\"ok\\":true} as a connection test.");
      return send(res,200,{ok:true,message:"AI সংযোগ সফল।"});
    }
    if(req.method==="POST"&&path==="/api/extract"){
      const body=typeof req.body==="object"&&req.body?req.body:{};
      if(typeof body.text!=="string"||!body.text.trim())return send(res,400,{error:"PDF text is empty."});
      const positions=await askAI(body.text);
      return send(res,200,{positions});
    }
    return send(res,404,{error:"API route not found",path});
  }catch(e){return send(res,500,{error:e.message||"Server error"});}
}
