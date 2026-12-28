const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);
if(process.env.NODE_ENV!="production"){
require("dotenv").config();
}
const express=require("express");
const app=express();
app.disable("x-powered-by");
// Keep credentials and posts on this origin. Only the local scripts and
// the integrity-checked Bootstrap bundle run on pages with visitor content.
app.use((req, res, next) => {
    res.set({
        "Content-Security-Policy": [
            "default-src 'self'",
            "base-uri 'none'",
            "object-src 'none'",
            "frame-ancestors 'none'",
            "form-action 'self'",
            "script-src 'self' https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js",
            "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://fonts.googleapis.com",
            "font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com",
            "img-src 'self' https: data:"
        ].join("; "),
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY"
    });
    next();
});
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

if (require.main === module) {
    // Do not accept traffic until the database is ready.
    mongoose.connect(dbUrl, {serverSelectionTimeoutMS:15000}).then(() => {
        console.log("connected to DB");
        const port = process.env.PORT || 8080;
        app.listen(port, () => console.log("Server is listening on port " + port));
    }).catch(err => {
        explainDbError(err);
        process.exit(1);
    });
}

// Do not print database URLs or connection objects to the service logs.
function explainDbError(err) {
    const reason = /ENOTFOUND|EAI_AGAIN|querySrv/.test(err.message) ? "DNS lookup failed"
        : /auth/i.test(err.message) ? "authentication failed" : "connection unavailable";
    console.error("Could not start the database connection:", reason);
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
    console.error("Session store error:",err.name);
});

const sessionOptions={
    store,
    secret:process.env.SECRET,
    resave:false,
    saveUninitialized:false,
    cookie:{
        sameSite:"lax",
        maxAge:7*24*60*60*1000,
        httpOnly:true,
    },
};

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
    if(req.session.flash){
        res.locals.success=req.flash("success");
        res.locals.error=req.flash("error");
    }
    res.locals.currUser=req.user;
    next();
});

app.get(["/privacy", "/terms"], (req, res) => {
    res.render("information.ejs", {privacy: req.path === "/privacy"});
});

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
    if(err.name==="CastError"){//invalid id in the url
        err=new ExpressError(404,"Page Not Found");
    }
    let {statusCode=500,message="Something went wrong"}=err;
    if (!Number.isInteger(statusCode) || statusCode < 400 || statusCode > 599) statusCode=500;
    if (err.name === "ValidationError") {
        statusCode=400;
        message="Please check the form and try again.";
    }
    if(statusCode>=500){
        console.error("Request failed",req.method,err.name);
        message="Something went wrong. Please try again later.";
    }
    if (err.name === "MulterError") {
        statusCode=400;
        message="Please use a single JPEG or PNG image up to 5 MB.";
    }
    res.status(statusCode).render("error.ejs",{message});
});

module.exports = app;
