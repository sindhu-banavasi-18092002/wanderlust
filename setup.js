// One-time setup: saves your MongoDB Atlas link in .env and adds the sample listings.
// Run with: npm run setup
const fs=require("fs");
const path=require("path");
const readline=require("readline");
const mongoose=require("mongoose");
const Listing=require("./models/listing.js");
const sample=require("./init/data.js");

const envPath=path.join(__dirname,".env");
const rl=readline.createInterface({input:process.stdin,output:process.stdout});
const lines=rl[Symbol.asyncIterator]();
const ask=async(question)=>{
    process.stdout.write(question);
    const {value,done}=await lines.next();
    if(done) throw new Error("Setup was cancelled.");
    return value.trim();
};

//puts the password in the link, whatever was there before
function buildUrl(link,password){
    const parts=link.replace(/^["']|["']$/g,"").match(/^(mongodb(?:\+srv)?:\/\/)([^:@\/]+)(?::.*)?@([^@]+)$/);
    if(!parts) return null;
    return `${parts[1]}${parts[2]}:${encodeURIComponent(password)}@${parts[3]}`;
}

function saveUrl(url){
    const old=fs.existsSync(envPath) ? fs.readFileSync(envPath,"utf8") : "";
    const kept=old.split(/\r?\n/).filter((line)=>!/^\s*ATLASDB_URL\s*=/.test(line));
    while(kept.length && kept[kept.length-1]==="") kept.pop();
    kept.push(`ATLASDB_URL="${url}"`,"");
    fs.writeFileSync(envPath,kept.join("\n"));
}

function reason(err){
    const servers=err.reason && err.reason.servers ? [...err.reason.servers.values()] : [];
    const text=[err.message,...servers.map((s)=>s.error ? s.error.message : "")].join(" ");
    if(/bad auth|authentication failed/i.test(text)) return "The username or password is wrong. If you just changed the password, wait one minute and try again.";
    if(/ENOTFOUND|EAI_AGAIN|ECONNREFUSED .*query|querySrv|ETIMEOUT/i.test(text)) return "The database address was not found. Check the link and your internet, or try a mobile hotspot.";
    return "Atlas did not accept the connection. Open Network Access in Atlas and add your current IP address.";
}

async function main(){
    console.log("\nWANDERLUST SETUP\n");
    const link=await ask("1. Paste your Atlas link (mongodb+srv://...) and press Enter:\n> ");
    const password=await ask("\n2. Type your database password and press Enter:\n> ");
    const url=password && buildUrl(link,password);
    if(!url) throw new Error("The link or password is not complete. Copy the full link from Atlas (Connect > Drivers) and run this again.");

    console.log("\nConnecting...");
    try{
        await mongoose.connect(url,{serverSelectionTimeoutMS:15000});
    }
    catch(err){
        throw new Error(`Could not connect. ${reason(err)}\nNothing was changed. Fix this and run: npm run setup`);
    }
    saveUrl(url);
    console.log("Connected. The link is saved in .env");

    if(await Listing.countDocuments({})===0){
        await Listing.insertMany(sample.data);
        console.log(`${sample.data.length} sample listings added.`);
    }
    else{
        console.log("Listings already exist, so no sample listings were added.");
    }
    console.log("\nALL DONE. Now run: npm start\nThen open http://localhost:8080\n");
}

main()
.catch((err)=>{
    console.error("\n"+err.message+"\n");
    process.exitCode=1;
})
.finally(async()=>{
    rl.close();
    await mongoose.disconnect();
});
