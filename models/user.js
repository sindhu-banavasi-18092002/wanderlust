const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const passportLocalMongoose=require("passport-local-mongoose").default;


const userSchema=new Schema({
    email:
    {
        type:String,
        required:true,
    },

});


userSchema.plugin(passportLocalMongoose);//hashing, salting,and hashpassword all implemented  by this automatically

module.exports = mongoose.model("User", userSchema);
