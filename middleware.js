const mongoose=require("mongoose");
const Listing=require("./models/listing");
const Review=require("./models/review");
const ExpressError=require("./utils/ExpressError.js");
const{listingSchema,reviewSchema}=require("./schema.js");

module.exports.isLoggedIn=(req,res,next)=>{
if(!req.isAuthenticated()){
    if (req.method === "GET") req.session.redirectUrl=req.originalUrl;
    req.flash("error","you must be loged in to create listing!");
    return res.redirect("/login");
}
next();
};

module.exports.saveRedirectUrl=(req,res,next)=>{
    if(req.session.redirectUrl){
        res.locals.redirectUrl=req.session.redirectUrl;
    }
next();
};
module.exports.isOwner=async(req,res,next)=>{
    let {id}=req.params;  
    if (!mongoose.isObjectIdOrHexString(id)) throw new ExpressError(404,"Listing not found");
    const listing = await Listing.findById(id).select("owner");
    if (!listing) throw new ExpressError(404,"Listing not found");
    if(!listing.owner?.equals(req.user._id)){
        req.flash("error","you are not the owner of this listing");
        return res.redirect(`/listings/${id}`);
}
next();
};
module.exports.validateListing=(req,res,next)=>{ 
    let {error}=listingSchema.validate(req.body);     
    if(error){  
        let errMsg=error.details.map((el)=>el.message).join(",");
        throw new ExpressError(400,errMsg);
    }
    else{
      next();  
    }
};

module.exports.validateReview=(req,res,next)=>{
     let { error } = reviewSchema.validate(req.body, { convert: true });
        if (error) {  
            let errMsg = error.details.map((el) => el.message).join(",");
            throw new ExpressError(400, errMsg);
        } else {
            next();  
        }
    };
module.exports.isReviewAuthor=async(req,res,next)=>{
    let {id,reviewId}=req.params;
    if (!mongoose.isObjectIdOrHexString(id) || !mongoose.isObjectIdOrHexString(reviewId)) {
        throw new ExpressError(404,"Review not found");
    }
    const listing=await Listing.exists({_id:id,reviews:reviewId});
    const review=listing && await Review.findById(reviewId).select("author");
    if (!review) throw new ExpressError(404,"Review not found");
    if(!review.author?.equals(req.user._id)){
        req.flash("error","you are not the author of this review");
        return res.redirect(`/listings/${id}`);
    }
    next();
};
    

