const mongoose=require("mongoose");
const initData=require("./data.js");
const Listing =require("../models/listing.js");

const MONGO_URL="mongodb://127.0.0.1:27017/wanderlust";

main()
.then(() =>{
    console.log("connected to DB")
})
.catch((err) =>{
    console.log(err);
});
async function main(){
    await mongoose.connect(MONGO_URL);
}

const initDB=async()=>{
    await Listing.deleteMany({});//deleting all the existing data in the database
    initData.data=initData.data.map((obj)=>({...obj,owner:"69e9193dd1761f57b56565e3"}));
    await Listing.insertMany(initData.data);//inserting the data from data.js to database
    console.log("Data was initialized");
};
initDB();

