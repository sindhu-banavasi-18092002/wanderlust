const Listing=require("./models/listing");
const Review=require("./models/review");
const ExpressError=require("./utils/ExpressError.js");
const{listingSchema,reviewSchema}=require("./schema.js");

module.exports.isLoggedIn=(req,res,next)=>{
if(!req.isAuthenticated()){
    if(req.method==="GET"){//only pages can be opened again after login
        req.session.redirectUrl=req.originalUrl;
    }
    req.flash("error","Please log in to continue.");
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
    const listing = await Listing.findById(id).select("owner");
    if(!listing){
        req.flash("error","Listing you requested for does not exist");
        return res.redirect("/listings");
    }
    if(!listing.owner || !listing.owner.equals(req.user._id)){
        req.flash("error","you are not the owner of this listing");
        return res.redirect(`/listings/${id}`);
}
next();
};
function validate(schema) {
    return (req, res, next) => {
        const {error, value} = schema.validate(req.body || {});
        if (error) return next(new ExpressError(400, error.details[0].message));
        req.body = value;
        next();
    };
}
module.exports.validateListing=validate(listingSchema);
module.exports.validateReview=validate(reviewSchema);
module.exports.isReviewAuthor=async(req,res,next)=>{
    let {id,reviewId}=req.params;
    const [listing, review] = await Promise.all([
        Listing.exists({_id:id, reviews:reviewId}),
        Review.findById(reviewId).select("author")
    ]);
    if(!listing || !review){
        req.flash("error","Review does not exist");
        return res.redirect(`/listings/${id}`);
    }
    if(!review.author || !review.author.equals(req.user._id)){
        req.flash("error","you are not the author of this review");
        return res.redirect(`/listings/${id}`);
    }
    next();
};
    

