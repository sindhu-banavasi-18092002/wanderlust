const User=require("../models/user");
const Joi=require("joi");
module.exports.renderSignUpForm=(req,res)=>{
    res.render("users/signup.ejs");
};

module.exports.signup = async (req, res, next) => {
    const {username, email, password} = req.body || {};
    if (typeof username !== "string" || !username.trim() || typeof email !== "string" ||
        Joi.string().email().validate(email.trim()).error || typeof password !== "string" || !password.trim()) {
        req.flash("error","Enter a username, a valid email and a password.");
        return res.redirect("/signup");
    }
    try {
        const user = new User({email:email.trim(), username:username.trim()});
        const registeredUser = await User.register(user, password);
        req.login(registeredUser, err => {
            if (err) return next(err);
            req.flash("success", "Welcome to Wanderlust!");
            res.redirect("/listings");
        });
    } catch (err) {
        req.flash("error", err.name === "UserExistsError" ? "That username is already taken."
            : "Could not create your account. Check your details and try again.");
        res.redirect("/signup");
    }
};

module.exports.renderLoginForm=(req,res)=>{
   res.render("users/login.ejs")
};


module.exports.login=async(req,res)=>{
req.flash("success", "welcome back to wanderlust! ");
let redirectUrl=res.locals.redirectUrl||"/listings";
res.redirect(redirectUrl);
};

module.exports.logout= async(req,res,next)=>{
req.logout((err)=>{
   if(err){
      return next(err);
   }
   req.flash("success","you are logged out!");
   res.redirect("/listings");
})
}