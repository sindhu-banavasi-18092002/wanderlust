if(process.env.NODE_ENV!="production"){
require("dotenv").config();
}
const express=require("express");
const app=express();
const mongoose=require("mongoose");
const path=require("path");
const methodOverride=require("method-override");
const ejsMate=require("ejs-mate");
const ExpressError=require("./utils/ExpressError.js");
const session=require("express-session");
const MongoStore=require("connect-mongo");
const flash=require("connect-flash");
const passport=require("passport");
const LocalStrategy=require("passport-local");
const User=require("./models/user.js");

const listingRouter=require("./routes/listing.js");
const reviewRouter=require("./routes/review.js");
const userRouter=require("./routes/user.js");


const dbUrl=process.env.ATLASDB_URL;

if(!dbUrl || !process.env.SECRET){
    console.error("ATLASDB_URL or SECRET is missing. Check that the .env file is in the same folder as app.js.");
    process.exit(1);
}

//connect to the database first, start the server only when the connection works
main()
.then(() =>{
    console.log("connected to DB");
    const port = process.env.PORT || 8080;
    app.listen(port,() => {
        console.log(`Server is listening on port ${port}`);
    });
})
.catch((err) =>{
    explainDbError(err);
    process.exit(1);
});
async function main(){
    await mongoose.connect(dbUrl,{serverSelectionTimeoutMS:15000});
}

//prints the real reason why MongoDB could not be reached
function explainDbError(err){
    const reasons=[err.message];
    if(err.reason && err.reason.servers){
        for(const server of err.reason.servers.values()){
            if(server.error) reasons.push(server.error.message);
        }
    }
    const text=reasons.join("\n");
    console.error("\nCOULD NOT CONNECT TO MONGODB, so the server was not started.");
    if(/ENOTFOUND|EAI_AGAIN|querySrv/.test(text)){
        console.error("Reason: the database address was not found. The Atlas cluster is probably paused or deleted (or there is no internet/DNS). Open cloud.mongodb.com and press Resume on the cluster.");
    }
    else if(/auth/i.test(text)){
        console.error("Reason: wrong database username or password in ATLASDB_URL. Check Database Access in Atlas.");
    }
    else{
        console.error("Reason: the cluster did not accept the connection. Usually your current IP address is not allowed. Add it under Network Access in Atlas.");
    }
    console.error("Details:\n"+[...new Set(reasons)].join("\n"));
}


app.set("view engine","ejs");
app.set("views",path.join(__dirname,"views"));//setting the path for views folder
app.use(express.urlencoded({extended:true}));//to parse the form data sent by the user
app.use(methodOverride("_method"));//to use put and delete methods in forms
app.engine('ejs', ejsMate);//to use ejs-mate as the template engine for ejs files
app.use(express.static(path.join(__dirname,"/public")));//to serve static files from the public folder

const store=MongoStore.create({
mongoUrl:dbUrl,
crypto:{
    secret:process.env.SECRET,
},
touchAfter:24*3600,
});


store.on("error",(err) =>{
    console.log("ERROR in MONGO SESSION STORE",err);
});

const sessionOptions={
    store,
    secret:process.env.SECRET,
    resave:false,
    saveUninitialized:true,
    cookie:{
        expires:Date.now() + 7*24*60*60*1000,
        maxAge:7*24*60*60*1000,
        httpOnly:true,
    },
};

//app.get("/",(req,res) => {// basic api
  //  res.send("Hi, I am root");
    //});




//default values, so that the error page can always be rendered
app.use((req,res,next)=>{
    res.locals.success=[];
    res.locals.error=[];
    res.locals.currUser=null;
    next();
});

app.use(session(sessionOptions));
app.use(flash());

app.use(passport.initialize());
app.use(passport.session());
passport.use(new LocalStrategy(User.authenticate()));

passport.serializeUser(User.serializeUser());//storing the  information of user so that no need to login again and again by user
passport.deserializeUser(User.deserializeUser());

app.use((req,res,next)=>{
    res.locals.success=req.flash("success");
    res.locals.error=req.flash("error");
    res.locals.currUser=req.user;
    next();
});

//app.get("/demouser",async(req,res)=>{

  //  let fakeUser=new User({
    //email:"student@gmail.com",
   // username:"delta-student"
//});
 //let registeredUser= await User.register(fakeUser,"helloworld");
 //res.send(registeredUser);
//});


app.use("/listings",listingRouter);//use the listing routes for any path that starts with "/"
app.use("/listings/:id/reviews",reviewRouter);
app.use("/",userRouter);

app.get("/", (req, res) => {
    res.redirect("/listings");
});

app.all("*",(req,res,next) => {
    next(new ExpressError(404,"Page Not Found"));
    
});

app.use((err,req,res,next) => {
    if(err.name==="CastError"){//invalid id in the url
        err=new ExpressError(404,"Page Not Found");
    }
    let {statusCode=500,message="Something went wrong"}=err;
    if(statusCode>=500){
        console.error(err);//show the real error in the terminal
    }
    res.status(statusCode).render("error.ejs",{message});
    //res.status(statusCode).send(message);
});
