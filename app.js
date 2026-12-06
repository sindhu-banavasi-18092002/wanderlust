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


const dbUrl = process.env.ATLASDB_URL;
if (!dbUrl || !process.env.SECRET) {
    console.error("ATLASDB_URL and SECRET must be configured.");
    process.exit(1);
}
const databaseConnection = mongoose.connect(dbUrl, { serverSelectionTimeoutMS: 10000 });
const behindRenderProxy = process.env.RENDER === "true";
if (behindRenderProxy) app.set("trust proxy", 1);

app.set("view engine","ejs");
app.set("views",path.join(__dirname,"views"));//setting the path for views folder
app.use(express.urlencoded({extended:true}));//to parse the form data sent by the user
app.use(methodOverride("_method"));//to use put and delete methods in forms
app.engine('ejs', ejsMate);//to use ejs-mate as the template engine for ejs files
app.use(express.static(path.join(__dirname,"/public")));//to serve static files from the public folder

databaseConnection.then(() => {
    const store = MongoStore.create({
        client: mongoose.connection.getClient(),
        dbName: mongoose.connection.name,
        crypto: { secret: process.env.SECRET },
        touchAfter: 24 * 3600,
    });

    store.on("error", err => {
        console.error("MongoDB session store error", { name: err.name, code: err.code });
    });

    const sessionOptions={
        store,
        secret:process.env.SECRET,
        resave:false,
        saveUninitialized:false,
        cookie:{
            secure:behindRenderProxy,
            sameSite:"lax",
            maxAge:7*24*60*60*1000,
            httpOnly:true,
        },
    };

    //app.get("/",(req,res) => {// basic api
      //  res.send("Hi, I am root");
        //});




    app.get("/healthz", (req, res) => {
        res.sendStatus(mongoose.connection.readyState === 1 ? 200 : 503);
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
        if (res.headersSent) return next(err);
        const {statusCode=500,message="Something went wrong"}=err;
        if (statusCode >= 500) {
            console.error("Request failed", { name: err.name, code: err.code });
        }
        res.status(statusCode).render("error.ejs", {
            message: statusCode >= 500 ? "Something went wrong" : message,
            currUser: req.user,
            success: res.locals.success || [],
            error: res.locals.error || [],
        });
    });

    const port = process.env.PORT || 8080;
    app.listen(port, "0.0.0.0", () => {
        console.log(`Server is listening on port ${port}`);
    });
}).catch(err => {
    console.error("MongoDB startup connection failed", { name: err.name, code: err.code });
    process.exit(1);
});
